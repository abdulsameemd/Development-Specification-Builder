/* Copilot Build Reports – one page for every application built with GitHub Copilot.
   Cases are bundled by scripts/build-reports.js as window.CBR_CASES = [{ id, meta, dashboard, ts, summary }];
   dashboard = { md, data } (data = the JSON block of the dashboard data pack), ts / summary = Markdown.
   Everything is drawn from the data: no case is hard-coded, missing data hides its chart. Vanilla JS, inline SVG. */
(function () {
  'use strict';
  const CASES = window.CBR_CASES || [];
  /* the Portfolio: usage and cost across every application with a dashboard (window.CBRDocs.portfolio), shown as one more
     entry in the list. A pseudo-case, so tabs, PDF and Word work the same way. */
  const PORT_ID = 'PORTFOLIO';
  const latest = CASES.map((c) => (c.meta && c.meta.date) || '').sort().pop() || '';
  const PORTFOLIO = CASES.filter((c) => c.dashboard && c.dashboard.data).length ? { id: PORT_ID, portfolio: true,
    meta: { title: 'Usage and cost across all Copilot builds', date: latest, chips: Array.from(new Set(CASES.map((c) => c.meta && c.meta.module).filter(Boolean))), status: CASES.length + ' application(s)',
      module: Array.from(new Set(CASES.map((c) => c.meta && c.meta.module).filter(Boolean))).join(', ') || 'All',
      developer: Array.from(new Set(CASES.map((c) => String((c.meta && c.meta.developer) || '').split('·')[0].trim()).filter(Boolean))).join(', ') || 'All developers' } } : null;
  const caseById = (id) => (PORTFOLIO && id === PORT_ID ? PORTFOLIO : CASES.find((x) => x.id === id));
  /* edition: MORO (default) or DEWA (window.CBR_BRAND from reports/brand-dewa.json, design spec "Skill User Guide") */
  const BRAND = window.CBR_BRAND || null;
  const DEWA = !!(BRAND && BRAND.edition === 'dewa');
  const DLOGO = DEWA && document.querySelector('.dlogo-src') ? document.querySelector('.dlogo-src').getAttribute('src') : '';
  const C = { green: '#007560', amber: '#FFC600', red: '#B00020', grey: '#6F6F6F', lime: '#84BD00', dark: '#121416' };
  const SERIES = ['#007560', '#84BD00', '#FFC600', '#2F7FB6', '#B00020', '#6F6F6F', '#8E5BB5', '#00A3A1', '#D9822B'];
  const $ = (s, r) => (r || document).querySelector(s);

  /* ------------------------------------------------------------------ helpers */
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(n, d) { if (n == null || isNaN(n)) return '–'; return Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function short(n) { if (n == null) return '–'; if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + ' M'; if (n >= 1e4) return Math.round(n / 1e3) + ' k'; return num(n); }
  function pct(x) { return x == null ? '–' : (x * 100).toFixed(1) + ' %'; }
  function slug(t) { return String(t).toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }

  /* ------------------------------------------------------------------ Markdown → HTML (headings with ids, tables,
     code, nested lists, quotes, rules); long code blocks fold away */
  function inline(t) {
    return esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[\s(])\*([^*\s][^*]*)\*(?=[\s).,;:]|$)/g, '$1<em>$2</em>')
      .replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
      .replace(/\\\|/g, '|')
      .replace(/\[(OPEN|TO BE CONFIRMED)\]/g, '<mark>[$1]</mark>');
  }
  function cells(line) { return line.trim().replace(/^\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map((c) => c.trim()); }
  function md(src, opts) {
    opts = opts || {};
    let lines = String(src || '').replace(/\r/g, '').split('\n');
    if (opts.dropContents) { // a plain "Contents" list written by Copilot: the page / PDF has its own contents
      const c = lines.findIndex((l) => /^\s*(\*\*)?contents(\*\*)?\s*:?\s*$/i.test(l));
      if (c >= 0) { let e = c + 1; while (e < lines.length && !/^##\s/.test(lines[e])) e++; lines = lines.slice(0, c).concat(lines.slice(e)); }
    }
    const out = [], toc = [];
    let i = 0;
    const isBlock = (l) => /^(#{1,6}\s|```|\||>|\s*([-*]|\d+\.)\s|---\s*$)/.test(l);
    while (i < lines.length) {
      const l = lines[i];
      if (/^```/.test(l)) {
        const lang = l.slice(3).trim(), buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        if (opts.skipJson && lang === 'json') continue;
        const pre = '<pre class="code"><code>' + esc(buf.join('\n')) + '</code></pre>';
        out.push(buf.length > 30 && !opts.print ? '<details class="fold"><summary>' + (lang ? esc(lang.toUpperCase()) + ' · ' : '') + buf.length + ' lines – show</summary>' + pre + '</details>' : pre);
      } else if (/^#{1,6}\s/.test(l)) {
        const lvl = /^#+/.exec(l)[0].length, text = l.replace(/^#+\s+/, '');
        const id = (opts.prefix || '') + slug(text);
        if (lvl === 1 && opts.skipH1) { i++; continue; }
        if (lvl === 2) {
          toc.push({ id: id, text: text });
          const m = /^(\d+[A-Z]?|Appendix [A-Z])[.:]?\s+[–-]?\s*(.*)$/.exec(text);
          const tag = m ? (/^\d+$/.test(m[1]) ? String(m[1]).padStart(2, '0') : m[1].replace('Appendix ', 'A·')) : '§';
          out.push('<h2 id="' + id + '" class="sec"><span class="pill">' + esc(tag) + '</span><span class="st">' + inline(m ? m[2] : text) + '</span></h2>');
        } else out.push('<h' + lvl + ' id="' + id + '">' + inline(text) + '</h' + lvl + '>');
        i++;
      } else if (/^\|/.test(l) && /^\|\s*:?-{2,}/.test(lines[i + 1] || '')) {
        const head = cells(l), align = cells(lines[i + 1]).map((c) => /-:$/.test(c) ? ' class="r"' : '');
        i += 2;
        const rows = [];
        while (i < lines.length && /^\|/.test(lines[i])) rows.push(cells(lines[i++]));
        out.push('<div class="tw"><table><thead><tr>' + head.map((h, k) => '<th' + (align[k] || '') + '>' + inline(h) + '</th>').join('') + '</tr></thead><tbody>' +
          rows.map((r) => '<tr>' + r.map((c, k) => '<td' + (align[k] || '') + '>' + inline(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>');
      } else if (/^>/.test(l)) {
        const buf = [];
        while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
        if (opts.skipPrompt && /prompt for/i.test(buf.join(' '))) continue;
        out.push('<blockquote class="callout">' + md(buf.join('\n')).html + '</blockquote>');
      } else if (/^---\s*$/.test(l)) {
        out.push('<hr>'); i++;
      } else if (/^\s*([-*]|\d+\.)\s/.test(l)) {
        const ordered = /^\s*\d+\./.test(l), items = [];
        while (i < lines.length && (/^\s*([-*]|\d+\.)\s/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
          const m = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
          if (!m) { items[items.length - 1].text += ' ' + lines[i].trim(); i++; continue; }
          if (m[1].length >= 2 && items.length) items[items.length - 1].sub.push(m[2]); else items.push({ text: m[2], sub: [] });
          i++;
        }
        const tag = ordered ? 'ol' : 'ul';
        out.push('<' + tag + '>' + items.map((it) => '<li>' + inline(it.text) + (it.sub.length ? '<ul>' + it.sub.map((x) => '<li>' + inline(x) + '</li>').join('') + '</ul>' : '') + '</li>').join('') + '</' + tag + '>');
      } else if (!l.trim()) {
        i++;
      } else {
        const buf = [];
        while (i < lines.length && lines[i].trim() && !isBlock(lines[i])) buf.push(lines[i++]);
        if (!buf.length) buf.push(lines[i++]);
        out.push('<p>' + buf.map(inline).join('<br>') + '</p>');
      }
    }
    return { html: out.join('\n'), toc: toc };
  }

  /* ------------------------------------------------------------------ charts (inline SVG) */
  function svg(w, h, body, label) { return '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(label) + '" preserveAspectRatio="xMidYMid meet">' + body + '</svg>'; }
  function niceMax(v) { if (!v) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 1.5 ? 1.5 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p; }

  /* vertical bars: items [{label, value, sub}] */
  function bars(items, label, unit) {
    const W = 640, H = 300, L = 48, B = 64, T = 22, R = 10, max = niceMax(Math.max.apply(null, items.map((x) => x.value)));
    const bw = (W - L - R) / items.length;
    let g = '';
    for (let k = 0; k <= 4; k++) {
      const y = T + (H - T - B) * (1 - k / 4);
      g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" class="grid"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" class="ax" text-anchor="end">' + short(max * k / 4) + '</text>';
    }
    items.forEach((it, k) => {
      const h = (H - T - B) * it.value / max, x = L + k * bw + bw * 0.18, y = H - B - h;
      g += '<rect class="bar" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw * 0.64).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + (it.color || C.green) + '"><title>' + esc(it.title || it.label) + ': ' + num(it.value, 2) + ' ' + esc(unit || '') + '</title></rect>' +
        '<text x="' + (x + bw * 0.32).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" class="val" text-anchor="middle">' + num(it.value, it.value < 100 ? 1 : 0) + '</text>' +
        '<text x="' + (x + bw * 0.32).toFixed(1) + '" y="' + (H - B + 16) + '" class="ax" text-anchor="middle">' + esc(it.label) + '</text>' +
        (it.sub ? '<text x="' + (x + bw * 0.32).toFixed(1) + '" y="' + (H - B + 30) + '" class="ax sub" text-anchor="middle">' + esc(it.sub) + '</text>' : '');
    });
    return svg(W, H, g, label);
  }
  /* donut: items [{label, value}] */
  function donut(items, label, centre) {
    const W = 470, H = Math.max(240, 40 + items.length * 24), cx = 112, cy = 120, r = 88, ir = 54, total = items.reduce((a, x) => a + x.value, 0) || 1;
    let a0 = -Math.PI / 2, g = '';
    items.forEach((it, k) => {
      const frac = it.value / total, a1 = a0 + frac * Math.PI * 2, big = frac > 0.5 ? 1 : 0, col = it.color || SERIES[k % SERIES.length];
      const p = (a, rr) => (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2);
      if (frac >= 0.9999) g += '<circle cx="' + cx + '" cy="' + cy + '" r="' + ((r + ir) / 2) + '" fill="none" stroke="' + col + '" stroke-width="' + (r - ir) + '"/>';
      else if (frac > 0) g += '<path class="slice" d="M ' + p(a0, r) + ' A ' + r + ' ' + r + ' 0 ' + big + ' 1 ' + p(a1, r) + ' L ' + p(a1, ir) + ' A ' + ir + ' ' + ir + ' 0 ' + big + ' 0 ' + p(a0, ir) + ' Z" fill="' + col + '"><title>' + esc(it.label) + ': ' + num(it.value, 2) + ' (' + (frac * 100).toFixed(1) + ' %)</title></path>';
      g += '<rect x="226" y="' + (34 + k * 24) + '" width="12" height="12" rx="2" fill="' + col + '"/><text x="244" y="' + (44 + k * 24) + '" class="lg">' + esc(it.label) + ' · ' + (frac * 100).toFixed(1) + ' %</text>';
      a0 = a1;
    });
    if (centre) g += '<text x="' + cx + '" y="' + (cy - 2) + '" class="ctr" text-anchor="middle">' + esc(centre[0]) + '</text><text x="' + cx + '" y="' + (cy + 16) + '" class="ax" text-anchor="middle">' + esc(centre[1]) + '</text>';
    return svg(W, H, g, label);
  }
  /* line with markers: pts [[x, y]], marks [{x, label}] */
  function line(pts, marks, label) {
    const W = 760, H = 280, L = 56, B = 40, T = 20, R = 16;
    const xs = pts.map((p) => p[0]), xmin = Math.min.apply(null, xs), xmax = Math.max.apply(null, xs) || 1;
    const max = niceMax(Math.max.apply(null, pts.map((p) => p[1])));
    const X = (x) => L + (W - L - R) * (x - xmin) / ((xmax - xmin) || 1), Y = (y) => T + (H - T - B) * (1 - y / max);
    let g = '';
    for (let k = 0; k <= 4; k++) g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(max * k / 4) + '" y2="' + Y(max * k / 4) + '" class="grid"/><text x="' + (L - 6) + '" y="' + (Y(max * k / 4) + 4) + '" class="ax" text-anchor="end">' + short(max * k / 4) + '</text>';
    (marks || []).forEach((m) => {
      if (m.x == null || m.x < xmin || m.x > xmax) return;
      g += '<line class="mark" x1="' + X(m.x) + '" x2="' + X(m.x) + '" y1="' + T + '" y2="' + (H - B) + '"><title>' + esc(m.label) + '</title></line><circle cx="' + X(m.x) + '" cy="' + (T + 4) + '" r="4" fill="' + C.amber + '"><title>' + esc(m.label) + '</title></circle>';
    });
    const d = pts.map((p, k) => (k ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1)).join(' ');
    g += '<path d="' + d + ' L ' + X(xmax) + ' ' + Y(0) + ' L ' + X(xmin) + ' ' + Y(0) + ' Z" fill="' + C.green + '" opacity=".10"/><path class="ln" d="' + d + '" fill="none" stroke="' + C.green + '" stroke-width="2.5"/>';
    pts.forEach((p) => { g += '<circle class="pt" cx="' + X(p[0]).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="3" fill="' + C.green + '"><title>call ' + p[0] + ': ' + num(p[1]) + ' tokens</title></circle>'; });
    g += '<text x="' + ((L + W - R) / 2) + '" y="' + (H - 8) + '" class="ax" text-anchor="middle">model call #</text>';
    for (let k = 0; k <= 5; k++) { const x = Math.round(xmin + (xmax - xmin) * k / 5); g += '<text x="' + X(x) + '" y="' + (H - B + 16) + '" class="ax" text-anchor="middle">' + x + '</text>'; }
    return svg(W, H, g, label);
  }
  /* horizontal bars: items [{label, value, color}] */
  function hbars(items, label) {
    const row = 22, W = 640, L = 250, R = 46, H = items.length * row + 12, max = Math.max.apply(null, items.map((x) => x.value)) || 1;
    let g = '';
    items.forEach((it, k) => {
      const y = 6 + k * row, w = (W - L - R) * it.value / max;
      g += '<text x="' + (L - 8) + '" y="' + (y + 14) + '" class="ax" text-anchor="end">' + esc(it.label) + '</text><rect class="hbar" x="' + L + '" y="' + (y + 3) + '" width="' + w.toFixed(1) + '" height="' + (row - 8) + '" rx="3" fill="' + (it.color || C.green) + '"><title>' + esc(it.label) + ': ' + it.value + '</title></rect><text x="' + (L + w + 6).toFixed(1) + '" y="' + (y + 14) + '" class="val">' + it.value + '</text>';
    });
    return svg(W, H, g, label);
  }

  /* ------------------------------------------------------------------ dashboard */
  const GROUP_LABEL = { sap_read: 'SAP read (ADT)', sap_write: 'SAP write (ADT)', sap_quality: 'SAP check / unit / ATC', sap_transport: 'SAP transport', local: 'Local files / shell', human_in_loop: 'Human-in-the-loop', telemetry_orchestration: 'Telemetry / orchestr.' };
  const GROUP_COLOR = { sap_read: C.green, sap_write: '#84BD00', sap_quality: '#2F7FB6', sap_transport: '#8E5BB5', local: C.grey, human_in_loop: C.amber, telemetry_orchestration: '#B9BDC1' };
  const TOKEN_LABEL = { cache_read: 'Cache read', cache_write: 'Cache write', output: 'Output', fresh_input: 'Fresh input' };
  const TOKEN_COLOR = { cache_read: C.green, cache_write: C.amber, output: '#2F7FB6', fresh_input: C.grey };
  function toolGroup(name, groups) {
    if (/^abap_transport/.test(name)) return 'sap_transport';
    if (/^abap_(atc|unit)|abap_object_check/.test(name)) return 'sap_quality';
    if (/^abap_object_(edit|activate|create|validate)/.test(name)) return 'sap_write';
    if (/^abap_/.test(name)) return 'sap_read';
    if (name === 'ask_user') return 'human_in_loop';
    if (/session_store|tool_search|artifact/.test(name)) return 'telemetry_orchestration';
    return groups && groups.local != null ? 'local' : '';
  }
  function kpi(label, value, sub, tone) { return '<div class="kpi' + (tone ? ' ' + tone : '') + '"><span class="kl">' + esc(label) + '</span><span class="kv">' + value + '</span>' + (sub ? '<span class="ks">' + sub + '</span>' : '') + '</div>'; }
  function card(title, body, cls) { return '<section class="card' + (cls ? ' ' + cls : '') + '"><h3 class="ct">' + esc(title) + '</h3>' + body + '</section>'; }

  function dashboardHtml(c, print) {
    const d = c.dashboard.data || {}, t = d.totals || {}, b = d.build_only || {};
    const out = [];
    // optional pricing: amounts computed from the AIU (window.CBRDocs.cost), shown only when the JSON has a rate
    const CD = window.CBRDocs, pr = d.pricing && CD && CD.cost(t.aiu, d.pricing) ? d.pricing : null;
    const loc = pr && pr.fx ? (pr.currency || 'local') : '';
    out.push('<h2 class="sec" id="' + c.id + '-kpi"><span class="pill">01</span>Headline KPIs</h2>');
    out.push(modelStrip(d));
    const hours = t.wall_clock_minutes != null ? Math.floor(t.wall_clock_minutes / 60) + ' h ' + Math.round(t.wall_clock_minutes % 60) + ' m' : '–';
    out.push('<div class="kpis">' +
      kpi('Total AIU', num(t.aiu, 2), b.aiu != null ? 'build only ' + num(b.aiu, 2) + (b.phases ? ' (phases ' + esc(b.phases) + ')' : '') : '', 'hero') +
      (pr ? kpi('Cost', esc(CD.costLabel(t.aiu, pr)).replace(' / ', '<br><small>') + (loc ? '</small>' : ''), 'list price · the Copilot plan allowance may cover it') : '') +
      kpi('Model calls', num(t.calls), t.user_calls != null ? num(t.user_calls) + ' by the user · ' + num(t.agent_calls) + ' by the agent' : '') +
      kpi('Input tokens', short(t.input_tokens), t.fresh_input != null ? num(t.fresh_input) + ' fresh (uncached)' : '') +
      kpi('Output tokens', short(t.output_tokens), t.reasoning_tokens != null ? num(t.reasoning_tokens) + ' reasoning' : '') +
      kpi('Cache hit ratio', pct(t.cache_hit_ratio), 'cache read ÷ input', t.cache_hit_ratio >= 0.8 ? 'ok' : 'warn') +
      (t.peak_context != null ? kpi('Peak context', short(t.peak_context), 'tokens in one call') : '') +
      (t.model_seconds != null ? kpi('Model time', (t.model_seconds / 60).toFixed(1) + ' min', 'wall clock ' + hours) : '') +
      (t.tool_calls_started == null ? '' : kpi('Tool calls', num(t.tool_calls_started), (t.tool_calls_completed != null ? num(t.tool_calls_completed) + ' completed · ' : '') + (t.tool_calls_failed != null ? num(t.tool_calls_failed) + ' failed' : '') + (d.human_checkpoints != null ? '<br>' + num(d.human_checkpoints) + ' questions to the developer' : ''), t.tool_calls_failed ? 'warn' : '')) +
      (t.sap_objects != null ? kpi('SAP objects', num(t.sap_objects), 'created / changed') : '') +
      (d.efficiency && d.efficiency.aiu_per_sap_object != null ? kpi('Efficiency', num(d.efficiency.aiu_per_sap_object) + ' AIU', 'per SAP object' + (d.efficiency.aiu_per_abap_line != null ? ' · ' + num(d.efficiency.aiu_per_abap_line, 2) + ' AIU per ABAP line' + (d.efficiency.abap_lines ? ' (' + num(d.efficiency.abap_lines) + ' lines)' : '') : '')) : '') +
      (t.unit_tests_total != null ? kpi('ABAP Unit', num(t.unit_tests_passed) + ' / ' + num(t.unit_tests_total), 'tests passed', t.unit_tests_passed === t.unit_tests_total ? 'ok' : 'bad') : '') +
      '</div>');
    // optional per-day split (a build over several working days)
    if ((d.days || []).length) {
      const cc = (aiu, bold) => !pr ? [] : [CD.money(aiu, pr, true)].concat(loc ? [CD.money(aiu, pr)] : []).map((v) => bold ? '<b>' + v + '</b>' : v);
      out.push(table(['Day', 'Calls', 'Input tokens', 'Output tokens', 'AIU', '% of AIU'].concat(pr ? ['USD'].concat(loc ? [loc] : []) : []),
        d.days.map((x) => [esc(x.label || x.date), num(x.calls), short(x.input), num(x.output), num(x.aiu, 2), t.aiu ? (x.aiu / t.aiu * 100).toFixed(1) + ' %' : ''].concat(cc(x.aiu)))
          .concat([['<b>Total</b>', '<b>' + num(t.calls) + '</b>', '<b>' + short(t.input_tokens) + '</b>', '<b>' + num(t.output_tokens) + '</b>', '<b>' + num(t.aiu, 2) + '</b>', '<b>100 %</b>'].concat(cc(t.aiu, true))]), [0, 1, 1, 1, 1, 1, 1, 1]));
    }

    const row = [];
    if ((d.phases || []).length) {
      row.push(card('AIU by phase', bars(d.phases.map((p, k) => ({ label: p.id, sub: p.calls + ' calls', title: p.id + ' ' + p.name, value: p.aiu, color: (!d.build_only || !d.build_only.phases || phaseIn(p.id, d.build_only.phases)) ? C.green : C.grey })), 'AIU by phase', 'AIU') +
        '<p class="note">' + d.phases.map((p) => '<b>' + esc(p.id) + '</b> ' + esc(p.name)).join(' · ') + (d.build_only && d.build_only.phases ? ' — <span class="sw g"></span>build <span class="sw n"></span>other' : '') + '</p>', 'wide'));
    }
    if (d.aiu_by_token_type) {
      const k = Object.keys(d.aiu_by_token_type);
      row.push(card('AIU by token type', donut(k.map((x) => ({ label: TOKEN_LABEL[x] || x, value: d.aiu_by_token_type[x], color: TOKEN_COLOR[x] })), 'AIU by token type', [num(t.aiu, 0), 'AIU']) + ratesNote(d.aiu_rates_per_million) +
        (pr ? '<p class="note">Cost: ' + k.map((x) => esc(TOKEN_LABEL[x] || x) + ' ' + esc(loc || 'USD') + ' ' + CD.money(d.aiu_by_token_type[x], pr)).join(' · ') + '</p>' : '')));
    }
    if (row.length) out.push('<h2 class="sec"><span class="pill">02</span>Where the AIU went</h2><div class="grid2">' + row.join('') + '</div>');

    if ((d.context_growth || []).length) {
      const marks = (d.cache_rewrites_after_idle || []).map((m) => ({ x: callSeq(m, d), label: m.time + ' · ' + m.reason + ' · ' + num(m.tokens) + ' tokens re-written · ' + m.aiu + ' AIU' }));
      const idleAiu = (d.cache_rewrites_after_idle || []).reduce((a, m) => a + (m.aiu || 0), 0);
      out.push('<h2 class="sec"><span class="pill">03</span>Context growth and idle gaps</h2>' + card('Context per model call (input tokens)', line(d.context_growth, marks, 'Context growth') +
        (marks.length ? '<p class="note"><span class="sw a"></span>Amber markers: the prompt cache expired after a pause and the next call re-wrote the whole context – ' + marks.length + ' times, ≈ ' + num(idleAiu) + ' AIU' + (t.aiu ? ' (' + Math.round(idleAiu / t.aiu * 100) + ' % of the session)' : '') + '.</p>' : ''), 'wide'));
      if ((d.cache_rewrites_after_idle || []).length) out.push(table(['Time', 'Reason for the gap', 'Context re-written', 'AIU'], d.cache_rewrites_after_idle.map((m) => [esc(m.time), esc(m.reason), num(m.tokens), num(m.aiu)]), [0, 0, 1, 1]));
    }

    const tools = [];
    if (d.tool_groups) {
      const k = Object.keys(d.tool_groups).filter((x) => d.tool_groups[x]);
      const total = k.reduce((a, x) => a + d.tool_groups[x], 0);
      tools.push(card('Tool calls by group', donut(k.map((x) => ({ label: GROUP_LABEL[x] || x, value: d.tool_groups[x], color: GROUP_COLOR[x] })), 'Tool calls by group', [num(total), 'tool calls'])));
    }
    if (d.tools) {
      const k = Object.keys(d.tools).sort((a, b2) => d.tools[b2] - d.tools[a]);
      tools.push(card('Tool calls by tool', hbars(k.map((x) => ({ label: x.replace(/^abap_/, 'ADT '), value: d.tools[x], color: GROUP_COLOR[toolGroup(x, d.tool_groups)] || C.grey })), 'Tool calls by tool')));
    }
    if (tools.length) out.push('<h2 class="sec"><span class="pill">04</span>Tool calls</h2><div class="grid2 tools">' + tools.join('') + '</div>');

    if ((d.phases || []).length) {
      const pc = (aiu, bold) => !pr ? [] : [(bold ? '<b>' : '') + CD.money(aiu, pr) + (bold ? '</b>' : '')];
      out.push('<h2 class="sec"><span class="pill">05</span>Consumption by phase</h2>' + table(['#', 'Phase', 'Start', 'End', 'Calls', 'Input', 'Output', 'Cache read', 'Cache write', 'AIU', '% AIU'].concat(pr ? [loc || 'USD'] : []).concat(['Model s']),
        d.phases.map((p) => [esc(p.id), esc(p.name), esc(p.start || ''), esc(p.end || ''), num(p.calls), short(p.input), num(p.output), short(p.cache_read), short(p.cache_write), num(p.aiu, 2), t.aiu ? (p.aiu / t.aiu * 100).toFixed(1) + ' %' : ''].concat(pc(p.aiu)).concat([num(p.model_sec, 1)]))
          .concat([['', '<b>Total</b>', '', '', '<b>' + num(t.calls) + '</b>', '<b>' + short(t.input_tokens) + '</b>', '<b>' + num(t.output_tokens) + '</b>', '<b>' + short(t.cache_read) + '</b>', '<b>' + short(t.cache_write) + '</b>', '<b>' + num(t.aiu, 2) + '</b>', '<b>100 %</b>'].concat(pc(t.aiu, true)).concat(['<b>' + num(t.model_seconds, 1) + '</b>'])]),
        [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1]));
    }
    if (pr) out.push('<h2 class="sec"><span class="pill">06</span>Pricing (USD' + (loc ? ' / ' + esc(loc) : '') + ')</h2>' + pricingHtml(d, pr, loc, CD));
    if ((d.insights || []).length) {
      out.push('<h2 class="sec"><span class="pill">' + (pr ? '07' : '06') + '</span>Insights</h2><div class="insights">' + d.insights.map((x, k) => '<div class="ins"><span class="in">' + (k + 1) + '</span><p>' + inline(x) + '</p></div>').join('') + '</div>');
      out.push('<div class="bottom"><h4>BOTTOM LINE</h4><p>' + bottomLine(d) + '</p></div>');
    }
    if (print) return out.join('\n');
    const rest = md(c.dashboard.md, { skipJson: true, skipPrompt: true, skipH1: true, prefix: c.id + '-dp-' });
    out.push('<details class="datapack"><summary>Full data pack (as written by Copilot)</summary><div class="doc">' + rest.html + '</div></details>');
    return out.join('\n');
  }
  /* which model did the work: model_info (or the plain "model" key of older data packs) + session facts */
  function modelStrip(d) {
    const mi = d.model_info || {}, t = d.totals || {}, w = d.window || {};
    const model = mi.model || d.model;
    if (!model) return '';
    const time = (s) => String(s || '').replace(/^\d{4}-\d{2}-\d{2}T/, '').slice(0, 5);
    const items = [['Agent', mi.agent], ['Reasoning effort', mi.reasoning_effort], ['Assistant', mi.assistant], ['Request multiplier', mi.request_multiplier != null ? '× ' + mi.request_multiplier : ''],
      ['Session', w.start ? String(w.start).slice(0, 10) + ' · ' + time(w.start) + '–' + time(w.end) + (d.timezone ? ' ' + String(d.timezone).replace(/\s*\(.*\)/, '') : '') : ''],
      ['Days', !w.start && (d.days || []).length ? d.days.map((x) => x.label || x.date).join(' · ') : ''],
      ['Scope', d.scope || ''],
      ['Avg. time to first token', t.avg_ttft_ms != null ? (t.avg_ttft_ms / 1000).toFixed(2) + ' s' : '']].filter((x) => x[1]);
    return '<div class="model"><div class="mdl"><span class="kl">Model</span><span class="mname">' + esc(model) + '</span></div>' +
      items.map((x) => '<div class="mi"><span class="kl">' + esc(x[0]) + '</span><span>' + esc(x[1]) + '</span></div>').join('') + '</div>';
  }
  function phaseIn(id, range) { const m = /^(\d+)\s*[-–]\s*(\d+)$/.exec(range); const n = parseInt(id, 10); return m ? n >= +m[1] && n <= +m[2] : false; }
  /* idle-gap marker position: the call # of the context point at that time (or the first call of a phase "08-first") */
  function callSeq(m, d) {
    const ph = /^(\d+)-first$/.exec(String(m.call));
    if (ph && d.phases) { let n = 0; for (const p of d.phases) { if (p.id === ph[1].padStart(2, '0')) return n + 1; n += p.calls; } }
    const near = (d.context_growth || []).reduce((best, p) => Math.abs(p[1] - m.tokens) < Math.abs(best[1] - m.tokens) ? p : best, [null, Infinity]);
    return near[0];
  }
  /* the Pricing block: unit costs, the rate and its source, the plan-allowance caveat, the avoidable-cost estimate */
  function pricingHtml(d, pr, loc, CD) {
    const t = d.totals || {}, eff = d.efficiency || {};
    const r = (label, aiu) => [label, num(aiu, 2), CD.money(aiu, pr, true)].concat(loc ? [CD.money(aiu, pr)] : []);
    const rows = [];
    if (t.sap_objects) rows.push(r('Per SAP object (' + num(t.sap_objects) + ')', t.aiu / t.sap_objects));
    if (eff.abap_lines) rows.push(r('Per ABAP line (' + num(eff.abap_lines) + ')', t.aiu / eff.abap_lines));
    if (t.calls) rows.push(r('Per model call (' + num(t.calls) + ')', t.aiu / t.calls));
    const a = Array.isArray(pr.avoidable_aiu) && pr.avoidable_aiu.length === 2 ? pr.avoidable_aiu : null;
    const src = pr.source ? ' Source: ' + (pr.source_url && /^https:\/\//.test(pr.source_url) ? '<a href="' + esc(pr.source_url) + '" target="_blank" rel="noopener">' + esc(pr.source) + '</a>' : esc(pr.source)) + '.' : '';
    return '<div class="grid2">' +
      (rows.length ? card('Unit cost', table(['Unit', 'AIU', 'USD'].concat(loc ? [esc(loc)] : []), rows, [0, 1, 1, 1])) : '') +
      card('Pricing basis', '<p class="note">1 AIU = USD ' + esc(String(pr.usd_per_aiu)) + (pr.fx ? ' · 1 USD = ' + esc(String(pr.fx)) + ' ' + esc(loc) : '') + '. Amounts = AIU × rate.' + src + '</p>' +
        (pr.note ? '<p class="note"><span class="sw a"></span>' + esc(pr.note) + '</p>' : '') +
        (a ? '<p class="note"><b>Avoidable cost (estimate – not measured):</b> ' + num(a[0]) + '–' + num(a[1]) + ' AIU ≈ ' + (loc ? esc(loc) + ' ' + CD.money(a[0], pr) + '–' + CD.money(a[1], pr) + ' / ' : '') + 'USD ' + CD.money(a[0], pr, true) + '–' + CD.money(a[1], pr, true) + (pr.avoidable_note ? '. ' + esc(pr.avoidable_note) : '') + '.</p>' : '')) +
      '</div>';
  }
  function ratesNote(r) { if (!r) return ''; return '<p class="note">AIU per 1M tokens: ' + Object.keys(r).map((k) => esc(TOKEN_LABEL[k] || k) + ' ' + num(r[k])).join(' · ') + '</p>'; }
  function bottomLine(d) {
    const t = d.totals || {}, idle = (d.cache_rewrites_after_idle || []).reduce((a, m) => a + (m.aiu || 0), 0);
    const parts = [];
    if (t.aiu != null) parts.push(num(t.aiu, 0) + ' AIU for ' + (t.sap_objects != null ? num(t.sap_objects) + ' SAP objects' : 'this build') + (t.unit_tests_total ? ', ABAP Unit ' + t.unit_tests_passed + '/' + t.unit_tests_total : ''));
    const cl = window.CBRDocs && d.pricing ? window.CBRDocs.costLabel(t.aiu, d.pricing) : '';
    if (cl && cl !== '–') parts.push('≈ ' + cl.split(' / ')[0] + ' at list price');
    if (t.cache_hit_ratio != null) parts.push(pct(t.cache_hit_ratio) + ' of the input came from the prompt cache');
    if (idle && t.aiu) parts.push('≈ ' + Math.round(idle / t.aiu * 100) + ' % went into re-filling the cache after pauses – batch questions and keep the SAP connection stable to cut it');
    return esc(parts.join('. ') + '.');
  }
  function table(head, rows, right) {
    return '<div class="tw"><table><thead><tr>' + head.map((h, k) => '<th' + (right && right[k] ? ' class="r"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map((r) => '<tr>' + r.map((c, k) => '<td' + (right && right[k] ? ' class="r"' : '') + '>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }

  /* ------------------------------------------------------------------ page */
  const TABS = [['dashboard', 'Dashboard'], ['ts', 'Technical Specification'], ['summary', 'Build Summary'], ['portfolio', 'Portfolio']];
  let cur = null, tab = 'dashboard';

  function docHtml(c, key) {
    const r = md(c[key], { prefix: c.id + '-' + key + '-', dropContents: true });
    const toc = r.toc.length > 3 ? '<nav class="toc" aria-label="Contents"><h4>Contents</h4><ol>' + r.toc.map((x) => '<li><a href="#' + x.id + '">' + inline(x.text) + '</a></li>').join('') + '</ol></nav>' : '';
    return '<div class="docwrap">' + toc + '<article class="doc">' + r.html + '</article></div>';
  }
  function tabsOf(c) { return TABS.filter((x) => x[0] === 'portfolio' ? c.portfolio : x[0] === 'dashboard' ? c.dashboard && c.dashboard.data : c[x[0]]); }

  /* ---------------------------------------------------------------- downloads – made on click, nothing pre-built:
     Word with the builder's js/docx.js (window.APB.docx) and window.CBRDocs, the charts as PNG pictures;
     PDF = the print layout below (A4, manual cover, running header, Page X of Y) → the browser's "Save as PDF". */
  const DOC_FILE = { dashboard: 'Dashboard', ts: 'Technical_Specification', summary: 'Build_Summary', all: 'Copilot_Build_Report', portfolio: 'Copilot_Builds_Portfolio' };
  const DOC_LABEL = { dashboard: 'Dashboard', ts: 'Technical Specification', summary: 'Build Summary', all: 'All documents', portfolio: 'Portfolio' };
  function fileName(id, doc, fmt) { return id + '_' + DOC_FILE[doc] + '.' + fmt; }
  function dlBar(c, doc) {
    const btn = (d, fmt) => '<button type="button" class="dlb ' + fmt + '" data-dl="' + d + '|' + fmt + '" title="' + esc(fileName(c.id, d, fmt)) + '">' + (fmt === 'pdf' ? 'PDF' : 'Word') + '</button>';
    const word = !!(window.APB && window.APB.docx && window.CBRDocs);
    return '<div class="dl"><span class="dll">Download</span><span class="dlg"><b>' + esc(DOC_LABEL[doc]) + '</b>' + btn(doc, 'pdf') + (word ? btn(doc, 'docx') : '') + '</span>' +
      (docsOf(c).length > 1 ? '<span class="dlg"><b>All documents</b>' + btn('all', 'pdf') + (word ? btn('all', 'docx') : '') + '</span>' : '') +
      '<span class="dlh">PDF: choose <b>Save as PDF</b> in the print dialog</span></div>';
  }
  function docsOf(c) { return c.portfolio ? ['portfolio'] : ['dashboard', 'ts', 'summary'].filter((d) => d === 'dashboard' ? c.dashboard && c.dashboard.data : c[d]); }
  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  /* an SVG chart of the page → { png, w, h } (computed styles inlined, 2x) */
  const STYLE_PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'opacity', 'font-size', 'font-weight', 'font-family'];
  function chartPng(svgEl) {
    const box = svgEl.getBoundingClientRect(), w = Math.max(1, Math.round(box.width)), h = Math.max(1, Math.round(box.height));
    const clone = svgEl.cloneNode(true), src = svgEl.querySelectorAll('*'), dst = clone.querySelectorAll('*');
    src.forEach((el, k) => { const cs = getComputedStyle(el); dst[k].setAttribute('style', STYLE_PROPS.map((p) => p + ':' + cs.getPropertyValue(p)).join(';')); });
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', w); clone.setAttribute('height', h);
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement('canvas'); cv.width = w * 2; cv.height = h * 2;
        const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.scale(2, 2); g.drawImage(img, 0, 0, w, h);
        cv.toBlob((b) => b.arrayBuffer().then((buf) => resolve({ png: new Uint8Array(buf), w: w, h: h }), reject), 'image/png');
      };
      img.onerror = () => reject(new Error('chart picture failed'));
      img.src = url;
    });
  }
  /* the dashboard charts as pictures, drawn off-screen at document width */
  async function chartPictures(c) {
    if (!c.dashboard || !c.dashboard.data) return { pictures: [], charts: [] };
    const box = document.createElement('div');
    box.className = 'cbr-off';
    box.innerHTML = dashboardHtml(c, true);
    document.body.appendChild(box);
    try {
      const pictures = [], charts = [];
      for (const ch of window.CBRDocs.CHARTS) {
        const el = box.querySelector('svg.chart[aria-label="' + ch[0] + '"]');
        if (!el) continue;
        pictures.push(await chartPng(el));
        charts.push(ch[0]);
      }
      return { pictures: pictures, charts: charts };
    } finally { box.remove(); }
  }
  async function wordFile(c, doc) {
    const D = window.CBRDocs, list = docsOf(c);
    if (c.portfolio) return window.APB.docx.fromMarkdown(D.portfolioMd(CASES), D.metaFor(c, 'portfolio', BRAND), { pictures: [] });
    const needCharts = (doc === 'dashboard' || doc === 'all') && list.includes('dashboard');
    const pc = needCharts ? await chartPictures(c) : { pictures: [], charts: [] };
    const md = doc === 'dashboard' ? D.dashboardMd(c, pc.charts) : doc === 'all' ? D.combinedMd(c, pc.charts) : D.wordMd(c[doc]);
    return window.APB.docx.fromMarkdown(md, D.metaFor(c, doc, BRAND), { pictures: pc.pictures });
  }
  function printPdf(c, doc) {
    const keep = { cls: document.body.className, html: document.body.innerHTML, title: document.title, y: window.scrollY };
    printDoc(c.id, doc === 'all' ? docsOf(c) : [doc]);
    document.title = fileName(c.id, doc, 'pdf').replace(/\.pdf$/, ''); // the default file name of "Save as PDF"
    let done = false;
    const restore = () => {
      if (done) return; done = true;
      document.querySelectorAll('style[data-cbr-print]').forEach((s) => s.remove());
      document.body.className = keep.cls; document.body.innerHTML = keep.html; document.title = keep.title;
      render(); window.scrollTo(0, keep.y);
    };
    window.addEventListener('afterprint', restore, { once: true });
    setTimeout(() => { window.print(); setTimeout(restore, 300); }, 60);
  }
  async function download(id, doc, fmt, btn) {
    const c = caseById(id);
    if (!c) return;
    if (fmt === 'pdf') { printPdf(c, doc); return; }
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    try {
      const bytes = await wordFile(c, doc);
      saveBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), fileName(id, doc, 'docx'));
    } catch (e) {
      alert('The Word file could not be made: ' + (e && e.message || e));
    } finally {
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = 'Word'; }
    }
  }

  /* ---------------------------------------------------------------- DEWA edition: cover (spec §6.A.2) and sign-off */
  function monthYear(d) { const x = d ? new Date(d + 'T00:00:00') : null; return x && !isNaN(x) ? x.toLocaleString('en-GB', { month: 'long', year: 'numeric' }) : ''; }
  function coverDewa(c, docName) {
    const m = c.meta, b = BRAND || {};
    const chain = (b.chain || [b.org]).filter(Boolean);
    const version = docVersion(c);
    return '<div class="dw-rail"><div class="badge">v' + esc(version) + '</div><div class="vt">DEWA · Copilot Build Reports</div></div>' +
      '<div class="dw-body">' +
      '<div class="dw-org">' + (DLOGO ? '<img src="' + esc(DLOGO) + '" alt="DEWA">' : '') + esc(b.org || 'Dubai Electricity & Water Authority') + '</div>' +
      '<h1>' + esc(docName) + '<span class="em">' + esc(c.id) + ' · ' + esc(m.title) + '</span></h1>' +
      '<div class="dw-eyebrow"><span class="pip"></span>' + esc(b.eyebrow || 'Agent Development Kit') + '</div>' +
      '<p class="dw-sub">What the Copilot build of ' + esc(c.id) + ' cost, what was built and what is still open' + (m.model ? ' – built with ' + esc(m.model) : '') + '.</p>' +
      '<div class="dw-chain">' + chain.map((x, k) => '<span class="' + (k === chain.length - 1 ? 'current' : 'dept') + '">' + esc(x) + '</span>').join('<span class="sep">›</span>') + '</div>' +
      '<div class="dw-pillars">' +
        '<div class="dw-pillar"><div class="pi">01</div><h4>Cost</h4><p>Tokens, AIU, model and tool calls of the build, measured from the Copilot session.</p></div>' +
        '<div class="dw-pillar"><div class="pi">02</div><h4>Build</h4><p>The as-built Technical Specification: what is implemented and active in SAP.</p></div>' +
        '<div class="dw-pillar"><div class="pi">03</div><h4>Outcome</h4><p>Decisions, checks run and the open points still to close.</p></div>' +
      '</div>' +
      '<div class="dw-meta"><div class="stack"><span>Document</span><span class="vbig">Version ' + esc(version) + '</span></div>' +
        '<div class="stack"><span>Released</span><span class="vbig">' + esc(monthYear(m.date) || m.date || '–') + '</span></div>' +
        '<div class="stack"><span>Classification</span><span class="vbig">' + esc(b.classification || 'Internal Use Only') + '</span></div></div>' +
      '</div>';
  }
  /* version of the documents: the TS control table ("1.0 (As-Built)" → 1.0), else the brand default */
  function docVersion(c) {
    const m = /\|\s*Document ID[^\n]*\n\|[-|: ]+\n\|[^|]*\|\s*([0-9][0-9.]*)/i.exec(c.ts || '');
    return m ? m[1] : ((BRAND && BRAND.version) || '1.0');
  }
  /* sign-off page (spec §9): approvers from the TS approval table, revision history from its "Versions" line */
  function signOffHtml(c, k) {
    const m = c.meta, ts = String(c.ts || '');
    let approvers = [];
    const tbl = /\|\s*Role\s*\|\s*Name\s*\|[^\n]*\n\|[-|: ]+\n((?:\|[^\n]*\n?)+)/i.exec(ts);
    if (tbl) approvers = tbl[1].trim().split('\n').map((l) => l.replace(/^\||\|\s*$/g, '').split('|').map((x) => x.trim()));
    if (!approvers.length) approvers = [['Developer', '—', m.date || '', ''], ['Technical lead', '—', '', ''], ['Functional / BPO', '—', '', '']];
    const ver = /\*\*Versions:\*\*\s*([^\n]+)/i.exec(ts);
    let revs = ver ? ver[1].split(/\s+·\s+/).map((x) => { const mm = /^\**\s*([0-9][0-9.]*)\s*(?:\(([^)]*)\))?\s*\**\s*(.*)$/.exec(x.trim()); return mm ? [mm[1], mm[2] || '', mm[3].replace(/\*\*/g, '').replace(/^[–-]\s*/, '').trim()] : null; }).filter(Boolean) : [];
    if (!revs.length) revs = [[docVersion(c), m.date || '', 'As-built documentation of the Copilot build']];
    const cell = (x) => inline(String(x || '').replace(/\[\s*\]/g, '—'));
    return '<section class="pdoc signoff"><header class="pdoc-head"><span class="pill">' + String(k).padStart(2, '0') + '</span><div><p>' + esc(c.id) + ' · ' + esc(m.title) + '</p><h1>Document Sign-off</h1></div></header>' +
      '<div class="so-meta"><div><span>Document</span><b>Version ' + esc(docVersion(c)) + '</b></div><div><span>Released</span><b>' + esc(m.date || '–') + '</b></div><div><span>Classification</span><b>' + esc((BRAND && BRAND.classification) || 'Internal Use Only') + '</b></div></div>' +
      '<h2 class="sec"><span class="pill">A</span><span class="st">Approvers</span></h2>' + table(['Role', 'Name', 'Date', 'Decision'], approvers.map((r) => [cell(r[0]), cell(r[1]), cell(r[2]), cell(r[3])])) +
      '<h2 class="sec"><span class="pill">R</span><span class="st">Revision History</span></h2>' + table(['Version', 'Date', 'Summary'], revs.map((r) => [esc(r[0]), esc(r[1]), inline(r[2])])) +
      '</section>';
  }

  /* print layout for the PDF files: manual cover page, then the chosen documents, each from a new page */
  function printDoc(id, docs) {
    const c = caseById(id);
    const m = c.meta;
    const list = docs.filter((d) => d === 'portfolio' ? c.portfolio : d === 'dashboard' ? c.dashboard && c.dashboard.data : c[d]);
    const name = list.length > 1 ? 'Copilot Build Report' : DOC_LABEL[list[0]];
    let cover = '<section class="pcover"><div class="pc-in">' +
      '<div class="cover-top"><div class="brand"><img src="' + esc((document.querySelector('.brand img') || { getAttribute: () => '' }).getAttribute('src')) + '" alt="MORO"><span>A DIGITAL DEWA COMPANY</span></div><span class="kit"><i></i>COPILOT BUILD REPORTS · V1</span></div>' +
      '<div class="pc-mid"><p class="eyebrow"><i></i>SAP TECHNICAL SERVICES</p><h1>' + esc(name.split(' ').slice(0, -1).join(' ') || name) + ' <span>' + esc(name.split(' ').length > 1 ? name.split(' ').slice(-1)[0] : '') + '</span></h1>' +
      '<p class="cover-case"><span class="cc-id">' + esc(c.id) + '</span> ' + esc(m.title) + '</p>' +
      '<p class="lead">' + (list.length > 1 ? 'Dashboard (tokens and AIU), the as-built Technical Specification and the build summary of an application built with GitHub Copilot and the DEWA agents.' : { dashboard: 'Token and AIU consumption of the Copilot build: phases, token types, context growth, tool calls and insights.', ts: 'The as-built Technical Specification: what is implemented and active in SAP.', summary: 'Decisions, scope, SAP facts, objects, checks and open items of the Copilot build.' }[list[0]]) + '</p>' +
      '<div class="chips">' + (m.chips || []).map((x) => '<span class="chip">' + esc(x) + '</span>').join('') + (m.model ? '<span class="chip dark">' + esc(m.model) + '</span>' : '') + '</div></div>' +
      '<div class="cover-panel">' + [['DEVELOPED BY', m.developer], ['SYSTEM · TRANSPORT', m.system], ['STATUS', m.status]].filter((x) => x[1]).map((x) => '<div><h5>' + x[0] + '</h5><p>' + inline(x[1]) + '</p></div>').join('') + '</div>' +
      '<div class="pc-foot"><span>MORO HUB <i></i> Digital DEWA <i></i> SAP Centre of Excellence</span><span>' + esc(m.date || '') + '</span></div></div></section>';
    if (DEWA) {
      const dcover = '<section class="pcover dw">' + coverDewa(c, name) + '</section>';
      cover = dcover;
    }
    const parts = list.map((d, k) => {
      const head = '<header class="pdoc-head"><span class="pill">' + String(k + 1).padStart(2, '0') + '</span><div><p>' + esc(c.id) + ' · ' + esc(m.title) + '</p><h1>' + esc(DOC_LABEL[d]) + '</h1></div></header>';
      if (d === 'dashboard') return '<section class="pdoc pdash">' + head + dashboardHtml(c, true) + '</section>';
      if (d === 'portfolio') return '<section class="pdoc pdash">' + head + portfolioHtml(true) + '</section>';
      const r = md(c[d], { prefix: c.id + '-' + d + '-', print: true, dropContents: true });
      const toc = r.toc.length > 3 ? '<nav class="ptoc"><h4>Contents</h4><ol>' + r.toc.map((x) => '<li>' + inline(x.text) + '</li>').join('') + '</ol></nav>' : '';
      return '<section class="pdoc">' + head + toc + '<article class="doc">' + r.html + '</article></section>';
    });
    document.body.className = DEWA ? 'print dewa' : 'print';
    document.body.innerHTML = cover + parts.join('') + (DEWA && !c.portfolio ? signOffHtml(c, list.length + 1) : '');
    const runHead = c.id + ' · ' + name + ' · ' + m.title;
    const st = document.createElement('style');
    st.setAttribute('data-cbr-print', '');
    if (DEWA) {
      // spec §6.A.1: header [brand chip + name | version · month], footer [classification | Page NN / TT]
      const left = '■  ' + name + ' · ' + c.id, right = 'v' + docVersion(c) + ' · ' + (monthYear(m.date) || m.date || '');
      const font = 'font-family: -apple-system, \'Helvetica Neue\', system-ui, \'Segoe UI\', \'Noto Sans\', sans-serif;';
      const box = font + ' font-size: 8pt; border-bottom: 0.5pt solid #EFEFF1;';
      st.textContent = '@page { size: A4; margin: 20mm 16mm 18mm; ' +
        '@top-left { content: ' + JSON.stringify(left) + '; ' + box + ' color: #222222; font-weight: 600; vertical-align: bottom; padding-bottom: 2mm; } ' +
        '@top-right { content: ' + JSON.stringify(right) + '; ' + box + ' color: #6F6F6F; vertical-align: bottom; padding-bottom: 2mm; } ' +
        '@bottom-left { content: ' + JSON.stringify((BRAND && BRAND.classification) || 'Internal Use Only') + '; ' + font + ' font-size: 8pt; color: #6F6F6F; border-top: 0.5pt solid #EFEFF1; } ' +
        '@bottom-right { content: "Page " counter(page, decimal-leading-zero) " / " counter(pages, decimal-leading-zero); ' + font + ' font-size: 8pt; color: #007560; font-weight: 700; border-top: 0.5pt solid #EFEFF1; } }' +
        '@page :first { margin: 0; @top-left { content: none; border: 0; } @top-right { content: none; border: 0; } @bottom-left { content: none; border: 0; } @bottom-right { content: none; border: 0; } }';
      document.head.appendChild(st);
      return { name: name, docs: list };
    }
    st.textContent = '@page { size: A4; margin: 17mm 15mm 18mm; @top-left { content: ' + JSON.stringify(runHead) + '; font: 8pt var(--font, sans-serif); color: #6F6F6F; } @bottom-left { content: "MORO HUB · Digital DEWA · SAP Centre of Excellence"; font-size: 8pt; color: #8B9298; } @bottom-right { content: "Page " counter(page) " of " counter(pages); font-size: 8pt; color: #6F6F6F; } }' +
      '@page :first { margin: 0; @top-left { content: none; } @bottom-left { content: none; } @bottom-right { content: none; } }';
    document.head.appendChild(st);
    return { name: name, docs: list };
  }

  /* ---------------------------------------------------------------- portfolio view (usage and cost across builds) */
  function portfolioLine() {
    const P = window.CBRDocs ? window.CBRDocs.portfolio(CASES) : null;
    return P ? P.totals.apps + (P.totals.apps === 1 ? ' app · ' : ' apps · ') + num(P.totals.aiu, 0) + ' AIU' + (P.totals.costs.length ? ' · ' + window.CBRDocs.costsText(P.totals.costs).replace(/ \/ USD [0-9.,]+/g, '') : '') : '';
  }
  function portfolioHtml(print) {
    const D = window.CBRDocs;
    if (!D) return '<p class="empty">The portfolio needs report-docs.js.</p>';
    const P = D.portfolio(CASES), t = P.totals, out = [];
    out.push('<h2 class="sec"><span class="pill">01</span>Totals</h2>');
    out.push('<div class="kpis">' +
      kpi('Total AIU', num(t.aiu, 2), num(t.apps) + ' application(s) · ' + num(t.calls) + ' model calls', 'hero') +
      (t.costs.length ? kpi('Cost', t.costs.map((k) => esc(D.costsText([k])).replace(' / ', '<br><small>') + (k.cur !== 'USD' ? '</small>' : '')).join('<br>'), 'list price · the Copilot plan allowance may cover it' + (t.unpriced ? '<br>' + t.unpriced + ' application(s) without a pricing rate not included' : ''), t.unpriced ? 'warn' : '') : '') +
      (t.objects ? kpi('SAP objects', num(t.objects), 'created / changed') : '') +
      (t.aiuPerObject != null ? kpi('AIU per SAP object', num(t.aiuPerObject, 0), 'applications with an object count') : '') +
      (t.costs.some((k) => k.objects) ? kpi('Cost per SAP object', esc(D.perObject(t.costs)), 'priced applications') : '') +
      '</div>');
    out.push('<h2 class="sec"><span class="pill">02</span>Applications</h2>');
    if (P.apps.length > 1) out.push(card('AIU per application', bars(P.apps.slice().reverse().map((x) => ({ label: x.id, sub: x.date, title: x.id + ' ' + x.title, value: x.aiu })), 'AIU per application', 'AIU'), 'wide'));
    out.push(table(['Application', 'Date', 'Module', 'Agent', 'Model', 'Calls', 'AIU', 'Cost', 'SAP objects', 'AIU / object', 'ABAP Unit'],
      P.apps.map((x) => [(print ? '' : '<a href="#" data-case="' + esc(x.id) + '">') + '<b>' + esc(x.id) + '</b>' + (print ? '' : '</a>') + '<br><small>' + esc(x.title) + '</small>', esc(x.date), esc(x.module), esc(x.agent), esc(x.model), num(x.calls), num(x.aiu, 2), esc(D.appCost(x)), x.objects != null ? num(x.objects) : '–', x.aiuPerObject != null ? num(x.aiuPerObject, 0) : '–', esc(x.unit || '–')])
        .concat([['<b>Total</b>', '', '', '', '', '<b>' + num(t.calls) + '</b>', '<b>' + num(t.aiu, 2) + '</b>', '<b>' + esc(D.costsText(t.costs).replace(/ \/ USD [0-9.,]+/g, '')) + '</b>', '<b>' + num(t.objects) + '</b>', '', '']]),
      [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]));
    const grp = (pill, title, label, rows) => out.push('<h2 class="sec"><span class="pill">' + pill + '</span>' + title + '</h2>' + table([label, 'Applications', 'Calls', 'AIU', 'Cost', 'SAP objects'],
      rows.map((g) => ['<b>' + esc(g.key) + '</b>', num(g.apps), num(g.calls), num(g.aiu, 2), esc(D.costsText(g.costs)), num(g.objects)]), [0, 1, 1, 1, 1, 1]));
    grp('03', 'By month', 'Month', P.byMonth);
    grp('04', 'By agent', 'Agent', P.byAgent);
    out.push('<p class="note">Cost = AIU × the pricing rate of each dashboard (list price beyond the Copilot plan allowance). Applications without a rate count in AIU but not in cost. The agent comes from <code>report.json</code> (<code>agent</code>) or the first <code>dewa-…</code> chip.</p>');
    return out.join('');
  }

  function render() {
    const c = cur;
    $('#case-list').innerHTML = (PORTFOLIO ? '<button type="button" class="case port' + (PORTFOLIO === c ? ' on' : '') + '" data-case="' + PORT_ID + '"><span class="cid">Portfolio</span><span class="ctl">All applications – usage and cost</span><span class="cmeta">' + esc(portfolioLine()) + '</span></button>' : '') + CASES.map((x) => '<button type="button" class="case' + (x === c ? ' on' : '') + '" data-case="' + esc(x.id) + '"><span class="cid">' + esc(x.id) + '</span><span class="ctl">' + esc(x.meta.title) + '</span><span class="cmeta">' + esc([x.meta.date, x.meta.module, x.dashboard && x.dashboard.data && x.dashboard.data.totals ? num(x.dashboard.data.totals.aiu, 0) + ' AIU' : ''].filter(Boolean).join(' · ')) + '</span></button>').join('');
    if (!c) { $('#main').innerHTML = '<p class="empty">No build reports yet. Add a folder under <code>reports/</code> and run <code>npm run build:reports</code>.</p>'; return; }
    const m = c.meta, tabs = tabsOf(c);
    if (!tabs.some((x) => x[0] === tab)) tab = tabs[0][0];
    if (DEWA) {
      $('#dcover').innerHTML = coverDewa(c, 'Copilot Build Report');
      $('#dfoot-cls').textContent = (BRAND && BRAND.classification) || 'Internal Use Only';
    } else renderMoroCover(c, m);
    $('#tabs').innerHTML = tabs.map((x, k) => '<button type="button" role="tab" aria-selected="' + (x[0] === tab) + '" data-tab="' + x[0] + '"><span class="tn">' + String(k + 1).padStart(2, '0') + '</span>' + x[1] + '</button>').join('');
    $('#main').innerHTML = dlBar(c, tab) + '<div class="panel" role="tabpanel">' + (tab === 'portfolio' ? portfolioHtml() : tab === 'dashboard' ? dashboardHtml(c) : docHtml(c, tab)) + '</div>';
    document.title = c.id + ' · ' + TABS.find((x) => x[0] === tab)[1] + ' · Copilot Build Report' + (DEWA ? ' – DEWA' : '');
  }
  function renderMoroCover(c, m) {
    $('#cover-case').innerHTML = '<span class="cc-id">' + esc(c.id) + '</span> ' + esc(m.title);
    $('#cover-chips').innerHTML = (m.chips || []).map((x) => '<span class="chip">' + esc(x) + '</span>').join('') + (m.model ? '<span class="chip dark">' + esc(m.model) + '</span>' : '');
    $('#cover-panel').innerHTML = [['DEVELOPED BY', m.developer], ['SYSTEM · TRANSPORT', m.system], ['STATUS', m.status]].filter((x) => x[1]).map((x) => '<div><h5>' + x[0] + '</h5><p>' + inline(x[1]) + '</p></div>').join('');
  }
  function select(id) { cur = caseById(id) || CASES[0] || null; render(); }

  document.addEventListener('click', (e) => {
    const cb = e.target.closest('[data-case]'); if (cb) { e.preventDefault(); select(cb.dataset.case); window.scrollTo(0, 0); return; }
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; render(); $('#tabs').scrollIntoView({ block: 'start' }); return; }
    const dl = e.target.closest('[data-dl]'); if (dl && cur) { const v = dl.dataset.dl.split('|'); download(cur.id, v[0], v[1], dl); return; }
    if (e.target.closest('[data-action="print"]')) window.print();
  });
  window.CBR = { md: md, select: select, cases: CASES, printDoc: printDoc, fileName: fileName, wordFile: (id, doc) => wordFile(caseById(id), doc) };
  if (/[?&]print=/.test(location.search)) return; // the PDF build calls printDoc itself
  select((location.hash.match(/case=([^&]+)/) || [])[1] ? decodeURIComponent(location.hash.match(/case=([^&]+)/)[1]) : (CASES[0] && CASES[0].id));
})();
