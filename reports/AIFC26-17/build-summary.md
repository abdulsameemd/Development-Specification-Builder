# AIFC26-17 Bonus AI: build summary

| Item | Value |
|---|---|
| Dates | 30-Nov-2026 (first build) · 08-Dec-2026 (change requests, code review, fixes) |
| System | SBE |
| Package | ZHCM |
| Transport | **SBEK9C1B2S**: "HR: AIFC26-17 Bonus AI validation report + proxy payload" (not released) |
| Source spec | `TS_AIFC26-17_V0.2 (1).md` (TS-HR-AIFC26-17) → as-built `TS_AIFC26-17_V1.0_AsBuilt.md` **v1.7** |
| Build rules | `dewa-abap.agent.md` (DEWA ABAP agent), `dewa-codereview.agent.md` (code review) |
| Status | Active in SBE · ABAP Unit **19/19** · ATC 0 errors / 0 prio 1 · code review **approved (CONFIRM REVIEW)** · functional test pending |

## 1. Requirement (as given in chat)

> Generate the ALV report based only on the existing FM `ZHR_BONUS_DATA`, and build the payload required for the proxy. This logic runs only when "Push data to AI through proxy" is selected. Do not include the bonus logic meant for the AI. No bonus calculation.

### 1.1 Change requests (08-Dec-2026)

| # | Request (as given in chat) |
|---|---|
| CR-1 | Use subtype 4029 to read IT0267 for the payload |
| CR-2 | Create an authorization object for the report |
| CR-3 | Single / multi-row selection in the ALV |
| CR-4 | Push the selected records' FINAL_AMT (ZHR_S_BONUS_INFO) to IT0015 / IT0267 from the output |
| CR-5 | Foreground / background option; posting section enabled only for background; background runs with Push to AI ticked by default (confirmed later: posting block enabled in **both** modes, D-14) |
| CR-6 | Background result stored in ZHR_BONUS_DATA with change log |
| CR-7 | AI response captured in ZHR_BONUS_LOG (success and error records only) |
| CR-8 | Only error records e-mailed to the verifier of the logged-on user; e-mail kept in a separate agent table |
| CR-9 | Foreground: Post Bonus only available when Push to AI is ticked |
| CR-10 | Post only if the AI recommendation is APPROVED |
| CR-11 | After a successful posting, update the status in ZHR_BONUS_DATA |
| CR-12 | No spool for the background job (data goes to tables) |
| CR-13 | Code review with the code review agent; findings as Word / PDF; fix them |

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
| 13 | Program header (DEWA template) | Added; Functional Analyst still blank |
| 14 | ATC priority 1 / 2 | Request exemptions (30-Nov: 9 × FPOS, approver E0099009076 – Narayan Das) |
| 15 | IT0267 subtype | 4029 |
| 16 | Authorization object name | `ZHR_BONAI` (ACTVT 03 display / 16 push / 10 post + PERSA) |
| 17 | Posting logic | Same as `ZHR_BONUS_UPDATE`: subtype 4029, ZUORD = bonus year, PAYTY A, status update in ZHR_BONUS_DATA |
| 18 | Run mode (posting block enabled in both modes, D-14) | Foreground (ALV, post) / background (self-scheduled job `ZHR_BONUS_AI_<year>`, P_AI forced, never posts) |
| 19 | Store and change log | Append `ZAHR_BONUS_DATA_AI` (ZZAI_*) on ZHR_BONUS_DATA + change document object `ZHR_BONUS_DATA` |
| 20 | AI log | ZHR_BONUS_LOG with new status values AI_S / AI_E |
| 21 | Verifier e-mail | New table `ZHR_BONUS_AGENT` (UNAME → verifier e-mail, active flag) |
| 22 | Posting gate | AI overall recommendation = APPROVED (message 017) |
| 23 | Background output | No ALV / spool in the job |
| 24 | Code review fixes | `CONFIRM FIX` for all; SEC-01 = minimize (PERNR + error only); STY-02 deferred |
| 25 | Clean ATC prio 2 after the fixes | Request exemptions (35 × OTHR, 08-Dec) |
| 26 | Review gate | `CONFIRM REVIEW` (08-Dec) |

## 3. Scope

**In scope (built)**

