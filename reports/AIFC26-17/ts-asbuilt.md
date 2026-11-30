# SAP Development Specification (As-Built)

Project: TS-HR-AIFC26-17 · Bonus Automation – AI Data Push ALV Report

This is the **post-development** version of the technical specification. It describes what is implemented and active in SAP **SBE** on 30-Nov-2026. It replaces the design assumptions in TS v0.2 with the facts read from the system. Items still open are marked **[OPEN]** (Section 15).

Source: functional specification FS-HR-AIFC26-17 v0.1, technical specification TS-HR-AIFC26-17 v0.2 (design), RICEFW items R-01 (report) and I-01 (interface). Built with the DEWA ABAP agent rules (`dewa-abap.agent.md`).

| Document ID | Version | Status | Module | Author | Date |
|---|---|---|---|---|---|
| TS-HR-AIFC26-17 | 1.0 (As-Built) | Developed – pending functional test & approval | HCM | Abdulsamee Mohammed (SAP Technical Services) | 2026-11-30 |

| System | Package | Transport request | Transport status |
|---|---|---|---|
| SBE (development) | ZHCM – HCM Developments | SBEK9C1B2S – "HR: AIFC26-17 Bonus AI validation report + proxy payload" | Modifiable (not released) |

Contents

1. Requirement
2. Development Object
3. Business Objective
3A. Business Process – As-Is
3B. Business Process – To-Be
3C. Scope Delivered and Deviations from TS v0.2
4. Existing Objects (reuse)
5. New Objects (implemented)
6. Dependencies
7. Technical Design (as built)
8. Business Rules
9. Output
10. Authorization
11. Performance
12. Testing
13. Acceptance Criteria
14. Clean Core
15. Open Points
16. Definition of Done
17. Approval & Audit Trail
Appendix A – Interface field mapping (I-01)
Appendix B – Source code (active version)

---

## 1. Requirement

Build executable ALV report **ZHR_BONUS_AI_VALIDATE** on logical database **PNP**. The report calls the existing function module **ZHR_BONUS_DATA** for the bonus year and the selected employees, and shows its output as an ALV list.

When the user ticks **"Push data to AI through proxy"** (`P_AI`), the report also:

1. builds one payload per employee from infotypes 0000, 0001, 0002, 0008, 0034, 0267, 2001, 2002, the bonus output, and the rule tables ZHR_BONUS_CRVAL, ZHR_BONUS_EXP and ZHR_BONUS_LOG;
2. sends it through the existing outbound proxy **ZCO_SI_O_N8N_AI_AGENT_OB → BONUS_AUTOMATION**;
3. shows the push status and the AI agent's response next to each bonus row.

**Agreed scope rule (requester, 30-Nov-2026):** the report does **not** calculate bonus and does **not** compare or classify the SAP result against the AI result. The bonus rules (BR-01 to BR-13) are evaluated only by the AI agent. The report only reads, transports and displays data.

## 2. Development Object

- Report (executable program, LDB PNP)
- ABAP Class (global) with ABAP Unit test class
- Message class
- Use of existing function module ZHR_BONUS_DATA (no change)
- Use of existing outbound consumer proxy ZCO_SI_O_N8N_AI_AGENT_OB (no change)

## 3. Business Objective

Give HR one report that shows the bonus program output and, on request, sends each employee's full bonus data set to the AI agent (n8n) for independent validation. Errors can then be spotted before cases enter the six-level HR/FI approval chain. The AI only advises: SAP data, case status, workflow ZHR_BONUS_APPL and IT0267 are not changed.

- **Users / Role:** HR Executive (runs the report and pushes to AI); HR Manager, HR Senior Manager and FI roles (display only, no push).
- **Expected output:** ALV list of the ZHR_BONUS_DATA output, with Excel export. When pushed: AI push status, AI recommendations, confidence score and overall recommendation per employee.

## 3A. Business Process – As-Is

| Step | Actor | Activity | System / object |
|---|---|---|---|
| 1 | HR Executive | Runs the bonus program for the bonus year | Transaction ZHR_BONUS, FM ZHR_BONUS_DATA, table ZHR_BONUS_DATA |
| 2 | System | Works out eligibility, entitlement, full amount, service period, absence days and deduction, and final amount, from IT0000/0001/0008/0034/2001 and tables ZHR_BONUS_CRVAL and ZHR_BONUS_EXP | FM ZHR_BONUS_DATA (existing rules) |
| 3 | HR Executive | Checks each case **manually** against the bonus policy (EOS reasons, probation, rating, LWOP, exception factors) | Offline / Excel |
| 4 | HR → FI (6 levels) | Approves each case | Web Dynpro / workflow ZHR_BONUS_APPL, log ZHR_BONUS_LOG |
| 5 | System | Posts the approved bonus | IT0267 (report ZHR_BONUS_UPDATE) |

**Pain points:**

- Validation is manual and depends on the person doing it.
- Errors in eligibility or calculation are often found late in the approval chain, which causes rework and rejections.
- There is no independent second check of the calculation.

## 3B. Business Process – To-Be

| Step | Actor | Activity | System / object |
|---|---|---|---|
| 1 | HR Executive | Runs **ZHR_BONUS_AI_VALIDATE** with the bonus year (optionally employee group, grade, status, personnel number, entitlement) | New report, LDB PNP |
| 2 | System | Reads the bonus output for the authorized employees through the **existing** FM ZHR_BONUS_DATA; no new calculation | FM ZHR_BONUS_DATA (unchanged) |
| 3a | HR Executive | *Without* "Push to AI": reviews the bonus list in ALV, sorts, filters, totals, exports to Excel | ALV (CL_SALV_TABLE) |
| 3b | HR Executive | *With* "Push to AI": the system builds one payload per employee (12 data sets) and sends it to the AI agent | Class ZCL_HR_BONUS_AI_VALIDATE, proxy ZCO_SI_O_N8N_AI_AGENT_OB |
| 4 | AI agent (n8n) | Applies the bonus rules BR-01 to BR-13 to the payload and returns recommendations and a confidence score | External (n8n AI agent) |
| 5 | HR Executive | Reviews each employee's AI push status, recommendation and confidence next to the SAP values. Corrects the data and re-runs the bonus program where needed. | ALV |
| 6 | HR → FI | The approval chain continues **unchanged** | ZHR_BONUS_APPL, ZHR_BONUS_LOG, IT0267 |

**Business changes:**

- **New:** an independent AI check is available before approval, run on demand.
- **Unchanged:** the bonus calculation, case status, approval workflow and IT0267 posting.
- **Out of scope:** automatic Confirmed/Exception classification and the audit table (Section 3C).

```text
As-Is :  ZHR_BONUS ─► manual check ─► 6-level approval ─► IT0267
To-Be :  ZHR_BONUS_AI_VALIDATE ─► [ALV review] ─(Push to AI)─► n8n AI agent ─► AI recommendation in ALV
                                                    └────────► 6-level approval (unchanged) ─► IT0267
```

## 3C. Scope Delivered and Deviations from TS v0.2

| TS v0.2 item | As-built | Reason |
|---|---|---|
| Report ZHR_BONUS_AI_VALIDATE, LDB PNP | **Implemented** | – |
| Selection P_GJAHR, S_ENTIT, P_AI | **Implemented** | – |
| Radio buttons R_ALL / R_CONF / R_EXCP and error 006 | **Not implemented** | Depend on classification, which is out of scope (requester, 30-Nov-2026) |
| Class ZCL_HR_BONUS_AI_VALIDATE – BUILD_PAYLOAD | **Implemented** – returns the proxy structure, not a JSON string | The proxy takes a typed structure (read in SAP) |
| CALL_AI | **Implemented as method PUSH** | Same purpose: the proxy call |
| COMPARE_CLASSIFY | **Not implemented** | No bonus or validation logic in SAP (requester) |
| WRITE_LOG, table ZHR_BONUS_AI_LOG, domain/data element ZHR_BONUS_AI_RESULT | **Not implemented** | Audit of the classification result is out of scope (requester) |
| Additional methods READ_BONUS_DATA, READ_RULE_TABLES, GET_EMPLOYEE_RULES | **Implemented** | Keep the report thin and testable (DEWA rule §1.12) |
| Message class ZHR_BONUS_AI | **Implemented** (5 messages, renumbered for the reduced scope) | See 7.3 |
| ALV columns from the FM output | **Implemented** – all ZHR_S_BONUS_INFO fields | – |
| ALV validation columns (result, AI final amount, difference, rule IDs) | **Replaced** by the AI response fields from the proxy (push status, message, executed on, recommendations, confidence, overall recommendation) | The proxy response has no recalculated-amount fields; the requester chose to show the response as returned |
| ZHR_BONUS_DATA "one PERNR per call" (TS open question 1) | **Corrected**: the FM takes a PERNR range; the report calls it in packages of 1,000 | FM signature read in SAP |
| /UI2/CL_JSON serialize/deserialize | **Not used** | The proxy works with typed structures |
| CX_AI_APPLICATION_FAULT | **Not caught** | Not declared on BONUS_AUTOMATION; only CX_AI_SYSTEM_FAULT is |
| Transaction ZHR_BONUS_AIVAL | **[OPEN]** – to be created in SE93 | ADT cannot create transactions |

## 4. Existing Objects (reuse)

All objects below were read in SBE; none were changed.

| Type | Name | Purpose | What is used |
|---|---|---|---|
| Function module | ZHR_BONUS_DATA (FG ZHR_BONUS) | Bonus program output | `IV_BONUSYR` (GJAHR), `IT_PERNR` (SEL_PERNR range), `IT_ENTITLEMENT` (ZHR_S_BENTLMNT range); returns `ET_DATA` (ZHR_S_BONUS_INFO). `IT_PERSG`, `IT_PERSK`, `IT_ORGEH` and `ET_DATA_REJ` are not passed. |
| Structure | ZHR_S_BONUS_INFO | Line type of the FM output, used as the ALV row | All fields (Section 9) |
| Structure | ZHR_S_BENTLMNT | Entitlement range (SIGN, OPTION, LOW, HIGH CHAR30) | Built from S_ENTIT |
| Table | ZHR_BONUS_CRVAL | Bonus criteria (keys PERSG, PERSK_L, PERSK_H, CRITERIA, VALUE, BEGDA; fields ENDDA, ELIGIBLE, ACTIVE) | Read only |
| Table | ZHR_BONUS_EXP | Employee entitlement exception (keys GJAHR, PERNR; field ENTITLMNT) | Read only |
| Table | ZHR_BONUS_LOG | Bonus application log (keys GJAHR, PERNR, ERDAT, ERTIME; fields ERNAM, CHBY_PR, STATUS, COMMENTS) | Read only |
| Logical database | PNP | Person selection, P_ORGIN check, infotype provision | GET PERNR, INFOTYPES statement |
| Infotypes | 0000, 0001, 0002, 0008, 0034, 0267, 2001, 2002 | HR master and time data | Fields per Appendix A |
| Proxy class | ZCO_SI_O_N8N_AI_AGENT_OB (generated, inherits CL_PROXY_CLIENT) | Outbound call to the n8n AI agent | `BONUS_AUTOMATION( IMPORTING output TYPE ZMTO_BONUS_AUTOMATION_REQ EXPORTING input TYPE ZMTO_BONUS_AUTOMATION_RESP ) RAISING CX_AI_SYSTEM_FAULT`; constructor `LOGICAL_PORT_NAME` |
| Proxy structures | ZMTO/ZDTO_BONUS_AUTOMATION_REQ, ZDTO_BONUS_AUTOMATION_REQ_CODE … _CO11, ZMTO/ZDTO_BONUS_AUTOMATION_RESP, ZDTO_BONUS_AUTOMATION_RESP_COD | Request and response message types (all fields STRING) | Appendix A |
| Class | CL_SALV_TABLE | ALV output | factory, functions, columns, aggregations |
| Exception class | CX_AI_SYSTEM_FAULT | Proxy communication fault | Caught in PUSH |

