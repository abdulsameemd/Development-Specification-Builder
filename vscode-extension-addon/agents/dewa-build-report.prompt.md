---
description: 'DEWA Copilot Build Report – after a development, write the dashboard, the as-built TS and the build summary in the DEWA default format.'
mode: 'agent'
---

# /dewa-build-report – the three build-report files in the DEWA default format

Run this at the **end of a development, in the same chat**, so everything below comes from this session. Write three Markdown files:

| File | Template | Put it in the repo as |
|---|---|---|
| `<ID>_Token_Consumption_Dashboard.md` | A – Dashboard | `reports/<ID>/dashboard.md` |
| `<ID>_TS_AsBuilt.md` | B – As-built Technical Specification | `reports/<ID>/ts-asbuilt.md` |
| `<ID>_Build_Summary.md` | C – Build summary | `reports/<ID>/build-summary.md` |

**Rules**

1. `<ID>` is the requirement / RICEFW ID (e.g. AIFC26-17). If you do not know it, ask once before writing.
2. Use each template **exactly**: the same `#` / `##` headings in the same order, the same table headers, the same item tables. Replace every `<placeholder>`; delete the HTML comments. Delete a row or a sub-section only where the template says it is optional or it does not apply.
3. **Facts only from this session:** the specification, what you read in SAP, the answers the developer confirmed, the objects you created and the **real** results of syntax check, activation, ABAP Unit and ATC. Never invent or estimate. Anything still open is `[OPEN]`.
4. **Dashboard numbers are measured** from the Copilot session store (one row per model call) and the session event log (tool calls). If you cannot read them, say "Session store not available – no measured numbers" and leave the JSON `totals` out. Never estimate tokens or AIU.
5. Name the model you ran on and its reasoning effort in the dashboard item table, §1 and the JSON `model_info`.
6. The as-built TS stays lean: no source code, no business-process tables, no table that repeats another section.
7. Do not change anything in SAP while writing these files.
8. **Updates after change requests:** when the files already exist (a later development day, change requests, code review fixes), rewrite each file completely in its template format – one version of the truth, not an addendum. The TS keeps its 13 sections (fold the changes into them, extend the version line and the decisions), never appends the source code or the old long sections; the summary keeps its 7 sections (change requests as 1.1, the code review as 6.1 under Checks run).
9. **The dashboard always has its ```json block.** For a build over several days add `days` (one entry per day: date, label, calls, input, cache_read, cache_write, fresh_input, output, aiu) and use the development steps as `phases`. Put the DEWA agent that built it in `model_info.agent` (e.g. `dewa-abap`); the Portfolio view groups the builds by it. Leave out what was not measured (e.g. tool calls, context growth) and write "Not measured in this data pack" under that section – never estimate.
10. **Pricing only with a known rate:** add §11 Pricing and the JSON `pricing` key (`usd_per_aiu`, `currency`, `fx`, `source`, `note`) only when the developer gives a rate or the organisation has an agreed one – never guess a price. Always state that it is the list price beyond the Copilot plan allowance (the invoice impact may be lower or zero), and label any saving as an estimate (`avoidable_aiu`). The page computes the amounts from the AIU.
11. At the end, list the three files and tell the developer the next step: in VS Code run **DEWA: Create build report page** and pick the three files – one HTML page with the Dashboard / Technical Specification / Build Summary tabs is created (PDF and Word are downloaded from the page). In the repository the same page is built by copying them to `reports/<ID>/` with the names above and running `npm run build:reports`.

## Template A – Dashboard

````markdown
# <ID> <short title>: token consumption dashboard (data pack)

<!-- DEWA Copilot Build Report – dashboard template v1. Keep every heading and table header exactly as written.
     Replace <placeholders>. Numbers are MEASURED from the Copilot session store (one row per model call, plus the
     session event log for tool calls) – never estimated. If the session store is not available, write
     "Session store not available – no measured numbers" under §1, leave the tables empty and leave the JSON
     "totals" out. -->

| Item | Value |
|---|---|
| Deliverable | <objects built, e.g. report `Z…` + class `ZCL_…` + message class `Z…`>, transport `<TRKORR>` |
| Session | `<session id>` |
| Assistant | <e.g. AI assistant using Copilot SDK in VS Code> |
| Model | `<model id>` (reasoning effort: <low / medium / high>) |
| Data source | Local Copilot session store (one row per model call) and the session event log (tool calls). Figures are measured, not estimated. |
| Window | <DD-Mon-YYYY>, <HH:MM:SS> → <HH:MM:SS> <time zone> |

**AIU** = `total_nano_aiu` ÷ 10⁹. Rates per 1 million tokens: fresh input <400>, cache read <20>, cache write <500>, output <2,000>.

---

## 1. Headline KPIs

| KPI | Whole session | Build only (phases <01–NN>) |
|---|---:|---:|
| Model | **<model id>** (reasoning effort: <…>) | same |
| Model calls | **<n>** | <n> |
| User-initiated requests | **<n>** | <n> |
| Agent-initiated calls (tool-loop steps) | <n> | <n> |
| Input tokens processed (all, incl. cached) | **<n>** | <n> |
| ‣ cache read | <n> | — |
| ‣ cache write | <n> | — |
| ‣ fresh, uncached input | <n> | — |
| Output tokens | **<n>** | <n> |
| Reasoning tokens | <n> | <n> |
| Total AIU | **<n.nn>** | **<n.nn>** |
| Cache hit ratio (cache read ÷ input) | **<n.n %>** | — |
| Peak context size (one call) | **<n> tokens** | <n> |
| Model time (sum of call durations) | **<n s (n min)>** | <n s> |
| Wall-clock time | <h m s> | <h m s> |
| Average time to first token | <n.nn s> | — |
| Request multiplier | <n> | <n> |
| Tool calls started / completed / failed | **<n / n / n>** | — |
| SAP objects created | <n> (+<n> transport) | <n> |
| ABAP Unit tests | <n / n passed> | <n / n passed> |

"Build only" = the phases up to and including the last activation / ATC fix; it excludes writing these report files.

## 2. Consumption by phase

| # | Phase | Start | End | Calls | Input tokens | Output tokens | Cache read | Cache write | Reasoning | AIU | % of AIU | Model sec |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 01 | <phase, e.g. Read spec + agent rules> | <HH:MM:SS> | <HH:MM:SS> | <n> | <n> | <n> | <n> | <n> | <n> | <n.nn> | <n.n %> | <n.n> |
| | **Total** | | | **<n>** | **<n>** | **<n>** | **<n>** | **<n>** | **<n>** | **<n.nn>** | **100 %** | **<n.n>** |

Typical phases: read spec + rules · SAP discovery + scope · transport + DDIC / message class · coding · create, activate, unit test · ATC + fixes · summary · dashboard.

## 3. AIU by token type

| Token type | Tokens | Rate (AIU / 1M) | AIU | % of AIU |
|---|---:|---:|---:|---:|
| Cache read | <n> | <20> | <n.nn> | <n.n %> |
| Cache write | <n> | <500> | <n.nn> | <n.n %> |
| Output | <n> | <2,000> | <n.nn> | <n.n %> |
| Fresh input | <n> | <400> | <n.nn> | <n.n %> |
| **Total** | | | **<n.nn>** | **100 %** |

## 4. Cache re-writes after idle gaps

Pauses longer than about 5 minutes (waiting for an answer, `CONFIRM …`, the SAP connection, a new chat message) let the prompt cache expire; the next call re-writes the whole context.

| Call | Time | Reason for the gap | Context re-written (tokens) | AIU of that call |
|---:|---|---|---:|---:|
| <id> | <HH:MM:SS> | <reason> | <n> | <n> |
| | | **Total** | **<n>** | **≈ <n> (≈ <n> % of session AIU)** |

## 5. Context growth

| Call # (seq) | Time | Context (input tokens) | Phase |
|---:|---|---:|---|
| 1 | <HH:MM:SS> | <n> | 01 |
| <n> | <HH:MM:SS> | <n> | <NN> (peak) |

## 6. Tool calls

### 6.1 By tool

| Tool | Calls | Group |
|---|---:|---|
| <ADT `abap_object_read_file`> | <n> | <SAP read / SAP write / SAP quality / SAP transport / Local / Human-in-the-loop / Telemetry> |

### 6.2 By group

| Group | Calls |
|---|---:|
| SAP read (ADT) | <n> |
| SAP write (ADT) | <n> |
| SAP quality: check, ABAP Unit, ATC (ADT) | <n> |
| SAP transport (ADT) | <n> |
| Local files / shell | <n> |
| Human-in-the-loop (`ask_user`) | <n> |
| Telemetry / orchestration | <n> |
| **Total** | **<n>** |

### 6.3 Failures and interruptions

| Tool | Cause | Impact |
|---|---|---|
| <tool> | <cause> | <retried OK / no impact / …> |

## 7. Human-in-the-loop checkpoints

| # | Time | Question | Answer |
|---|---|---|---|
| 1 | <HH:MM> | <question> | <answer> |

## 8. Output and efficiency

| Output | Size |
|---|---|
| <object> | <≈ n lines / n tests / n messages> |

| Ratio (build only) | Value |
|---|---:|
| AIU per SAP object | <n> |
| AIU per line of ABAP delivered (≈ <n> lines) | <n.nn> |
| Output tokens per line of ABAP | <n> |

## 9. Machine-readable data (JSON)

<!-- One ```json block. The report page reads these keys; only totals.calls and totals.aiu are required, a missing
     key hides its chart. Use numbers, not strings, for every count. -->

