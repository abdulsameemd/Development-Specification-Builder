'use strict';
/* "DEWA: Create build report page" – one click after /dewa-build-report: pick the three Markdown files Copilot wrote
   (dashboard, as-built TS, build summary) and get one HTML page with the Dashboard / Technical Specification / Build
   Summary tabs. The PDF and Word downloads are made in the page on click – nothing else is generated.
   Every application is kept in a library folder (<workspace>/.dewa/build-reports/<ID>/, or the extension storage when
   the workspace is not a local folder, e.g. the ADT virtual workspace), so the page always shows all of them. */

const fs = require('fs');
const path = require('path');
const core = require('./reportPage');

const KIND_LABEL = { dashboard: 'Dashboard (token / AIU data pack)', ts: 'As-built Technical Specification', summary: 'Build summary' };
const PAGE = 'Copilot-Build-Reports.html';

/* where the applications are kept */
function libraryDir(vscode, context) {
  const ws = (vscode.workspace.workspaceFolders || []).find((f) => f.uri && f.uri.scheme === 'file');
  return ws ? path.join(ws.uri.fsPath, '.dewa', 'build-reports') : path.join(context.globalStorageUri.fsPath, 'build-reports');
}

/* the page assets shipped with the extension (media/reports/) */
function assets(extensionPath) {
  const dir = path.join(extensionPath, 'media', 'reports');
  const r = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  const tpl = {};
  Object.keys(core.TEMPLATES).forEach((d) => { tpl[d] = r(path.join('templates', core.TEMPLATES[d])); });
  return {
    page: { html: r('report.html'), css: r('report.css'), js: r('report.js'), docsJs: r('report-docs.js'), docxJs: r('docx.js'),
      logo: 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(dir, 'moro-logo.svg')).toString('base64'),
      htmlDewa: r('report-dewa.html'), cssDewa: r('report-dewa.css'),
      dewaLogo: 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(dir, 'dewa-logo.svg')).toString('base64') },
    templates: tpl,
    brandDewa: JSON.parse(r('brand-dewa.json'))
  };
}

function loadLibrary(lib) {
  if (!fs.existsSync(lib)) return { cases: [], broken: [] };
  const cases = [], broken = [];
  fs.readdirSync(lib, { withFileTypes: true }).filter((e) => e.isDirectory()).forEach((e) => {
    const dir = path.join(lib, e.name);
    const read = (f) => fs.existsSync(path.join(dir, f)) ? fs.readFileSync(path.join(dir, f), 'utf8') : '';
    try {
      const extra = read('report.json') ? JSON.parse(read('report.json')) : {};
      const c = core.makeCase(e.name, { dashboard: read('dashboard.md'), ts: read('ts-asbuilt.md'), summary: read('build-summary.md') }, extra, e.name);
      if (c) cases.push(c);
    } catch (err) { broken.push(e.name + ': ' + err.message); }
  });
  return { cases: cases, broken: broken };
}

/* picked files → { dashboard, ts, summary } texts; asks when a file cannot be told apart */
async function sortFiles(vscode, files) {
  const out = {};
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    let kind = core.classify(path.basename(f), text);
    if (!kind || out[kind]) {
      const pick = await vscode.window.showQuickPick(Object.keys(KIND_LABEL).filter((k) => !out[k]).map((k) => ({ label: KIND_LABEL[k], kind: k })),
        { title: 'Which document is ' + path.basename(f) + '?' });
      if (!pick) return null;
      kind = pick.kind;
    }
    out[kind] = { file: f, text: text };
  }
  return out;
}

const EDITION_ITEMS = {
  both: { label: 'Both – MORO and DEWA', description: 'Copilot-Build-Reports.html + Copilot-Build-Reports-DEWA.html' },
  dewa: { label: 'DEWA', description: 'DEWA design (white cover, green rail, DEWA logo) – Copilot-Build-Reports-DEWA.html' },
  moro: { label: 'MORO', description: 'MORO design (dark cover) – Copilot-Build-Reports.html' }
};
/* which edition(s) to write; the last choice is offered first and remembered (setting dewaSpecBuilder.buildReportEdition) */
async function pickEdition(vscode) {
  const cfg = vscode.workspace.getConfiguration ? vscode.workspace.getConfiguration('dewaSpecBuilder') : null;
  const last = (cfg && cfg.get('buildReportEdition', 'both')) || 'both';
  const keys = [last].concat(['both', 'dewa', 'moro'].filter((k) => k !== last)).filter((k) => EDITION_ITEMS[k]);
  const pick = await vscode.window.showQuickPick(keys.map((k) => Object.assign({ key: k }, EDITION_ITEMS[k])), { title: 'Which build report page – MORO, DEWA or both?' });
  if (!pick) return null;
  if (cfg && cfg.update && pick.key !== last) { try { await cfg.update('buildReportEdition', pick.key, true); } catch (e) { /* not saved – asked again next time */ } }
  return pick.key;
}

