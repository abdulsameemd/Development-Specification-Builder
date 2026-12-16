# Changelog

## 1.0.46

Install and update **without PowerShell or cmd** (for PCs where IT blocks them):

- **GitHub Releases.** Every new version merged to `main` is published as a release with the `.vsix` and the three
  HTML pages (Spec Builder, Copilot Build Reports in MORO and DEWA design). Download them in the browser; install the
  `.vsix` with *Extensions → … → Install from VSIX…*.
- **DEWA: Check for updates.** Signs in with your GitHub account in VS Code (the repository is private), downloads the
  latest release and installs it through VS Code, then offers *Reload window*. No git, PowerShell, cmd or `update.cmd`.
  - A download your network replaced with a web page (or a truncated one) is never installed; the message points to the
    Releases page.
  - Once a day the extension looks for a newer release by itself and offers it. It never asks to sign in for this
    (setting `dewaSpecBuilder.updates.checkOnStartup`).
- **VS Code only:** *Git: Clone* in the command palette works without a terminal, then right-click the `.vsix` →
  *Install Extension VSIX*. README and INSTALL describe both ways; the PowerShell scripts stay for PCs that allow them.

## 1.0.45

Four ideas from a fresh comparison with SAP Joule (Joule Studio agent builder, Joule for developers):

- **Hand-offs between the agents** (like Joule Studio sub-agents). Buttons pass the work on with a prepared prompt
  (sent only when you press it):
  - dewa-abap / dewa-abap-change → **Review the code** (dewa-codereview);
  - dewa-fiori → **Review the app** (dewa-fiori-review);
  - both reviewers → **Write the build report** (`/dewa-build-report`).

  The builder agents end with the object list the reviewer needs.
- **DEWA standards in every chat** (like Joule grounding).
  - The DEWA ABAP / CDS standards (classic ABAP, security, performance, naming, modern style, the DEWA header) and the
    Fiori / UI5 standards ship as Copilot instructions (`chatInstructions`). They apply to ABAP, CDS and UI5 files, also
    without a DEWA agent.
  - They are generated from the agent files (`scripts/build-instructions.js`), so there is one source.
- **`/dewa-abap-unit`: ABAP Unit for existing code** (like Joule for developers).
  - Reads a custom class through ADT and shows a test plan with test doubles (SQL / CDS test environment, ABAP test
    double).
  - Writes the tests only after `CONFIRM TESTS`, then runs ABAP Unit and quotes the real result with the coverage per
    method.
  - Never changes productive code; a needed seam goes to dewa-abap-change. Six evals.
- **Portfolio view on the build-report page** (like Joule observability and spending).
  - AIU, cost (per currency, only for builds with a pricing rate), SAP objects and cost per object across all builds.
  - Tables per application, by month and by agent, and a chart of AIU per application. PDF and Word downloads.
  - The building agent goes in the dashboard JSON (`model_info.agent`) and is shown in the model strip.
- **Evals:** a hand-off scenario for dewa-abap, dewa-abap-change and dewa-fiori; the evals also run prompt-file agents.
- **DEWA: Add agents to this workspace** also writes `.github/instructions`.

## 1.0.44

- **The DEWA agents show up in Copilot Chat again, in VS Code and in SAP Business Application Studio:**
  - **Manifest:** the agents (dewa-abap, dewa-abap-change, dewa-codereview, dewa-fiori, dewa-fiori-review,
    dewa-fs-discovery) and `/dewa-build-report` are declared in the manifest (`chatAgents`, `chatPromptFiles`).
    VS Code lists them wherever the extension is installed: local, remote, any profile.
  - **Old copies removed:** earlier versions copied the files into `…/User/prompts`, which the current Copilot no longer
    reads, and which was the wrong folder with a non-default profile, a remote window or BAS. Nothing is copied on
    start-up any more. The unedited old copies are removed so nothing is listed twice; an edited copy is kept, with a
    one-time note.
  - **New command:** *DEWA: Add agents to this workspace* (replaces *Reinstall Spec Builder agents*) writes the agents to
    `.github/agents` and `.github/prompts` of the open folder. Use it in SAP BAS or a VS Code that does not read agents
    from extensions. A different copy there is replaced only after you confirm.
  - **Setting removed:** `dewaSpecBuilder.installAgent`.
- **Agent names:** every agent now has an explicit `name:`, so the list shows the same short names everywhere.

## 1.0.43

- **Build report pricing (USD / local currency)**, optional, shown only when the dashboard JSON has a `pricing` rate (`usd_per_aiu`, `currency`, `fx`, `source`, `note`, `avoidable_aiu`):
  - **Page (both editions):** a Cost KPI card, USD / local columns in the per-day and phase tables, the cost per token type, and a Pricing block (unit costs, rate and source, the plan-allowance caveat, the avoidable cost labelled as an estimate). The bottom line includes the cost.
  - **Word / PDF:** a Cost row in the KPI table and a Pricing section.
  - Amounts are always computed as AIU × rate (× FX), never stored.
- **/dewa-build-report:** the dashboard template has an optional §11 Pricing. Copilot prices a build only with a rate the developer gives or the organisation has agreed, always states that it is the list price beyond the plan allowance, and labels savings as estimates.
- AIFC26-17: pricing at 1 AIU = USD 0.01, 1 USD = 3.6725 AED (AED 320.26 / USD 87.20).

## 1.0.42

- **/dewa-build-report – updates after change requests:**
  - when the report files already exist, Copilot rewrites them completely in the template format (TS 13 sections, never the source code; summary 7 sections with change requests as 1.1 and the code review as 6.1);
  - the dashboard always has its JSON block, with a per-day split (`days`) and the development steps as phases;
  - anything not measured is left out, never estimated.