```json
{
  "project": "<ID> <short title>",
  "session_id": "<session id>",
  "model": "<model id>",
  "model_info": { "model": "<model id>", "reasoning_effort": "<medium>", "assistant": "<assistant>", "request_multiplier": 0, "agent": "<the DEWA agent that built it: dewa-abap | dewa-abap-change | dewa-fiori …>" },
  "timezone": "<GST (UTC+4)>",
  "window": { "start": "<YYYY-MM-DDTHH:MM:SS+04:00>", "end": "<YYYY-MM-DDTHH:MM:SS+04:00>" },
  "aiu_rates_per_million": { "fresh_input": 400, "cache_read": 20, "cache_write": 500, "output": 2000 },
  "totals": {
    "calls": 0, "user_calls": 0, "agent_calls": 0,
    "input_tokens": 0, "cache_read": 0, "cache_write": 0, "fresh_input": 0,
    "output_tokens": 0, "reasoning_tokens": 0,
    "aiu": 0, "cache_hit_ratio": 0, "peak_context": 0,
    "model_seconds": 0, "wall_clock_minutes": 0, "avg_ttft_ms": 0,
    "tool_calls_started": 0, "tool_calls_completed": 0, "tool_calls_failed": 0,
    "sap_objects": 0, "unit_tests_passed": 0, "unit_tests_total": 0
  },
  "efficiency": { "aiu_per_sap_object": 0, "abap_lines": 0, "aiu_per_abap_line": 0, "output_tokens_per_abap_line": 0 },
  "human_checkpoints": 0,
  "build_only": { "phases": "01-NN", "calls": 0, "input_tokens": 0, "output_tokens": 0, "aiu": 0 },
  "phases": [
    { "id": "01", "name": "<phase>", "start": "HH:MM:SS", "end": "HH:MM:SS", "calls": 0, "input": 0, "output": 0, "cache_read": 0, "cache_write": 0, "reasoning": 0, "aiu": 0, "model_sec": 0 }
  ],
  "aiu_by_token_type": { "cache_read": 0, "cache_write": 0, "output": 0, "fresh_input": 0 },
  "cache_rewrites_after_idle": [
    { "call": 0, "time": "HH:MM:SS", "reason": "<reason>", "tokens": 0, "aiu": 0 }
  ],
  "context_growth": [ [1, 0] ],
  "tool_groups": { "sap_read": 0, "sap_write": 0, "sap_quality": 0, "sap_transport": 0, "local": 0, "human_in_loop": 0, "telemetry_orchestration": 0 },
  "tools": { "<tool name>": 0 },
  "days": [ { "date": "YYYY-MM-DD", "label": "<day – what was done>", "calls": 0, "input": 0, "cache_read": 0, "cache_write": 0, "fresh_input": 0, "output": 0, "aiu": 0 } ],
  "pricing": { "usd_per_aiu": 0.01, "currency": "<local currency, e.g. AED>", "fx": 0, "source": "<where the rate comes from>", "source_url": "https://…", "note": "List price beyond the plan allowance – the actual invoice impact may be lower or zero", "avoidable_aiu": [0, 0], "avoidable_note": "<estimate: how it could be avoided>" },
  "insights": [ "<one measured finding per line, 4 to 6 lines>" ]
}
```

