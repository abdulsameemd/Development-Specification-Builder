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
