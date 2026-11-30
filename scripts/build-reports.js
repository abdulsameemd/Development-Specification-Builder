#!/usr/bin/env node
// Builds dist/Copilot-Build-Reports.html: one offline page with every application built through Copilot.
// Each folder reports/<ID>/ holds the files Copilot writes at the end of a build:
//   dashboard.md      token / AIU data pack with one ```json block (see reports/README.md for the keys)
//   ts-asbuilt.md     the as-built Technical Specification
//   build-summary.md  the build summary
//   report.json       optional: { title, module, date, developer, system, status, chips: [] }
// The page offers every document as a download in PDF and Word (aligned to the DEWA manual format). The files are
// made here with Playwright (PDF: the page's print layout, A4) and the builder's js/docx.js (Word); they are written
// to dist/reports/<ID>/ and embedded in the page. Without Playwright / Chromium the page is built without downloads.
// Run: node scripts/build-reports.js [--no-files]  (npm run build:reports)
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const docs = require('./report-docs');

const REQUIRED = ['totals'];
const TOTALS = ['calls', 'aiu'];

/* the JSON block of a dashboard data pack → object (throws with a clear message) */
function dashboardData(md, where) {
  const m = /```json\s*\n([\s\S]*?)\n```/.exec(String(md).replace(/\r/g, ''));
  if (!m) throw new Error(where + ': no ```json block found – the dashboard data pack needs its machine-readable JSON (see reports/README.md)');
  let d;
  try { d = JSON.parse(m[1]); } catch (e) { throw new Error(where + ': the ```json block is not valid JSON – ' + e.message); }
  REQUIRED.forEach((k) => { if (!d[k] || typeof d[k] !== 'object') throw new Error(where + ': the JSON has no "' + k + '" object'); });
  TOTALS.forEach((k) => { if (typeof d.totals[k] !== 'number') throw new Error(where + ': totals.' + k + ' must be a number'); });
  return d;
}

function firstHeading(md) { const m = /^#\s+(.+)$/m.exec(String(md || '')); return m ? m[1].trim() : ''; }
function readIf(p) { return fs.existsSync(p) ? fs.readFileSync(p, 'utf8').replace(/\r/g, '') : ''; }

/* reports/<ID>/ → case */
function loadCase(dir) {
  const id = path.basename(dir);
  const dash = readIf(path.join(dir, 'dashboard.md'));
  const ts = readIf(path.join(dir, 'ts-asbuilt.md'));
  const summary = readIf(path.join(dir, 'build-summary.md'));
  if (!dash && !ts && !summary) return null;
  const extra = fs.existsSync(path.join(dir, 'report.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')) : {};
  const data = dash ? dashboardData(dash, 'reports/' + id + '/dashboard.md') : null;
  const title = extra.title || (data && data.project) || firstHeading(summary) || firstHeading(ts) || id;
  const date = extra.date || (data && data.window && String(data.window.start).slice(0, 10)) || '';
  return {
    id: id,
    meta: Object.assign({ title: title, date: date, model: data && data.model ? data.model : '' }, extra),
    dashboard: dash ? { md: dash, data: data } : null,
    ts: ts,
    summary: summary
  };
}

function loadAll(root) {
  const dir = path.join(root, 'reports');
  return fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== 'page' && !e.name.startsWith('.'))
    .map((e) => loadCase(path.join(dir, e.name)))
    .filter(Boolean)
    .sort((a, b) => (b.meta.date || '').localeCompare(a.meta.date || '') || a.id.localeCompare(b.id));
}