Not used: ZHR_BONUS_REP_DATA, ZHR_CL_BONUS_APPLN_ASSIST, ZHR_BONUS_UPDATE, ZHR_BONUS_APPL (unchanged), /UI2/CL_JSON.

## 5. New Objects (implemented)

| # | Type | Name | Description | Package | Transport | Status in SBE |
|---|---|---|---|---|---|---|
| 1 | Message class (SE91) | ZHR_BONUS_AI | Bonus AI validation report | ZHCM | SBEK9C1B2S | Saved (EN) |
| 2 | Class (SE24 / ADT) | ZCL_HR_BONUS_AI_VALIDATE | Bonus AI: payload build and proxy push | ZHCM | SBEK9C1B2S | **Active**; ABAP Unit 6/6 passed |
| 3 | Class test include | ZCL_HR_BONUS_AI_VALIDATE – local test class `LTC_BUILD_PAYLOAD` | ABAP Unit tests | ZHCM | SBEK9C1B2S | **Active** |
| 4 | Executable program (SE38) | ZHR_BONUS_AI_VALIDATE | Bonus AI validation ALV report | ZHCM | SBEK9C1B2S | **Active** |
| 5 | Text pool | ZHR_BONUS_AI_VALIDATE – text symbols B01, C01–C06 | Block title and ALV column texts | ZHCM | SBEK9C1B2S | **Active** |
| 6 | Transaction (SE93) | ZHR_BONUS_AIVAL | Report transaction | ZHCM | SBEK9C1B2S | **[OPEN]** – not created |

## 6. Dependencies

```text
[Transaction ZHR_BONUS_AIVAL] [OPEN]
└── Report ZHR_BONUS_AI_VALIDATE [new]
    ├── LDB PNP (P_ORGIN; IT 0000/0001/0002/0008/0034/0267/2001/2002) [standard]
    ├── Message class ZHR_BONUS_AI [new]
    ├── CL_SALV_TABLE [standard]
    └── Class ZCL_HR_BONUS_AI_VALIDATE [new]
        ├── FM ZHR_BONUS_DATA (FG ZHR_BONUS) [existing – no change]
        ├── Tables ZHR_BONUS_CRVAL, ZHR_BONUS_EXP, ZHR_BONUS_LOG [existing – read only]
        └── Proxy ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION [existing – no change]
            └── Logical port (SOAMANAGER, default) ─► n8n AI agent [external]
```

## 7. Technical Design (as built)

### 7.1 Report ZHR_BONUS_AI_VALIDATE (new · SE38)

| Attribute | Value |
|---|---|
| Title | Bonus AI validation ALV report |
| Program type | 1 – Executable program |
| Logical database | PNP (standard selection screen) |
| Application | P – Personnel administration |
| Fixed-point arithmetic | Yes |
| Message class | ZHR_BONUS_AI (`REPORT … MESSAGE-ID zhr_bonus_ai`) |
| Transaction code | ZHR_BONUS_AIVAL **[OPEN]** |
| Design | Thin report: event blocks call a local class `LCL_REPORT`; all business data logic is in ZCL_HR_BONUS_AI_VALIDATE. No FORM routines. |
| Program header | DEWA standard header block (program name, created date, author, functional analyst, title, transport, description, includes, calls, transaction code, logical database, change history) – see Appendix B.3 |

**Selection screen**

| Parameter | Type | Data element / reference | Obligatory | Default | Description |
|---|---|---|---|---|---|
| PNPPERNR, PNPSTAT2, PNPPERSG, PNPPERSK, … | Select-options (PNP standard) | PNP | No | – | Standard PNP person selection |
| P_GJAHR | Parameter | GJAHR | Yes (checked in AT SELECTION-SCREEN, message E001) | – | Bonus Year |
| S_ENTIT | Select-option | ZHR_S_BONUS_INFO-ENTITLMNT | No | – | Entitlement |
| P_AI | Checkbox | – | No | space | Push data to AI through proxy |

Block B01, title text symbol B01 "Bonus Selection". Selection texts for P_GJAHR, S_ENTIT and P_AI are **[OPEN]** (Section 15).

**Event flow**

| Event | Processing |
|---|---|
| AT SELECTION-SCREEN | `P_GJAHR` initial → `MESSAGE e001` |
| START-OF-SELECTION | PNP data selection period and person selection period are set to 01.01.–31.12. of P_GJAHR. The report object is created; it creates ZCL_HR_BONUS_AI_VALIDATE for P_GJAHR. |
| GET PERNR | `COLLECT_PERSON`: appends PERNR (already P_ORGIN-checked by PNP). If P_AI = X, buffers P0000, P0001, P0002, P0008, P0034, P0267, P2001 and P2002 for the person in a hashed table. |
| END-OF-SELECTION | `RUN` (below) |

**Processing logic – LCL_REPORT->RUN**

1. Call `ZCL_HR_BONUS_AI_VALIDATE->READ_BONUS_DATA` with the collected PERNRs and S_ENTIT converted to ZHR_S_BENTLMNT.
2. No rows returned → `MESSAGE s002 DISPLAY LIKE 'E'` and return. No push, no ALV.
3. Move the rows into the ALV table (ZHR_S_BONUS_INFO + AI columns).
4. If P_AI = X → `PUSH_TO_AI`:
   1. `READ_RULE_TABLES` once for all PERNRs in the result.
   2. For each ALV row: `BUILD_PAYLOAD` (FM row, buffered infotypes, `GET_EMPLOYEE_RULES`), then `PUSH`.
   3. Success → status icon `ICON_GREEN_LIGHT`, and the response fields are filled.
   4. Failure → status icon `ICON_RED_LIGHT`, and message E003 text goes into column PUSH_MSG (via `MESSAGE … INTO`). Processing continues with the next employee.
   5. At the end, `MESSAGE s004` with the success and failure counts.
5. `DISPLAY_ALV`:
   - `CL_SALV_TABLE=>factory`, all standard functions (sort, filter, layout, Export to spreadsheet), striped pattern, optimized columns;
   - column texts from text symbols C01–C06;
   - the six AI columns are hidden when P_AI is initial;
   - totals on FULL_AMT, AMT1, ABS_DED and FINAL_AMT;
   - SALV exceptions → message type S, displayed as E.
6. No database update anywhere in the report or class. No COMMIT WORK.

**Local class LCL_REPORT**

| Method | Visibility | Purpose |
|---|---|---|
| CONSTRUCTOR | Public | Creates ZCL_HR_BONUS_AI_VALIDATE( iv_gjahr = p_gjahr ) |
| COLLECT_PERSON | Public | GET PERNR handler (PERNR list, infotype buffer) |
| RUN | Public | END-OF-SELECTION handler |
| PUSH_TO_AI | Private | Payload, push and response mapping per employee |
| DISPLAY_ALV | Private | SALV output |
| SET_COLUMN | Private | Sets short, medium and long column texts |

### 7.2 Class ZCL_HR_BONUS_AI_VALIDATE (new · SE24 / ADT)

- **Description:** Bonus AI: payload build and proxy push.
- **Properties:** PUBLIC, FINAL, CREATE PUBLIC.
- **Responsibility:** read the bonus output, build the I-01 payload, call the proxy. No bonus calculation, no comparison, no database writes.

**Public types**

| Type | Definition |
|---|---|
| TT_P0000 … TT_P2002 | Standard tables of P0000, P0001, P0002, P0008, P0034, P0267, P2001, P2002 |
| TY_INFOTYPES | Structure with one component per infotype table above |
| TT_CRVAL / TT_EXP / TT_LOG | Standard tables of ZHR_BONUS_CRVAL / ZHR_BONUS_EXP / ZHR_BONUS_LOG |
| TY_RULES | CRVAL, EXP, LOG |
| TT_PERNR | Standard table of PERSNO |
| TT_BONUS | Standard table of ZHR_S_BONUS_INFO |
| TT_ENTIT | Standard table of ZHR_S_BENTLMNT |
| TY_PUSH_RESULT | OK (ABAP_BOOL), MESSAGE (STRING), RESPONSE (ZDTO_BONUS_AUTOMATION_RESP_COD) |

**Constants**

| Constant | Value | Use |
|---|---|---|
| GC_PAYLOAD_TYPE | `Bonus` | Payload header |
| GC_SOURCE_SYSTEM | `SAP_HR` | Payload header |
| GC_DATE_FORMAT | `YYYYMMDD` | Payload header |
| GC_TIME_FORMAT | `HHMMSS` | Payload header |
| GC_ACTIVE | `X` | ZHR_BONUS_CRVAL-ACTIVE filter |
| GC_STAT2_ACTIVE | `3` | Hiring date = first active IT0000 record |
| GC_FM_PACKAGE | 1000 | PERNRs per ZHR_BONUS_DATA call |

**Private attributes:** MV_GJAHR, MV_BEGDA (01.01.), MV_ENDDA (31.12.), MV_LOGICAL_PORT, MO_PROXY, MT_CRVAL, MT_EXP (sorted by PERNR), MT_LOG (sorted by PERNR).

#### Method CONSTRUCTOR

| Kind | Name | Type | Optional | Description |
|---|---|---|---|---|
| IMPORTING | IV_GJAHR | GJAHR | No | Bonus year; derives MV_BEGDA / MV_ENDDA |
| IMPORTING | IV_LOGICAL_PORT | PRX_LOGICAL_PORT_NAME | Yes | Proxy logical port (initial = default port) |
| IMPORTING | IO_PROXY | REF TO ZCO_SI_O_N8N_AI_AGENT_OB | Yes | Proxy instance (injection) |