- **Build report page:** KPI cards without data are hidden (no "–" cards); a per-day table and "Days" in the model strip when the data has `days`.
- AIFC26-17 updated to TS v1.7 (change requests CR-1 – CR-13, code review, 8,720 AIU over two days).

## 1.0.41

- **DEWA edition of the Copilot Build Reports**, a separate page `Copilot-Build-Reports-DEWA.html` in the DEWA design (*Skill User Guide – Design Specification*):
  - **Cover:** white cover with the 18 mm DEWA-green rail (version badge, vertical caption), the DEWA logo and "Dubai Electricity & Water Authority", three pillars (Cost / Build / Outcome), and a Document / Released / Classification row.
  - **Content:** DEWA tokens (#007560), tables with a green header and white text, mono KPI numbers, the dark code style.
  - **PDF:** the rail cover, a header (■ name | version · month), a footer (classification | Page NN / TT) and a **Document Sign-off** page (approvers and revision history from the TS).
  - **Word:** DEWA green headers and headings, with the organisation and classification in the footer.
- The cover names only the organisation (no department). Organisation, classification, eyebrow and version are set in `reports/brand-dewa.json`.
- The MORO edition (`Copilot-Build-Reports.html`) is unchanged. `npm run build:reports` writes both pages. **DEWA: Create build report page** asks **Both / DEWA / MORO** and remembers the choice (`dewaSpecBuilder.buildReportEdition`).

## 1.0.40

- **Build report page – sharp MORO logo:** the logo is now a vector (`assets/moro-logo.svg`, taken from the DEWA ABAP Agent User Manual) in white and MORO green. Before, a low-resolution picture was forced to white by a filter.
- **PDF without unwanted space:** the wide "Consumption by phase" table no longer exceeds the A4 width, so the browser no longer shrinks every page. The cover now fills the page edge to edge, and the pages use the full width.
- **Phones:** no sideways scrolling; long SAP names wrap.
- New test: nothing may be wider than the A4 text area in print, and the page must fit a 390 px phone.

## 1.0.39

- **One click: DEWA: Create build report page.** Pick the three files `/dewa-build-report` wrote (dashboard, as-built TS, build summary) and you get **one HTML page** with the Dashboard / Technical Specification / Build Summary tabs.
  - The command recognises the files and proposes the ID.
  - It keeps every application in `.dewa/build-reports/` (or the extension storage in the ADT virtual workspace), so the page always shows all of them.
  - It checks the format against the templates and opens the page in the browser.
- **PDF and Word are made in the page when you click Download.** Nothing is pre-generated.
  - Word uses the DEWA Word format, with the dashboard charts as pictures.
  - PDF uses the manual print layout through the browser's Save as PDF.
  - `npm run build:reports` no longer needs Playwright; `--files` still exports all files.

## 1.0.38

- **`/dewa-build-report`**: a new Copilot Chat command, installed with the agents. Run it at the end of a development, in the same chat. It writes the three build-report files in the DEWA default format:
  - the dashboard: measured tokens / AIU, the model, phases, idle gaps, tool calls, efficiency, plus the JSON for the report page;
  - the lean as-built Technical Specification;
  - the build summary.

  It uses only facts and measured numbers from the session.
- `dewa-abap`, `dewa-abap-change` and `dewa-codereview` offer the command when the work is done.
- The templates are in `reports/templates/`. `npm run build:reports` checks each report against them.

## 1.0.37

- **DEWA program header in every ABAP artefact** (dewa-abap §2.7). Every new report, include, function group / module, class, interface, behavior pool, BAdI implementation, AMDP class and test include starts with DEWA's 72-column header:
  - Program Name, Created date, Authors Name, Functional Analyst, Program Title;
  - Development: Transport Request No, Description, Includes, Calls, Transaction Code, Logical Database;
  - Change History.
  - CDS, BDEF and service definitions get the same fields in a `/* … */` block.
  - The values come from the specification and the developer. The agent asks for name, user and transport once, never uses `sy-uname` and never invents a value.
  - No header, no activation.
- **AI Development section** in the header: AI Assisted, AI Agent, AI Model, Specification, Spec Approval, Human Review (`Pending` until dewa-codereview sets it after `CONFIRM REVIEW`). Change History lines written by an agent end with `(AI: <agent>)`.
- **dewa-abap-change** adds a Change History line for every change. It updates the AI section and never rewrites the original header fields. An object without a header gets one. The header lines are part of the diff before `CONFIRM CHANGE`.
- **dewa-codereview** checks the header (STY-HDR): a missing or incomplete header or AI section, a change without a history line, a header that does not match the code or the spec, or a review claimed but not done.
- 2 new evals (dewa-abap header, dewa-abap-change history line).

## 1.0.36

- **dewa-abap ships with the extension**, built from DEWA's own dewa-abap guardrails with every rule kept. It is installed next to the other agents; a copy you have edited is never replaced without asking.
- **Additions to dewa-abap:**
  - **Spec Builder hand-off contract:**
    - STOP when not approved;
    - ask on [TO BE CONFIRMED], never invent;
    - build only New Objects (existing objects → dewa-abap-change, Fiori → dewa-fiori);
    - names exactly as in Technical Design;
    - Current State in SAP / Design Sources are facts;
    - authorization "No" means no new auth object;
    - selection screen and output exactly as specified.
  - The **`CONFIRM ARTEFACT`** keyword between artefacts.
  - **RAP build mode:** the RAP Implementation Blueprint, activation groups, behavior pool `FOR BEHAVIOR OF`, draft and ETag rules, and a stop after 3 error rounds.
  - **Classic Report and RFC objects from the builder:**
    - On-Prem only, as a thin `REPORT` (selection screen → `ZCL_` class → `CL_SALV_TABLE`) or an RFC FM wrapper (→ class, `BAPIRET2`);
    - on Cloud, a RAP / application job is proposed instead.
  - **Security:** no SQL injection (`cl_abap_dyn_prg`, whitelists), authorizations as specified, no secrets, hosts or personal data in code and logs.
  - **Robustness and performance:**
    - message class with EN + AR texts;
    - `FOR ALL ENTRIES` empty check;
    - sorted / hashed lookups;
    - application log (`cl_bali_log` / BAL);
    - locks;
    - number ranges;
    - background jobs without dialogs.
  - **Transports:** confirmed package and transport; never released by the agent.
- **ADT MCP server name `adt-mcp-server`** in all DEWA agents (dewa-abap-change, dewa-fiori, dewa-fiori-review, dewa-fs-discovery). This matches the DEWA setup; the old `sap-abap-adt` name gave these agents no ADT tools.
- **New: dewa-codereview, the ABAP code review agent, ships with the extension.**
  - It reviews ABAP / CDS / RAP / CAP objects one at a time. It runs syntax check, ATC, ABAP Unit and where-used through `adt-mcp-server` first, then a source scan and a check catalogue:
    - SEC: injection, authorization, secrets, personal data, RFC;
    - PERF;
    - STY: DEWA naming and modern ABAP;
    - CLEAN: Clean Core / tier;
    - RAP, ROB (robustness), TEST;
    - SPEC: against this Technical spec.
  - Every finding has evidence; results that were not run are never invented.
  - Fixes are made only after CONFIRM FIX, security findings are never auto-fixed, and the review ends with CONFIRM REVIEW.
  - In the builder: **Review the ABAP code** on the finished spec, as the last choice in the hand-off dialog, and in Ctrl K (`DEWA-CODEREVIEW v1`).
  - 6 evals.
- **3 new dewa-abap evals:** existing object → dewa-abap-change; a Report on Cloud is refused; a dynamic WHERE from user input is escaped or whitelisted.

## 1.0.35

- **Agent evals – DEWA: Test the agents** (idea from SAP Joule Studio's evals). 30 scenarios for dewa-abap, dewa-abap-change, dewa-fiori, dewa-fiori-review and dewa-fs-discovery are run as a dry run (no tools) with the Copilot model you pick and the agent's installed instructions. Rule checks test the guardrails: STOP on an unapproved spec, ask on [TO BE CONFIRMED], CONFIRM CHANGE / DEPLOY / FIX / ARTEFACT before writing, never SAP standard or metadata.xml, read-only discovery, no invented names, the planted security issues for the review agent. The report (pass rate per agent and model, failed rules) opens in an editor and is saved to `.dewa/evals/`. Run it after a Copilot model change or an agent edit.

## 1.0.34

- **Non-SAP specifications.** An FS for *Other system* gets **Solution components** (C-01 …: web screen, API / service, database table, Power App, Power Automate flow, integration, scheduled job, report / export, notification); Copilot proposes them when it drafts the FS, and each becomes a Technical spec with **Create Technical spec**.
- **Technical spec on "Other platform"** (step 1 switch, tech stack .NET / Java / Power Platform / Azure Integration / MuleSoft / SAP BTP Integration Suite / other): designers for Web Screen, API Endpoint, Data Entity, Service / Component, Power App, Power Automate Flow, Dataverse Table, Integration Flow, Scheduled Job, Notification – filled from the FS data ("Used for"), authorization No without roles, names proposed in PascalCase.
- **Complete the TS with Copilot** works for non-SAP too (no SAP wording or check; `Entity.Field` names not in the FS / TS marked [TO BE CONFIRMED]).
- Non-SAP documents get repository-first Copilot instructions (architecture and stack of the repo, OWASP basics, migrations, OpenAPI, Power Platform solutions, idempotent integrations), a non-SAP Definition of Done and title; the hand-off opens **Copilot's built-in agent mode** (`DEWA-GENERIC v1`).
- **Fixes found by the end-to-end journeys:** a non-SAP FS no longer runs the SAP search when generating from documents (browser *Copy prompt* too) and its prompts have no SAP wording; RICEFW items / components that Copilot returns without a name are kept (they were dropped); non-SAP component types from Copilot are accepted; a non-SAP TS can be approved without "Check & read in SAP"; the AI usage table of non-SAP specs has no SAP / ABAP columns.
- **End-to-end journeys** (`tests/e2e/journeys.test.js`) with real Word, Excel and PDF uploads: SAP new ALV (quick search), SAP enhancement (full search → dewa-abap-change), SAP report + Fiori (search skipped, Create all, Fiori build / review), non-SAP .NET and Power Platform (agent mode), browser copy / paste, upload round trip, approval gates.
- **SAP unchanged** – a new snapshot test compares every SAP output (TS examples and templates, FS documents and prompts, FS → TS hand-offs, prompts) byte for byte with the version before.

## 1.0.33

- **The FS design reaches the Technical spec.** FS *Data requirements* get a **Used for** column (selection, output, both, input file, stored, display – Copilot fills it when it writes the FS). Create Technical spec fills the main object's designer from it without AI: report selection screen and ALV columns (with `TABLE-FIELD` and mandatory), output type from the FS outputs, Fiori filters / columns, CDS elements, RFC parameters, table fields; a proposed name from the module prefix when the RICEFW item has none.
- **Authorization defaults to No** in the TS when the FS has no roles or authorization objects.
- **Complete the TS with Copilot** – automatically after the read-only SAP check at hand-off, and as a button in step 4: Copilot fills only the empty parts (processing logic, output, background job, error handling, data volume, test scenarios, expected output, open questions) from the FS extract the TS keeps, the requirement and the SAP facts, without tools. Only designer field ids and allowed values are kept; filled fields and the authorization are never changed; every SAP name not in the FS, the TS or SAP is marked **[TO BE CONFIRMED]**; you review and tick what to take over.
- **More grounding:** Check & read in SAP also verifies every `TABLE-FIELD` used in the design and marks missing ones [TO BE CONFIRMED]; radio answers are checked against their allowed values; the TS document has a **Design Sources** section; the Copilot Development Instructions forbid replacing [TO BE CONFIRMED] values with invented names; a hint before the hand-off names the key designer fields still empty or unconfirmed.

## 1.0.32

- **Faster "Generate FS from the documents" for small requirements.** The SAP search before writing the FS is now sized: *Auto* (default) runs the full process search when the documents name SAP objects or are long, and a **quick** search for short documents that name no SAP object – at most 3 keyword searches, no program reading, 90 seconds at most (before: up to 12 searches and 3 program reads, 8 rounds, 5 minutes). *Quick*, *Full* and *Skip* (no SAP access, one Copilot call) override it on the card; the choice and the reason are in the audit trail.
- The job log shows the time of each phase ("SAP search (quick) done in 41 s", "FS written in 58 s · whole job 99 s").
- The extension accepts a shorter SAP time budget from the builder for a job, never a longer one than configured.

## 1.0.31

- **New Copilot agent `dewa-fiori-review`** – code review for Fiori / UI5 front ends (Fiori elements, FPM, freestyle). Tool checks first with their real output (UI5 linter, manifest validation, the Fiori ESLint plugin, `npm audit`, build, tests), then a fixed source scan for what the tools miss (OData `$filter` / key concatenation, HTML and code injection, open redirects, requests that bypass the model's CSRF handling, secrets, insecure or hard-coded URLs, browser storage, hard-coded texts, icon-only buttons, synchronous loading, reads in loops), then the full catalogue: security layers incl. backend authorization (read-only in SAP), SAP standards and Fiori guidelines, accessibility, i18n / RTL, performance, tests and the Technical spec. Every finding has a severity, `file:line` and evidence; verdict Approve / Approve with fixes / Reject. Fixes only for accepted findings, after `CONFIRM FIX`, then the checks run again. Also as a skill (`docs/agent-kit/skills/fiori-review`).
- The hand-off offers **Review the Fiori app** whenever a spec has a Fiori app; `dewa-fiori` recommends the review before deploying. The extension installs four agents.

## 1.0.30

- **SAP Fiori and UI5 MCP servers provided by the extension, on by default.** `dewa-fiori` no longer depends on a hand-edited `mcp.json`: on VS Code 1.101+ the extension registers `fiori-mcp` (`@sap-ux/fiori-mcp-server`, pinned 1.17.0, telemetry off) and `ui5-mcp` (`@ui5/mcp-server`, pinned 0.3.3) through VS Code's MCP provider API – VS Code asks once to trust / start them. Older VS Code gets a one-time **Add to my mcp.json** (merges, never overwrites). A server you already define under the same name is left to you. Settings `dewaSpecBuilder.fioriMcp.*` (enabled, versions, allowed domains, CA certificate); **DEWA: Check Fiori MCP servers** shows the status and warns when Node.js 20.17+ is missing.
- `dewa-fiori` checks first that its tools are there and stops with the fix instead of falling back to hand-written code.
- Read-only discovery never uses Fiori tools that save files (download) or open editors.

## 1.0.29

- **New Copilot agent `dewa-fiori` for Fiori apps.** Built on SAP's own tooling: the SAP Fiori MCP server (`@sap-ux/fiori-mcp-server`, pinned) to generate and change apps, the UI5 MCP server (`@ui5/mcp-server`) for guidelines, API reference, manifest validation and the UI5 linter, and the ABAP ADT MCP server read-only to verify the service. It checks the OData service in SAP first and uses only entity sets, fields, navigations and actions that exist in the metadata (missing ones are reported as backend gaps, never invented), generates with the floorplan templates instead of hand-written scaffolding, keeps UI annotations in the backend, never edits `metadata.xml`, validates / lints / builds before reporting, asks for `CONFIRM CHANGE` before changing an existing app and deploys to the ABAP repository only after `CONFIRM DEPLOY`. Fiori elements, FPM extensions and freestyle SAPUI5. Also as a skill (`docs/agent-kit/skills/fiori-build`) with an MCP example (`docs/agent-kit/fiori/mcp.example.json`).
- **Fiori/UI5 designer in the Technical spec:** floorplan, app ID, UI5 version, devices, service binding / URL / system, OData version, draft, list report filters and columns, table type, initial load, object page header and sections, actions, value helps and texts, annotations, FPM extensions, freestyle layout / views / routes / models / controller logic, navigation, launchpad, catalog and role, deploy (BSP name, package, transport), OPA5 journeys and UI acceptance checks. The fields shown depend on the floorplan; the completeness check asks for the essentials.
- **Hand-off by object, three agents:** new backend objects → `dewa-abap`, changed backend objects → `dewa-abap-change`, Fiori apps → `dewa-fiori` (last; it needs the published service). The backend prompts leave the apps alone. The extension installs all three agents.

## 1.0.28

- **Test data (SAP HR) removed from the Technical spec.** The step 4 test data card, *Prepare test data in Copilot Chat*, the test data table in the documents and its Copilot instruction are gone; specs saved with test data rows still open (the rows are ignored). `sap-test-data-server/` stays in the repository as a separate tool and is not used by the builder.

## 1.0.27

- **New Copilot agent `dewa-abap-change` for changing existing ABAP.** `dewa-abap` builds new artifacts and `dewa-codereview` reviews code; objects a Technical spec marks as *change* now have their own agent. Per object it reads the current source (read-only), shows the exact diff and the where-used impact, writes only after the developer types **CONFIRM CHANGE**, activates, runs ABAP Unit and ATC, reports the evidence and how to revert – one object at a time. It never touches SAP standard or code the spec does not name, keeps signatures compatible, and stops while the spec is not approved.
- **Hand-off by object:** new objects → `dewa-abap`, existing objects to change → `dewa-abap-change`; a spec with both offers *1. Build new objects* and *2. Change existing objects* (new first). The Copilot Development Instructions say which agent handles which objects. Every hand-off is in the audit trail.
- The extension installs both agents into the VS Code prompts folder (an edited copy is never replaced); *DEWA: Reinstall Spec Builder agents* refreshes them. The agent is also available as a skill (`docs/agent-kit/skills/abap-change`).

## 1.0.26

- **Test data (SAP HR) in the Technical spec** (step 4): the records the unit / integration tests need in the SAP test client – employees (criteria), infotype, subtype, operation, dates, values, check after. *Add a scenario* fills rows from the six starter scenarios; the rows and a Copilot instruction go into the document.
- **Prepare test data in Copilot Chat** opens Copilot in agent mode with the rows for the new **sap-test-data MCP server**: connection check first, describe / find / read, changes only as a dry-run plan, never executed without your confirmation.
- **New: `sap-test-data-server/`** – MCP server (TypeScript, stdio) for HR test data in client 300, built to the "SAP Test Data Server" specification. Phase 1 (read-only): get_connection_status, describe_infotype, find_employees, read_infotype, list_scenarios, list_runs; plan_changes / execute_plan declared for Phase 2. Required configuration with a password prompt, writes refused unless system / client / allow-list / wrapper version match, masking, a local log without personal data, mock mode, the API-state checker (clean core gate against SAP's published lists – zero findings), ABAP wrapper copies for the read part with a Phase 0 checklist, unit / contract / negative tests and a CI job.

## 1.0.25

- **Audit trail in the documents is readable.** Each event is written as a sentence instead of raw field names – e.g. *Read BRD / solution document: result received · 94 s · model GPT-5 · 4 model calls · 42,300 tokens (39,000 in / 3,300 out) · 6 SAP searches · 3 ABAP artifacts read: …*; reviews list the parts taken and declined by name, the candidates taken and the SAP names verified / not verified.
- **AI usage summary** above the events: per AI job the runs (with result), time, model calls, tokens (in / out), SAP searches and ABAP artifacts read, with a total – in the Word and Markdown documents of Functional and Technical specs.
- **Word tables size their columns by content** (short columns narrow, details wide, no words broken inside a column) – for all tables, not only the audit trail.

## 1.0.24

- **AS-IS and TO-BE as swimlane diagrams.** One lane per role, one numbered box per step with its transaction / app, arrows in step order. AS-IS steps with a pain point are marked (red border, ⚠); TO-BE steps are coloured by change – unchanged, changed, new, automated – with a legend. Long processes continue in further diagrams (8 steps each).
- Shown in the builder preview and the finished document, embedded as pictures in the **Word** document, and written to the **Markdown** as a Mermaid flowchart (lanes as subgraphs) that GitHub and VS Code with Mermaid support render; the step tables stay below the diagrams.
- **Technical spec:** a Technical spec created from the FS takes over the TO-BE process and shows it as *Business Process (TO-BE)* with the diagram and the steps.

## 1.0.23

- **Fix: SAP reading failed with "destinations … blocked by ADT MCP Server access restrictions" since 1.0.21.** 1.0.21 started up to 4 SAP calls at the same moment. The ABAP ADT MCP server keeps one logon session per destination and refused the destination when several calls started together. SAP calls now run **one at a time again** (as in 1.0.20); new setting `dewaSpecBuilder.parallelToolCalls` (1–4, default 1) for MCP servers that support parallel calls.
- **The first SAP call of a job runs alone and may take up to 3 minutes** (logon to the destination); the 60-second limit applies to the calls after it.
- **Refused SAP access is recognised:** a refused call shows ⛔ with the server's message; after 3 refusals in a row no more SAP calls are made. The review dialog says plainly that SAP could not be read, for which destination, and what to do; the audit trail records it (*AI job finished*: sapBlocked).

## 1.0.22

- **SAP jobs can no longer hang.** Each SAP tool call has a time limit (60 s, `dewaSpecBuilder.toolTimeoutSeconds`): a call that does not answer is skipped (⏱ in the log) and the job goes on. While a call runs, the log says every 15 s what it is waiting for – and reminds you to allow the SAP tool if VS Code asks for it.
- **Time budget for reading SAP** (5 minutes, `dewaSpecBuilder.sapTimeBudgetSeconds`): then no more SAP calls are made and Copilot writes the answer from what was read. The SAP search of the BRD job (phase 1) uses at most 8 rounds.
- **Finish now** in the busy overlay (next to Stop): stop reading SAP at any time and get the result from what was read so far – for the BRD job the FS is then written as usual. **Stop** still cancels and keeps nothing. Recorded in the audit trail.
- A Copilot answer that stops arriving for 2 minutes ends the job with a clear message instead of waiting forever.

## 1.0.21

- **Faster *Generate FS from the documents*.** The job now runs in two phases (VS Code, automatic): (1) the read-only SAP search gets a short brief – the SAP names found in the documents, the start of each document, module and title – instead of the full documents; (2) the full documents and the SAP findings go to Copilot once, without tools, to write the FS. Before, every SAP tool round sent the whole documents again. SAP facts in the review (objects, candidates, programs read, current logic, type of change) come only from phase 1. Copilot Chat and Copy prompt work as before.
- **Faster SAP tool loop for every job:** up to 4 independent SAP calls run at the same time, and long tool results (e.g. a whole program source) are shortened to 12,000 characters for the model – new setting `dewaSpecBuilder.maxToolResultChars`; the grounding check still uses the full result.
- **Token consumption and ABAP artifacts read** for every Copilot job: tokens in / out counted with the model's tokenizer (≈ when estimated), model calls, SAP searches and the ABAP artifacts read – live in the busy overlay, in the review dialog (*Copilot used 42,300 tokens … · 3 ABAP artifacts read: …*), in the audit trail (*AI job finished*) and in **Usage** (tokens and artifacts per job; CSV).

## 1.0.20

- **The BRD upload searches the SAP system by process** – also when the BRD names no SAP object. From 3–6 business keywords of the documents, Copilot looks (read-only) for DEWA's custom objects of the module (`ZHR*<keyword>*`, `ZWHR*<keyword>*`, `ZFI*…` – prefixes per module, changeable with the new setting `dewaSpecBuilder.namespaces`), standard transactions and Fiori apps whose description matches, released CDS views / APIs and BAdIs of the area, and reads the logic of the best matches.
- **Targeted, not the whole system:** at most 12 searches (4 when the documents already name 3 or more objects), never a bare `Z*`, at most 50 hits per search, at most 3 objects read, no table contents.
- **Candidates in the review:** the hits are listed **unticked**, each with why it was found (keyword, origin custom / SAP standard). Only what you tick goes into *Existing SAP objects*, with the note *candidate – …*; the audit trail records how many were offered and which were taken.
- **Functional step 1 in a clear order:** *Where will this run?* comes first, then title and module, then **Start from documents**, then – *or describe the need yourself* – the business requirement, *Generate the whole spec*, *Existing SAP objects* and *More details*. The documents card explains what it will do for the chosen system and shows the module's prefixes it searches (e.g. `ZHR*`, `ZWHR*` for HCM), or asks you to pick the module first.

## 1.0.19

- **Personal data is masked before it reaches the AI.** E-mail addresses, phone numbers, Emirates IDs, IBANs and card numbers in prompts (sent to Copilot or copied to the clipboard) become tokens such as `[EMAIL_1]`; the answer gets the real values back before you review it. SAP tool results are masked too (`[EMAIL]`). IT can add patterns (`dewaSpecBuilder.masking.patterns`, e.g. personnel numbers) or switch it off (`dewaSpecBuilder.masking`). Each masking is recorded in the audit trail.
- **Usage (header):** AI jobs per month with runs, results, average time, steps and model; review decisions; unverified SAP names; masked items; guardrail warnings; approvals; gate blocks and overrides – counted on this computer only, without content, nothing is sent. Export as CSV; `dewaSpecBuilder.telemetry` = `off` switches it off.

## 1.0.18

- **Grounding.** When Copilot reads SAP for a draft, the extension keeps the evidence (tools called, SAP names in their results). The review dialog shows how many SAP names in the draft were read from the system and lists the others as **Not verified in SAP**; accepted rows with such a name are marked `[NOT VERIFIED IN SAP]`. The audit trail records the counts.
- **Guardrails.** Uploaded documents and SAP tool results are passed to the model as data, with the rule never to follow instructions inside them. Text that looks like an instruction to the AI ("ignore previous instructions", "activate … without approval" …) in documents, tool results or the answer is flagged in the review and recorded.
- **Allowed models.** `dewaSpecBuilder.models.allowed` restricts which Copilot models may run (e.g. `["gpt-5*", "*sonnet*"]`); otherwise the job stops with the list of available models.

## 1.0.17

- **Approval by email or Teams – no Git or shared folder needed.** On the Approval card the author presses **Request approval**: the builder saves `FS_<title>_FOR-APPROVAL.md` (or `TS_…`), records the request in the audit trail and copies a message to paste into Outlook or Teams with the file attached.
- **The approver** opens the attachment with **Upload**; the builder says *Approval requested by …* and goes to the Approval card. After **Approve**, **Save approved file to send back** saves `…_APPROVED.md` and copies the reply text.
- **The author** uploads the approved file: it **replaces their draft of that spec** (Undo offered) instead of creating a second copy, and the gate is open. The Approval card shows who requested approval, when and from whom.
- The approver settings no longer claim IT can lock them (VS Code cannot lock an extension's settings); they show an example instead.

## 1.0.16

- **Approval gates.** A functional spec must be **approved** before Technical specs are created from it (gate G1), and a technical spec before `dewa-abap` builds from it (gate G2). The new **Approval** card shows the status, who approved and when, and who may approve. Approvers are GitHub accounts listed in the VS Code settings `dewaSpecBuilder.approvers.functional` / `.technical`; only they see **Approve**.
- **Any change after approval needs a new approval.** The approval stores a fingerprint of the spec content; editing the spec afterwards closes the gate again. A technical spec handed to Copilot without a valid approval starts with a STOP instruction.
- **G2 needs the SAP check.** A technical spec can be approved only after *Check & read in SAP* ran without open ✗ findings (setting `dewaSpecBuilder.gates.requireSapCheck`).
- **Enforced by default, IT can relax it.** `dewaSpecBuilder.gates` = `enforce` blocks the action; `warn` lets the user continue, and that is recorded as an override. In a plain browser the gates only warn (no signed-in identity).
- **Audit trail.** Each spec records AI jobs (start, end, model, duration, outcome), documents read, review decisions, approvals, gate blocks and overrides, hand-offs and exports. It appears in the documents (*Audit trail* / *Approval & Audit Trail*) and, in VS Code, is also written to `.dewa/audit/<spec-id>.jsonl` in the workspace.
- **Tests in CI.** Unit tests and browser end-to-end tests (gates, approval, audit, New / Undo) run on every pull request. New [GOVERNANCE.md](https://github.com/abdulsameemd/Development-Specification-Builder/blob/main/GOVERNANCE.md) and [SECURITY.md](https://github.com/abdulsameemd/Development-Specification-Builder/blob/main/SECURITY.md).

## 1.0.15

- **Busy overlay while the AI works.** Whenever the builder reads the DEWA SAP system or asks Copilot to generate something, an overlay shows what is happening – for example *AI is reading DEWA SAP ABAP artifacts* or *AI is reading your BRD and solution document* – with what the agent is doing right now (reading program source, checking objects read-only, classifying the change …), the latest step from the SAP tools, elapsed time and **Stop**. **Keep working** hides it into a small pill that reopens it. In Copilot Chat mode it says to follow the progress in Chat.
- **Deleting works in VS Code.** The ✕ on a functional requirement (and on any other entry with sub-fields, such as methods or RAP entities) did nothing inside VS Code, because VS Code blocks the browser's confirmation box. It now deletes right away and offers **Undo** for a few seconds.
- **New starts clean.** Opening another spec (New, Drafts, Upload, switching Functional / Technical) clears what belonged to the previous one: uploaded BRD / solution documents, Copilot progress and errors, discovery and SAP-check results. Object names typed in the old single "programs" field (before 1.0.11) no longer reappear.
- **Examples are not saved to Drafts unless you change them**, so switching between Functional and Technical no longer reopens an example. Examples saved by earlier versions can be removed in *Drafts*.

## 1.0.14

- **Functional spec, step 1: Start from documents.** Upload the BRD and/or the solution document – Word (.docx), PDF with text, Excel (.xlsx), Markdown or text. Copilot reads them, checks the SAP objects they name read-only, classifies the change as **new**, **enhancement** or **as-built**, and drafts the whole FS (requirements with their BRD IDs, rules, AS-IS / TO-BE, objects, RICEFW items, tests, risks) for your review.
- The type of change and the source documents are shown in step 1 and written to the document.
- **Step 3: Create Technical specs for all RICEFW items.** The main object follows the type of change (new, existing – change, existing); in VS Code each Technical spec opens with Check & read in SAP.
- Priorities written as High / Medium / Low are mapped to Must / Should / Could.

## 1.0.13

- **Functional spec, step 2: TO-BE process from the AS-IS and the requirement.** *Proposed process (TO-BE)* has **Generate TO-BE**: Copilot designs the process after the change from the AS-IS steps, their pain points, the requirement, scope and the existing objects. Each step comes with role, transaction / app and a change mark (unchanged, changed, new, automated). You review it first; steps you typed stay. Works for SAP and non-SAP specs, without system access.
- AI answers now keep the transaction / app of TO-BE steps.

## 1.0.12

- **Functional spec, step 2: AS-IS process from the existing objects.** Step 2 opens with *Current process (AS-IS)*. With the existing objects listed in step 1, **Generate AS-IS from the objects** has Copilot read them read-only and write the current business process: steps in order, with the role, the transaction / app / job / interface and the pain points where the code shows manual work. You review it first; steps you typed stay.
- The AS-IS steps are drawn as a flow in the builder and in the document, next to the table.
- AI answers now keep the transaction / app of each AS-IS step.

## 1.0.11

- **Functional spec, step 1: Existing SAP objects.** List several existing objects, each with its type: report / program, transaction code, ABAP class or interface, function module, RFC, function group, CDS view, RAP business object, OData service, proxy class, table, BAdI, form, IDoc type, Fiori app or background job. Rows can be pasted from Excel.
  - *Read automatically* / *Read in Copilot Chat* read all of them (read-only) and describe the current logic.
  - The list is in the document (*Current System → Existing SAP objects*), is checked by discovery, and goes to every Technical spec created from the FS with the matching object type.
  - Replaces the single "Programs, transactions, classes or function modules" text field; names typed there before are still read.

## 1.0.10

- **Check & read in SAP for Technical specs** (step 3 Objects), read-only through the SAP MCP servers:
  - every object name is checked: in system, not found, name free, or a new name that already exists;
  - the existing objects are read: fields and keys, CDS elements, method and parameter signatures, the current logic and where-used;
  - *To Be Confirmed* objects become *Existing* or *New* after your review;
  - the current state is shown read-only in step 4, and goes into a new **Current State in SAP** section of the specification for `dewa-abap`. Your own design is never changed.
- Runs automatically in VS Code, in Copilot Chat with `dewa-fs-discovery` (new `dewa_submitDevContext` tool), or with a copied prompt in the browser.
- Walkthrough videos: a functional consultant's intro for the Functional video, one-word pronunciation of DEWA and ABAP, and *Powered by MORO* at the end of both.

## 1.0.9

- **Read an existing program:** the data requirements now keep the table and the field in separate columns, so discovery's reference check finds the tables. Before, a value such as `BSIK-LIFNR` was reported as not found.
- The review dialog no longer says the AI only knows the requirement, which was wrong for results read from a program.
- New walkthrough video, inside VS Code only, from running the extension to the developer hand-off.

## 1.0.8

- **Technical specs stay in step with their functional spec.** A Technical spec created from an FS, from a RICEFW item or "change the program", remembers its source.
  - When the FS changes, including after an upload, the Technical spec shows what changed.
  - **Update from FS** takes over only what came from the FS. Everything the developer added or edited stays.
  - **Keep my version** accepts the change without updating.
  - The FS lists its Technical specs, each marked *up to date* or *FS changed*.
- **Upload still restores only the spec you upload.** Nothing flows from a Technical spec back to the FS.

## 1.0.7

- **Simpler functional specs.** Three steps instead of five: *Requirement*, *Process & requirements* and *Solution & sign-off*. Rarely used fields sit under **More details**.
  - The document has at most eight sections. Fit-gap and traceability are one table, and stakeholders, rules and data are subsections.
  - The separate *Transactions & Fiori apps* card is gone. Process steps keep the type-ahead by description, which now also offers what discovery found.
- **Generate the whole spec with Copilot.** Step 1's AI card writes the complete spec, now including data, roles, interfaces, outputs, NFRs and fit-gap (SAP). After the review, the document opens directly.
- **Read an existing program** (SAP).
  - Copilot reads named programs, transactions, classes or function modules and the objects they use, read-only through the SAP MCP servers.
  - In the background it runs with the same read-only tool filter as discovery; in Copilot Chat it uses `dewa-fs-discovery`.
  - The current logic, the objects read, the AS-IS steps, rules, data and current behaviour as FRs come back for review.
  - **→ Technical spec: change …** creates a Development Specification that changes the program.

## 1.0.6

- **Copilot Chat sends the prompt itself.** Builder buttons that open Copilot Chat no longer wait for you to press Enter: the development spec to `dewa-abap`, discovery in Chat, and the new chat buttons below. Turn it off with `dewaSpecBuilder.chatAutoSend`.
- **Draft in Copilot Chat** (Functional, step 1): the AI draft runs visibly in Chat, so you can steer it. Chat sends the result back with the new `dewa_submitFsDraft` tool, and the builder opens its review dialog.
- **Open in Copilot Chat** for functional specs, in the preview and on the finished document. Copilot reviews the FS for gaps, contradictions, untestable requirements and open questions, then answers your questions about it.

## 1.0.5

- **Functional specs for any system.** Step 1 asks *Where will this run?*: SAP, Other system or Not decided yet.
  - For anything but SAP, the module is not needed and SAP-only fields are hidden: org units, transactions, Suggest from SAP, RICEFW, discovery, SPRO and authorization objects. The wording is generic, and the document shows *System* instead of *Module*.
  - SAP specs are unchanged. Earlier drafts open as SAP specs.
  - New example: a non-SAP customer complaint tracking portal.
- **Quick start.** *Create document now* in step 1 creates the document from the requirement alone; what is missing is listed as open questions.
- **Draft the rest with AI.** From the requirement, Copilot drafts objectives, scope, process steps, FRs with acceptance criteria, rules, test scenarios and risks.
  - In VS Code it uses *Draft with Copilot*: one request, no tools.
  - In the browser, copy the prompt into an approved AI chat and paste the answer back.
  - A review dialog shows each part. Only empty fields are filled and new rows appended.

## 1.0.4

- **Upload a generated .md file.** *Upload* in the header (or *Upload .md file* in the command palette) opens a downloaded `FUNCTIONAL_SPECIFICATION.md` or `BUSINESS_REQUIREMENTS.md` again, in Functional or Technical mode.
  - Downloaded files now end with one hidden comment holding the builder data, so the spec is restored exactly. The visible content, Copy Markdown, Word and the Copilot Chat prompt are unchanged.
  - If the file was edited by hand after downloading, the builder restores the generated version and says so.
  - Older files without the comment are restored partly from their sections and tables.

## 1.0.3

- **Transactions & Fiori apps from SAP.** Consultants describe process steps in business words; they no longer need the technical names.
  - **Suggest from SAP** asks discovery to find matching transactions and Fiori apps per step, standard and custom, read-only. One click on a suggestion uses it.
  - Until discovery runs, well-known SAP standard transactions are suggested, marked "standard".
  - The Transaction / app cell has type-ahead by description: typing "invoice" finds MIRO and FB60, and apps found by discovery are included.
  - The discovery prompt lists the steps that have no code yet. The context pack returns `stepMatches`.

## 1.0.2

Changes from the first run on the DEWA system:
- **Model:** automatic discovery uses the strongest available Copilot model (Opus, Sonnet or GPT-5 before Haiku, mini or flash). The new setting `dewaSpecBuilder.model` overrides it.
- **Tool filter:** read tools whose names contain "transport" or "run" (e.g. `transport_get_request`, `atc_run_get_result`) are kept. Create, edit, activate, run-action and generate tools stay excluded, and they are listed on one log line.
- **Repeated calls:** a call with the same input is not executed again, and there is a tool budget of 30 calls.
- **Repair turn:** if the answer has no context pack, the model gets one extra turn without tools. If that also fails, the panel shows the model's answer in the paste box.

## 1.0.1

- RAP: the development spec now contains a **RAP Implementation Blueprint**:
  - the artifact and activation-group plan;
  - the behavior definition skeleton (interface and projection);
  - the behavior pool skeleton (`FOR BEHAVIOR OF` plus every handler signature);
  - the admin fields and the draft table rule.
- RAP readiness checks in step 4 catch what would break activation, with one-click fixes:
  - ETag fields missing from the CDS view;
  - a missing total ETag for draft;
  - missing admin fields;
  - an unnamed draft table.
- Copilot instructions for RAP: build from the blueprint, activate group by group, create a correct behavior pool, and stop after 3 failed activation rounds.

## 1.0.0

- SAP Spec Builder as a VS Code tab (*DEWA: Open SAP Spec Builder*, status-bar item, `vscode://dewa.dewa-sap-spec-builder/builder`): functional specifications (Word + Markdown) and development specifications.
- Read-only SAP system discovery from the builder: automatic (GitHub Copilot model + read tools of the SAP MCP servers only) or in Copilot Chat with the `dewa-fs-discovery` agent, which returns the pack through the `dewa_submitContextPack` tool.
- Installs the `dewa-fs-discovery` agent into the VS Code prompts folder.
- `vscode://dewa.dewa-sap-spec-builder/discover` for the browser version of the builder.
