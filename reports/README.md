# Copilot Build Reports

One offline page, `dist/Copilot-Build-Reports.html`, for **every application built with GitHub Copilot** and the DEWA
agents. Each application has three tabs:

1. **Dashboard**:
   - tokens and AIU;
   - consumption by phase and by token type;
   - context growth with the idle gaps;
   - tool calls;
   - insights.
2. **Technical Specification**: the as-built TS.
3. **Build Summary**: what was decided, built, checked and left open.

The page looks like the *DEWA ABAP Agent User Manual*. It needs no internet: charts are inline SVG and everything is
in the one file. You can e-mail it, put it on a share, or print it to PDF (*Print / PDF*).

## Two editions: MORO and DEWA

| Edition | File | Design |
|---|---|---|
| MORO | `Copilot-Build-Reports.html` | Dark MORO cover, lime accents, as in the DEWA ABAP Agent User Manual |
| DEWA | `Copilot-Build-Reports-DEWA.html` | DEWA design spec ([*Skill User Guide – Design Specification*](../docs/design/User_Guide_Design_Spec-DX.md)), see below |

The DEWA edition:
- **Cover:** white cover with the DEWA-green rail (version badge, vertical caption), the DEWA logo and "Dubai Electricity & Water Authority", three pillars, and Document / Released / Classification.
- **Content:** #007560 table headers with white text, mono KPI numbers.
- **PDF:** a header (■ name | version · month), a footer (classification | Page NN / TT) and a **Document Sign-off** page (approvers and revision history from the TS).

Settings: [`brand-dewa.json`](brand-dewa.json), with fields `org`, `chain`, `eyebrow`, `classification` and `version`. The chain contains only the organisation.

`npm run build:reports` writes both pages. **DEWA: Create build report page** asks *Both / DEWA / MORO* and remembers the choice.

## Downloads (PDF and Word)

Every document of every application has a **Download** bar with **PDF** and **Word** buttons: one document at a time,
or all three together. The files are made **in the page when you click**. Nothing is generated in advance, and the
page needs no internet.

| Document | PDF | Word |
|---|---|---|
| Dashboard | `<ID>_Dashboard.pdf` | `<ID>_Dashboard.docx` |
| Technical Specification | `<ID>_Technical_Specification.pdf` | `<ID>_Technical_Specification.docx` |
| Build Summary | `<ID>_Build_Summary.pdf` | `<ID>_Build_Summary.docx` |
| All documents | `<ID>_Copilot_Build_Report.pdf` | `<ID>_Copilot_Build_Report.docx` |

- **Word** uses the DEWA Word format of the Spec Builder (`js/docx.js`):
  - a title page with Document ID / Version / Status / Module / Author / Date, and a table of contents;
  - a header and a "Page X of Y" footer;
  - green table headers;
  - the dashboard charts as pictures.
- **PDF** opens the print dialog with the manual layout: A4, the dark MORO cover, section pills, a running header and
  "Page X of Y". Choose **Save as PDF** as the printer. The file name is already set.

Optional: `npm run build:reports -- --files` also writes all PDF / Word files to `dist/reports/<ID>/`. This needs
Playwright with Chromium (`npx playwright install chromium`).

## Add an application (default format)

After every development, the three files always have the same **default format**. The templates are in
[`reports/templates/`](templates/):

| File | Template | What it holds |
|---|---|---|
| `dashboard.md` | [`dashboard.template.md`](templates/dashboard.template.md) | Measured tokens / AIU, the model, phases, idle gaps, tool calls, checkpoints, efficiency, and the JSON the page reads |
| `ts-asbuilt.md` | [`ts-asbuilt.template.md`](templates/ts-asbuilt.template.md) | The lean as-built TS: 13 sections, plus Appendix A for an interface. No source code and no process tables |
| `build-summary.md` | [`build-summary.template.md`](templates/build-summary.template.md) | Requirement, confirmed decisions, scope, SAP facts, objects, checks, open items |

1. At the end of the development, **in the same Copilot chat**, type **`/dewa-build-report`**.
   - The extension installs this command (`dewa-build-report.prompt.md`) next to the agents.
   - `dewa-abap`, `dewa-abap-change` and `dewa-codereview` offer it when they finish.
   - Copilot writes `<ID>_Token_Consumption_Dashboard.md`, `<ID>_TS_AsBuilt.md` and `<ID>_Build_Summary.md` in the
     template format, using only facts and measured numbers from that session.
2. **One click:** in VS Code run **DEWA: Create build report page** (Ctrl+Shift+P) and pick the three files.
   - It recognises which file is which and proposes the ID from the file names.
   - It stores them in `.dewa/build-reports/<ID>/` of your workspace. In the ADT virtual workspace it uses the
     extension's storage instead.
   - It writes **`Copilot-Build-Reports.html`** with every application you have added. Earlier ones stay in the page.
   - It checks the format against the templates and offers **Open in browser**.
3. In the repository (shared page in `dist/`), you can instead copy the files into `reports/<ID>/` as `dashboard.md`,
   `ts-asbuilt.md` and `build-summary.md`, then run `npm run build:reports`.
   - The build checks the format: a missing section is printed as
     `format: reports/<ID>/ts-asbuilt.md: missing "## 10. Testing"`.
   - `--strict` makes it an error.

To change the format, edit the templates and run `node scripts/build-reports.js --prompt`. That regenerates the
command, and a test fails if you forget.

## Dashboard JSON keys

Only `totals.calls` and `totals.aiu` are required. Every other key is optional: a missing key hides its chart.

```text
project, session_id, model, timezone, window { start, end }
model_info { model, reasoning_effort, assistant, request_multiplier, agent }   ← the Model strip; agent → Portfolio "By agent"
efficiency { aiu_per_sap_object, abap_lines, aiu_per_abap_line, output_tokens_per_abap_line }
human_checkpoints
aiu_rates_per_million { fresh_input, cache_read, cache_write, output }
totals { calls, user_calls, agent_calls, input_tokens, cache_read, cache_write, fresh_input, output_tokens,
         reasoning_tokens, aiu, cache_hit_ratio, peak_context, model_seconds, wall_clock_minutes, avg_ttft_ms,
         tool_calls_started, tool_calls_completed, tool_calls_failed, sap_objects, unit_tests_passed, unit_tests_total }
build_only { phases: "01-07", calls, input_tokens, output_tokens, aiu }
phases [ { id, name, start, end, calls, input, output, cache_read, cache_write, reasoning, aiu, model_sec } ]
aiu_by_token_type { cache_read, cache_write, output, fresh_input }
cache_rewrites_after_idle [ { call, time, reason, tokens, aiu } ]
context_growth [ [call #, input tokens], … ]
tool_groups { sap_read, sap_write, sap_quality, sap_transport, local, human_in_loop, telemetry_orchestration }
tools { <tool name>: calls, … }
days [ { date, label, calls, input, cache_read, cache_write, fresh_input, output, aiu } ]   ← per-day table
pricing { usd_per_aiu, currency, fx, source, source_url, note, avoidable_aiu: [low, high], avoidable_note }
                                    ← Cost card, USD / local columns, Pricing block; amounts = AIU × rate (× fx)
insights [ "…" ]
```

## Files

- `reports/page/`: the page template (`report.html`, `report.css`, `report.js`).
- `scripts/build-reports.js`: bundles the page and every `reports/<ID>/` folder into the one HTML file.
- `vscode-extension-addon/src/reportPage.js`: the shared core (cases, format check, page); `buildReportCommand.js` is the one-click command.
- `tests/e2e/reports.test.js`: checks the page.
