# AIFC26-17 Bonus AI: token consumption dashboard (data pack)

<!-- DEWA Copilot Build Report – dashboard template v1. Scope of this pack: SAP development only (30-Nov + 08-Dec-2026).
     Numbers are measured from the Copilot session store; values not measured in this pack are left out, never estimated. -->

| Item | Value |
|---|---|
| Deliverable | Report `ZHR_BONUS_AI_VALIDATE`, class `ZCL_HR_BONUS_AI_VALIDATE`, message class `ZHR_BONUS_AI`, DDIC / change document / agent table, posting, background job, code review fixes; transport `SBEK9C1B2S` |
| Session | Two working days: 30-Nov-2026 (first build) and 08-Dec-2026 (change requests CR-1 – CR-12, code review fixes) |
| Assistant | AI assistant using Copilot SDK in VS Code |
| Model | `claude-opus-5.5` (reasoning effort: medium) |
| Data source | Local Copilot session store (`assistant_usage_events`, one row per model call); measured, not estimated |
| Currency | USD and AED (1 USD = 3.6725 AED), see §11 |
| Excluded | Documentation (build summary, dashboard, as-built TS, review Word / PDF), code review analysis, Q&A |
| Window | 30-Nov-2026 and 08-Dec-2026 (SAP development work only) |

**AIU** = `total_nano_aiu` ÷ 10⁹. Rates per 1 million tokens: fresh input 400, cache read 20, cache write 500, output 2,000.

---

## 1. Headline KPIs

| KPI | Total | 30-Nov | 08-Dec |
|---|---:|---:|---:|
| Model | **claude-opus-5.5** (reasoning effort: medium) | same | same |
| Model calls | **392** | 97 | 295 |
| Input tokens processed (all, incl. cached) | **152,632,880** | 16,998,708 | 135,634,172 |
| ‣ cache read | 142,232,515 | 15,645,527 | 126,586,988 |
| ‣ cache write | 10,399,547 | 1,352,979 | 9,046,568 |
| ‣ fresh, uncached input | 818 | 202 | 616 |
| Output tokens | **337,874** | 88,922 | 248,952 |
| Total AIU | **8,720.49** | **1,167.32** | **7,553.17** |
| Cache hit ratio (cache read ÷ input) | **93.2 %** | 92.0 % | 93.3 % |
| SAP objects created / changed | 18 | | |
| ABAP Unit tests | 19 / 19 passed | 6 / 6 | 19 / 19 |

Not measured in this pack: reasoning tokens, peak context, model time, wall-clock time, time to first token, tool calls.

## 2. Consumption by phase

The development steps of both days, in order.

| # | Phase | Start | End | Calls | Input tokens | Output tokens | Cache read | Cache write | Reasoning | AIU | % of AIU | Model sec |
|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 01 | Initial build (TS + DEWA rules, SAP discovery, message class, class, report, ABAP Unit, ATC) | 30-Nov | 30-Nov | 81 | 12,889,731 | 76,658 | | | | 826.16 | 9.5 % | |
| 02 | DEWA program header | 30-Nov | 30-Nov | 7 | 1,757,356 | 5,932 | | | | 168.75 | 1.9 % | |
| 03 | ATC exemption requests (9, reason FPOS) | 30-Nov | 30-Nov | 9 | 2,351,621 | 6,332 | | | | 172.41 | 2.0 % | |
| 04 | CR-1: IT0267 subtype 4029 | 08-Dec | 08-Dec | 23 | 6,535,985 | 13,550 | | | | 432.53 | 5.0 % | |
| 05 | CR-2/3/4: authorization object, multi-select, Post Bonus | 08-Dec | 08-Dec | 49 | 15,994,702 | 60,517 | | | | 954.84 | 10.9 % | |
| 06 | CR-5–9: run mode analysis and design | 08-Dec | 08-Dec | 7 | 2,678,409 | 9,362 | | | | 441.49 | 5.1 % | |
| 07 | CR-5–9: build (background job, append, change documents, agent table, log, e-mail) | 08-Dec | 08-Dec | 87 | 39,549,515 | 60,629 | | | | 1,160.15 | 13.3 % | |
| 08 | CR-10: post only if APPROVED | 08-Dec | 08-Dec | 15 | 7,478,623 | 8,219 | | | | 649.13 | 7.4 % | |
| 09 | CR-11: posting status in ZHR_BONUS_DATA | 08-Dec | 08-Dec | 13 | 6,562,022 | 9,095 | | | | 618.97 | 7.1 % | |
| 10 | CR-12: no spool for the background job | 08-Dec | 08-Dec | 27 | 14,204,509 | 13,254 | | | | 817.16 | 9.4 % | |
| 11 | Review fixes prepared while SAP was logged off | 08-Dec | 08-Dec | 14 | 8,227,525 | 22,558 | | | | 1,057.68 | 12.1 % | |
| 12 | Review fixes in SAP (activation, unit tests, ATC, 35 exemptions) | 08-Dec | 08-Dec | 60 | 34,402,882 | 51,768 | | | | 1,421.22 | 16.3 % | |
| | **Total** | | | **392** | **152,632,880** | **337,874** | **142,232,515** | **10,399,547** | | **8,720.49** | **100 %** | |

