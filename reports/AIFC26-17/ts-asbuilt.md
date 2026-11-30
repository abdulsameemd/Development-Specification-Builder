# SAP Development Specification (As-Built)

Project: TS-HR-AIFC26-17 · Bonus Automation – AI Data Push ALV Report

This is the **post-development** version of the technical specification. It describes what is implemented and active in SAP **SBE** on 30-Nov-2026, with facts read from the system instead of the design assumptions in TS v0.2. Open items are marked **[OPEN]** (Section 11).

Source: FS-HR-AIFC26-17 v0.1, TS-HR-AIFC26-17 v0.2 (design), RICEFW items R-01 (report) and I-01 (interface). Built with the DEWA ABAP agent rules (`dewa-abap.agent.md`).

| Document ID | Version | Status | Module | Author | Date |
|---|---|---|---|---|---|
| TS-HR-AIFC26-17 | 1.0 (As-Built) | Developed – pending functional test & approval | HCM | Abdulsamee Mohammed (SAP Technical Services) | 2026-11-30 |

| System | Package | Transport request | Transport status |
|---|---|---|---|
| SBE (development) | ZHCM – HCM Developments | SBEK9C1B2S – "HR: AIFC26-17 Bonus AI validation report + proxy payload" | Modifiable (not released) |

## 1. Requirement

Executable ALV report **ZHR_BONUS_AI_VALIDATE** on logical database **PNP**. It calls the existing function module **ZHR_BONUS_DATA** for the bonus year and the selected employees and shows the output as an ALV list. When **"Push data to AI through proxy"** (`P_AI`) is ticked, it also builds one payload per employee, sends it through the existing proxy **ZCO_SI_O_N8N_AI_AGENT_OB → BONUS_AUTOMATION**, and shows the push status and the AI response per row.

**Agreed scope rule (requester, 30-Nov-2026):** the report does **not** calculate bonus and does **not** compare or classify the SAP result against the AI result. Bonus rules BR-01 to BR-13 are evaluated only by the AI agent. The report only reads, transports and displays data.

## 2. Business Objective

- One report for HR that shows the bonus program output and, on request, sends each employee's full bonus data set to the AI agent (n8n) for an independent check **before** the six-level HR/FI approval.
- The AI only advises: SAP data, case status, workflow ZHR_BONUS_APPL and IT0267 are not changed.
- **Users:** HR Executive (runs and pushes to AI); HR Manager, HR Senior Manager and FI roles (display only).
- **Output:** ALV with Excel export; with the push, the AI status, recommendations, confidence score and overall recommendation per employee.

```text
As-Is :  ZHR_BONUS ─► manual check ─► 6-level approval ─► IT0267
To-Be :  ZHR_BONUS_AI_VALIDATE ─► [ALV review] ─(Push to AI)─► n8n AI agent ─► AI recommendation in ALV
                                                    └────────► 6-level approval (unchanged) ─► IT0267
```

## 3. Scope Delivered and Deviations from TS v0.2

| TS v0.2 item | As-built | Reason |
|---|---|---|
| Radio buttons R_ALL / R_CONF / R_EXCP, error 006 | **Not built** | Depend on classification, which is out of scope (requester) |
| COMPARE_CLASSIFY, WRITE_LOG, table ZHR_BONUS_AI_LOG, domain ZHR_BONUS_AI_RESULT | **Not built** | No bonus or validation logic and no audit of a classification in SAP (requester) |
| BUILD_PAYLOAD returns a JSON string; /UI2/CL_JSON | Returns the **typed proxy structure**; no JSON | The proxy takes a typed structure (read in SAP) |
| CALL_AI | Method **PUSH** | Same purpose |
| ALV validation columns (result, AI amount, difference, rule IDs) | **AI response fields** as returned (status, message, executed on, recommendations, confidence, overall) | The response has no recalculated amounts; requester chose to show it as returned |
| ZHR_BONUS_DATA "one PERNR per call" (open question 1) | PERNR **range**, packages of 1,000 | FM signature read in SAP |
| CX_AI_APPLICATION_FAULT | Not caught | Only CX_AI_SYSTEM_FAULT is declared on BONUS_AUTOMATION |
| Transaction ZHR_BONUS_AIVAL | **[OPEN]** | ADT cannot create transactions (SE93) |

## 4. Objects

**Existing – reused, not changed**

