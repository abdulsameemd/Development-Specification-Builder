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
const docx = require('../../reports/page/report-docs');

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
    // AIFC26-17 v1.7 data pack: SAP development over two days (30-Nov + 08-Dec), measured numbers only
    assert.match(kpis, /8,720\.49/);
    assert.match(kpis, new RegExp(String(DATA.totals.calls)));
    assert.match(kpis, /93\.2 %/);
    assert.match(kpis, /19 \/ 19/);
    assert.match(kpis, /484 AIU[\s\S]*4\.45 AIU per ABAP line/);
    assert.doesNotMatch(kpis, /PEAK CONTEXT|MODEL TIME|TOOL CALLS/i, 'KPIs without data are hidden, not shown as –');
    const model = await p.locator('.model').innerText();
    assert.match(model, /claude-opus-5\.5/);
    assert.match(model, /REASONING EFFORT[\s\S]*medium/i);
    assert.match(model, /DAYS[\s\S]*30-Nov[\s\S]*08-Dec/i);
    const days = await p.locator('.panel .tw').first().innerText();
    assert.match(days, /30-Nov \(first build\)[\s\S]*1,167\.32[\s\S]*08-Dec[\s\S]*7,553\.17[\s\S]*86\.6 %/, 'per-day table');
    assert.strictEqual(await p.locator('svg[aria-label="AIU by phase"] rect.bar').count(), DATA.phases.length);
    assert.strictEqual(DATA.phases.length, 12);
    assert.strictEqual(await p.locator('svg[aria-label="AIU by token type"] path.slice').count(), 4);
    for (const missing of ['Context growth', 'Tool calls by group', 'Tool calls by tool']) assert.strictEqual(await p.locator('svg[aria-label="' + missing + '"]').count(), 0, missing + ': not measured → no chart');
    assert.strictEqual(await p.locator('.ins').count(), DATA.insights.length);
    assert.match(await p.locator('.bottom').innerText(), /8,720 AIU for 18 SAP objects, ABAP Unit 19\/19/);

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
  fs.copyFileSync(path.join(ROOT, 'assets/moro-logo.svg'), path.join(root, 'assets/moro-logo.svg'));
  fs.copyFileSync(path.join(ROOT, 'assets/dewa-logo.svg'), path.join(root, 'assets/dewa-logo.svg'));
  fs.mkdirSync(path.join(root, 'reports'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'reports/brand-dewa.json'), path.join(root, 'reports/brand-dewa.json'));
  fs.mkdirSync(path.join(root, 'js')); fs.copyFileSync(path.join(ROOT, 'js/docx.js'), path.join(root, 'js/docx.js')); // the page carries the Word writer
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

