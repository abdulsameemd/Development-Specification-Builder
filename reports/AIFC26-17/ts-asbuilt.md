# SAP Development Specification (As-Built)

Project: TS-HR-AIFC26-17 · Bonus Automation – AI Data Push ALV Report

This is the **post-development** version of the technical specification. It describes what is implemented and active in SAP **SBE** (first build 30-Nov-2026, last change 08-Dec-2026 after the change requests CR-1 to CR-13 and the code review), with facts read from the system instead of the design assumptions in TS v0.2. Open items are marked **[OPEN]** (Section 11).

Source: FS-HR-AIFC26-17 v0.1, TS-HR-AIFC26-17 v0.2 (design), RICEFW items R-01 (report) and I-01 (interface). Built with the DEWA ABAP agent rules (`dewa-abap.agent.md`), reviewed with `dewa-codereview.agent.md`.

| Document ID | Version | Status | Module | Author | Date |
|---|---|---|---|---|---|
| TS-HR-AIFC26-17 | 1.7 (As-Built) | Developed, code review approved (CONFIRM REVIEW 08-Dec-2026) – pending functional test & approval | HCM | Abdulsamee Mohammed (SAP Technical Services) | 2026-12-08 |

| System | Package | Transport request | Transport status |
|---|---|---|---|
| SBE (development) | ZHCM – HCM Developments | SBEK9C1B2S – "HR: AIFC26-17 Bonus AI validation report + proxy payload" | Modifiable (not released) |

## 1. Requirement

Executable ALV report **ZHR_BONUS_AI_VALIDATE** on logical database **PNP**. It calls the existing function module **ZHR_BONUS_DATA** for the bonus year and the selected employees and shows the output as an ALV list with multi-row selection. With **"Push data to AI through proxy"** (`P_AI`) it builds one payload per employee, sends it through the existing proxy **ZCO_SI_O_N8N_AI_AGENT_OB → BONUS_AUTOMATION** and shows the push status and the AI response per row.

**Change requests (08-Dec-2026):**
- **CR-1:** only IT0267 subtype 4029 goes into the payload.
- **CR-2:** new authorization object `ZHR_BONAI`.
- **CR-3 / CR-4:** multi-row selection and **Post Bonus**, which posts FINAL_AMT to IT0267 or IT0015.
- **CR-5 / CR-9 / CR-12:** a foreground / background run mode; the background job never posts and creates no spool.
- **CR-6 / CR-7:** the job stores the result in ZHR_BONUS_DATA with a change log and writes ZHR_BONUS_LOG (AI_S / AI_E).
- **CR-8:** error records are e-mailed to the verifier.
- **CR-10:** posting only when the AI recommendation is APPROVED.
- **CR-11:** status update in ZHR_BONUS_DATA after posting.
- **CR-13:** code review and fixes.

**Agreed scope rule (requester, 30-Nov-2026):** the report does **not** calculate bonus and does **not** compare or classify the SAP result against the AI result. Bonus rules BR-01 to BR-13 are evaluated only by the AI agent. Posting (CR-4) writes only the FINAL_AMT that ZHR_BONUS_DATA already calculated, and only for rows the AI approved.

## 2. Business Objective

- One report for HR that shows the bonus program output and, on request, sends each employee's full bonus data set to the AI agent (n8n) for an independent check **before** the six-level HR/FI approval.
- The AI advises. The bonus calculation and the approval workflow ZHR_BONUS_APPL are unchanged. IT0015 / IT0267 and ZHR_BONUS_DATA are written only by **Post Bonus** (APPROVED rows) and by the background job (result store).
- **Users:**
  - HR Executive: runs, pushes to AI and posts (ZHR_BONAI 03 / 16 / 10);
  - HR Manager, HR Senior Manager and FI roles: display (03).
- **Output:**
  - ALV with Excel export, the AI status / recommendation / confidence / overall recommendation, and the post status;
  - in background: table updates, job log and the error e-mail.

```text
As-Is :  ZHR_BONUS ─► manual check ─► 6-level approval ─► IT0267 (ZHR_BONUS_UPDATE)
To-Be :  ZHR_BONUS_AI_VALIDATE ─► [ALV] ─(Push to AI)─► n8n AI agent ─► AI result in ALV ─(APPROVED, Post Bonus)─► IT0267 / IT0015
         background job ─► push all ─► ZHR_BONUS_DATA (+ change documents), ZHR_BONUS_LOG, error e-mail to the verifier
```

## 3. Scope Delivered and Deviations from TS v0.2