#### Method READ_BONUS_DATA (public, instance, functional)

| Kind | Name | Type | Optional | Description |
|---|---|---|---|---|
| IMPORTING | IT_PERNR | TT_PERNR | No | Persons selected by PNP |
| IMPORTING | IT_ENTITLEMENT | TT_ENTIT | Yes | Entitlement range |
| RETURNING | RT_DATA | TT_BONUS | – | FM output |

Logic:

1. Split IT_PERNR into packages of GC_FM_PACKAGE.
2. For each package, build an `I EQ` SEL_PERNR range and call `ZHR_BONUS_DATA` (IV_BONUSYR = MV_GJAHR, IT_PERNR, IT_ENTITLEMENT, ET_DATA).
3. Append ET_DATA to RT_DATA.

No PERNRs means no call and an empty result.

#### Method READ_RULE_TABLES (public, instance)

| Kind | Name | Type | Optional | Description |
|---|---|---|---|---|
| IMPORTING | IT_PERNR | TT_PERNR | No | PERNRs with bonus output |

Logic: each table is read once per run, with an explicit field list:

1. **ZHR_BONUS_CRVAL:** ACTIVE = 'X', BEGDA ≤ 31.12. and ENDDA ≥ 31.12. of the bonus year.
2. Sort and de-duplicate IT_PERNR. If it is empty, return.
3. **ZHR_BONUS_EXP:** FOR ALL ENTRIES on PERNR, GJAHR = bonus year.
4. **ZHR_BONUS_LOG:** FOR ALL ENTRIES on PERNR, GJAHR = bonus year.

#### Method GET_EMPLOYEE_RULES (public, instance, functional)

| Kind | Name | Type | Optional | Description |
|---|---|---|---|---|
| IMPORTING | IV_PERNR | PERSNO | No | Employee |
| RETURNING | RS_RULES | TY_RULES | – | All buffered CRVAL rows, plus the EXP and LOG rows for the employee |

#### Method BUILD_PAYLOAD (public, instance, functional)

| Kind | Name | Type | Optional | Description |
|---|---|---|---|---|
| IMPORTING | IV_PERNR | PERSNO | No | Employee |
| IMPORTING | IS_BONUS | ZHR_S_BONUS_INFO | No | FM output row |
| IMPORTING | IS_INFOTYPES | TY_INFOTYPES | No | Infotype records (may be empty) |
| IMPORTING | IS_RULES | TY_RULES | No | Rule table rows (may be empty) |
| RETURNING | RS_REQUEST | ZMTO_BONUS_AUTOMATION_REQ | – | Proxy request |

Logic:

- **Header:**
  - EMPLOYEE_ID = PERNR, 8 digits with leading zeros;
  - PAYLOAD_TYPE, SOURCE_SYSTEM, DATE_FORMAT and TIME_FORMAT from the constants;
  - ATTACHMENTS stays empty.
- **12 tables:** filled per the filter rules in Section 8 (BR-P01 to BR-P08) and the field mapping in Appendix A. A table with no source rows stays an empty table.
- **Value format:** every value is converted with a string template. Dates stay in internal format YYYYMMDD, NUMC keeps its leading zeros, and amounts use a decimal point with no thousands separator.

#### Method PUSH (public, instance, functional)

| Kind | Name | Type | Optional | Description |
|---|---|---|---|---|
| IMPORTING | IS_REQUEST | ZMTO_BONUS_AUTOMATION_REQ | No | Payload |
| RETURNING | RS_RESULT | TY_PUSH_RESULT | – | OK flag, fault text, first response row |

Logic:

1. Get the proxy through GET_PROXY (lazy; created once per instance with MV_LOGICAL_PORT).
2. Call `BONUS_AUTOMATION( output = is_request IMPORTING input = ls_response )`. This is a synchronous call.
3. OK = abap_true; RESPONSE = first row of `MTO_BONUS_AUTOMATION_RESP-CODE_BONUS` (initial if there is none).

| Exception | When | Handling |
|---|---|---|
| CX_AI_SYSTEM_FAULT | Logical port missing, endpoint unreachable, timeout, SOAP fault (raised by the constructor or the call) | Caught. OK = abap_false, MESSAGE = exception text. The report shows E003 and continues. |

#### Method GET_PROXY (private)

Returns MO_PROXY, creating it with `NEW zco_si_o_n8n_ai_agent_ob( logical_port_name = mv_logical_port )` if it is not bound. Raises CX_AI_SYSTEM_FAULT.

### 7.3 Message class ZHR_BONUS_AI (new · SE91)

| No. | Type used | Text (EN) | Used in |
|---|---|---|---|
| 001 | E | Enter the bonus year | AT SELECTION-SCREEN |
| 002 | S, displayed as E | No bonus data found for the selection | LCL_REPORT->RUN |
| 003 | E (in ALV column via `MESSAGE … INTO`) | AI push failed for &1: &2 | LCL_REPORT->PUSH_TO_AI |
| 004 | S | &1 employee(s) sent to AI, &2 failed | LCL_REPORT->PUSH_TO_AI |
| 005 | – | Proxy could not be created: &1 | Reserved (not used; constructor faults come through 003) |

AR translations are **[OPEN]** (SE63).

### 7.4 Text elements – ZHR_BONUS_AI_VALIDATE

| Symbol | Text (EN) | Max length |
|---|---|---|
| B01 | Bonus Selection | 30 |
| C01 | AI Push Status | 30 |
| C02 | AI Push Message | 30 |
| C03 | AI Executed On | 30 |
| C04 | AI Recommendations | 30 |
| C05 | AI Confidence Score | 30 |
| C06 | AI Overall Recommendation | 30 |

Selection texts (to be maintained, **[OPEN]**): P_GJAHR "Bonus Year", S_ENTIT "Entitlement", P_AI "Push data to AI through proxy".

### 7.5 Interface I-01 – ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION (existing · use only)

| Attribute | Value |
|---|---|
| Direction | Outbound SAP → n8n AI agent, with a synchronous response |
| Technology | ABAP consumer proxy (SOAP), class ZCO_SI_O_N8N_AI_AGENT_OB inheriting from CL_PROXY_CLIENT |
| Request | ZMTO_BONUS_AUTOMATION_REQ → MTO_BONUS_AUTOMATION_REQ (ZDTO_BONUS_AUTOMATION_REQ) |
| Response | ZMTO_BONUS_AUTOMATION_RESP → MTO_BONUS_AUTOMATION_RESP-CODE_BONUS (ZDTO_BONUS_AUTOMATION_RESP_COD) |
| Granularity | One call per employee |
| Configuration | Default logical port in SOAMANAGER (no port name in code) **[OPEN – verify]** |
| Security | No endpoint, user or credentials in code |
| Error handling | CX_AI_SYSTEM_FAULT, per employee, non-blocking |

Field-level mapping: Appendix A.

## 8. Business Rules

### 8.1 Rules implemented in ABAP (payload selection and processing)

| ID | Rule | Implemented in |
|---|---|---|
| BR-P01 | PA0000: records from the **hiring date** onwards. Hiring date = earliest BEGDA with STAT2 = 3; all records with ENDDA ≥ hiring date. This includes EOS actions after 31 Dec (BR-04, BR-06). | BUILD_PAYLOAD |
| BR-P02 | PA0001, PA0002, PA0034, PA0267, PA2001, PA2002: records overlapping the bonus year (BEGDA ≤ 31.12. and ENDDA ≥ 01.01.) | BUILD_PAYLOAD |
| BR-P03 | PA0008: the record valid on 31 Dec of the bonus year (BR-07) | BUILD_PAYLOAD |
| BR-P04 | ZHR_BONUS_CRVAL: ACTIVE = X, PERSG = employee group of the FM row, PERSK_L ≤ PERSK ≤ PERSK_H, valid on 31 Dec (BR-08) | READ_RULE_TABLES + BUILD_PAYLOAD |
| BR-P05 | ZHR_BONUS_EXP: employee and bonus year (BR-09) | READ_RULE_TABLES + BUILD_PAYLOAD |
| BR-P06 | ZHR_BONUS_LOG: employee and bonus year | READ_RULE_TABLES + BUILD_PAYLOAD |
| BR-P07 | ZHR_BONUS_DATA: exactly one row, the FM output for the employee | BUILD_PAYLOAD |
| BR-P08 | Always 12 tables; empty tables are sent empty, never omitted | BUILD_PAYLOAD (structure-based) |
| BR-P09 | No FM output → message 002; nothing is sent | LCL_REPORT->RUN |
| BR-P10 | One employee's proxy failure does not stop the run | PUSH + PUSH_TO_AI |
| BR-15 | No P_ORGIN authorization → the employee is not read, shown or sent | LDB PNP |

### 8.2 Rules evaluated outside SAP (AI agent only – not implemented in ABAP)

BR-01 to BR-13 from the FS (coverage, service period, new joiner, termination, retirement, discharge after 31 Dec, basic salary on 31 Dec, entitlement band, exception factor, rating, probation, LWOP/absence, absence ≥ 181 days) are evaluated by the n8n AI agent. SAP sends only the data they need. BR-14 (classification) is out of scope.

## 9. Output

**ALV columns** (structure ZHR_S_BONUS_INFO + AI columns, in this order)

| Field | Description | Type | Total |
|---|---|---|---|
| GJAHR | Bonus year | GJAHR | |
| PERNR | Personnel number | PERSNO | |
| STATUS | Case status | ZHR_BSTAT | |
| ENAME | Employee name | EMNAM | |
| PLANS / DESIG | Position / Designation | PLANS / STEXT | |
| ORGEH / DIV / ORGDIV | Org unit / Division / Division text | ORGEH / STEXT | |
| PERSG / EGRP | Employee group / text | PERSG / PGTXT | |
| PERSK / ESGRP | Grade / text | PERSK / PKTXT | |
| DOJ | Date of joining | BEGDA | |
| BAS_AMT | Basic salary (31 Dec) | PAD_AMT7S | |
| ENTITLMNT | Entitlement | CHAR1 | |
| FULL_AMT | Full bonus amount | PAD_AMT7S | ✔ |
| EOS_MASSN / EOS_MASSG / EOS_ACTION / EOS_ACTREASON / EOS_DATE | EOS action, reason, texts, date | MASSN / MASSG / CHAR40 / ENDDA | |
| SERVICE_PERIOD | Service period (days) | NUMC 3 | |
| AMT1 | Bonus before absence deduction | PAD_AMT7S | ✔ |
| ABSDAYS_AUTH / ABSDAYS_UNAUTH / ABS_DAYS | Absence days (authorized / unauthorized / total) | NUMC 3 | |
| ABS_DED | Absence deduction | PAD_AMT7S | ✔ |
| FINAL_AMT | Final bonus amount | PAD_AMT7S | ✔ |
| APR_RATING / APPRAISAL | Appraisal rating / text | FUN34 / STEXT | |
| PROB_STATUS / PROB_STATUS_TXT | Probation status / text | ZHR_PROB_STAT / STEXT | |
| ELIGIBILITY / ELIGIBILITY_TXT | Eligibility / text | ZHR_BONUS_ELIG / CHAR15 | |
| REMARKS | Comments | CHAR50 | |
| LVL / STATUS_TXT | Approval level / status text | ZHR_BAPRLVL / CHAR30 | |
| SUBMITTED_PR / HRVERIF_PR / FDVERIF_PR | Submitted / HR-verified / FD-verified by | PERSNO | |
| PUSH_STATUS | AI Push Status (green/red light) – only with P_AI | ICON_D | |
| PUSH_MSG | AI Push Message – only with P_AI | BAPI_MSG | |
| AI_EXEC_TS | AI Executed On – only with P_AI | STRING | |
| AI_RECO | AI Recommendations – only with P_AI | STRING | |
| AI_CONFIDENCE | AI Confidence Score – only with P_AI | STRING | |
| AI_OVERALL | AI Overall Recommendation – only with P_AI | STRING | |

