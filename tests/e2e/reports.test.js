/* End-to-end: Copilot Build Reports (dist/Copilot-Build-Reports.html) – the AIFC26-17 case from reports/, a case
   without a dashboard, and the build script's checks. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const reports = require('../../scripts/build-reports');
const docx = require('../../scripts/report-docs');

const ROOT = path.join(__dirname, '..', '..');
const DATA = reports.dashboardData(fs.readFileSync(path.join(ROOT, 'reports/AIFC26-17/dashboard.md'), 'utf8'), 'AIFC26-17');

async function open(browser, file) {
  const p = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  p.errors = [];
  p.on('pageerror', (e) => p.errors.push(e.message));
  await p.goto('file://' + file);
  await p.waitForFunction(() => window.CBR);
  return p;
}

test('AIFC26-17: cover, KPIs from the JSON, charts, the as-built TS and the build summary', async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-page-')), 'Copilot-Build-Reports.html'); // never overwrite dist/
  const r = reports.build(ROOT, out);
  assert.ok(r.cases.includes('AIFC26-17'));
  const browser = await chromium.launch();
  try {
    const p = await open(browser, out);
    assert.match(await p.locator('.case.on').innerText(), /AIFC26-17[\s\S]*Bonus Automation/);
    assert.match(await p.locator('#cover-case').innerText(), /AIFC26-17/);
    const kpis = await p.locator('.kpis').innerText();
    assert.match(kpis, /1,049\.09/);
    assert.match(kpis, new RegExp(String(DATA.totals.calls)));
    assert.match(kpis, /91\.7 %/);
    assert.match(kpis, /6 \/ 6/);
    const model = await p.locator('.model').innerText();
    assert.match(model, /claude-opus-5\.5/);
    assert.match(model, /REASONING EFFORT[\s\S]*medium/i);
    assert.match(model, /× 15/);
    assert.match(kpis, /275 AIU[\s\S]*1\.16 AIU per ABAP line/);
    assert.match(kpis, /5 questions to the developer/);
    assert.strictEqual(await p.locator('svg[aria-label="AIU by phase"] rect.bar').count(), DATA.phases.length);
    assert.strictEqual(await p.locator('svg[aria-label="AIU by token type"] path.slice').count(), 4);
    assert.strictEqual(await p.locator('svg[aria-label="Context growth"] circle.pt').count(), DATA.context_growth.length);
    assert.strictEqual(await p.locator('svg[aria-label="Context growth"] line.mark').count(), DATA.cache_rewrites_after_idle.length);
    assert.strictEqual(await p.locator('svg[aria-label="Tool calls by tool"] rect.hbar').count(), Object.keys(DATA.tools).length);
    assert.strictEqual(await p.locator('.ins').count(), DATA.insights.length);
    assert.match(await p.locator('.bottom').innerText(), /1,049 AIU for 3 SAP objects/);

    await p.click('[data-tab="ts"]');
    const ts = await p.locator('.doc').innerText();
    assert.match(ts, /SAP Development Specification \(As-Built\)/);
    assert.match(ts, /Approval & Decisions/);
    assert.doesNotMatch(ts, /METHOD build_payload/i, 'lean TS: no source code copied in');
    assert.ok(await p.locator('.toc a').count() >= 13, 'contents from the headings');
    // long code blocks fold away on the page (any document)
    assert.match(await p.evaluate(() => window.CBR.md('```abap\n' + 'x\n'.repeat(40) + '```').html), /<details class="fold">[\s\S]*lines – show/);

    await p.click('[data-tab="summary"]');
    assert.match(await p.locator('.doc').innerText(), /Open items/);
    assert.deepStrictEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test('a case without a dashboard shows only its documents; the build rejects a dashboard JSON without totals', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-'));
  fs.mkdirSync(path.join(root, 'assets'));
  fs.copyFileSync(path.join(ROOT, 'assets/morohub-logo.png'), path.join(root, 'assets/morohub-logo.png'));
  fs.cpSync(path.join(ROOT, 'reports/page'), path.join(root, 'reports/page'), { recursive: true });
  fs.mkdirSync(path.join(root, 'reports/DOC-ONLY'), { recursive: true });
  fs.writeFileSync(path.join(root, 'reports/DOC-ONLY/ts-asbuilt.md'), '# Spec for a Power App\n\n## 1. Requirement\n\nA leave request app.\n');
  fs.writeFileSync(path.join(root, 'reports/DOC-ONLY/build-summary.md'), '# Build summary\n\n## Open items\n\n- none\n');
  const out = path.join(root, 'out.html');
  reports.build(root, out);
  const browser = await chromium.launch();
  try {
    const p = await open(browser, out);
    assert.deepStrictEqual(await p.locator('#tabs [data-tab]').evaluateAll((b) => b.map((x) => x.dataset.tab)), ['ts', 'summary']);
    assert.match(await p.locator('.doc').innerText(), /A leave request app/);
    assert.deepStrictEqual(p.errors, []);
  } finally {
    await browser.close();
  }
  fs.mkdirSync(path.join(root, 'reports/BAD'));
  fs.writeFileSync(path.join(root, 'reports/BAD/dashboard.md'), '# x\n\n```json\n{ "phases": [] }\n```\n');
  assert.throws(() => reports.build(root, out), /reports\/BAD\/dashboard\.md: the JSON has no "totals" object/);
  fs.writeFileSync(path.join(root, 'reports/BAD/dashboard.md'), '# x\n\nno data\n');
  assert.throws(() => reports.build(root, out), /no ```json block found/);
});

/* the stored entries of a .docx (js/docx.js writes them uncompressed) */
function unzipStored(buf) {
  const out = {};
  let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) {
    const size = buf.readUInt32LE(i + 18), n = buf.readUInt16LE(i + 26), x = buf.readUInt16LE(i + 28);
    const name = buf.slice(i + 30, i + 30 + n).toString();
    out[name] = buf.slice(i + 30 + n + x, i + 30 + n + x + size);
    i += 30 + n + x + size;
  }
  return out;
}
const pages = (pdf) => (pdf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
function pdfText(file) { try { return execFileSync('pdftotext', ['-layout', file, '-'], { encoding: 'utf8' }); } catch (e) { return null; } }

test('downloads: PDF (A4, manual cover, running header / page footer) and Word (DEWA format, chart pictures) per document and combined', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-files-'));
  const out = path.join(dir, 'Copilot-Build-Reports.html');
  const r = await reports.buildAll(ROOT, out, { filesDir: path.join(dir, 'reports') });
  assert.ok(r.files, r.warning || 'files built');
  const f = (name) => path.join(dir, 'reports', 'AIFC26-17', 'AIFC26-17_' + name);
  const names = ['Dashboard', 'Technical_Specification', 'Build_Summary', 'Copilot_Build_Report'];
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'reports', 'AIFC26-17')).sort(), names.flatMap((n) => ['AIFC26-17_' + n + '.docx', 'AIFC26-17_' + n + '.pdf']).sort());

  for (const n of names) {
    const pdf = fs.readFileSync(f(n + '.pdf'));
    assert.strictEqual(pdf.slice(0, 5).toString(), '%PDF-', n);
    assert.match(pdf.toString('latin1'), /\/MediaBox \[0 0 594\.9\d* 841\.9\d*\]/, n + ' is A4');
    assert.ok(pages(pdf) > 2, n + ' has pages');
  }
  assert.ok(pages(fs.readFileSync(f('Copilot_Build_Report.pdf'))) > pages(fs.readFileSync(f('Technical_Specification.pdf'))), 'combined = all three');
  const txt = pdfText(f('Technical_Specification.pdf'));
  if (txt !== null) { // poppler is optional on the test machine
    const pg = txt.split('\f');
    assert.match(pg[0].replace(/\s+/g, ''), /TechnicalSpecification[\s\S]*AIFC26-17[\s\S]*DEVELOPEDBY/, 'cover page'); // letter-spaced labels come out spaced
    assert.doesNotMatch(pg[0], /Page 1 of/, 'no footer on the cover');
    assert.match(pg[1], /AIFC26-17 · Technical Specification · Bonus Automation/, 'running header');
    assert.match(pg[1], /Page 2 of \d+/, 'page footer');
    assert.match(txt, /Approval & Decisions/);
    assert.match(txt, /ZCO_SI_O_N8N_AI_AGENT_OB/, 'interface mapping printed');
    assert.doesNotMatch(txt, /lines – show/, 'code not folded in the PDF');
  }

  const wd = unzipStored(fs.readFileSync(f('Dashboard.docx')));
  const media = Object.keys(wd).filter((k) => /^word\/media\/.*\.png$/.test(k));
  assert.strictEqual(media.length, docx.CHARTS.length, 'all 5 charts as pictures');
  media.forEach((k) => assert.strictEqual(wd[k].slice(1, 4).toString(), 'PNG'));
  const dd = wd['word/document.xml'].toString();
  assert.match(dd, /Copilot Build Report · Dashboard/);
  assert.match(dd, /w:fill="84BD00"/, 'green table headers');
  assert.match(dd, /1\. Headline KPIs/);
  assert.ok(wd['word/header1.xml'] && wd['word/footer1.xml']);
  const wt = unzipStored(fs.readFileSync(f('Technical_Specification.docx')))['word/document.xml'].toString();
  assert.match(wt, /TS-HR-AIFC26-17/, 'document ID from the TS control table');
  assert.match(wt, /13\. Approval &amp; Decisions/);
  assert.match(wt, />Overview</, 'intro kept');
  const wa = unzipStored(fs.readFileSync(f('Copilot_Build_Report.docx')))['word/document.xml'].toString();
  ['>Dashboard<', '>Technical Specification<', '>Build Summary<'].forEach((h) => assert.ok(wa.includes(h), h));
  assert.ok((wa.match(/w:type="page"/g) || []).length >= 4, 'each document from a new page');

  // the page: download bar → the embedded file with the right name
  const browser = await chromium.launch();
  try {
    const p = await open(browser, out);
    assert.match(await p.locator('.dl').innerText(), /download[\s\S]*Dashboard[\s\S]*PDF[\s\S]*Word[\s\S]*All documents/i);
    let dl = await Promise.all([p.waitForEvent('download'), p.click('[data-dl="dashboard|pdf"]')]);
    assert.strictEqual(dl[0].suggestedFilename(), 'AIFC26-17_Dashboard.pdf');
    await p.click('[data-tab="ts"]');
    dl = await Promise.all([p.waitForEvent('download'), p.click('[data-dl="ts|docx"]')]);
    assert.strictEqual(dl[0].suggestedFilename(), 'AIFC26-17_Technical_Specification.docx');
    assert.deepStrictEqual(fs.readFileSync(await dl[0].path()), fs.readFileSync(f('Technical_Specification.docx')));
    dl = await Promise.all([p.waitForEvent('download'), p.click('[data-dl="all|pdf"]')]);
    assert.strictEqual(dl[0].suggestedFilename(), 'AIFC26-17_Copilot_Build_Report.pdf');
    assert.deepStrictEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test('js/docx.js: ```image N becomes a picture and \\pagebreak a page break; the builder\'s Word output is unchanged without them', () => {
  const W = reports.wordWriter(ROOT);
  const png = { png: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]), w: 400, h: 200 };
  const a = unzipStored(Buffer.from(W.fromMarkdown('# T\n\n## One\n\n```image 0\nA chart\n```\n\n\\pagebreak\n\n## Two\n', { title: 'T' }, { pictures: [png] })));
  const xml = a['word/document.xml'].toString();
  assert.ok(a['word/media/flow1.png'], 'picture stored');
  assert.match(xml, /<w:drawing>/);
  assert.match(xml, /A chart/);
  assert.match(xml, /w:br w:type="page"/);
  const plain = unzipStored(Buffer.from(W.fromMarkdown('## One\n\n| a | b |\n|---|---|\n| 1 | 2 |\n')))['word/document.xml'].toString();
  assert.match(plain, /w:fill="E6F4CF"/, 'builder table header colour unchanged');
  assert.doesNotMatch(plain, /w:drawing/);
});