| TS v0.2 item | As-built | Reason |
|---|---|---|
| Radio buttons R_ALL / R_CONF / R_EXCP, error 006 | **Not built** (message 006 is now the ZHR_BONAI check) | Depend on classification, which is out of scope (requester) |
| COMPARE_CLASSIFY, WRITE_LOG, table ZHR_BONUS_AI_LOG, domain ZHR_BONUS_AI_RESULT | **Not built**; the AI result is logged in the existing ZHR_BONUS_LOG (AI_S / AI_E) | No validation logic in SAP; existing log table reused (CR-7) |
| BUILD_PAYLOAD returns a JSON string; /UI2/CL_JSON | Returns the **typed proxy structure**; no JSON | The proxy takes a typed structure (read in SAP) |
| CALL_AI | Method **PUSH** | Same purpose |
| ALV validation columns (result, AI amount, difference, rule IDs) | **AI response fields** as returned, plus post status / message | The response has no recalculated amounts; requester chose to show it as returned |
| ZHR_BONUS_DATA "one PERNR per call" (open question 1) | PERNR **range**, packages of 1,000 | FM signature read in SAP |
| CX_AI_APPLICATION_FAULT | Not caught | Only CX_AI_SYSTEM_FAULT is declared on BONUS_AUTOMATION |
| FR-08 / AC-7 "no database update" | Replaced for posting only: Post Bonus writes IT0015 / IT0267 and ZHR_BONUS_DATA (D-13) | CR-4, CR-11 |
| Transaction ZHR_BONUS_AIVAL, authorization object ZHR_BONAI | **[OPEN]** | ADT cannot create transactions (SE93) or authorization objects (SU21) |

## 4. Objects

**Existing – reused, not changed**

| Type | Name | Used for |
|---|---|---|
| Function module | ZHR_BONUS_DATA (FG ZHR_BONUS) | Bonus output: `IV_BONUSYR`, `IT_PERNR` (SEL_PERNR range), `IT_ENTITLEMENT` → `ET_DATA` (ZHR_S_BONUS_INFO) |
| Structures | ZHR_S_BONUS_INFO, ZHR_S_BENTLMNT | ALV row; entitlement range |
| Tables | ZHR_BONUS_CRVAL, ZHR_BONUS_EXP (read); ZHR_BONUS_LOG (read, AI entries written); ZHR_BONUS_DATA (UPLD read; result and post status written) | Payload rules, AI log, result store |
| Logical database | PNP | Person selection, P_ORGIN check, infotypes 0000, 0001, 0002, 0008, 0034, 0267, 2001, 2002 |
| Proxy | ZCO_SI_O_N8N_AI_AGENT_OB | `BONUS_AUTOMATION( output ZMTO_BONUS_AUTOMATION_REQ → input ZMTO_BONUS_AUTOMATION_RESP ) RAISING CX_AI_SYSTEM_FAULT` |
| Standard | CL_SALV_TABLE, CL_GUI_CONTAINER, HR_INFOTYPE_OPERATION, BAPI_EMPLOYEE_ENQUEUE / DEQUEUE, JOB_OPEN / JOB_CLOSE, CL_BCS | ALV, posting, background job, e-mail |

**New / changed – package ZHCM, transport SBEK9C1B2S**

| # | Type | Name | Status in SBE |
|---|---|---|---|
| 1 | Message class | ZHR_BONUS_AI (001–019) | Saved (EN) |
| 2 | Class + ABAP Unit test include | ZCL_HR_BONUS_AI_VALIDATE (`LTC_BUILD_PAYLOAD` 17 tests, `LTC_DB` 2 tests with SQL test double) | **Active**; ABAP Unit 19/19 passed |
| 3 | Executable program + text pool | ZHR_BONUS_AI_VALIDATE | **Active** |
| 4 | Data elements | ZHR_BONUS_AI_STAT, _TS, _RECO, _OVRL, _CONF, _MSG (change-document flag) | **Active** |
| 5 | Append structure | ZAHR_BONUS_DATA_AI on ZHR_BONUS_DATA (ZZAI_STATUS, ZZAI_EXEC_TS, ZZAI_RECO, ZZAI_OVERALL, ZZAI_CONF, ZZAI_MSG) | **Active** |
| 6 | Change document object | ZHR_BONUS_DATA → ZCL_ZHR_BONUS_DATA_CHDO (object ID GJAHR + PERNR) | **Active** |
| 7 | Table | ZHR_BONUS_AGENT (UNAME, VERIFIER_EMAIL, VERIFIER_NAME, ACTIVE) | **Active**; SM30 view **[OPEN]** |
| 8 | Domain change | ZHR_BSTAT: new values AI_S "AI validation OK", AI_E "AI validation error" | **Active** |
| 9 | Data element change | ZHR_BSTAT, ZHR_BENTLMNT, ZHR_BONUS_ELIG, ZHR_PROB_STAT, ZHR_BAPRLVL: change-document flag (custom only; SAP-standard not changed) | **Active** |
| 10 | Authorization object | ZHR_BONAI (ACTVT 03 / 10 / 16, PERSA) | **[OPEN]** – SU21; checks already in the code |
| 11 | Transaction | ZHR_BONUS_AIVAL | **[OPEN]** – SE93 |