- **Functions:** all standard SALV functions, including sort, filter, totals, layout and Export to spreadsheet.
- **Background run (SM36):** the ALV goes to the spool.
- **Messages:** 002 (no data) and 004 (push summary) in the status bar; the per-employee 003 message is in the ALV column.
- **Database:** no table is written.

## 10. Authorization

| Authorization object | Fields / values | Where | Status |
|---|---|---|---|
| S_TCODE | TCD = ZHR_BONUS_AIVAL | Transaction start | **[OPEN]** once the transaction exists |
| P_ORGIN (and P_PERNR if active) | INFTY 0000, 0001, 0002, 0008, 0034, 0267, 2001, 2002; AUTHC R | LDB PNP, per person and infotype (BR-15) | Implemented (standard PNP) |
| Push to AI (P_AI) | No separate check (TS P-03 / role assignment) | – | **[OPEN]** – decide whether only HR Executive may tick P_AI |
| Proxy technical user | No SAP write access | SOAMANAGER / n8n | Configuration |

Data protection: personal data (names, date of birth, gender, marital status, nationality, salary) is sent only to the approved AI agent through the configured logical port. It is not written to logs, messages or dumps; message 003 carries only the PERNR and the fault text.

## 11. Performance

| Aspect | Implementation |
|---|---|
| Infotypes | Read once by PNP. Buffered only when P_AI = X. |
| Bonus data | ZHR_BONUS_DATA is called in packages of 1,000 PERNRs, not per employee |
| Rule tables | ZHR_BONUS_CRVAL, ZHR_BONUS_EXP and ZHR_BONUS_LOG are read once per run (FOR ALL ENTRIES, with a check that the driver table is not empty). There is no SELECT inside the employee loop. |
| Lookups | Hashed table for the infotype buffer; sorted tables for EXP and LOG |
| Proxy | One synchronous call per employee; the proxy object is created once per run. Runtime ≈ number of employees × AI response time, so run the full population in background (SM36). Set the timeout in SOAMANAGER. |
| Database writes | None |

## 12. Testing

### 12.1 ABAP Unit (executed – PASSED)

Test class `LTC_BUILD_PAYLOAD` (FOR TESTING, RISK LEVEL HARMLESS, DURATION SHORT) in the test include of ZCL_HR_BONUS_AI_VALIDATE.

| ID | Test method | Scenario | Result |
|---|---|---|---|
| U-01 | HEADER_AND_EMPTY_TABLES | Header constants, 8-digit EMPLOYEE_ID, empty ATTACHMENTS; empty IT2001/IT0267/LOG stay empty; FM values passed through (FINAL_AMT 60650.69, DOJ 20200102) | Passed |
| U-02 | YEAR_OVERLAP_FILTER | IT0001 and IT2001 records outside the bonus year are excluded; a record spanning the year start is included | Passed |
| U-03 | IT0008_VALID_ON_31_DEC | Only the IT0008 record valid on 31.12. is sent | Passed |
| U-04 | IT0000_FROM_HIRING | Pre-hire IT0000 record excluded; hire and EOS (ZP) records included | Passed |
| U-05 | CRITERIA_BY_GRADE_BAND | Only active CRVAL rows for PERSG and grade band, valid on 31.12. | Passed |
| U-06 | LOG_FOR_YEAR_ONLY | ZHR_BONUS_LOG rows of other years excluded | Passed |

### 12.2 Static checks (executed)

| Check | Result |
|---|---|
| Syntax check – class and report | OK |
| Activation – class, report, text pool | OK |
| ATC – ZCL_HR_BONUS_AI_VALIDATE | 0 findings |
| ATC – ZHR_BONUS_AI_VALIDATE | 0 errors; 0 priority 1; **9 × priority 2 "Usage of internal API"** for CL_SALV_TABLE, CL_SALV_COLUMNS_TABLE, IF_SALV_C_AGGREGATION and CX_SALV_*. **Exemption requested 30-Nov-2026** for all 9 (reason FPOS, approver E0099009076 – Narayan Das); approval pending |

### 12.3 Functional and integration test (to be executed)

| ID | Scenario | Expected result | Status |
|---|---|---|---|
| T-01 | Bonus year 2026, no other selection, P_AI blank | FM output for all authorized employees in the ALV; AI columns hidden; no proxy call | [OPEN] |
| T-02 | Bonus year blank | E001 "Enter the bonus year" | [OPEN] |
| T-03 | Year / selection without bonus data | 002 shown as error; no ALV; no proxy call | [OPEN] |
| T-04 | Entitlement filter S_ENTIT | Only matching entitlement rows | [OPEN] |
| T-05 | P_AI = X, sample employee | One request with 12 tables matching Appendix A; green status; AI fields filled | [OPEN] |
| T-06 | P_AI = X, logical port missing or AI agent down | All rows red with message 003; run completes; summary 004 | [OPEN] |
| T-07 | User without P_ORGIN for an org unit | Those employees not shown and not sent | [OPEN] |
| T-08 | Employee with EOS during the year (e.g. ZP on 15-Oct) | Included; PA0000 EOS record in the payload | [OPEN] |
| T-09 | Export to spreadsheet | Excel matches the screen, with totals | [OPEN] |
| T-10 | Before/after comparison of ZHR_BONUS_DATA, case status and IT0267 | No change | [OPEN] |
| T-11 | Background run (SM36) of the full population with P_AI | Completes; ALV in spool | [OPEN] |

## 13. Acceptance Criteria

| AC | Criterion | Covered by |
|---|---|---|
| AC-1 | With a bonus year and no other selection, all authorized employees with bonus output are read through ZHR_BONUS_DATA and listed | T-01 |
| AC-2 | Empty bonus year stops with "Enter the bonus year" | T-02 |
| AC-3 | No bonus output → "No bonus data found for the selection", nothing sent | T-03 |
| AC-4 | With P_AI, exactly one payload per employee with payloadType "Bonus", sourceSystem "SAP_HR" and all 12 tables (empty ones as empty) | U-01–U-06, T-05 |
| AC-5 | A proxy failure marks only that employee and the run completes | T-06 |
| AC-6 | The ALV shows all FM output columns; the AI columns appear only with P_AI; Excel export equals the screen | T-01, T-05, T-09 |
| AC-7 | No change to ZHR_BONUS_DATA, case status, approval workflow or IT0267 | T-10, code review (no DB write) |

## 14. Clean Core

- **Target:** S/4HANA / ECC HCM on-premise; classic report allowed (DEWA rule §1.12, approved report object).
- **Released / standard reuse:** CL_SALV_TABLE, generated consumer proxy (CL_PROXY_CLIENT), LDB PNP and the INFOTYPES statement (the standard HCM way to apply P_ORGIN).
- **Tier 3 elements (on-premise only, justified):**
  - LDB PNP, required by the FS;
  - the custom FM ZHR_BONUS_DATA, reused as the single source of bonus data;
  - SALV classes, reported by ATC as internal API (priority 2).
- **No modification** of SAP standard or of existing Z objects (ZHR_BONUS_DATA, ZHR_BONUS_APPL, ZHR_BONUS_UPDATE, proxy).
- **Modern ABAP:** constructor expressions, inline declarations, string templates, table expressions, class-based exceptions. There is no FORM/PERFORM, header line, obsolete MOVE/CALL METHOD/CREATE OBJECT, or `SELECT *`.
- **No hard-coded endpoints or credentials:** SOAMANAGER only.

## 15. Open Points

| # | Item | Owner | Action |
|---|---|---|---|
| 1 | Transaction ZHR_BONUS_AIVAL | ABAP team | Create in SE93 (report transaction, start with selection screen) on SBEK9C1B2S |
| 2 | Selection texts P_GJAHR, S_ENTIT, P_AI | ABAP team | SE38 → Text elements → Selection texts |
| 3 | AR translations for message class ZHR_BONUS_AI and text symbols | ABAP team | SE63 |
| 4 | ATC exemption for 9 × priority 2 (SALV internal API) – **requested 30-Nov-2026**, reason FPOS, approver E0099009076 (Narayan Das). Justification: classic on-premise SAP GUI ALV report; SALV is SAP's standard ALV API for classic reports; no released alternative; required by the TS and DEWA rule 1.12; not intended for ABAP Cloud. | Approver | Approve in ATC; then re-run ATC to confirm 0 open findings |
| 5 | Logical port of ZCO_SI_O_N8N_AI_AGENT_OB | Integration team | Verify the default port, endpoint and timeout in SOAMANAGER (SBE and further systems) |
| 6 | Restrict P_AI to HR Executive | HR BPO / Security | Decide; if needed, add an authorization check (new object or existing one) |
| 7 | PNP period behaviour | ABAP team / HR | Confirm in the functional test that leavers during the bonus year are selected (T-08) |
| 8 | Functional and integration tests T-01 to T-11 | HR / ABAP / Integration | Execute and record evidence |
| 9 | Future scope (not built): classification (COMPARE_CLASSIFY), audit table ZHR_BONUS_AI_LOG, list choices R_CONF / R_EXCP, history display | Requester | Separate change request if required |
| 10 | Functional Analyst name in the program header of ZHR_BONUS_AI_VALIDATE is blank | HR BPO / ABAP team | Provide the name and update the header |

## 16. Definition of Done

- [x] Implementation completed and activated (class, report, text pool)
- [x] Syntax check clean
- [ ] ATC clean – no priority 1; 9 × priority 2 exemptions requested, awaiting approval (Open point 4)
- [x] Authorization via LDB PNP (P_ORGIN); S_TCODE pending transaction (Open point 1)
- [x] Error handling and messages implemented (message class ZHR_BONUS_AI)
- [x] ABAP Unit completed – 6/6 passed
- [ ] Acceptance criteria passed (functional test pending)
- [x] Objects assigned to package ZHCM and transport SBEK9C1B2S
- [x] Technical documentation updated (this document)
- [ ] Transport released (developer step, after test sign-off)