test('default format: AIFC26-17 follows the templates; a missing section is reported, and fails with strict', async () => {
  assert.deepStrictEqual(reports.formatCheck(ROOT, reports.loadAll(ROOT)), []);
  assert.strictEqual(reports.headingKey('## 4. Facts checked in SBE (these replace …)'), '4 facts');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-fmt-'));
  fs.mkdirSync(path.join(root, 'assets'));
  fs.copyFileSync(path.join(ROOT, 'assets/morohub-logo.png'), path.join(root, 'assets/morohub-logo.png'));
  fs.cpSync(path.join(ROOT, 'reports/page'), path.join(root, 'reports/page'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'reports/templates'), path.join(root, 'reports/templates'), { recursive: true });
  fs.mkdirSync(path.join(root, 'reports/X-1'));
  fs.writeFileSync(path.join(root, 'reports/X-1/ts-asbuilt.md'), fs.readFileSync(path.join(ROOT, 'reports/AIFC26-17/ts-asbuilt.md'), 'utf8').replace(/^## 10\. Testing$/m, '## 10. Checks'));
  const msgs = [];
  const r = await reports.buildAll(root, path.join(root, 'out.html'), { noFiles: true, log: (m) => msgs.push(m) });
  assert.deepStrictEqual(r.warnings, ['reports/X-1/ts-asbuilt.md: missing "## 10. Testing"']);
  assert.ok(msgs.some((m) => /format: .*missing "## 10\. Testing"/.test(m)));
  await assert.rejects(reports.buildAll(root, path.join(root, 'out.html'), { noFiles: true, strict: true }), /1 format problem/);
});