## 10. Insights

1. **<Short title>:** <one measured finding and what to do about it>.

## 11. Pricing (only if a rate is known)

Only when the developer gives a rate, or the organisation has an agreed one: leave the section and the JSON `pricing` key out
otherwise. The page and Word compute every amount as AIU × `usd_per_aiu` (× `fx` for the local currency), so the JSON holds
only the rate, never amounts.

| Item | Value |
|---|---|
| Rate | 1 AIU = USD <rate> (<source>) |
| Exchange rate | 1 USD = <fx> <currency> |
| Caveat | List price for usage beyond the Copilot plan allowance – the actual invoice impact may be lower or zero |
| Total | <currency> <AIU × rate × fx> / USD <AIU × rate> |
| Avoidable cost | <estimate – not measured>: <AIU range> ≈ <currency range> |
````

## Template B – As-built Technical Specification

````markdown
# SAP Development Specification (As-Built)

<!-- DEWA Copilot Build Report – as-built TS template v1. Keep every heading and table header exactly as written.
     LEAN: no source code (it is in SAP), no business-process tables (they are in the FS), no table that repeats
     another section. Only facts read in SAP or confirmed in chat; anything still open is marked [OPEN].
     Delete a row or a sub-section that does not apply (e.g. 5.4 and Appendix A when there is no interface). -->