## 17. Approval & Audit Trail

| Role | Name | Date | Decision |
|---|---|---|---|
| Developer | Abdulsamee Mohammed | 2026-11-30 | Developed |
| Technical lead | [ ] | [ ] | Pending |
| Functional / HR BPO | [ ] | [ ] | Pending |

**Development decisions (confirmed by the requester, 30-Nov-2026)**

| # | Decision |
|---|---|
| D-1 | Build the ALV only on the existing FM ZHR_BONUS_DATA; the payload and proxy push run only when "Push data to AI through proxy" is ticked; no bonus calculation or validation logic in SAP |
| D-2 | Proceed with development although TS v0.2 was not yet approved |
| D-3 | Selection and authorization through LDB PNP |
| D-4 | Show the AI response fields and push status in the ALV (display only) |
| D-5 | Object names as in TS v0.2: ZHR_BONUS_AI_VALIDATE / ZCL_HR_BONUS_AI_VALIDATE / ZHR_BONUS_AI; package ZHCM |
| D-6 | Default logical port (none in code) |
| D-7 | New transport request SBEK9C1B2S |

**Version history**

| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-11-26 | First draft from FS-HR-AIFC26-17 v0.1 |
| 0.2 | 2026-11-27 | Open questions 1, 2, 3 and 6 answered |
| 1.0 | 2026-11-30 | **As-built.** Scope reduced to ALV + payload + push (no classification or audit). FM and proxy signatures taken from SAP. All implemented artefacts, tests and open points documented. |

---

## Appendix A – Interface field mapping (I-01)

All target fields are of type STRING. Source values are converted with string templates: dates are YYYYMMDD, times HHMMSS, and amounts use a decimal point.

### A.1 Header – ZDTO_BONUS_AUTOMATION_REQ

| Target field | Source |
|---|---|
| EMPLOYEE_ID | PERNR (8 digits, leading zeros) |
| PAYLOAD_TYPE | `Bonus` |
| SOURCE_SYSTEM | `SAP_HR` |
| DATE_FORMAT | `YYYYMMDD` |
| TIME_FORMAT | `HHMMSS` |
| ATTACHMENTS | empty |

### A.2 Tables

| Request table (line type) | Source | Filter | Target ← source fields |
|---|---|---|---|
| CODE_0000 (…_REQ_CO11) | P0000 | BR-P01 | PERNR, MASSN, MASSG, BEGDA, ENDDA, STAT2 |
| CODE_0001 (…_REQ_CO10) | P0001 | BR-P02 | PERNR, BEGDA, ENDDA, ENAME, PERSG, ORGEH, PLANS |
| CODE_0002 (…_REQ_COD9) | P0002 | BR-P02 | PERNR, BEGDA, ENDDA, VORNA, NACHN, GBDAT, GESCH, FAMST, NATIO |
| CODE_0008 (…_REQ_COD8) | P0008 | BR-P03 | PERNR, BEGDA, ENDDA, TRFAR, TRFGB, TRFGR, LGART01 ← LGA01, BETRG01 ← BET01, LGART02 ← LGA02, BETRG02 ← BET02, ANZ01, ANZ02 |
| CODE_0034 (…_REQ_COD7) | P0034 | BR-P02 | PERNR, BEGDA, ENDDA, DAT34, FUNKT |
| CODE_0267 (…_REQ_COD6) | P0267 | BR-P02 | PERNR, BEGDA, ENDDA, SUBTY, BETRG, WAERS |
| CODE_2001 (…_REQ_COD5) | P2001 | BR-P02 | PERNR, AWART, SUBTY, BEGDA, ENDDA, KALTG |
| CODE_2002 (…_REQ_COD4) | P2002 | BR-P02 | PERNR, AWART, SUBTY, BEGDA, ENDDA, KALTG |
| CODE_CRITERIA (…_REQ_COD2) | ZHR_BONUS_CRVAL | BR-P04 | PERSG, PERSK_L, PERSK_H, CRITERIA, VALUE, ELIGIBLE, ACTIVE, BEGDA, ENDDA |
| CODE_BONUS (…_REQ_COD3) | ZHR_S_BONUS_INFO (FM row) | BR-P07 | PERNR, GJAHR, DOJ, BAS_AMT, ENTITLMNT, AMT1, ABS_DAYS, ABS_DED, ABSDAYS_AUTH, ABSDAYS_UNAUTH, EOS_MASSN, EOS_MASSG, EOS_DATE, FULL_AMT, FINAL_AMT, APR_RATING, PROB_STATUS, ELIGIBILITY, SERVICE_PERIOD, PERSG, PERSK, STATUS |
| CODE_EXCEPTION (…_REQ_COD1) | ZHR_BONUS_EXP | BR-P05 | PERNR, BONUS_YEAR ← GJAHR, ENTITLEMENT_FACTOR ← ENTITLMNT |
| CODE_LOG (…_REQ_CODE) | ZHR_BONUS_LOG | BR-P06 | GJAHR, PERNR, ERDAT, ERTIME, ERNAM, CHBY_PR, STATUS, COMMENTS |

### A.3 Response – ZDTO_BONUS_AUTOMATION_RESP-CODE_BONUS (first row) → ALV

| Response field | ALV column |
|---|---|
| EXECUTED_TIME_STAMP | AI_EXEC_TS – AI Executed On |
| AI_RECOMENDATIONS | AI_RECO – AI Recommendations |
| AI_CONFIDENCE_SCORE | AI_CONFIDENCE – AI Confidence Score |
| AI_OVERAL_RECOMENDATIONS | AI_OVERALL – AI Overall Recommendation |
| PERNR … STATUS (echo of CODE_BONUS) | Not displayed |

---

## Appendix B – Source code (active version, SBE, 30-Nov-2026)

### B.1 Class ZCL_HR_BONUS_AI_VALIDATE – global class (main source)

