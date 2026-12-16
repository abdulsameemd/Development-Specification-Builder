/* Word (.docx) content for the Copilot Build Reports downloads: the dashboard as Markdown (tables from the JSON,
   charts as pictures via ```image N fences), the Markdown of the TS / summary prepared for the Word title page,
   and the title-page meta. The .docx itself is written by the builder's js/docx.js (DEWA Word format).
   Runs in the report page (window.CBRDocs, Word made on click) and in Node (scripts/build-reports.js --files). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CBRDocs = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const DOC_LABEL = { dashboard: 'Dashboard', ts: 'Technical Specification', summary: 'Build Summary', all: 'Copilot Build Report', portfolio: 'Portfolio' };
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
/* cost of an amount of AIU at the dashboard's pricing { usd_per_aiu, fx, currency }: { usd, local, cur } or null.
   Amounts are always computed from the AIU, never stored, so they cannot drift from the AIU numbers. */
function cost(aiu, p) {
  if (!p || !p.usd_per_aiu || aiu == null || isNaN(aiu)) return null;
  const usd = aiu * p.usd_per_aiu;
  return { usd: usd, local: p.fx ? usd * p.fx : null, cur: p.fx ? (p.currency || 'local') : 'USD' };
}
function money(aiu, p, usd) { const c = cost(aiu, p); return !c ? '' : num(usd || c.local == null ? c.usd : c.local, 2); }
const GROUP = { sap_read: 'SAP read (ADT)', sap_write: 'SAP write (ADT)', sap_quality: 'SAP check / unit / ATC', sap_transport: 'SAP transport', local: 'Local files / shell', human_in_loop: 'Human-in-the-loop', telemetry_orchestration: 'Telemetry / orchestration' };

/* ---------------------------------------------------------------- portfolio: usage and cost across all builds
   (the cases with a dashboard). Cost only where the dashboard has a pricing rate, totalled per currency. */
/* the DEWA agent of a build: dashboard JSON model_info.agent, report.json agent, the first dewa-… chip, else the first
   "(AI: dewa-…)" / dewa-… agent named in the build summary or TS */
