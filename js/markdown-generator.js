/* Turns the specification model into Markdown. Output "profiles" decide the
   filename and the closing instruction block; only GitHub Copilot exists today. */
(function (APB) {
  'use strict';
  const D = APB.defs;
  const C = APB.completeness;
  const V = APB.validation;
  const TBC = C.TBC;

  const DDIC = ['Domain', 'Data Element', 'Structure', 'Table Type', 'Table', 'Search Help', 'Lock Object'];
  const ABAP = ['Report', 'Class', 'Interface', 'Function Module', 'RFC', 'BAdI / Enhancement', 'RAP', 'CDS'];

  /* ---------- output profiles ---------- */
  const profiles = {
    copilot: {
      id: 'copilot',
      label: 'GitHub Copilot',
      instructionsTitle: 'Copilot Development Instructions',
      instructions: function (s) {
        const qa = s.quality;
        const built = s.objects.filter(D.hasBuilder);
        const has = function (list) { return built.some(function (o) { return list.indexOf(o.type) >= 0; }); };
        const any = function (list) { return s.objects.some(function (o) { return list.indexOf(o.type) >= 0 && o.status !== 'existing'; }); };
        const hasAc = s.acceptance.some(function (a) { return a.text.trim(); });
        const bapi = built.some(function (o) { return o.detail && o.detail.bapiReturn; });
        const gate = APB.gov ? APB.gov.status(s).state : 'approved';
        return [
          gate !== 'approved' && 'STOP: this specification is ' + (gate === 'changed' ? 'changed after its approval' : 'not approved') + ' (see Approval & Audit Trail). Do not create, change or activate any object; ask for the approval of the technical specification first.',
          'Read this entire specification.',
          'Inspect the existing project/repository before writing code.',
          'Reuse existing SAP objects (listed here or found in the repository/system). Do not create duplicate functionality.',
          'Do not invent SAP objects, tables, fields, APIs, CDS views, classes, function modules, workflows, authorization objects, or business rules.',
          s.objects.some(function (o) { return o.status === 'change' && o.type !== 'Fiori/UI5'; }) && 'Objects under "Existing Objects to Change" are changed with the dewa-abap-change agent, one at a time: read the current source, show the diff and the impact (where-used), and write only after the developer types CONFIRM CHANGE; keep everything else as is, keep signatures compatible, never modify SAP standard.' + (s.objects.some(function (o) { return o.status === 'new'; }) ? ' Build the new objects first (dewa-abap).' : ''),
          s.objects.some(function (o) { return o.type === 'Fiori/UI5' && (o.status === 'new' || o.status === 'change'); }) && 'Fiori/UI5 apps are built with the dewa-fiori agent after the backend service is activated and published: verify the service in SAP and use only what its metadata contains (no invented entities, fields or actions), generate and change the app with the SAP Fiori MCP tools (floorplan, pages, building blocks), keep UI annotations in the backend metadata extension, never edit metadata.xml, run manifest validation, the UI5 linter and the build before reporting, and deploy to the ABAP repository only after CONFIRM DEPLOY.',
          s.sapCheck && 'Current State in SAP was read from the system (read-only): build on it, and re-read an object only when you need more than it shows.',
          (s.origin && s.origin.copilot && s.origin.copilot.length) && 'Some design values were proposed by Copilot and accepted by the developer (see Design Sources). Values marked ' + TBC + ' are NOT confirmed: check them in the system (read-only) or ask – never replace them with an invented table, field or object.',
          'Anything unknown is marked ' + TBC + ': inspect the repository/system where possible, otherwise ask for clarification instead of inventing an implementation.',
          built.length && 'Implement names, signatures, typing, keys and exceptions exactly as given in Technical Design; report any deviation.',
          has(DDIC) && 'Create dictionary objects in dependency order (domain → data element → structure / table type → table) and activate them before use.',
          any(ABAP) && 'Use the customer namespace (Z/Y or registered /NAMESPACE/) and the specified naming conventions; follow the Clean ABAP style guide.',
          qa.cleanCore !== 'no' && 'Follow SAP Clean Core principles: prefer released APIs, CDS views, BAPIs and extension points over modifications.',
          any(ABAP) && 'Use modern ABAP syntax (inline declarations, constructor expressions, ABAP SQL with host variables) where the release allows.',
          has(['RAP']) && 'Follow the RAP model: behavior definition and behavior pool as specified; change BO data only through EML.'
        ].concat(APB.rap.instructions(s)).concat([
          has(['CDS']) && 'Use CDS view entities and provide access control (DCL) where authorization checks are specified.',
          has(['CAPM']) && 'Follow CAP project conventions (db/, srv/, app/); put custom logic in event handlers.',
          bapi && 'Return all messages in RETURN (BAPIRET2); do not send dialog messages (MESSAGE … TYPE E/A) from RFC-enabled modules.',
          qa.authorization !== 'no' && 'Implement authorization checks where required and never bypass SAP security.',
          'Implement proper exception handling and avoid inefficient data access (no SELECT in loops, select only needed fields).',
          'Keep business logic testable and create appropriate tests (ABAP Unit where applicable).',
          'Identify assumptions instead of silently guessing.',
          hasAc ? 'Validate the implementation against the acceptance criteria.' : 'Validate the implementation against the requirement.'
        ]).filter(Boolean);
      },
      closing: 'Implement incrementally and explain significant assumptions or deviations.'
    },
    /* non-SAP platform (generic TS): GitHub Copilot agent mode in the project repository */
    generic: {
      id: 'generic',
      label: 'GitHub Copilot (agent mode)',
      instructionsTitle: 'Copilot Development Instructions',
      instructions: function (s) {
        const qa = s.quality;
        const built = s.objects.filter(D.hasBuilder);
        const hasAc = s.acceptance.some(function (a) { return a.text.trim(); });
        const gate = APB.gov ? APB.gov.status(s).state : 'approved';
        const types = built.map(function (o) { return o.type; });
        return [
          gate !== 'approved' && 'STOP: this specification is ' + (gate === 'changed' ? 'changed after its approval' : 'not approved') + ' (see Approval & Audit Trail). Do not create or change any code; ask for the approval of the technical specification first.',
          'Read this entire specification.',
          'Inspect the existing repository first and follow its architecture, conventions, libraries and folder structure' + (s.stack ? ' (tech stack: ' + s.stack + ')' : '') + '.',
          'Do not invent endpoints, tables, columns, entities, connectors, integrations, roles or business rules beyond this specification. Anything unknown is marked ' + TBC + ': check the repository, otherwise ask – never replace it with an invented name.',
          'Work one component at a time: show the plan (files to create or change) first, then implement it.',
          built.length && 'Implement names, routes, request / response fields, columns and mappings exactly as given in Technical Design; report any deviation.',
          (s.origin && s.origin.copilot && s.origin.copilot.length) && 'Some design values were proposed by Copilot and accepted by the developer (see Design Sources); values marked ' + TBC + ' are not confirmed.',
          'Security: validate all input on the server, use parameterised queries / the ORM (no string-built SQL), encode output, keep secrets out of code and configuration (use the platform\'s secret store), log without personal data.',
          qa.authorization !== 'no' ? 'Implement the authorization exactly as specified (roles / scopes) and enforce it on the server, not only in the UI.' : 'No authorization requirement is specified – do not add roles; ask if the component exposes data that needs protection.',
          types.indexOf('API Endpoint') >= 0 && 'APIs: return the specified status codes, validate the request, page large results, and document the endpoint (OpenAPI).',
          (types.indexOf('Data Entity') >= 0 || types.indexOf('Dataverse Table') >= 0) && 'Data model: create the tables / columns through migrations in dependency order; add the indexes and relations given.',
          (types.indexOf('Power App') >= 0 || types.indexOf('Power Automate Flow') >= 0) && 'Power Platform: use solutions, connection references and environment variables (no hard-coded connections); respect delegation limits; handle errors in flows with scopes and retries.',
          types.indexOf('Integration Flow') >= 0 && 'Integrations: implement the mapping as specified, make processing idempotent, retry transient errors, route failures to a dead-letter / error handling, and add monitoring.',
          'Write automated tests for every acceptance criterion and the main error paths.',
          'Identify assumptions instead of silently guessing.',
          hasAc ? 'Validate the implementation against the acceptance criteria.' : 'Validate the implementation against the requirement.'
        ].filter(Boolean);
      },
      closing: 'Implement incrementally and explain significant assumptions or deviations.'
    }
  };

  /* ---------- helpers ---------- */
  function clean(v) { return String(v == null ? '' : v).replace(/\s*\n\s*/g, '; ').replace(/\|/g, '\\|').trim(); }
  function cell(v) { return clean(v) || TBC; }
  function purposeCell(v) { return clean(v) || '–'; }

  function table(headers, rows) {
    const out = ['| ' + headers.join(' | ') + ' |', '|' + headers.map(function () { return '---'; }).join('|') + '|'];
    rows.forEach(function (r) { out.push('| ' + r.join(' | ') + ' |'); });
    return out.join('\n');
  }

  function splitLines(v) {
    return String(v || '').split(/\r?\n/).map(function (l) { return l.trim().replace(/^[-*•]\s+/, ''); }).filter(Boolean);
  }

  /* Simple (non-grid) value → { text } | { lines } | null */
  function simpleValue(field, v) {
    switch (field.kind) {
      case 'lines':
      case 'textarea': {
        const lines = splitLines(v);
        if (!lines.length) return null;
        return lines.length === 1 ? { text: lines[0] } : { lines: lines };
      }
      case 'multicheck':
        return Array.isArray(v) && v.length ? { text: v.map(function (x) { return D.optionLabel(field, x); }).join(', ') } : null;
      case 'radio':
      case 'select':
        return v ? { text: v === 'tbc' ? TBC : D.optionLabel(field, v) } : null;
      case 'check':
        return v === true ? { text: 'Yes' } : null;
      default: {
        const t = String(v == null ? '' : v).trim();
        return t ? { text: t } : null;
      }
    }
  }

  function bullet(label, val) {
    const sep = /[?:)]$/.test(label) ? '' : ':';
    if (val.lines) return '- **' + label + '**' + sep + '\n' + val.lines.map(function (l) { return /^\d+[.)]\s/.test(l) ? '  ' + l.replace(/^(\d+)\)/, '$1.') : '  - ' + l; }).join('\n');
    return '- **' + label + '**' + sep + ' ' + val.text;
  }

  function gridMd(field, rows) {
    rows = (rows || []).filter(V.isFilled);
    if (!rows.length) return '';
    const cols = field.columns.filter(function (c) { return rows.some(function (r) { return V.isFilled(r[c.id]); }); });
    return table(cols.map(function (c) { return c.label; }), rows.map(function (r) {
      return cols.map(function (c) {
        const v = r[c.id];
        if (c.kind === 'check') return v ? 'X' : '';
        if (c.kind === 'select') return clean(v ? D.optionLabel(c, v) : '');
        return clean(v);
      });
    }));
  }

  /* Render a list of fields into Markdown blocks (bullets, tables, sub-headings). */
  function renderFields(fields, values, level, suffix) {
    values = values || {};
    const blocks = [];
    let bullets = [];
    function flush() { if (bullets.length) { blocks.push(bullets.join('\n')); bullets = []; } }
    fields.forEach(function (f) {
      if (!D.isVisible(f, values)) return;
      const v = values[f.id];
      const label = f.label + (suffix || '');
      if (f.kind === 'grid') {
        const t = gridMd(f, v);
        if (t) { flush(); blocks.push('**' + label + '**\n\n' + t); }
      } else if (f.kind === 'records') {
        const recs = (Array.isArray(v) ? v : []).filter(V.isFilled);
        if (!recs.length) return;
        flush();
        recs.forEach(function (r, i) {
          const title = (r[f.titleField] || '').trim() || TBC;
          const body = renderFields(f.fields.filter(function (x) { return x.id !== f.titleField; }), r, level + 1);
          blocks.push('#'.repeat(level) + ' ' + f.itemLabel + ' ' + (i + 1) + ': ' + title + (body ? '\n\n' + body : ''));
        });
      } else {
        const val = simpleValue(f, v);
        if (val) bullets.push(bullet(label, val));
      }
    });
    flush();
    return blocks.join('\n\n');
  }

  function commonSection(s, section) {
    if (s.platform === 'generic') return renderFields(D.qualityFor(s).filter(function (f) { return f.section === section && f.id !== 'testScenarios'; }), s.quality, 4);
    return renderFields(D.quality.filter(function (f) { return f.section === section && f.id !== 'testScenarios'; }), s.quality, 4);
  }

  function objectRows(list, withUsed) {
    return list.map(function (o) {
      const r = [cell(o.type), cell(o.name), purposeCell(o.purpose)];
      if (withUsed) r.push(purposeCell(o.detail && o.detail.used));
      return r;
    });
  }

  function objectTable(list, nameLabel) {
    const withUsed = list.some(function (o) { return o.detail && V.isFilled(o.detail.used); });
    return table(['Type', nameLabel, 'Purpose'].concat(withUsed ? ['What is used'] : []), objectRows(list, withUsed));
  }

  /* Technical design: one sub-section per new / changed object with a builder. */
  function technicalDesign(s) {
    return s.objects.filter(D.hasBuilder).map(function (o) {
      const def = D.objectDef(o.type);
      const head = '### ' + o.type + ' ' + (o.name.trim() || TBC) + ' (' + (o.status === 'change' ? 'change' : 'new') + (def.tcode ? ' · ' + def.tcode : '') + ')';
      const intro = [];
      if (o.purpose.trim()) intro.push('_' + o.purpose.trim() + '_');
      if (o.status === 'change') intro.push('Only the changes are described below; keep everything else as is.');
      // draft tables are generated from the behavior definition – no hand-written field list
      if (APB.rap.isDraftTable(s, o)) return [head].concat(intro).concat(['- Draft table: generate it from the behavior definition (ADT quick fix on `draft table`), or one field per CDS element name plus `"%admin" : include sych_bdl_draft_admin_inc;`. See RAP Implementation Blueprint.']).join('\n\n');
      const body = renderFields(def.fields, o.detail, 4);
      return [head].concat(intro).concat([body || '- ' + TBC + ' Technical details not provided.']).join('\n\n');
    }).join('\n\n');
  }

  /* Where the design comes from: the FS (fixed mapping), the SAP check (read-only facts), Copilot (reviewed proposals). */
  function designSources(s) {
    const rows = [];
    if (s.origin && s.origin.fsText) rows.push(['Functional specification', 'Requirement, rules, acceptance criteria, tests and the object list; selection screen / output / parameters from the FS data requirements ("Used for"); authorization ' + (s.quality.authorization === 'no' ? 'No (no roles or authorization objects in the FS)' : 'from the FS roles')]);
    if (s.sapCheck) rows.push(['SAP system (read-only)', 'Reference check of ' + s.sapCheck.results.length + ' name' + (s.sapCheck.results.length === 1 ? '' : 's') + (s.sapCheck.at ? ' on ' + new Date(s.sapCheck.at).toISOString().slice(0, 10) : '') + (s.objects.some(function (o) { return o.sap; }) ? '; current state of the existing objects' : '')]);
    const cp = (s.origin && s.origin.copilot) || [];
    if (cp.length) rows.push(['Copilot proposal (reviewed by the developer)', cp.slice(0, 40).join(', ') + (cp.length > 40 ? ' …' : '')]);
    if (!rows.length) return '';
    return table(['Source', 'What'], rows.map(function (r) { return [cell(r[0]), cell(r[1])]; })) +
      '\n\nAnything marked ' + TBC + ' was not found in these sources: confirm it before implementing it.';
  }

  /* One object as it is today in SAP (o.sap); head = with its ### heading. */
  function sapObjectMd(o, head) {
    const def = D.objectDef(o.sap.type || o.type);
    const parts = head ? ['### ' + (o.sap.type || o.type) + ' ' + o.name.trim().toUpperCase() + ' (' + D.statusLabel(o.status).toLowerCase() + ', as it is today)'] : [];
    if (o.sap.summary) parts.push(o.sap.summary);
    const body = renderFields(def.fields, o.sap.detail || {}, 4);
    if (body) parts.push(body);
    const rel = [];
    if (o.sap.uses && o.sap.uses.length) rel.push('- **Uses:** ' + o.sap.uses.map(function (n) { return '`' + n + '`'; }).join(', '));
    if (o.sap.usedBy && o.sap.usedBy.length) rel.push('- **Used by:** ' + o.sap.usedBy.map(function (n) { return '`' + n + '`'; }).join(', '));
    if (rel.length) parts.push(rel.join('\n'));
    return parts.join('\n\n');
  }

  /* Reference check and current state read from SAP ("Check & read in SAP", dev-sap.js). Facts only, read-only. */
  function sapState(s) {
    const blocks = [];
    const chk = s.sapCheck;
    if (chk && chk.results && chk.results.length) {
      const when = chk.at ? new Date(chk.at).toISOString().slice(0, 10) : '';
      const rows = s.objects.filter(function (o) { return o.name.trim(); }).map(function (o) {
        const b = APB.devSap.badge(s, o);
        return [cell(o.type), cell(o.name.trim()), cell(D.statusLabel(o.status)), cell(b ? b.text : '– not checked')];
      });
      blocks.push('Checked in SAP' + (chk.system ? ' (system ' + clean(chk.system) + ')' : '') + (when ? ' on ' + when : '') + ', read-only.\n\n' + table(['Type', 'Name', 'Status', 'In SAP'], rows));
    }
    s.objects.filter(function (o) { return o.sap && o.name.trim(); }).forEach(function (o) { blocks.push(sapObjectMd(o, true)); });
    return blocks.join('\n\n');
  }

  /* "When X, Then Y" → structured Given/When/Then. Nothing is invented: missing parts are omitted. */
  function acceptanceBlock(a, i) {
    const text = a.text.trim().replace(/\s+/g, ' ');
    const m = /^(?:given\s+(.*?),\s*)?(?:when\s+(.*?),\s*)(?:then\s+)?(.+)$/i.exec(text);
    const lines = ['**AC-' + (i + 1) + '**'];
    if (m) {
      if (m[1]) lines.push('- **Given** ' + m[1]);
      lines.push('- **When** ' + m[2]);
      lines.push('- **Then** ' + m[3].replace(/\.$/, ''));
    } else {
      lines.push('- **Then** ' + text.replace(/\.$/, '').replace(/^then\s+/i, ''));
    }
    return lines.join('\n');
  }

  function testCases(s) {
    const rows = splitLines(s.quality.testScenarios).map(function (l) {
      const p = l.split(/\s*(?:=>|->)\s*/);
      return { scenario: p[0], expected: p.slice(1).join(' → ') };
    });
    if (!rows.length) return '';
    const withExpected = rows.some(function (r) { return r.expected; });
    return withExpected
      ? table(['ID', 'Scenario', 'Expected result'], rows.map(function (r, i) { return ['TC-' + (i + 1), cell(r.scenario), r.expected ? cell(r.expected) : '–']; }))
      : table(['ID', 'Scenario'], rows.map(function (r, i) { return ['TC-' + (i + 1), cell(r.scenario)]; }));
  }

  /* ---------- document ---------- */
  function build(s, profileId) {
    const profile = profiles[profileId || (s.platform === 'generic' ? 'generic' : 'copilot')];
    const sections = [];
    function add(title, body) { if (body && body.trim()) sections.push({ title: title, body: body.trim() }); }

    add('Requirement', s.requirement.text);
    add('Development Object', s.types.map(function (t) { return '- ' + D.types[t].label; }).join('\n'));

    const obj = [];
    if (s.requirement.objective.trim()) obj.push(s.requirement.objective.trim());
    if (s.requirement.users.trim()) obj.push('- **Users / Role**: ' + s.requirement.users.trim());
    add('Business Objective', obj.join('\n\n'));
    // TO-BE process from the functional spec: swimlanes (js/flow-diagram.js) and the step table
    const toBe = (s.processToBe || []).filter(function (r) { return r && (r.step || '').trim(); });
    if (toBe.length) {
      const CH = { unchanged: 'Unchanged', changed: 'Changed', new: 'New', automated: 'Automated' };
      add('Business Process (TO-BE)', [APB.flow ? APB.flow.markdown(APB.flow.steps(toBe, 'toBe'), 'toBe') : '',
        table(['#', 'Step', 'Role', 'Transaction / app', 'Change'], toBe.map(function (r, i) { return [String(i + 1), cell(r.step), cell(r.role || '–'), cell(r.tx || '–'), CH[r.change] || '–']; }))].filter(Boolean).join('\n\n'));
    }

    const by = function (st) { return s.objects.filter(function (o) { return o.status === st; }); };
    let ex = by('existing').length ? objectTable(by('existing'), 'Name') : '';
    if (by('tbc').length) ex += (ex ? '\n\n' : '') + '**Existence to be confirmed** (check the system before reusing or creating):\n\n' + objectTable(by('tbc'), 'Name');
    add('Existing Objects (reuse)', ex);
    add('Existing Objects to Change', by('change').length ? objectTable(by('change'), 'Name') : '');
    add('New Objects', by('new').length ? objectTable(by('new'), 'Proposed name') : '');

    add('Current State in SAP (read-only)', APB.devSap ? sapState(s) : '');

    if (s.objects.length) {
      const tree = C.treeToText(C.buildTree(s), function (o) { return C.objectLabel(o) + ' [' + D.statusLabel(o.status).toLowerCase() + ']'; });
      add('Dependencies', '```text\n' + tree + '\n```');
    }

    add('Technical Design', technicalDesign(s));
    add('RAP Implementation Blueprint', APB.rap.markdown(s));

    const rules = s.rules.filter(function (r) { return r.condition.trim() || r.behavior.trim(); });
    add('Business Rules', rules.length ? table(['ID', 'Condition', 'Expected behavior'], rules.map(function (r, i) { return ['BR-' + (i + 1), cell(r.condition), cell(r.behavior)]; })) : '');

    add('Output', s.requirement.expectedOutput.trim() ? '- **Expected output**: ' + clean(s.requirement.expectedOutput).replace(/\\\|/g, '|') : '');
    add('Authorization', commonSection(s, 'security'));
    add('Performance', commonSection(s, 'performance'));

    const tests = commonSection(s, 'testing');
    const cases = testCases(s);
    add('Testing', [tests, cases].filter(Boolean).join('\n\n'));

    const acc = s.acceptance.filter(function (a) { return a.text.trim(); });
    add('Acceptance Criteria', acc.map(acceptanceBlock).join('\n\n'));

    let cc = commonSection(s, 'cleancore');
    if (cc && s.quality.cleanCore !== 'no') cc += '\n- Prefer released SAP APIs, CDS views and extension points.';
    add('Clean Core', cc);

    add('Assumptions', splitLines(s.assumptions).map(function (a) { return '- ' + a; }).join('\n'));
    add('Design Sources', designSources(s));
    add('Open Questions', C.openQuestions(s).map(function (x, i) { return (i + 1) + '. ' + TBC + ' ' + x; }).join('\n'));

    const dod = s.dod.filter(function (d) { return d.on && d.text.trim(); });
    add('Definition of Done', dod.map(function (d) { return '- [ ] ' + d.text.trim(); }).join('\n'));

    // gate G2 and the audit trail (governance.js): dewa-abap builds from approved specifications only
    if (APB.gov) add('Approval & Audit Trail', [APB.gov.approvalMd(s), (s.audit || []).length ? APB.gov.audit.md(s) : ''].filter(Boolean).join('\n\n'));

    add(profile.instructionsTitle, 'Before implementing:\n\n' + profile.instructions(s).map(function (t, i) { return (i + 1) + '. ' + t; }).join('\n') + '\n\n' + profile.closing);

    const lines = [s.platform === 'generic' ? '# Development Specification' : '# SAP Development Specification', ''];
    if (s.project.name.trim()) lines.push('**Project:** ' + s.project.name.trim(), '');
    sections.forEach(function (sec, i) { lines.push('## ' + (i + 1) + '. ' + sec.title, '', sec.body, ''); });
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
  }

  function slug(v) { return String(v || '').trim().replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, ''); }

  /* The downloaded specification always has the same, predictable name. */
  function filename() { return 'BUSINESS_REQUIREMENTS.md'; } // the name dewa-abap reads as its requirement source

  /* What gets pasted into Copilot Chat: a one-line instruction followed by the full specification. */
  /* Which agents a Technical spec needs: new backend objects → dewa-abap, existing backend objects to change →
     dewa-abap-change, Fiori/UI5 apps (new or change) → dewa-fiori, after the backend. */
  function isUi(o) { return o.type === 'Fiori/UI5'; }
  function handoff(s) {
    // non-SAP: the whole spec goes to Copilot's built-in agent mode (the DEWA agents are SAP-specific)
    if (s.platform === 'generic') return { hasNew: false, hasChange: false, hasFiori: false, generic: true, agents: ['agent'] };
    const objs = (s.objects || []).filter(function (o) { return (o.name || '').trim() || o.type; });
    const backend = objs.filter(function (o) { return !isUi(o); });
    const hasFiori = objs.some(function (o) { return isUi(o) && (o.status === 'new' || o.status === 'change'); });
    const hasChange = backend.some(function (o) { return o.status === 'change'; });
    const hasNew = backend.some(function (o) { return o.status === 'new'; }) || (!hasChange && !hasFiori);
    return { hasNew: hasNew, hasChange: hasChange, hasFiori: hasFiori, hasBackend: backend.length > 0,
      agents: [hasNew && 'dewa-abap', hasChange && 'dewa-abap-change', hasFiori && 'dewa-fiori'].filter(Boolean) };
  }
  const CHANGE_MARKER = 'DEWA-ABAP-CHANGE v1';
  const FIORI_MARKER = 'DEWA-FIORI v1';
  const FIORI_REVIEW_MARKER = 'DEWA-FIORI-REVIEW v1';
  const CODEREVIEW_MARKER = 'DEWA-CODEREVIEW v1';
  const GENERIC_MARKER = 'DEWA-GENERIC v1';

  /* mode: undefined (whole spec) | 'new' (dewa-abap: new objects only) | 'change' (dewa-abap-change: changed objects only) */
  function chatPrompt(s, mode) {
    if (s.platform === 'generic') {
      return GENERIC_MARKER + '\nImplement the technical specification below in this repository' + (s.stack ? ' (' + s.stack + ')' : '') + '. Follow its "Copilot Development Instructions": inspect the repository first, work one component at a time and show the plan before writing code, ' +
        'use only the names in the specification and ask me before guessing anything marked ' + TBC + '.\n\n' + build(s);
    }
    const noUi = handoff(s).hasFiori ? ' Do not build or change the Fiori/UI5 apps – they are built afterwards with dewa-fiori.' : '';
    if (mode === 'review') {
      return CODEREVIEW_MARKER + '\nReview the ABAP / CDS / RAP / CAP backend objects of the development specification below – not the Fiori/UI5 apps – one object at a time, ' +
        'and check each object against the specification. Run the tool checks first (syntax check, ATC, ABAP Unit, where-used), then the full check catalogue: ' +
        'security (SQL and code injection, authorization, secrets, personal data), performance, DEWA naming and modern ABAP, Clean Core / tier, RAP and tests. ' +
        'Give evidence (object:line or tool output) for every finding. Do not change any object during the review; fix only the findings I accept, after CONFIRM FIX, ' +
        'never auto-fix security findings, and stop at CONFIRM REVIEW.\n\n' + build(s);
    }
    if (mode === 'fiori-review') {
      return FIORI_REVIEW_MARKER + '\nReview the Fiori/UI5 apps of the development specification below – only the objects of type Fiori/UI5, one app at a time – ' +
        'and check each app against the specification. Run the tool checks first (UI5 linter, manifest validation, Fiori ESLint, npm audit, build), then the full ' +
        'check catalogue: security (XSS, injection, CSRF, secrets, CSP, dependencies, backend authorization), SAP standards and Fiori guidelines, accessibility, ' +
        'i18n, performance and tests. Give evidence (file:line or tool output) for every finding. Do not change any file during the review; fix only the findings ' +
        'I accept, after CONFIRM FIX.\n\n' + build(s);
    }
    if (mode === 'fiori') {
      return FIORI_MARKER + '\nBuild the Fiori/UI5 apps of the development specification below – only the objects of type Fiori/UI5, one app at a time. ' +
        'Follow its "Copilot Development Instructions" section. Check the OData service in SAP first (read-only) and use only entity sets, fields, ' +
        'navigations and actions that exist in its metadata; list anything missing as a backend gap instead of inventing it. Generate and change the app ' +
        'with the SAP Fiori MCP tools, validate, lint and build before you report, wait for CONFIRM CHANGE before changing an existing app and for ' +
        'CONFIRM DEPLOY before deploying; ask me before guessing anything marked ' + TBC + '.\n\n' + build(s);
    }
    if (mode === 'change') {
      return CHANGE_MARKER + '\nChange the existing SAP objects of the development specification below – only those listed under ' +
        '"Existing Objects to Change", one object at a time. Follow its "Copilot Development Instructions" section; show the diff and the impact ' +
        'and wait for CONFIRM CHANGE before every write; ask me before guessing anything marked ' + TBC + '.' + noUi + '\n\n' + build(s);
    }
    return 'Implement the SAP development specification below. Follow its "Copilot Development Instructions" section, ' +
      'reuse the listed existing objects, and ask me before guessing anything marked ' + TBC + '.' +
      (mode === 'new' && handoff(s).hasChange ? ' Build only the NEW objects; the objects under "Existing Objects to Change" are changed afterwards with dewa-abap-change – do not modify them.' : '') +
      noUi + '\n\n' + build(s);
  }

  /* ---------- lightweight Markdown → HTML for the preview ---------- */
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function inline(t) {
    return esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1<em>$2</em>')
      .replace(/\\\|/g, '|')
      .replace(/\[TO BE CONFIRMED\]/g, '<mark>[TO BE CONFIRMED]</mark>');
  }

  function tableCells(line) {
    return line.replace(/^\|/, '').replace(/\|\s*$/, '').split(/(?<!\\)\|/).map(function (c) { return c.trim(); });
  }

  function toHtml(md) {
    const lines = md.split('\n');
    const html = [];
    let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^```/.test(l)) {
        const buf = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
        i++;
        // a process flow written by the builder: drawn as swimlanes (js/flow-diagram.js)
        const fl = /^```mermaid/.test(l) && APB.flow ? APB.flow.fromBlock(buf) : null;
        if (fl) html.push('<figure class="flow-diagram">' + APB.flow.svg(fl.steps, fl.kind) + '</figure>');
        else html.push('<pre><code>' + esc(buf.join('\n')) + '</code></pre>');
      } else if (/^#{1,6}\s/.test(l)) {
        const lvl = Math.min(/^#+/.exec(l)[0].length, 6);
        html.push('<h' + lvl + '>' + inline(l.replace(/^#+\s+/, '')) + '</h' + lvl + '>');
        i++;
      } else if (/^\|/.test(l) && /^\|\s*:?-{2,}/.test(lines[i + 1] || '')) {
        const head = tableCells(l);
        i += 2;
        const rows = [];
        while (i < lines.length && /^\|/.test(lines[i])) rows.push(tableCells(lines[i++]));
        html.push('<div class="table-wrap"><table><thead><tr>' + head.map(function (h) { return '<th>' + inline(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>');
      } else if (/^\s*([-*]|\d+\.)\s/.test(l)) {
        const ordered = /^\d+\./.test(l);
        const items = [];
        while (i < lines.length && /^\s*([-*]|\d+\.)\s/.test(lines[i])) {
          const m = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
          if (m[1].length >= 2 && items.length) items[items.length - 1].sub.push(m[2]); else items.push({ text: m[2], sub: [] });
          i++;
        }
        const tag = ordered ? 'ol' : 'ul';
        html.push('<' + tag + '>' + items.map(function (it) {
          const cb = /^\[( |x)\]\s/.exec(it.text);
          const label = cb ? '<span class="cb" aria-hidden="true">☐</span> ' + inline(it.text.slice(4)) : inline(it.text);
          return '<li>' + label + (it.sub.length ? '<ul>' + it.sub.map(function (x) { return '<li>' + inline(x) + '</li>'; }).join('') + '</ul>' : '') + '</li>';
        }).join('') + '</' + tag + '>');
      } else if (/^\s*$/.test(l)) {
        i++;
      } else {
        const buf = [];
        while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|\||\s*([-*]|\d+\.)\s)/.test(lines[i])) buf.push(lines[i++]);
        if (!buf.length) buf.push(lines[i++]);
        html.push('<p>' + buf.map(inline).join('<br>') + '</p>');
      }
    }
    return html.join('\n');
  }

  APB.markdown = {
    build: build, sapObjectMd: sapObjectMd, filename: filename, chatPrompt: chatPrompt, handoff: handoff, CHANGE_MARKER: CHANGE_MARKER, FIORI_MARKER: FIORI_MARKER, FIORI_REVIEW_MARKER: FIORI_REVIEW_MARKER, GENERIC_MARKER: GENERIC_MARKER, toHtml: toHtml, profiles: profiles,
    // shared with the functional-spec generator (fs-generator.js)
    helpers: { table: table, gridMd: gridMd, renderFields: renderFields, clean: clean, cell: cell, splitLines: splitLines, slug: slug }
  };
})(window.APB = window.APB || {});