- ALV of the `ZHR_BONUS_DATA` output for the bonus year and the PNP-selected (authorized) employees, with multi-row selection.
- **Push to AI** (`P_AI`): one payload per employee (header + 12 tables; IT0267 subtype 4029 only) → proxy `ZCO_SI_O_N8N_AI_AGENT_OB->BONUS_AUTOMATION`; push status and AI response shown.
- **Post Bonus** (foreground, only with `P_AI`): selected rows with AI recommendation APPROVED, not yet uploaded → FINAL_AMT to IT0267 or IT0015; ZHR_BONUS_DATA status updated with change document.
- **Background job**: self-scheduled; saves FM output + AI result to ZHR_BONUS_DATA (change documents), writes ZHR_BONUS_LOG (AI_S / AI_E), commits per 100 employees, e-mails only the error records to the verifier; no spool.
- Authorization object `ZHR_BONAI` checks (03 run, 16 push, 10 post, per personnel area).

**Out of scope (no bonus calculation or validation logic in SAP)**

- `COMPARE_CLASSIFY`: no comparison of SAP and AI values, no tolerance or confidence threshold.
- Confirmation / Exception / All list choices (`R_ALL`, `R_CONF`, `R_EXCP`).
- Audit table `ZHR_BONUS_AI_LOG` (ZHR_BONUS_LOG is used instead), domain `ZHR_BONUS_AI_RESULT`.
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

## 5. Objects created / changed

| # | Object | Type | Status |
|---|---|---|---|
| 1 | `ZHR_BONUS_AI` | Message class (001–019) | Saved |
| 2 | `ZCL_HR_BONUS_AI_VALIDATE` | Global class (977 lines) + test include (369 lines, 19 tests) + text symbols M01–M06 | Active; ABAP Unit 19/19 |
| 3 | `ZHR_BONUS_AI_VALIDATE` | Executable program, LDB PNP (614 lines) + text pool | Active |
| 4 | `ZHR_BONUS_AI_STAT/TS/RECO/OVRL/CONF/MSG` | Data elements (change-document flag) | Active |
| 5 | `ZAHR_BONUS_DATA_AI` | Append on ZHR_BONUS_DATA (ZZAI_STATUS, ZZAI_EXEC_TS, ZZAI_RECO, ZZAI_OVERALL, ZZAI_CONF, ZZAI_MSG) | Active |
| 6 | `ZHR_BONUS_DATA` | Change document object → class `ZCL_ZHR_BONUS_DATA_CHDO` | Active |
| 7 | `ZHR_BONUS_AGENT` | Table: UNAME, VERIFIER_EMAIL, VERIFIER_NAME, ACTIVE | Active (SM30 view open) |
| 8 | `ZHR_BSTAT` | Domain: new values AI_S / AI_E | Active |
| 9 | `ZHR_BSTAT`, `ZHR_BENTLMNT`, `ZHR_BONUS_ELIG`, `ZHR_PROB_STAT`, `ZHR_BAPRLVL` | Data elements: change-document flag set | Active |
| 10 | `ZHR_BONAI` | Authorization object | **Open** – SU21 (ADT cannot create it) |
| 11 | `ZHR_BONUS_AIVAL` | Transaction | **Open** – SE93 |

### 5.1 Message class `ZHR_BONUS_AI`

| No. | Text (short) | No. | Text (short) |
|---|---|---|---|
| 001 | Enter the bonus year | 011 | Background job &1 (&2) scheduled |
| 002 | No bonus data found | 012 | Job could not be scheduled: &1 (return code &2) |
| 003 | AI push failed for &1: &2 | 013 | &1 records saved, &2 AI log entries |
| 004 | &1 sent to AI, &2 failed | 014 | No active verifier for user &1 |
| 005 | Proxy could not be created | 015 | Error e-mail sent to &1 |
| 006 | No authorization (ZHR_BONAI) | 016 | Error e-mail could not be sent |
| 007 | No authorization for &1 in area &2 | 017 | Not posted: AI recommendation not APPROVED |
| 008 | Select rows and enter payment date | 018 | Not posted: already uploaded by another run |
| 009 | Not posted: status / uploaded / amount | 019 | &1 change documents not written |
| 010 | &1 posted to infotype &2, &3 failed | | |

### 5.2 Class `ZCL_HR_BONUS_AI_VALIDATE`

| Area | Methods |
|---|---|
| Payload and push | `READ_BONUS_DATA`, `READ_RULE_TABLES`, `GET_EMPLOYEE_RULES`, `BUILD_PAYLOAD`, `PUSH` |
| Authorization and posting | `CHECK_AUTHORITY`, `READ_UPLOAD_FLAGS`, `GET_UPLOAD_FLAG`, `IS_AI_APPROVED`, `CHECK_POSTABLE`, `POST_BONUS` (lock, re-check UPLD, HR_INFOTYPE_OPERATION), `APPLY_POST_STATUS`, `UPDATE_POST_STATUS` |
| Background store, log, mail | `MERGE_BONUS_ROW`, `SAVE_BONUS_DATA`, `IS_ROW_CHANGED`, `WRITE_CHANGE_DOC`, `GET_CD_ERROR_COUNT`, `BUILD_LOG_ENTRY`, `WRITE_AI_LOG`, `GET_VERIFIER`, `GET_ERROR_ROWS`, `SEND_ERROR_MAIL` |