/* files: { <ID>: { dashboard|ts|summary|all: { pdf, docx } (base64) } } – embedded as downloads */
function build(root, outFile, files) {
  const page = path.join(root, 'reports', 'page');
  const read = (p) => fs.readFileSync(path.join(page, p), 'utf8');
  const cases = loadAll(root);
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets', 'morohub-logo.png')).toString('base64');
  const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  let html = read('report.html');
  html = html.split('../../assets/morohub-logo.png').join(logo);
  html = html.replace('<link rel="stylesheet" href="report.css">', () => '<style>\n' + read('report.css') + '\n</style>');
  html = html.replace('<!-- CASES -->', () => '<script>window.CBR_CASES = ' + safe(JSON.stringify(cases)) + ';' + (files ? '\nwindow.CBR_FILES = ' + safe(JSON.stringify(files)) + ';' : '') + '</script>');
  html = html.replace('<script src="report.js"></script>', () => '<script>\n' + safe(read('report.js')) + '\n</script>');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html);
  return { file: outFile, cases: cases.map((c) => c.id), kb: Math.round(html.length / 1024) };
}

/* js/docx.js (the builder's DEWA Word writer) in a sandbox → APB.docx */
function wordWriter(root) {
  const ctx = vm.createContext({ window: {}, TextEncoder: TextEncoder, console: console });
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'docx.js'), 'utf8'), ctx, { filename: 'docx.js' });
  return ctx.window.APB.docx;
}

const DOCS = ['dashboard', 'ts', 'summary'];