```text
[Transaction ZHR_BONUS_AIVAL] [OPEN]
└── Report ZHR_BONUS_AI_VALIDATE [new] ── auth ZHR_BONAI [OPEN in SU21]
    ├── LDB PNP · message class ZHR_BONUS_AI · CL_SALV_TABLE
    └── Class ZCL_HR_BONUS_AI_VALIDATE [new]
        ├── FM ZHR_BONUS_DATA [existing – no change] · tables ZHR_BONUS_CRVAL / _EXP / _LOG
        ├── Proxy ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION ─► default logical port ─► n8n AI agent
        ├── Posting: HR_INFOTYPE_OPERATION (IT0267 / IT0015) · ZHR_BONUS_DATA + change documents
        └── Background: ZHR_BONUS_DATA (append ZAHR_BONUS_DATA_AI) · ZHR_BONUS_LOG · ZHR_BONUS_AGENT ─► CL_BCS e-mail
```

## 5. Technical Design (as built)

### 5.1 Report ZHR_BONUS_AI_VALIDATE

Executable program, LDB **PNP**, application P, message class ZHR_BONUS_AI. A thin report: the event blocks call a local class `LCL_REPORT`, and all data logic is in ZCL_HR_BONUS_AI_VALIDATE. No FORM routines. It has the DEWA program header with change history.

| Block | Selection field | Type | Note |
|---|---|---|---|
| B00 Run Mode | R_FORE / R_BACK | Radio (USER-COMMAND RMOD) | Foreground (default) / Background: P_AI forced to X and read-only |
| B01 Bonus Selection | P_GJAHR | Parameter (GJAHR) | Mandatory – error 001 |
| | S_ENTIT | Select-option | Entitlement |
| | P_AI | Checkbox | Push data to AI through proxy |
| B02 Posting | R_P0267 (default) / R_P0015 | Radio | Target infotype; the block is enabled in both modes and used only by foreground Post Bonus (D-14) |
| | P_PAYDT | Parameter (BEGDA) | Payment date, required when posting (008) |
| PNP | PERNR, STAT2, PERSG, PERSK, … | Select-options | Person selection |

**Processing**

1. **AT SELECTION-SCREEN:** ZHR_BONAI ACTVT 03 (E006); P_GJAHR required (E001).
2. **START-OF-SELECTION:** the PNP periods are set to the bonus year. **R_BACK in dialog** → `SCHEDULE_JOB`:
   - `RS_REFRESH_FROM_SELECTOPTIONS` → `JOB_OPEN ZHR_BONUS_AI_<year>` → `SUBMIT … USER sy-uname VIA JOB` → `JOB_CLOSE` (immediate);
   - messages 011 / 012;
   - then stop.
3. **GET PERNR:** collect the PERNR and the personnel area (IT0001-WERKS); with P_AI also buffer the 8 infotypes.
4. **END-OF-SELECTION:** `READ_BONUS_DATA`. No rows → message 002, stop.
5. **With P_AI** (`PUSH_TO_AI`):
   - `READ_RULE_TABLES` once;
   - per row: ZHR_BONAI ACTVT 16 for the area (007, red, not sent) → `BUILD_PAYLOAD` + `PUSH`;
   - green with the AI fields, or red with 003;
   - message 004 at the end;
   - in background, `FLUSH_PACKAGE` every 100 employees.
6. **Foreground:**
   - ALV in `CL_GUI_CONTAINER=>DEFAULT_SCREEN`, multi-row selection, totals on FULL_AMT, AMT1, ABS_DED, FINAL_AMT;
   - the AI columns only with P_AI;
   - toolbar **Post Bonus** (ZPOST) only with P_AI → `POST_SELECTED`.
7. **POST_SELECTED:**
   1. Selection and P_PAYDT are required (008).
   2. `POPUP_TO_CONFIRM` (count, total FINAL_AMT).
   3. `READ_UPLOAD_FLAGS` once.
   4. Per row, in this order:
      - ACTVT 10 (007);
      - `IS_AI_APPROVED` (017);
      - `CHECK_POSTABLE` (009);
      - `POST_BONUS`.
   5. Soft refresh of the ALV; message 010.
