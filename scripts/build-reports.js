#!/usr/bin/env node
// Builds dist/Copilot-Build-Reports.html: one offline page with every application built through Copilot.
// Each folder reports/<ID>/ holds the three files /dewa-build-report writes at the end of a build (default format:
// reports/templates/):
//   dashboard.md      token / AIU data pack with one ```json block
//   ts-asbuilt.md     the as-built Technical Specification
//   build-summary.md  the build summary
//   report.json       optional: { title, module, date, developer, system, status, chips: [] }
// The page makes the PDF / Word of every document when the user clicks the download button (nothing is generated
// here by default). The same page is built by the extension command "DEWA: Create build report page"; both use
// vscode-extension-addon/src/reportPage.js.
// Run: node scripts/build-reports.js [--strict] [--files] [--prompt]
//   --strict  a format problem (missing section) is an error, not a warning
//   --files   also write the PDF / Word files to dist/reports/<ID>/ (needs Playwright with Chromium)
//   --prompt  regenerate vscode-extension-addon/agents/dewa-build-report.prompt.md from the templates
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const core = require('../vscode-extension-addon/src/reportPage');
const docs = require('../reports/page/report-docs');

const dashboardData = core.dashboardData;
const headingKey = core.headingKey;
function readIf(p) { return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : ''; }

/* reports/<ID>/ → case */
function loadCase(dir) {
  const id = path.basename(dir);
  const extra = fs.existsSync(path.join(dir, 'report.json')) ? JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8')) : {};
  return core.makeCase(id, { dashboard: readIf(path.join(dir, 'dashboard.md')), ts: readIf(path.join(dir, 'ts-asbuilt.md')), summary: readIf(path.join(dir, 'build-summary.md')) }, extra, 'reports/' + id);
}

function loadAll(root) {
  const dir = path.join(root, 'reports');
  return core.sortCases(fs.readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name !== 'page' && e.name !== 'templates' && !e.name.startsWith('.'))
    .map((e) => loadCase(path.join(dir, e.name)))
    .filter(Boolean));
}

/* the page assets of the repo (the extension ships the same files in media/reports/) */
function assets(root) {
  const page = (f) => fs.readFileSync(path.join(root, 'reports', 'page', f), 'utf8');
  return { html: page('report.html'), css: page('report.css'), js: page('report.js'), docsJs: page('report-docs.js'),
    docxJs: fs.readFileSync(path.join(root, 'js', 'docx.js'), 'utf8'),
    htmlDewa: page('report-dewa.html'), cssDewa: page('report-dewa.css'),
    dewaLogo: 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, 'assets', 'dewa-logo.svg')).toString('base64'),
    logo: 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, 'assets', 'moro-logo.svg')).toString('base64') }; // vector MORO logo (sharp at any size)
}
function templates(root) {
  const out = {};
  Object.keys(core.TEMPLATES).forEach((d) => { out[d] = fs.readFileSync(path.join(root, 'reports', 'templates', core.TEMPLATES[d]), 'utf8'); });
  return out;
}
function formatCheck(root, cases) { return core.formatCheck(cases, templates(root)); }

function brandDewa(root) { return JSON.parse(fs.readFileSync(path.join(root, 'reports', 'brand-dewa.json'), 'utf8')); }

/* the MORO page (outFile) and, next to it, the DEWA edition (Copilot-Build-Reports-DEWA.html) */
function build(root, outFile) {
  const cases = loadAll(root), a = assets(root);
  const html = core.render(cases, a);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html);
  const dewaFile = path.join(path.dirname(outFile), path.basename(outFile, '.html') + '-DEWA.html');
  fs.writeFileSync(dewaFile, core.render(cases, a, brandDewa(root)));
  return { file: outFile, dewaFile: dewaFile, cases: cases.map((c) => c.id), kb: Math.round(html.length / 1024) };
}

/* js/docx.js (the builder's DEWA Word writer) in a sandbox → APB.docx */
function wordWriter(root) {
  const ctx = vm.createContext({ window: {}, TextEncoder: TextEncoder, console: console });
  vm.runInContext(fs.readFileSync(path.join(root, 'js', 'docx.js'), 'utf8'), ctx, { filename: 'docx.js' });
  return ctx.window.APB.docx;
}

