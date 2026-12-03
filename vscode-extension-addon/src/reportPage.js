'use strict';
/* Copilot Build Reports – the shared core of the page build, used by scripts/build-reports.js (repo, npm) and by the
   extension command "DEWA: Create build report page" (one click in VS Code). No vscode, no file system: callers pass
   the texts and the page assets.
   A case = one application built with Copilot: the dashboard data pack (Markdown + its ```json block), the as-built
   TS and the build summary, in the default format of reports/templates/. */

const REQUIRED = ['totals'];
const TOTALS = ['calls', 'aiu'];
const DOCS = ['dashboard', 'ts', 'summary'];
const FILES_OF = { dashboard: 'dashboard.md', ts: 'ts-asbuilt.md', summary: 'build-summary.md' };
const TEMPLATES = { dashboard: 'dashboard.template.md', ts: 'ts-asbuilt.template.md', summary: 'build-summary.template.md' };

/* the JSON block of a dashboard data pack → object (throws with a clear message) */
function dashboardData(md, where) {
  const m = /```json\s*\n([\s\S]*?)\n```/.exec(String(md).replace(/\r/g, ''));
  if (!m) throw new Error(where + ': no ```json block found – the dashboard data pack needs its machine-readable JSON (see reports/templates/dashboard.template.md)');
  let d;
  try { d = JSON.parse(m[1]); } catch (e) { throw new Error(where + ': the ```json block is not valid JSON – ' + e.message); }
  REQUIRED.forEach((k) => { if (!d[k] || typeof d[k] !== 'object') throw new Error(where + ': the JSON has no "' + k + '" object'); });
  TOTALS.forEach((k) => { if (typeof d.totals[k] !== 'number') throw new Error(where + ': totals.' + k + ' must be a number'); });
  return d;
}