8. **Background** (`PROCESS_BACKGROUND`):
   - store the last package (013; 019 if change documents failed);
   - error rows → `GET_VERIFIER` → no verifier: 014; otherwise `SEND_ERROR_MAIL` (015 / 016);
   - **no ALV, no spool, never posts.**

### 5.2 Class ZCL_HR_BONUS_AI_VALIDATE

PUBLIC, FINAL, CREATE PUBLIC.

| Area | Methods | Purpose |
|---|---|---|
| Payload and push | `CONSTRUCTOR( iv_gjahr, iv_logical_port?, io_proxy? )`, `READ_BONUS_DATA`, `READ_RULE_TABLES`, `GET_EMPLOYEE_RULES`, `BUILD_PAYLOAD → ZMTO_BONUS_AUTOMATION_REQ`, `PUSH → ok / message / response` | FM in packages of 1,000; rule tables once per run; header + 12 tables (Section 6, Appendix A); CX_AI_SYSTEM_FAULT caught, the run never stops |
| Authorization and posting | `CHECK_AUTHORITY( actvt, persa )`, `READ_UPLOAD_FLAGS`, `GET_UPLOAD_FLAG`, `IS_AI_APPROVED`, `CHECK_POSTABLE`, `POST_BONUS`, `APPLY_POST_STATUS`, `UPDATE_POST_STATUS` | ZHR_BONAI per personnel area (16 / 10 refused without area); posting with employee lock, re-check of UPLD under the lock, `HR_INFOTYPE_OPERATION INS`, status + change document, one commit per employee |
| Background store, log, mail | `MERGE_BONUS_ROW`, `SAVE_BONUS_DATA`, `IS_ROW_CHANGED`, `WRITE_CHANGE_DOC`, `GET_CD_ERROR_COUNT`, `BUILD_LOG_ENTRY`, `WRITE_AI_LOG`, `GET_VERIFIER`, `GET_ERROR_ROWS`, `SEND_ERROR_MAIL` | Result store that never touches STATUS / LVL / UPLD / UPLD_ERR; only changed rows; change-document errors counted; AI_S / AI_E log; XLSX + HTML e-mail via CL_BCS with PERNR and error text only |

**Constants:**
- payload header `Bonus` / `SAP_HR` / `YYYYMMDD` / `HHMMSS`;
- CRVAL active `X`; hiring = first STAT2 `3`;
- IT0267 subtype `4029`; FM package 1,000; DB package 100;
- authorization object ZHR_BONAI, ACTVT 03 / 16 / 10;
- infotypes 0015 / 0267, PAYTY `A`;
- status HR_A / E / FDV_A; AI log AI_S / AI_E; AI approval value `APPROVED`.

Values are sent as strings: dates YYYYMMDD, NUMC with leading zeros, amounts with a decimal point.

### 5.3 Messages and texts

| No. | Text (EN, short) | No. | Text (EN, short) |
|---|---|---|---|
| 001 | Enter the bonus year | 011 | Background job &1 (&2) scheduled |
| 002 | No bonus data found for the selection | 012 | Background job could not be scheduled: &1 (return code &2) |
| 003 | AI push failed for &1: &2 | 013 | &1 bonus record(s) saved, &2 AI log entries written |
| 004 | &1 employee(s) sent to AI, &2 failed | 014 | No active verifier e-mail in ZHR_BONUS_AGENT for user &1 |
| 005 | Proxy could not be created: &1 (reserved) | 015 | Error e-mail sent to &1 (&2 error records) |
| 006 | No authorization for bonus AI report (ZHR_BONAI) | 016 | Error e-mail could not be sent: &1 |
| 007 | No authorization for &1 in personnel area &2 | 017 | Not posted: AI recommendation is "&1", APPROVED required |
| 008 | Select at least one row and enter the payment date | 018 | Not posted: bonus of &1 was already uploaded by another run |
| 009 | Not posted: status &1, already uploaded &2, amount &3 | 019 | &1 change document(s) for ZHR_BONUS_DATA could not be written |
| 010 | &1 record(s) posted to infotype &2, &3 failed or skipped | | |

**Text symbols:**
- report: B00 / B01 / B02 block titles; C01–C08 AI and post columns; A01 / A02, F01 / F02, Q01, P01;
- class: M01–M06 (e-mail texts, BCS rejection).

