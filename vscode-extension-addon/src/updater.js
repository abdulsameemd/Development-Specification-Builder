'use strict';
/* "DEWA: Check for updates" – updates the extension from the GitHub releases of the repository, without git,
   PowerShell or cmd (for PCs where IT blocks them).
   - Signs in with VS Code's own GitHub account (the repository is private); the automatic daily check never asks
     to sign in, it only uses a session that already exists.
   - Downloads the .vsix of the latest release into the extension's storage, checks it is a real zip of the expected
     size (some networks replace .vsix downloads with a web page), and installs it through VS Code
     (workbench.extensions.installExtension). */

const fs = require('fs');
const path = require('path');
const https = require('https');

const OWNER = 'abdulsameemd';
const REPO = 'Development-Specification-Builder';
const RELEASES_URL = 'https://github.com/' + OWNER + '/' + REPO + '/releases';
const API = 'https://api.github.com/repos/' + OWNER + '/' + REPO;
const LAST_CHECK_KEY = 'dewaSpecBuilder.updates.lastCheck';
const DAY_MS = 24 * 60 * 60 * 1000;

/* ---------------------------------------------------------------- pure helpers */
function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(v || '').trim());
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
/* true when a is a higher version than b ("v1.0.46" > "1.0.45"); unparsable versions never count as newer */
function semverGt(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] > y[i]; }
  return false;
}
/* the extension's .vsix among the release assets (the newest-named one if there are several) */
function pickVsixAsset(release) {
  const list = ((release && release.assets) || []).filter(function (a) { return /^dewa-sap-spec-builder-.*\.vsix$/i.test(a.name || ''); });
  if (!list.length) return null;
  list.sort(function (a, b) { return semverGt(a.name.replace(/^dewa-sap-spec-builder-/i, ''), b.name.replace(/^dewa-sap-spec-builder-/i, '')) ? -1 : 1; });
  return list[0];
}
/* a .vsix is a zip: it starts with "PK\x03\x04". A blocked download is a small HTML page. */
function looksLikeZip(buf) {
  return !!buf && buf.length >= 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
}
/* the automatic check runs at most once a day */
function shouldAutoCheck(lastIso, now) {
  const t = Date.parse(lastIso || '');
  return !isFinite(t) || (now || new Date()).getTime() - t >= DAY_MS;
}

/* ---------------------------------------------------------------- network (https of the extension host: VS Code
   applies its proxy settings to it). Authorization goes only to api.github.com, never to the redirect target. */
function request(url, opts) {
  opts = opts || {};
  return new Promise(function (resolve, reject) {
    let hops = 0;
    function go(u) {
      const host = new URL(u).hostname;
      const headers = Object.assign({ 'User-Agent': 'dewa-sap-spec-builder', Accept: opts.accept || 'application/vnd.github+json' },
        host === 'api.github.com' && opts.token ? { Authorization: 'Bearer ' + opts.token } : {});
      const req = https.get(u, { headers: headers }, function (res) {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          if (++hops > 5) { reject(new Error('Too many redirects')); return; }
          go(new URL(res.headers.location, u).toString());
          return;
        }
        const chunks = [];
        res.on('data', function (c) { chunks.push(c); });
        res.on('end', function () { resolve({ status: res.statusCode, body: Buffer.concat(chunks) }); });
        res.on('error', reject);
      });
      req.setTimeout(opts.timeout || 60000, function () { req.destroy(new Error('Timed out')); });
      req.on('error', reject);
    }
    go(url);
  });
}