| Type | Name | Used for |
|---|---|---|
| Function module | ZHR_BONUS_DATA (FG ZHR_BONUS) | Bonus output: `IV_BONUSYR`, `IT_PERNR` (SEL_PERNR range), `IT_ENTITLEMENT` → `ET_DATA` (ZHR_S_BONUS_INFO) |
| Structures | ZHR_S_BONUS_INFO, ZHR_S_BENTLMNT | ALV row; entitlement range |
| Tables | ZHR_BONUS_CRVAL, ZHR_BONUS_EXP, ZHR_BONUS_LOG | Rule data for the payload (read only) |
| Logical database | PNP | Person selection, P_ORGIN check, infotypes 0000, 0001, 0002, 0008, 0034, 0267, 2001, 2002 |
| Proxy | ZCO_SI_O_N8N_AI_AGENT_OB | `BONUS_AUTOMATION( output ZMTO_BONUS_AUTOMATION_REQ → input ZMTO_BONUS_AUTOMATION_RESP ) RAISING CX_AI_SYSTEM_FAULT` |
| Standard | CL_SALV_TABLE, CX_AI_SYSTEM_FAULT | ALV output; proxy fault |

**New – package ZHCM, transport SBEK9C1B2S**

| # | Type | Name | Status in SBE |
|---|---|---|---|
| 1 | Message class | ZHR_BONUS_AI | Saved (EN) |
| 2 | Class + ABAP Unit test include | ZCL_HR_BONUS_AI_VALIDATE (`LTC_BUILD_PAYLOAD`) | **Active**; ABAP Unit 6/6 passed |
| 3 | Executable program + text pool | ZHR_BONUS_AI_VALIDATE (text symbols B01, C01–C06) | **Active** |
| 4 | Transaction | ZHR_BONUS_AIVAL | **[OPEN]** – not created |

```text
[Transaction ZHR_BONUS_AIVAL] [OPEN]
└── Report ZHR_BONUS_AI_VALIDATE [new]
    ├── LDB PNP · message class ZHR_BONUS_AI [new] · CL_SALV_TABLE
    └── Class ZCL_HR_BONUS_AI_VALIDATE [new]
        ├── FM ZHR_BONUS_DATA [existing – no change]
        ├── Tables ZHR_BONUS_CRVAL / _EXP / _LOG [read only]
        └── Proxy ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION ─► default logical port ─► n8n AI agent
```

## 5. Technical Design (as built)

### 5.1 Report ZHR_BONUS_AI_VALIDATE

Executable program, LDB **PNP**, application P, message class ZHR_BONUS_AI. Thin report: the event blocks call a local class `LCL_REPORT`; all data logic is in ZCL_HR_BONUS_AI_VALIDATE. No FORM routines. DEWA program header with change history.

| Selection field | Type | Reference | Note |
|---|---|---|---|
| PNP standard (PERNR, STAT2, PERSG, PERSK, …) | Select-options | PNP | Person selection |
| P_GJAHR | Parameter | GJAHR | Mandatory – error 001 if blank |
| S_ENTIT | Select-option | ZHR_S_BONUS_INFO-ENTITLMNT | Entitlement |
| P_AI | Checkbox | – | Push data to AI through proxy (default off) |

**Processing**

1. START-OF-SELECTION: the PNP periods are set to 01.01.–31.12. of P_GJAHR.
2. GET PERNR: collect the PERNR (P_ORGIN already checked by PNP); with P_AI also buffer IT0000/0001/0002/0008/0034/0267/2001/2002.
3. END-OF-SELECTION: `READ_BONUS_DATA`. No rows → message 002, stop (no push, no ALV).
4. With P_AI: `READ_RULE_TABLES` once, then per row `BUILD_PAYLOAD` + `PUSH`. Success → green light and the AI fields; failure → red light and message 003 in the row; the run continues. At the end message 004 (sent / failed).
5. ALV (`CL_SALV_TABLE`): all standard functions, optimized columns, totals on FULL_AMT, AMT1, ABS_DED, FINAL_AMT; the 6 AI columns are hidden without P_AI.
6. No database update and no COMMIT WORK anywhere.

### 5.2 Class ZCL_HR_BONUS_AI_VALIDATE

PUBLIC, FINAL. Reads the bonus output, builds the I-01 payload and calls the proxy – no calculation, no comparison, no database writes.

