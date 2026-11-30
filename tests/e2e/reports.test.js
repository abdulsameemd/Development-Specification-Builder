/* End-to-end: Copilot Build Reports (dist/Copilot-Build-Reports.html) – the AIFC26-17 case from reports/, a case
   without a dashboard, and the build script's checks. */
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');
const reports = require('../../scripts/build-reports');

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
  const out = path.join(ROOT, 'dist', 'Copilot-Build-Reports.html');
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
    assert.match(ts, /Approval & Audit Trail/);
    assert.ok(await p.locator('.toc a').count() > 15, 'contents from the headings');
    assert.ok(await p.locator('details.fold').count() >= 3, 'source code folded');
    assert.match(await p.locator('details.fold').first().locator('summary').innerText(), /lines – show/);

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