/* ---------------------------------------------------------------- the updater */
/* deps (tests): { request } */
function create(vscode, context, deps) {
  deps = deps || {};
  const get = deps.request || request;
  const current = (context.extension && context.extension.packageJSON && context.extension.packageJSON.version) || '0.0.0';

  async function session(interactive) {
    try {
      return await vscode.authentication.getSession('github', ['repo'], interactive ? { createIfNone: true } : { silent: true });
    } catch (e) {
      if (interactive) throw e;
      return undefined;
    }
  }

  async function latestRelease(token) {
    const r = await get(API + '/releases/latest', { token: token });
    if (r.status === 404) return null; // no release yet, or no access to the repository
    if (r.status !== 200) throw new Error('GitHub answered ' + r.status + ' for the latest release');
    return JSON.parse(r.body.toString('utf8'));
  }

  function blockedMessage() {
    vscode.window.showErrorMessage('The update was not installed: your network replaced the .vsix download with something else. '
      + 'Download it in the browser from the Releases page and install it with Extensions → … → Install from VSIX.', 'Open Releases')
      .then(function (b) { if (b) vscode.env.openExternal(vscode.Uri.parse(RELEASES_URL)); });
  }

  async function install(release, asset, token) {
    const result = await vscode.window.withProgress({ location: vscode.ProgressLocation.Notification, title: 'DEWA SAP Spec Builder: installing ' + release.tag_name }, async function () {
      const r = await get(API + '/releases/assets/' + asset.id, { token: token, accept: 'application/octet-stream', timeout: 300000 });
      if (r.status !== 200 || !looksLikeZip(r.body) || (asset.size && r.body.length !== asset.size)) return 'blocked';
      const dir = context.globalStorageUri.fsPath;
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, path.basename(asset.name));
      fs.writeFileSync(file, r.body);
      await vscode.commands.executeCommand('workbench.extensions.installExtension', vscode.Uri.file(file));
      return 'installed';
    });
    if (result === 'blocked') { blockedMessage(); return result; }
    // asked after the progress notification has closed
    const b = await vscode.window.showInformationMessage('DEWA SAP Spec Builder ' + release.tag_name.replace(/^v/, '') + ' is installed. Reload the window to use it.', 'Reload window');
    if (b) await vscode.commands.executeCommand('workbench.action.reloadWindow');
    return result;
  }

  /* interactive: the command (may ask to sign in, reports "up to date"); otherwise the silent daily check */
  async function check(interactive) {
    if (!interactive) {
      const cfg = vscode.workspace.getConfiguration('dewaSpecBuilder');
      if (cfg.get('updates.checkOnStartup', true) === false) return 'off';
      if (!shouldAutoCheck(context.globalState.get(LAST_CHECK_KEY), new Date())) return 'skipped';
    }
    const s = await session(interactive);
    if (!s) return 'signed-out';
    await context.globalState.update(LAST_CHECK_KEY, new Date().toISOString());
    const release = await latestRelease(s.accessToken);
    if (!release) {
      if (interactive) vscode.window.showWarningMessage('No release found. Your GitHub account (' + s.account.label + ') may not have access to ' + OWNER + '/' + REPO + '.');
      return 'no-release';
    }
    if (!semverGt(release.tag_name, current)) {
      if (interactive) vscode.window.showInformationMessage('DEWA SAP Spec Builder is up to date (' + current + ').');
      return 'current';
    }
    const asset = pickVsixAsset(release);
    if (!asset) {
      if (interactive) vscode.window.showWarningMessage('Release ' + release.tag_name + ' has no .vsix file.');
      return 'no-asset';
    }
    const b = await vscode.window.showInformationMessage('DEWA SAP Spec Builder ' + release.tag_name.replace(/^v/, '') + ' is available (you have ' + current + ').', 'Update', 'Release notes');
    if (b === 'Release notes') { vscode.env.openExternal(vscode.Uri.parse(release.html_url || RELEASES_URL)); return 'notes'; }
    if (b !== 'Update') return 'declined';
    return install(release, asset, s.accessToken);
  }

  return { check: check, current: current };
}

function activate(context, vscode, deps) {
  const u = create(vscode, context, deps);
  context.subscriptions.push(vscode.commands.registerCommand('dewa.specBuilder.checkUpdates', function () {
    return u.check(true).catch(function (e) { vscode.window.showErrorMessage('Update check failed: ' + (e && e.message || e)); });
  }));
  // silent daily check – never breaks or interrupts the extension
  setTimeout(function () { u.check(false).catch(function (e) { console.error('DEWA Spec Builder: update check failed', e); }); }, (deps && deps.delay) || 15000);
  return u;
}

module.exports = { activate: activate, create: create, semverGt: semverGt, pickVsixAsset: pickVsixAsset, looksLikeZip: looksLikeZip, shouldAutoCheck: shouldAutoCheck, RELEASES_URL: RELEASES_URL, request: request };