```abap
"! <p>AIFC26-17 Bonus AI: builds the per-employee payload from the
"! ZHR_BONUS_DATA output, infotypes and bonus rule tables, and pushes it
"! through proxy ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION.</p>
"! <p>No bonus calculation, comparison or classification is done here.</p>
CLASS zcl_hr_bonus_ai_validate DEFINITION
  PUBLIC
  FINAL
  CREATE PUBLIC.

  PUBLIC SECTION.
    TYPES:
      tt_p0000 TYPE STANDARD TABLE OF p0000 WITH DEFAULT KEY,
      tt_p0001 TYPE STANDARD TABLE OF p0001 WITH DEFAULT KEY,
      tt_p0002 TYPE STANDARD TABLE OF p0002 WITH DEFAULT KEY,
      tt_p0008 TYPE STANDARD TABLE OF p0008 WITH DEFAULT KEY,
      tt_p0034 TYPE STANDARD TABLE OF p0034 WITH DEFAULT KEY,
      tt_p0267 TYPE STANDARD TABLE OF p0267 WITH DEFAULT KEY,
      tt_p2001 TYPE STANDARD TABLE OF p2001 WITH DEFAULT KEY,
      tt_p2002 TYPE STANDARD TABLE OF p2002 WITH DEFAULT KEY,
      BEGIN OF ty_infotypes,
        p0000 TYPE tt_p0000,
        p0001 TYPE tt_p0001,
        p0002 TYPE tt_p0002,
        p0008 TYPE tt_p0008,
        p0034 TYPE tt_p0034,
        p0267 TYPE tt_p0267,
        p2001 TYPE tt_p2001,
        p2002 TYPE tt_p2002,
      END OF ty_infotypes,
      tt_crval TYPE STANDARD TABLE OF zhr_bonus_crval WITH DEFAULT KEY,
      tt_exp   TYPE STANDARD TABLE OF zhr_bonus_exp WITH DEFAULT KEY,
      tt_log   TYPE STANDARD TABLE OF zhr_bonus_log WITH DEFAULT KEY,
      BEGIN OF ty_rules,
        crval TYPE tt_crval,
        exp   TYPE tt_exp,
        log   TYPE tt_log,
      END OF ty_rules,
      tt_pernr TYPE STANDARD TABLE OF persno WITH DEFAULT KEY,
      tt_bonus TYPE STANDARD TABLE OF zhr_s_bonus_info WITH DEFAULT KEY,
      tt_entit TYPE STANDARD TABLE OF zhr_s_bentlmnt WITH DEFAULT KEY,
      BEGIN OF ty_push_result,
        ok       TYPE abap_bool,
        message  TYPE string,
        response TYPE zdto_bonus_automation_resp_cod,
      END OF ty_push_result.

    CONSTANTS:
      gc_payload_type  TYPE string VALUE `Bonus` ##NO_TEXT,
      gc_source_system TYPE string VALUE `SAP_HR` ##NO_TEXT,
      gc_date_format   TYPE string VALUE `YYYYMMDD` ##NO_TEXT,
      gc_time_format   TYPE string VALUE `HHMMSS` ##NO_TEXT,
      gc_active        TYPE zactivate VALUE 'X',
      gc_stat2_active  TYPE stat2 VALUE '3',
      gc_fm_package    TYPE i VALUE 1000.

    "! @parameter iv_gjahr        | Bonus year
    "! @parameter iv_logical_port | Proxy logical port (initial = default port)
    "! @parameter io_proxy        | Proxy instance (injection for tests)
    METHODS constructor
      IMPORTING
        iv_gjahr        TYPE gjahr
        iv_logical_port TYPE prx_logical_port_name OPTIONAL
        io_proxy        TYPE REF TO zco_si_o_n8n_ai_agent_ob OPTIONAL.

    "! Calls the existing FM ZHR_BONUS_DATA for the given persons
    "! (packages of GC_FM_PACKAGE). No PERNR = no call, empty result.
    METHODS read_bonus_data
      IMPORTING
        it_pernr       TYPE tt_pernr
        it_entitlement TYPE tt_entit OPTIONAL
      RETURNING
        VALUE(rt_data) TYPE tt_bonus.

    "! Reads ZHR_BONUS_CRVAL, ZHR_BONUS_EXP and ZHR_BONUS_LOG once per run.
    METHODS read_rule_tables
      IMPORTING
        it_pernr TYPE tt_pernr.

    "! Rule table rows from the run buffer for one employee.
    METHODS get_employee_rules
      IMPORTING
        iv_pernr        TYPE persno
      RETURNING
        VALUE(rs_rules) TYPE ty_rules.

    "! Builds the proxy request for one employee (12 tables, empty ones stay empty).
    METHODS build_payload
      IMPORTING
        iv_pernr          TYPE persno
        is_bonus          TYPE zhr_s_bonus_info
        is_infotypes      TYPE ty_infotypes
        is_rules          TYPE ty_rules
      RETURNING
        VALUE(rs_request) TYPE zmto_bonus_automation_req.

    "! Sends one request through BONUS_AUTOMATION. Never raises; a fault
    "! is returned as ok = false with the fault text.
    METHODS push
      IMPORTING
        is_request       TYPE zmto_bonus_automation_req
      RETURNING
        VALUE(rs_result) TYPE ty_push_result.

  PROTECTED SECTION.
  PRIVATE SECTION.
    DATA:
      mv_gjahr        TYPE gjahr,
      mv_begda        TYPE begda,
      mv_endda        TYPE endda,
      mv_logical_port TYPE prx_logical_port_name,
      mo_proxy        TYPE REF TO zco_si_o_n8n_ai_agent_ob,
      mt_crval        TYPE tt_crval,
      mt_exp          TYPE SORTED TABLE OF zhr_bonus_exp WITH NON-UNIQUE KEY pernr,
      mt_log          TYPE SORTED TABLE OF zhr_bonus_log WITH NON-UNIQUE KEY pernr.

    METHODS get_proxy
      RETURNING
        VALUE(ro_proxy) TYPE REF TO zco_si_o_n8n_ai_agent_ob
      RAISING
        cx_ai_system_fault.

ENDCLASS.



CLASS zcl_hr_bonus_ai_validate IMPLEMENTATION.


  METHOD constructor.
    mv_gjahr        = iv_gjahr.
    mv_begda        = |{ iv_gjahr }0101|.
    mv_endda        = |{ iv_gjahr }1231|.
    mv_logical_port = iv_logical_port.
    mo_proxy        = io_proxy.
  ENDMETHOD.


  METHOD read_bonus_data.
    DATA:
      lt_rng  TYPE STANDARD TABLE OF sel_pernr,
      lt_ent  TYPE tt_entit,
      lt_data TYPE tt_bonus.

    DATA(lv_count) = lines( it_pernr ).
    DATA(lv_from)  = 1.
    WHILE lv_from <= lv_count.
      DATA(lv_to) = nmin( val1 = lv_from + gc_fm_package - 1 val2 = lv_count ).
      lt_rng = VALUE #( FOR i = lv_from WHILE i <= lv_to
                        ( sign = 'I' option = 'EQ' low = it_pernr[ i ] ) ).
      lt_ent = it_entitlement.
      CLEAR lt_data.

      CALL FUNCTION 'ZHR_BONUS_DATA'
        EXPORTING
          iv_bonusyr     = mv_gjahr
        TABLES
          it_pernr       = lt_rng
          it_entitlement = lt_ent
          et_data        = lt_data.

      APPEND LINES OF lt_data TO rt_data.
      lv_from = lv_to + 1.
    ENDWHILE.
  ENDMETHOD.


  METHOD read_rule_tables.
    CLEAR: mt_crval, mt_exp, mt_log.

    SELECT persg, persk_l, persk_h, criteria, value, begda, endda, eligible, active
      FROM zhr_bonus_crval
      WHERE active = @gc_active
        AND begda <= @mv_endda
        AND endda >= @mv_endda
      INTO CORRESPONDING FIELDS OF TABLE @mt_crval.

    DATA(lt_pernr) = it_pernr.
    SORT lt_pernr.
    DELETE ADJACENT DUPLICATES FROM lt_pernr.
    IF lt_pernr IS INITIAL.
      RETURN.
    ENDIF.

    SELECT gjahr, pernr, entitlmnt
      FROM zhr_bonus_exp
      FOR ALL ENTRIES IN @lt_pernr
      WHERE pernr = @lt_pernr-table_line
        AND gjahr = @mv_gjahr
      INTO CORRESPONDING FIELDS OF TABLE @mt_exp.

    SELECT gjahr, pernr, erdat, ertime, ernam, chby_pr, status, comments
      FROM zhr_bonus_log
      FOR ALL ENTRIES IN @lt_pernr
      WHERE pernr = @lt_pernr-table_line
        AND gjahr = @mv_gjahr
      INTO CORRESPONDING FIELDS OF TABLE @mt_log.
  ENDMETHOD.


  METHOD get_employee_rules.
    rs_rules-crval = mt_crval.
    rs_rules-exp   = VALUE #( FOR ls_exp IN mt_exp WHERE ( pernr = iv_pernr ) ( ls_exp ) ).
    rs_rules-log   = VALUE #( FOR ls_log IN mt_log WHERE ( pernr = iv_pernr ) ( ls_log ) ).
  ENDMETHOD.


  METHOD build_payload.
    ASSIGN rs_request-mto_bonus_automation_req TO FIELD-SYMBOL(<ls_req>).

    <ls_req>-employee_id   = |{ iv_pernr }|.
    <ls_req>-payload_type  = gc_payload_type.
    <ls_req>-source_system = gc_source_system.
    <ls_req>-date_format   = gc_date_format.
    <ls_req>-time_format   = gc_time_format.

    " PA0000: only records from the hiring date (first active record) onwards
    DATA(lv_hire) = REDUCE begda( INIT lv_min = CONV begda( '99991231' )
                                  FOR ls_h IN is_infotypes-p0000 WHERE ( stat2 = gc_stat2_active )
                                  NEXT lv_min = COND #( WHEN ls_h-begda < lv_min THEN ls_h-begda ELSE lv_min ) ).
    IF lv_hire = '99991231'.
      CLEAR lv_hire.
    ENDIF.

    <ls_req>-code_0000 = VALUE #( FOR ls_0000 IN is_infotypes-p0000 WHERE ( endda >= lv_hire )
                                  ( pernr = |{ ls_0000-pernr }|
                                    massn = |{ ls_0000-massn }|
                                    massg = |{ ls_0000-massg }|
                                    begda = |{ ls_0000-begda }|
                                    endda = |{ ls_0000-endda }|
                                    stat2 = |{ ls_0000-stat2 }| ) ).

    <ls_req>-code_0001 = VALUE #( FOR ls_0001 IN is_infotypes-p0001
                                  WHERE ( begda <= mv_endda AND endda >= mv_begda )
                                  ( pernr = |{ ls_0001-pernr }|
                                    begda = |{ ls_0001-begda }|
                                    endda = |{ ls_0001-endda }|
                                    ename = |{ ls_0001-ename }|
                                    persg = |{ ls_0001-persg }|
                                    orgeh = |{ ls_0001-orgeh }|
                                    plans = |{ ls_0001-plans }| ) ).

    <ls_req>-code_0002 = VALUE #( FOR ls_0002 IN is_infotypes-p0002
                                  WHERE ( begda <= mv_endda AND endda >= mv_begda )
                                  ( pernr = |{ ls_0002-pernr }|
                                    begda = |{ ls_0002-begda }|
                                    endda = |{ ls_0002-endda }|
                                    vorna = |{ ls_0002-vorna }|
                                    nachn = |{ ls_0002-nachn }|
                                    gbdat = |{ ls_0002-gbdat }|
                                    gesch = |{ ls_0002-gesch }|
                                    famst = |{ ls_0002-famst }|
                                    natio = |{ ls_0002-natio }| ) ).

    " PA0008: record valid on 31 Dec of the bonus year
    <ls_req>-code_0008 = VALUE #( FOR ls_0008 IN is_infotypes-p0008
                                  WHERE ( begda <= mv_endda AND endda >= mv_endda )
                                  ( pernr   = |{ ls_0008-pernr }|
                                    begda   = |{ ls_0008-begda }|
                                    endda   = |{ ls_0008-endda }|
                                    trfar   = |{ ls_0008-trfar }|
                                    trfgb   = |{ ls_0008-trfgb }|
                                    trfgr   = |{ ls_0008-trfgr }|
                                    lgart01 = |{ ls_0008-lga01 }|
                                    betrg01 = |{ ls_0008-bet01 }|
                                    lgart02 = |{ ls_0008-lga02 }|
                                    betrg02 = |{ ls_0008-bet02 }|
                                    anz01   = |{ ls_0008-anz01 }|
                                    anz02   = |{ ls_0008-anz02 }| ) ).

    <ls_req>-code_0034 = VALUE #( FOR ls_0034 IN is_infotypes-p0034
                                  WHERE ( begda <= mv_endda AND endda >= mv_begda )
                                  ( pernr = |{ ls_0034-pernr }|
                                    begda = |{ ls_0034-begda }|
                                    endda = |{ ls_0034-endda }|
                                    dat34 = |{ ls_0034-dat34 }|
                                    funkt = |{ ls_0034-funkt }| ) ).

    <ls_req>-code_0267 = VALUE #( FOR ls_0267 IN is_infotypes-p0267
                                  WHERE ( begda <= mv_endda AND endda >= mv_begda )
                                  ( pernr = |{ ls_0267-pernr }|
                                    begda = |{ ls_0267-begda }|
                                    endda = |{ ls_0267-endda }|
                                    subty = |{ ls_0267-subty }|
                                    betrg = |{ ls_0267-betrg }|
                                    waers = |{ ls_0267-waers }| ) ).

    <ls_req>-code_2001 = VALUE #( FOR ls_2001 IN is_infotypes-p2001
                                  WHERE ( begda <= mv_endda AND endda >= mv_begda )
                                  ( pernr = |{ ls_2001-pernr }|
                                    awart = |{ ls_2001-awart }|
                                    subty = |{ ls_2001-subty }|
                                    begda = |{ ls_2001-begda }|
                                    endda = |{ ls_2001-endda }|
                                    kaltg = |{ ls_2001-kaltg }| ) ).

    <ls_req>-code_2002 = VALUE #( FOR ls_2002 IN is_infotypes-p2002
                                  WHERE ( begda <= mv_endda AND endda >= mv_begda )
                                  ( pernr = |{ ls_2002-pernr }|
                                    awart = |{ ls_2002-awart }|
                                    subty = |{ ls_2002-subty }|
                                    begda = |{ ls_2002-begda }|
                                    endda = |{ ls_2002-endda }|
                                    kaltg = |{ ls_2002-kaltg }| ) ).

    " ZHR_BONUS_CRVAL: active entries for the employee's group and grade band, valid on 31 Dec
    <ls_req>-code_criteria = VALUE #( FOR ls_crval IN is_rules-crval
                                      WHERE ( active  =  gc_active
                                          AND persg   =  is_bonus-persg
                                          AND persk_l <= is_bonus-persk
                                          AND persk_h >= is_bonus-persk
                                          AND begda   <= mv_endda
                                          AND endda   >= mv_endda )
                                      ( persg    = |{ ls_crval-persg }|
                                        persk_l  = |{ ls_crval-persk_l }|
                                        persk_h  = |{ ls_crval-persk_h }|
                                        criteria = |{ ls_crval-criteria }|
                                        value    = |{ ls_crval-value }|
                                        eligible = |{ ls_crval-eligible }|
                                        active   = |{ ls_crval-active }|
                                        begda    = |{ ls_crval-begda }|
                                        endda    = |{ ls_crval-endda }| ) ).

    <ls_req>-code_bonus = VALUE #( ( pernr          = |{ iv_pernr }|
                                     gjahr          = |{ is_bonus-gjahr }|
                                     doj            = |{ is_bonus-doj }|
                                     bas_amt        = |{ is_bonus-bas_amt }|
                                     entitlmnt      = |{ is_bonus-entitlmnt }|
                                     amt1           = |{ is_bonus-amt1 }|
                                     abs_days       = |{ is_bonus-abs_days }|
                                     abs_ded        = |{ is_bonus-abs_ded }|
                                     absdays_auth   = |{ is_bonus-absdays_auth }|
                                     absdays_unauth = |{ is_bonus-absdays_unauth }|
                                     eos_massn      = |{ is_bonus-eos_massn }|
                                     eos_massg      = |{ is_bonus-eos_massg }|
                                     eos_date       = |{ is_bonus-eos_date }|
                                     full_amt       = |{ is_bonus-full_amt }|
                                     final_amt      = |{ is_bonus-final_amt }|
                                     apr_rating     = |{ is_bonus-apr_rating }|
                                     prob_status    = |{ is_bonus-prob_status }|
                                     eligibility    = |{ is_bonus-eligibility }|
                                     service_period = |{ is_bonus-service_period }|
                                     persg          = |{ is_bonus-persg }|
                                     persk          = |{ is_bonus-persk }|
                                     status         = |{ is_bonus-status }| ) ).

    <ls_req>-code_exception = VALUE #( FOR ls_exp IN is_rules-exp
                                       WHERE ( pernr = iv_pernr AND gjahr = mv_gjahr )
                                       ( pernr              = |{ ls_exp-pernr }|
                                         bonus_year         = |{ ls_exp-gjahr }|
                                         entitlement_factor = |{ ls_exp-entitlmnt }| ) ).

    <ls_req>-code_log = VALUE #( FOR ls_log IN is_rules-log
                                 WHERE ( pernr = iv_pernr AND gjahr = mv_gjahr )
                                 ( gjahr    = |{ ls_log-gjahr }|
                                   pernr    = |{ ls_log-pernr }|
                                   erdat    = |{ ls_log-erdat }|
                                   ertime   = |{ ls_log-ertime }|
                                   ernam    = |{ ls_log-ernam }|
                                   chby_pr  = |{ ls_log-chby_pr }|
                                   status   = |{ ls_log-status }|
                                   comments = |{ ls_log-comments }| ) ).
  ENDMETHOD.


  METHOD push.
    TRY.
        get_proxy( )->bonus_automation( EXPORTING output = is_request
                                        IMPORTING input  = DATA(ls_response) ).
        rs_result-ok       = abap_true.
        rs_result-response = VALUE #( ls_response-mto_bonus_automation_resp-code_bonus[ 1 ] OPTIONAL ).
      CATCH cx_ai_system_fault INTO DATA(lx_fault).
        rs_result-ok      = abap_false.
        rs_result-message = lx_fault->get_text( ).
    ENDTRY.
  ENDMETHOD.


  METHOD get_proxy.
    IF mo_proxy IS NOT BOUND.
      mo_proxy = NEW #( logical_port_name = mv_logical_port ).
    ENDIF.
    ro_proxy = mo_proxy.
  ENDMETHOD.

ENDCLASS.
```