Selection texts and Arabic translations are **[OPEN]**.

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
| BR-P02 / P02a | PA0001, PA0002, PA0034, PA2001, PA2002: records overlapping the bonus year; PA0267 only **subtype 4029** |
| BR-P03 | PA0008: the record valid on 31 Dec |
| BR-P04 – P06 | ZHR_BONUS_CRVAL (active, group, grade band, valid on 31 Dec); ZHR_BONUS_EXP / ZHR_BONUS_LOG for employee and year |
| BR-P07 / P08 | One ZHR_BONUS_DATA row; always 12 tables, empty ones sent empty |
| BR-P09 / P10 | No FM output → 002, nothing sent; one proxy failure does not stop the run |
| BR-15 / P11 – P13 | P_ORGIN through PNP; ZHR_BONAI 03 to start, 16 per area to push, 10 per area to post |
| BR-P24 | Without a known personnel area, push and post are refused |
| BR-P14 | Postable only if the AI overall recommendation is **APPROVED** (case and blanks ignored), STATUS HR_A or E, UPLD blank, FINAL_AMT ≠ 0 |
| BR-P15 / P22 | Posting to IT0267 (PAYTY A) or IT0015, subtype 4029, BEGDA = ENDDA = payment date, BETRG = FINAL_AMT, ZUORD = bonus year, under the employee lock; UPLD re-checked under the lock (018) |
| BR-P16 | After posting: success → UPLD = X, STATUS = HR_A, UPLD_ERR cleared; error → STATUS = FDV_A, UPLD_ERR = message; AEDAT / AENAM and a change document; one commit per employee |
| BR-P17 / P21 | Background always pushes and never posts; foreground Post Bonus only with P_AI |
| BR-P18 / P23 | Job stores FM output + AI result in ZHR_BONUS_DATA, never changing STATUS, LVL, UPLD, UPLD_ERR; change document per insert / update; commit per 100 employees |
| BR-P19 / P20 | One ZHR_BONUS_LOG entry per pushed employee (AI_S / AI_E); only failed pushes are e-mailed, with PERNR and error text only |

BR-01 to BR-13 (eligibility, service, absence, rating, probation, exception factor, …) are evaluated by the AI agent only; BR-14 (classification) is out of scope.

## 7. Output

**Foreground:**
- the ALV shows all ZHR_S_BONUS_INFO fields: bonus year, personnel number, case status, name, position, org unit, employee group and grade, date of joining, basic salary, entitlement, EOS action and date, service period, absence days and deduction, final amount, rating, probation, eligibility, approval level and status;
- with P_AI it adds **AI Push Status**, **AI Push Message**, **AI Executed On**, **AI Recommendations**, **AI Confidence Score**, **AI Overall Recommendation**, plus **Post Status** and **Post Message**;
- totals on FULL_AMT, AMT1, ABS_DED, FINAL_AMT, with sort, filter, layout and Excel export.

**Background:**
- no ALV and no spool;
- the job log (004, 013, 014 / 015 / 016, 019);
- ZHR_BONUS_DATA (FM fields + ZZAI_*, with change documents in RSSCD100) and ZHR_BONUS_LOG;
- the error e-mail (HTML + XLSX) to the verifier.

**Database writes** happen only through Post Bonus (IT0015 / IT0267 + ZHR_BONUS_DATA status) and the background job (result store and log).

## 8. Authorization and Data Protection

| Object | Where | Status |
|---|---|---|
| S_TCODE = ZHR_BONUS_AIVAL | Transaction start | **[OPEN]** once the transaction exists |
| P_ORGIN (P_PERNR if active), infotypes as in Section 4, read; 0015 / 0267 write inside HR_INFOTYPE_OPERATION | LDB PNP / standard | Implemented |
| ZHR_BONAI ACTVT 03 (PERSA DUMMY) | Report start | Implemented; object to be created in SU21 |
| ZHR_BONAI ACTVT 16 / 10, PERSA = employee's personnel area | Push to AI / Post Bonus | Implemented |
| S_BTCH_JOB for the job user (job runs under the dialog user) | Background | **[OPEN]** |

SU21 definition (to be created): object class HR, fields ACTVT (03 Display, 10 Post, 16 Execute) and PERSA. Suggested roles: HR Executive 03 / 16 / 10 for its own areas; HR Manager and FI 03.

**Personal data:**
- Name, date of birth, gender, marital status, nationality and salary go only to the approved AI agent through the configured logical port.
- They are not written to logs, messages or dumps.
- The error e-mail carries only the PERNR and the error text (code review SEC-01).

## 9. Performance and Clean Core

- **Reads:**
  - ZHR_BONUS_DATA in packages of 1,000 PERNRs;
  - rule tables and UPLD flags read once (FOR ALL ENTRIES after the empty check);
  - no SELECT in the employee loop;
  - hashed / sorted lookup tables.