Project: <TS document ID> · <title>

This is the **post-development** version of the technical specification. It describes what is implemented and active in SAP **<system>** on <DD-Mon-YYYY>, with facts read from the system instead of the design assumptions in TS v<n.n>. Open items are marked **[OPEN]** (Section 11).

Source: <FS ID and version>, <TS ID and design version>, RICEFW items <R-01 …>. Built with the DEWA ABAP agent rules (`dewa-abap.agent.md`).

| Document ID | Version | Status | Module | Author | Date |
|---|---|---|---|---|---|
| <TS ID> | <n.n> (As-Built) | Developed – pending functional test & approval | <module> | <developer> (<team>) | <YYYY-MM-DD> |

| System | Package | Transport request | Transport status |
|---|---|---|---|
| <system> (development) | <package> | <TRKORR> – "<description>" | <Modifiable (not released)> |

## 1. Requirement

<one paragraph: what was built, on which data, and what it does>

**Agreed scope rule (<who>, <date>):** <what the development does NOT do>.

## 2. Business Objective

- <why – one line>
- <what does not change in SAP>
- **Users:** <roles and what each does>
- **Output:** <what the user gets>

```text
As-Is :  <today's flow in one line>
To-Be :  <new flow in one line>
```

## 3. Scope Delivered and Deviations from TS v<n.n>

| TS v<n.n> item | As-built | Reason |
|---|---|---|
| <only items that changed or were not built> | <what was done instead / Not built / [OPEN]> | <reason, e.g. signature read in SAP, requester decision> |

## 4. Objects

**Existing – reused, not changed**

| Type | Name | Used for |
|---|---|---|
| <FM / table / class / LDB / proxy / standard API> | <name> | <what is used: parameters, fields> |

**New – package <package>, transport <TRKORR>**

| # | Type | Name | Status in <system> |
|---|---|---|---|
| 1 | <type> | <name> | **Active**<; ABAP Unit n/n passed> |

```text
<dependency tree: transaction → report → class → FM / tables / proxy>
```

## 5. Technical Design (as built)

### 5.1 <Main object, e.g. Report Z…>

<one paragraph: program type, LDB, message class, design (thin report → class), DEWA program header>

| Selection field | Type | Reference | Note |
|---|---|---|---|
| <P_… / S_…> | <Parameter / Select-option / Checkbox> | <data element> | <mandatory / default / meaning> |

**Processing**

1. <step – event or method, what happens, which message on error>

### 5.2 <Class ZCL_…>

<visibility, responsibility in one line>

| Method | Signature | Purpose |
|---|---|---|
| <METHOD> | `<importing>` → `<returning>` | <what it does> |

Constants: <the constants that matter>.

### 5.3 Messages and texts

| No. | Text (EN) | Used |
|---|---|---|
| 001 | <text> | <where / type> |

Text symbols: <list>. Selection texts and Arabic translations: <done / [OPEN]>.

### 5.4 Interface <I-nn> – <proxy / API> (only if there is an interface)

| Attribute | Value |
|---|---|
| Direction / technology | <…> |
| Granularity | <…> |
| Configuration | <logical port / destination – no credentials in code> |
| Errors | <exception handling> |

## 6. Business Rules (implemented in ABAP)

| ID | Rule |
|---|---|
| <BR-…> | <rule as implemented> |

<one line on rules that are NOT implemented in SAP, if any>

## 7. Output

