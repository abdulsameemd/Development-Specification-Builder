# AIFC26-17 Bonus AI: token consumption dashboard (data pack)

> **Prompt for Claude:** Build a one-page interactive dashboard (HTML + Chart.js, or React + Recharts) from the data below. Suggested layout: KPI cards (row 1), AIU by phase as a bar chart plus a token-type donut (row 2), a context-growth line chart with idle-gap markers (row 3), a tool-call breakdown as a horizontal bar chart (row 4), and an insights panel (row 5). Use the DEWA colours: primary `#007560`, warning `#FFC600`, error `#B00020`, neutral `#6F6F6F`. The JSON block in §9 holds every number in machine-readable form.

| Item | Value |
|---|---|
| Deliverable | ALV report `ZHR_BONUS_AI_VALIDATE` + class `ZCL_HR_BONUS_AI_VALIDATE` + message class `ZHR_BONUS_AI` + proxy payload, transport `SBEK9C1B2S` |
| Session | `0929b329-3657-49fe-a888-0f1ac1c637cd` |
| Assistant | AI assistant using Copilot SDK in VS Code |
| Model | `claude-opus-5.5` (reasoning effort: medium) for every call |
| Data source | Local Copilot session store (`assistant_usage_events`, one row per model call) and the session event log (`events.jsonl`, tool calls). Figures are measured, not estimated. |
| Window | 30-Nov-2026, 13:32:56 → 15:17:51 Gulf Standard Time (09:32:56 → 11:17:51 UTC) |

**What "AIU" is:** the session store records each call's cost as `total_nano_aiu`; this file divides it by 10⁹ to give AIU. Each call's own price breakdown uses these rates per 1 million tokens:

| Token type | AIU per 1M tokens |
|---|---|
| Fresh (uncached) input | 400 |
| Cache read | 20 |
| Cache write | 500 |
| Output | 2,000 |

The rates reproduce the session total exactly (§3).

---

## 1. Headline KPIs

| KPI | Whole session | Build only (phases 01–07) |
|---|---:|---:|
| Model | **claude-opus-5.5** (reasoning effort: medium) | same |
| Model calls | **90** | 81 |
| User-initiated requests | **4** | 2 |
| Agent-initiated calls (tool-loop steps) | 86 | 79 |
| Input tokens processed (all, incl. cached) | **14,559,707** | 12,889,731 |
| ‣ cache read | 13,348,257 | — |
| ‣ cache write | 1,211,262 | — |
| ‣ fresh, uncached input | 188 | — |
| Output tokens | **88,207** | 76,658 |
| Reasoning tokens (reported separately) | 21,159 | 19,105 |
| Total AIU | **1,049.09** | **826.16** |
| Cache hit ratio (cache read ÷ input) | **91.7 %** | — |
| Peak context size (one call) | **226,800 tokens** | 226,800 |
| Model time (sum of call durations) | **910 s (15.2 min)** | 790.7 s |
| Wall-clock time | 1 h 44 m 55 s | 1 h 32 m 04 s |
| Average time to first token | 3.72 s | — |
| Request multiplier | 15 | 15 |
| Tool calls started / completed / failed | **131 / 129 / 4** | — |
| SAP objects created | 3 (+1 transport) | 3 (+1 transport) |
| ABAP Unit tests | 6 / 6 passed | 6 / 6 passed |

"Build only" means phases 01–07 in §2: everything up to and including the report activation and ATC fixes. It excludes the summary file and this dashboard.

---

## 2. Consumption by phase