| Method | Signature | Purpose |
|---|---|---|
| CONSTRUCTOR | `iv_gjahr`, optional `iv_logical_port`, optional `io_proxy` (test injection) | Bonus year → period 01.01.–31.12. |
| READ_BONUS_DATA | `it_pernr`, `it_entitlement` → `rt_data` (TT_BONUS) | Calls ZHR_BONUS_DATA in packages of 1,000 PERNRs |
| READ_RULE_TABLES | `it_pernr` | Reads CRVAL / EXP / LOG once per run (FOR ALL ENTRIES after the empty check) |
| GET_EMPLOYEE_RULES | `iv_pernr` → `rs_rules` | The buffered rule rows of one employee |
| BUILD_PAYLOAD | `iv_pernr`, `is_bonus`, `is_infotypes`, `is_rules` → `rs_request` (ZMTO_BONUS_AUTOMATION_REQ) | Header + 12 tables (Section 6, Appendix A); empty tables stay empty |
| PUSH | `is_request` → `rs_result` (ok, message, response row) | Calls BONUS_AUTOMATION; catches CX_AI_SYSTEM_FAULT, never stops the run |

Constants: payload header `Bonus` / `SAP_HR` / `YYYYMMDD` / `HHMMSS`; CRVAL active `X`; hiring = first STAT2 `3`; FM package 1,000. Values are sent as strings: dates YYYYMMDD, NUMC with leading zeros, amounts with a decimal point.

### 5.3 Messages and texts

| No. | Text (EN) | Used |
|---|---|---|
| 001 | Enter the bonus year | Selection screen (E) |
| 002 | No bonus data found for the selection | No FM output (S shown as E) |
| 003 | AI push failed for &1: &2 | Per employee, in the ALV column |
| 004 | &1 employee(s) sent to AI, &2 failed | After the push (S) |
| 005 | Proxy could not be created: &1 | Reserved |

Text symbols: B01 "Bonus Selection"; C01–C06 the AI column texts. Selection texts and Arabic translations are **[OPEN]**.

### 5.4 Interface I-01 – ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION (existing, use only)

| Attribute | Value |
|---|---|
| Direction / technology | Outbound SAP → n8n AI agent, synchronous ABAP consumer proxy (SOAP) |
| Granularity | One call per employee |
| Configuration | Default logical port in SOAMANAGER – no endpoint, user or credentials in code **[OPEN – verify]** |
| Errors | CX_AI_SYSTEM_FAULT per employee, non-blocking |

## 6. Business Rules (implemented in ABAP)

| ID | Rule |
|---|---|
| BR-P01 | PA0000: records from the hiring date (first STAT2 = 3) onwards, including EOS actions after 31 Dec |
| BR-P02 | PA0001, PA0002, PA0034, PA0267, PA2001, PA2002: records overlapping the bonus year |
| BR-P03 | PA0008: the record valid on 31 Dec |
| BR-P04 | ZHR_BONUS_CRVAL: ACTIVE = X, employee group, PERSK_L ≤ PERSK ≤ PERSK_H, valid on 31 Dec |
| BR-P05 / P06 | ZHR_BONUS_EXP / ZHR_BONUS_LOG: employee and bonus year |
| BR-P07 / P08 | One ZHR_BONUS_DATA row; always 12 tables, empty ones sent empty |
| BR-P09 / P10 | No FM output → message 002, nothing sent; one proxy failure does not stop the run |
| BR-15 | No P_ORGIN authorization → the employee is not read, shown or sent (LDB PNP) |

BR-01 to BR-13 (eligibility, service, absence, rating, probation, exception factor, …) are evaluated by the AI agent only; BR-14 (classification) is out of scope.

## 7. Output

ALV of all ZHR_S_BONUS_INFO fields – bonus year, personnel number, case status, name, position, org unit, employee group and grade, date of joining, basic salary, entitlement, EOS action and date, service period, absence days and deduction, final amount, rating, probation, eligibility, approval level and status – plus, only with P_AI: **AI Push Status** (green / red light), **AI Push Message**, **AI Executed On**, **AI Recommendations**, **AI Confidence Score**, **AI Overall Recommendation**.

- Totals on FULL_AMT, AMT1, ABS_DED, FINAL_AMT; sort, filter, layout and Excel export.
- Background run (SM36): the ALV goes to the spool. No table is written.

## 8. Authorization and Data Protection

| Object | Where | Status |
|---|---|---|
| S_TCODE = ZHR_BONUS_AIVAL | Transaction start | **[OPEN]** once the transaction exists |
| P_ORGIN (P_PERNR if active), infotypes as in Section 4, read | LDB PNP, per person and infotype | Implemented |
| Push to AI (P_AI) | No separate check | **[OPEN]** – decide whether only HR Executive may push |