/* ------------------------------------------------------------ the default format (reports/templates/) */
const TEMPLATES = { dashboard: 'dashboard.template.md', ts: 'ts-asbuilt.template.md', summary: 'build-summary.template.md' };
const FILES_OF = { dashboard: 'dashboard.md', ts: 'ts-asbuilt.md', summary: 'build-summary.md' };
/* "## 4. Facts checked in SBE (…)" → "4 facts"; "## Appendix A – …" → "appendix a" */
function headingKey(h) {
  const t = h.replace(/^##\s+/, '').trim();
  let m = /^(\d+[A-Z]?)\.?\s+([A-Za-z]+)/.exec(t);
  if (m) return m[1] + ' ' + m[2].toLowerCase();
  m = /^appendix\s+([A-Z])/i.exec(t);
  return m ? 'appendix ' + m[1].toLowerCase() : t.toLowerCase();
}
function h2(md) { return String(md || '').replace(/\r/g, '').replace(/```[\s\S]*?```/g, '').split('\n').filter((l) => /^##\s/.test(l)); }
/* every case file against its template → ['reports/<ID>/ts-asbuilt.md: missing "## 10. Testing"', …] */
function formatCheck(root, cases) {
  const out = [];
  cases.forEach((c) => {
    Object.keys(TEMPLATES).forEach((d) => {
      const md = d === 'dashboard' ? c.dashboard && c.dashboard.md : c[d];
      if (!md) return;
      const tpl = h2(fs.readFileSync(path.join(root, 'reports', 'templates', TEMPLATES[d]), 'utf8'));
      const have = new Set(h2(md).map(headingKey));
      tpl.filter((h) => !/only if/i.test(h)).forEach((h) => {
        if (!have.has(headingKey(h))) out.push('reports/' + c.id + '/' + FILES_OF[d] + ': missing "' + h.replace(/\s*<[^>]*>/g, ' …').trim() + '"');
      });
    });
  });
  return out;
}

/* vscode-extension-addon/agents/dewa-build-report.prompt.md – the /dewa-build-report command for Copilot Chat,
   generated from the three templates (one source) */
function promptFile(root) {
  const tpl = (f) => fs.readFileSync(path.join(root, 'reports', 'templates', f), 'utf8').replace(/\r/g, '').trim();
  return ['---',
    "description: 'DEWA Copilot Build Report – after a development, write the dashboard, the as-built TS and the build summary in the DEWA default format.'",
    "mode: 'agent'",
    '---',
    '',
    '# /dewa-build-report – the three build-report files in the DEWA default format',
    '',
    'Run this at the **end of a development, in the same chat**, so everything below comes from this session. Write three Markdown files:',
    '',
    '| File | Template | Put it in the repo as |',
    '|---|---|---|',
    '| `<ID>_Token_Consumption_Dashboard.md` | A – Dashboard | `reports/<ID>/dashboard.md` |',
    '| `<ID>_TS_AsBuilt.md` | B – As-built Technical Specification | `reports/<ID>/ts-asbuilt.md` |',
    '| `<ID>_Build_Summary.md` | C – Build summary | `reports/<ID>/build-summary.md` |',
    '',
    '**Rules**',
    '',
    '1. `<ID>` is the requirement / RICEFW ID (e.g. AIFC26-17). If you do not know it, ask once before writing.',
    '2. Use each template **exactly**: the same `#` / `##` headings in the same order, the same table headers, the same item tables. Replace every `<placeholder>`; delete the HTML comments. Delete a row or a sub-section only where the template says it is optional or it does not apply.',
    '3. **Facts only from this session:** the specification, what you read in SAP, the answers the developer confirmed, the objects you created and the **real** results of syntax check, activation, ABAP Unit and ATC. Never invent or estimate. Anything still open is `[OPEN]`.',
    '4. **Dashboard numbers are measured** from the Copilot session store (one row per model call) and the session event log (tool calls). If you cannot read them, say "Session store not available – no measured numbers" and leave the JSON `totals` out. Never estimate tokens or AIU.',
    '5. Name the model you ran on and its reasoning effort in the dashboard item table, §1 and the JSON `model_info`.',
    '6. The as-built TS stays lean: no source code, no business-process tables, no table that repeats another section.',
    '7. Do not change anything in SAP while writing these files.',
    '8. At the end, list the three files and tell the developer: copy them to `reports/<ID>/` with the names above and run `npm run build:reports` – the Copilot Build Reports page and its PDF / Word downloads are created from them.',
    '',
    '## Template A – Dashboard',
    '',
    '````markdown', tpl(TEMPLATES.dashboard), '````',
    '',
    '## Template B – As-built Technical Specification',
    '',
    '````markdown', tpl(TEMPLATES.ts), '````',
    '',
    '## Template C – Build summary',
    '',
    '````markdown', tpl(TEMPLATES.summary), '````',
    ''].join('\n');
}
const PROMPT_FILE = 'vscode-extension-addon/agents/dewa-build-report.prompt.md';
function docsOf(c) { return DOCS.filter((d) => d === 'dashboard' ? c.dashboard && c.dashboard.data : c[d]); }

/* PDF + Word for every document of every case (and the combined report) → { id: { doc: { pdf: Buffer, docx: Buffer } } } */
async function makeFiles(root, pageFile, cases, log) {
  let chromium;
  try { chromium = require('playwright').chromium; } catch (e) { throw new Error('Playwright is not installed (npm install)'); }
  const docx = wordWriter(root);
  const browser = await chromium.launch();
  const out = {};
  try {
    for (const c of cases) {
      const list = docsOf(c);
      if (!list.length) continue;
      out[c.id] = {};
      const open = async (scale) => {
        const p = await browser.newPage({ viewport: { width: 1100, height: 1400 }, deviceScaleFactor: scale || 1 });
        await p.goto('file://' + pageFile + '?print=1');
        await p.waitForFunction(() => window.CBR && window.CBR.printDoc);
        return p;
      };
      // chart pictures for Word (2x, from the print layout so they have the document width)
      const pictures = [], charts = [];
      if (list.includes('dashboard')) {
        const p = await open(2);
        await p.evaluate((id) => window.CBR.printDoc(id, ['dashboard']), c.id);
        for (const ch of docs.CHARTS) {
          const loc = p.locator('svg.chart[aria-label="' + ch[0] + '"]');
          if (!await loc.count()) continue;
          const box = await loc.first().boundingBox();
          pictures.push({ png: new Uint8Array(await loc.first().screenshot({ omitBackground: false })), w: Math.round(box.width), h: Math.round(box.height) });
          charts.push(ch[0]);
        }
        await p.close();
      }
      for (const d of list.concat(list.length > 1 ? ['all'] : [])) {
        const p = await open(1);
        await p.evaluate((a) => window.CBR.printDoc(a[0], a[1]), [c.id, d === 'all' ? list : [d]]);
        await p.emulateMedia({ media: 'print' });
        await p.evaluate(() => document.fonts && document.fonts.ready);
        const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
        await p.close();
        const md = d === 'dashboard' ? docs.dashboardMd(c, charts) : d === 'all' ? docs.combinedMd(c, charts) : docs.wordMd(c[d]);
        const word = docx.fromMarkdown(md, docs.metaFor(c, d), { pictures: pictures });
        out[c.id][d] = { pdf: Buffer.from(pdf), docx: Buffer.from(word) };
        if (log) log('  ' + c.id + ' · ' + docs.DOC_LABEL[d] + ': PDF ' + Math.round(pdf.length / 1024) + ' KB, Word ' + Math.round(word.length / 1024) + ' KB');
      }
    }
  } finally {
    await browser.close();
  }
  return out;
}

const FILE_NAME = { dashboard: 'Dashboard', ts: 'Technical_Specification', summary: 'Build_Summary', all: 'Copilot_Build_Report' };

/* the page + (unless opts.noFiles) the PDF / Word downloads, written to dist/reports/<ID>/ and embedded */
async function buildAll(root, outFile, opts) {
  opts = opts || {};
  const log = opts.log || function () {};
  const warnings = formatCheck(root, loadAll(root));
  warnings.forEach((w) => log('format: ' + w));
  if (opts.strict && warnings.length) throw new Error(warnings.length + ' format problem(s) – see the templates in reports/templates/');
  const r = Object.assign(build(root, outFile), { warnings: warnings });
  if (opts.noFiles) return Object.assign(r, { files: null });
  let made;
  try {
    made = await makeFiles(root, outFile, loadAll(root), log);
  } catch (e) {
    log('build-reports: downloads not built – ' + e.message + ' (run: npx playwright install chromium)');
    return Object.assign(r, { files: null, warning: e.message });
  }
  const embed = {}, written = [];
  const dir = opts.filesDir || path.join(path.dirname(outFile), 'reports');
  Object.keys(made).forEach((id) => {
    embed[id] = {};
    fs.mkdirSync(path.join(dir, id), { recursive: true });
    Object.keys(made[id]).forEach((d) => {
      embed[id][d] = {};
      ['pdf', 'docx'].forEach((fmt) => {
        const f = path.join(dir, id, id + '_' + FILE_NAME[d] + '.' + fmt);
        fs.writeFileSync(f, made[id][d][fmt]);
        written.push(f);
        embed[id][d][fmt] = made[id][d][fmt].toString('base64');
      });
    });
  });
  const r2 = build(root, outFile, embed);
  return Object.assign(r2, { files: written });
}

if (require.main === module) {
  const root = path.join(__dirname, '..');
  if (process.argv.includes('--prompt')) {
    fs.writeFileSync(path.join(root, PROMPT_FILE), promptFile(root));
    console.log('wrote ' + PROMPT_FILE);
    process.exit(0);
  }
  buildAll(root, path.join(root, 'dist', 'Copilot-Build-Reports.html'), { noFiles: process.argv.includes('--no-files'), strict: process.argv.includes('--strict'), log: (m) => console.log(m) })
    .then((r) => console.log('wrote ' + path.relative(root, r.file) + ' (' + r.kb + ' KB) – ' + r.cases.length + ' application(s): ' + r.cases.join(', ') +
      (r.files ? ' – ' + r.files.length + ' PDF / Word files in dist/reports/' : ' – without downloads')))
    .catch((e) => { console.error('build-reports: ' + e.message); process.exit(1); });
}

module.exports = { formatCheck: formatCheck, headingKey: headingKey, promptFile: promptFile, PROMPT_FILE: PROMPT_FILE, build: build, buildAll: buildAll, makeFiles: makeFiles, loadAll: loadAll, loadCase: loadCase, dashboardData: dashboardData, wordWriter: wordWriter };