/* deps (tests): { files, id, edition ('moro' | 'dewa' | 'both'), libraryDir, extensionPath } */
async function command(vscode, context, deps) {
  deps = deps || {};
  let files = deps.files;
  if (!files) {
    const uris = await vscode.window.showOpenDialog({ canSelectMany: true, openLabel: 'Create build report page', filters: { Markdown: ['md'] },
      title: 'Pick the build-report files from /dewa-build-report (dashboard, as-built TS, build summary)' });
    if (!uris || !uris.length) return null;
    files = uris.map((u) => u.fsPath);
  }
  if (files.length > 3) { vscode.window.showErrorMessage('Pick at most three files: the dashboard, the as-built TS and the build summary of one application.'); return null; }
  const sorted = await sortFiles(vscode, files);
  if (!sorted) return null;
  const texts = { dashboard: sorted.dashboard ? sorted.dashboard.text : '', ts: sorted.ts ? sorted.ts.text : '', summary: sorted.summary ? sorted.summary.text : '' };

  let id = deps.id;
  if (!id) {
    id = await vscode.window.showInputBox({ title: 'Requirement / RICEFW ID of this application', value: core.guessId(files, [texts.dashboard, texts.ts, texts.summary]),
      placeHolder: 'e.g. AIFC26-17', validateInput: (v) => /^[A-Za-z0-9][A-Za-z0-9._-]{1,40}$/.test(String(v || '').trim()) ? null : 'Letters, digits, - . _ (2 to 41 characters)' });
    if (!id) return null;
  }
  id = id.trim();

  // check before anything is written: the dashboard JSON must be readable
  try { core.makeCase(id, texts, {}, id); } catch (e) { vscode.window.showErrorMessage('Build report not created – ' + e.message); return null; }

  const lib = deps.libraryDir || libraryDir(vscode, context);
  const dir = path.join(lib, id);
  if (fs.existsSync(dir) && !deps.files) {
    const ok = await vscode.window.showWarningMessage(id + ' is already in the build reports. Replace its documents?', { modal: true }, 'Replace');
    if (ok !== 'Replace') return null;
  }
  fs.mkdirSync(dir, { recursive: true });
  Object.keys(core.FILES_OF).forEach((d) => {
    const f = path.join(dir, core.FILES_OF[d]);
    if (texts[d]) fs.writeFileSync(f, texts[d].replace(/\r/g, ''));
    else if (fs.existsSync(f)) fs.unlinkSync(f);
  });

  const a = assets(deps.extensionPath || context.extensionPath);
  const libState = loadLibrary(lib);
  const warnings = core.formatCheck(libState.cases.filter((c) => c.id === id), a.templates, '');
  const edition = deps.edition || await pickEdition(vscode);
  if (!edition) return null;
  const pages = {};
  (edition === 'both' ? ['dewa', 'moro'] : [edition]).forEach((e) => {
    pages[e] = path.join(lib, core.EDITIONS[e]);
    fs.writeFileSync(pages[e], core.render(libState.cases, a.page, e === 'dewa' ? a.brandDewa : null));
  });
  const out = pages.dewa || pages.moro;

  const missing = Object.keys(KIND_LABEL).filter((k) => !texts[k]).map((k) => KIND_LABEL[k]);
  const msg = 'Build report page: ' + libState.cases.length + ' application(s), ' + id + ' added' + (missing.length ? ' (without ' + missing.join(', ') + ')' : '') +
    (warnings.length ? ' – ' + warnings.length + ' format warning(s)' : '') + '. PDF and Word are made in the page when you click Download.';
  const buttons = (pages.dewa && pages.moro ? ['Open DEWA page', 'Open MORO page'] : ['Open in browser']).concat(['Show folder']).concat(warnings.length || libState.broken.length ? ['Show warnings'] : []);
  const pick = deps.files ? null : await vscode.window.showInformationMessage(msg, ...buttons);
  if (pick === 'Open in browser' || pick === 'Open DEWA page') await vscode.env.openExternal(vscode.Uri.file(out));
  if (pick === 'Open MORO page') await vscode.env.openExternal(vscode.Uri.file(pages.moro));
  if (pick === 'Show folder') await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(out));
  if (pick === 'Show warnings') {
    const doc = await vscode.workspace.openTextDocument({ language: 'markdown', content: '# Build report – format warnings\n\nTemplates: the default format of `/dewa-build-report`.\n\n' +
      warnings.concat(libState.broken.map((b) => 'not shown – ' + b)).map((w) => '- ' + w).join('\n') + '\n' });
    await vscode.window.showTextDocument(doc, { preview: true });
  }
  return { page: out, pages: pages, edition: edition, id: id, cases: libState.cases.map((c) => c.id), warnings: warnings, broken: libState.broken, message: msg };
}

module.exports = { command: command, libraryDir: libraryDir, loadLibrary: loadLibrary, assets: assets, PAGE: PAGE };