### B.2 Class ZCL_HR_BONUS_AI_VALIDATE – test classes include

```abap
CLASS ltc_build_payload DEFINITION FINAL
  FOR TESTING RISK LEVEL HARMLESS DURATION SHORT.

  PRIVATE SECTION.
    CONSTANTS:
      lc_pernr TYPE persno VALUE '00088123',
      lc_gjahr TYPE gjahr  VALUE '2026'.

    DATA mo_cut TYPE REF TO zcl_hr_bonus_ai_validate.

    METHODS setup.
    METHODS bonus_row RETURNING VALUE(rs_bonus) TYPE zhr_s_bonus_info.

    METHODS header_and_empty_tables FOR TESTING.
    METHODS year_overlap_filter     FOR TESTING.
    METHODS it0008_valid_on_31_dec  FOR TESTING.
    METHODS it0000_from_hiring      FOR TESTING.
    METHODS criteria_by_grade_band  FOR TESTING.
    METHODS log_for_year_only       FOR TESTING.
ENDCLASS.


CLASS ltc_build_payload IMPLEMENTATION.

  METHOD setup.
    mo_cut = NEW #( iv_gjahr = lc_gjahr ).
  ENDMETHOD.


  METHOD bonus_row.
    rs_bonus = VALUE #( gjahr = lc_gjahr pernr = lc_pernr persg = 'C' persk = '15'
                        doj = '20200102' final_amt = '60650.69' ).
  ENDMETHOD.


  METHOD header_and_empty_tables.
    DATA(ls_req) = mo_cut->build_payload( iv_pernr     = lc_pernr
                                          is_bonus     = bonus_row( )
                                          is_infotypes = VALUE #( )
                                          is_rules     = VALUE #( ) )-mto_bonus_automation_req.

    cl_abap_unit_assert=>assert_equals( act = ls_req-employee_id   exp = `00088123` ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-payload_type  exp = `Bonus` ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-source_system exp = `SAP_HR` ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-date_format   exp = `YYYYMMDD` ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-time_format   exp = `HHMMSS` ).
    cl_abap_unit_assert=>assert_initial( ls_req-attachments ).
    cl_abap_unit_assert=>assert_initial( ls_req-code_2001 ).
    cl_abap_unit_assert=>assert_initial( ls_req-code_0267 ).
    cl_abap_unit_assert=>assert_initial( ls_req-code_log ).
    cl_abap_unit_assert=>assert_equals( act = lines( ls_req-code_bonus ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_bonus[ 1 ]-final_amt exp = `60650.69` ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_bonus[ 1 ]-doj       exp = `20200102` ).
  ENDMETHOD.


  METHOD year_overlap_filter.
    DATA(ls_it) = VALUE zcl_hr_bonus_ai_validate=>ty_infotypes(
      p0001 = VALUE #( ( pernr = lc_pernr begda = '20250101' endda = '20251231' plans = '11111111' )
                       ( pernr = lc_pernr begda = '20260101' endda = '99991231' plans = '22222222' ) )
      p2001 = VALUE #( ( pernr = lc_pernr begda = '20251230' endda = '20260102' awart = '0100' kaltg = 4 )
                       ( pernr = lc_pernr begda = '20270101' endda = '20270105' awart = '0100' kaltg = 5 ) ) ).

    DATA(ls_req) = mo_cut->build_payload( iv_pernr     = lc_pernr
                                          is_bonus     = bonus_row( )
                                          is_infotypes = ls_it
                                          is_rules     = VALUE #( ) )-mto_bonus_automation_req.

    cl_abap_unit_assert=>assert_equals( act = lines( ls_req-code_0001 ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_0001[ 1 ]-plans exp = `22222222` ).
    cl_abap_unit_assert=>assert_equals( act = lines( ls_req-code_2001 ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_2001[ 1 ]-begda exp = `20251230` ).
  ENDMETHOD.


  METHOD it0008_valid_on_31_dec.
    DATA(ls_it) = VALUE zcl_hr_bonus_ai_validate=>ty_infotypes(
      p0008 = VALUE #( ( pernr = lc_pernr begda = '20260101' endda = '20261130' lga01 = '1000' )
                       ( pernr = lc_pernr begda = '20261201' endda = '99991231' lga01 = '1000' ) ) ).

    DATA(ls_req) = mo_cut->build_payload( iv_pernr     = lc_pernr
                                          is_bonus     = bonus_row( )
                                          is_infotypes = ls_it
                                          is_rules     = VALUE #( ) )-mto_bonus_automation_req.

    cl_abap_unit_assert=>assert_equals( act = lines( ls_req-code_0008 ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_0008[ 1 ]-begda exp = `20261201` ).
  ENDMETHOD.


  METHOD it0000_from_hiring.
    DATA(ls_it) = VALUE zcl_hr_bonus_ai_validate=>ty_infotypes(
      p0000 = VALUE #( ( pernr = lc_pernr begda = '19000101' endda = '20200101' stat2 = '0' )
                       ( pernr = lc_pernr begda = '20200102' endda = '20261014' stat2 = '3' massn = '01' )
                       ( pernr = lc_pernr begda = '20261015' endda = '99991231' stat2 = '0' massn = 'ZP' ) ) ).

    DATA(ls_req) = mo_cut->build_payload( iv_pernr     = lc_pernr
                                          is_bonus     = bonus_row( )
                                          is_infotypes = ls_it
                                          is_rules     = VALUE #( ) )-mto_bonus_automation_req.

    cl_abap_unit_assert=>assert_equals( act = lines( ls_req-code_0000 ) exp = 2 ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_0000[ 1 ]-begda exp = `20200102` ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_0000[ 2 ]-massn exp = `ZP` ).
  ENDMETHOD.


  METHOD criteria_by_grade_band.
    DATA(ls_rules) = VALUE zcl_hr_bonus_ai_validate=>ty_rules(
      crval = VALUE #( active = 'X'
                       ( persg = 'C' persk_l = '10' persk_h = '20' criteria = 'ENT' value = '3'
                         begda = '20200101' endda = '99991231' )
                       ( persg = 'E' persk_l = '10' persk_h = '20' criteria = 'ENT' value = '2'
                         begda = '20200101' endda = '99991231' )
                       ( persg = 'C' persk_l = '10' persk_h = '20' criteria = 'ENT' value = '1'
                         begda = '20200101' endda = '20251231' ) ) ).

    DATA(ls_req) = mo_cut->build_payload( iv_pernr     = lc_pernr
                                          is_bonus     = bonus_row( )
                                          is_infotypes = VALUE #( )
                                          is_rules     = ls_rules )-mto_bonus_automation_req.

    cl_abap_unit_assert=>assert_equals( act = lines( ls_req-code_criteria ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_criteria[ 1 ]-value exp = `3` ).
  ENDMETHOD.


  METHOD log_for_year_only.
    DATA(ls_rules) = VALUE zcl_hr_bonus_ai_validate=>ty_rules(
      log = VALUE #( pernr = lc_pernr
                     ( gjahr = '2025' erdat = '20250301' ertime = '101500' status = 'A' )
                     ( gjahr = '2026' erdat = '20260301' ertime = '093000' status = 'B' ) ) ).

    DATA(ls_req) = mo_cut->build_payload( iv_pernr     = lc_pernr
                                          is_bonus     = bonus_row( )
                                          is_infotypes = VALUE #( )
                                          is_rules     = ls_rules )-mto_bonus_automation_req.

    cl_abap_unit_assert=>assert_equals( act = lines( ls_req-code_log ) exp = 1 ).
    cl_abap_unit_assert=>assert_equals( act = ls_req-code_log[ 1 ]-ertime exp = `093000` ).
  ENDMETHOD.

ENDCLASS.
```

