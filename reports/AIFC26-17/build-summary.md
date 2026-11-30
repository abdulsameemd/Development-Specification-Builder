# AIFC26-17 Bonus AI: build summary

| Item | Value |
|---|---|
| Date | 30-Nov-2026 |
| System | SBE |
| Package | ZHCM |
| Transport | **SBEK9C1B2S**: "HR: AIFC26-17 Bonus AI validation report + proxy payload" (not released) |
| Source spec | `TS_AIFC26-17_V0.2 (1).md` (TS-HR-AIFC26-17) |
| Build rules | `dewa-abap.agent.md` (DEWA ABAP agent) |

## 1. Requirement (as given in chat)

> Generate the ALV report based only on the existing FM `ZHR_BONUS_DATA`, and build the payload required for the proxy. This logic runs only when "Push data to AI through proxy" is selected. Do not include the bonus logic meant for the AI. No bonus calculation.

## 2. Decisions you confirmed in chat

| # | Question | Your answer |
|---|---|---|
| 1 | Which TS file to use | `C:\Users\abdulsamee.mohammed\Downloads\TS_AIFC26-17_V0.2 (1).md` |
| 2 | Which DEWA ABAP agent file to use | `...\Development-Specification-Builder\dewa-abap.agent.md` |
| 3 | Also read the Bonus BBP (AIFC26-17-Bonus- BBP V0.2)? | No |
| 4 | Proceed even though the TS is "not approved yet" | **Yes, proceed** |
| 5 | Selection / authorization approach | **LDB PNP** (as per TS): P_ORGIN checked by PNP, PERNRs passed to the FM |
| 6 | Proxy response handling | **Show the AI response fields and push status in the ALV** (display only, no comparison) |
| 7 | Object names | `ZHR_BONUS_AI_VALIDATE` / `ZCL_HR_BONUS_AI_VALIDATE` / `ZHR_BONUS_AI` (as per TS) |
| 8 | Package | `ZHCM` |
| 9 | Logical port | Blank (default logical port in SOAMANAGER) |
| 10 | Transport | **Create a new request**, description "HR: AIFC26-17 Bonus AI validation report + proxy payload" → `SBEK9C1B2S` |
| 11 | Artefact gate after the message class | `CONFIRM ARTEFACT` |
| 12 | Artefact gate after the class | `CONFIRM ARTEFACT` |

## 3. Scope

**In scope (built)**

- ALV of the `ZHR_BONUS_DATA` output for the bonus year and the PNP-selected (authorized) employees.
- When **Push to AI** (`P_AI`) is ticked:
  - build one payload per employee (header + 12 tables, TS §7 step 6);
  - call proxy `ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION`;
  - show the push status and the AI response fields as returned.

**Out of scope (left out on your instruction: no bonus calculation or validation logic)**

- `COMPARE_CLASSIFY`: no comparison of SAP and AI values, no tolerance or confidence threshold.
- Confirmation / Exception / All list choices (`R_ALL`, `R_CONF`, `R_EXCP`) and error 006.
- Audit table `ZHR_BONUS_AI_LOG` and method `WRITE_LOG`.
- Domain / data element `ZHR_BONUS_AI_RESULT` (C / E / N).
- Validation history display (P-01).

## 4. Facts checked in SBE (these replace the TS's `[TO BE CONFIRMED]` items)

### 4.1 FM `ZHR_BONUS_DATA` (function group ZHR_BONUS)

```abap
FUNCTION zhr_bonus_data
  IMPORTING VALUE(iv_bonusyr) TYPE gjahr
  TABLES    it_pernr       LIKE sel_pernr          OPTIONAL
            it_persg       LIKE persg_range        OPTIONAL
            it_persk       LIKE persk_range        OPTIONAL
            it_entitlement LIKE zhr_s_bentlmnt     OPTIONAL
            it_orgeh       LIKE cchrs_orgeh_range  OPTIONAL
            et_data        LIKE zhr_s_bonus_info
            et_data_rej    LIKE zhr_s_bonus_info   OPTIONAL.
```

- It takes a **PERNR range**, so many PERNRs can go in one call. The report calls it in packages of 1,000 PERNRs. (TS open question 1 said "one pernr per call"; the real signature allows a range.)
- The FM applies the entitlement filter itself, so `S_ENTIT` is passed straight to `IT_ENTITLEMENT`.
- Output line type: `ZHR_S_BONUS_INFO` (PERNR, ENAME, DESIG, ORGDIV, PERSG/EGRP, PERSK/ESGRP, DOJ, BAS_AMT, ENTITLMNT, FULL_AMT, EOS_*, SERVICE_PERIOD, AMT1, ABS*, ABS_DED, FINAL_AMT, APR_RATING, PROB_STATUS, ELIGIBILITY, REMARKS, STATUS, …).

### 4.2 Proxy `ZCO_SI_O_N8N_AI_AGENT_OB`

```abap
METHODS bonus_automation
  IMPORTING output TYPE zmto_bonus_automation_req
  EXPORTING input  TYPE zmto_bonus_automation_resp
  RAISING   cx_ai_system_fault.
```