test('downloads are made in the page on click: Word (DEWA format, chart pictures) and PDF (print layout: A4, manual cover, running header, Page X of Y); nothing pre-built', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-dl-'));
  const out = path.join(dir, 'Copilot-Build-Reports.html');
  const r = await reports.buildAll(ROOT, out, {});
  assert.strictEqual(r.files, null, 'no PDF / Word files by default');
  assert.ok(!fs.existsSync(path.join(dir, 'reports')));
  assert.doesNotMatch(fs.readFileSync(out, 'utf8'), /CBR_FILES/);

  const browser = await chromium.launch();
  try {
    const p = await open(browser, out);
    const word = async (doc) => {
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-dl="' + doc + '|docx"]')]);
      return { name: dl.suggestedFilename(), parts: unzipStored(fs.readFileSync(await dl.path())) };
    };
    assert.match(await p.locator('.dl').innerText(), /download[\s\S]*Dashboard[\s\S]*PDF[\s\S]*Word[\s\S]*All documents[\s\S]*Save as PDF/i);
    const wd = await word('dashboard');
    assert.strictEqual(wd.name, 'AIFC26-17_Dashboard.docx');
    const media = Object.keys(wd.parts).filter((k) => /^word\/media\/.*\.png$/.test(k));
    assert.strictEqual(media.length, 2, 'the charts the data pack has (AIU by phase, AIU by token type) as pictures');
    media.forEach((k) => assert.strictEqual(wd.parts[k].slice(1, 4).toString(), 'PNG'));
    const dd = wd.parts['word/document.xml'].toString();
    assert.match(dd, /Copilot Build Report · Dashboard/);
    assert.match(dd, /w:fill="84BD00"/, 'green table headers');
    assert.match(dd, /claude-opus-5\.5/, 'the model in the KPI table');
    assert.ok(wd.parts['word/header1.xml'] && wd.parts['word/footer1.xml']);
    await p.click('[data-tab="ts"]');
    const wt = await word('ts');
    assert.strictEqual(wt.name, 'AIFC26-17_Technical_Specification.docx');
    const tx = wt.parts['word/document.xml'].toString();
    assert.match(tx, /TS-HR-AIFC26-17/, 'document ID from the TS control table');
    assert.match(tx, /13\. Approval &amp; Decisions/);
    const wa = (await word('all')).parts['word/document.xml'].toString();
    ['>Dashboard<', '>Technical Specification<', '>Build Summary<'].forEach((h) => assert.ok(wa.includes(h), h));
    assert.ok((wa.match(/w:type="page"/g) || []).length >= 4, 'each document from a new page');

    // PDF button → the print layout is printed (the browser's "Save as PDF"), then the page comes back
    await p.evaluate(() => { window.__printed = []; window.print = () => window.__printed.push([document.body.className, document.title, document.querySelectorAll('.pdoc').length, !!document.querySelector('.pcover')]); });
    await p.click('[data-dl="all|pdf"]');
    await p.waitForFunction(() => window.__printed.length && document.body.className !== 'print');
    assert.deepStrictEqual(await p.evaluate(() => window.__printed[0]), ['print', 'AIFC26-17_Copilot_Build_Report', 3, true]);
    assert.ok(await p.locator('#case-list .case.on').count(), 'page restored after printing');

    // the print layout as a real PDF: A4, cover without footer, running header, page numbers
    await p.evaluate(() => window.CBR.printDoc('AIFC26-17', ['ts']));
    await p.emulateMedia({ media: 'print' });
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    assert.match(pdf.toString('latin1'), /\/MediaBox \[0 0 594\.9\d* 841\.9\d*\]/, 'A4');
    assert.ok(pages(pdf) > 3);
    const pf = path.join(dir, 'ts.pdf');
    fs.writeFileSync(pf, pdf);
    const txt = pdfText(pf);
    if (txt !== null) { // poppler is optional on the test machine
      const pg = txt.split('\f');
      assert.match(pg[0].replace(/\s+/g, ''), /TechnicalSpecification[\s\S]*AIFC26-17[\s\S]*DEVELOPEDBY/, 'cover page');
      assert.doesNotMatch(pg[0], /Page 1 of/, 'no footer on the cover');
      assert.match(pg[1], /AIFC26-17 · Technical Specification · Bonus Automation/, 'running header');
      assert.match(pg[1], /Page 2 of \d+/, 'page footer');
      assert.match(txt, /Approval & Decisions/);
    }
    assert.deepStrictEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test('optional export: --files writes the PDF / Word of every document to dist/reports/<ID>/', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-files-'));
  const r = await reports.buildAll(ROOT, path.join(dir, 'page.html'), { files: true, filesDir: path.join(dir, 'reports') });
  const names = ['Dashboard', 'Technical_Specification', 'Build_Summary', 'Copilot_Build_Report'];
  assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'reports', 'AIFC26-17')).sort(), names.flatMap((n) => ['AIFC26-17_' + n + '.docx', 'AIFC26-17_' + n + '.pdf']).sort());
  assert.strictEqual(r.files.length, 8);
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
  fs.copyFileSync(path.join(ROOT, 'assets/moro-logo.svg'), path.join(root, 'assets/moro-logo.svg'));
  fs.copyFileSync(path.join(ROOT, 'assets/dewa-logo.svg'), path.join(root, 'assets/dewa-logo.svg'));
  fs.mkdirSync(path.join(root, 'reports'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'reports/brand-dewa.json'), path.join(root, 'reports/brand-dewa.json'));
  fs.mkdirSync(path.join(root, 'js')); fs.copyFileSync(path.join(ROOT, 'js/docx.js'), path.join(root, 'js/docx.js')); // the page carries the Word writer
  fs.cpSync(path.join(ROOT, 'reports/page'), path.join(root, 'reports/page'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'reports/templates'), path.join(root, 'reports/templates'), { recursive: true });
  fs.mkdirSync(path.join(root, 'reports/X-1'));
  fs.writeFileSync(path.join(root, 'reports/X-1/ts-asbuilt.md'), fs.readFileSync(path.join(ROOT, 'reports/AIFC26-17/ts-asbuilt.md'), 'utf8').replace(/^## 10\. Testing$/m, '## 10. Checks'));
  const msgs = [];
  const r = await reports.buildAll(root, path.join(root, 'out.html'), { log: (m) => msgs.push(m) });
  assert.deepStrictEqual(r.warnings, ['reports/X-1/ts-asbuilt.md: missing "## 10. Testing"']);
  assert.ok(msgs.some((m) => /format: .*missing "## 10\. Testing"/.test(m)));
  await assert.rejects(reports.buildAll(root, path.join(root, 'out.html'), { strict: true }), /1 format problem/);
});