function firstHeading(md) { const m = /^#\s+(.+)$/m.exec(String(md || '')); return m ? m[1].trim() : ''; }
const clean = (t) => String(t || '').replace(/\r/g, '');

/* texts { dashboard, ts, summary } (Markdown, any may be empty) + optional report.json → case */
function makeCase(id, texts, extra, where) {
  const dash = clean(texts.dashboard), ts = clean(texts.ts), summary = clean(texts.summary);
  if (!dash && !ts && !summary) return null;
  extra = extra || {};
  const data = dash ? dashboardData(dash, (where || id) + '/dashboard.md') : null;
  const title = extra.title || (data && data.project) || firstHeading(summary) || firstHeading(ts) || id;
  const date = extra.date || (data && data.window && String(data.window.start).slice(0, 10)) || '';
  const model = data ? ((data.model_info && data.model_info.model) || data.model || '') : '';
  return {
    id: id,
    meta: Object.assign({ title: title, date: date, model: model }, extra),
    dashboard: dash ? { md: dash, data: data } : null,
    ts: ts,
    summary: summary
  };
}
function sortCases(cases) { return cases.slice().sort((a, b) => (b.meta.date || '').localeCompare(a.meta.date || '') || a.id.localeCompare(b.id)); }

/* ------------------------------------------------------------ the default format (reports/templates/) */
/* "## 4. Facts checked in SBE (…)" → "4 facts"; "## Appendix A – …" → "appendix a" */
function headingKey(h) {
  const t = h.replace(/^##\s+/, '').trim();
  let m = /^(\d+[A-Z]?)\.?\s+([A-Za-z]+)/.exec(t);
  if (m) return m[1] + ' ' + m[2].toLowerCase();
  m = /^appendix\s+([A-Z])/i.exec(t);
  return m ? 'appendix ' + m[1].toLowerCase() : t.toLowerCase();
}
function h2(md) { return clean(md).replace(/```[\s\S]*?```/g, '').split('\n').filter((l) => /^##\s/.test(l)); }
/* cases against the templates { dashboard, ts, summary } (template texts) →
   ['<prefix><ID>/ts-asbuilt.md: missing "## 10. Testing"', …] */
function formatCheck(cases, templates, prefix) {
  const out = [];
  cases.forEach((c) => {
    DOCS.forEach((d) => {
      const md = d === 'dashboard' ? c.dashboard && c.dashboard.md : c[d];
      if (!md || !templates[d]) return;
      const have = new Set(h2(md).map(headingKey));
      h2(templates[d]).filter((h) => !/only if/i.test(h)).forEach((h) => {
        if (!have.has(headingKey(h))) out.push((prefix == null ? 'reports/' : prefix) + c.id + '/' + FILES_OF[d] + ': missing "' + h.replace(/\s*<[^>]*>/g, ' …').trim() + '"');
      });
    });
  });
  return out;
}

/* which of the three documents is this file? (by name, then by content) → 'dashboard' | 'ts' | 'summary' | '' */
function classify(name, text) {
  const n = String(name || '').toLowerCase(), t = clean(text);
  if (/dashboard|token|consumption/.test(n)) return 'dashboard';
  if (/summary/.test(n)) return 'summary';
  if (/(^|[_\-\s.])ts([_\-\s.]|$)|as-?built|specification/.test(n)) return 'ts';
  if (/```json[\s\S]*"totals"/.test(t)) return 'dashboard';
  if (/^#\s.*build summary/im.test(t)) return 'summary';
  if (/^#\s.*(development specification|technical specification)/im.test(t)) return 'ts';
  return '';
}
/* the requirement ID from the file names or the headings: "AIFC26-17_TS_AsBuilt.md" → "AIFC26-17" */
function guessId(names, texts) {
  for (const n of names || []) {
    const m = /^([A-Za-z][A-Za-z0-9]*-?\d+(?:-\d+)?)[_ ]/.exec(String(n).replace(/^.*[\\/]/, ''));
    if (m) return m[1].toUpperCase();
  }
  for (const t of texts || []) {
    const m = /^#\s+([A-Z][A-Z0-9]*-?\d+(?:-\d+)?)\b/m.exec(clean(t)) || /\b(?:TS|FS)-[A-Z]{2,4}-([A-Z][A-Z0-9]*\d+-\d+)\b/.exec(clean(t));
    if (m) return m[1];
  }
  return '';
}

/* assets: { html, css, js, docsJs, docxJs, logo (data URL), htmlDewa, cssDewa, dewaLogo (data URL) } → the one
   self-contained page. brand: null (MORO edition) or the DEWA edition settings (reports/brand-dewa.json). */
function render(cases, assets, brand) {
  const safe = (s) => String(s).replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  const dewa = !!(brand && brand.edition === 'dewa');
  let html = dewa ? assets.htmlDewa : assets.html;
  html = html.split('../../assets/moro-logo.svg').join(assets.logo);
  if (dewa) html = html.split('../../assets/dewa-logo.svg').join(assets.dewaLogo);
  html = html.replace('<link rel="stylesheet" href="report.css">', () => '<style>\n' + assets.css + '\n</style>');
  if (dewa) html = html.replace('<link rel="stylesheet" href="report-dewa.css">', () => '<style>\n' + assets.cssDewa + '\n</style>');
  html = html.replace('<!-- CASES -->', () => '<script>window.CBR_CASES = ' + safe(JSON.stringify(sortCases(cases))) + ';' + (dewa ? '\nwindow.CBR_BRAND = ' + safe(JSON.stringify(brand)) + ';' : '') + '</script>\n' +
    '<script>\n' + safe(assets.docxJs) + '\n</script>\n<script>\n' + safe(assets.docsJs) + '\n</script>');
  html = html.replace('<script src="report.js"></script>', () => '<script>\n' + safe(assets.js) + '\n</script>');
  return html;
}

/* the two editions and their page files */
const EDITIONS = { moro: 'Copilot-Build-Reports.html', dewa: 'Copilot-Build-Reports-DEWA.html' };

module.exports = { EDITIONS: EDITIONS, dashboardData: dashboardData, makeCase: makeCase, sortCases: sortCases, headingKey: headingKey, formatCheck: formatCheck,
  classify: classify, guessId: guessId, render: render, DOCS: DOCS, FILES_OF: FILES_OF, TEMPLATES: TEMPLATES };