- **Proxy:** one synchronous call per employee. Runtime ≈ employees × AI response time, so run the full population in background; set the timeout in SOAMANAGER.
- **Background writes:**
  - only changed rows are written;
  - change documents per row;
  - array INSERT into ZHR_BONUS_LOG;
  - commit per 100 employees, with the infotype buffer freed per employee.
- **Posting:** one HR_INFOTYPE_OPERATION and one ZHR_BONUS_DATA update per employee, committed together.
- **Clean Core:**
  - on-premise classic report (DEWA rule §1.12);
  - Tier 3 parts with a reason: LDB PNP, the custom FM, SALV, HR_INFOTYPE_OPERATION / employee enqueue (as ZHR_BONUS_UPDATE), CL_BCS (the successor needs a configured sender address on-premise), job FMs;
  - no modification of SAP standard (change-document flags only on custom data elements);
  - modern ABAP; no hard-coded endpoints or credentials.

## 10. Testing

**ABAP Unit: 19 / 19 passed**
- `LTC_BUILD_PAYLOAD`: 17 tests;
- `LTC_DB`: 2 tests, using the SQL test double.

| ID | Test | Proves |
|---|---|---|
| U-01 – U-06 | Header / empty tables, year overlap, IT0008 on 31.12., IT0000 from hiring, criteria by grade band, log for the year | Payload rules BR-P01 – P08 |
| U-07 | IT0267_BONUS_SUBTYPE | Only subtype 4029 sent (BR-P02a) |
| U-08 / U-09 / U-14 | POSTABLE_APPROVED, NOT_POSTABLE, POST_NEEDS_AI_APPROVAL | Posting gate BR-P14 |
| U-10 / U-11 / U-16 | MERGE_KEEPS_WORKFLOW, MERGE_NEW_ROW, ROW_CHANGE_IGNORES_ADMIN | Result store BR-P18 |
| U-12 / U-13 | LOG_ENTRY_OK_AND_ERROR, ERROR_ROWS_ONLY | AI log and e-mail rows BR-P19 / P20 |
| U-15 | POST_STATUS_ON_DB_ROW | Status after posting BR-P16 |
| U-17 | AUTH_WITHOUT_PERSA | Push / post refused without area BR-P24 |
| U-18 / U-19 | LTC_DB → VERIFIER_ACTIVE_ONLY, UPLOAD_FLAGS | Verifier lookup, UPLD flags (SQL test double) |

**Static checks:**
- syntax check and activation OK;
- ATC 08-Dec (v1.7): 0 errors, 0 priority 1, **39 × priority 2**:
  - 37 are "internal API";
  - 2 are "ZHR_BONAI not in TOBJ", and these clear once SU21 is done;
- exemptions requested: 9 × FPOS (30-Nov) and 35 × OTHR (08-Dec), approver E0099009076 – Narayan Das; approval pending.

**Code review** (dewa-codereview, 08-Dec):
- 11 findings (1 High, 5 Medium, 5 Low);
- 9 fixed: ROB-01 – ROB-04, PERF-01, SEC-01, SEC-02, STY-01, plus TEST-01 partly (U-16 – U-19); CLEAN-01 = exemptions;
- STY-02 (interface / injection) deferred;
- review gate **CONFIRM REVIEW** given.

**Functional and integration test – [OPEN]**

| ID | Scenario | Expected | Acceptance |
|---|---|---|---|
| T-01 – T-04 | Bonus year only; year blank; no data; entitlement filter | ALV without AI columns; 001; 002; matching rows | AC-1 – AC-3 |
| T-05 / T-06 | P_AI sample employee; port missing / AI down | 12 tables per Appendix A, green; all red with 003, run completes | AC-4, AC-5 |
| T-07 / T-08 | No P_ORGIN for an org unit; leaver during the year | Not shown or sent; included with the EOS record | BR-15 |
| T-09 / T-10 | Excel export; no Post Bonus | Equals the screen; no change to ZHR_BONUS_DATA, workflow, IT0015 / IT0267 | AC-6, AC-7 |
| T-11 | Background run, full population | Completes; no spool; tables and job log filled | AC-10 |
| T-12 / T-13 / T-19 | Missing ZHR_BONAI 03 / 16 / 10 | E006; red 007 not sent; red 007 not posted | AC-8 |
| T-14 – T-18 | Post 2 rows to IT0267; IT0015; not postable; no selection / date; employee locked | Subtype 4029 created, UPLD = X, HR_A; 009; 008; red, FDV_A | AC-9 |
| T-20 – T-25 | R_BACK; job scheduled; job stores; AI log; e-mail with verifier; no verifier | P_AI read-only; 011 + SM37; ZZAI_* + RSSCD100; AI_S / AI_E; SOST e-mail 015; 014 | AC-10 |
| T-26 – T-28 | No P_AI; not APPROVED; APPROVED posted | No button; 017; UPLD = X, HR_A, change document | AC-11, AC-9 |
| Parallel posting | Two runs post the same employee | Second run: 018, nothing posted (ROB-01) | AC-9 |