Usage is recorded per chat request, so phase 12 also contains a small share of documentation work done in the same request; the SAP figure is slightly overstated. Per-phase cache read / write and model time were not measured.

## 3. AIU by token type

| Token type | Tokens | Rate (AIU / 1M) | AIU | % of AIU |
|---|---:|---:|---:|---:|
| Cache read | 142,232,515 | 20 | 2,844.65 | 32.6 % |
| Cache write | 10,399,547 | 500 | 5,199.77 | 59.6 % |
| Output | 337,874 | 2,000 | 675.75 | 7.7 % |
| Fresh input | 818 | 400 | 0.33 | 0.0 % |
| **Total** | | | **8,720.49** | **100 %** |

## 4. Cache re-writes after idle gaps

Not measured in this data pack.

## 5. Context growth

Not measured in this data pack.

## 6. Tool calls

Not measured in this data pack.

## 7. Human-in-the-loop checkpoints

Not measured in this data pack (the decisions confirmed in chat are listed in the build summary, §2).

## 8. Output and efficiency

| Output | Size |
|---|---|
| `ZCL_HR_BONUS_AI_VALIDATE` (main source) | 977 lines |
| `ZCL_HR_BONUS_AI_VALIDATE` (test include) | 369 lines, 19 tests |
| `ZHR_BONUS_AI_VALIDATE` (report) | 614 lines |
| `ZHR_BONUS_AI` (message class) | 19 messages |
| DDIC, change document object, agent table, domain / data element changes | see build summary §5 |

| Ratio | Value |
|---|---:|
| AIU per SAP object (18 objects) | ≈ 484 |
| AIU per line of ABAP delivered (1,960 lines) | ≈ 4.45 |
| Output tokens per line of ABAP | ≈ 172 |

## 9. Machine-readable data (JSON)