ABAP Unit: `LTC_BUILD_PAYLOAD` (17 tests: payload filters, IT0267 subtype 4029, authorization, approval, postable, merge, log entry, status, row change) and `LTC_DB` (2 tests with SQL test double: verifier, upload flags). **19/19 passed.**

### 5.3 Report `ZHR_BONUS_AI_VALIDATE`

- **Selection screen:** run mode block B00 (foreground / background), block B01 (`P_GJAHR`, `S_ENTIT`, `P_AI`), posting block B02 (`R_P0267` / `R_P0015`, `P_PAYDT`; enabled in both modes, used only by the foreground Post Bonus) + PNP standard.
- **Foreground:** FM → optional push → ALV (list container, multi-row selection, "Post Bonus" button only with `P_AI`).
- **Background:** `SCHEDULE_JOB` submits itself as job `ZHR_BONUS_AI_<year>` (P_AI forced); in the job `PUSH_TO_AI` → `FLUSH_PACKAGE` every 100 employees → `PROCESS_BACKGROUND` (totals, error e-mail). No ALV, no spool.
- **Design:** local class `LCL_REPORT`; no FORM/PERFORM; DEWA program header with change history.

## 6. Checks run

| Check | 30-Nov | 08-Dec (final) |
|---|---|---|
| Syntax check / activation | OK | OK (all objects) |
| ABAP Unit | 6/6 | **19/19** |
| ATC | 0 errors, 9 × prio 2 | 0 errors, 0 prio 1, **39 × prio 2** (37 internal API, 2 "ZHR_BONAI not in TOBJ") |
| ATC exemptions | 9 × FPOS requested | + 35 × OTHR requested (approver E0099009076) |
| Code review (dewa-codereview) | – | 1 High, 5 Medium, 5 Low → 9 fixed, STY-02 deferred, TEST-01 partly open; **CONFIRM REVIEW** |
| Functional / integration test | – | Not run (T-01 – T-28 open) |

### 6.1 Code review result (dewa-codereview, 08-Dec-2026)

| ID | Severity | Finding | Status |
|---|---|---|---|
| ROB-01 | High | Double posting race (UPLD not re-checked under lock) | Fixed (msg 018) |
| ROB-02 | Medium | Change log for admin-only changes | Fixed (`IS_ROW_CHANGED`) |
| ROB-03 | Medium | Change-document errors swallowed | Fixed (msg 019) |
| PERF-01 | Medium | Whole population buffered, one commit | Fixed (commit per 100) |
| SEC-01 | Medium | Name and amount in error e-mail | Fixed (PERNR + error only) |
| SEC-02 | Medium | DUMMY PERSA for push / post | Fixed (refused without area) |
| ROB-04 | Low | BCS send = false not reported | Fixed (M06) |
| STY-01 | Low | Failing job step not shown | Fixed (msg 012) |
| STY-02 | Low | No interface / injection | Deferred |
| TEST-01 | Low | Missing tests | Partly fixed (U-16 – U-19) |
| CLEAN-01 | Low | ATC prio 2 | Exemptions requested |

Reports: `AIFC26-17_Code_Review_Report.docx/.pdf` (findings) and `AIFC26-17_Code_Review_Report_PostFix.docx/.pdf` (resolution).

## 7. Open items (for you)

1. **SU21:** create `ZHR_BONAI` (class HR; ACTVT 03/10/16, PERSA) on SBEK9C1B2S; build roles; re-run ATC.
2. **SE93:** transaction `ZHR_BONUS_AIVAL`.
3. **SE54:** maintenance view for `ZHR_BONUS_AGENT`; maintain verifier entries.
4. **Selection texts** (B00/B01/B02 parameters) and **Arabic translations** (SE63).
5. **SOAMANAGER** default logical port; **SCOT** SMTP node for the error e-mail.
6. **ATC exemptions:** approval of 9 FPOS + 35 OTHR requests.
7. **Functional tests T-01 – T-28**, including a parallel posting test (ROB-01).
8. **Security sign-off** on the error e-mail content.
9. **Decisions pending:** Functional Analyst name in the header; new ZHR_BONUS_DATA rows from the job; whether `ZHR_BONUS_UPDATE` stays in use; batch authorization for the job user.
10. **Transport `SBEK9C1B2S`:** release after test sign-off (your step).