| # | Phase | Start (GST) | End (GST) | Calls | Input tokens | Output tokens | Cache read | Cache write | Reasoning | AIU | % of AIU | Model sec |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 01 | Initial request (search interrupted by user) | 13:32:56 | 13:32:56 | 1 | 32,377 | 324 | 0 | 32,373 | 90 | 16.84 | 1.6 % | 4.2 |
| 02 | Locate attachments, confirm files, read TS + DEWA agent | 13:34:34 | 13:36:35 | 9 | 529,699 | 2,883 | 443,602 | 86,077 | 587 | 57.68 | 5.5 % | 47.1 |
| 03 | SAP discovery (FM, proxy, DDIC, rule tables) + scope confirmation | 13:40:08 | 13:54:23 | 22 | 2,681,451 | 10,620 | 2,532,629 | 148,778 | 1,401 | 146.30 | 13.9 % | 136.9 |
| 04 | Transport request + message class `ZHR_BONUS_AI` | 14:03:55 | 14:10:57 | 7 | 1,083,677 | 11,864 | 924,010 | 159,653 | 10,581 | 122.04 | 11.6 % | 127.6 |
| 05 | Class + report coding (local drafts, refactor from FORMs to classes, during the SAP connection outage) | 14:11:50 | 14:24:00 | 11 | 1,978,050 | 34,718 | 1,767,146 | 210,882 | 5,100 | 210.23 | 20.0 % | 271.0 |
| 06 | Class create, upload, syntax check, activate, ABAP Unit | 14:54:02 | 15:02:03 | 20 | 4,136,223 | 12,575 | 3,919,299 | 216,884 | 637 | 211.99 | 20.2 % | 141.5 |
| 07 | Report create, LDB PNP, text pool, activate, ATC + fixes | 15:02:55 | 15:05:00 | 11 | 2,448,254 | 3,674 | 2,438,318 | 9,914 | 423 | 61.08 | 5.8 % | 62.4 |
| 08 | Build summary markdown | 15:12:42 | 15:14:04 | 4 | 726,886 | 7,134 | 541,698 | 185,178 | 207 | 117.69 | 11.2 % | 65.2 |
| 09 | This dashboard file (captured up to the data query) | 15:16:59 | 15:17:51 | 5 | 943,090 | 4,415 | 781,555 | 161,523 | 2,133 | 105.23 | 10.0 % | 54.0 |
| | **Total** | | | **90** | **14,559,707** | **88,207** | **13,348,257** | **1,211,262** | **21,159** | **1,049.09** | **100 %** | **910.0** |

Phase boundaries are set from call timestamps matched to the chat steps. Phase 09 excludes the few calls made after the data query, such as writing this file.

### Grouped view (for a stacked or donut chart)

| Work type | Phases | AIU | % |
|---|---|---:|---:|
| Understanding (spec + agent rules + SAP discovery) | 01–03 | 220.82 | 21.0 % |
| Building in SAP (create, code, activate, test, ATC) | 04–07 | 605.34 | 57.7 % |
| Documentation (summary + dashboard) | 08–09 | 222.92 | 21.2 % |

---

## 3. AIU by token type

| Token type | Tokens | Rate (AIU / 1M) | AIU | % of AIU |
|---|---:|---:|---:|---:|
| Cache read | 13,348,257 | 20 | 266.97 | 25.4 % |
| Cache write | 1,211,262 | 500 | 605.63 | 57.7 % |
| Output | 88,207 | 2,000 | 176.41 | 16.8 % |
| Fresh input | 188 | 400 | 0.08 | 0.0 % |
| **Total** | | | **1,049.09** | **100 %** |

**Takeaway:** cache writes are 8 % of the tokens but 58 % of the AIU.

---

## 4. Cache re-writes after idle gaps

When a step paused for more than about 5 minutes (waiting for your answer, `CONFIRM ARTEFACT`, or the SAP connection), the prompt cache expired. The next call then rewrote the whole context into the cache.

| Call id | Time (GST) | Reason for the gap | Context rewritten (tokens) | AIU of that single call |
|---:|---|---|---:|---:|
| 189 | 13:48:28 | Waiting for your choice of TS and agent file | 102,998 | 52 |
| 208 | 14:03:55 | Waiting for the scope, package and names answers | 146,096 | 75 |
| 220 | 14:22:28 | SAP host unreachable (DNS lookup failure, then SSL handshake errors) | 182,317 | 98 |
| 226 | 14:54:02 | Waiting for the SAP connection to come back | 196,762 | 98 |
| 1st call of phase 08 | 15:12:42 | New chat message (summary request) | 177,845 | 90 |
| 1st call of phase 09 | 15:16:59 | New chat message (dashboard request) | 154,255 | 78 |
| | | **Total** | **960,273** | **≈ 491 (≈ 47 % of session AIU)** |

**Takeaway:** about half of the AIU came from the cache refilling after pauses, not from the work itself.

---

## 5. Context growth (line chart: x = call sequence, y = input tokens)

Sample points, every few calls, plus the peaks:

