/* Word (.docx) content for the Copilot Build Reports downloads: the dashboard as Markdown (tables from the JSON,
   charts as pictures via ```image N fences), the Markdown of the TS / summary prepared for the Word title page,
   and the title-page meta. The .docx itself is written by the builder's js/docx.js (DEWA Word format).
   Runs in the report page (window.CBRDocs, Word made on click) and in Node (scripts/build-reports.js --files). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CBRDocs = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const DOC_LABEL = { dashboard: 'Dashboard', ts: 'Technical Specification', summary: 'Build Summary', all: 'Copilot Build Report' };
/* the dashboard charts, in the order the Word document shows them (aria-label of the page's SVG) */
const CHARTS = [
  ['AIU by phase', 'AIU by phase – green: build phases, grey: other work'],
  ['AIU by token type', 'AIU by token type'],
  ['Context growth', 'Context per model call; amber markers: the prompt cache was re-written after a pause'],
  ['Tool calls by group', 'Tool calls by group'],
  ['Tool calls by tool', 'Tool calls by tool']
];

function num(n, d) { if (n == null || isNaN(n)) return '–'; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
function pct(x) { return x == null ? '–' : (x * 100).toFixed(1) + ' %'; }
function cell(t) { return String(t == null ? '' : t).replace(/\|/g, '\\|').replace(/\n/g, ' '); }
function table(head, rows) { return ['| ' + head.map(cell).join(' | ') + ' |', '|' + head.map(() => '---').join('|') + '|'].concat(rows.map((r) => '| ' + r.map(cell).join(' | ') + ' |')).join('\n'); }
const TOKEN = { cache_read: 'Cache read', cache_write: 'Cache write', output: 'Output', fresh_input: 'Fresh input' };
const GROUP = { sap_read: 'SAP read (ADT)', sap_write: 'SAP write (ADT)', sap_quality: 'SAP check / unit / ATC', sap_transport: 'SAP transport', local: 'Local files / shell', human_in_loop: 'Human-in-the-loop', telemetry_orchestration: 'Telemetry / orchestration' };

/* the dashboard JSON → Markdown with chart pictures; charts: the aria-labels that exist on the page */
function dashboardMd(c, charts) {
  const d = c.dashboard.data, t = d.totals || {}, b = d.build_only || {};
  const pic = (label) => { const k = charts.indexOf(label); const cap = (CHARTS.find((x) => x[0] === label) || [])[1] || label; return k < 0 ? '' : '```image ' + k + '\n' + cap + '\n```'; };
  const out = ['# Dashboard – ' + c.id, ''];
  const mi = d.model_info || {}, eff = d.efficiency || {};
  out.push('## 1. Headline KPIs', '', table(['KPI', 'Value', 'Note'], [].concat(mi.model || d.model ? [['Model', mi.model || d.model, [mi.reasoning_effort ? 'reasoning effort ' + mi.reasoning_effort : '', mi.assistant || '', mi.request_multiplier != null ? 'request multiplier ' + mi.request_multiplier : ''].filter(Boolean).join(', ')]] : []).concat([
    ['Total AIU', num(t.aiu, 2), b.aiu != null ? 'build only ' + num(b.aiu, 2) + (b.phases ? ' (phases ' + b.phases + ')' : '') : ''],
    ['Model calls', num(t.calls), t.user_calls != null ? num(t.user_calls) + ' by the user, ' + num(t.agent_calls) + ' by the agent' : ''],
    ['Input tokens', num(t.input_tokens), t.fresh_input != null ? num(t.fresh_input) + ' fresh (uncached)' : ''],
    ['Output tokens', num(t.output_tokens), t.reasoning_tokens != null ? num(t.reasoning_tokens) + ' reasoning' : ''],
    ['Cache hit ratio', pct(t.cache_hit_ratio), 'cache read ÷ input'],
    ['Peak context', num(t.peak_context), 'tokens in one call'],
    ['Model time', t.model_seconds != null ? (t.model_seconds / 60).toFixed(1) + ' min' : '–', t.wall_clock_minutes != null ? 'wall clock ' + Math.floor(t.wall_clock_minutes / 60) + ' h ' + Math.round(t.wall_clock_minutes % 60) + ' m' : ''],
    ['Tool calls', num(t.tool_calls_started), (t.tool_calls_completed != null ? num(t.tool_calls_completed) + ' completed, ' : '') + (t.tool_calls_failed != null ? num(t.tool_calls_failed) + ' failed' : '')]
  ].concat(t.sap_objects != null ? [['SAP objects', num(t.sap_objects), 'created']] : [])
    .concat(t.unit_tests_total != null ? [['ABAP Unit', num(t.unit_tests_passed) + ' / ' + num(t.unit_tests_total), 'tests passed']] : [])
    .concat(eff.aiu_per_sap_object != null ? [['Efficiency', num(eff.aiu_per_sap_object) + ' AIU per SAP object', eff.aiu_per_abap_line != null ? num(eff.aiu_per_abap_line, 2) + ' AIU per ABAP line' + (eff.abap_lines ? ' (' + num(eff.abap_lines) + ' lines)' : '') : '']] : [])
    .concat(d.human_checkpoints != null ? [['Questions to the developer', num(d.human_checkpoints), 'human-in-the-loop checkpoints']] : []))), '');
  if ((d.days || []).length) {
    out.push(table(['Day', 'Calls', 'Input tokens', 'Output tokens', 'AIU', '% of AIU'], d.days.map((x) => [x.label || x.date, num(x.calls), num(x.input), num(x.output), num(x.aiu, 2), t.aiu ? (x.aiu / t.aiu * 100).toFixed(1) + ' %' : ''])), '');
  }
  if (d.phases || d.aiu_by_token_type) {
    out.push('## 2. Where the AIU went', '', pic('AIU by phase'), '');
    if (d.aiu_by_token_type) {
      out.push(pic('AIU by token type'), '', table(['Token type', 'AIU', '% of AIU'].concat(d.aiu_rates_per_million ? ['AIU per 1M tokens'] : []),
        Object.keys(d.aiu_by_token_type).map((k) => [TOKEN[k] || k, num(d.aiu_by_token_type[k], 2), t.aiu ? (d.aiu_by_token_type[k] / t.aiu * 100).toFixed(1) + ' %' : ''].concat(d.aiu_rates_per_million ? [num(d.aiu_rates_per_million[k])] : []))), '');
    }
  }
  if ((d.context_growth || []).length) {
    out.push('## 3. Context growth and idle gaps', '', pic('Context growth'), '');
    if ((d.cache_rewrites_after_idle || []).length) {
      out.push(table(['Time', 'Reason for the gap', 'Context re-written (tokens)', 'AIU'], d.cache_rewrites_after_idle.map((m) => [m.time, m.reason, num(m.tokens), num(m.aiu)])), '');
    }
  }
  if (d.tool_groups || d.tools) {
    out.push('## 4. Tool calls', '', pic('Tool calls by group'), '');
    if (d.tool_groups) out.push(table(['Group', 'Calls'], Object.keys(d.tool_groups).map((k) => [GROUP[k] || k, num(d.tool_groups[k])])), '');
    out.push(pic('Tool calls by tool'), '');
  }
  if ((d.phases || []).length) {
    out.push('\\pagebreak', '', '## 5. Consumption by phase', '', table(['#', 'Phase', 'Start', 'End', 'Calls', 'Input', 'Output', 'Cache write', 'AIU', '% AIU'],
      d.phases.map((p) => [p.id, p.name, p.start || '', p.end || '', num(p.calls), num(p.input), num(p.output), num(p.cache_write), num(p.aiu, 2), t.aiu ? (p.aiu / t.aiu * 100).toFixed(1) + ' %' : ''])
        .concat([['', '**Total**', '', '', '**' + num(t.calls) + '**', '**' + num(t.input_tokens) + '**', '**' + num(t.output_tokens) + '**', '**' + num(t.cache_write) + '**', '**' + num(t.aiu, 2) + '**', '**100 %**']])), '');
  }
  if ((d.insights || []).length) out.push('## 6. Insights', '', d.insights.map((x, k) => (k + 1) + '. ' + x).join('\n'), '');
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

/* Markdown written by Copilot → ready for the Word title page: js/docx.js skips everything before the first "## "
   (the title page replaces it), so keep the intro under "## Overview" and drop a plain "Contents" list (Word has its own) */
function wordMd(md) {
  let lines = String(md || '').replace(/\r/g, '').split('\n');
  const c = lines.findIndex((l) => /^\s*(\*\*)?contents(\*\*)?\s*:?\s*$/i.test(l));
  if (c >= 0) { let e = c + 1; while (e < lines.length && !/^##\s/.test(lines[e])) e++; lines.splice(c, e - c); }
  const h1 = lines.findIndex((l) => /^#\s/.test(l));
  const h2 = lines.findIndex((l) => /^##\s/.test(l));
  const intro = lines.slice(h1 + 1, h2 < 0 ? lines.length : h2).filter((l) => l.trim() && !/^---\s*$/.test(l));
  if (intro.length) lines.splice(h1 + 1, 0, '', '## Overview', '');
  return lines.filter((l) => !/^---\s*$/.test(l)).join('\n');
}

/* the TS control table (first table with a "Document ID" column) → { docId, version, status, module, author, date } */
function controlTable(md) {
  const lines = String(md || '').replace(/\r/g, '').split('\n');
  for (let i = 0; i < lines.length - 2; i++) {
    if (/^\|.*Document ID/i.test(lines[i]) && /^\|\s*:?-{2,}/.test(lines[i + 1])) {
      const head = lines[i].split('|').slice(1, -1).map((x) => x.trim().toLowerCase());
      const row = lines[i + 2].split('|').slice(1, -1).map((x) => x.trim());
      const get = (k) => { const j = head.findIndex((h) => h.indexOf(k) === 0); return j >= 0 ? row[j] : ''; };
      return { docId: get('document id'), version: get('version'), status: get('status'), module: get('module'), author: get('author'), date: get('date') };
    }
  }
  return {};
}

/* brand (optional): the DEWA edition (reports/brand-dewa.json) – DEWA green table headers with white text, DEWA
   green headings, the classification in the footer */
function metaFor(c, doc, brand) {
  const m = c.meta || {}, ct = controlTable(c.ts);
  const dewa = !!(brand && brand.edition === 'dewa');
  const author = (m.developer || ct.author || '').split('·')[0].trim();
  return {
    kind: doc === 'all' ? 'Copilot Build Report' : 'Copilot Build Report · ' + DOC_LABEL[doc],
    title: c.id + ' – ' + m.title,
    docId: doc === 'ts' && ct.docId ? ct.docId : c.id + (doc === 'all' ? '' : '-' + { dashboard: 'DASH', ts: 'TS', summary: 'SUM' }[doc]),
    version: doc === 'ts' && ct.version ? ct.version : '1.0',
    status: m.status || ct.status || '',
    module: m.module || ct.module || '',
    author: author,
    date: m.date || ct.date || '',
    headFill: dewa ? '007560' : '84BD00',
    headColor: dewa ? 'FFFFFF' : undefined,
    keyFill: dewa ? 'D9EAE7' : undefined,
    accent: dewa ? '007560' : undefined,
    footerText: dewa ? (brand.org || 'Dubai Electricity & Water Authority') + '  ·  ' + (brand.classification || 'Internal Use Only') : undefined
  };
}

/* one level down: "## x" → "### x" (for the combined document, where each document is a "## " section) */
function demote(md) { return md.replace(/^(#{1,5})\s/gm, '#$1 '); }

function combinedMd(c, charts) {
  const parts = [];
  if (c.dashboard && c.dashboard.data) parts.push('## Dashboard\n\n' + demote(dashboardMd(c, charts).replace(/^# .*\n/, '')));
  if (c.ts) parts.push('## Technical Specification\n\n' + demote(wordMd(c.ts).replace(/^# .*\n/m, '')));
  if (c.summary) parts.push('## Build Summary\n\n' + demote(wordMd(c.summary).replace(/^# .*\n/m, '')));
  return '# ' + c.id + '\n\n' + parts.join('\n\n\\pagebreak\n\n');
}

return { dashboardMd: dashboardMd, wordMd: wordMd, controlTable: controlTable, metaFor: metaFor, combinedMd: combinedMd, CHARTS: CHARTS, DOC_LABEL: DOC_LABEL };
});
