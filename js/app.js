/* UI: 5-step wizard, per-object builders, live preview, drafts. Plain DOM; state lives in state.js.
   Two modes share this shell: Technical (development spec, below) and Functional (js/fs-app.js), chosen by state.kind. */
(function (APB) {
  'use strict';

  const S = APB.state, D = APB.defs, C = APB.completeness, M = APB.markdown, ST = APB.storage, X = APB.exporter, T = APB.templates, V = APB.validation;
  const FA = APB.fsApp, FC = APB.fsCompleteness, FM = APB.fsMarkdown;

  const H = APB.host;
  function isFs() { return S.isFs(); }
  /* Inside the VS Code panel the hand-off goes straight to Copilot Chat; files go through a save dialog. */
  const VS_LABEL = H.isVscode ? 'Open in Copilot Chat' : 'Open in VS Code';
  function savedMsg(name) { return H.isVscode ? 'Choose where to save ' + name : 'Downloaded ' + name; }
  function steps() { return isFs() ? APB.fs.steps : STEPS; }
  function buildMd(s) { return s.kind === 'fs' ? FM.build(s) : M.build(s); }
  function evaluate(s) { return s.kind === 'fs' ? FC.evaluate(s) : C.evaluate(s); }
  function mandatoryMissing(s) { return s.kind === 'fs' ? FC.checkMandatory(s) : V.checkMandatory(s); }

  const STEPS = [
    { n: 1, title: 'What are you building?', label: 'Build' },
    { n: 2, title: 'Business requirement details', label: 'Requirement' },
    { n: 3, title: 'Which SAP objects are involved?', label: 'Objects' },
    { n: 4, title: 'Technical design per object', label: 'Specify' },
    { n: 5, title: 'Review and generate', label: 'Review' }
  ];

  /* Line icons (24px grid) for the development types. */
  const ICONS = {
    REPORT: '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    CLASS: '<path d="M8 4c-2 0-3 1-3 3v2c0 1.5-1 2-2 3 1 1 2 1.5 2 3v2c0 2 1 3 3 3M16 4c2 0 3 1 3 3v2c0 1.5 1 2 2 3-1 1-2 1.5-2 3v2c0 2-1 3-3 3"/>',
    RFC: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    RAP: '<path d="M12 3 3 8l9 5 9-5-9-5z"/><path d="m3 13 9 5 9-5"/>',
    CDS: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    CAPM: '<path d="M7 18a4 4 0 0 1-.6-8A6 6 0 0 1 18 9a4.5 4.5 0 0 1-.5 9H7z"/>',
    DDIC: '<path d="M3 5h18v14H3zM3 10h18M9 10v9M15 10v9"/>',
    ENH: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
    ODATA: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
    FIORI: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    FORM: '<path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M7 14h10v7H7z"/>',
    // non-SAP (generic) platform
    G_WEB: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
    G_API: '<path d="M8 7 3 12l5 5M16 7l5 5-5 5M14 4l-4 16"/>',
    G_DATA: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    G_POWERAPP: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',
    G_FLOW: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="12" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8.5 6H12a3 3 0 0 1 3 3v.5M8.5 18H12a3 3 0 0 0 3-3v-.5"/>',
    G_INTEG: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
    G_JOB: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>'
  };
  function icon(k) { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[k] || ICONS.REPORT) + '</svg>'; }

  const ui = { step: 1, view: null, generated: false, raw: false, tab: 'edit', showErrors: false, open: {} };

  const $ = function (sel, root) { return (root || document).querySelector(sel); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function idOf(path) { return 'f-' + path.replace(/[^a-z0-9]+/gi, '-'); }

  /* ------------------------------------------------------------------ toast */
  let toastTimer;
  const resetHooks = []; // see onReset()
  /* action: optional { label, run } – a button in the toast (e.g. Undo). Browser dialogs (confirm/alert) are not
     used: VS Code webviews block them. */
  function toast(msg, ms, action) {
    const el = $('#toast');
    el.textContent = msg;
    if (action) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'toast-btn'; b.textContent = action.label;
      b.onclick = function () { el.classList.remove('show'); action.run(); };
      el.appendChild(b);
    }
    el.classList.toggle('has-action', !!action);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, ms || (action ? 8000 : 2800));
  }

  /* ------------------------------------------------------ focus-preserving render */
  function keepFocus(fn) {
    const a = document.activeElement;
    let key = null, sel = null;
    if (a && a.dataset && (a.dataset.bind || a.dataset.multi || a.dataset.check)) {
      key = { attr: a.dataset.bind ? 'data-bind' : a.dataset.multi ? 'data-multi' : 'data-check', val: a.dataset.bind || a.dataset.multi || a.dataset.check, value: (a.type === 'radio' || a.dataset.multi) ? a.value : null };
      try { sel = [a.selectionStart, a.selectionEnd]; } catch (e) { sel = null; }
    }
    fn();
    if (key) {
      let q = '[' + key.attr + '="' + key.val + '"]';
      if (key.value !== null) q += '[value="' + String(key.value).replace(/"/g, '\\"') + '"]';
      const el = $(q);
      if (el) {
        el.focus({ preventScroll: true });
        try { if (sel && el.setSelectionRange && sel[0] != null) el.setSelectionRange(sel[0], sel[1]); } catch (e) { /* not a text control */ }
      }
    }
  }

  /* Disclosure state survives re-renders (keyed by data-key). */
  function isOpen(key, dflt) { if (ui.open[key] === undefined) ui.open[key] = dflt; return ui.open[key]; }
  function detailsAttrs(key, dflt) { return ' data-key="' + esc(key) + '"' + (isOpen(key, dflt) ? ' open' : ''); }

  /* ----------------------------------------------------------- field renderers */
  function optionsHtml(options, v) {
    return options.map(function (o) { return '<option value="' + esc(o.value) + '"' + (v === o.value ? ' selected' : '') + '>' + esc(o.label) + '</option>'; }).join('');
  }

  function choiceHtml(type, path, field, value, rerender) {
    return '<div class="choices">' + field.options.map(function (o) {
      const checked = type === 'radio' ? value === o.value : Array.isArray(value) && value.indexOf(o.value) >= 0;
      const attrs = type === 'radio'
        ? 'type="radio" name="' + esc(path) + '" data-bind="' + esc(path) + '"' + rerender
        : 'type="checkbox" data-multi="' + esc(path) + '"' + rerender;
      return '<label class="choice"><input ' + attrs + ' value="' + esc(o.value) + '"' + (checked ? ' checked' : '') + '><span>' + esc(o.label) + '</span></label>';
    }).join('') + '</div>';
  }

  function gridHtml(field, rows, path) {
    rows = Array.isArray(rows) ? rows : [];
    const shown = rows.length ? rows : [{}];
    const max = field.max || 0;
    const head = '<thead><tr><th class="g-n" aria-label="Row">#</th>' + field.columns.map(function (c) {
      return '<th style="min-width:' + (c.w || 120) + 'px"' + (c.kind === 'check' ? ' class="g-chk"' : '') + '>' + esc(c.label) + '</th>';
    }).join('') + '<th class="g-act"><span class="sr-only">Row actions</span></th></tr></thead>';
    const body = shown.map(function (r, i) {
      r = r || {};
      return '<tr><td class="g-n">' + (i + 1) + '</td>' + field.columns.map(function (c) {
        const p = path + '.' + i + '.' + c.id;
        const aria = ' aria-label="' + esc(field.label + ' row ' + (i + 1) + ': ' + c.label) + '"';
        if (c.kind === 'check') return '<td class="g-chk"><input type="checkbox" data-check="' + esc(p) + '"' + (r[c.id] ? ' checked' : '') + aria + '></td>';
        if (c.kind === 'select') return '<td><select data-bind="' + esc(p) + '"' + aria + '>' + optionsHtml(c.options, r[c.id] || '') + '</select></td>';
        return '<td><input type="text" data-bind="' + esc(p) + '" value="' + esc(r[c.id] || '') + '"' + (c.placeholder && i === 0 ? ' placeholder="' + esc(c.placeholder) + '"' : '') + (c.list ? ' list="' + c.list + '"' : '') + ' spellcheck="false"' + aria + '></td>';
      }).join('') + '<td class="g-act">' +
        '<button type="button" class="g-btn" data-action="row-move" data-path="' + esc(path) + '" data-i="' + i + '" aria-label="Move row ' + (i + 1) + ' up"' + (i === 0 || !rows.length ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="g-btn" data-action="row-del" data-path="' + esc(path) + '" data-i="' + i + '" aria-label="Delete row ' + (i + 1) + '"' + (!rows.length ? ' disabled' : '') + '>✕</button></td></tr>';
    }).join('');
    const canAdd = !max || shown.length < max;
    const pasteId = idOf(path) + '-paste';
    const tools = '<div class="grid-tools">' +
      (canAdd ? '<button type="button" class="btn btn-ghost btn-sm" data-action="row-add" data-path="' + esc(path) + '">' + esc(field.addLabel || '+ Row') + '</button>' : '') +
      (field.paste ? '<details class="paste"' + detailsAttrs(pasteId, false) + '><summary>Paste from Excel</summary>' +
        '<label for="' + pasteId + '" class="small muted">Paste rows (tab-separated, as copied from Excel / SE11). Column order: ' + field.columns.map(function (c) { return esc(c.label); }).join(' · ') + '</label>' +
        '<textarea id="' + pasteId + '" rows="4" spellcheck="false"></textarea>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="paste-rows" data-path="' + esc(path) + '" data-src="' + pasteId + '">Add pasted rows</button></details>' : '') +
      '</div>';
    return '<div class="table-scroll"><table class="grid">' + head + '<tbody>' + body + '</tbody></table></div>' + tools;
  }

  function recordsHtml(field, recs, path) {
    recs = Array.isArray(recs) ? recs : [];
    const bulkId = idOf(path) + '-bulk';
    const cards = recs.map(function (r, i) {
      r = r || {};
      const rp = path + '.' + i;
      const titleId = idOf(rp) + '-title';
      return '<section class="rec" aria-labelledby="' + titleId + '"><div class="rec-head"><h5 id="' + titleId + '"><span class="rec-kind">' + esc(field.labelFor ? field.labelFor(recs, i) : field.itemLabel + ' ' + (i + 1)) + '</span> <span data-title-of="' + esc(rp + '.' + field.titleField) + '">' + esc(r[field.titleField] || '') + '</span></h5>' +
        '<div class="row-actions"><button type="button" class="g-btn" data-action="rec-dup" data-path="' + esc(path) + '" data-i="' + i + '" aria-label="Duplicate ' + esc(field.itemLabel) + ' ' + (i + 1) + '" title="Duplicate">⧉</button>' +
        '<button type="button" class="g-btn" data-action="rec-del" data-path="' + esc(path) + '" data-i="' + i + '" aria-label="Delete ' + esc(field.itemLabel) + ' ' + (i + 1) + '" title="Delete">✕</button></div></div>' +
        fieldsBlock(field.fields, r, rp) + '</section>';
    }).join('');
    return '<div class="records">' + (cards || '<p class="empty small">No ' + esc(field.itemLabel.toLowerCase()) + 's yet.</p>') +
      '<div class="grid-tools"><button type="button" class="btn btn-ghost btn-sm" data-action="rec-add" data-path="' + esc(path) + '">+ ' + esc(field.itemLabel) + '</button>' +
      (field.bulk ? '<span class="bulk"><label for="' + bulkId + '" class="small">How many ' + esc(field.label.toLowerCase()) + '?</label><input id="' + bulkId + '" type="number" min="1" max="30" value="3">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="rec-bulk" data-path="' + esc(path) + '" data-src="' + bulkId + '">Add</button></span>' : '') +
      '</div></div>';
  }

  /* group = sibling fields (to know which ones drive conditional fields). */
  function fieldHtml(field, values, basePath, group) {
    if (!D.isVisible(field, values)) return '';
    const path = basePath + '.' + field.id;
    const id = idOf(path);
    const v = values[field.id];
    const rerender = group.some(function (f) { return f.showIf && f.showIf.field === field.id; }) ? ' data-rerender' : '';
    const ph = field.placeholder ? ' placeholder="' + esc(field.placeholder) + '"' : '';
    const hint = field.hint ? '<p class="field-hint">' + esc(field.hint) + '</p>' : '';
    const wide = ['grid', 'records', 'textarea', 'lines', 'radio', 'multicheck', 'check'].indexOf(field.kind) >= 0 ? ' wide' : '';
    switch (field.kind) {
      case 'grid':
        return '<div class="field wide"><div class="label">' + esc(field.label) + '</div>' + hint + gridHtml(field, v, path) + '</div>';
      case 'records':
        return '<div class="field wide"><div class="label">' + esc(field.label) + (Array.isArray(v) && v.length ? ' <span class="count">' + v.length + '</span>' : '') + '</div>' + hint + recordsHtml(field, v, path) + '</div>';
      case 'radio':
      case 'multicheck':
        return '<fieldset class="field' + wide + '"><legend>' + esc(field.label) + '</legend>' + choiceHtml(field.kind === 'radio' ? 'radio' : 'check', path, field, v, rerender) + hint + '</fieldset>';
      case 'check':
        return '<div class="field' + wide + '"><label class="check"><input type="checkbox" data-check="' + esc(path) + '"' + (v ? ' checked' : '') + rerender + '> ' + esc(field.label) + '</label>' + hint + '</div>';
      case 'select':
        return '<div class="field"><label for="' + id + '">' + esc(field.label) + '</label><select id="' + id + '" data-bind="' + esc(path) + '"' + rerender + '>' + optionsHtml(field.options, v || '') + '</select>' + hint + '</div>';
      case 'textarea':
      case 'lines': {
        const rows = Math.min(10, Math.max(3, String(v || field.placeholder || '').split('\n').length));
        return '<div class="field wide"><label for="' + id + '">' + esc(field.label) + (field.kind === 'lines' ? ' <span class="hint">one per line</span>' : '') + '</label>' +
          '<textarea id="' + id + '" rows="' + rows + '" data-bind="' + esc(path) + '"' + ph + ' spellcheck="false">' + esc(v || '') + '</textarea>' + hint + '</div>';
      }
      default:
        return '<div class="field"><label for="' + id + '">' + esc(field.label) + '</label><input id="' + id + '" type="text" data-bind="' + esc(path) + '" value="' + esc(v || '') + '"' + ph + (field.list ? ' list="' + field.list + '"' : '') + ' spellcheck="false"' +
          (field.id === 'name' ? ' data-title-src' : '') + '>' + hint + '</div>';
    }
  }

  /* Essential fields in a responsive form grid; advanced ones behind a disclosure. */
  function fieldsBlock(fields, values, basePath, opts) {
    values = values || {};
    const ess = fields.filter(function (f) { return !f.advanced; });
    const adv = fields.filter(function (f) { return f.advanced; });
    let html = '<div class="form-grid">' + ess.map(function (f) { return fieldHtml(f, values, basePath, fields); }).join('') + '</div>';
    if (adv.length && !(opts && opts.noAdvanced)) {
      html += '<details class="more"' + detailsAttrs(basePath + '#adv', false) + '><summary>Advanced details</summary><div class="form-grid">' +
        adv.map(function (f) { return fieldHtml(f, values, basePath, fields); }).join('') + '</div></details>';
    }
    return html;
  }

  /* ------------------------------------------------------------ step renderers */
  function rowRemove(action, i, what) {
    return '<button type="button" class="icon-btn icon-btn-light" data-action="' + action + '" data-i="' + i + '" aria-label="Remove ' + esc(what) + '">✕</button>';
  }

  function nav(back, nextLabel) {
    return '<div class="nav-row">' + (back ? '<button type="button" class="btn btn-ghost" data-action="back">Back</button>' : '') + '<span class="spacer"></span>' +
      '<button type="button" class="btn btn-primary" data-action="next">' + nextLabel + ' <span aria-hidden="true">→</span></button></div>';
  }

  /* SAP (default) or a non-SAP platform: decides the development objects, designers and the Copilot hand-off */
  function platformHtml(s) {
    const gen = D.isGeneric(s);
    return '<div class="ts-platform"><span class="small"><strong>Platform</strong></span> <span class="seg" role="group" aria-label="Platform">' +
      '<button type="button" aria-pressed="' + !gen + '" data-action="ts-platform" data-platform="sap">SAP</button>' +
      '<button type="button" aria-pressed="' + gen + '" data-action="ts-platform" data-platform="generic">Other platform</button></span>' +
      (gen ? ' <label class="small" for="ts-stack"><strong>Tech stack</strong></label> <select id="ts-stack" data-bind="stack">' +
        ['<option value="">— select —</option>'].concat(D.stacks.map(function (x) { return '<option' + (s.stack === x ? ' selected' : '') + '>' + esc(x) + '</option>'; })).join('') + '</select>' : '') + '</div>';
  }

  function step1(s) {
    const missing = ui.showErrors ? V.checkMandatory(s).map(function (r) { return r.id; }) : [];
    const cards = D.typeKeys(s).map(function (k) {
      const on = s.types.indexOf(k) >= 0;
      return '<button type="button" class="type-card" data-action="toggle-type" data-type="' + k + '" aria-pressed="' + on + '">' +
        '<span class="type-ico">' + icon(k) + '</span><span class="type-name">' + esc(D.types[k].label) + '</span><span class="type-hint">' + esc(D.types[k].hint) + '</span></button>';
    }).join('');
    const tpls = T.list().map(function (t) {
      return '<button type="button" class="chip" data-action="template" data-id="' + t.id + '" title="' + esc(t.description) + '">' + esc(t.label) + '</button>';
    }).join('');
    return '<h2 class="step-title">' + STEPS[0].title + '</h2>' +
      '<p class="muted">Pick one or more. The main object is added for you; everything after this adapts to your choice.</p>' +
      platformHtml(s) +
      '<div class="type-grid" role="group" aria-label="Development object">' + cards + '</div>' +
      (missing.indexOf('developmentObject') >= 0 ? '<p class="field-error" role="alert">Pick at least one development object.</p>' : '') +
      '<div class="field"><label for="req">Business requirement <span class="req">required</span></label>' +
      '<textarea id="req" class="tall" rows="7" data-bind="requirement.text" placeholder="Paste the functional requirement, e.g.\nCreate an FI-AP report that lists open vendor items for a company code and key date, grouped into ageing buckets 0-30 / 31-60 / 61-90 / >90 days."' + (missing.indexOf('businessRequirement') >= 0 ? ' aria-invalid="true" aria-describedby="req-err"' : '') + '>' + esc(s.requirement.text) + '</textarea>' +
      (missing.indexOf('businessRequirement') >= 0 ? '<p id="req-err" class="field-error" role="alert">Describe what needs to be built (a sentence or two is enough).</p>' : '') + '</div>' +
      '<div class="field narrow"><label for="proj">Project / requirement name <span class="hint">optional · used for the file name</span></label>' +
      '<input id="proj" type="text" data-bind="project.name" value="' + esc(s.project.name) + '" placeholder="e.g. FI AP Vendor Ageing / SD Billing Block Rules"></div>' +
      (D.isGeneric(s) ? '' : '<details class="more"' + detailsAttrs('templates', false) + '><summary>Start from a template</summary><p class="muted small">Templates add object structure only — no made-up business details. Not sure? Use <button type="button" class="link" data-action="examples">Try Example</button>.</p><div class="chips">' + tpls + '</div></details>') +
      nav(false, 'Continue');
  }

  function step2(s) {
    const rules = s.rules.map(function (r, i) {
      return '<div class="row card-row"><div class="field"><label for="rc' + i + '">Condition</label><input id="rc' + i + '" type="text" data-bind="rules.' + i + '.condition" value="' + esc(r.condition) + '" placeholder="e.g. Sales order has a billing block"></div>' +
        '<div class="field"><label for="rb' + i + '">Expected behavior</label><input id="rb' + i + '" type="text" data-bind="rules.' + i + '.behavior" value="' + esc(r.behavior) + '" placeholder="e.g. Exclude it from the billing due list and log a message"></div>' +
        rowRemove('remove-rule', i, 'rule ' + (i + 1)) + '</div>';
    }).join('');
    const acc = s.acceptance.map(function (a, i) {
      return '<div class="row card-row"><div class="field"><label for="ac' + i + '">Criterion ' + (i + 1) + '</label><textarea id="ac' + i + '" rows="2" data-bind="acceptance.' + i + '.text" placeholder="e.g. When the user enters company code 1000 and a key date, the report lists open vendor items per ageing bucket.">' + esc(a.text) + '</textarea></div>' +
        rowRemove('remove-ac', i, 'criterion ' + (i + 1)) + '</div>';
    }).join('');
    return '<h2 class="step-title">' + STEPS[1].title + '</h2>' +
      '<p class="muted">All optional — but business rules and acceptance criteria are what keep Copilot from guessing.</p>' +
      '<div class="field"><label for="obj">Business objective</label><textarea id="obj" rows="2" data-bind="requirement.objective" placeholder="e.g. Month-end review of overdue payables / remove manual MIGO postings">' + esc(s.requirement.objective) + '</textarea></div>' +
      '<div class="grid-2"><div class="field"><label for="usr">Users / role</label><input id="usr" type="text" data-bind="requirement.users" value="' + esc(s.requirement.users) + '" placeholder="e.g. AP accountants, MM buyers, SD billing, IS-U billing"></div>' +
      '<div class="field"><label for="eo">Expected output</label><input id="eo" type="text" data-bind="requirement.expectedOutput" value="' + esc(s.requirement.expectedOutput) + '" placeholder="e.g. ALV per vendor with ageing buckets / material document number"></div></div>' +
      '<h3>Business rules</h3>' + rules +
      '<button type="button" class="btn btn-ghost" data-action="add-rule">+ Add Business Rule</button>' +
      '<details class="more"' + detailsAttrs('acc', !!(s.acceptance.length || s.assumptions)) + '><summary>Acceptance criteria &amp; assumptions</summary>' +
      '<h3>Acceptance criteria</h3><p class="muted small">Write them naturally. “When …, …” becomes Given / When / Then in the Markdown.</p>' + acc +
      '<button type="button" class="btn btn-ghost" data-action="add-ac">+ Add Acceptance Criterion</button>' +
      '<div class="field"><label for="asm">Assumptions <span class="hint">one per line · only what you state is included</span></label><textarea id="asm" rows="3" data-bind="assumptions" placeholder="e.g. Standard BAPI_ACC_DOCUMENT_POST is reused\nRuns on S/4HANA 2023 (ABAP Cloud not required)">' + esc(s.assumptions) + '</textarea></div></details>' +
      nav(true, 'Continue');
  }

  function typeOptions(selected) {
    const s = S.get();
    return D.objectGroupsFor(s).map(function (g) {
      const items = D.objectTypesFor(s).filter(function (t) { return D.objectDef(t).group === g; });
      return '<optgroup label="' + esc(g) + '">' + items.map(function (t) { return '<option' + (t === selected ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }

  function namingWarning(o) {
    const n = (o.name || '').trim();
    return !!(n && (o.status === 'new') && D.objectDef(o.type).abapNaming && !/^(Z|Y|\/\w+\/)/i.test(n));
  }

  function objectRow(o, i, n) {
    return '<div class="obj-row" role="group" aria-label="Object ' + (i + 1) + '">' +
      '<div class="field"><label for="ot' + i + '">Type</label><select id="ot' + i + '" data-bind="objects.' + i + '.type" data-rerender>' + typeOptions(o.type) + '</select></div>' +
      '<div class="field"><label for="on' + i + '">Name</label><input id="on' + i + '" type="text" data-bind="objects.' + i + '.name" data-name-check="' + i + '" value="' + esc(o.name) + '" placeholder="' + (D.isGeneric(S.get()) ? 'e.g. OpenOrdersApi' : 'e.g. ZSD_BILL_BLOCK') + '" spellcheck="false">' +
      '<span class="name-warn" id="nw' + i + '"' + (namingWarning(o) ? '' : ' hidden') + '>Customer objects normally start with Z, Y or /NAMESPACE/.</span>' + sapBadgeHtml(o) + '</div>' +
      '<div class="field"><label for="os' + i + '">Status</label><select id="os' + i + '" class="status-select" data-status="' + o.status + '" data-status-sel data-bind="objects.' + i + '.status">' + optionsHtml(D.statuses, o.status) + '</select></div>' +
      '<div class="field"><label for="op' + i + '">Purpose</label><input id="op' + i + '" type="text" data-bind="objects.' + i + '.purpose" value="' + esc(o.purpose) + '" placeholder="Short purpose"></div>' +
      '<div class="row-actions">' +
      '<button type="button" class="icon-btn icon-btn-light" data-action="move-object" data-i="' + i + '" data-dir="-1" aria-label="Move object ' + (i + 1) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
      '<button type="button" class="icon-btn icon-btn-light" data-action="move-object" data-i="' + i + '" data-dir="1" aria-label="Move object ' + (i + 1) + ' down"' + (i === n - 1 ? ' disabled' : '') + '>↓</button>' +
      rowRemove('remove-object', i, 'object ' + (i + 1)) + '</div></div>';
  }

  function suggestionsHtml(s) {
    const chips = C.mainObjectChips(s).concat(C.suggest(s));
    if (!chips.length) return '';
    return '<div class="suggest"><p class="muted small" id="sug-h">Possible related objects — suggestions only, you decide:</p><div class="chips" aria-labelledby="sug-h">' +
      chips.map(function (c) { return '<button type="button" class="chip" data-action="add-chip" data-type="' + esc(c.type) + '" data-status="' + c.status + '">+ ' + esc(c.label) + '</button>'; }).join('') + '</div></div>';
  }

  /* ---------------- Check & read in SAP (js/dev-sap.js): read-only, through Copilot and the SAP MCP servers */
  const sap = { running: false, mode: '', status: '', error: '', log: [], pending: null };

  function sapBadgeHtml(o) {
    const b = APB.devSap.badge(S.get(), o);
    return b ? '<span class="sap-badge ' + b.cls + '" title="' + esc(b.title) + '">' + esc(b.text) + '</span>' : '';
  }

  function sapLogHtml() {
    if (!sap.log.length) return '';
    const icon = { running: '…', done: '✓', blocked: '⛔', error: '✗', info: '›' };
    return '<ol class="fs-log" aria-live="polite">' + sap.log.map(function (l) { return '<li class="' + esc(l.status || 'info') + '"><span aria-hidden="true">' + (icon[l.status] || '›') + '</span> ' + esc(l.text) + '</li>'; }).join('') + '</ol>';
  }

  function sapCardHtml(s) {
    const n = APB.devSap.checkTargets(s).length;
    const reads = APB.devSap.readTargets(s).length;
    const can = n > 0 && !sap.running && (!H.isVscode || FA.copilotReady());
    const run = H.isVscode
      ? (sap.running
        ? '<button type="button" class="btn btn-ghost" data-action="devctx-stop">' + (sap.mode === 'chat' ? 'Stop waiting' : 'Stop') + '</button><span class="muted small sap-status">' + esc(sap.status || 'Reading SAP…') + '</span>'
        : '<button type="button" class="btn btn-primary" data-action="devctx-auto"' + (can ? '' : ' disabled') + '>Check &amp; read automatically</button>' +
          '<button type="button" class="btn btn-ghost" data-action="devctx-chat"' + (can ? '' : ' disabled') + '>In Copilot Chat</button>')
      : '<button type="button" class="btn btn-primary" data-action="devctx-copy"' + (n ? '' : ' disabled') + '>Copy prompt</button>';
    const chk = s.sapCheck;
    const last = chk ? (function () {
      const c = { verified: 0, missing: 0, clash: 0 };
      chk.results.forEach(function (r) { c[r.result]++; });
      return '<p class="small sap-last">Last check' + (chk.at ? ' ' + esc(new Date(chk.at).toLocaleString()) : '') + (chk.system ? ' · system ' + esc(chk.system) : '') + ': ' + c.verified + ' in system · ' + c.missing + ' not found' + (c.clash ? ' · ' + c.clash + ' already exist' : '') + '</p>';
    })() : '';
    const paste = '<details class="paste"' + detailsAttrs('devctx-paste', false) + '><summary>' + (H.isVscode ? 'Paste an answer instead' : 'Paste the answer') + '</summary>' +
      (H.isVscode ? '' : '<p class="small muted">Paste the prompt into Copilot Chat in VS Code with the <code class="agent-name">dewa-fs-discovery</code> agent, then paste the whole answer here.</p>') +
      '<textarea id="devctx-answer" rows="4" spellcheck="false" aria-label="Answer with the SAP check"></textarea>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="devctx-review">Review the answer</button></details>';
    return '<section class="card sap-card" id="sap-card" aria-labelledby="h-sap"><h3 id="h-sap">Check &amp; read in SAP <span class="hint">read-only</span></h3>' +
      '<p class="muted small">Copilot checks every name in the SAP system and reads the existing objects – fields and keys, CDS elements, method and parameter signatures, current logic, where-used – <strong>read-only</strong> through the SAP MCP servers. ' +
      'Unconfirmed objects become Existing or New; the current state is shown next to your design in step 4 and goes into the specification for dewa-abap. You review it first.</p>' +
      (H.isVscode ? '<div class="chips fs-copilot">' + FA.copilotStatus() + '</div>' : '') +
      '<div class="gen-actions">' + run + (n ? '<span class="muted small">' + n + ' name' + (n > 1 ? 's' : '') + ' to check' + (reads ? ' · ' + reads + ' existing to read' : '') + '</span>' : '<span class="muted small">Name the objects first.</span>') + '</div>' +
      sapLogHtml() + (sap.error ? '<p class="field-error" role="alert">' + esc(sap.error) + '</p>' : '') + last + paste + '</section>';
  }

  function rerenderSap() {
    const el = document.getElementById('sap-card');
    if (el) el.outerHTML = sapCardHtml(S.get());
  }

  function sapStart(mode) {
    const s = S.get();
    if (!APB.devSap.checkTargets(s).length) { toast('Name the objects first'); return; }
    sap.running = true; sap.mode = mode; sap.error = ''; sap.log = [];
    APB.busy.start('devctx', mode, function () { actions['devctx-stop'](); });
    sap.status = mode === 'chat' ? 'Opening Copilot Chat…' : 'Checking ' + APB.devSap.checkTargets(s).length + ' names in SAP (read-only)…';
    H.post({ type: 'read-dev', mode: mode, prompt: APB.devSap.prompt(s) });
    rerenderSap();
  }

  function sapReview(text) {
    text = APB.guard.unmask(text);
    const r = APB.devSap.parse(text);
    if (!r.ctx) { sap.error = r.error; rerenderSap(); toast(r.error, 6000); return false; }
    sap.error = '';
    sap.pending = r.ctx;
    const parts = APB.devSap.preview(S.get(), r.ctx);
    $('#devctx-list').innerHTML = parts.map(function (p) {
      const more = p.items.length > 6 ? '<li class="muted">… and ' + (p.items.length - 6) + ' more</li>' : '';
      const box = p.info ? '<strong>' + esc(p.label) + '</strong>' : '<label class="check"><input type="checkbox" name="devctx-part" value="' + esc(p.id) + '"' + (p.checked ? ' checked' : '') + '> <strong>' + esc(p.label) + '</strong> <span class="count">' + p.items.length + '</span></label>';
      return '<li>' + box + '<ul class="small">' + p.items.slice(0, 6).map(function (i) { return '<li>' + esc(String(i).slice(0, 180)) + '</li>'; }).join('') + more + '</ul></li>';
    }).join('');
    const dlg = $('#devctx-dialog');
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    return true;
  }

  /* Key designer fields per object type that dewa-abap needs; empty or [TO BE CONFIRMED] → named in a hint */
  const KEY_FIELDS = { Report: ['selection', 'columns', 'logic'], RFC: ['importing', 'exporting', 'logic'], 'Function Module': ['importing', 'exporting', 'logic'],
    CDS: ['source', 'elements'], 'Fiori/UI5': ['appType', 'service'], Class: ['methods'], Table: ['fields'], 'BAdI / Enhancement': ['spot', 'logic'], RAP: ['implementation', 'entities'],
    // non-SAP components
    'API Endpoint': ['method', 'path', 'response'], 'Web Screen': ['fields'], 'Data Entity': ['columns'], 'Integration Flow': ['source', 'target', 'mapping'],
    'Power Automate Flow': ['trigger', 'steps'], 'Power App': ['screens'], 'Scheduled Job': ['schedule', 'logic'], 'Dataverse Table': ['columns'] };
  function readinessGaps(s) {
    const out = [];
    s.objects.filter(function (o) { return (o.status === 'new' || o.status === 'change') && KEY_FIELDS[o.type]; }).forEach(function (o) {
      const d = o.detail || {};
      KEY_FIELDS[o.type].forEach(function (k) {
        const f = (D.objectDef(o.type).fields || []).filter(function (x) { return x.id === k; })[0];
        const v = d[k];
        if (o.status === 'change' && !V.isFilled(v)) return; // a change describes only what changes
        if (!V.isFilled(v)) out.push((o.name || o.type) + ': ' + (f ? f.label : k));
        else if (JSON.stringify(v).indexOf('[TO BE CONFIRMED]') >= 0) out.push((o.name || o.type) + ': ' + (f ? f.label : k) + ' (to be confirmed)');
      });
    });
    return out;
  }

  /* ------------------------------------------- Complete the TS with Copilot (ts-draft.js) */
  const tsd = { running: false, mode: '', status: '', error: '', pending: null, t0: 0 };
  function tsdTargets(s) { return s.objects.filter(function (o) { return (o.status === 'new' || o.status === 'change') && D.hasBuilder(o); }); }
  function tsdCardHtml(s) {
    const n = tsdTargets(s).length;
    const can = n > 0 && !tsd.running && (!H.isVscode || FA.copilotReady());
    const run = H.isVscode
      ? (tsd.running
        ? '<button type="button" class="btn btn-ghost" data-action="tsd-stop">' + (tsd.mode === 'chat' ? 'Stop waiting' : 'Stop') + '</button><span class="muted small tsd-status">' + esc(tsd.status || 'Copilot is completing the TS…') + '</span>'
        : '<button type="button" class="btn btn-primary" data-action="tsd-auto"' + (can ? '' : ' disabled') + '>✦ Complete the TS with Copilot</button>' +
          '<button type="button" class="btn btn-ghost" data-action="tsd-chat"' + (can ? '' : ' disabled') + '>In Copilot Chat</button>')
      : '<button type="button" class="btn btn-primary" data-action="tsd-copy"' + (n ? '' : ' disabled') + '>✦ Copy prompt</button>';
    const src = s.origin && s.origin.fsText ? 'the functional spec it was made from, ' : '';
    if (D.isGeneric(s)) {
      return '<section class="card tsd-card" id="tsd-card" aria-labelledby="h-tsd"><h3 id="h-tsd">Complete the TS with Copilot <span class="hint">empty fields only</span></h3>' +
        '<p class="muted small">Copilot fills the <strong>empty</strong> designer fields of the new and changed components – logic, request / response, columns, screen fields, mapping, error handling, tests – from ' + src + 'the requirement. It never changes what is filled or the authorization, and table, column and endpoint names it cannot find there are marked <mark>[TO BE CONFIRMED]</mark>. You review it first.</p>' +
        '<div class="gen-actions">' + run + (n ? '' : '<span class="muted small">No new or changed component with a designer.</span>') + '</div>' +
        (tsd.error ? '<p class="field-error" role="alert">' + esc(tsd.error) + '</p>' : '') +
        '<details class="paste"' + detailsAttrs('tsd-paste', false) + '><summary>' + (H.isVscode ? 'Paste an answer instead' : 'Paste the answer') + '</summary>' +
        '<textarea id="tsd-answer" rows="4" spellcheck="false" aria-label="Answer with the TS completion"></textarea>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="tsd-review">Review the answer</button></details></section>';
    }
    return '<section class="card tsd-card" id="tsd-card" aria-labelledby="h-tsd"><h3 id="h-tsd">Complete the TS with Copilot <span class="hint">empty fields only</span></h3>' +
      '<p class="muted small">Copilot fills the <strong>empty</strong> designer fields of the new and changed objects – processing logic, output, selection screen, parameters, error handling, tests – from ' + src + 'the requirement and what was read in SAP. It never changes what is filled, never changes the authorization, and SAP names it cannot find in those sources are marked <mark>[TO BE CONFIRMED]</mark>. You review it first.</p>' +
      '<div class="gen-actions">' + run + (n ? '' : '<span class="muted small">No new or changed object with a designer.</span>') + '</div>' +
      (tsd.error ? '<p class="field-error" role="alert">' + esc(tsd.error) + '</p>' : '') +
      '<details class="paste"' + detailsAttrs('tsd-paste', false) + '><summary>' + (H.isVscode ? 'Paste an answer instead' : 'Paste the answer') + '</summary>' +
      (H.isVscode ? '' : '<p class="small muted">Paste the prompt into Copilot Chat in VS Code, then paste the whole answer here.</p>') +
      '<textarea id="tsd-answer" rows="4" spellcheck="false" aria-label="Answer with the TS completion"></textarea>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="tsd-review">Review the answer</button></details></section>';
  }
  function rerenderTsd() { const el = document.getElementById('tsd-card'); if (el) el.outerHTML = tsdCardHtml(S.get()); }
  function tsdStart(mode) {
    const s = S.get();
    if (!tsdTargets(s).length) { toast('No new or changed object to complete'); return; }
    if (tsd.running || sap.running) return;
    const prompt = APB.tsDraft.prompt(s);
    tsd.running = true; tsd.mode = mode; tsd.error = ''; tsd.t0 = Date.now();
    tsd.status = mode === 'chat' ? 'Opening Copilot Chat…' : 'Copilot is completing the TS from ' + (s.origin && s.origin.fsText ? 'the FS, ' : '') + (D.isGeneric(s) ? 'and the requirement…' : 'the requirement and the SAP facts…');
    APB.busy.start('tsdraft', mode, function () { actions['tsd-stop'](); });
    auditAdd('ai-input', { job: 'tsdraft', objects: tsdTargets(s).map(function (o) { return o.name || o.type; }).join(', '), fsExtract: s.origin && s.origin.fsText ? s.origin.fsText.length + ' chars' : 'none', promptChars: prompt.length });
    H.post({ type: 'ts-draft', mode: mode, prompt: prompt });
    rerenderTsd();
  }
  function tsdReview(text) {
    const r = APB.tsDraft.parse(APB.guard.unmask(String(text || '')), S.get());
    if (!r.draft) { tsd.error = r.error; rerenderTsd(); toast(r.error, 6000); return false; }
    tsd.error = '';
    tsd.pending = r.draft;
    const parts = APB.tsDraft.preview(S.get(), r.draft);
    if (!parts.filter(function (p) { return !p.info; }).length) { tsd.pending = null; toast('Copilot found nothing to add – every field it could fill is already filled', 7000); return true; }
    $('#tsd-list').innerHTML = parts.map(function (p) {
      const box = p.info ? '<strong>' + esc(p.label) + '</strong>' : '<label class="check"><input type="checkbox" name="tsd-part" value="' + esc(p.id) + '"' + (p.checked ? ' checked' : '') + '> <strong>' + esc(p.label) + '</strong> <span class="hint">' + esc(p.source || '') + '</span></label>';
      return '<li' + (p.info ? ' class="info"' : '') + '>' + box + '<ul class="small">' + p.items.slice(0, 6).map(function (i) { return '<li>' + esc(String(i).slice(0, 220)) + '</li>'; }).join('') + '</ul></li>';
    }).join('');
    const dlg = $('#tsd-dialog');
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    return true;
  }
  /* hand-off from the FS: complete the TS once the SAP check is done (or right away when there is none) */
  // the SAP check review closed (taken over or dismissed) → go on with the completion
  (function () { const d = document.getElementById('devctx-dialog'); if (d) d.addEventListener('close', function () { tsdAfterSap(); }); })();
  function tsdAfterSap() {
    if (!ui.autoComplete) return;
    ui.autoComplete = false;
    if (H.isVscode && FA.copilotReady() && !isFs()) setTimeout(function () { tsdStart('auto'); }, 50);
  }

  /* Step 4: what the object looks like today, read-only, next to the developer's design. */
  function sapCurrentHtml(o) {
    if (!o.sap) return '';
    const when = o.sap.at ? new Date(o.sap.at).toLocaleDateString() : '';
    return '<details class="sap-current"' + detailsAttrs('sapcur:' + o.id, o.status !== 'new') + '><summary>Current state in SAP <span class="hint">read-only' + (when ? ' · ' + esc(when) : '') + (o.sap.system ? ' · ' + esc(o.sap.system) : '') + '</span></summary>' +
      '<div class="sap-current-body">' + M.toHtml(M.sapObjectMd(o, false)) + '</div></details>';
  }

  onReset(FA.reset);
  onReset(function () { APB.busy.done('reset'); if (sap.running && sap.mode !== 'chat') H.post({ type: 'stop' }); sap.running = false; sap.mode = ''; sap.status = ''; sap.error = ''; sap.log = []; sap.pending = null; });

  if (H.isVscode) {
    H.on('auth', function () {
      if (!isFs() && ui.step === 3 && !ui.generated) rerenderSap();
      if ($('.gov-card')) renderMain(); // approvers / account changed
    });
    H.on('devctx-progress', function (m) {
      const text = String(m.text || '').slice(0, 300);
      APB.busy.progress(text, m.status);
      if (m.key) {
        const last = sap.log.filter(function (l) { return l.key === m.key; })[0];
        if (last) { last.text = text; last.status = m.status; } else sap.log.push({ key: m.key, text: text, status: m.status });
        if (sap.log.length > 80) sap.log.shift();
      } else sap.status = text;
      rerenderSap();
    });
    H.on('devctx-result', function (m) {
      APB.busy.done('result', APB.guard.usageAudit(m.evidence));
      sap.running = false; sap.status = ''; sap.mode = '';
      sap.log.push({ text: 'Result received', status: 'done' });
      const answer = String(m.text || '');
      APB.guard.evidenceAudit('devctx', m.evidence);
      if (APB.guard.blockedText(m.evidence)) { sap.log.push({ text: APB.guard.blockedText(m.evidence), status: 'blocked' }); toast(APB.guard.blockedText(m.evidence), 15000); }
      rerenderSap();
      if (!sapReview(answer)) {
        ui.open['devctx-paste'] = true; rerenderSap();
        const ta = $('#devctx-answer');
        if (ta) ta.value = answer;
        tsdAfterSap();
      }
    });
    H.on('devctx-error', function (m) { APB.busy.done('error'); sap.running = false; sap.status = ''; sap.error = String(m.message || 'The SAP check failed').slice(0, 400); rerenderSap(); tsdAfterSap(); });
    H.on('tsdraft-progress', function (m) { const text = String(m.text || '').slice(0, 300); APB.busy.progress(text, m.status); if (!m.key) { tsd.status = text; const el = document.querySelector('.tsd-status'); if (el) el.textContent = text; } });
    H.on('tsdraft-result', function (m) {
      APB.busy.done('result', APB.guard.usageAudit(m.evidence));
      tsd.running = false; tsd.status = ''; tsd.mode = '';
      APB.guard.evidenceAudit('tsdraft', m.evidence);
      rerenderTsd();
      const answer = String(m.text || '');
      if (!tsdReview(answer)) { ui.open['tsd-paste'] = true; rerenderTsd(); const ta = $('#tsd-answer'); if (ta) ta.value = answer; }
      else toast('TS completion ready to review · ' + Math.max(1, Math.round((Date.now() - tsd.t0) / 1000)) + ' s', 5000);
    });
    H.on('tsdraft-error', function (m) { APB.busy.done('error'); tsd.running = false; tsd.status = ''; tsd.error = String(m.message || 'Completing the TS failed').slice(0, 400); rerenderTsd(); });
  }

  function step3(s) {
    return '<h2 class="step-title">' + STEPS[2].title + '</h2>' +
      '<p class="muted">List what you reuse, what you change and what is new. You specify each object in the next step: fields for tables, parameters for function modules, methods for classes…</p>' +
      (s.objects.length ? '<div class="obj-head" aria-hidden="true"><span>Type</span><span>Name</span><span>Status</span><span>Purpose</span><span></span></div>' : '') +
      '<div id="obj-rows">' + s.objects.map(function (o, i) { return objectRow(o, i, s.objects.length); }).join('') + '</div>' +
      (s.objects.length ? '' : '<p class="empty">No objects yet. Add the tables, CDS views, classes, function modules… Copilot should reuse or create.</p>') +
      '<button type="button" class="btn btn-ghost" data-action="add-object">+ Add Object</button>' +
      (D.isGeneric(s) ? '' : sapCardHtml(s)) +
      '<div id="suggest">' + suggestionsHtml(s) + '</div>' +
      '<h3>Dependency map</h3><p class="muted small">Built from the objects above. Use “used by” to nest an object under the one that uses it.</p>' +
      '<div id="depmap" class="depmap"></div>' +
      nav(true, 'Continue');
  }

  /* RAP readiness: what would break activation, with one-click fixes (js/rap-blueprint.js). */
  const RAP_FIX = { 'admin-fields': '+ Add RAP admin fields to table & CDS', 'draft-table': '+ Add draft table' };
  function rapFindings(s, i) {
    const list = APB.rap.checks(s).filter(function (c) { return c.i === i; });
    if (!list.length) return '<p class="rap-ok">✓ RAP readiness: no findings. The specification includes the full RAP blueprint (artifacts, activation groups, behavior definition and behavior pool skeletons).</p>';
    const fixes = list.map(function (c) { return c.fix; }).filter(function (f, k, a) { return f && a.indexOf(f) === k; });
    return '<div class="refs rap-check" role="note"><strong>RAP readiness – ' + list.length + ' finding' + (list.length > 1 ? 's' : '') + '</strong> <span class="muted small">(each one would cost an activation round in ADT)</span><ul>' +
      list.map(function (c) { return '<li class="' + c.level + '">' + esc(c.text.replace(/^RAP [^:]+: /, '')) + '</li>'; }).join('') + '</ul>' +
      fixes.map(function (f) { return '<button type="button" class="chip" data-action="rap-fix" data-fix="' + f + '" data-i="' + i + '">' + RAP_FIX[f] + '</button>'; }).join(' ') + '</div>';
  }

  function artifactCard(o, i) {
    const def = D.objectDef(o.type);
    const draftTable = APB.rap.isDraftTable(S.get(), o);
    const builder = D.hasBuilder(o) && !draftTable;
    const done = draftTable || (builder ? C.detailFilled(o) : V.isFilled(o.detail.used));
    const base = 'objects.' + i + '.detail';
    let body;
    if (draftTable) {
      body = '<p class="rap-draft">Draft table of a RAP business object: it is generated from the behavior definition (ADT quick fix on <code>draft table</code>) with one field per CDS element plus <code>"%admin" : include sych_bdl_draft_admin_inc</code>. Only the name is needed — set it in step 3.</p>';
    } else if (builder) {
      body = (o.status === 'change' ? '<p class="note">Describe only what changes (new fields, new parameters, changed logic).</p>' : '') +
        (o.type === 'RAP' ? rapFindings(S.get(), i) : '') + fieldsBlock(def.fields, o.detail, base);
    } else {
      body = '<div class="form-grid">' + fieldHtml({ id: 'used', label: o.status === 'tbc' ? 'What would you need from it?' : 'What do you need from it?', kind: 'textarea', placeholder: def.usedHint }, o.detail, base, []) + '</div>' +
        (def.fields.length ? '<p class="muted small">Set the status to <strong>New</strong> or <strong>Existing – change</strong> in step 3 to get the full ' + esc(o.type) + ' designer.</p>' : '');
    }
    const rapIssues = builder && o.type === 'RAP' ? APB.rap.checks(S.get()).filter(function (c) { return c.i === i; }).length : 0;
    body = sapCurrentHtml(o) + body;
    return '<details class="artifact" id="obj-' + o.id + '"' + detailsAttrs('obj:' + o.id, builder && (!done || rapIssues > 0)) + '>' +
      '<summary><span class="badge s-' + o.status + '">' + esc(D.statusLabel(o.status)) + '</span> <span class="a-type">' + esc(o.type) + (def.tcode ? ' <span class="tcode">' + esc(def.tcode) + '</span>' : '') + '</span> ' +
      '<span class="a-name">' + esc(o.name || '(no name yet)') + '</span>' + (o.purpose ? ' <span class="muted small a-purpose">' + esc(o.purpose) + '</span>' : '') +
      (o.sap ? ' <span class="sap-badge ok" title="Current state read from SAP, read-only">✓ read from SAP</span>' : '') +
      '<span class="a-state ' + (done && !rapIssues ? 'ok' : 'todo') + '">' + (rapIssues ? '⚠ ' + rapIssues + ' RAP finding' + (rapIssues > 1 ? 's' : '') : done ? '✓ specified' : builder ? 'to specify' : 'optional') + '</span></summary>' +
      '<div class="artifact-body">' + body + '</div></details>';
  }

  function step4(s) {
    const refs = C.unlistedReferences(s);
    const perfRelevant = D.performanceRelevant(s.types);
    // performance questions only where they matter (or when already answered)
    // non-SAP: no SAP clean-core questions
    const quality = D.qualityFor(s).filter(function (f) { return (!f.perfOnly || perfRelevant || V.isFilled(s.quality[f.id])) && !(D.isGeneric(s) && /^cleanCore/.test(f.id)); });
    const index = s.objects.length ? '<nav class="obj-index" aria-label="Objects">' + s.objects.map(function (o) {
      const done = APB.rap.isDraftTable(s, o) || (D.hasBuilder(o) ? C.detailFilled(o) : true);
      return '<a href="#obj-' + o.id + '" data-action="jump" data-id="' + o.id + '" class="' + (done ? 'ok' : 'todo') + '">' + esc(o.name || o.type) + '</a>';
    }).join('') + '</nav>' : '';
    return '<h2 class="step-title">' + STEPS[3].title + '</h2>' +
      '<p class="muted">' + (D.isGeneric(s) ? 'New and changed components get a full designer (screen fields, API request / response, table columns, flow steps, integration mapping…).' : 'New and changed objects get a full designer (SE11 fields, SE37 parameters, SE24 methods, CDS elements, RAP behavior, CAP model…).') + ' For reused objects, just note what you need. Leave anything unknown empty — it becomes an open question, not an invention.</p>' +
      index + tsdCardHtml(s) +
      (refs.length ? '<div class="refs" role="note"><strong>Referenced but not in your object list:</strong> ' + refs.map(function (r) {
        return '<button type="button" class="chip" data-action="add-ref" data-type="' + esc(r.type) + '" data-name="' + esc(r.name) + '">+ ' + esc(r.type) + ' ' + esc(r.name) + '</button>';
      }).join(' ') + '</div>' : '') +
      (s.objects.length ? s.objects.map(artifactCard).join('') : '<p class="empty">No objects yet. Add them in <button type="button" class="link" data-action="goto" data-step="3">step 3</button>.</p>') +
      '<section class="card" aria-labelledby="h-q"><h3 id="h-q">' + (D.isGeneric(s) ? 'Authorization &amp; testing' : 'Authorization, testing &amp; clean core') + '</h3>' + fieldsBlock(quality, s.quality, 'quality', { noAdvanced: true }) + '</section>' +
      nav(true, 'Continue');
  }

  /* Hand the Technical spec to a Copilot agent. mode: all | new (dewa-abap) | change (dewa-abap-change) | fiori (dewa-fiori) | fiori-review (dewa-fiori-review) | review (dewa-codereview) */
  function handOver(mode) {
    const s = S.get();
    const agent = { change: 'dewa-abap-change', fiori: 'dewa-fiori', 'fiori-review': 'dewa-fiori-review', review: 'dewa-codereview', generic: 'agent' }[mode] || 'dewa-abap';
    const prompt = M.chatPrompt(s, mode === 'all' || mode === 'generic' ? undefined : mode);
    auditAdd('export', { to: H.isVscode ? 'Copilot Chat (' + agent + ')' : 'clipboard + VS Code (' + agent + ')', approval: APB.gov.status(s).state });
    if (H.isVscode) {
      H.post({ type: 'open-chat', agent: agent, prompt: prompt });
      toast(FA.autoSend() ? 'Copilot Chat is running ' + agent + ' with the specification' : 'Copilot Chat opens with ' + agent + ' and the specification — review it and press Enter', 6000);
      return;
    }
    const copied = X.copyNow(APB.guard.outbound(prompt, 'clipboard'));
    X.launchVscode();
    toast(copied ? 'Prompt copied ✓ VS Code is opening — open Copilot Chat (Ctrl+Alt+I), choose ' + agent + ', then Ctrl+V' : 'VS Code is opening — copying failed, use Copy Markdown', 7000);
  }

  function stat(label, html) { return '<div class="stat"><span class="stat-label">' + label + '</span><span class="stat-val">' + html + '</span></div>'; }

  /* ------------------------------------------- approval gates and audit (governance.js) */
  function approvalCardHtml(s) {
    const g = APB.gov, kind = g.kindOf(s), st = g.status(s);
    const gateName = kind === 'functional' ? 'G1' : 'G2';
    const what = kind === 'functional' ? 'functional spec' : 'technical spec';
    const unlocks = kind === 'functional' ? 'creating the Technical specs' : 'dewa-abap building from it';
    const list = g.approvers(kind), me = g.account();
    const blockers = g.approvalBlockers(s);
    const a = st.approval;
    const when = function (x) { return x ? esc(x.at.replace('T', ' ').slice(0, 16)) + ' UTC' : ''; };
    const line = st.state === 'approved' ? '<p class="gov-state ok">✓ Approved by <strong>' + esc(a.by) + '</strong> · ' + when(a) + (a.version ? ' · version ' + esc(a.version) : '') + ' · fingerprint <code>' + esc(a.hash) + '</code></p>'
      : st.state === 'changed' ? '<p class="gov-state bad">⚠ Changed after the approval by ' + esc(a.by) + ' (' + when(a) + ') – it needs approval again.</p>'
        : '<p class="gov-state">Not approved yet.</p>';
    const req = g.requestOf(s);
    const reqLine = req ? '<p class="gov-request">✉ Approval requested by <strong>' + esc(req.by) + '</strong> · ' + when(req) + ((req.data && req.data.to || []).length ? ' · from ' + esc([].concat(req.data.to).join(', ')) : '') + '</p>' : '';
    let action = '';
    if (st.state !== 'approved') {
      if (!H.isVscode) action = '<p class="muted small">Approval needs the VS Code extension (a signed-in GitHub account). In the browser the gate only warns.</p>';
      else if (!list.length) action = '<p class="muted small">No approvers are configured. IT sets them in the setting <code>dewaSpecBuilder.approvers.' + kind + '</code>.</p><button type="button" class="btn btn-ghost btn-sm" data-action="gov-settings">Open settings</button>';
      else if (!g.canApprove(kind)) action = '<p class="muted small">Waiting for approval by: <strong>' + list.map(esc).join(', ') + '</strong>.' + (me ? ' You are signed in as ' + esc(me) + '.' : ' Sign in to GitHub in VS Code to approve.') + '</p>';
      else if (blockers.length) action = '<p class="field-error small">' + blockers.map(esc).join(' ') + '</p><button type="button" class="btn btn-primary btn-sm" disabled>Approve ' + what + '</button>';
      else action = '<button type="button" class="btn btn-primary btn-sm" data-action="gov-approve">Approve ' + what + '</button> <span class="muted small">as ' + esc(me) + ' – records your account, the time and a fingerprint of the content</span>';
      if (!g.canApprove(kind)) action += '<div class="gov-send"><button type="button" class="btn btn-ghost btn-sm" data-action="gov-request">' + (req ? 'Request approval again' : 'Request approval') + '</button> <span class="muted small">saves the file to attach to an email or Teams message, and copies the message text' + (list.length ? ' for ' + list.map(esc).join(', ') : '') + '</span></div>';
    } else {
      action = '<div class="gov-send"><button type="button" class="btn btn-ghost btn-sm" data-action="gov-send-back">' + (a.by && me && a.by.toLowerCase() === me.toLowerCase() ? 'Save approved file to send back' : 'Save approved file') + '</button> <span class="muted small">the author opens it with <strong>Upload</strong> – it replaces their draft of this spec</span></div>';
    }
    return '<section class="card gov-card gov-' + st.state + '" aria-labelledby="h-gov"><h3 id="h-gov">Approval <span class="hint">gate ' + gateName + ' – needed before ' + unlocks + '</span></h3>' + line + reqLine + action +
      '<p class="muted small gov-mode">Gates: ' + (g.mode() === 'enforce' ? 'enforced' : 'warn only – continuing without approval is recorded in the audit trail') + '. Any change after approval needs a new approval.</p></section>';
  }

  /* Runs proceed() only when the gate is open; enforce = block, warn = offer "Continue anyway" (audited). */
  function gateGuard(name, proceed) {
    const s = S.get(), g = APB.gov.gate(name, s);
    if (g.open) { proceed(); return; }
    const flash = function () { const c = $('.gov-card'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('gov-flash'); setTimeout(function () { c.classList.remove('gov-flash'); }, 1600); } };
    if (APB.gov.mode() === 'enforce') {
      auditAdd('gate-blocked', { gate: name, reason: g.reason });
      toast(g.reason + ' The action is locked until it is approved.', 8000, { label: 'Show approval', run: flash });
      return;
    }
    toast(g.reason, 10000, { label: 'Continue anyway', run: function () { auditAdd('gate-override', { gate: name, reason: g.reason }); proceed(); } });
  }

  /* Appends to the open spec's audit trail and saves it (no re-render). */
  function auditAdd(type, data) {
    const s = S.get();
    APB.gov.audit.add(s, type, data);
    if (!(exampleSnapshot && snapshot(s) === exampleSnapshot)) ST.save(s);
    renderPreview();
  }

  /* Approval by file (email / Teams): the .md carries the whole spec, its approval and audit trail. */
  function specTitle(s) {
    if (s.kind === 'fs') return APB.fs.model.name(s);
    return (s.project.name || '').trim() || (s.requirement.text || '').trim().split(/\r?\n/)[0].slice(0, 60) || 'Untitled requirement';
  }
  function saveApprovalFile(s, suffix) {
    const name = (s.kind === 'fs' ? 'FS_' : 'TS_') + (M.helpers.slug(specTitle(s)).slice(0, 60) || 'spec') + '_' + suffix + '.md';
    return APB.mdImport.embed(buildMd(s), s).then(function (md) { X.download(name, md, 'text/markdown'); return name; });
  }

  function step5(s) {
    const ev = C.evaluate(s);
    const c = ev.counts;
    const dod = s.dod.map(function (d, i) {
      return '<div class="row dod-row"><input type="checkbox" data-check="dod.' + i + '.on"' + (d.on ? ' checked' : '') + ' aria-label="Include item ' + (i + 1) + '">' +
        '<input type="text" data-bind="dod.' + i + '.text" value="' + esc(d.text) + '" aria-label="Definition of done item ' + (i + 1) + '">' + rowRemove('remove-dod', i, 'item ' + (i + 1)) + '</div>';
    }).join('');
    const objLines = [c.existing + ' reuse', c.change + ' change', c.new + ' new'].concat(c.tbc ? [c.tbc + ' to confirm'] : []).join('<br>');
    return '<h2 class="step-title">' + STEPS[4].title + '</h2>' +
      statusHtml(ev, true) +
      '<div class="stats">' +
      stat('Objects', objLines) +
      stat('Technical design', c.specified + ' of ' + c.toSpecify + ' specified') +
      stat('Dependencies', c.dependencies + ' identified') +
      stat('Open questions', String(ev.questions.length)) +
      stat('Rules &amp; criteria', s.rules.filter(function (r) { return V.isFilled([r]); }).length + ' rules<br>' + s.acceptance.filter(function (a) { return a.text.trim(); }).length + ' criteria') + '</div>' +
      (ev.questions.length ? '<details class="more"' + detailsAttrs('questions', false) + '><summary>Open questions (' + ev.questions.length + ')</summary><ol class="small">' + ev.questions.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol></details>' : '') +
      (ev.optional.length ? '<p class="muted small">Optional information not specified: ' + ev.optional.map(function (r) { return esc(r.label.toLowerCase()); }).join(', ') + '.</p>' : '') +
      approvalCardHtml(s) +
      '<h3>Definition of done</h3><p class="muted small">Checked items are added to the document. Edit freely.</p>' + dod +
      '<button type="button" class="btn btn-ghost" data-action="add-dod">+ Add item</button>' +
      '<div class="nav-row"><button type="button" class="btn btn-ghost" data-action="back">Back</button><span class="spacer"></span>' +
      (ev.level === 'almost' ? '<button type="button" class="btn btn-ghost" data-action="missing">Add Missing Details</button>' : '') +
      '<button type="button" class="btn btn-primary btn-lg" data-action="generate"' + (ev.mandatory.length ? ' disabled' : '') + '>Generate Specification</button></div>' +
      (ev.mandatory.length ? '<p class="field-error" role="alert">Still needed: ' + ev.mandatory.map(function (r) { return esc(r.label.toLowerCase()); }).join(' and ') + '.</p>' : '');
  }

  /* Readiness ring: a visual cue only — no percentage, by design. */
  function ring(ev) {
    const C2 = 2 * Math.PI * 18;
    const p = Math.max(0.04, Math.min(1, ev.progress || 0));
    const glyph = ev.level === 'ready' ? '✓' : ev.level === 'almost' ? '…' : '·';
    return '<svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9f99d"/><stop offset=".5" stop-color="#84bd00"/><stop offset="1" stop-color="#2dd4bf"/></linearGradient></defs>' +
      '<circle class="track" cx="22" cy="22" r="18"/><circle class="val" cx="22" cy="22" r="18" stroke-dasharray="' + C2.toFixed(1) + '" stroke-dashoffset="' + (C2 * (1 - p)).toFixed(1) + '"/>' +
      '<text x="22" y="22">' + glyph + '</text></svg>';
  }

  function statusHtml(ev, detailed) {
    if (ev.level === 'blocked') {
      return '<div class="status is-blocked">' + ring(ev) + '<div><strong>Almost there</strong>' + (detailed ? '<p>Add ' + ev.mandatory.map(function (r) { return esc(r.label.toLowerCase()); }).join(' and ') + ' to get started.</p>' : '') + '</div></div>';
    }
    if (ev.level === 'almost') {
      return '<div class="status is-almost">' + ring(ev) + '<div><strong>A few details could improve the result</strong>' +
        '<p>Consider adding:</p><ul>' + ev.important.map(function (r) { return '<li>' + esc(r.label) + '</li>'; }).join('') + '</ul></div></div>';
    }
    if (isFs()) return '<div class="status is-ready">' + ring(ev) + '<div><strong>Ready for sign-off</strong>' + (detailed ? '<p>The specification covers the essentials for review and approval.</p>' : '') + '</div></div>';
    return '<div class="status is-ready">' + ring(ev) + '<div><strong>Ready for Copilot</strong>' + (detailed ? '<p>Your requirement contains the essential information.</p>' : '') + '</div></div>';
  }

  function generatedView(s) {
    const md = M.build(s);
    return '<div class="gen-head"><h2 class="step-title">Your specification is ready</h2>' +
      '<p class="muted">Not sure which VS Code agent to use? See <button type="button" class="link" data-action="agents">Agent workflows</button>.</p>' +
      '<p class="muted">Use <strong>' + VS_LABEL + '</strong> to ' + (H.isVscode ? 'hand the prompt to <code>dewa-abap</code> in Copilot Chat' : 'copy the prompt and jump straight into your project') + ', or download <code>' + esc(M.filename(s)) + '</code> into your project folder — <code>dewa-abap</code> reads it as its requirement source — and reference it in Copilot Chat (<code>#file</code> in VS Code, or attach it in Eclipse ADT).</p></div>' +
      '<div class="gen-actions"><button type="button" class="btn btn-primary btn-lg" data-action="vscode"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3 8 12l9 9 4-2V5z"/><path d="M8 12 3 8m5 4-5 4"/></svg> ' + VS_LABEL + '</button>' +
      '<button type="button" class="btn btn-ghost btn-lg" data-action="download">Download file</button>' +
      '<button type="button" class="btn btn-ghost" data-action="copy">Copy Markdown</button>' +
      (!D.isGeneric(s) && M.handoff(s).hasBackend ? '<button type="button" class="btn btn-ghost" data-action="vscode-review" title="dewa-codereview: ATC, ABAP Unit, security, performance, DEWA standards and this spec; fixes only after CONFIRM FIX">Review the ABAP code</button>' : '') +
      '<button type="button" class="btn btn-ghost" data-action="share">Copy share link</button>' +
      '<button type="button" class="btn btn-ghost" data-action="edit">Review Details</button></div>' + approvalCardHtml(s) +
      '<div class="seg gen-seg" role="group" aria-label="Format"><button type="button" data-action="view-rendered" aria-pressed="' + !ui.raw + '">Preview</button><button type="button" data-action="view-raw" aria-pressed="' + ui.raw + '">Markdown</button></div>' +
      '<div class="gen-doc md" tabindex="0" aria-label="Generated specification">' + (ui.raw ? '<pre>' + esc(md) + '</pre>' : M.toHtml(md)) + '</div>';
  }

  /* ----------------------------------------------------------------- dep map */
  function renderMap() {
    const el = $('#depmap');
    if (!el) return;
    const s = S.get();
    const root = C.buildTree(s);
    const idx = {};
    s.objects.forEach(function (o, i) { idx[o.id] = i; });
    function node(n) {
      const o = n.obj, i = idx[o.id];
      const opts = ['<option value="">' + esc(root.label) + '</option>'].concat(s.objects.filter(function (x) { return x.id !== o.id; }).map(function (x) {
        return '<option value="' + x.id + '"' + (o.parent === x.id ? ' selected' : '') + '>' + esc(C.objectLabel(x)) + '</option>';
      })).join('');
      return '<li><span class="node"><span class="badge s-' + o.status + '">' + esc(D.statusLabel(o.status)) + '</span> <span class="node-label">' + esc(C.objectLabel(o)) + '</span>' +
        (o.purpose ? ' <span class="muted small">– ' + esc(o.purpose) + '</span>' : '') +
        ' <label class="used-by"><span>used by</span><select data-bind="objects.' + i + '.parent" aria-label="' + esc(C.objectLabel(o)) + ' used by">' + opts + '</select></label></span>' +
        (n.children.length ? '<ul>' + n.children.map(node).join('') + '</ul>' : '') + '</li>';
    }
    el.innerHTML = '<ul class="tree"><li><span class="node root">' + esc(root.label) + '</span>' + (root.children.length ? '<ul>' + root.children.map(node).join('') + '</ul>' : '') + '</li></ul>' +
      (root.children.length ? '' : '<p class="muted small">Objects you add will appear here.</p>');
  }

  /* ---------------------------------------------------------------- render core */
  function renderStepper() {
    const el = $('#stepper');
    el.style.setProperty('--n', steps().length);
    el.style.setProperty('--p', ui.generated ? 1 : (ui.step - 1) / (steps().length - 1));
    el.innerHTML = steps().map(function (st) {
      const cur = !ui.generated && st.n === ui.step;
      const cls = cur ? 'is-current' : (ui.generated || st.n < ui.step) ? 'is-done' : '';
      return '<li><button type="button" data-action="goto" data-step="' + st.n + '"' + (cur ? ' aria-current="step"' : '') + ' class="' + cls + '"><span class="step-n">' + st.n + '</span><span class="step-l">' + st.label + '</span></button></li>';
    }).join('');
  }

  /* Technical spec created from a functional spec: is the FS still the same? (spec-link.js) */
  function linkBanner(s) {
    if (!s.source) return '';
    const st = APB.specLink.status(s);
    const from = 'Created from the functional spec <strong>' + esc(s.source.fsName || 'FS') + '</strong>' + (s.source.label ? ' (' + esc(s.source.label) + ')' : '');
    if (st.state === 'current') return '<p class="link-banner muted small">✓ ' + from + ' · up to date</p>';
    if (st.state === 'missing') return '<p class="link-banner note">' + from + '. That FS is not in Drafts – upload its .md to check it for changes.</p>';
    if (st.state === 'gone') return '<p class="link-banner note">' + from + '. The item is no longer in that FS – this spec is kept as it is. <button type="button" class="link" data-action="link-open-fs">Open the FS</button></p>';
    return '<div class="link-banner note" role="status"><p><strong>The functional spec changed</strong> since ' + esc(s.source.at || 'this spec was created') + ': ' + esc(st.changes.join(', ')) + '. ' + from + '.</p>' +
      '<p class="small">Update takes over only what came from the FS; what you added or edited here stays.</p>' +
      '<div class="gen-actions"><button type="button" class="btn btn-primary btn-sm" data-action="link-update">Update from FS</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-action="link-keep">Keep my version</button>' +
      '<button type="button" class="link small" data-action="link-open-fs">Open the FS</button></div></div>';
  }

  function renderMain() {
    const s = S.get();
    if (stream) { clearInterval(stream.timer); stream = null; }
    const info = ui.view === 'agents';
    keepFocus(function () {
      if (info) { $('#main').innerHTML = APB.agentsGuide.html(); return; }
      const html = isFs() ? (ui.generated ? FA.generatedView(s, ui) : FA.renderStep(ui.step, s, ui))
        : ui.generated ? generatedView(s) : [step1, step2, step3, step4, step5][ui.step - 1](s);
      $('#main').innerHTML = '<p class="step-count">' + (ui.generated ? 'Done' : 'Step ' + ui.step + ' of ' + steps().length) + '</p>' + (isFs() ? '' : linkBanner(s)) + html;
    });
    applyChrome();
    renderStepper();
    renderMap();
    document.body.classList.toggle('is-info', info);
    document.body.classList.toggle('is-generated', ui.generated && !info);
    document.body.classList.toggle('is-wide', !info && !ui.generated && (isFs() ? ui.step >= 2 : ui.step === 3 || ui.step === 4));
    $('#hero').hidden = info || ui.generated || ui.step !== 1;
    renderPreview();
  }

  let pvQueued = false;
  function renderPreview() {
    if (pvQueued) return;
    pvQueued = true;
    requestAnimationFrame(function () {
      pvQueued = false;
      const s = S.get();
      const md = buildMd(s);
      $('#pv-status').innerHTML = statusHtml(evaluate(s), false);
      const blank = ST.isEmpty(s);
      $('#pv-body').innerHTML = blank ? '<p class="muted">Your ' + (isFs() ? 'functional ' : '') + 'specification builds here as you fill in the form.</p>' : ui.raw ? '<pre>' + esc(md) + '</pre>' : M.toHtml(md);
      $$('[data-action="view-rendered"]').forEach(function (b) { b.setAttribute('aria-pressed', String(!ui.raw)); });
      $$('[data-action="view-raw"]').forEach(function (b) { b.setAttribute('aria-pressed', String(ui.raw)); });
      if (ui.generated) {
        const g = $('.gen-doc');
        if (g) g.innerHTML = ui.raw ? '<pre>' + esc(md) + '</pre>' : M.toHtml(md);
      }
    });
  }

  function setStep(n) {
    ui.view = null;
    ui.step = Math.max(1, Math.min(steps().length, n));
    ui.generated = false;
    ui.showErrors = false;
    setTab('edit');
    renderMain();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------------- state changes */
  let saveTimer;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (exampleSnapshot && snapshot(S.get()) === exampleSnapshot) { $('#save-note').textContent = 'Example – saved to Drafts once you change it.'; return; }
      const ok = ST.save(S.get());
      $('#save-note').textContent = ST.isEmpty(S.get()) ? '' : (ok ? 'Draft saved in this browser.' : 'Could not save locally (storage unavailable).');
    }, 400);
  }

  S.subscribe(function (state, meta) {
    renderPreview();
    scheduleSave();
    if (meta.path && /^(objects|types)/.test(meta.path)) {
      keepFocus(renderMap);
      const sug = $('#suggest');
      if (sug && !/\.(name|purpose)$/.test(meta.path)) sug.innerHTML = suggestionsHtml(state);
    }
  });

  function blankObject(type, status, name, purpose) {
    return { id: S.uid(), type: type || 'Table', name: name || '', status: status || 'tbc', purpose: purpose || '', parent: '', detail: {} };
  }

  function addObject(type, status, name) {
    S.update(function (s) { s.objects.push(blankObject(type, status, name)); });
    renderMain();
    if (ui.step === 3) {
      const last = $$('#obj-rows .obj-row').pop();
      if (last) $('input[type="text"]', last).focus();
    }
  }

  /* Runtime state that belongs to the open spec (uploaded documents, Copilot logs, SAP check results) is cleared
     whenever another spec is opened, so nothing of the previous one shows (fs-app.js and this file register). */
  function onReset(fn) { resetHooks.push(fn); }
  function runReset() { resetHooks.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }

  /* An example stays out of Drafts until it is edited (otherwise New / the mode switch would bring it back). */
  let exampleSnapshot = null;
  function snapshot(s) { const c = JSON.parse(JSON.stringify(s)); delete c.meta; delete c.audit; delete c.approval; return JSON.stringify(c); }

  function loadState(next, msg, opts) {
    const cur = S.get();
    if (!(exampleSnapshot && snapshot(cur) === exampleSnapshot)) ST.save(cur);
    exampleSnapshot = null;
    runReset();
    closeDialogs();
    S.replace(next);
    if (opts && opts.example) exampleSnapshot = snapshot(S.get());
    ui.view = null;
    ui.step = 1;
    ui.generated = false;
    ui.showErrors = false;
    ui.open = {};
    ST.setCurrent(S.get().id);
    renderMain();
    window.scrollTo(0, 0);
    if (msg) toast(msg);
  }

  function updateSteps(fn) { S.update(fn); renderMain(); }

  function arrayAt(s, path) {
    let a = S.getPath(s, path);
    if (!Array.isArray(a)) { a = []; S.setPath(s, path, a); }
    return a;
  }

  function focusFirst(prefix) {
    const el = $('[data-bind^="' + prefix + '"], [data-check^="' + prefix + '"]');
    if (el) el.focus();
  }

  /* Rows pasted from Excel / SE11: tab-separated (fallback ; or ,), columns in grid order. */
  function parseRows(text, columns) {
    const lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    const sep = /\t/.test(text) ? '\t' : /;/.test(text) ? ';' : ',';
    return lines.map(function (l) {
      const cells = l.split(sep);
      const row = {};
      columns.forEach(function (c, i) {
        const v = (cells[i] || '').trim();
        if (!v) return;
        if (c.kind === 'check') row[c.id] = /^(x|yes|true|1|✓|y)$/i.test(v);
        else if (c.kind === 'select') {
          const o = c.options.filter(function (op) { return op.value.toLowerCase() === v.toLowerCase() || op.label.toLowerCase() === v.toLowerCase(); })[0];
          if (o) row[c.id] = o.value;
        } else row[c.id] = v;
      });
      return row;
    }).filter(V.isFilled);
  }

  /* Find a grid/records field definition from its state path (objects.N.detail.a.M.b / quality.x). */
  function fieldAt(path) {
    const s = S.get();
    if (isFs()) return APB.fs.fieldAtPath(path);
    const parts = path.split('.');
    let fields, i;
    if (parts[0] === 'objects') { fields = D.objectDef(s.objects[Number(parts[1])].type).fields; i = 3; }
    else { fields = D.quality; i = 1; }
    let f = null;
    for (; i < parts.length; i++) {
      if (/^\d+$/.test(parts[i])) continue;
      f = (fields || []).filter(function (x) { return x.id === parts[i]; })[0];
      if (!f) return null;
      fields = f.fields;
    }
    return f;
  }

  /* ------------------------------------------------------------------ dialogs */
  function openDialog(id) {
    const dlg = $(id);
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
  }
  function closeDialogs() { $$('dialog').forEach(function (d) { if (d.open && d.close) d.close(); }); }

  function openDrafts() {
    const list = ST.list();
    $('#drafts-list').innerHTML = list.length ? '<ul class="draft-list">' + list.map(function (d) {
      const fs = d.kind === 'fs';
      return '<li><div><strong><span class="module' + (fs ? ' kind-fs' : '') + '">' + (fs ? 'FS' : 'DEV') + '</span> ' + esc(d.name) + '</strong><span class="muted small">' + esc(fs ? (d.module || 'no module') : (d.types || []).join(' + ') || 'no object selected') + ' · ' + new Date(d.updated).toLocaleString() + (d.id === S.get().id ? ' · current' : '') + '</span></div>' +
        '<div class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="resume" data-id="' + esc(d.id) + '">Resume</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-action="delete-draft" data-id="' + esc(d.id) + '">Delete</button></div></li>';
    }).join('') + '</ul>' : '<p class="empty">No saved drafts yet. Your work is saved automatically as you type.</p>';
    openDialog('#drafts-dialog');
  }

  /* Local usage statistics (js/guard.js): AI jobs, review decisions, gates – per month. */
  function openUsage() {
    const u = APB.guard.usage(), months = Object.keys(u.months).sort().reverse().slice(0, 3);
    const num = function (v) { return '<td class="num">' + (v || 0) + '</td>'; };
    const JOB = { docs: 'Read BRD / solution document', program: 'Read existing objects', asis: 'AS-IS process', tobe: 'TO-BE process', draft: 'Generate FS', discovery: 'System discovery', devctx: 'Check & read in SAP', tsdraft: 'Complete TS' };
    $('#usage-body').innerHTML = !months.length ? '<p class="empty">Nothing recorded yet' + (APB.guard.policy().telemetry === 'off' ? ' – switched off by the setting dewaSpecBuilder.telemetry.' : '.') + '</p>' : months.map(function (m) {
      const b = u.months[m], e = b.events;
      const jobs = Object.keys(b.jobs).map(function (k) {
        const j = b.jobs[k], ok = j.outcomes.result || 0;
        const models = Object.keys(j.models).sort(function (x, y) { return j.models[y] - j.models[x]; }).slice(0, 2).join(', ');
        const tok = j.tokens || 0;
        return '<tr><td>' + esc(JOB[k] || k) + '</td>' + num(j.runs) + '<td class="num">' + (j.runs ? Math.round(ok * 100 / j.runs) : 0) + '%</td><td class="num">' + (j.runs ? Math.round(j.seconds / j.runs) : 0) + ' s</td>' +
          '<td class="num">' + tok.toLocaleString('en') + (j.runs > 1 ? '<br><span class="muted small">∅ ' + Math.round(tok / j.runs).toLocaleString('en') + '</span>' : '') + '</td>' + num(j.artifacts) + '<td>' + esc(models || '–') + '</td></tr>';
      }).join('');
      const acc = b.partsAccepted || 0, dec = b.partsDeclined || 0;
      return '<h3>' + esc(m) + '</h3>' +
        (jobs ? '<table class="usage-table"><thead><tr><th>AI job</th><th class="num">Runs</th><th class="num">With result</th><th class="num">Avg. time</th><th class="num">Tokens</th><th class="num">ABAP artifacts read</th><th>Model</th></tr></thead><tbody>' + jobs + '</tbody></table>' : '') +
        '<table class="usage-table"><tbody>' +
        '<tr><td>AI parts accepted / declined in review</td><td class="num">' + acc + ' / ' + dec + (acc + dec ? ' (' + Math.round(acc * 100 / (acc + dec)) + '% accepted)' : '') + '</td></tr>' +
        '<tr><td>SAP names not verified in AI drafts</td>' + num(b.namesUnverified) + '</tr>' +
        '<tr><td>Guardrail warnings (possible prompt injection)</td>' + num(b.injectionFlags) + '</tr>' +
        '<tr><td>Personal data items masked before prompts</td>' + num(b.itemsMasked) + '</tr>' +
        '<tr><td>Approvals / requests</td><td class="num">' + (e.approved || 0) + ' / ' + (e['approval-requested'] || 0) + '</td></tr>' +
        '<tr><td>Gates blocked / overridden</td><td class="num">' + (e['gate-blocked'] || 0) + ' / ' + (e['gate-override'] || 0) + '</td></tr>' +
        '<tr><td>Exports and hand-offs</td><td class="num">' + ((e.export || 0) + (e.handoff || 0)) + '</td></tr>' +
        '</tbody></table>';
    }).join('');
    openDialog('#usage-dialog');
  }

  function openExamples() {
    if (isFs()) {
      $('#examples-list').innerHTML = '<ul class="draft-list">' + APB.fs.templates.examples().map(function (e) {
        const st = e.state;
        return '<li><div><strong><span class="module">' + esc(e.module) + '</span> ' + esc(e.label) + '</strong><span class="muted small">Functional specification · ' + (st.reqs.frs || []).length + ' FRs · ' + ((st.solution || {}).ricefw || []).length + ' RICEFW</span></div>' +
          '<div class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="load-example" data-id="' + esc(e.id) + '">Load</button></div></li>';
      }).join('') + '</ul>';
      openDialog('#examples-dialog');
      return;
    }
    $('#examples-list').innerHTML = '<ul class="draft-list">' + T.examples().map(function (e) {
      const st = e.state;
      return '<li><div><strong><span class="module">' + esc(e.module) + '</span> ' + esc(e.label) + '</strong><span class="muted small">' + esc(st.types.map(function (t) { return D.types[t].label; }).join(' + ')) + ' · ' + st.objects.length + ' objects</span></div>' +
        '<div class="row-actions"><button type="button" class="btn btn-ghost btn-sm" data-action="load-example" data-id="' + esc(e.id) + '">Load</button></div></li>';
    }).join('') + '</ul>';
    openDialog('#examples-dialog');
  }

  /* ----------------------------------------------------------------- actions */
  function copyMarkdown() {
    Promise.resolve(X.copy(buildMd(S.get()))).then(function (ok) { toast(ok ? 'Markdown copied to clipboard' : 'Copy failed – select the text in Markdown view instead'); });
  }

  const actions = {
    'devctx-auto': function () { sapStart('auto'); },
    'devctx-chat': function () { sapStart('chat'); },
    'devctx-stop': function () { APB.busy.done('stopped'); if (sap.mode !== 'chat') H.post({ type: 'stop' }); sap.running = false; sap.mode = ''; sap.status = ''; rerenderSap(); },
    'devctx-copy': function () {
      const s = S.get();
      if (!APB.devSap.checkTargets(s).length) { toast('Name the objects first'); return; }
      Promise.resolve(X.copy(APB.guard.outbound(APB.devSap.prompt(s), 'clipboard'))).then(function (ok) {
        ui.open['devctx-paste'] = true;
        rerenderSap();
        toast(ok ? 'Prompt copied ✓ Paste it into Copilot Chat in VS Code (dewa-fs-discovery), then paste the answer here' : 'Copy failed', 8000);
      });
    },
    'tsd-auto': function () { tsdStart('auto'); },
    'tsd-chat': function () { tsdStart('chat'); },
    'tsd-stop': function () { APB.busy.done('stopped'); if (tsd.mode !== 'chat') H.post({ type: 'stop' }); tsd.running = false; tsd.mode = ''; tsd.status = ''; rerenderTsd(); },
    'tsd-copy': function () {
      const s = S.get();
      auditAdd('export', { to: 'clipboard (TS completion prompt)', approval: APB.gov.status(s).state });
      Promise.resolve(X.copy(APB.guard.outbound(APB.tsDraft.prompt(s), 'clipboard'))).then(function (ok) {
        ui.open['tsd-paste'] = true; rerenderTsd();
        toast(ok ? 'Prompt copied ✓ Paste it into Copilot Chat in VS Code, then paste the answer here' : 'Copy failed', 8000);
      });
    },
    'tsd-review': function () { const ta = $('#tsd-answer'); if (ta && tsdReview(ta.value)) ui.open['tsd-paste'] = false; },
    'tsd-apply': function () {
      const ids = $$('#tsd-list input[name="tsd-part"]:checked').map(function (i) { return i.value; });
      const dlg = $('#tsd-dialog');
      if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
      if (!tsd.pending) return;
      const offered = APB.tsDraft.preview(S.get(), tsd.pending).filter(function (p) { return !p.info; }).map(function (p) { return p.id; });
      const r = APB.tsDraft.apply(S.get(), tsd.pending, ids);
      APB.gov.audit.add(r.state, 'review', { job: 'tsdraft', accepted: ids.length, declined: offered.length - ids.length, applied: r.applied.join(', ').slice(0, 900), unconfirmed: tsd.pending.unconfirmed });
      tsd.pending = null;
      S.replace(r.state);
      renderMain();
      toast(r.applied.length ? 'Filled by Copilot: ' + r.applied.length + ' part' + (r.applied.length > 1 ? 's' : '') + ' – check the [TO BE CONFIRMED] marks in step 4' : 'Nothing taken over', 7000);
    },
    'devctx-review': function () {
      const ta = $('#devctx-answer');
      if (ta && sapReview(ta.value)) ui.open['devctx-paste'] = false;
    },
    'devctx-apply': function () {
      const ids = $$('#devctx-list input[name="devctx-part"]:checked').map(function (i) { return i.value; });
      const dlg = $('#devctx-dialog');
      if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
      if (!sap.pending || !ids.length) return;
      const offered = APB.devSap.preview(S.get(), sap.pending).filter(function (p) { return !p.info; }).map(function (p) { return p.id; });
      const r = APB.devSap.apply(S.get(), sap.pending, ids);
      APB.gov.audit.add(r.state, 'review', { job: 'devctx', accepted: ids, declined: offered.filter(function (x) { return ids.indexOf(x) < 0; }), applied: r.applied });
      sap.pending = null;
      S.replace(r.state);
      renderMain();
      toast(r.applied.length ? 'Taken over: ' + r.applied.join(', ') + (r.state.objects.some(function (o) { return o.sap; }) ? ' – the current state is shown in step 4' : '') : 'Nothing taken over', 7000);
    },
    'ts-platform': function (el) {
      const p = el.dataset.platform === 'generic' ? 'generic' : 'sap';
      S.update(function (s) {
        if (p === 'generic') { s.platform = 'generic'; s.stack = s.stack || ''; } else { delete s.platform; delete s.stack; }
        // an untouched Definition of Done follows the platform
        const texts = s.dod.map(function (d) { return d.text; }).join('\n');
        const sapDod = APB.config.definitions.definitionOfDone, genDod = D.genericDod;
        if (texts === (p === 'generic' ? sapDod : genDod).join('\n')) s.dod = (p === 'generic' ? genDod : sapDod).map(function (t) { return { id: S.uid(), text: t, on: true }; });
        // development objects of the other platform go; objects already entered stay (step 3)
        const keep = D.typeKeys(p);
        s.types = s.types.filter(function (t) { return keep.indexOf(t) >= 0; });
      });
      renderMain();
      toast(p === 'generic' ? 'Other platform – web apps, APIs, databases, Power Platform, integrations and jobs; Copilot agent mode builds it' : 'SAP – ABAP, CDS, RAP, Fiori …');
    },
    'toggle-type': function (el) {
      const t = el.dataset.type;
      const main = D.types[t].mainObject;
      S.update(function (s) {
        const i = s.types.indexOf(t);
        if (i >= 0) {
          s.types.splice(i, 1);
          // drop the main object we added automatically if nothing was entered for it
          s.objects = s.objects.filter(function (o) { return !(main.indexOf(o.type) >= 0 && o.status === 'new' && !o.name.trim() && !C.detailFilled(o) && o.purpose === 'Main ' + main[0]); });
        } else {
          s.types.push(t);
          if (!s.objects.some(function (o) { return main.indexOf(o.type) >= 0; })) s.objects.push(blankObject(main[0], 'new', '', 'Main ' + main[0]));
        }
      });
      renderMain();
    },
    goto: function (el) { setStep(Number(el.dataset.step)); },
    next: function () {
      if (ui.step === 1 && mandatoryMissing(S.get()).length) {
        ui.showErrors = true;
        renderMain();
        const bad = $('[aria-invalid="true"], .field-error');
        if (bad) bad.scrollIntoView({ block: 'center' });
        return;
      }
      setStep(ui.step + 1);
    },
    back: function () { setStep(ui.step - 1); },
    template: function (el) {
      const t = T.fromTemplate(el.dataset.id);
      const cur = S.get();
      if (!t) return;
      t.requirement = cur.requirement;
      t.project = cur.project;
      t.id = cur.id;
      S.replace(t);
      renderMain();
      toast('Template applied — name the objects in step 3');
    },
    examples: openExamples,
    'load-example': function (el) { closeDialogs(); loadState(isFs() ? APB.fs.templates.example(el.dataset.id) : T.example(el.dataset.id), 'Example loaded – it is saved to Drafts only when you change it', { example: true }); APB.gov.audit.add(S.get(), 'example-loaded', { example: el.dataset.id }); },
    new: function () { loadState(S.blank(isFs() ? 'fs' : 'dev'), isFs() ? 'Started a new functional specification' : 'Started a new requirement'); },
    mode: function (el) {
      const want = el.dataset.mode === 'fs' ? 'fs' : 'dev';
      if ((isFs() ? 'fs' : 'dev') === want) { if (ui.view) { ui.view = null; renderMain(); } return; }
      const d = ST.latest(want);
      loadState(d ? d.state : S.blank(want), want === 'fs' ? 'Functional specification' : 'Technical development specification');
    },
    drafts: openDrafts,
    resume: function (el) {
      const d = ST.load(el.dataset.id);
      closeDialogs();
      if (d) loadState(d, 'Draft resumed');
    },
    'delete-draft': function (el) {
      const id = el.dataset.id;
      ST.remove(id);
      if (id === S.get().id) { runReset(); exampleSnapshot = null; S.replace(S.blank(isFs() ? 'fs' : 'dev')); ui.step = 1; ui.generated = false; renderMain(); }
      openDrafts();
      toast('Draft deleted');
    },
    share: function () {
      X.shareLink(S.get()).then(function (url) {
        return X.copy(url).then(function (ok) { toast(ok ? 'Share link copied (' + Math.ceil(url.length / 1024) + ' KB). Anyone with it can open this spec.' : 'Could not copy the link'); });
      }, function () { toast('Could not create a share link – use Copy Markdown instead'); });
    },
    tab: function (el) { setTab(el.dataset.tab); },
    'add-object': function () { addObject(D.isGeneric(S.get()) ? 'Data Entity' : 'Table', 'existing'); },
    'add-chip': function (el) { addObject(el.dataset.type, el.dataset.status); },
    'add-ref': function (el) { addObject(el.dataset.type, 'new', el.dataset.name); toast(el.dataset.type + ' ' + el.dataset.name + ' added as new object'); },
    jump: function (el, e) {
      e.preventDefault();
      ui.open['obj:' + el.dataset.id] = true;
      const d = $('#obj-' + el.dataset.id);
      if (d) { d.open = true; d.scrollIntoView({ behavior: 'smooth', block: 'start' }); $('summary', d).focus({ preventScroll: true }); }
    },
    'remove-object': function (el) {
      const i = Number(el.dataset.i);
      updateSteps(function (s) {
        const gone = s.objects.splice(i, 1)[0];
        s.objects.forEach(function (o) { if (gone && o.parent === gone.id) o.parent = ''; });
      });
    },
    'move-object': function (el) {
      const i = Number(el.dataset.i), j = i + Number(el.dataset.dir);
      updateSteps(function (s) { if (j >= 0 && j < s.objects.length) { const t = s.objects[i]; s.objects[i] = s.objects[j]; s.objects[j] = t; } });
    },
    'row-add': function (el) {
      const path = el.dataset.path;
      let n = 0;
      updateSteps(function (s) { const a = arrayAt(s, path); if (!a.length) a.push({}); a.push({}); n = a.length - 1; });
      focusFirst(path + '.' + n + '.');
    },
    'row-del': function (el) { const i = Number(el.dataset.i); updateSteps(function (s) { arrayAt(s, el.dataset.path).splice(i, 1); }); },
    'row-move': function (el) {
      const i = Number(el.dataset.i);
      updateSteps(function (s) { const a = arrayAt(s, el.dataset.path); if (i > 0) { const t = a[i - 1]; a[i - 1] = a[i]; a[i] = t; } });
    },
    'paste-rows': function (el) {
      const field = fieldAt(el.dataset.path);
      const src = $('#' + el.dataset.src);
      if (!field || !src) return;
      const rows = parseRows(src.value, field.columns);
      if (!rows.length) { toast('Nothing to add — paste tab-separated rows first'); return; }
      ui.open[el.dataset.src] = false;
      updateSteps(function (s) { const a = arrayAt(s, el.dataset.path).filter(V.isFilled); Array.prototype.push.apply(a, rows); S.setPath(s, el.dataset.path, a); });
      toast(rows.length + ' row(s) added');
    },
    'rec-add': function (el) {
      let n = 0;
      updateSteps(function (s) { const a = arrayAt(s, el.dataset.path); a.push({}); n = a.length - 1; });
      focusFirst(el.dataset.path + '.' + n + '.');
    },
    'rec-bulk': function (el) {
      const n = Math.max(1, Math.min(30, Number(($('#' + el.dataset.src) || {}).value) || 1));
      updateSteps(function (s) { const a = arrayAt(s, el.dataset.path); for (let k = 0; k < n; k++) a.push({}); });
      toast(n + ' added');
    },
    'rec-dup': function (el) {
      const i = Number(el.dataset.i);
      updateSteps(function (s) { const a = arrayAt(s, el.dataset.path); a.splice(i + 1, 0, JSON.parse(JSON.stringify(a[i] || {}))); });
    },
    'rec-del': function (el) {
      const i = Number(el.dataset.i);
      let removed = null;
      updateSteps(function (s) { removed = arrayAt(s, el.dataset.path).splice(i, 1)[0]; });
      if (removed === undefined || removed === null) return;
      const copy = JSON.parse(JSON.stringify(removed)), path = el.dataset.path;
      toast('Entry deleted', 8000, { label: 'Undo', run: function () { updateSteps(function (s) { arrayAt(s, path).splice(i, 0, copy); }); toast('Entry restored'); } });
    },
    'rap-fix': function (el) {
      let n = 0;
      updateSteps(function (s) { n = APB.rap.fix(s, Number(el.dataset.i), el.dataset.fix); });
      toast(n ? 'RAP fix applied (' + n + ' change' + (n > 1 ? 's' : '') + ') – review the table and CDS objects' : 'Nothing to add');
    },
    'add-rule': function () { updateSteps(function (s) { s.rules.push({ id: S.uid(), condition: '', behavior: '' }); }); focusLast('[data-bind$=".condition"]'); },
    'remove-rule': function (el) { updateSteps(function (s) { s.rules.splice(Number(el.dataset.i), 1); }); },
    'add-ac': function () { updateSteps(function (s) { s.acceptance.push({ id: S.uid(), text: '' }); }); focusLast('[data-bind^="acceptance."]'); },
    'remove-ac': function (el) { updateSteps(function (s) { s.acceptance.splice(Number(el.dataset.i), 1); }); },
    'add-dod': function () { updateSteps(function (s) { s.dod.push({ id: S.uid(), text: '', on: true }); }); focusLast('[data-bind^="dod."]'); },
    'remove-dod': function (el) { updateSteps(function (s) { s.dod.splice(Number(el.dataset.i), 1); }); },
    missing: function () {
      const ev = evaluate(S.get());
      const first = ev.important[0] || ev.optional[0];
      if (first) setStep(first.step);
    },
    generate: function () {
      if (mandatoryMissing(S.get()).length) return;
      ui.generated = true;
      renderMain();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      $('#main').focus({ preventScroll: true });
      streamDoc();
    },
    'skip-stream': function () { stopStream(true); },
    start: function () {
      if (ui.step !== 1 || ui.generated) setStep(1);
      const r = $('#req') || $('#fs-req');
      if (r) { r.scrollIntoView({ behavior: 'smooth', block: 'center' }); r.focus({ preventScroll: true }); }
    },
    theme: function () {
      const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      ST.setTheme(next);
      toast(next === 'light' ? 'Light theme' : 'Dark theme');
    },
    palette: openPalette,
    edit: function () { ui.view = null; ui.generated = false; ui.step = steps().length; renderMain(); },
    agents: function () {
      ui.view = 'agents';
      renderMain();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      $('#main').focus({ preventScroll: true });
    },
    'close-info': function () { ui.view = null; renderMain(); window.scrollTo({ top: 0, behavior: 'smooth' }); },
    'info-jump': function (el, e) {
      e.preventDefault();
      const t = document.getElementById(el.dataset.id);
      if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'start' }); t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    },
    download: function () {
      const s = S.get();
      if (mandatoryMissing(s).length) { toast(isFs() ? (APB.fs.isSap(s) ? 'Add the business requirement and the module first' : 'Describe the business requirement first') : 'Add a requirement and a development object first'); return; }
      const name = isFs() ? FM.filename(s) : M.filename(s);
      // the file carries the builder data (hidden comment at the end), so Upload restores it exactly
      auditAdd('export', { to: 'Markdown file', file: name, approval: APB.gov.status(s).state });
      APB.mdImport.embed(buildMd(s), s).then(function (md) {
        X.download(name, md, 'text/markdown');
        toast(savedMsg(name));
      });
    },
    upload: function () {
      closeDialogs();
      const inp = $('#md-upload');
      inp.value = '';
      inp.click();
    },
    copy: copyMarkdown,
    'link-update': function () {
      const r = APB.specLink.update(S.get());
      if (!r) return;
      S.replace(r.state);
      renderMain();
      toast('Updated from the FS' + (r.added.length ? ': ' + r.added.join(', ') : '') + (r.kept.length ? ' · kept ' + r.kept.join(', ') : '') + (r.dropped.length ? ' · no longer named in the FS: ' + r.dropped.join(', ') : ''), 8000);
    },
    'link-keep': function () {
      const next = APB.specLink.dismiss(S.get());
      if (!next) return;
      S.replace(next);
      renderMain();
      toast('Kept your version – later FS changes will be offered again');
    },
    'link-open-fs': function () {
      const fs = S.get().source && APB.specLink.findFs(S.get().source.fsKey);
      if (fs) loadState(fs, 'Functional specification opened');
    },
    'link-open': function (el) {
      const d = ST.load(el.dataset.id);
      if (d) loadState(d, 'Technical spec opened');
    },
    vscode: function () {
      if (isFs()) { FA.actions['fs-discover'](); return; }
      gateGuard('G2', actions['vscode-go']);
    },
    /* gate G2 passed: new objects → dewa-abap, existing objects to change → dewa-abap-change, Fiori/UI5 apps → dewa-fiori;
       more than one → choose (backend first, Fiori last) */
    'vscode-go': function () {
      const s = S.get();
      if (V.checkMandatory(s).length) { toast('Add a requirement and a development object first'); return; }
      const gaps = readinessGaps(s);
      if (gaps.length) toast('Before Copilot builds it – still open: ' + gaps.slice(0, 4).join(' · ') + (gaps.length > 4 ? ' …' : '') + '. Copilot will ask about these instead of guessing.', 9000);
      const h = M.handoff(s);
      if (h.generic) { handOver('generic'); return; }
      // a Fiori app always gets the choice: build it (dewa-fiori) or review it (dewa-fiori-review)
      if (h.agents.length > 1 || h.hasFiori) {
        let n = 0;
        [['new', h.hasNew], ['change', h.hasChange], ['fiori', h.hasFiori], ['fiori-review', h.hasFiori], ['review', h.hasBackend]].forEach(function (c) {
          const b = $('#handoff-dialog [data-action="handoff-' + c[0] + '"]');
          b.hidden = !c[1];
          if (c[1]) b.querySelector('.handoff-n').textContent = (++n) + '.';
          b.classList.toggle('btn-primary', c[1] && n === 1);
          b.classList.toggle('btn-ghost', !(c[1] && n === 1));
        });
        openDialog('#handoff-dialog');
        return;
      }
      handOver(h.hasChange ? 'change' : 'all');
    },
    'handoff-new': function () { closeDialogs(); handOver('new'); },
    'handoff-change': function () { closeDialogs(); handOver('change'); },
    'handoff-fiori': function () { closeDialogs(); handOver('fiori'); },
    'handoff-fiori-review': function () { closeDialogs(); handOver('fiori-review'); },
    'handoff-review': function () { closeDialogs(); handOver('review'); },
    /* review the ABAP code of this spec with dewa-codereview (gate G2 like every hand-off) */
    'vscode-review': function () {
      const s = S.get();
      if (isFs() || D.isGeneric(s)) { toast('The ABAP code review is for SAP Technical specs'); return; }
      if (!M.handoff(s).hasBackend) { toast('This specification has no ABAP / CDS / RAP object to review'); return; }
      gateGuard('G2', function () { handOver('review'); });
    },
    'gov-approve': function () {
      const s = S.get(), kind = APB.gov.kindOf(s);
      if (!APB.gov.canApprove(kind)) { toast('Only the configured approvers can approve'); return; }
      const b = APB.gov.approvalBlockers(s);
      if (b.length) { toast(b[0], 7000); return; }
      const next = APB.gov.approve(s);
      APB.gov.audit.add(next, 'approved', { gate: kind === 'functional' ? 'G1' : 'G2', version: next.approval.version, fingerprint: next.approval.hash });
      S.replace(next);
      renderMain();
      toast(kind === 'functional' ? 'Functional spec approved – Technical specs can now be created' : 'Technical spec approved – dewa-abap can build from it', 6000);
    },
    'gov-request': function () {
      const s = S.get(), kind = APB.gov.kindOf(s), to = APB.gov.approvers(kind);
      if (mandatoryMissing(s).length) { toast('Complete the mandatory fields first'); return; }
      auditAdd('approval-requested', { to: to, fingerprint: APB.gov.fingerprint(s) });
      const what = kind === 'functional' ? 'functional specification' : 'technical specification';
      saveApprovalFile(S.get(), 'FOR-APPROVAL').then(function (file) {
        const msg = 'Please review and approve the ' + what + ' "' + specTitle(s) + '".\n\nOpen the attached file ' + file + ' in VS Code: DEWA: Open SAP Spec Builder → Upload. Review it, press Approve, then "Save approved file to send back" and reply with that file.';
        X.copyNow(msg);
        renderMain();
        toast('Saved ' + file + ' – attach it to an email or Teams message' + (to.length ? ' to ' + to.join(', ') : '') + '. The message text is copied – paste it with Ctrl+V.', 12000);
      });
    },
    'gov-send-back': function () {
      const s = S.get();
      if (APB.gov.status(s).state !== 'approved') { toast('This spec is not approved'); return; }
      auditAdd('export', { to: 'approved file (send back)', approval: 'approved' });
      saveApprovalFile(S.get(), 'APPROVED').then(function (file) {
        X.copyNow('Approved: "' + specTitle(s) + '". Open the attached file ' + file + ' in the DEWA Spec Builder with Upload – it replaces your draft and the gate is open.');
        toast('Saved ' + file + ' – reply with it attached. The message text is copied – paste it with Ctrl+V.', 12000);
      });
    },
    usage: function () { closeDialogs(); openUsage(); },
    'usage-csv': function () { X.download('spec-builder-usage.csv', APB.guard.usageCsv(), 'text/csv'); },
    'usage-reset': function () {
      const before = JSON.stringify(APB.guard.usage());
      APB.guard.resetUsage(); openUsage();
      toast('Usage statistics cleared', 8000, { label: 'Undo', run: function () { const u = JSON.parse(before); APB.guard.resetUsage(); try { if (H.isVscode) H.storage.set('apb.usage.v1', JSON.stringify(u)); else localStorage.setItem('apb.usage.v1', JSON.stringify(u)); } catch (e) { /* ignore */ } openUsage(); } });
    },
    'gov-settings': function () { H.post({ type: 'open-settings' }); },
    'view-raw': function () { ui.raw = true; renderPreview(); },
    'view-rendered': function () { ui.raw = false; renderPreview(); }
  };

  function focusLast(sel) { const els = $$('#main ' + sel); const el = els[els.length - 1]; if (el) el.focus(); }

  function setTab(tab) {
    ui.tab = tab;
    $('#layout').dataset.tab = tab;
    $$('.view-tabs [role="tab"]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === tab)); });
  }

  /* ------------------------------------------------------- generation effects */
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let stream = null;

  /* Reveal the finished document line by line, like an AI answer streaming in. Purely cosmetic. */
  function streamDoc() {
    const doc = $('.gen-doc');
    if (!doc || reduceMotion || ui.raw) { confetti(); return; }
    const lines = buildMd(S.get()).split('\n');
    const bar = document.createElement('div');
    bar.className = 'streambar';
    bar.innerHTML = '<span class="dots" aria-hidden="true"><span></span><span></span><span></span></span><span>Generating specification…</span><button type="button" class="btn btn-ghost btn-sm" data-action="skip-stream">Skip</button>';
    doc.parentNode.insertBefore(bar, doc);
    doc.classList.add('streaming');
    let n = 0;
    const step = Math.max(2, Math.ceil(lines.length / 45));
    stream = { bar: bar, doc: doc, timer: setInterval(function () {
      n += step;
      doc.innerHTML = M.toHtml(lines.slice(0, n).join('\n'));
      if (n >= lines.length) stopStream(false);
    }, 28) };
  }

  function stopStream(skipped) {
    if (!stream) return;
    clearInterval(stream.timer);
    stream.doc.classList.remove('streaming');
    stream.doc.innerHTML = M.toHtml(buildMd(S.get()));
    stream.bar.remove();
    stream = null;
    if (!skipped) confetti();
    toast('Specification ready ✦');
  }

  function confetti() {
    if (reduceMotion) return;
    const fx = $('#fx');
    const colors = ['#a3e635', '#84bd00', '#2dd4bf', '#d9f99d', '#8b5cf6', '#ffffff'];
    let html = '';
    for (let i = 0; i < 70; i++) {
      html += '<i style="left:' + (Math.random() * 100).toFixed(1) + 'vw;background:' + colors[i % colors.length] +
        ';--x:' + ((Math.random() - .5) * 30).toFixed(1) + 'vw;--r:' + Math.round(Math.random() * 900 - 450) + 'deg;--d:' + (1.2 + Math.random() * 1.3).toFixed(2) + 's;animation-delay:' + (Math.random() * .25).toFixed(2) + 's"></i>';
    }
    fx.innerHTML = html;
    setTimeout(function () { fx.innerHTML = ''; }, 3000);
  }

  /* Hero typewriter. */
  function startRotator() {
    let el = $('#rotator-text');
    if (!el || reduceMotion) return;
    const devWords = ['ABAP reports', 'RAP business objects', 'CDS view entities', 'RFC function modules', 'CAP services', 'DDIC tables', 'BAdI implementations', 'Fiori apps'];
    let w = 0, i = devWords[0].length, del = true;
    (function tick() {
      const target = $('#rotator-text');
      if (target !== el) { el = target; w = 0; i = 0; del = false; } // hero re-rendered for the other mode
      const words = isFs() ? FA.rotator : devWords;
      const word = words[w % words.length];
      if (!el) { setTimeout(tick, 400); return; }
      i += del ? -1 : 1;
      el.textContent = word.slice(0, i);
      let wait = del ? 35 : 70;
      if (!del && i === word.length) { del = true; wait = 1600; }
      else if (del && i <= 0) { del = false; w = (w + 1) % words.length; wait = 250; }
      setTimeout(tick, wait);
    })();
  }

  /* --------------------------------------------------------- command palette */
  let palItems = [], palIndex = 0;

  function commands() {
    const modeCmd = { g: 'Mode', i: '⇄', t: isFs() ? 'Switch to Technical (development spec)' : 'Switch to Functional (functional spec)', run: function () { actions.mode({ dataset: { mode: isFs() ? 'dev' : 'fs' } }); } };
    if (isFs()) {
      return FA.commands({ setStep: setStep, actions: actions, loadState: loadState }).concat([
        modeCmd,
        { g: 'Share', i: '🔗', t: 'Copy share link', run: actions.share },
        { g: 'Drafts', i: '☰', t: 'Saved drafts', run: openDrafts },
        { g: 'Drafts', i: '⬆', t: 'Upload .md file', run: actions.upload },
        { g: 'Info', i: 'ℹ', t: 'Agent workflows (dewa-fs-discovery, dewa-abap, dewa-codereview)', run: actions.agents },
        { g: 'View', i: '◐', t: 'Toggle light / dark theme', run: actions.theme }
      ]);
    }
    const list = [modeCmd,
      { g: 'Navigate', i: '1', t: 'Step 1 · What are you building?', run: function () { setStep(1); } },
      { g: 'Navigate', i: '2', t: 'Step 2 · Requirement details', run: function () { setStep(2); } },
      { g: 'Navigate', i: '3', t: 'Step 3 · SAP objects', run: function () { setStep(3); } },
      { g: 'Navigate', i: '4', t: 'Step 4 · Specify objects', run: function () { setStep(4); } },
      { g: 'Navigate', i: '5', t: 'Step 5 · Review & generate', run: function () { setStep(5); } },
      { g: 'Create', i: '✦', t: 'Generate specification', run: function () { setStep(5); actions.generate(); } },
      { g: 'Create', i: '+', t: 'New requirement', run: actions.new },
      { g: 'Create', i: '⬇', t: 'Download file', run: actions.download },
      { g: 'Create', i: '⧉', t: 'Copy Markdown', run: actions.copy },
      { g: 'Create', i: '›', t: H.isVscode ? 'Open in Copilot Chat (dewa-abap)' : 'Open in VS Code (copy prompt for Copilot Chat)', run: actions.vscode },
      { g: 'Create', i: '✓', t: 'Review the ABAP code (dewa-codereview)', run: actions['vscode-review'] },
      { g: 'Share', i: '🔗', t: 'Copy share link', run: actions.share },
      { g: 'Drafts', i: '☰', t: 'Saved drafts', run: openDrafts },
      { g: 'Drafts', i: '⬆', t: 'Upload .md file', run: actions.upload },
      { g: 'Info', i: 'ℹ', t: 'Agent workflows (dewa-abap, dewa-codereview, dewa-fs-discovery)', run: actions.agents },
      { g: 'View', i: '◐', t: 'Toggle light / dark theme', run: actions.theme }
    ];
    T.examples().forEach(function (e) { list.push({ g: 'Example', i: e.module, t: e.label, run: function () { loadState(T.example(e.id), 'Example loaded'); } }); });
    D.typeKeys(S.get()).forEach(function (k) {
      const on = S.get().types.indexOf(k) >= 0;
      list.push({ g: 'Build', i: '◇', t: (on ? 'Remove ' : 'Add ') + D.types[k].label, run: function () { actions['toggle-type']({ dataset: { type: k } }); } });
    });
    D.objectTypesFor(S.get()).forEach(function (t) { list.push({ g: 'Object', i: '+', t: 'Add object: ' + t, run: function () { setStep(3); addObject(t, 'new'); } }); });
    return list;
  }

  function renderPalette() {
    const q = $('#palette-input').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    palItems = commands().filter(function (c) { return !(H.isVscode && c.run === actions.share); }).filter(function (c) { const h = (c.t + ' ' + c.g).toLowerCase(); return q.every(function (w) { return h.indexOf(w) >= 0; }); }).slice(0, 40);
    palIndex = Math.min(palIndex, Math.max(0, palItems.length - 1));
    $('#palette-list').innerHTML = palItems.length ? palItems.map(function (c, i) {
      return '<li role="option" id="pal-' + i + '" data-pal="' + i + '" aria-selected="' + (i === palIndex) + '"><span class="p-ico" aria-hidden="true">' + esc(c.i) + '</span><span>' + esc(c.t) + '</span><span class="p-group">' + esc(c.g) + '</span></li>';
    }).join('') : '<li class="p-empty">No matching command</li>';
    $('#palette-input').setAttribute('aria-activedescendant', palItems.length ? 'pal-' + palIndex : '');
    const sel = $('#pal-' + palIndex);
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }

  function openPalette() {
    closeDialogs();
    $('#palette-input').value = '';
    palIndex = 0;
    renderPalette();
    openDialog('#palette');
    $('#palette-input').focus();
  }

  function runPalette(i) {
    const c = palItems[i];
    if (!c) return;
    closeDialogs();
    c.run();
  }

  $('#palette-input').addEventListener('input', function () { palIndex = 0; renderPalette(); });
  $('#palette-input').addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown') { e.preventDefault(); palIndex = Math.min(palItems.length - 1, palIndex + 1); renderPalette(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); palIndex = Math.max(0, palIndex - 1); renderPalette(); }
    else if (e.key === 'Enter') { e.preventDefault(); runPalette(palIndex); }
  });
  $('#palette-list').addEventListener('click', function (e) { const li = e.target.closest('[data-pal]'); if (li) runPalette(Number(li.dataset.pal)); });
  $('#palette-list').addEventListener('mousemove', function (e) {
    const li = e.target.closest('[data-pal]');
    if (li && Number(li.dataset.pal) !== palIndex) { palIndex = Number(li.dataset.pal); renderPalette(); }
  });

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); openPalette(); return; }
    if (e.altKey && !ui.generated && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
      e.preventDefault();
      setStep(ui.step + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });

  /* ------------------------------------------------------------------ events */
  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const fn = actions[el.dataset.action];
    if (fn) fn(el, e);
  });

  document.addEventListener('toggle', function (e) {
    const d = e.target;
    if (d.tagName === 'DETAILS' && d.dataset.key) ui.open[d.dataset.key] = d.open;
  }, true);

  document.addEventListener('input', function (e) {
    const t = e.target;
    if (!t.dataset || !t.dataset.bind || t.type === 'radio' || t.tagName === 'SELECT') return;
    S.set(t.dataset.bind, t.value);
    const title = $('[data-title-of="' + t.dataset.bind + '"]');
    if (title) title.textContent = t.value;
    if (t.dataset.nameCheck !== undefined) {
      const o = S.get().objects[Number(t.dataset.nameCheck)];
      const w = $('#nw' + t.dataset.nameCheck);
      if (o && w) w.hidden = !namingWarning(o);
    }
  });

  function uploadFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast('This file is too large for a specification (max 5 MB)'); return; }
    file.text().then(APB.mdImport.read).then(function (r) {
      const what = r.state.kind === 'fs' ? 'Functional specification' : 'Technical specification';
      // the same spec (e.g. sent back approved) replaces its local draft; Undo restores the draft as it was
      const cur = S.get();
      const prev = r.originId ? (cur.id === r.originId ? JSON.parse(JSON.stringify(cur)) : ST.load(r.originId)) : null;
      loadState(r.state, r.mode === 'partial' ? what + ' partly restored from the Markdown – check every step' :
        r.edited ? what + ' restored as generated – manual edits made in the file are not taken over' : what + ' restored from ' + file.name);
      auditAdd('uploaded', { file: file.name, mode: r.mode, approval: APB.gov.status(S.get()).state, replaced: prev ? 'local draft' : '' });
      const st = APB.gov.status(S.get()).state, req = APB.gov.requestOf(S.get()), kind = APB.gov.kindOf(S.get());
      const flash = function () { ui.step = kind === 'functional' ? 3 : 5; ui.generated = false; renderMain(); setTimeout(function () { const c = $('.gov-card'); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'center' }); c.classList.add('gov-flash'); } }, 50); };
      if (prev) {
        toast(what + ' updated from ' + file.name + ' – it replaced your draft of this spec' + (st === 'approved' ? ' (approved ✓)' : ''), 10000, { label: 'Undo', run: function () { loadState(prev, 'Your previous draft is back'); } });
        return;
      }
      if (req && APB.gov.canApprove(kind)) { toast('Approval requested by ' + req.by + ' – review the spec, then approve it', 12000, { label: 'Show approval', run: flash }); return; }
      // an uploaded FS only changes itself; Technical specs created from it offer the update when opened
      const linked = r.state.kind === 'fs' ? APB.specLink.linkedTo(S.get()) : [];
      const changed = linked.filter(function (x) { return x.state === 'changed'; }).length;
      if (linked.length) toast(what + ' restored · ' + linked.length + ' Technical spec' + (linked.length > 1 ? 's were' : ' was') + ' created from it' + (changed ? ' – ' + changed + ' can be updated (step 3)' : ' – up to date'), 8000);
    }).catch(function (err) { toast((err && err.message) || 'The file could not be read', 7000); });
  }

  document.addEventListener('change', function (e) {
    const t = e.target;
    if (t.id === 'md-upload') { uploadFile(t.files && t.files[0]); return; }
    if (!t.dataset) return;
    if (t.dataset.bind && (t.type === 'radio' || t.tagName === 'SELECT')) {
      S.set(t.dataset.bind, t.value);
      if (t.dataset.statusSel !== undefined) t.dataset.status = t.value;
      if (t.hasAttribute('data-rerender')) renderMain();
    } else if (t.dataset.multi) {
      const cur = (S.getPath(S.get(), t.dataset.multi) || []).slice();
      const i = cur.indexOf(t.value);
      if (t.checked && i < 0) cur.push(t.value);
      if (!t.checked && i >= 0) cur.splice(i, 1);
      S.set(t.dataset.multi, cur);
      if (t.hasAttribute('data-rerender')) renderMain();
    } else if (t.dataset.check) {
      S.set(t.dataset.check, t.checked);
      if (t.hasAttribute('data-rerender')) renderMain();
    }
  });

  /* Spreadsheet-like keys in grids: Enter = same column in next row (adds a row at the end). */
  document.addEventListener('keydown', function (e) {
    const t = e.target;
    if (e.key !== 'Enter' || e.shiftKey || !t.closest || t.tagName !== 'INPUT' || t.type !== 'text') return;
    const td = t.closest('.grid td');
    if (!td) return;
    e.preventDefault();
    const tr = td.parentElement;
    const col = Array.prototype.indexOf.call(tr.children, td);
    const next = tr.nextElementSibling;
    if (next) { const el = next.children[col].querySelector('input, select'); if (el) el.focus(); return; }
    const m = /^(.*)\.(\d+)\.([^.]+)$/.exec(t.dataset.bind);
    if (!m) return;
    const n = Number(m[2]) + 1;
    S.update(function (s) { const a = arrayAt(s, m[1]); while (a.length < n + 1) a.push({}); });
    renderMain();
    const el = $('[data-bind="' + m[1] + '.' + n + '.' + m[3] + '"]');
    if (el) el.focus();
  });

  $$('dialog').forEach(function (d) { d.addEventListener('click', function (e) { if (e.target === d) closeDialogs(); }); });

  /* ---------------------------------------------------------------- bootstrap */
  /* Static lists from the config plus, in FS mode, the names found by system discovery (ds-tx, ds-obj). */
  function renderDatalists() {
    const lists = Object.assign({}, D.datalists, APB.discovery.datalists(isFs() ? S.get().discovery : null));
    $('#datalists').innerHTML = Object.keys(lists).map(function (id) {
      return '<datalist id="' + id + '">' + lists[id].map(function (v) {
        return typeof v === 'object' ? '<option value="' + esc(v.v) + '" label="' + esc(v.l) + '">' : '<option value="' + esc(v) + '">';
      }).join('') + '</datalist>';
    }).join('');
  }

  /* Header toggle, hero, preview title and actions follow the mode. */
  let chromeMode = null, devHero = '', devPvActions = '';
  function applyChrome() {
    const mode = isFs() ? 'fs' : 'dev';
    $$('[data-action="mode"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); });
    if (mode === chromeMode) return;
    chromeMode = mode;
    document.body.dataset.kind = mode;
    $('#hero').innerHTML = mode === 'fs' ? FA.hero : devHero;
    $('.pv-actions').innerHTML = mode === 'fs' ? FA.previewActions : devPvActions;
    $('#pv-file').textContent = mode === 'fs' ? FA.fileLabel : 'Business requirement';
    document.title = mode === 'fs' ? 'SAP Functional Specification Builder' : 'SAP Development Specification Builder';
    if (mode === 'dev') $('#designer-count').textContent = D.objectTypes.filter(function (t) { return D.objectDef(t).fields.length; }).length;
    renderDatalists();
  }

  Object.assign(actions, FA.actions);

  /* Shared with js/fs-app.js. */
  APB.ui = {
    ui: ui, esc: esc, toast: toast, nav: nav, stat: stat, statusHtml: statusHtml, detailsAttrs: detailsAttrs,
    fieldsBlock: fieldsBlock, fieldHtml: fieldHtml, renderMain: renderMain, updateSteps: updateSteps, loadState: loadState,
    renderDatalists: renderDatalists, savedMsg: savedMsg,
    // Check & read in SAP for the open Technical spec (used after a hand-off from the FS)
    onReset: onReset, approvalCardHtml: approvalCardHtml, gateGuard: gateGuard, auditAdd: auditAdd,
    startSapCheck: function () { if (!isFs() && APB.devSap.checkTargets(S.get()).length) sapStart('auto'); },
    // FS hand-off: complete the TS with Copilot after the SAP check (afterSap) or right away
    startTsComplete: function (afterSap) { if (isFs()) return; if (afterSap) ui.autoComplete = true; else tsdStart('auto'); }
  };

  async function init() {
    document.body.classList.toggle('host-vscode', H.isVscode);
    ST.setPref('programNames', ''); // the former single "programs" field: its names must not reappear in new specs
    devHero = $('#hero').innerHTML;
    devPvActions = $('.pv-actions').innerHTML.replace('Open in VS Code', VS_LABEL);
    renderDatalists();
    $('#designer-count').textContent = D.objectTypes.filter(function (t) { return D.objectDef(t).fields.length; }).length;
    document.documentElement.dataset.theme = ST.getTheme();
    startRotator();
    let loaded = false;
    try {
      const shared = await X.readShareLink(location.hash);
      if (shared) {
        S.replace(shared);
        ST.save(S.get());
        history.replaceState(null, '', location.pathname + location.search);
        loaded = true;
        setTimeout(function () { toast('Shared specification loaded as a new draft'); }, 300);
      }
    } catch (e) { setTimeout(function () { toast('The share link could not be read'); }, 300); }
    if (!loaded) {
      const d = ST.currentId() && ST.load(ST.currentId());
      if (d) S.replace(d);
    }
    ui.step = 1;
    setTab('edit');
    renderMain();
  }

  init();
})(window.APB = window.APB || {});