| Call # (seq) | Time (GST) | Context (input tokens) | Phase |
|---:|---|---:|---|
| 1 | 13:32:56 | 32,377 | 01 |
| 2 | 13:34:34 | 35,378 | 02 |
| 7 | 13:36:09 | 75,258 | 02 (TS + agent loaded) |
| 10 | 13:36:35 | 86,079 | 02 |
| 14 | 13:48:28 | 103,000 | 03 (FM source loaded) |
| 18 | 13:48:52 | 117,117 | 03 |
| 25 | 13:52:36 | 135,388 | 03 |
| 30 | 13:53:59 | 144,230 | 03 |
| 33 | 14:03:55 | 146,098 | 04 |
| 36 | 14:06:17 | 158,883 | 04 |
| 41 | 14:12:20 | 167,206 | 05 |
| 43 | 14:13:50 | 179,412 | 05 |
| 45 | 14:22:28 | 182,319 | 05 |
| 50 | 14:24:00 | 188,416 | 05 |
| 51 | 14:54:02 | 196,764 | 06 |
| 60 | 15:01:07 | 207,156 | 06 |
| 70 | 15:02:03 | 216,886 | 06 |
| 76 | 15:03:32 | 222,033 | 07 |
| 81 | 15:05:00 | 226,800 | 07 (peak) |
| 82 | 15:12:42 | 177,849 | 08 (context compacted) |
| 86 | 15:14:04 | 185,180 | 08 |
| 87 | 15:16:59 | 185,630 | 09 |
| 90 | 15:17:51 | ~190,000 | 09 |

---

## 6. Tool calls

### 6.1 By tool (131 started, 129 completed, 4 failed)

| Tool | Calls | Group |
|---|---:|---|
| ADT `abap_object_read_file` | 41 | SAP read |
| `powershell` | 8 | Local |
| `view` | 7 | Local |
| ADT `abap_repository_search_object` | 7 | SAP read |
| ADT `abap_object_edit_file` | 7 | SAP write |
| `session_store_sql` | 6 | Telemetry |
| `tool_search_tool` | 6 | Orchestration |
| `create` (local file) | 5 | Local |
| `ask_user` | 5 | Human-in-the-loop |
| ADT `abap_object_activate` | 5 | SAP write |
| `edit` (local file) | 4 | Local |
| ADT `abap_object_create` | 4 | SAP write |
| `grep` | 3 | Local |
| ADT `abap_atc_run_get_result` | 3 | SAP quality |
| ADT `abap_object_get_creatable_type_detail` | 3 | SAP read |
| ADT `abap_object_validate_creation` | 3 | SAP write |
| ADT `abap_unit_run_tests` | 2 | SAP quality |
| ADT `abap_atc_run_start` | 2 | SAP quality |
| ADT `abap_object_check` | 2 | SAP quality |
| ADT `abap_object_list_file_uris` | 2 | SAP read |
| ADT `abap_destination_list` | 1 | SAP read |
| ADT `abap_transport_get_request` | 1 | SAP transport |
| ADT `abap_transport_create_request` | 1 | SAP transport |
| ADT `abap_repository_list_creatable_types` | 1 | SAP read |
| ADT `abap_object_get_aff_specification` | 1 | SAP read |
| `add_artifact_or_reference` | 1 | Orchestration |

### 6.2 By group (donut)

| Group | Calls |
|---|---:|
| SAP read (ADT) | 56 |
| SAP write (ADT) | 19 |
| SAP quality: check, ABAP Unit, ATC (ADT) | 9 |
| SAP transport (ADT) | 2 |
| Local files / shell | 27 |
| Human-in-the-loop (`ask_user`) | 5 |
| Telemetry / orchestration | 13 |
| **Total** | **131** |

ADT MCP server calls: **86 of 131 (66 %)**.

### 6.3 Failures and interruptions

| Tool | Cause | Impact |
|---|---|---|
| `grep` (first request) | Interrupted by the user (new instructions) | None |
| ADT `abap_object_create` (class) | `UnknownHostException` for the SAP host | Retried after the SAP connection recovered; created OK |
| ADT `abap_repository_search_object` × 2 | `SSLHandshakeException` | Retried; OK |
| ADT `abap_object_activate` (message class) | Message classes cannot be activated (no activation needed) | Report activated separately; no impact |

---

## 7. Human-in-the-loop checkpoints

| # | Time (GST) | Question | Answer |
|---|---|---|---|
| 1 | 13:36 | Which TS / agent / BBP files | `TS_AIFC26-17_V0.2 (1).md`, `dewa-abap.agent.md`, no BBP |
| 2 | 13:54 | Approval, selection approach, response handling, names, package | Proceed; LDB PNP; show AI fields; TS names; ZHCM |
| 3 | 14:04 | Transport | New: SBEK9C1B2S |
| 4 | 14:10 | Artefact gate 1 (message class) | `CONFIRM ARTEFACT` |
| 5 | 15:02 | Artefact gate 2 (class) | `CONFIRM ARTEFACT` |

---

## 8. Output delivered for the consumption

