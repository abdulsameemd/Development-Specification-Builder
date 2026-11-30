#!/usr/bin/env node
// Builds dist/Copilot-Build-Reports.html: one offline page with every application built through Copilot.
// Each folder reports/<ID>/ holds the files Copilot writes at the end of a build:
//   dashboard.md      token / AIU data pack with one ```json block (see reports/README.md for the keys)
//   ts-asbuilt.md     the as-built Technical Specification
//   build-summary.md  the build summary
//   report.json       optional: { title, module, date, developer, system, status, chips: [] }
// Run: node scripts/build-reports.js  (npm run build:reports)
'use strict';
const fs = require('fs');
const path = require('path');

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

function build(root, outFile) {
  const page = path.join(root, 'reports', 'page');
  const read = (p) => fs.readFileSync(path.join(page, p), 'utf8');
  const cases = loadAll(root);
  const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'assets', 'morohub-logo.png')).toString('base64');
  const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  let html = read('report.html');
  html = html.split('../../assets/morohub-logo.png').join(logo);
  html = html.replace('<link rel="stylesheet" href="report.css">', () => '<style>\n' + read('report.css') + '\n</style>');
  html = html.replace('<!-- CASES -->', () => '<script>window.CBR_CASES = ' + safe(JSON.stringify(cases)) + ';</script>');
  html = html.replace('<script src="report.js"></script>', () => '<script>\n' + safe(read('report.js')) + '\n</script>');
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, html);
  return { file: outFile, cases: cases.map((c) => c.id), kb: Math.round(html.length / 1024) };
}

if (require.main === module) {
  const root = path.join(__dirname, '..');
  try {
    const r = build(root, path.join(root, 'dist', 'Copilot-Build-Reports.html'));
    console.log('wrote ' + path.relative(root, r.file) + ' (' + r.kb + ' KB) – ' + r.cases.length + ' application(s): ' + r.cases.join(', '));
  } catch (e) {
    console.error('build-reports: ' + e.message);
    process.exit(1);
  }
}

module.exports = { build: build, loadAll: loadAll, loadCase: loadCase, dashboardData: dashboardData };