### B.3 Report ZHR_BONUS_AI_VALIDATE

```abap
*&---------------------------------------------------------------------*
*Program Name            : ZHR_BONUS_AI_VALIDATE                       *
*Created date            : 30.11.2026                                  *
*Authors Name            : Abdulsamee Mohammed                         *
*Functional Analyst      :                                             *
*Program Title           : Bonus AI Validation ALV Report              *
*                                                                      *
*&---------------------------------------------------------------------*
*& Development                                                         *
*&----------------------------------------------------------------------
*Transport Request No    : SBEK9C1B2S                                  *
*Description             : AIFC26-17 Bonus Automation - ALV of FM      *
*                          ZHR_BONUS_DATA output; optional push of     *
*                          employee bonus data to the AI agent (n8n)   *
*                          via proxy ZCO_SI_O_N8N_AI_AGENT_OB.         *
*                          No bonus calculation / comparison here.     *
*Includes                : None                                        *
*Calls                   : ZCL_HR_BONUS_AI_VALIDATE                    *
*                          FM ZHR_BONUS_DATA                           *
*                          ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION  *
*Transaction Code        : ZHR_BONUS_AIVAL                             *
*Logical Database        : PNP                                         *
*&---------------------------------------------------------------------*
*& Change History                                                      *
*&---------------------------------------------------------------------*
*I Request    I   Date   I   Developer I    Description                *
*----------------------------------------------------------------------*
* SBEK9C1B2S  30.11.2026  ABDULSAMEE   Initial version (AIFC26-17)     *
* ---------------------------------------------------------------------*
REPORT zhr_bonus_ai_validate MESSAGE-ID zhr_bonus_ai.

TABLES pernr.
INFOTYPES: 0000, 0001, 0002, 0008, 0034, 0267, 2001, 2002.

DATA gv_entit TYPE zhr_s_bonus_info-entitlmnt.

SELECTION-SCREEN BEGIN OF BLOCK b01 WITH FRAME TITLE TEXT-b01.
  PARAMETERS p_gjahr TYPE gjahr.
  SELECT-OPTIONS s_entit FOR gv_entit.
  PARAMETERS p_ai AS CHECKBOX.
SELECTION-SCREEN END OF BLOCK b01.


CLASS lcl_report DEFINITION FINAL.
  PUBLIC SECTION.
    TYPES:
      BEGIN OF ty_alv.
        INCLUDE TYPE zhr_s_bonus_info.
    TYPES:
        push_status   TYPE icon_d,
        push_msg      TYPE bapi_msg,
        ai_exec_ts    TYPE string,
        ai_reco       TYPE string,
        ai_confidence TYPE string,
        ai_overall    TYPE string,
      END OF ty_alv,
      tt_alv TYPE STANDARD TABLE OF ty_alv WITH DEFAULT KEY.

    METHODS constructor.
    METHODS collect_person.
    METHODS run.

  PRIVATE SECTION.
    TYPES:
      BEGIN OF ty_emp_it,
        pernr     TYPE persno,
        infotypes TYPE zcl_hr_bonus_ai_validate=>ty_infotypes,
      END OF ty_emp_it.

    DATA:
      mo_ai    TYPE REF TO zcl_hr_bonus_ai_validate,
      mt_pernr TYPE zcl_hr_bonus_ai_validate=>tt_pernr,
      mt_emp   TYPE HASHED TABLE OF ty_emp_it WITH UNIQUE KEY pernr,
      mt_alv   TYPE tt_alv.

    METHODS push_to_ai.
    METHODS display_alv.
    METHODS set_column
      IMPORTING
        io_columns TYPE REF TO cl_salv_columns_table
        iv_name    TYPE lvc_fname
        iv_text    TYPE csequence
      RAISING
        cx_salv_not_found.
ENDCLASS.


CLASS lcl_report IMPLEMENTATION.

  METHOD constructor.
    mo_ai = NEW #( iv_gjahr = p_gjahr ).
  ENDMETHOD.


  METHOD collect_person.
    APPEND pernr-pernr TO mt_pernr.
    IF p_ai = abap_true.
      INSERT VALUE #( pernr     = pernr-pernr
                      infotypes = VALUE #( p0000 = p0000[]
                                           p0001 = p0001[]
                                           p0002 = p0002[]
                                           p0008 = p0008[]
                                           p0034 = p0034[]
                                           p0267 = p0267[]
                                           p2001 = p2001[]
                                           p2002 = p2002[] ) ) INTO TABLE mt_emp.
    ENDIF.
  ENDMETHOD.


  METHOD run.
    DATA(lt_data) = mo_ai->read_bonus_data(
                      it_pernr       = mt_pernr
                      it_entitlement = VALUE #( FOR ls_ent IN s_entit
                                                ( sign = ls_ent-sign option = ls_ent-option
                                                  low  = ls_ent-low  high   = ls_ent-high ) ) ).
    IF lt_data IS INITIAL.
      MESSAGE s002 DISPLAY LIKE 'E'.
      RETURN.
    ENDIF.

    mt_alv = CORRESPONDING #( lt_data ).

    IF p_ai = abap_true.
      push_to_ai( ).
    ENDIF.

    display_alv( ).
  ENDMETHOD.


  METHOD push_to_ai.
    DATA:
      lv_ok   TYPE i,
      lv_fail TYPE i.

    mo_ai->read_rule_tables( VALUE #( FOR ls_row IN mt_alv ( ls_row-pernr ) ) ).

    LOOP AT mt_alv ASSIGNING FIELD-SYMBOL(<ls_alv>).
      DATA(ls_request) = mo_ai->build_payload(
                           iv_pernr     = <ls_alv>-pernr
                           is_bonus     = CORRESPONDING #( <ls_alv> )
                           is_infotypes = VALUE #( mt_emp[ pernr = <ls_alv>-pernr ]-infotypes OPTIONAL )
                           is_rules     = mo_ai->get_employee_rules( <ls_alv>-pernr ) ).

      DATA(ls_result) = mo_ai->push( ls_request ).

      IF ls_result-ok = abap_true.
        lv_ok = lv_ok + 1.
        <ls_alv>-push_status   = icon_green_light.
        <ls_alv>-ai_exec_ts    = ls_result-response-executed_time_stamp.
        <ls_alv>-ai_reco       = ls_result-response-ai_recomendations.
        <ls_alv>-ai_confidence = ls_result-response-ai_confidence_score.
        <ls_alv>-ai_overall    = ls_result-response-ai_overal_recomendations.
      ELSE.
        lv_fail = lv_fail + 1.
        <ls_alv>-push_status = icon_red_light.
        MESSAGE e003 WITH <ls_alv>-pernr ls_result-message INTO <ls_alv>-push_msg.
      ENDIF.
    ENDLOOP.

    MESSAGE s004 WITH lv_ok lv_fail.
  ENDMETHOD.


  METHOD display_alv.
    DATA lo_alv TYPE REF TO cl_salv_table.

    TRY.
        cl_salv_table=>factory( IMPORTING r_salv_table = lo_alv
                                CHANGING  t_table      = mt_alv ).

        lo_alv->get_functions( )->set_all( abap_true ).
        lo_alv->get_display_settings( )->set_striped_pattern( abap_true ).

        DATA(lo_columns) = lo_alv->get_columns( ).
        lo_columns->set_optimize( abap_true ).

        set_column( io_columns = lo_columns iv_name = 'PUSH_STATUS'   iv_text = 'AI Push Status'(c01) ).
        set_column( io_columns = lo_columns iv_name = 'PUSH_MSG'      iv_text = 'AI Push Message'(c02) ).
        set_column( io_columns = lo_columns iv_name = 'AI_EXEC_TS'    iv_text = 'AI Executed On'(c03) ).
        set_column( io_columns = lo_columns iv_name = 'AI_RECO'       iv_text = 'AI Recommendations'(c04) ).
        set_column( io_columns = lo_columns iv_name = 'AI_CONFIDENCE' iv_text = 'AI Confidence Score'(c05) ).
        set_column( io_columns = lo_columns iv_name = 'AI_OVERALL'    iv_text = 'AI Overall Recommendation'(c06) ).

        IF p_ai = abap_false.
          LOOP AT VALUE string_table( ( `PUSH_STATUS` ) ( `PUSH_MSG` ) ( `AI_EXEC_TS` )
                                      ( `AI_RECO` ) ( `AI_CONFIDENCE` ) ( `AI_OVERALL` ) )
               INTO DATA(lv_col).
            lo_columns->get_column( CONV #( lv_col ) )->set_visible( abap_false ).
          ENDLOOP.
        ENDIF.

        DATA(lo_aggr) = lo_alv->get_aggregations( ).
        LOOP AT VALUE string_table( ( `FULL_AMT` ) ( `AMT1` ) ( `ABS_DED` ) ( `FINAL_AMT` ) )
             INTO DATA(lv_amount).
          lo_aggr->add_aggregation( columnname  = CONV #( lv_amount )
                                    aggregation = if_salv_c_aggregation=>total ).
        ENDLOOP.

        lo_alv->display( ).

      CATCH cx_salv_msg cx_salv_not_found cx_salv_data_error cx_salv_existing INTO DATA(lx_salv).
        MESSAGE lx_salv TYPE 'S' DISPLAY LIKE 'E'.
    ENDTRY.
  ENDMETHOD.


  METHOD set_column.
    DATA(lo_column) = io_columns->get_column( iv_name ).
    lo_column->set_long_text( CONV #( iv_text ) ).
    lo_column->set_medium_text( CONV #( iv_text ) ).
    lo_column->set_short_text( CONV #( iv_text ) ).
  ENDMETHOD.

ENDCLASS.


DATA go_report TYPE REF TO lcl_report.


AT SELECTION-SCREEN.
  IF p_gjahr IS INITIAL.
    MESSAGE e001.
  ENDIF.


START-OF-SELECTION.
  " PNP data and person selection period = bonus year
  pn-begda = |{ p_gjahr }0101|.
  pn-endda = |{ p_gjahr }1231|.
  pn-begps = pn-begda.
  pn-endps = pn-endda.
  go_report = NEW #( ).


GET pernr.
  go_report->collect_person( ).


END-OF-SELECTION.
  go_report->run( ).
```

---
_End of document – TS-HR-AIFC26-17 v1.0 (As-Built)_