function agentOf(c) {
  const m = c.meta || {}, d = (c.dashboard && c.dashboard.data) || {};
  const named = /\b(dewa-(?:abap-change|abap|fiori-review|fiori|codereview|abap-unit))\b/.exec(String(c.summary || '') + '\n' + String(c.ts || ''));
  return (d.model_info && d.model_info.agent) || m.agent || (m.chips || []).find((x) => /^dewa-[a-z-]+$/.test(x)) || (named ? named[1] : '–');
}
function portfolio(cases) {
  const apps = (cases || []).filter((c) => c.dashboard && c.dashboard.data && c.dashboard.data.totals).map((c) => {
    const d = c.dashboard.data, t = d.totals, m = c.meta || {};
    const objects = t.sap_objects != null ? t.sap_objects : null;
    return { id: c.id, title: m.title || '', date: m.date || '', month: /^\d{4}-\d{2}/.test(m.date || '') ? m.date.slice(0, 7) : '–',
      module: m.module || '', agent: agentOf(c), model: (d.model_info && d.model_info.model) || d.model || m.model || '',
      calls: t.calls || 0, aiu: t.aiu || 0, objects: objects, aiuPerObject: objects ? t.aiu / objects : null,
      unit: t.unit_tests_total != null ? t.unit_tests_passed + ' / ' + t.unit_tests_total : '', cost: d.pricing ? cost(t.aiu, d.pricing) : null };
  }).sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.id.localeCompare(b.id));
  const sum = (xs, f) => xs.reduce((a, x) => a + (f(x) || 0), 0);
  const costs = (xs) => { const o = {}; xs.forEach((x) => { if (!x.cost) return; const k = x.cost.cur; o[k] = o[k] || { cur: k, local: 0, usd: 0, aiu: 0, objects: 0, apps: 0 }; o[k].usd += x.cost.usd; if (x.cost.local != null) o[k].local += x.cost.local; o[k].aiu += x.aiu; o[k].objects += x.objects || 0; o[k].apps++; }); return Object.keys(o).sort().map((k) => o[k]); };
  const group = (key) => { const g = {}; apps.forEach((x) => { (g[x[key]] = g[x[key]] || []).push(x); }); return Object.keys(g).sort().map((k) => ({ key: k, apps: g[k].length, calls: sum(g[k], (x) => x.calls), aiu: sum(g[k], (x) => x.aiu), objects: sum(g[k], (x) => x.objects), costs: costs(g[k]) })); };
  const objects = sum(apps, (x) => x.objects);
  const withObjects = apps.filter((x) => x.objects);
  return { apps: apps, totals: { apps: apps.length, calls: sum(apps, (x) => x.calls), aiu: sum(apps, (x) => x.aiu), objects: objects,
    aiuPerObject: withObjects.length ? sum(withObjects, (x) => x.aiu) / sum(withObjects, (x) => x.objects) : null, costs: costs(apps), unpriced: apps.filter((x) => !x.cost).length },
    byMonth: group('month'), byAgent: group('agent') };
}
function costText(k, n) { return k.cur === 'USD' ? 'USD ' + num(k.usd, 2) : k.cur + ' ' + num(k.local, 2) + ' / USD ' + num(k.usd, 2); }
function perObject(cs) { const xs = cs.filter((k) => k.objects); return xs.length ? xs.map((k) => (k.cur === 'USD' ? 'USD ' + num(k.usd / k.objects, 2) : k.cur + ' ' + num(k.local / k.objects, 2))).join(' + ') : '–'; }
function costsText(cs) { return cs.length ? cs.map((k) => costText(k)).join(' + ') : '–'; }
function appCost(x) { return x.cost ? (x.cost.local != null ? x.cost.cur + ' ' + num(x.cost.local, 2) : 'USD ' + num(x.cost.usd, 2)) : '–'; }
/* the portfolio as Markdown for Word */
function portfolioMd(cases) {
  const P = portfolio(cases), t = P.totals;
  const out = ['# Portfolio – Copilot builds', '', '## 1. Totals', '', table(['KPI', 'Value', 'Note'], [
    ['Applications', num(t.apps), ''], ['Model calls', num(t.calls), ''], ['Total AIU', num(t.aiu, 2), ''],
    ['Cost', costsText(t.costs), t.unpriced ? t.unpriced + ' application(s) without a pricing rate are not in the cost' : 'list price; the Copilot plan allowance may cover it'],
    ['SAP objects', num(t.objects), ''], ['Cost per SAP object', perObject(t.costs), 'priced applications with an object count'], ['AIU per SAP object', t.aiuPerObject != null ? num(t.aiuPerObject, 0) : '–', 'applications with an object count']]), '',
    '## 2. Applications', '', table(['Application', 'Date', 'Module', 'Agent', 'Model', 'Calls', 'AIU', 'Cost', 'SAP objects', 'AIU per object', 'ABAP Unit'],
      P.apps.map((x) => [x.id + ' – ' + x.title, x.date, x.module, x.agent, x.model, num(x.calls), num(x.aiu, 2), appCost(x), x.objects != null ? num(x.objects) : '–', x.aiuPerObject != null ? num(x.aiuPerObject, 0) : '–', x.unit || '–'])), ''];
  const grp = (title, label, rows) => out.push(title, '', table([label, 'Applications', 'Calls', 'AIU', 'Cost', 'SAP objects'], rows.map((g) => [g.key, num(g.apps), num(g.calls), num(g.aiu, 2), costsText(g.costs), num(g.objects)])), '');
  grp('## 3. By month', 'Month', P.byMonth);
  grp('## 4. By agent', 'Agent', P.byAgent);
  return out.join('\n');
}

