'use strict';
// "DEWA: Create build report page": the 3 files of /dewa-build-report → one HTML page; library of applications.
// Run: node --test vscode-extension-addon/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cmd = require('../src/buildReportCommand');
const core = require('../src/reportPage');

const ROOT = path.join(__dirname, '..', '..');
const CASE = path.join(ROOT, 'reports', 'AIFC26-17');

/* the extension's media/reports/ as build-vsix.js stages it */
function extDir() {
  const ext = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-ext-'));
  const m = path.join(ext, 'media', 'reports');
  fs.mkdirSync(path.join(m, 'templates'), { recursive: true });
  ['report.html', 'report.css', 'report.js', 'report-docs.js', 'report-dewa.html', 'report-dewa.css'].forEach((f) => fs.copyFileSync(path.join(ROOT, 'reports/page', f), path.join(m, f)));
  fs.copyFileSync(path.join(ROOT, 'assets/dewa-logo.svg'), path.join(m, 'dewa-logo.svg'));
  fs.copyFileSync(path.join(ROOT, 'reports/brand-dewa.json'), path.join(m, 'brand-dewa.json'));
  fs.copyFileSync(path.join(ROOT, 'js/docx.js'), path.join(m, 'docx.js'));
  fs.copyFileSync(path.join(ROOT, 'assets/moro-logo.svg'), path.join(m, 'moro-logo.svg'));
  fs.readdirSync(path.join(ROOT, 'reports/templates')).forEach((f) => fs.copyFileSync(path.join(ROOT, 'reports/templates', f), path.join(m, 'templates', f)));
  return ext;
}
/* the files as Copilot names them */
function copilotFiles() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-in-'));
  const f = (src, name) => { fs.copyFileSync(path.join(CASE, src), path.join(d, name)); return path.join(d, name); };
  return [f('dashboard.md', 'AIFC26-17_Token_Consumption_Dashboard.md'), f('ts-asbuilt.md', 'AIFC26-17_TS_AsBuilt.md'), f('build-summary.md', 'AIFC26-17_Build_Summary.md')];
}
function fakeVscode(answers) {
  answers = answers || {};
  const seen = { input: [], pick: [] };
  return { seen: seen, vscode: {
    workspace: { workspaceFolders: answers.ws ? [{ uri: { scheme: answers.ws.scheme || 'file', fsPath: answers.ws.path } }] : undefined },
    window: {
      showInputBox: async (o) => { seen.input.push(o); return answers.id === undefined ? o.value : answers.id; },
      showQuickPick: async (items, o) => { seen.pick.push(o.title); return (answers.pick && items.find((i) => i.kind === answers.pick || i.key === answers.pick)) || (answers.edition && items.find((i) => i.key === answers.edition)) || items[0]; },
      showErrorMessage: (m) => { seen.error = m; }, showInformationMessage: async () => undefined, showWarningMessage: async () => 'Replace'
    } } };
}

test('classify and guess the ID from the Copilot file names / content', () => {
  assert.strictEqual(core.classify('AIFC26-17_Token_Consumption_Dashboard.md', ''), 'dashboard');
  assert.strictEqual(core.classify('AIFC26-17_TS_AsBuilt.md', ''), 'ts');
  assert.strictEqual(core.classify('AIFC26-17_Build_Summary.md', ''), 'summary');
  assert.strictEqual(core.classify('notes.md', '# SAP Development Specification (As-Built)\n'), 'ts');
  assert.strictEqual(core.classify('x.md', '# a\n```json\n{ "totals": {} }\n```'), 'dashboard');
  assert.strictEqual(core.classify('x.md', 'hello'), '');
  assert.strictEqual(core.guessId(['/tmp/AIFC26-17_TS_AsBuilt.md'], []), 'AIFC26-17');
  assert.strictEqual(core.guessId(['report.md'], ['# AIFC26-17 Bonus AI: build summary']), 'AIFC26-17');
});

