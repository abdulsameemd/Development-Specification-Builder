'use strict';
// Run: node --test vscode-extension-addon/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const updater = require('../src/updater');

const root = path.join(__dirname, '..', '..');
const ZIP = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(96, 1)]);
const HTML = Buffer.from('<html><body>Download blocked by policy</body></html>');

test('semverGt compares versions, ignores a leading v and never treats garbage as newer', function () {
  assert.strictEqual(updater.semverGt('v1.0.46', '1.0.45'), true);
  assert.strictEqual(updater.semverGt('1.0.45', '1.0.45'), false);
  assert.strictEqual(updater.semverGt('1.0.9', '1.0.10'), false);
  assert.strictEqual(updater.semverGt('1.1.0', '1.0.99'), true);
  assert.strictEqual(updater.semverGt('2.0.0', '10.0.0'), false);
  assert.strictEqual(updater.semverGt('latest', '1.0.0'), false);
  assert.strictEqual(updater.semverGt(undefined, '1.0.0'), false);
});

test('pickVsixAsset picks the extension .vsix, the newest when there are several', function () {
  assert.strictEqual(updater.pickVsixAsset({ assets: [{ name: 'SAP-Development-Specification-Builder.html' }] }), null);
  assert.strictEqual(updater.pickVsixAsset({}), null);
  const a = updater.pickVsixAsset({ assets: [
    { name: 'Copilot-Build-Reports.html' }, { name: 'dewa-sap-spec-builder-1.0.9.vsix', id: 1 },
    { name: 'dewa-sap-spec-builder-1.0.46.vsix', id: 2 }, { name: 'other.vsix', id: 3 }] });
  assert.strictEqual(a.id, 2);
});

test('looksLikeZip accepts a zip and rejects the web page a blocking proxy returns', function () {
  assert.strictEqual(updater.looksLikeZip(ZIP), true);
  assert.strictEqual(updater.looksLikeZip(HTML), false);
  assert.strictEqual(updater.looksLikeZip(Buffer.alloc(0)), false);
  assert.strictEqual(updater.looksLikeZip(null), false);
});

test('shouldAutoCheck runs at most once a day', function () {
  const now = new Date('2026-12-16T10:00:00Z');
  assert.strictEqual(updater.shouldAutoCheck(undefined, now), true);
  assert.strictEqual(updater.shouldAutoCheck('garbage', now), true);
  assert.strictEqual(updater.shouldAutoCheck('2026-12-16T01:00:00Z', now), false);
  assert.strictEqual(updater.shouldAutoCheck('2026-12-15T09:59:00Z', now), true);
});

/* ---------------------------------------------------------------- the flow with a fake vscode and fake GitHub */
function setup(o) {
  o = o || {};
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dewa-upd-'));
  const calls = { sessions: [], requests: [], commands: [], info: [], warn: [], error: [], opened: [] };
  const state = Object.assign({}, o.state);
  const release = o.release === null ? null : Object.assign({ tag_name: 'v1.0.46', html_url: 'https://github.com/x/releases/tag/v1.0.46',
    assets: [{ id: 77, name: 'dewa-sap-spec-builder-1.0.46.vsix', size: (o.body || ZIP).length }] }, o.release);
  const vscode = {
    Uri: { file: function (p) { return { scheme: 'file', fsPath: p }; }, parse: function (u) { return { url: u }; } },
    ProgressLocation: { Notification: 15 },
    authentication: {
      getSession: async function (provider, scopes, opts) {
        calls.sessions.push({ provider: provider, scopes: scopes, opts: opts });
        if (o.signedOut && !opts.createIfNone) return undefined;
        return { accessToken: 'tok', account: { label: 'dev@example' } };
      }
    },
    workspace: { getConfiguration: function () { return { get: function (k, d) { return k in (o.config || {}) ? o.config[k] : d; } }; } },
    window: {
      withProgress: async function (opts, fn) { return fn(); },
      showInformationMessage: async function (m) { calls.info.push(m); return o.answers ? o.answers.shift() : undefined; },
      showWarningMessage: async function (m) { calls.warn.push(m); },
      showErrorMessage: function (m) { calls.error.push(m); return Promise.resolve(undefined); }
    },
    env: { openExternal: async function (u) { calls.opened.push(u.url); } },
    commands: {
      executeCommand: async function (id, arg) { calls.commands.push({ id: id, arg: arg }); },
      registerCommand: function (id, fn) { calls.registered = { id: id, fn: fn }; return { dispose() {} }; }
    }
  };
  const context = {
    extension: { packageJSON: { version: o.current || '1.0.45' } },
    globalStorageUri: { fsPath: dir },
    globalState: { get: function (k) { return state[k]; }, update: async function (k, v) { state[k] = v; } },
    subscriptions: []
  };
  const request = async function (url, opts) {
    calls.requests.push({ url: url, opts: opts });
    if (/releases\/latest$/.test(url)) return release ? { status: 200, body: Buffer.from(JSON.stringify(release)) } : { status: 404, body: Buffer.from('{}') };
    if (/releases\/assets\/77$/.test(url)) return { status: 200, body: o.body || ZIP };
    return { status: 500, body: Buffer.alloc(0) };
  };
  return { vscode: vscode, context: context, calls: calls, state: state, dir: dir, u: updater.create(vscode, context, { request: request }) };
}

