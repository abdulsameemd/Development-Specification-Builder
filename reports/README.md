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

## Downloads (PDF and Word)

Every document of every application can be downloaded from the page as **PDF** or **Word**, one document at a time or all three together:

| Document | PDF | Word |
|---|---|---|
| Dashboard | `<ID>_Dashboard.pdf` | `<ID>_Dashboard.docx` |
| Technical Specification | `<ID>_Technical_Specification.pdf` | `<ID>_Technical_Specification.docx` |
| Build Summary | `<ID>_Build_Summary.pdf` | `<ID>_Build_Summary.docx` |
| All documents | `<ID>_Copilot_Build_Report.pdf` | `<ID>_Copilot_Build_Report.docx` |

- **PDF** follows the manual's layout:
  - A4, with the dark MORO cover as page 1;
  - section pills and green table headers;
  - a running header (`<ID> · document · title`) and the footer "MORO HUB · Digital DEWA · SAP Centre of Excellence" / "Page X of Y";
  - code wraps instead of being cut off; source appendices are printed in full.
- **Word** uses the DEWA Word format of the Spec Builder:
  - a title page with Document ID / Version / Status / Module / Author / Date, and a table of contents;
  - a header and a "Page X of Y" footer;
  - green table headers;
  - the dashboard charts as pictures.

The build writes the same files to `dist/reports/<ID>/` and embeds them in the page. The build makes them with Playwright, so on a new machine run `npm install` and `npx playwright install chromium` once. Without Playwright the page is built without downloads, and the page says so. `npm run build:reports -- --no-files` skips them on purpose.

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
2. Copy them into `reports/<ID>/` as `dashboard.md`, `ts-asbuilt.md` and `build-summary.md`. You can add a
   `report.json` for the cover: `{ "title", "module", "date", "developer", "system", "status", "chips": [] }`.
3. Run `npm run build:reports`. This builds the page and the PDF / Word downloads, and checks the format: a missing
   or renamed section is printed as `format: reports/<ID>/ts-asbuilt.md: missing "## 10. Testing"`. Use `--strict`
   to make that an error.

To change the format, edit the templates and run `node scripts/build-reports.js --prompt`. That regenerates the
command, and a test fails if you forget.

## Dashboard JSON keys

Only `totals.calls` and `totals.aiu` are required. Every other key is optional: a missing key hides its chart.

```text
project, session_id, model, timezone, window { start, end }
model_info { model, reasoning_effort, assistant, request_multiplier }      ← shown as the Model strip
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
insights [ "…" ]
```

## Files

- `reports/page/`: the page template (`report.html`, `report.css`, `report.js`).
- `scripts/build-reports.js`: bundles the template and every `reports/<ID>/` folder into the one HTML file.
- `tests/e2e/reports.test.js`: checks the page.