```json
{
  "project": "AIFC26-17 Bonus AI - ALV report, proxy payload, posting, background job",
  "model": "claude-opus-5.5",
  "model_info": {
    "model": "claude-opus-5.5",
    "reasoning_effort": "medium",
    "assistant": "AI assistant using Copilot SDK in VS Code",
    "agent": "dewa-abap"
  },
  "timezone": "GST (UTC+4)",
  "scope": "SAP development only (documentation, code review analysis and Q&A excluded)",
  "aiu_rates_per_million": {
    "fresh_input": 400,
    "cache_read": 20,
    "cache_write": 500,
    "output": 2000
  },
  "days": [
    {"date": "2026-11-30", "label": "30-Nov (first build)", "calls": 97, "input": 16998708, "cache_read": 15645527, "cache_write": 1352979, "fresh_input": 202, "output": 88922, "aiu": 1167.32},
    {"date": "2026-12-08", "label": "08-Dec (change requests, review fixes)", "calls": 295, "input": 135634172, "cache_read": 126586988, "cache_write": 9046568, "fresh_input": 616, "output": 248952, "aiu": 7553.17}
  ],
  "totals": {
    "calls": 392,
    "input_tokens": 152632880,
    "cache_read": 142232515,
    "cache_write": 10399547,
    "fresh_input": 818,
    "output_tokens": 337874,
    "aiu": 8720.49,
    "cache_hit_ratio": 0.932,
    "sap_objects": 18,
    "unit_tests_passed": 19,
    "unit_tests_total": 19
  },
  "efficiency": {
    "aiu_per_sap_object": 484,
    "abap_lines": 1960,
    "aiu_per_abap_line": 4.45,
    "output_tokens_per_abap_line": 172
  },
  "phases": [
    {"id": "01", "name": "Initial build", "start": "30-Nov", "end": "30-Nov", "calls": 81, "input": 12889731, "output": 76658, "aiu": 826.16},
    {"id": "02", "name": "DEWA program header", "start": "30-Nov", "end": "30-Nov", "calls": 7, "input": 1757356, "output": 5932, "aiu": 168.75},
    {"id": "03", "name": "ATC exemption requests (9)", "start": "30-Nov", "end": "30-Nov", "calls": 9, "input": 2351621, "output": 6332, "aiu": 172.41},
    {"id": "04", "name": "CR-1 IT0267 subtype 4029", "start": "08-Dec", "end": "08-Dec", "calls": 23, "input": 6535985, "output": 13550, "aiu": 432.53},
    {"id": "05", "name": "CR-2/3/4 authorization, multi-select, Post Bonus", "start": "08-Dec", "end": "08-Dec", "calls": 49, "input": 15994702, "output": 60517, "aiu": 954.84},
    {"id": "06", "name": "CR-5-9 run mode analysis and design", "start": "08-Dec", "end": "08-Dec", "calls": 7, "input": 2678409, "output": 9362, "aiu": 441.49},
    {"id": "07", "name": "CR-5-9 build (job, append, change docs, agent table, log, e-mail)", "start": "08-Dec", "end": "08-Dec", "calls": 87, "input": 39549515, "output": 60629, "aiu": 1160.15},
    {"id": "08", "name": "CR-10 post only if APPROVED", "start": "08-Dec", "end": "08-Dec", "calls": 15, "input": 7478623, "output": 8219, "aiu": 649.13},
    {"id": "09", "name": "CR-11 posting status in ZHR_BONUS_DATA", "start": "08-Dec", "end": "08-Dec", "calls": 13, "input": 6562022, "output": 9095, "aiu": 618.97},
    {"id": "10", "name": "CR-12 no spool for the background job", "start": "08-Dec", "end": "08-Dec", "calls": 27, "input": 14204509, "output": 13254, "aiu": 817.16},
    {"id": "11", "name": "Review fixes prepared (SAP logged off)", "start": "08-Dec", "end": "08-Dec", "calls": 14, "input": 8227525, "output": 22558, "aiu": 1057.68},
    {"id": "12", "name": "Review fixes in SAP (activation, tests, ATC, 35 exemptions)", "start": "08-Dec", "end": "08-Dec", "calls": 60, "input": 34402882, "output": 51768, "aiu": 1421.22}
  ],
  "aiu_by_token_type": {
    "cache_read": 2844.65,
    "cache_write": 5199.77,
    "output": 675.75,
    "fresh_input": 0.33
  },
  "pricing": {
    "usd_per_aiu": 0.01,
    "currency": "AED",
    "fx": 3.6725,
    "source": "GitHub Copilot – models and pricing (1 AI credit = 1 AIU = USD 0.01)",
    "source_url": "https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing",
    "note": "List price for usage beyond the plan allowance. Copilot Business / Enterprise licences include a monthly AI-credit allowance per user (pooled), so the actual invoice impact may be lower or zero – confirm with the Copilot admin billing report.",
    "avoidable_aiu": [
      3500,
      4000
    ],
    "avoidable_note": "Estimate: fresh chat per change request, related requirements in one message, SAP session kept logged on, prompt answers to gates"
  },
  "insights": [
    "The change requests and code review fixes of 08-Dec took 7,553 AIU - 87% of the total; the first build on 30-Nov took 1,167 AIU.",
    "Cache writes are 7% of the input tokens but 59.6% of the AIU; 93.2% of the input came from the prompt cache.",
    "The largest single step is the code review fixes in SAP (1,421 AIU, 60 calls), followed by the background job build (1,160 AIU, 87 calls).",
    "Review fixes prepared while SAP was logged off cost 1,058 AIU in only 14 calls - long requests with a large context.",
    "About 484 AIU per SAP object and 4.45 AIU per line of ABAP across 18 objects and 1,960 lines.",
    "Phase 12 also contains a small share of documentation work done in the same chat request, so the SAP figure is slightly overstated.",
    "Cost at list price: USD 87.20 / AED 320.26 (AED 0.82 per model call, AED 17.79 per SAP object); the plan allowance may cover it."
  ]
}
```

## 10. Insights

1. **Change requests cost most:** the change requests and the code review fixes of 08-Dec took 7,553 AIU (87 %); the first build on 30-Nov took 1,167 AIU.
2. **Cache writes drive the cost:** 7 % of the input tokens, but 59.6 % of the AIU; 93.2 % of the input came from the prompt cache.
3. **Largest steps:** code review fixes in SAP (1,421 AIU, 60 calls) and the background job build (1,160 AIU, 87 calls).
4. **Long requests are expensive:** review fixes prepared while SAP was logged off cost 1,058 AIU in only 14 calls.
5. **Efficiency:** ≈ 484 AIU per SAP object and ≈ 4.45 AIU per ABAP line (18 objects, 1,960 lines).
6. **Cost at list price:** USD 87.20 / AED 320.26 – AED 0.82 per model call, AED 17.79 per SAP object; the Copilot plan allowance may cover it (§11).
7. **Note:** phase 12 also contains a small share of documentation work, so the SAP figure is slightly overstated.

## 11. Pricing (USD / AED)