test('layout: nothing wider than the A4 text area in print (else the browser shrinks every page) and no sideways scroll on a phone; sharp vector logo', async () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-lay-')), 'page.html');
  reports.build(ROOT, out);
  const browser = await chromium.launch();
  try {
    for (const docs of [['dashboard'], ['ts'], ['summary'], ['dashboard', 'ts', 'summary']]) {
      const p = await browser.newPage({ viewport: { width: 680, height: 900 } }); // (210 - 2 × 15) mm at 96 dpi
      await p.goto('file://' + out);
      await p.evaluate((d) => window.CBR.printDoc('AIFC26-17', d), docs);
      await p.emulateMedia({ media: 'print' });
      const wide = await p.evaluate(() => [...document.querySelectorAll('.pdoc *')].filter((el) => el.getBoundingClientRect().right > 681).map((el) => el.tagName + ' ' + (el.textContent || '').trim().slice(0, 30)));
      assert.deepStrictEqual(wide.slice(0, 3), [], docs.join('+') + ': too wide for A4');
      await p.close();
    }
    const m = await browser.newPage({ viewport: { width: 390, height: 800 } });
    await m.goto('file://' + out);
    for (const t of ['dashboard', 'ts', 'summary']) {
      await m.click('[data-tab="' + t + '"]');
      assert.ok(await m.evaluate(() => document.documentElement.scrollWidth <= 391), t + ': no sideways scroll on a phone');
    }
    const logo = await m.evaluate(() => document.querySelector('.brand img').getAttribute('src'));
    assert.match(logo, /^data:image\/svg\+xml;base64,/, 'vector logo');
    assert.match(Buffer.from(logo.split(',')[1], 'base64').toString(), /fill="#84BD00"/, 'MORO green kept');
    await m.close();
  } finally {
    await browser.close();
  }
});

test('DEWA edition: separate page with the DEWA design – cover (logo, chain, classification), print (rail cover, header, Page NN / TT, sign-off, A4 width) and Word in DEWA green', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-dewa-'));
  const r = reports.build(ROOT, path.join(dir, 'Copilot-Build-Reports.html'));
  assert.strictEqual(path.basename(r.dewaFile), 'Copilot-Build-Reports-DEWA.html');
  assert.doesNotMatch(fs.readFileSync(path.join(dir, 'Copilot-Build-Reports.html'), 'utf8'), /window\.CBR_BRAND = /, 'MORO edition unchanged');
  const browser = await chromium.launch();
  try {
    const p = await open(browser, r.dewaFile);
    const cover = await p.locator('#dcover').innerText();
    assert.match(cover, /DUBAI ELECTRICITY & WATER AUTHORITY/i);
    assert.match(cover, /Copilot Build Report[\s\S]*AIFC26-17 · Bonus Automation/);
    assert.match(cover, /Internal Use Only/);
    assert.doesNotMatch(cover, /Technical Services|MORO/i, 'DEWA cover: no department, no MORO');
    assert.strictEqual(await p.locator('.dw-chain span:not(.sep)').count(), 1, 'chain = the organisation only');
    assert.match(await p.locator('.dw-org img').getAttribute('src'), /^data:image\/svg\+xml;base64,/);
    assert.match(Buffer.from((await p.locator('.dw-org img').getAttribute('src')).split(',')[1], 'base64').toString(), /id="dewa-paint1"/, 'the DEWA logo of the design spec');
    assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('th') || document.body).backgroundColor), 'rgb(0, 117, 96)', 'tables in #007560');

    // Word in DEWA colours
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-dl="dashboard|docx"]')]);
    const word = unzipStored(fs.readFileSync(await dl.path()));
    assert.match(word['word/document.xml'].toString(), /w:fill="007560"[\s\S]*w:color w:val="FFFFFF"/, 'green header, white text');
    assert.match(word['word/footer1.xml'].toString(), /Dubai Electricity &amp; Water Authority  ·  Internal Use Only/);
    assert.match(word['word/styles.xml'].toString(), /w:color="007560"/, 'DEWA green rule under Heading 1');

    // print: nothing wider than the text area (210 − 2 × 16 mm), then a real PDF
    await p.setViewportSize({ width: 672, height: 900 });
    await p.evaluate(() => window.CBR.printDoc('AIFC26-17', ['dashboard', 'ts', 'summary']));
    await p.emulateMedia({ media: 'print' });
    assert.deepStrictEqual(await p.evaluate(() => [...document.querySelectorAll('.pdoc *')].filter((el) => el.getBoundingClientRect().right > 673).length), 0, 'fits A4');
    assert.ok(await p.locator('.pcover.dw .dw-rail .badge').count() && await p.locator('section.signoff').count(), 'rail cover and sign-off page');
    assert.match(await p.locator('section.signoff').innerText(), /Approvers[\s\S]*Developer[\s\S]*Abdulsamee Mohammed[\s\S]*Revision History[\s\S]*1\.0[\s\S]*30-Nov/);
    const pdf = await p.pdf({ preferCSSPageSize: true, printBackground: true });
    const pf = path.join(dir, 'dewa.pdf');
    fs.writeFileSync(pf, pdf);
    assert.match(pdf.toString('latin1'), /\/MediaBox \[0 0 594\.9\d* 841\.9\d*\]/, 'A4');
    const txt = pdfText(pf);
    if (txt !== null) {
      const pg = txt.split('\f');
      assert.doesNotMatch(pg[0], /Page 01/, 'no footer on the cover');
      assert.match(pg[1], /Copilot Build Report · AIFC26-17/, 'header: brand chip + name');
      assert.match(pg[1], /v1\.7 · December 2026/, 'header: version (from the TS) · month');
      assert.match(pg[1], /Internal Use Only/, 'footer: classification');
      assert.match(pg[1], /Page 02 \/ \d\d/, 'footer: Page NN / TT');
      assert.match(pg[pg.length - 2] || pg[pg.length - 1], /Document Sign-off/, 'sign-off last');
    }
    assert.deepStrictEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