Personal data (name, date of birth, gender, marital status, nationality, salary) goes only to the approved AI agent through the configured logical port. It is not written to logs, messages or dumps; message 003 carries only the PERNR and the fault text.

## 9. Performance and Clean Core

- ZHR_BONUS_DATA in packages of 1,000 PERNRs; rule tables read once per run; no SELECT in the employee loop; hashed / sorted lookup tables.
- One synchronous proxy call per employee: runtime ≈ employees × AI response time → run the full population in background; set the timeout in SOAMANAGER.
- On-premise classic report (DEWA rule §1.12); LDB PNP, the custom FM and SALV are the justified Tier 3 parts (SALV reported by ATC as internal API, priority 2).
- No modification of SAP standard or existing Z objects; modern ABAP (no FORM/PERFORM, obsolete statements or `SELECT *`); no hard-coded endpoints or credentials.

## 10. Testing

**ABAP Unit – `LTC_BUILD_PAYLOAD`: 6 / 6 passed**

| ID | Test | Proves |
|---|---|---|
| U-01 | HEADER_AND_EMPTY_TABLES | Header constants, 8-digit EMPLOYEE_ID, empty tables stay empty, FM values passed through |
| U-02 | YEAR_OVERLAP_FILTER | Records outside the bonus year excluded (BR-P02) |
| U-03 | IT0008_VALID_ON_31_DEC | Only the IT0008 record valid on 31.12. (BR-P03) |
| U-04 | IT0000_FROM_HIRING | Pre-hire records excluded, EOS included (BR-P01) |
| U-05 | CRITERIA_BY_GRADE_BAND | CRVAL filter by group, grade band, validity (BR-P04) |
| U-06 | LOG_FOR_YEAR_ONLY | Log of other years excluded (BR-P06) |

**Static checks:** syntax check and activation OK. ATC: class 0 findings; report 0 errors, **9 × priority 2 "Usage of internal API"** (SALV) – exemption requested 30-Nov-2026, approval pending.

**Functional and integration test – [OPEN]**

| ID | Scenario | Expected | Acceptance |
|---|---|---|---|
| T-01 | Bonus year only, P_AI off | All authorized employees with bonus output; AI columns hidden; no proxy call | AC-1, AC-6 |
| T-02 | Bonus year blank | Error 001 | AC-2 |
| T-03 | No bonus data | Message 002; no ALV, no push | AC-3 |
| T-04 | Entitlement filter | Only matching rows | – |
| T-05 | P_AI, sample employee | One request with 12 tables per Appendix A; green; AI fields filled | AC-4 |
| T-06 | P_AI, port missing / AI down | All rows red with 003; run completes; summary 004 | AC-5 |
| T-07 | User without P_ORGIN for an org unit | Those employees not shown or sent | BR-15 |
| T-08 | Leaver during the year | Included; EOS record in the payload | – |
| T-09 | Excel export | Equals the screen, with totals | AC-6 |
| T-10 | ZHR_BONUS_DATA, case status, IT0267 before / after | No change | AC-7 |
| T-11 | Background run, full population, P_AI | Completes; ALV in spool | – |

## 11. Open Points

| # | Item | Owner |
|---|---|---|
| 1 | Create transaction ZHR_BONUS_AIVAL (SE93) on SBEK9C1B2S | ABAP team |
| 2 | Selection texts P_GJAHR, S_ENTIT, P_AI | ABAP team |
| 3 | Arabic translations of ZHR_BONUS_AI and the text symbols (SE63) | ABAP team |
| 4 | Approve the ATC exemption for the 9 SALV priority-2 findings, then re-run ATC | ATC approver |
| 5 | Verify the default logical port, endpoint and timeout of the proxy in SOAMANAGER | Integration team |
| 6 | Decide whether only HR Executive may use P_AI | HR BPO / Security |
| 7 | Run T-01 to T-11 and record evidence | HR / ABAP / Integration |
| 8 | Functional Analyst name in the program header | HR BPO / ABAP team |
| 9 | Future scope (classification, audit table, list choices, history) – separate change request | Requester |

## 12. Definition of Done

- [x] Class, report and text pool activated; syntax clean
- [x] ABAP Unit 6 / 6 passed
- [ ] ATC clean – 9 priority-2 exemptions awaiting approval
- [x] Authorization through LDB PNP; S_TCODE after the transaction exists
- [x] Messages and error handling (ZHR_BONUS_AI)
- [ ] Acceptance criteria passed (functional test pending)
- [x] Package ZHCM, transport SBEK9C1B2S; this document updated
- [ ] Transport released (developer step, after test sign-off)