### 11.1 Basis

| Item | Value |
|---|---|
| Billing unit | GitHub AI credit; **1 AI credit = 1 AIU = USD 0.01** ([Models and pricing for GitHub Copilot](https://docs.github.com/en/copilot/reference/copilot-billing/models-and-pricing)) |
| Model rate card | Claude Opus 5.5 (per 1M tokens): input **$4.00**, cached input **$0.20**, cache write **$5.00**, output **$20.00** – identical to the AIU rates in this file |
| Exchange rate | **1 USD = 3.6725 AED** (UAE dirham peg) |
| Price type | List price for usage **beyond** the plan allowance. Copilot Business / Enterprise licences include a monthly AI-credit allowance per user (pooled), so the actual invoice impact may be lower or zero – confirm with the Copilot admin billing report. |

Formula: AED = tokens ÷ 1,000,000 × USD rate × 3.6725 (equivalently AIU ÷ 100 × 3.6725).

### 11.2 Total

| Scope | AIU | USD | AED |
|---|---:|---:|---:|
| 30-Nov | 1,167.32 | 11.67 | 42.87 |
| 08-Dec | 7,553.17 | 75.53 | 277.39 |
| **SAP development total** | **8,720.49** | **87.20** | **320.26** |

### 11.3 By token type (where the cost is)

| Token type | Tokens | USD / 1M | USD | AED 30-Nov | AED 08-Dec | AED total |
|---|---:|---:|---:|---:|---:|---:|
| Cache write | 10,399,547 | $5.00 | 52.00 | 24.84 | 166.12 | **190.96** |
| Cache read | 142,232,515 | $0.20 | 28.45 | 11.49 | 92.98 | **104.47** |
| Output | 337,874 | $20.00 | 6.76 | 6.53 | 18.29 | **24.82** |
| Fresh input | 818 | $4.00 | 0.00 | 0.00 | 0.01 | **0.01** |
| **Total** | | | **87.20** | **42.87** | **277.39** | **320.26** |

About **92 %** of the cost (cache write + cache read) is carrying the conversation history between calls; only about **8 %** is the code and answers the model generated.

### 11.4 By development step

| Step | Calls | AIU | USD | AED | AED per call | % |
|---|---:|---:|---:|---:|---:|---:|
| Initial build (30-Nov) | 81 | 826.16 | 8.26 | **30.34** | 0.37 | 9.5 % |
| DEWA program header | 7 | 168.75 | 1.69 | **6.20** | 0.89 | 1.9 % |
| ATC exemption requests (9, FPOS) | 9 | 172.41 | 1.72 | **6.33** | 0.70 | 2.0 % |
| CR-1: IT0267 subtype 4029 | 23 | 432.53 | 4.33 | **15.88** | 0.69 | 5.0 % |
| CR-2/3/4: authorization object, multi-select, Post Bonus | 49 | 954.84 | 9.55 | **35.07** | 0.72 | 10.9 % |
| CR-5–9: run mode analysis and design | 7 | 441.49 | 4.41 | **16.21** | 2.32 | 5.1 % |
| CR-5–9: build (background job, append, change documents, agent table, log, e-mail) | 87 | 1,160.15 | 11.60 | **42.61** | 0.49 | 13.3 % |
| CR-10: post only if APPROVED | 15 | 649.13 | 6.49 | **23.84** | 1.59 | 7.4 % |
| CR-11: posting status in ZHR_BONUS_DATA | 13 | 618.97 | 6.19 | **22.73** | 1.75 | 7.1 % |
| CR-12: no spool for the background job | 27 | 817.16 | 8.17 | **30.01** | 1.11 | 9.4 % |
| Review fixes prepared while SAP was logged off | 14 | 1,057.68 | 10.58 | **38.84** | 2.77 | 12.1 % |
| Review fixes in SAP (activation, unit tests, ATC, 35 exemptions) | 60 | 1,421.22 | 14.21 | **52.19** | 0.87 | 16.3 % |
| **Total** | **392** | **8,720.49** | **87.20** | **320.26** | 0.82 | 100 % |

### 11.5 Unit costs

| Ratio | AED |
|---|---:|
| Per SAP object (18) | 17.79 |
| Per line of ABAP (1,960) | 0.16 |
| Per model call (392) | 0.82 |
| Per change request (CR-1 – CR-12: AED 186.35 ÷ 12 requests) | 15.53 |

### 11.6 Avoidable cost (estimate – not measured)

| Measure | Estimated saving |
|---|---:|
| Fresh chat per change request (smaller context), related requirements in one message, SAP session kept logged on, prompt answers to gates | ≈ 3,500 – 4,000 AIU ≈ **AED 128.54 – 146.90** |