- **Synchronous.** It takes a **typed structure**, not a JSON string, so no `/UI2/CL_JSON` is needed.
- Its only declared exception is `CX_AI_SYSTEM_FAULT`.

**Request `ZDTO_BONUS_AUTOMATION_REQ`** (all fields are `string`)

| Proxy field | Source | Fields |
|---|---|---|
| EMPLOYEE_ID, PAYLOAD_TYPE, SOURCE_SYSTEM, DATE_FORMAT, TIME_FORMAT, ATTACHMENTS | Header | PERNR (8 digits), `Bonus`, `SAP_HR`, `YYYYMMDD`, `HHMMSS`, empty |
| CODE_0000 | PA0000 | PERNR, MASSN, MASSG, BEGDA, ENDDA, STAT2 |
| CODE_0001 | PA0001 | PERNR, BEGDA, ENDDA, ENAME, PERSG, ORGEH, PLANS |
| CODE_0002 | PA0002 | PERNR, BEGDA, ENDDA, VORNA, NACHN, GBDAT, GESCH, FAMST, NATIO |
| CODE_0008 | PA0008 | PERNR, BEGDA, ENDDA, TRFAR, TRFGB, TRFGR, LGART01/BETRG01, LGART02/BETRG02, ANZ01, ANZ02 |
| CODE_0034 | PA0034 | PERNR, BEGDA, ENDDA, DAT34, FUNKT |
| CODE_0267 | PA0267 | PERNR, BEGDA, ENDDA, SUBTY, BETRG, WAERS |
| CODE_2001 | PA2001 | PERNR, AWART, SUBTY, BEGDA, ENDDA, KALTG |
| CODE_2002 | PA2002 | PERNR, AWART, SUBTY, BEGDA, ENDDA, KALTG |
| CODE_CRITERIA | ZHR_BONUS_CRVAL | PERSG, PERSK_L, PERSK_H, CRITERIA, VALUE, ELIGIBLE, ACTIVE, BEGDA, ENDDA |
| CODE_BONUS | ZHR_BONUS_DATA (FM row) | PERNR, GJAHR, DOJ, BAS_AMT, ENTITLMNT, AMT1, ABS_DAYS, ABS_DED, ABSDAYS_AUTH, ABSDAYS_UNAUTH, EOS_MASSN, EOS_MASSG, EOS_DATE, FULL_AMT, FINAL_AMT, APR_RATING, PROB_STATUS, ELIGIBILITY, SERVICE_PERIOD, PERSG, PERSK, STATUS |
| CODE_EXCEPTION | ZHR_BONUS_EXP | PERNR, BONUS_YEAR (from GJAHR), ENTITLEMENT_FACTOR (from ENTITLMNT) |
| CODE_LOG | ZHR_BONUS_LOG | GJAHR, PERNR, ERDAT, ERTIME, ERNAM, CHBY_PR, STATUS, COMMENTS |

**Response `ZDTO_BONUS_AUTOMATION_RESP-CODE_BONUS`:** the same fields as CODE_BONUS, plus `EXECUTED_TIME_STAMP`, `AI_RECOMENDATIONS`, `AI_CONFIDENCE_SCORE` and `AI_OVERAL_RECOMENDATIONS`.

## 5. Objects created

| # | Object | Type | Status |
|---|---|---|---|
| 1 | `ZHR_BONUS_AI` | Message class | Saved on SBEK9C1B2S |
| 2 | `ZCL_HR_BONUS_AI_VALIDATE` | Global class + ABAP Unit test include | Active; unit tests 6/6 passed |
| 3 | `ZHR_BONUS_AI_VALIDATE` | Executable program, LDB **PNP**, application P | Active; text symbols active |

### 5.1 Message class `ZHR_BONUS_AI`

| No. | Text | Used in |
|---|---|---|
| 001 | Enter the bonus year | Selection screen |
| 002 | No bonus data found for the selection | After the FM call (shown with error styling, no push) |
| 003 | AI push failed for &1: &2 | Per employee, shown in the ALV column "AI Push Message" |
| 004 | &1 employee(s) sent to AI, &2 failed | Summary after the push |
| 005 | Proxy could not be created: &1 | Reserved |

### 5.2 Class `ZCL_HR_BONUS_AI_VALIDATE`