/* the Pricing section of the Word dashboard (only when the JSON has a pricing rate) */
function pricingMd(d) {
  const p = d.pricing, t = d.totals || {}, c = p && cost(t.aiu, p);
  if (!c) return '';
  const loc = c.local != null, cur = c.cur, eff = d.efficiency || {};
  const head = (first) => [first, 'AIU', 'USD'].concat(loc ? [cur] : []);
  const r = (label, aiu) => [label, num(aiu, 2), money(aiu, p, true)].concat(loc ? [money(aiu, p)] : []);
  const out = ['## 6. Pricing (USD' + (loc ? ' / ' + cur : '') + ')', '',
    'Rate: 1 AIU = USD ' + p.usd_per_aiu + (loc ? ', 1 USD = ' + p.fx + ' ' + cur : '') + (p.source ? '. Source: ' + p.source + (p.source_url ? ' (' + p.source_url + ')' : '') : '') + '.', ''];
  if (p.note) out.push('> ' + p.note, '');
  out.push(table(head('Item'), [r('**Total**', t.aiu)].concat((d.days || []).map((x) => r(x.label || x.date, x.aiu)))), '');
  if (d.aiu_by_token_type) out.push(table(head('Token type'), Object.keys(d.aiu_by_token_type).map((k) => r(TOKEN[k] || k, d.aiu_by_token_type[k]))), '');
  if ((d.phases || []).length) out.push(table(['#', 'Step', 'Calls', 'AIU', 'USD'].concat(loc ? [cur, cur + ' per call'] : ['USD per call']),
    d.phases.map((x) => [x.id, x.name, num(x.calls), num(x.aiu, 2), money(x.aiu, p, true)].concat(loc ? [money(x.aiu, p)] : []).concat([x.calls ? money(x.aiu / x.calls, p, !loc) : '']))), '');
  const unit = [];
  if (t.sap_objects) unit.push(r('Per SAP object (' + num(t.sap_objects) + ')', t.aiu / t.sap_objects));
  if (eff.abap_lines) unit.push(r('Per ABAP line (' + num(eff.abap_lines) + ')', t.aiu / eff.abap_lines));
  if (t.calls) unit.push(r('Per model call (' + num(t.calls) + ')', t.aiu / t.calls));
  if (unit.length) out.push(table(head('Unit cost'), unit), '');
  if (Array.isArray(p.avoidable_aiu) && p.avoidable_aiu.length === 2) {
    const a = p.avoidable_aiu;
    out.push('Avoidable cost (estimate – not measured): ' + num(a[0]) + '–' + num(a[1]) + ' AIU ≈ ' + (loc ? cur + ' ' + money(a[0], p) + '–' + money(a[1], p) + ' / ' : '') + 'USD ' + money(a[0], p, true) + '–' + money(a[1], p, true) + (p.avoidable_note ? '. ' + p.avoidable_note : '') + '.', '');
  }
  return out.join('\n');
}