const DOCS = core.DOCS;
function docsOf(c) { return DOCS.filter((d) => d === 'dashboard' ? c.dashboard && c.dashboard.data : c[d]); }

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
    '8. **Updates after change requests:** when the files already exist (a later development day, change requests, code review fixes), rewrite each file completely in its template format – one version of the truth, not an addendum. The TS keeps its 13 sections (fold the changes into them, extend the version line and the decisions), never appends the source code or the old long sections; the summary keeps its 7 sections (change requests as 1.1, the code review as 6.1 under Checks run).',
    '9. **The dashboard always has its ```json block.** For a build over several days add `days` (one entry per day: date, label, calls, input, cache_read, cache_write, fresh_input, output, aiu) and use the development steps as `phases`. Put the DEWA agent that built it in `model_info.agent` (e.g. `dewa-abap`); the Portfolio view groups the builds by it. Leave out what was not measured (e.g. tool calls, context growth) and write "Not measured in this data pack" under that section – never estimate.',
    '10. **Pricing only with a known rate:** add §11 Pricing and the JSON `pricing` key (`usd_per_aiu`, `currency`, `fx`, `source`, `note`) only when the developer gives a rate or the organisation has an agreed one – never guess a price. Always state that it is the list price beyond the Copilot plan allowance (the invoice impact may be lower or zero), and label any saving as an estimate (`avoidable_aiu`). The page computes the amounts from the AIU.',
    '11. At the end, list the three files and tell the developer the next step: in VS Code run **DEWA: Create build report page** and pick the three files – one HTML page with the Dashboard / Technical Specification / Build Summary tabs is created (PDF and Word are downloaded from the page). In the repository the same page is built by copying them to `reports/<ID>/` with the names above and running `npm run build:reports`.',
    '',
    '## Template A – Dashboard',
    '',
    '````markdown', tpl(core.TEMPLATES.dashboard), '````',
    '',
    '## Template B – As-built Technical Specification',
    '',
    '````markdown', tpl(core.TEMPLATES.ts), '````',
    '',
    '## Template C – Build summary',
    '',
    '````markdown', tpl(core.TEMPLATES.summary), '````',
    ''].join('\n');
}
const PROMPT_FILE = 'vscode-extension-addon/agents/dewa-build-report.prompt.md';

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

/* the page; with opts.files also the PDF / Word files in dist/reports/<ID>/ (optional export – the page makes them
   on click anyway) */
async function buildAll(root, outFile, opts) {
  opts = opts || {};
  const log = opts.log || function () {};
  const warnings = formatCheck(root, loadAll(root));
  warnings.forEach((w) => log('format: ' + w));
  if (opts.strict && warnings.length) throw new Error(warnings.length + ' format problem(s) – see the templates in reports/templates/');
  const r = Object.assign(build(root, outFile), { warnings: warnings, files: null });
  if (!opts.files) return r;
  const made = await makeFiles(root, outFile, loadAll(root), log);
  const written = [];
  const dir = opts.filesDir || path.join(path.dirname(outFile), 'reports');
  Object.keys(made).forEach((id) => {
    fs.mkdirSync(path.join(dir, id), { recursive: true });
    Object.keys(made[id]).forEach((d) => {
      ['pdf', 'docx'].forEach((fmt) => {
        const f = path.join(dir, id, id + '_' + FILE_NAME[d] + '.' + fmt);
        fs.writeFileSync(f, made[id][d][fmt]);
        written.push(f);
      });
    });
  });
  return Object.assign(r, { files: written });
}

if (require.main === module) {
  const root = path.join(__dirname, '..');
  if (process.argv.includes('--prompt')) {
    fs.writeFileSync(path.join(root, PROMPT_FILE), promptFile(root));
    console.log('wrote ' + PROMPT_FILE);
    process.exit(0);
  }
  buildAll(root, path.join(root, 'dist', 'Copilot-Build-Reports.html'), { files: process.argv.includes('--files'), strict: process.argv.includes('--strict'), log: (m) => console.log(m) })
    .then((r) => console.log('wrote ' + path.relative(root, r.file) + ' + ' + path.basename(r.dewaFile) + ' (' + r.kb + ' KB) – ' + r.cases.length + ' application(s): ' + r.cases.join(', ') +
      (r.files ? ' – ' + r.files.length + ' PDF / Word files in dist/reports/' : ' – PDF / Word are made in the page on download')))
    .catch((e) => { console.error('build-reports: ' + e.message); process.exit(1); });
}

module.exports = { formatCheck: formatCheck, headingKey: headingKey, promptFile: promptFile, PROMPT_FILE: PROMPT_FILE, build: build, buildAll: buildAll, makeFiles: makeFiles,
  loadAll: loadAll, loadCase: loadCase, brandDewa: brandDewa, dashboardData: dashboardData, wordWriter: wordWriter, assets: assets, templates: templates };