| Method | Purpose |
|---|---|
| `CONSTRUCTOR( iv_gjahr, iv_logical_port, io_proxy )` | Bonus year, optional logical port, optional proxy instance (for tests) |
| `READ_BONUS_DATA( it_pernr, it_entitlement ) → tt_bonus` | Calls `ZHR_BONUS_DATA` in packages of 1,000 PERNRs |
| `READ_RULE_TABLES( it_pernr )` | Reads CRVAL (active, valid on 31 Dec), EXP and LOG (bonus year) **once per run** with FOR ALL ENTRIES (checks the PERNR list isn't empty first) |
| `GET_EMPLOYEE_RULES( iv_pernr ) → ty_rules` | Returns the buffered rule rows for one employee |
| `BUILD_PAYLOAD( iv_pernr, is_bonus, is_infotypes, is_rules ) → ZMTO_BONUS_AUTOMATION_REQ` | Builds the header and the 12 tables; empty tables stay empty |
| `PUSH( is_request ) → ty_push_result` | Calls `BONUS_AUTOMATION` and catches `CX_AI_SYSTEM_FAULT`; returns `ok`, `message` and the response row. The run never stops on a proxy error. |

**Payload filters (TS §7 step 6)**

| Table | Rule |
|---|---|
| PA0000 | Records from the hiring date (first STAT2 = 3 record) onwards (TS open question 6: "only from hiring") |
| PA0001, PA0002, PA0034, PA0267, PA2001, PA2002 | Records overlapping the bonus year |
| PA0008 | Record valid on 31 Dec of the bonus year |
| ZHR_BONUS_CRVAL | ACTIVE = X, PERSG = employee group, PERSK_L ≤ PERSK ≤ PERSK_H, valid on 31 Dec |
| ZHR_BONUS_DATA | The FM row for the employee |
| ZHR_BONUS_EXP, ZHR_BONUS_LOG | Employee and bonus year |

**ABAP Unit tests (`ltc_build_payload`): all passed**

1. `header_and_empty_tables`: header constants, 8-digit employee ID, empty tables, FM values passed through.
2. `year_overlap_filter`: IT0001 / IT2001 records outside the year are excluded.
3. `it0008_valid_on_31_dec`: only the IT0008 record valid on 31 Dec is sent.
4. `it0000_from_hiring`: IT0000 history before hiring is excluded; the EOS action after hiring is included.
5. `criteria_by_grade_band`: the CRVAL filter by group, grade band and validity.
6. `log_for_year_only`: the bonus log is filtered to the bonus year.

### 5.3 Report `ZHR_BONUS_AI_VALIDATE`

- **Selection screen:** PNP standard (PERNR, employment status, employee group/subgroup, …) + `P_GJAHR` (bonus year, error 001 if blank) + `S_ENTIT` (entitlement) + `P_AI` (Push to AI, unticked by default).
- **START-OF-SELECTION:** the PNP period is set to 01.01.–31.12. of `P_GJAHR`.
- **GET PERNR:** collects the PERNRs that pass the P_ORGIN check. When `P_AI` is ticked, it also buffers IT0000/0001/0002/0008/0034/0267/2001/2002.
- **END-OF-SELECTION:**
  1. FM `ZHR_BONUS_DATA` (via the class). If it returns nothing, message 002 and stop: no push.
  2. If `P_AI` is ticked: build the payload and push per employee, then show message 004.
  3. ALV with `CL_SALV_TABLE`: all standard functions (sort, filter, Excel export), optimized column widths, totals on FULL_AMT, AMT1, ABS_DED and FINAL_AMT.
- **Extra ALV columns** (hidden when `P_AI` is not ticked): AI Push Status (green/red icon), AI Push Message, AI Executed On, AI Recommendations, AI Confidence Score, AI Overall Recommendation.
- **Design:** thin report with a local class `lcl_report` (no FORM/PERFORM); all logic is in `ZCL_HR_BONUS_AI_VALIDATE`.
- **No writes** to ZHR_BONUS_DATA, infotypes, the workflow or IT0267.

## 6. Checks run

| Check | Result |
|---|---|
| Syntax check: class and report | OK |
| Activation: class, report, text pool | OK |
| ABAP Unit: `ZCL_HR_BONUS_AI_VALIDATE` | **PASSED** (6/6) |
| ATC: class | 0 findings (after adding `##NO_TEXT` to the technical payload constants) |
| ATC: report | **9 × priority 2 "Usage of internal API"** (CL_SALV_TABLE, CL_SALV_COLUMNS_TABLE, IF_SALV_C_AGGREGATION, CX_SALV_*) |

## 7. Open items (for you)

1. **ATC exemption:** the 9 priority-2 findings come from `CL_SALV_TABLE`, which the TS and DEWA rules require for classic on-premise reports. Request an exemption or accept them.
2. **Transaction `ZHR_BONUS_AIVAL`:** create it in SE93 (report transaction for `ZHR_BONUS_AI_VALIDATE`). ADT can't create transactions.
3. **Selection texts:** maintain them in SE38 → Goto → Text elements for `P_GJAHR`, `S_ENTIT` and `P_AI`.
4. **Arabic texts:** translate message class `ZHR_BONUS_AI` and the report text symbols in SE63.
5. **SOAMANAGER:** check the default logical port for `ZCO_SI_O_N8N_AI_AGENT_OB`.
6. **First test run:** confirm that employees who left during the bonus year are still selected (PNP period = bonus year).
7. **TS approval:** TS v0.2 is still "not approved". Update the TS to match the real FM and proxy signatures (§4) and the reduced scope (§3).
8. **Transport `SBEK9C1B2S`:** not released. Releasing it is your step.
