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