test('one click: the 3 files → library <ID>/ + one HTML page with the case; ID asked with the guess; no PDF / Word files', async () => {
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-ws-'));
  const f = fakeVscode({ ws: { path: ws } });
  const r = await cmd.command(f.vscode, { extensionPath: extDir() }, { files: copilotFiles() });
  assert.strictEqual(f.seen.input[0].value, 'AIFC26-17', 'ID guessed from the file names');
  const lib = path.join(ws, '.dewa', 'build-reports');
  assert.match(f.seen.pick.join('|'), /MORO, DEWA or both/, 'edition asked');
  assert.strictEqual(r.edition, 'both');
  assert.strictEqual(r.page, path.join(lib, 'Copilot-Build-Reports-DEWA.html'));
  assert.ok(fs.existsSync(path.join(lib, 'Copilot-Build-Reports.html')), 'MORO page too');
  const dewa = fs.readFileSync(r.page, 'utf8');
  assert.match(dewa, /<body class="dewa">/);
  assert.match(dewa, /window\.CBR_BRAND = \{"edition":"dewa"/);
  assert.match(dewa, /data:image\/svg\+xml;base64,/, 'DEWA logo inlined');
  assert.doesNotMatch(fs.readFileSync(path.join(ROOT, 'reports/page/report-dewa.html'), 'utf8') + fs.readFileSync(path.join(ROOT, 'reports/brand-dewa.json'), 'utf8'), /Technical Services/, 'the DEWA design does not name a department');
  assert.deepStrictEqual(fs.readdirSync(path.join(lib, 'AIFC26-17')).sort(), ['build-summary.md', 'dashboard.md', 'ts-asbuilt.md']);
  assert.deepStrictEqual(r.warnings, [], 'AIFC26-17 follows the default format');
  const html = fs.readFileSync(r.pages.moro, 'utf8');
  assert.match(html, /window\.CBR_CASES = \[\{"id":"AIFC26-17"/);
  assert.match(html, /APB\.docx = \{/, 'the Word writer is in the page');
  assert.match(html, /root\.CBRDocs = factory\(\)/, 'the Word content builder is in the page');
  assert.doesNotMatch(html, /CBR_FILES/, 'no pre-built files');
  assert.ok(!fs.readdirSync(lib).some((x) => /\.(pdf|docx)$/.test(x)));
  assert.match(r.message, /1 application\(s\), AIFC26-17 added\. PDF and Word are made in the page/);

  // a second application (TS only, unknown file name → asked), the page shows both
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-in2-'));
  fs.writeFileSync(path.join(d, 'spec.md'), '# Leave app\n\n## 1. Requirement\n\nA leave request app.\n');
  const g = fakeVscode({ ws: { path: ws }, id: 'HR-42', pick: 'ts', edition: 'dewa' });
  const r2 = await cmd.command(g.vscode, { extensionPath: extDir() }, { files: [path.join(d, 'spec.md')] });
  assert.match(g.seen.pick[0], /Which document is spec\.md\?/);
  assert.deepStrictEqual(r2.cases.sort(), ['AIFC26-17', 'HR-42']);
  assert.deepStrictEqual(Object.keys(r2.pages), ['dewa'], 'only the DEWA page this time');
  assert.ok(r2.warnings.length > 5 && r2.warnings.every((w) => /^HR-42\/ts-asbuilt\.md: missing/.test(w)), 'format warnings for the new case only');
  assert.match(r2.message, /without Dashboard .*Build summary/);
});

test('no local workspace (ADT virtual workspace) → the extension storage; a broken dashboard is refused before anything is written', async () => {
  const gs = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-gs-'));
  const f = fakeVscode({ ws: { scheme: 'adt', path: '/x' } });
  const r = await cmd.command(f.vscode, { extensionPath: extDir(), globalStorageUri: { fsPath: gs } }, { files: copilotFiles() });
  assert.strictEqual(path.dirname(r.page), path.join(gs, 'build-reports'));
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-bad-'));
  fs.writeFileSync(path.join(d, 'X-1_Token_Consumption_Dashboard.md'), '# X-1\n\n```json\n{ "phases": [] }\n```\n');
  const g = fakeVscode({ ws: { scheme: 'adt', path: '/x' } });
  const r2 = await cmd.command(g.vscode, { extensionPath: extDir(), globalStorageUri: { fsPath: gs } }, { files: [path.join(d, 'X-1_Token_Consumption_Dashboard.md')] });
  assert.strictEqual(r2, null);
  assert.match(g.seen.error, /the JSON has no "totals" object/);
  assert.ok(!fs.existsSync(path.join(gs, 'build-reports', 'X-1')));
});

test('extension: the command is contributed, registered, and its page assets ship in the vsix', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'vscode-extension/package.json'), 'utf8'));
  assert.ok(pkg.contributes.commands.some((c) => c.command === 'dewa.specBuilder.buildReport'));
  assert.match(fs.readFileSync(path.join(ROOT, 'vscode-extension/extension.js'), 'utf8'), /registerCommand\('dewa\.specBuilder\.buildReport'/);
  const vsix = fs.readFileSync(path.join(ROOT, 'scripts/build-vsix.js'), 'utf8');
  assert.match(vsix, /media\/reports\//);
  assert.match(vsix, /reports\/templates\//);
});

test('pricing: amounts are AIU × rate (× FX) and match the AIFC26-17 data pack; no rate, no amounts', () => {
  const D = require('../../reports/page/report-docs');
  const data = require('../../scripts/build-reports').dashboardData(fs.readFileSync(path.join(CASE, 'dashboard.md'), 'utf8'), 'AIFC26-17');
  const p = data.pricing, t = data.totals;
  assert.strictEqual(D.costLabel(t.aiu, p), 'AED 320.26 / USD 87.20');
  assert.deepStrictEqual(data.days.map((x) => D.money(x.aiu, p)), ['42.87', '277.39']);
  assert.strictEqual(D.money(data.phases[0].aiu, p), '30.34');
  assert.strictEqual(D.money(data.phases[11].aiu, p), '52.19');
  assert.strictEqual(D.money(t.aiu / t.sap_objects, p), '17.79');
  assert.strictEqual(D.money(t.aiu / t.calls, p), '0.82');
  assert.deepStrictEqual(p.avoidable_aiu.map((a) => D.money(a, p)), ['128.54', '146.90']);
  const md = D.dashboardMd({ id: 'AIFC26-17', dashboard: { data } }, []);
  assert.match(md, /\| Cost \| AED 320\.26 \/ USD 87\.20 \|/);
  assert.match(md, /## 6\. Pricing \(USD \/ AED\)[\s\S]*plan allowance[\s\S]*estimate – not measured[\s\S]*## 7\. Insights/);
  assert.strictEqual(D.cost(100, null), null);
  const bare = JSON.parse(JSON.stringify(data)); delete bare.pricing;
  const md2 = D.dashboardMd({ id: 'X', dashboard: { data: bare } }, []);
  assert.doesNotMatch(md2, /Pricing \(|\| Cost \||\| AED \|/);
  assert.match(md2, /## 6\. Insights/);
});