test('the command signs in, downloads the .vsix and installs it through VS Code', async function () {
  const s = setup({ answers: ['Update', undefined] });
  assert.strictEqual(await s.u.check(true), 'installed');
  assert.deepStrictEqual(s.calls.sessions[0].opts, { createIfNone: true });
  assert.deepStrictEqual(s.calls.sessions[0].scopes, ['repo']);
  const dl = s.calls.requests.find(function (r) { return /assets\/77$/.test(r.url); });
  assert.strictEqual(dl.opts.accept, 'application/octet-stream');
  assert.strictEqual(dl.opts.token, 'tok');
  const inst = s.calls.commands.find(function (c) { return c.id === 'workbench.extensions.installExtension'; });
  assert.ok(inst, 'install command called');
  assert.strictEqual(inst.arg.fsPath, path.join(s.dir, 'dewa-sap-spec-builder-1.0.46.vsix'));
  assert.ok(fs.readFileSync(inst.arg.fsPath).equals(ZIP));
});

test('a download replaced by a web page is not installed and points to the Releases page', async function () {
  const s = setup({ answers: ['Update'], body: HTML });
  assert.strictEqual(await s.u.check(true), 'blocked');
  assert.ok(!s.calls.commands.some(function (c) { return c.id === 'workbench.extensions.installExtension'; }));
  assert.match(s.calls.error[0], /replaced the \.vsix download/);
});

test('a truncated download (size differs from the release asset) is not installed', async function () {
  const s = setup({ answers: ['Update'], release: { assets: [{ id: 77, name: 'dewa-sap-spec-builder-1.0.46.vsix', size: 9999 }] } });
  assert.strictEqual(await s.u.check(true), 'blocked');
  assert.ok(!s.calls.commands.some(function (c) { return c.id === 'workbench.extensions.installExtension'; }));
});

test('up to date: nothing is downloaded', async function () {
  const s = setup({ current: '1.0.46' });
  assert.strictEqual(await s.u.check(true), 'current');
  assert.match(s.calls.info[0], /up to date/);
  assert.ok(!s.calls.requests.some(function (r) { return /assets/.test(r.url); }));
});

test('the silent daily check never asks to sign in and runs once a day', async function () {
  const out = setup({ signedOut: true });
  assert.strictEqual(await out.u.check(false), 'signed-out');
  assert.deepStrictEqual(out.calls.sessions[0].opts, { silent: true });
  assert.strictEqual(out.calls.requests.length, 0);

  const s = setup({});
  assert.strictEqual(await s.u.check(false), 'declined'); // offered, notification dismissed
  assert.ok(s.state['dewaSpecBuilder.updates.lastCheck']);
  assert.strictEqual(await s.u.check(false), 'skipped');

  const off = setup({ config: { 'updates.checkOnStartup': false } });
  assert.strictEqual(await off.u.check(false), 'off');
  assert.strictEqual(off.calls.sessions.length, 0);
});

test('no release / no access: the command says so', async function () {
  const s = setup({ release: null });
  assert.strictEqual(await s.u.check(true), 'no-release');
  assert.match(s.calls.warn[0], /may not have access/);
});

test('the manifest contributes the command and the setting, and the extension starts the updater', function () {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'vscode-extension/package.json'), 'utf8'));
  assert.ok(pkg.contributes.commands.some(function (c) { return c.command === 'dewa.specBuilder.checkUpdates'; }));
  assert.strictEqual(pkg.contributes.configuration.properties['dewaSpecBuilder.updates.checkOnStartup'].default, true);
  assert.match(fs.readFileSync(path.join(root, 'vscode-extension/extension.js'), 'utf8'), /updater\.activate\(context, vscode\)/);
});

test('CI publishes a release only from main, with write access only in that job', function () {
  const yml = fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8');
  const job = yml.split(/\n  release:\n/)[1];
  assert.ok(job, 'release job exists');
  assert.match(job, /if: github\.event_name == 'push' && github\.ref == 'refs\/heads\/main'/);
  assert.match(job, /contents: write/);
  assert.match(job, /gh release view "v\$v"/);
  assert.match(job, /dewa-sap-spec-builder-\$v\.vsix/);
  assert.match(yml.split(/\njobs:\n/)[0], /permissions:\n  contents: read/);
});