const aedHeads = (p) => p.evaluate(() => [...document.querySelectorAll('th')].filter((h) => h.textContent.trim() === 'AED' && !h.closest('details')).length);
test('pricing: Cost card, USD / AED columns, Pricing block and bottom line with a rate; none of it without one', async () => {
  const browser = await chromium.launch();
  try {
    for (const f of ['dist/Copilot-Build-Reports.html', 'dist/Copilot-Build-Reports-DEWA.html']) {
      const p = await open(browser, path.join(ROOT, f));
      const kpis = await p.locator('.kpis').first().innerText();
      assert.match(kpis, /COST[\s\S]*AED 320\.26[\s\S]*USD 87\.20[\s\S]*plan allowance/i, f);
      const txt = await p.evaluate(() => document.body.innerText);
      assert.match(txt, /Pricing \(USD \/ AED\)/, f);
      assert.match(txt, /Avoidable cost \(estimate – not measured\):[^\n]*AED 128\.54–146\.90/, f);
      assert.match(txt, /≈ AED 320\.26 at list price/, f);
      assert.strictEqual(await aedHeads(p), 3, f); // per-day, phase and unit tables
      assert.deepStrictEqual(p.errors, []);
      await p.close();
    }
    // the same case without a rate: no amounts anywhere
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-'));
    for (const d of ['assets', 'js', 'reports']) fs.mkdirSync(path.join(root, d), { recursive: true });
    ['assets/moro-logo.svg', 'assets/dewa-logo.svg', 'js/docx.js', 'reports/brand-dewa.json'].forEach((x) => fs.copyFileSync(path.join(ROOT, x), path.join(root, x)));
    fs.cpSync(path.join(ROOT, 'reports/page'), path.join(root, 'reports/page'), { recursive: true });
    fs.cpSync(path.join(ROOT, 'reports/AIFC26-17'), path.join(root, 'reports/AIFC26-17'), { recursive: true });
    const dm = path.join(root, 'reports/AIFC26-17/dashboard.md');
    fs.writeFileSync(dm, fs.readFileSync(dm, 'utf8').replace(/```json\n([\s\S]*?)\n```/, (m, j) => { const o = JSON.parse(j); delete o.pricing; return '```json\n' + JSON.stringify(o, null, 2) + '\n```'; }));
    assert.strictEqual(reports.dashboardData(fs.readFileSync(dm, 'utf8'), 'AIFC26-17').pricing, undefined);
    const out = path.join(root, 'out.html');
    reports.build(root, out);
    const p = await open(browser, out);
    const txt = await p.evaluate(() => document.body.innerText);
    assert.doesNotMatch(await p.locator('.kpis').first().innerText(), /COST/i);
    assert.doesNotMatch(txt, /Pricing basis|Pricing \(USD|≈ AED [0-9.,]+ at list price/i);
    assert.strictEqual(await aedHeads(p), 0); // the data-pack fold still shows the Markdown as written
    assert.deepStrictEqual(p.errors, []);
  } finally {
    await browser.close();
  }
});

test('portfolio: usage and cost across builds – list entry, totals, by month / agent, Word and PDF; a build without a rate is counted in AIU only', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cbr-'));
  for (const d of ['assets', 'js', 'reports']) fs.mkdirSync(path.join(root, d), { recursive: true });
  ['assets/moro-logo.svg', 'assets/dewa-logo.svg', 'js/docx.js', 'reports/brand-dewa.json'].forEach((x) => fs.copyFileSync(path.join(ROOT, x), path.join(root, x)));
  fs.cpSync(path.join(ROOT, 'reports/page'), path.join(root, 'reports/page'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'reports/AIFC26-17'), path.join(root, 'reports/AIFC26-17'), { recursive: true });
  // a second build: November, dewa-fiori, no pricing rate
  fs.mkdirSync(path.join(root, 'reports/AIFC26-09'));
  const dm = fs.readFileSync(path.join(ROOT, 'reports/AIFC26-17/dashboard.md'), 'utf8').replace(/```json\n([\s\S]*?)\n```/, (m, j) => {
    const o = JSON.parse(j); delete o.pricing; o.model_info.agent = 'dewa-fiori'; o.totals.aiu = 1000; o.totals.calls = 100; o.totals.sap_objects = 4;
    return '```json\n' + JSON.stringify(o, null, 2) + '\n```';
  });
  fs.writeFileSync(path.join(root, 'reports/AIFC26-09/dashboard.md'), dm);
  fs.writeFileSync(path.join(root, 'reports/AIFC26-09/report.json'), JSON.stringify({ title: 'Leave app', module: 'HCM', date: '2026-11-20' }));
  const out = path.join(root, 'out.html');
  reports.build(root, out);
  const browser = await chromium.launch();
  try {
    for (const file of [out, out.replace(/\.html$/, '-DEWA.html')]) {
      if (!fs.existsSync(file)) continue;
      const p = await open(browser, file);
      assert.match(await p.locator('.case.port').innerText(), /Portfolio[\s\S]*2 apps · 9,720 AIU · AED 320\.26/);
      await p.click('[data-case="PORTFOLIO"]');
      const main = await p.locator('#main').innerText();
      assert.match(main, /TOTAL AIU\s*9,720\.49/i);
      assert.match(main, /COST\s*AED 320\.26\s*USD 87\.20[\s\S]*1 application\(s\) without a pricing rate not included/i);
      assert.match(main, /SAP OBJECTS\s*22/i);
      assert.match(main, /By month[\s\S]*2026-11[\s\S]*2026-12/i);
      assert.match(main, /By agent[\s\S]*dewa-abap[\s\S]*dewa-fiori/i);
      assert.strictEqual(await p.locator('svg[aria-label="AIU per application"] rect.bar').count(), 2);
      assert.doesNotMatch(main, /NaN|undefined/);
      // Word
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-dl="portfolio|docx"]')]);
      assert.strictEqual(dl.suggestedFilename(), 'PORTFOLIO_Copilot_Builds_Portfolio.docx');
      const doc = unzipStored(fs.readFileSync(await dl.path()))['word/document.xml'].toString();
      assert.match(doc, /Copilot Build Report · Portfolio/);
      assert.match(doc, /1\. Totals/);
      assert.doesNotMatch(doc, /TO BE CONFIRMED/);
      assert.match(doc, /By agent/);
      // PDF layout: cover + the portfolio, no sign-off page
      await p.evaluate(() => window.CBR.printDoc('PORTFOLIO', ['portfolio']));
      assert.strictEqual(await p.locator('.pdoc').count(), 1);
      assert.match(await p.locator('.pdoc').innerText(), /Totals[\s\S]*Applications[\s\S]*By month/);
      // a row links to its application
      await p.reload(); await p.waitForFunction(() => window.CBR);
      await p.click('[data-case="PORTFOLIO"]');
      await p.click('#main a[data-case="AIFC26-09"]');
      assert.match(await p.locator('#tabs').innerText(), /Dashboard/);
      assert.deepStrictEqual(p.errors, []);
      await p.close();
    }
  } finally {
    await browser.close();
  }
});