## 11. Open Points

| # | Item | Owner |
|---|---|---|
| 1 | Create ZHR_BONAI in SU21 (class HR; ACTVT 03 / 10 / 16, PERSA) on SBEK9C1B2S; build roles; re-run ATC | Security / ABAP team |
| 2 | Transaction ZHR_BONUS_AIVAL (SE93) | ABAP team |
| 3 | SM30 maintenance view for ZHR_BONUS_AGENT (SE54); maintain verifier entries | ABAP team |
| 4 | Selection texts (B00 / B01 / B02 parameters) and Arabic translations (SE63) | ABAP team |
| 5 | SOAMANAGER default logical port, endpoint, timeout; SCOT SMTP node for the e-mail | Integration / Basis |
| 6 | Approve the ATC exemptions (9 FPOS + 35 OTHR); re-run ATC | Approver E0099009076 |
| 7 | Run T-01 – T-28 and the parallel posting test; record evidence | HR / ABAP / Integration |
| 8 | Security sign-off on the error e-mail content | Security |
| 9 | Batch authorization (S_BTCH_JOB, ZHR_BONAI 03 / 16) for the job user | Basis / Security |
| 10 | New ZHR_BONUS_DATA rows from the job (no row yet): confirm the approval app tolerates them, or restrict to existing rows | HR BPO |
| 11 | Whether ZHR_BONUS_UPDATE stays in use (both set UPLD, so a case is posted only once) | HR BPO |
| 12 | Restrict P_AI to HR Executive; Functional Analyst name in the program header | HR BPO / Security |
| 13 | Code review STY-02 (ZIF_ interface / constructor injection) – later release; TEST-01 rest covered by T-05, T-14 – T-18, T-24 | ABAP team |
| 14 | Future scope (classification, audit table, list choices, history) – separate change request | Requester |

## 12. Definition of Done

- [x] Class, report, text pool, DDIC, change document object and agent table activated; syntax clean
- [x] ABAP Unit 19 / 19 (including SQL test double)
- [x] Code review (dewa-codereview) – 9 of 11 fixed, STY-02 deferred; CONFIRM REVIEW given
- [ ] ATC clean – 39 priority-2 findings with exemptions requested, awaiting approval (2 clear after SU21)
- [ ] Authorization object ZHR_BONAI and transaction created (SU21 / SE93)
- [x] Messages and error handling (ZHR_BONUS_AI 001–019)
- [ ] Acceptance criteria passed (functional test pending)
- [x] Package ZHCM, transport SBEK9C1B2S; this document updated
- [ ] Transport released (developer step, after test sign-off)

## 13. Approval & Decisions

| Role | Name | Date | Decision |
|---|---|---|---|
| Developer | Abdulsamee Mohammed | 2026-11-30 / 2026-12-08 | Developed; code review fixes applied |
| Code review (dewa-codereview agent) | Requester: Abdulsamee Mohammed | 2026-12-08 | Approved – CONFIRM REVIEW (AIFC26-17_Code_Review_Report_PostFix.pdf) |
| Technical lead | [ ] | [ ] | Pending |
| Functional / HR BPO | [ ] | [ ] | Pending |

**Decisions confirmed by the requester:**
- **30-Nov:**
  - ALV only on ZHR_BONUS_DATA, payload and push only with P_AI, no bonus logic in SAP (D-1);
  - proceed although TS v0.2 was not approved (D-2);
  - LDB PNP (D-3);
  - show the AI response as returned (D-4);
  - TS object names, package ZHCM (D-5);
  - default logical port (D-6);
  - transport SBEK9C1B2S (D-7).
- **08-Dec:**
  - IT0267 subtype 4029 only (D-8);
  - ZHR_BONAI with ACTVT 03 / 16 / 10 + PERSA (D-9);
  - multi-select and Post Bonus to IT0015 / IT0267 (D-10);
  - posting as in ZHR_BONUS_UPDATE, skip amount 0, confirmation popup (D-11);
  - P_AI kept (D-12);
  - posting replaces FR-08 / AC-7 for that step (D-13);
  - posting block in both run modes (D-14);
  - background job with forced push and no posting (D-15);
  - error = push failed, e-mail to the verifier in ZHR_BONUS_AGENT (D-16);
  - result store with change documents (D-17);
  - AI_S / AI_E in ZHR_BSTAT (D-18);
  - change-document flag on custom data elements only (D-19);
  - post only APPROVED (D-20);
  - status rule as ZHR_BONUS_UPDATE plus AEDAT / AENAM and a change document (D-21);
  - no ALV / spool in the job (D-22);
  - code review findings accepted, STY-02 deferred (D-23);
  - CONFIRM REVIEW (D-24).