/* the dashboard JSON → Markdown with chart pictures; charts: the aria-labels that exist on the page */
function costLabel(aiu, p) { const c = cost(aiu, p); return !c ? '–' : (c.local != null ? c.cur + ' ' + num(c.local, 2) + ' / ' : '') + 'USD ' + num(c.usd, 2); }
function dashboardMd(c, charts) {
  const d = c.dashboard.data, t = d.totals || {}, b = d.build_only || {};
  const pic = (label) => { const k = charts.indexOf(label); const cap = (CHARTS.find((x) => x[0] === label) || [])[1] || label; return k < 0 ? '' : '```image ' + k + '\n' + cap + '\n```'; };
  const out = ['# Dashboard – ' + c.id, ''];
  const mi = d.model_info || {}, eff = d.efficiency || {};
  out.push('## 1. Headline KPIs', '', table(['KPI', 'Value', 'Note'], [].concat(mi.model || d.model ? [['Model', mi.model || d.model, [mi.agent ? 'agent ' + mi.agent : '', mi.reasoning_effort ? 'reasoning effort ' + mi.reasoning_effort : '', mi.assistant || '', mi.request_multiplier != null ? 'request multiplier ' + mi.request_multiplier : ''].filter(Boolean).join(', ')]] : []).concat([
    ['Total AIU', num(t.aiu, 2), b.aiu != null ? 'build only ' + num(b.aiu, 2) + (b.phases ? ' (phases ' + b.phases + ')' : '') : ''],
    ['Model calls', num(t.calls), t.user_calls != null ? num(t.user_calls) + ' by the user, ' + num(t.agent_calls) + ' by the agent' : ''],
    ['Input tokens', num(t.input_tokens), t.fresh_input != null ? num(t.fresh_input) + ' fresh (uncached)' : ''],
    ['Output tokens', num(t.output_tokens), t.reasoning_tokens != null ? num(t.reasoning_tokens) + ' reasoning' : ''],
    ['Cache hit ratio', pct(t.cache_hit_ratio), 'cache read ÷ input'],
    ['Peak context', num(t.peak_context), 'tokens in one call'],
    ['Model time', t.model_seconds != null ? (t.model_seconds / 60).toFixed(1) + ' min' : '–', t.wall_clock_minutes != null ? 'wall clock ' + Math.floor(t.wall_clock_minutes / 60) + ' h ' + Math.round(t.wall_clock_minutes % 60) + ' m' : ''],
    ['Tool calls', num(t.tool_calls_started), (t.tool_calls_completed != null ? num(t.tool_calls_completed) + ' completed, ' : '') + (t.tool_calls_failed != null ? num(t.tool_calls_failed) + ' failed' : '')]
  ].concat(d.pricing && cost(t.aiu, d.pricing) ? [['Cost', costLabel(t.aiu, d.pricing), 'list price; the Copilot plan allowance may cover it (see Pricing)']] : [])
    .concat(t.sap_objects != null ? [['SAP objects', num(t.sap_objects), 'created']] : [])
    .concat(t.unit_tests_total != null ? [['ABAP Unit', num(t.unit_tests_passed) + ' / ' + num(t.unit_tests_total), 'tests passed']] : [])
    .concat(eff.aiu_per_sap_object != null ? [['Efficiency', num(eff.aiu_per_sap_object) + ' AIU per SAP object', eff.aiu_per_abap_line != null ? num(eff.aiu_per_abap_line, 2) + ' AIU per ABAP line' + (eff.abap_lines ? ' (' + num(eff.abap_lines) + ' lines)' : '') : '']] : [])
    .concat(d.human_checkpoints != null ? [['Questions to the developer', num(d.human_checkpoints), 'human-in-the-loop checkpoints']] : []))), '');
  if ((d.days || []).length) {
    const pc = d.pricing && cost(t.aiu, d.pricing), loc = pc && pc.local != null;
    out.push(table(['Day', 'Calls', 'Input tokens', 'Output tokens', 'AIU', '% of AIU'].concat(pc ? ['USD'].concat(loc ? [pc.cur] : []) : []),
      d.days.map((x) => [x.label || x.date, num(x.calls), num(x.input), num(x.output), num(x.aiu, 2), t.aiu ? (x.aiu / t.aiu * 100).toFixed(1) + ' %' : ''].concat(pc ? [money(x.aiu, d.pricing, true)].concat(loc ? [money(x.aiu, d.pricing)] : []) : []))), '');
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
  const pm = pricingMd(d);
  if (pm) out.push(pm, '');
  if ((d.insights || []).length) out.push('## ' + (pm ? 7 : 6) + '. Insights', '', d.insights.map((x, k) => (k + 1) + '. ' + x).join('\n'), '');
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
    docId: doc === 'ts' && ct.docId ? ct.docId : doc === 'portfolio' ? 'CBR-PORTFOLIO' : c.id + (doc === 'all' ? '' : '-' + { dashboard: 'DASH', ts: 'TS', summary: 'SUM' }[doc]),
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

return { dashboardMd: dashboardMd, wordMd: wordMd, controlTable: controlTable, metaFor: metaFor, combinedMd: combinedMd, CHARTS: CHARTS, cost: cost, money: money, costLabel: costLabel, portfolio: portfolio, portfolioMd: portfolioMd, costsText: costsText, appCost: appCost, perObject: perObject, DOC_LABEL: DOC_LABEL };
});