<the output in one paragraph: key columns or fields, totals, export, background behaviour; database writes or "no table is written">

## 8. Authorization and Data Protection

| Object | Where | Status |
|---|---|---|
| <S_TCODE / P_ORGIN / Z…> | <where it is checked> | <Implemented / [OPEN]> |

<personal data: what is sent where, what is never logged>

## 9. Performance and Clean Core

- <how data is read: packages, once per run, no SELECT in loops, lookup tables>
- <runtime note, background recommendation>
- <tier / Clean Core: what is on-premise only and why; ATC situation>
- <no modification of SAP standard; modern ABAP; no hard-coded endpoints or credentials>

## 10. Testing

**ABAP Unit – `<test class>`: <n / n passed>**

| ID | Test | Proves |
|---|---|---|
| U-01 | <METHOD> | <what it proves (rule ID)> |

**Static checks:** <syntax / activation / ATC results with numbers>.

**Functional and integration test – <[OPEN] / done>**

| ID | Scenario | Expected | Acceptance |
|---|---|---|---|
| T-01 | <scenario> | <expected result> | <AC-n / BR-n / –> |

## 11. Open Points

| # | Item | Owner |
|---|---|---|
| 1 | <item> | <owner> |

## 12. Definition of Done

- [ ] <implemented and activated; syntax clean>
- [ ] <ABAP Unit n/n>
- [ ] <ATC clean / exemptions>
- [ ] <authorization>
- [ ] <acceptance criteria passed>
- [ ] <package, transport, this document>
- [ ] <transport released (developer step, after test sign-off)>

## 13. Approval & Decisions

| Role | Name | Date | Decision |
|---|---|---|---|
| Developer | <name> | <YYYY-MM-DD> | Developed |
| Technical lead | [ ] | [ ] | Pending |
| Functional / BPO | [ ] | [ ] | Pending |

**Decisions confirmed by the requester (<date>):** <D-1 …; D-2 …>.

**Versions:** <0.1 (date) first draft · 0.2 (date) … · **1.0 (date) as-built** – what changed>.

**Source code:** the active version in <system> (transport <TRKORR>), with the DEWA program header and change history. It is not copied into this document.

## Appendix A – Interface field mapping (only if there is an interface)

<header fields in one line>

| Request table | Source | Rule | Fields |
|---|---|---|---|
| <table> | <source> | <BR-…> | <fields, with renames as TARGET ← SOURCE> |

**Response** <fields> → <where they are shown>.
````

## Template C – Build summary

````markdown
# <ID> <short title>: build summary

<!-- DEWA Copilot Build Report – build summary template v1. Keep every heading and table header exactly as written.
     Only facts from this development: the requirement as given, the answers the developer confirmed, what was read
     in SAP, what was created and the REAL results of the checks. Nothing estimated, nothing invented. -->

| Item | Value |
|---|---|
| Date | <DD-Mon-YYYY> |
| System | <SAP system> |
| Package | <package> |
| Transport | **<TRKORR>**: "<description>" (<not released / released>) |
| Source spec | `<TS file name>` (<TS document ID>) |
| Build rules | `<agent file>` (<agent name>) |

## 1. Requirement (as given in chat)

> <the developer's request, quoted>

## 2. Decisions you confirmed in chat

| # | Question | Your answer |
|---|---|---|
| 1 | <question the agent asked> | <answer> |

## 3. Scope

**In scope (built)**

- <what was built>

**Out of scope (left out on your instruction)**

- <what was not built and why>

## 4. Facts checked in SAP (these replace the TS's `[TO BE CONFIRMED]` items)

### 4.1 <object read, e.g. FM `Z…`>

```abap
<signature as read in SAP>
```

- <what this changes compared with the TS>

## 5. Objects created

| # | Object | Type | Status |
|---|---|---|---|
| 1 | `<name>` | <type> | <Active; unit tests n/n passed / Saved / …> |

### 5.1 <Object type> `<name>`

<purpose, key methods / messages / selection screen – one short table or list per object>

## 6. Checks run

| Check | Result |
|---|---|
| Syntax check | <OK / findings> |
| Activation | <OK / …> |
| ABAP Unit | **<PASSED (n/n) / FAILED (…)>** |
| ATC | <n findings by priority, with the check name> |

## 7. Open items (for you)

1. **<item>:** <what the developer has to do, and where (SE93, SE63, SOAMANAGER, ATC exemption, transport release, …)>.
````