**Versions:** 0.1 (26-Nov) first draft from the FS · 0.2 (27-Nov) open questions answered · 1.0 (30-Nov) as-built: ALV + payload + push · 1.1 (08-Dec) IT0267 subtype 4029 · 1.2 (08-Dec) ZHR_BONAI, multi-select, Post Bonus · 1.3 (08-Dec) run mode, background job, result store, AI log, verifier e-mail · 1.4 (08-Dec) post only APPROVED · 1.5 (08-Dec) post status with change document · 1.6 (08-Dec) activated in SBE, no spool · **1.7 (08-Dec) code review fixes, ABAP Unit 19/19, 35 ATC exemptions requested, CONFIRM REVIEW**

**Source code:** the active version in SBE (transport SBEK9C1B2S), with the DEWA program header and change history: class 977 lines, test include 369 lines, report 614 lines. It is not copied into this document.

## Appendix A – Interface field mapping (I-01)

All target fields are strings. Header fields:
- EMPLOYEE_ID = PERNR (8 digits);
- PAYLOAD_TYPE `Bonus`;
- SOURCE_SYSTEM `SAP_HR`;
- DATE_FORMAT `YYYYMMDD`;
- TIME_FORMAT `HHMMSS`;
- ATTACHMENTS empty.

| Request table | Source | Rule | Fields |
|---|---|---|---|
| CODE_0000 | P0000 | BR-P01 | PERNR, MASSN, MASSG, BEGDA, ENDDA, STAT2 |
| CODE_0001 | P0001 | BR-P02 | PERNR, BEGDA, ENDDA, ENAME, PERSG, ORGEH, PLANS |
| CODE_0002 | P0002 | BR-P02 | PERNR, BEGDA, ENDDA, VORNA, NACHN, GBDAT, GESCH, FAMST, NATIO |
| CODE_0008 | P0008 | BR-P03 | PERNR, BEGDA, ENDDA, TRFAR, TRFGB, TRFGR, LGART01/BETRG01 ← LGA01/BET01, LGART02/BETRG02 ← LGA02/BET02, ANZ01, ANZ02 |
| CODE_0034 | P0034 | BR-P02 | PERNR, BEGDA, ENDDA, DAT34, FUNKT |
| CODE_0267 | P0267 | BR-P02a (SUBTY = 4029) | PERNR, BEGDA, ENDDA, SUBTY, BETRG, WAERS |
| CODE_2001 / CODE_2002 | P2001 / P2002 | BR-P02 | PERNR, AWART, SUBTY, BEGDA, ENDDA, KALTG |
| CODE_CRITERIA | ZHR_BONUS_CRVAL | BR-P04 | PERSG, PERSK_L, PERSK_H, CRITERIA, VALUE, ELIGIBLE, ACTIVE, BEGDA, ENDDA |
| CODE_BONUS | ZHR_S_BONUS_INFO (FM row) | BR-P07 | PERNR, GJAHR, DOJ, BAS_AMT, ENTITLMNT, AMT1, ABS_DAYS, ABS_DED, ABSDAYS_AUTH, ABSDAYS_UNAUTH, EOS_MASSN, EOS_MASSG, EOS_DATE, FULL_AMT, FINAL_AMT, APR_RATING, PROB_STATUS, ELIGIBILITY, SERVICE_PERIOD, PERSG, PERSK, STATUS |
| CODE_EXCEPTION | ZHR_BONUS_EXP | BR-P05 | PERNR, BONUS_YEAR ← GJAHR, ENTITLEMENT_FACTOR ← ENTITLMNT |
| CODE_LOG | ZHR_BONUS_LOG | BR-P06 | GJAHR, PERNR, ERDAT, ERTIME, ERNAM, CHBY_PR, STATUS, COMMENTS |

**Response** `CODE_BONUS` (first row) → ALV: EXECUTED_TIME_STAMP → AI Executed On · AI_RECOMENDATIONS → AI Recommendations · AI_CONFIDENCE_SCORE → AI Confidence Score · AI_OVERAL_RECOMENDATIONS → AI Overall Recommendation (used by the APPROVED posting gate).
