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

## Add an application

1. Create a folder `reports/<ID>/`, e.g. `reports/AIFC26-17/`.
2. Put the three files Copilot wrote at the end of the build into it:

   | File | What |
   |---|---|
   | `dashboard.md` | Token / AIU data pack, with **one ```json block** (keys below) |
   | `ts-asbuilt.md` | The as-built Technical Specification |
   | `build-summary.md` | The build summary |
   | `report.json` *(optional)* | `{ "title", "module", "date", "developer", "system", "status", "chips": [] }` for the cover |

   A file can be missing: without `dashboard.md` the application shows only its documents.
3. Run `npm run build:reports` (also part of `npm run build`). The build stops with a clear message when the
   dashboard JSON is missing or invalid.

## Prompts to give Copilot at the end of a build

- **Build summary:** "Write `<ID>_Build_Summary.md`: the requirement, the decisions I confirmed in chat, the scope
  (built / left out), the facts you checked in SAP, the objects created with their status, the checks run
  (syntax, activation, ABAP Unit, ATC) with real results, and the open items for me."
- **As-built TS:** "Update the Technical Specification to the as-built version. Keep it lean (no source code, no process tables, no repeated tables) and use these sections:
  1. Requirement (one paragraph and the agreed scope rule);
  2. Business Objective (4 bullets and an As-Is / To-Be text diagram);
  3. Scope Delivered and Deviations (only real deviations and items not built);
  4. Objects (existing reused, new with status, dependency tree);
  5. Technical Design (report: selection screen and processing steps; class: one method table and the constants; messages and texts; interface);
  6. Business Rules (implemented in ABAP);
  7. Output (key columns, totals);
  8. Authorization and Data Protection;
  9. Performance and Clean Core (bullets);
  10. Testing (ABAP Unit result, static checks, functional tests with the acceptance criterion each one proves);
  11. Open Points;
  12. Definition of Done;
  13. Approval & Decisions (approvals, confirmed decisions, versions on one line, where the source code is);
  14. Appendix A: interface field mapping, only for an interface.

  Use only facts read in SAP or confirmed in chat, and mark open items [OPEN]. Example: `reports/AIFC26-17/ts-asbuilt.md`."
- **Dashboard:** "From the local Copilot session store, write `<ID>_Token_Consumption_Dashboard.md`. Include:
  - headline KPIs;
  - consumption by phase;
  - AIU by token type;
  - cache re-writes after idle gaps;
  - context growth;
  - tool calls by tool and by group;
  - human-in-the-loop checkpoints;
  - insights;
  - the model used (model, reasoning effort, assistant, request multiplier) and efficiency (AIU per SAP object and per ABAP line);
  - all numbers measured, plus one machine-readable ```json block with the keys below."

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