| Output | Size |
|---|---|
| `ZCL_HR_BONUS_AI_VALIDATE` (main source) | ≈ 340 lines |
| `ZCL_HR_BONUS_AI_VALIDATE` (test classes) | ≈ 150 lines, 6 tests |
| `ZHR_BONUS_AI_VALIDATE` (report) | 222 lines |
| `ZHR_BONUS_AI` (message class) | 5 messages |
| Text pool | 7 text symbols |
| Proxy payload mapping | 12 tables, ≈ 110 fields |
| `AIFC26-17_Build_Summary.md` | 185 lines |

Efficiency ratios (build only, phases 01–07):

| Ratio | Value |
|---|---:|
| AIU per SAP object | ≈ 275 |
| AIU per line of ABAP delivered (≈ 712 lines) | ≈ 1.16 |
| Output tokens per line of ABAP | ≈ 108 |

---

## 9. Machine-readable data (JSON)

```json
{
  "project": "AIFC26-17 Bonus AI - ALV report + proxy payload",
  "session_id": "0929b329-3657-49fe-a888-0f1ac1c637cd",
  "model": "claude-opus-5.5",
  "model_info": { "model": "claude-opus-5.5", "reasoning_effort": "medium", "assistant": "AI assistant using Copilot SDK in VS Code", "request_multiplier": 15 },
  "timezone": "GST (UTC+4)",
  "window": { "start": "2026-11-30T13:32:56+04:00", "end": "2026-11-30T15:17:51+04:00" },
  "aiu_rates_per_million": { "fresh_input": 400, "cache_read": 20, "cache_write": 500, "output": 2000 },
  "totals": {
    "calls": 90, "user_calls": 4, "agent_calls": 86,
    "input_tokens": 14559707, "cache_read": 13348257, "cache_write": 1211262, "fresh_input": 188,
    "output_tokens": 88207, "reasoning_tokens": 21159,
    "aiu": 1049.09, "cache_hit_ratio": 0.917, "peak_context": 226800,
    "model_seconds": 910.0, "wall_clock_minutes": 104.9, "avg_ttft_ms": 3724,
    "tool_calls_started": 131, "tool_calls_completed": 129, "tool_calls_failed": 4,
    "sap_objects": 3, "unit_tests_passed": 6, "unit_tests_total": 6
  },
  "efficiency": { "aiu_per_sap_object": 275, "abap_lines": 712, "aiu_per_abap_line": 1.16, "output_tokens_per_abap_line": 108 },
  "human_checkpoints": 5,
  "build_only": { "phases": "01-07", "calls": 81, "input_tokens": 12889731, "output_tokens": 76658, "aiu": 826.16 },
  "phases": [
    { "id": "01", "name": "Initial request", "start": "13:32:56", "end": "13:32:56", "calls": 1, "input": 32377, "output": 324, "cache_read": 0, "cache_write": 32373, "reasoning": 90, "aiu": 16.84, "model_sec": 4.2 },
    { "id": "02", "name": "Read TS + DEWA agent", "start": "13:34:34", "end": "13:36:35", "calls": 9, "input": 529699, "output": 2883, "cache_read": 443602, "cache_write": 86077, "reasoning": 587, "aiu": 57.68, "model_sec": 47.1 },
    { "id": "03", "name": "SAP discovery + scope", "start": "13:40:08", "end": "13:54:23", "calls": 22, "input": 2681451, "output": 10620, "cache_read": 2532629, "cache_write": 148778, "reasoning": 1401, "aiu": 146.30, "model_sec": 136.9 },
    { "id": "04", "name": "Transport + message class", "start": "14:03:55", "end": "14:10:57", "calls": 7, "input": 1083677, "output": 11864, "cache_read": 924010, "cache_write": 159653, "reasoning": 10581, "aiu": 122.04, "model_sec": 127.6 },
    { "id": "05", "name": "Class + report coding", "start": "14:11:50", "end": "14:24:00", "calls": 11, "input": 1978050, "output": 34718, "cache_read": 1767146, "cache_write": 210882, "reasoning": 5100, "aiu": 210.23, "model_sec": 271.0 },
    { "id": "06", "name": "Class create/activate/ABAP Unit", "start": "14:54:02", "end": "15:02:03", "calls": 20, "input": 4136223, "output": 12575, "cache_read": 3919299, "cache_write": 216884, "reasoning": 637, "aiu": 211.99, "model_sec": 141.5 },
    { "id": "07", "name": "Report create/activate/ATC", "start": "15:02:55", "end": "15:05:00", "calls": 11, "input": 2448254, "output": 3674, "cache_read": 2438318, "cache_write": 9914, "reasoning": 423, "aiu": 61.08, "model_sec": 62.4 },
    { "id": "08", "name": "Build summary .md", "start": "15:12:42", "end": "15:14:04", "calls": 4, "input": 726886, "output": 7134, "cache_read": 541698, "cache_write": 185178, "reasoning": 207, "aiu": 117.69, "model_sec": 65.2 },
    { "id": "09", "name": "Token dashboard .md", "start": "15:16:59", "end": "15:17:51", "calls": 5, "input": 943090, "output": 4415, "cache_read": 781555, "cache_write": 161523, "reasoning": 2133, "aiu": 105.23, "model_sec": 54.0 }
  ],
  "aiu_by_token_type": { "cache_read": 266.97, "cache_write": 605.63, "output": 176.41, "fresh_input": 0.08 },
  "cache_rewrites_after_idle": [
    { "call": 189, "time": "13:48:28", "reason": "Waiting for file choice", "tokens": 102998, "aiu": 52 },
    { "call": 208, "time": "14:03:55", "reason": "Waiting for scope answers", "tokens": 146096, "aiu": 75 },
    { "call": 220, "time": "14:22:28", "reason": "SAP host unreachable", "tokens": 182317, "aiu": 98 },
    { "call": 226, "time": "14:54:02", "reason": "Waiting for SAP connection", "tokens": 196762, "aiu": 98 },
    { "call": "08-first", "time": "15:12:42", "reason": "New message: summary", "tokens": 177845, "aiu": 90 },
    { "call": "09-first", "time": "15:16:59", "reason": "New message: dashboard", "tokens": 154255, "aiu": 78 }
  ],
  "context_growth": [
    [1, 32377], [2, 35378], [7, 75258], [10, 86079], [14, 103000], [18, 117117], [25, 135388],
    [30, 144230], [33, 146098], [36, 158883], [41, 167206], [43, 179412], [45, 182319],
    [50, 188416], [51, 196764], [60, 207156], [70, 216886], [76, 222033], [81, 226800],
    [82, 177849], [86, 185180], [87, 185630]
  ],
  "tool_groups": { "sap_read": 56, "sap_write": 19, "sap_quality": 9, "sap_transport": 2, "local": 27, "human_in_loop": 5, "telemetry_orchestration": 13 },
  "tools": {
    "abap_object_read_file": 41, "powershell": 8, "view": 7, "abap_repository_search_object": 7,
    "abap_object_edit_file": 7, "session_store_sql": 6, "tool_search_tool": 6, "create": 5, "ask_user": 5,
    "abap_object_activate": 5, "edit": 4, "abap_object_create": 4, "grep": 3, "abap_atc_run_get_result": 3,
    "abap_object_get_creatable_type_detail": 3, "abap_object_validate_creation": 3, "abap_unit_run_tests": 2,
    "abap_atc_run_start": 2, "abap_object_check": 2, "abap_object_list_file_uris": 2, "abap_destination_list": 1,
    "abap_transport_get_request": 1, "abap_transport_create_request": 1, "abap_repository_list_creatable_types": 1,
    "abap_object_get_aff_specification": 1, "add_artifact_or_reference": 1
  },
  "insights": [
    "91.7% of input tokens were served from the prompt cache; only 188 tokens were fresh input.",
    "Cache writes are 8% of tokens but 58% of AIU.",
    "About 47% of AIU (~491) came from rebuilding the cache after idle gaps (user answers, SAP outage, new chat messages).",
    "Writing the code (phase 05) and deploying + testing the class (phase 06) took 40% of AIU.",
    "66% of tool calls went to the SAP ADT MCP server; 41 were source/DDIC reads, which replaced guesses in the TS with facts from the system.",
    "The SAP connection outage (14:10-14:54) added two full cache rewrites (~196 AIU)."
  ]
}
```

---

## 10. Suggested dashboard insights panel

1. **Mostly cache hits:** 91.7 % of input came from the cache, so the large context (up to 227k tokens) stayed cheap to re-read.
2. **Pauses cost the most:** about 47 % of the AIU came from refilling the cache after pauses (waiting for answers, the SAP outage, new chat messages). Batching questions and keeping the SAP connection stable would cut this most.
3. **Coding and deployment are the core cost:** phases 05 and 06 (coding, then deploying and testing the class) took 40 % of the AIU.
4. **Checking SAP first:** 56 SAP read calls confirmed the real FM and proxy signatures. This found two wrong TS assumptions before any code was written.
5. **Quality checks:** syntax check and activation passed; ABAP Unit 6 / 6; ATC has no errors and 9 priority-2 warnings (CL_SALV_TABLE "internal API" usage) still open. 4 tool failures, all retried successfully or with no impact.