## 13. Approval & Decisions

| Role | Name | Date | Decision |
|---|---|---|---|
| Developer | Abdulsamee Mohammed | 2026-11-30 | Developed |
| Technical lead | [ ] | [ ] | Pending |
| Functional / HR BPO | [ ] | [ ] | Pending |

**Decisions confirmed by the requester (30-Nov-2026):** ALV only on ZHR_BONUS_DATA, payload and push only with P_AI, no bonus logic in SAP (D-1); proceed although TS v0.2 was not approved (D-2); selection and authorization through LDB PNP (D-3); show the AI response as returned (D-4); object names as in TS v0.2, package ZHCM (D-5); default logical port (D-6); new transport SBEK9C1B2S (D-7).

**Versions:** 0.1 (26-Nov) first draft from the FS · 0.2 (27-Nov) open questions answered · **1.0 (30-Nov) as-built** – scope reduced to ALV + payload + push; FM and proxy signatures from SAP.

**Source code:** the active version in SBE (transport SBEK9C1B2S), with the DEWA program header and change history. It is not copied into this document.

## Appendix A – Interface field mapping (I-01)

All target fields are strings. Header: EMPLOYEE_ID = PERNR (8 digits), PAYLOAD_TYPE `Bonus`, SOURCE_SYSTEM `SAP_HR`, DATE_FORMAT `YYYYMMDD`, TIME_FORMAT `HHMMSS`, ATTACHMENTS empty.

| Request table | Source | Rule | Fields |
|---|---|---|---|
| CODE_0000 | P0000 | BR-P01 | PERNR, MASSN, MASSG, BEGDA, ENDDA, STAT2 |
| CODE_0001 | P0001 | BR-P02 | PERNR, BEGDA, ENDDA, ENAME, PERSG, ORGEH, PLANS |
| CODE_0002 | P0002 | BR-P02 | PERNR, BEGDA, ENDDA, VORNA, NACHN, GBDAT, GESCH, FAMST, NATIO |
| CODE_0008 | P0008 | BR-P03 | PERNR, BEGDA, ENDDA, TRFAR, TRFGB, TRFGR, LGART01/BETRG01 ← LGA01/BET01, LGART02/BETRG02 ← LGA02/BET02, ANZ01, ANZ02 |
| CODE_0034 | P0034 | BR-P02 | PERNR, BEGDA, ENDDA, DAT34, FUNKT |
| CODE_0267 | P0267 | BR-P02 | PERNR, BEGDA, ENDDA, SUBTY, BETRG, WAERS |
| CODE_2001 / CODE_2002 | P2001 / P2002 | BR-P02 | PERNR, AWART, SUBTY, BEGDA, ENDDA, KALTG |
| CODE_CRITERIA | ZHR_BONUS_CRVAL | BR-P04 | PERSG, PERSK_L, PERSK_H, CRITERIA, VALUE, ELIGIBLE, ACTIVE, BEGDA, ENDDA |
| CODE_BONUS | ZHR_S_BONUS_INFO (FM row) | BR-P07 | PERNR, GJAHR, DOJ, BAS_AMT, ENTITLMNT, AMT1, ABS_DAYS, ABS_DED, ABSDAYS_AUTH, ABSDAYS_UNAUTH, EOS_MASSN, EOS_MASSG, EOS_DATE, FULL_AMT, FINAL_AMT, APR_RATING, PROB_STATUS, ELIGIBILITY, SERVICE_PERIOD, PERSG, PERSK, STATUS |
| CODE_EXCEPTION | ZHR_BONUS_EXP | BR-P05 | PERNR, BONUS_YEAR ← GJAHR, ENTITLEMENT_FACTOR ← ENTITLMNT |
| CODE_LOG | ZHR_BONUS_LOG | BR-P06 | GJAHR, PERNR, ERDAT, ERTIME, ERNAM, CHBY_PR, STATUS, COMMENTS |

**Response** `CODE_BONUS` (first row) → ALV: EXECUTED_TIME_STAMP → AI Executed On · AI_RECOMENDATIONS → AI Recommendations · AI_CONFIDENCE_SCORE → AI Confidence Score · AI_OVERAL_RECOMENDATIONS → AI Overall Recommendation.
