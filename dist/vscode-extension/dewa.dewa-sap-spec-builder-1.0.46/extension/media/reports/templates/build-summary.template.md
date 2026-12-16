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
