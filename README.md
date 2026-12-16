# SAP Development Specification Builder

> Turn SAP business requirements into functional specifications checked against the SAP system, and into structured GitHub Copilot development specifications.

A small, static web app with two modes (toggle **Functional | Technical** in the header):

- **Functional** – functional consultants and business analysts write a functional specification (FS) for **SAP or any other system**, or before the system is decided. A business requirement is enough to start; AI can draft the rest for review. SAP specs can be checked against the live DEWA SAP system through a read-only Copilot agent. Download as **Word** or Markdown. See [Functional specifications](#functional-specifications).
- **Technical** – an SAP developer gives GitHub Copilot the right context **before** coding starts. Fill in a requirement in 5–10 minutes, download `BUSINESS_REQUIREMENTS.md` (or send it straight to VS Code), and hand it to Copilot (VS Code or Eclipse ADT).

- **No backend, no database, no login, no AI API.** Open `index.html` — that's it.
- **Private by design.** Requirements never leave your browser. Drafts are kept in the browser's local storage only.
- **Easy to share.** Send the `.md` or a share link. Or host the folder on any static host.
- "AI studio" look in the MoroHub colours (lime on charcoal): light by default with a dark theme (☾ in the header), glass panels, animated aurora, a readiness ring, a streaming reveal + confetti when the spec is generated (all motion is switched off when the OS asks for reduced motion).
- Keyboard first: **Ctrl/⌘ K** command palette (steps, examples, add objects, download, share, theme…), **Alt + ← / →** between steps, **Enter** for the next grid row.

## How to run

```text
open index.html          # double-click it; works from file://
```

Optional: serve the folder with any static host (GitHub Pages: *Settings → Pages → Deploy from branch → root*).

## Without PowerShell or cmd

If IT blocks PowerShell and cmd on your PC, you do not need them (nor `update.cmd`):

**A. Browser (recommended).** Open the repository on github.com → **Releases** → the latest version → download:
- `dewa-sap-spec-builder-<version>.vsix` → VS Code → Extensions → `…` → **Install from VSIX…**;
- `SAP-Development-Specification-Builder.html`, `Copilot-Build-Reports.html`, `Copilot-Build-Reports-DEWA.html` →
  open with a double-click (they work offline).

**B. VS Code only (Git installed).** Command palette → **Git: Clone** →
`https://github.com/abdulsameemd/Development-Specification-Builder` (VS Code runs git itself, no PowerShell or cmd).
Right-click `dist/dewa-sap-spec-builder-<version>.vsix` in the Explorer → **Install Extension VSIX**. Later versions:
**Source Control → … → Pull**.

**Updates:** run **DEWA: Check for updates** in VS Code. It signs in with your GitHub account in VS Code (the repository is
private), downloads the latest release and installs it; then *Reload window*. Once signed in, the extension also checks
once a day and offers new versions (setting `dewaSpecBuilder.updates.checkOnStartup`). If your network replaces the
`.vsix` download with a web page, it says so and nothing is installed: use way A instead.

A release is published automatically for every new version merged to `main`.

## How to update

Without PowerShell / cmd: see [above](#without-powershell-or-cmd). Otherwise:

**Windows:** double-click **`update.cmd`** in the project folder. **Mac / Linux:** `bash scripts/update.sh`.

It downloads the latest `main` from GitHub and always succeeds – no `git stash`, no merge errors:
- files changed in this folder are first saved to `.update-backups/<date-time>.patch` (restore with `git apply …`),
  then every project file is put back exactly as on GitHub;
- it installs the new `.vsix` into VS Code when the `code` command is available (then reload VS Code).

Line endings are fixed by `.gitattributes` (LF for every text file), so Windows tools no longer make files look
changed. After one run of the script, a plain `git pull` on `main` works as well.

## Copilot Build Reports

`dist/Copilot-Build-Reports.html` is one offline page for **every application built with GitHub Copilot**. Each application has three tabs:
- **Dashboard:** tokens and AIU by phase and token type, context growth with idle gaps, tool calls, insights.
- **Technical Specification:** the as-built TS.
- **Build Summary.**

It is styled like the DEWA ABAP Agent User Manual. The first application is AIFC26-17 (Bonus AI ALV report).

There are two editions of the page, built from the same files:
- **MORO:** `Copilot-Build-Reports.html`, dark MORO cover.
- **DEWA:** `Copilot-Build-Reports-DEWA.html`, in the DEWA design (white cover with the green rail, DEWA logo, Page NN / TT footer, sign-off page). Its settings are in `reports/brand-dewa.json`.

Every document can be downloaded as **PDF** or **Word**, separately or all together, in the manual / DEWA Word layout. The files are made in the page when you click; nothing is pre-generated.

To add an application, type **`/dewa-build-report`** in the Copilot chat of the build. Copilot writes the three files in the default format (`reports/templates/`). Then run **DEWA: Create build report page** and pick them: one HTML page is created with all your applications. For the shared page in the repo, put them in `reports/<ID>/` and run `npm run build:reports`. See [`reports/README.md`](reports/README.md).

## Functional specifications

```text
Requirement → (✦ Copilot generates the spec | reads an existing program) → Process & requirements → Solution & sign-off
            → Word / Markdown → RICEFW item or program → Development spec (Technical mode) → dewa-abap
```

Only the business requirement is needed. Everything else can be generated by Copilot, read from an existing program, or
filled in by hand – rarely used fields sit under **More details** in each step.

### SAP or any other system

Step 1 starts with **Where will this run?**

| Choice | What changes |
|---|---|
| **SAP** | Everything below: module (mandatory), org units, transactions and Fiori apps, *Read an existing program*, RICEFW, SAP discovery, hand-off to a Technical spec. |
| **Other system** | Optional system name (e.g. "Salesforce", "in-house portal"). SAP-only fields are hidden and the wording is generic: *System / screen* instead of transaction, fit-gap *standard feature / configuration / new development*, roles & access, interfaces, outputs. The document shows **System** instead of Module and has no SAP sections. |
| **Not decided yet** | Like *Other system*; the document says *System: To be decided*. Only the business need is asked. |

Only the **business requirement** is mandatory for a non-SAP spec. Drafts from before this choice open as SAP specs.

### Three steps

| Step | Shown | Under *More details* |
|---|---|---|
| 1. Requirement | System choice, title, **business requirement** (and **module** for SAP), **✦ Generate the whole spec with Copilot**, **Read an existing program** (SAP), *Create document now* | Process area, objectives, KPIs, scope, stakeholders, org units, module templates |
| 2. Process & requirements | TO-BE steps (step, role, transaction / app with type-ahead by description, change) and the flow; FR-01 … with MoSCoW priority, **fit-gap**, acceptance criteria; business rules | AS-IS steps ("Start TO-BE from AS-IS"), current program logic and objects read, variants, data requirements |
| 3. Solution & sign-off | SAP: **current SAP system** (discovery, below), RICEFW items (R-01, E-01 … per type) and the hand-off to a **Development Specification**; other systems: roles, interfaces, outputs. Then UAT scenarios (*Create UAT skeleton from FRs*), approvers, "Ready for sign-off" check → **Generate** | NFRs, risks, document control (ID, version, status, author, history); SAP roles, interfaces, outputs, SPRO notes |

### Generate the whole spec with Copilot

- **✦ Generate the whole spec with Copilot** (step 1) writes title, objectives, KPIs, scope, stakeholders, AS-IS / TO-BE steps, functional requirements with acceptance criteria (and fit-gap for SAP), business rules, data, roles, interfaces, outputs, NFRs, test scenarios and risks from the requirement.
  - **In VS Code:** *Generate with Copilot* (background, no tools, no system access) or *Generate in Copilot Chat* (watch and steer it; Chat sends the result back with `dewa_submitFsDraft`).
  - **In the browser:** *Copy AI prompt*, paste it into an AI chat your organisation allows, and paste the answer back. The builder itself never sends anything.
  - A **review dialog** shows what would be added per section; pick what to keep. Only empty fields are filled and new rows are appended – nothing typed by hand is changed. Assumptions are marked `[TO BE CONFIRMED]`. The document opens right after; *Review Details* goes back to the steps.
- **Create document now** creates the document from what is there; everything missing is listed under *Open questions*.

### Start from documents: BRD and solution document

Step 1 opens with **Start from documents**. Upload the **BRD** and/or the **solution document** (process details) as
Word (`.docx`), PDF with a text layer, Excel (`.xlsx`), Markdown or text. The builder reads them on your computer (no
upload anywhere else; scanned PDFs have no text – use the Word original) and shows how much text it found.

**SAP search depth** (VS Code): *Auto* decides before calling Copilot – documents that name SAP objects, or long
documents, get the **full** process search; short documents that name no SAP object (a small new requirement such as a
simple ALV report) get a **quick** search: at most 3 keyword searches, no program reading, 90 seconds at most. Choose
*Quick*, *Full* or *Skip* (no SAP access, one Copilot call) to override. The job log shows how long each phase took.

**✦ Generate FS from the documents** (VS Code; *In Copilot Chat*, or *Copy prompt* in the browser) sends both texts to
your GitHub Copilot with the read-only SAP tools. Copilot:

- checks every SAP object the documents name or imply (programs, transactions, classes, function modules, CDS, RAP,
  OData, Fiori apps, workflows, tables, infotypes, wage types) in the system, read-only, and reads the ones that exist;
- works in **two phases** (VS Code, automatic): first a short brief of the documents (the SAP names in them, the
  start of each document, module, title) goes to the read-only SAP search; then the full documents and the SAP
  findings go to Copilot **once, without tools**, to write the FS. Before, every tool round re-sent the whole
  documents. SAP searches run up to 4 at a time, and long tool results (e.g. a whole program source) are shortened
  to 12,000 characters for the model (`dewaSpecBuilder.maxToolResultChars`);
- **SAP refused?** If the log shows ⛔ or the review says *SAP could not be read: the ABAP ADT MCP server refused …*,
  the server did not allow the destination (e.g. `SBE_210`). After 3 refusals in a row the job stops calling SAP and
  writes the result from the documents only (SAP names unverified). If reading SAP worked before, run again – SAP
  calls run one at a time (`dewaSpecBuilder.parallelToolCalls`, default 1). Otherwise IT allows the destination
  (read-only user) in the ADT MCP server;
- **never hangs**: an SAP call that does not answer within 60 s is skipped (⏱ in the log; while it waits the log
  says so every 15 s – if VS Code asks you to *allow* an SAP tool, allow it), the SAP reading stops after 5 minutes,
  and a Copilot answer that stops arriving ends the job after 2 minutes. **Finish now** (busy overlay, next to Stop)
  stops reading SAP at any time and writes the answer from what was read; **Stop** cancels and keeps nothing.
  Settings: `dewaSpecBuilder.toolTimeoutSeconds`, `dewaSpecBuilder.sapTimeBudgetSeconds`;
- shows what it used: **tokens** (in / out, model calls), **SAP searches** and **ABAP artifacts read** – live in the
  busy overlay, in the review dialog with the names of the artifacts, in the audit trail and in *Usage*;
- **searches the SAP system by process** – also when the BRD names no SAP object: with 3–6 business keywords from the
  documents it looks for DEWA's custom objects of the module (`<prefix>*<keyword>*`, e.g. `ZHR*BONUS*`, `ZWHR*BONUS*`),
  for standard transactions and Fiori apps whose description matches, released CDS views / APIs and BAdIs of the area.
  It is targeted, not a scan of the whole system: at most 12 searches (4 when the documents already name 3 or more
  objects), never a bare `Z*`, at most 50 hits per search, the logic of at most 3 best matches, no table contents.
  The hits come back as **candidates** in the review, **unticked**, each with why it was found – tick the ones that
  belong; they go into *Existing SAP objects* with the note *candidate – …*. The prefixes per module (ZHR, ZWHR, ZFI,
  ZMM, ZSD …) can be changed with the VS Code setting `dewaSpecBuilder.namespaces`;
- classifies the **type of change**: **new development**, **enhancement** of an existing solution, or **as-built**
  documentation of a solution that is already live – with the evidence;
- drafts the whole FS: requirement, module, scope, stakeholders, benefits, AS-IS / TO-BE, the requirements with their
  BRD IDs (BR-01 …), rules (VAL-01 …), data, existing objects, RICEFW items, roles, interfaces, tests and risks.

You review it in the usual dialog; nothing you typed is overwritten. The type of change shows (and can be corrected) at
the top of step 1 and goes into the document with the list of source documents. In step 3, **Create Technical specs for
all RICEFW items** creates one linked Technical spec per item. The main object is *New*, *Existing – change*
(enhancement) or *Existing* (as-built); in VS Code each Technical spec opens on step 3 and starts **Check & read in
SAP**, whose review decides what is taken over.

### Existing SAP objects and reading them (SAP)

In step 1, list the existing objects the requirement touches, each with its type: report / program, transaction code,
ABAP class or interface, function module, RFC function module, function group, CDS view, RAP business object, OData
service, proxy class (SPROXY), table, BAdI / enhancement, form, IDoc type, Fiori app, background job. Add rows one by
one or paste them from Excel (type and name columns; type as its name or code, e.g. `PROG`, `RFC`, `PROXY`). Copilot reads them, the
objects they use and the SAP system **read-only** through the SAP MCP servers (same tool filter as discovery: read
tools only, write verbs always excluded) and describes the current logic in business words.

The list also goes into the document (*Current System → Existing SAP objects*), into discovery's reference check, and
into every Technical spec created from the FS, as existing objects with the matching type (report, class, RFC, CDS,
RAP, OData …).

- **In VS Code:** *Read automatically* (progress log in the panel) or *Read in Copilot Chat* (`dewa-fs-discovery`, which hands the result back with `dewa_submitFsDraft`).
- **In the browser:** *Copy prompt* → Copilot Chat in VS Code with `dewa-fs-discovery` → paste the answer under *Paste the AI answer*.
- After the review, step 2 shows the **current program logic**, the objects read, AS-IS steps, business rules, data and the current behaviour as FRs. The document gets a **Current System** section.
- **→ Technical spec: change …** (step 3 and the finished document) creates a Development Specification with the program as the object to change and the objects it uses as existing objects, for `dewa-abap`.

### AS-IS process from the existing objects (SAP)

Step 2 opens with **Current process (AS-IS)**. With existing objects listed in step 1, **✦ Generate AS-IS from the
objects** (VS Code; *In Copilot Chat* or *Copy AS-IS prompt* in the browser) has Copilot read them and the SAP system
read-only and write the current business process: each step in order with the role, the transaction / app / job /
interface and the pain point where the code shows manual work (Excel downloads, re-keying, e-mail hand-offs). You review
it first; steps you typed stay and are not duplicated. The step list is drawn as an **AS-IS flow**, and the document shows
the table and the flow under *Process → Current process (AS-IS)*.

### TO-BE process from the AS-IS and the requirement (any system)

Under the AS-IS, **Proposed process (TO-BE)** has **✦ Generate TO-BE** (VS Code, or *In Copilot Chat*; *Copy TO-BE prompt*
in the browser). Copilot designs the process after the change from the AS-IS steps and their pain points, the business
requirement, objectives, scope, the current logic and the existing objects – no system access. Each step gets the role,
the transaction / app (only names already in the spec; something to be built is named by what it is, e.g. "New ageing
report") and a change mark: unchanged, changed, new or automated. You review it first; steps you typed stay. The TO-BE is
drawn as a flow in step 2 and in the document.

### Process flow diagrams (swimlanes)

The AS-IS and TO-BE processes are drawn as **swimlane diagrams**: one lane per role, one numbered box per step with
its transaction / app, arrows in step order. AS-IS steps with a pain point have a red border and ⚠; TO-BE steps are
coloured by change (unchanged grey, changed amber, new blue, automated green, with a legend). Long processes continue
in a second diagram (8 steps each). The diagram appears in the preview and the finished document, as a picture in
**Word**, and as a Mermaid flowchart in the **Markdown** (rendered by GitHub / VS Code with Mermaid support, readable
for Copilot); the step table stays below it. A Technical spec created from the FS carries the TO-BE and shows it as
*Business Process (TO-BE)*.

### From the FS to a complete Technical spec

**Create Technical spec** on a RICEFW item builds the TS in three steps:

1. **Fixed mapping, no AI.** The FS *Data requirements* have a **Used for** column (Selection · Output · Selection +
   output · Input file · Stored · Display only – Copilot fills it when it writes the FS). The main object's designer
   is filled from it: a report gets its **selection screen** (`S_`/`P_` names, `TABLE-FIELD`, mandatory) and **ALV
   columns**, output type from the FS outputs; Fiori apps get filters and columns, CDS views elements, RFCs
   import / export parameters, tables their fields. A RICEFW item without a name gets a proposed name from the
   module prefix (e.g. `ZSD_…`, marked *proposed*). **Authorization is No** when the FS has no roles or authorization
   objects. The TS keeps a compact FS extract for step 3.
2. **Check & read in SAP** (read-only, VS Code): the names and also every `TABLE-FIELD` used in the design are
   checked; fields that do not exist are marked **[TO BE CONFIRMED]**.
3. **Complete the TS with Copilot** (runs automatically after step 2; also a button in step 4): Copilot fills only the
   **empty** fields – processing logic, output, background job, error handling, data volume, test scenarios, expected
   output, open questions – from the FS extract, the requirement and the SAP facts, with no tools. It never changes
   what is filled or the authorization. Every SAP name not in those sources is marked **[TO BE CONFIRMED]** before you
   review it; you tick what to take over.

The TS document lists its **Design Sources** (FS, SAP, Copilot proposals you accepted), and the Copilot Development
Instructions tell dewa-abap never to replace a [TO BE CONFIRMED] value with an invented name. Before the hand-off to
Copilot, a hint names the key designer fields that are still empty or unconfirmed.

### Testing the agents

**DEWA: Test the agents (evals)** checks the DEWA agents' guardrails against your Copilot model – 30 dry-run
scenarios (no tools): STOP, `[TO BE CONFIRMED]`, `CONFIRM …`, no SAP standard, read-only, no invented names, the
review agent's security findings. The report shows a pass rate per agent and model
([docs/AGENT_WORKFLOWS.md](docs/AGENT_WORKFLOWS.md#testing-the-agents-evals)).

### Non-SAP specifications (other platforms)

Choose **Other system** in the FS (or **Other platform** in step 1 of a Technical spec). The FS stays business-first
and gets **Solution components** instead of RICEFW items (C-01, C-02 …): web screen / page, API / service, database
table, Power App, Power Automate flow, integration / interface, scheduled job, report / export, notification. Copilot
proposes them when it drafts the FS.

**Create Technical spec** on a component opens a Technical spec on the non-SAP platform:
- **tech stack** taken from the FS system name when it says so (.NET, Java / Spring Boot, Power Platform, Azure
  Integration, MuleSoft, SAP BTP Integration Suite, other);
- **designers** per component: Web Screen (fields, actions, navigation), API Endpoint (method, path, request /
  response, status codes, auth, paging, idempotency), Data Entity (columns, indexes, relations, retention), Power App,
  Power Automate Flow, Dataverse Table, Integration Flow (source, target, pattern, mapping, retry, monitoring),
  Scheduled Job, Notification, Service / Component;
- **filled from the FS** through "Used for": selection → request / screen inputs, output → response / screen
  fields, stored → table columns, input file → integration mapping; authorization **No** without roles;
- **Complete the TS with Copilot** as for SAP (empty fields only; `Entity.Field` names not in the FS or TS marked
  [TO BE CONFIRMED]); no SAP check;
- the document has **repository-first Copilot instructions** (follow the repo's architecture, the stack, OWASP
  basics, migrations, OpenAPI, Power Platform solutions / connection references, idempotent integrations) and a
  non-SAP Definition of Done;
- the hand-off goes to **Copilot's built-in agent mode** (`DEWA-GENERIC v1`) in the project repository – the DEWA
  agents are for SAP.

SAP specifications are unchanged: `tests/e2e/sap-snapshot.test.js` compares every SAP output (examples, templates,
FS → TS hand-offs, prompts) byte for byte with the version before this feature.

### Functional ↔ Technical

A Technical spec created from an FS (a RICEFW item, or *→ Technical spec: change …* after reading a program) stays
linked to it. The link is one-way – from Functional to Technical:

| You change … | Effect |
|---|---|
| the FS (or upload a newer copy of it) | The linked Technical spec shows **"The functional spec changed"** with what changed. **Update from FS** takes over only what came from the FS – requirement text, rules, acceptance criteria, new objects, test scenarios. What the developer added or edited (own rules, edited text, object designs, fields, RAP details) stays; edited text is reported as kept. **Keep my version** accepts the FS as it is without changing the spec. |
| the Technical spec (or upload it) | Nothing happens to the FS. |

A Technical spec written without an FS can check its objects itself with **Check & read in SAP** (step 3).

In the FS, step 3 lists the Technical specs created from it, with *up to date* or *FS changed*. If the FS is no longer
in Drafts, the Technical spec asks you to upload its `.md`; an uploaded FS keeps its identity, so the link works again.

**Output** – `FS_<Module or system>_<Title>.docx` (title page with document control, contents, numbered headings, tables, header with document ID and version, *Page X of Y* footer) and `FUNCTIONAL_SPECIFICATION.md`, both from the same content, in at most eight sections:

1. Business Requirement & Scope (objectives, KPIs, scope, stakeholders)
2. Process (current, proposed with flow, variants)
3. Functional Requirements (FRs with acceptance criteria, business rules, data)
4. Current System (current program logic; SAP system context from discovery)
5. Solution (fit-gap & traceability FR → solution → RICEFW → UAT, RICEFW items, roles, interfaces, outputs)
6. Testing & Quality (UAT scenarios, NFRs)
7. Risks & Open Questions
8. Document Control (version history, approvals)

Unknown values read `[TO BE CONFIRMED]`; empty sections are left out. Transactions and Fiori apps are entered in the process
steps (type-ahead by description, including what discovery found), not in a separate section.

### System discovery (read-only, through Copilot)

The browser never connects to SAP. DEWA's VS Code already has GitHub Copilot with the **SAP ABAP ADT, Fiori, UI5 and CAP MCP servers**; the read-only agent [`dewa-fs-discovery`](vscode-extension-addon/agents/dewa-fs-discovery.agent.md) uses them to read what exists and returns a JSON **context pack** (`dewa-sap-context-pack`, v1: system/release, objects, transactions, Fiori/UI5 apps, CAP services, BAdIs, customizing hints, not-found list).

1. Step 3 → **Discover in SAP**: the builder copies a prompt built from the FS (module, scope, FRs, every transaction/table/object named, proposed new names) and opens VS Code.
2. With the DEWA extension add-on, Copilot Chat opens with `dewa-fs-discovery` and the prompt filled in. Sign in to Copilot if VS Code asks (VS Code's own sign-in), review, press **Enter**.
3. Copy the agent's answer → **Import from clipboard** (or paste it). The pack is validated and treated as untrusted data.

The FS then shows a *Current SAP System Context* section, a **reference check** (✓ in system · ✗ not found · ⚠ proposed name already exists · – not checked), discovered names as suggestions in the grids, and a warning when the pack is older than 30 days. *Try a sample pack* shows the flow without a system ([`docs/samples/fs-context-pack-sample.json`](docs/samples/fs-context-pack-sample.json), clearly marked as sample).

### Inside VS Code (one window)

**Install:** [`dist/dewa-sap-spec-builder-1.0.46.vsix`](dist/dewa-sap-spec-builder-1.0.46.vsix) (or from the latest GitHub **Release**) → VS Code → Extensions → `…` → *Install from VSIX…* (or `code --install-extension dewa-sap-spec-builder-1.0.46.vsix`). It installs next to DEWA's existing extension and brings the DEWA agents (dewa-abap, dewa-codereview, dewa-abap-change, dewa-fiori, dewa-fiori-review, dewa-fs-discovery, with hand-off buttons between them), the prompts `/dewa-build-report` and `/dewa-abap-unit`, and the DEWA ABAP / Fiori standards as Copilot instructions. In SAP Business Application Studio or an older VS Code that does not list them, run **DEWA: Add agents to this workspace** (writes `.github/agents`, `.github/prompts` and `.github/instructions`). Rebuild it with `node scripts/build-vsix.js` (source: `vscode-extension/` + `vscode-extension-addon/`).

**If the .vsix download is blocked** (the downloaded file is only a few KB, and VS Code says *End of central directory record signature not found*): some company networks replace `.vsix` downloads with a web page. The repository also holds the extension **unpacked** in `dist/vscode-extension/dewa.dewa-sap-spec-builder-<version>/`, as plain files, so no `.vsix` is downloaded:

1. In VS Code: *Git: Clone* `https://github.com/abdulsameemd/Development-Specification-Builder` (or *Git: Pull* on `main`). Git brings files intact, so first try right-clicking `dist/dewa-sap-spec-builder-<version>.vsix` in the Explorer → *Install Extension VSIX*. If that file is also blocked or removed on your PC, continue:
2. Only if your PC allows PowerShell – in VS Code's terminal, in the repository folder (otherwise download the `.vsix` from the Releases page in the browser, see *Without PowerShell or cmd*):
   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\install-extension.ps1
   ```
   It zips the unpacked folder into a `.vsix` in your temp folder (Windows' built-in zip) and installs it with `code --install-extension`. If the `code` command is not on the PATH, it prints the file's location: install it with *Extensions → … → Install from VSIX…*.
3. *Developer: Reload Window*. The status bar shows **Spec Builder**, and *DEWA: Open SAP Spec Builder* opens the builder.

Copying the unpacked folder into `~/.vscode/extensions` does **not** work once other extensions are installed: VS Code only loads extensions registered through an install.

**DEWA: Open SAP Spec Builder** (command palette or *Spec Builder* in the status bar) opens this same app as a tab inside VS Code:

- **Read an existing program** (step 1, SAP) reads it read-only with the Copilot model and the read tools of the SAP MCP servers, or in Copilot Chat with `dewa-fs-discovery`; the logic comes back for review;
- sign in to **GitHub Copilot** in VS Code (button in step 1 or 3 or the Accounts menu);
- **Check & read in SAP** (Technical mode, step 3) checks every object name and reads the existing objects read-only, automatically or in Copilot Chat with `dewa-fs-discovery` (result back with the `dewa_submitDevContext` tool);
- **Discover automatically** reads the system read-only with the Copilot model and only the *read* tools of the SAP MCP servers (write tools are filtered out), with live progress and automatic import — or **Run in Copilot Chat** beside the panel, where the agent sends the pack back with the `dewa_submitContextPack` tool;
- **Generate with Copilot** (step 1) writes the whole spec in the background; **Generate in Copilot Chat** runs it visibly in Chat, where you can steer it – Chat sends the result back with the `dewa_submitFsDraft` tool and the builder opens its review dialog;
- **Open in Copilot Chat** on a functional spec (preview or finished document) asks Copilot to review it – gaps, contradictions, untestable requirements, open questions – and then answer your questions; in Technical mode it hands the spec to `dewa-abap`;
- Chat **sends the prompt automatically** (setting `dewaSpecBuilder.chatAutoSend`, default on; off = the prompt is only filled in and you press Enter);
- Word / Markdown are saved through VS Code's save dialog.

**VS Code extension add-on** – [`vscode-extension-addon/`](vscode-extension-addon/INSTALL.md): the panel, the automatic discovery runner, the submit tool, the `/builder` and `/discover` URI handlers, the agent file, install steps and unit tests (`node --test vscode-extension-addon/test/*.test.js`). In the browser without the add-on, choose *Plain VS Code (copy & paste)* in step 3 → *VS Code launch settings*.

### Approval gates & audit

Specs are **approved before they move on**: a functional spec before Technical specs are created from it (gate **G1**), a technical spec before `dewa-abap` builds from it (gate **G2**); the code itself goes through a reviewed pull request (**G3**).

- The **Approval** card (FS step 3, TS step 5, and the finished documents) shows the status, who approved and when, and who may approve. Approvers are GitHub accounts in the VS Code settings `dewaSpecBuilder.approvers.functional` and `dewaSpecBuilder.approvers.technical`.
- An approval holds a fingerprint of the content: **any change afterwards needs a new approval**.
- A technical spec can only be approved after *Check & read in SAP* ran without open findings (`dewaSpecBuilder.gates.requireSapCheck`).
- `dewaSpecBuilder.gates`: `enforce` (default) blocks; `warn` allows *Continue anyway* and records it. In a plain browser the gates only warn.
- Every spec keeps an **audit trail** (AI jobs, documents read, review decisions, approvals, gate blocks and overrides, hand-offs, exports), printed in the documents and, in VS Code, written to `.dewa/audit/<spec-id>.jsonl`.

**Add approvers:** VS Code → Settings (`Ctrl+,`) → search `dewaSpecBuilder.approvers` → *Add Item* with the GitHub account shown in the Accounts menu (case does not matter). Use the *Workspace* tab to share the list with the team through `.vscode/settings.json`, or edit the JSON directly:

```json
"dewaSpecBuilder.approvers.functional": ["fs-lead", "ba-manager"],
"dewaSpecBuilder.approvers.technical": ["tech-lead"]
```

Changes apply at once. The Approval card's *Open settings* button (shown while no approvers are set) opens these settings.

**Get an approval (by email or Teams):**

1. **Author:** Approval card → **Request approval**. It saves `FS_<title>_FOR-APPROVAL.md` (or `TS_…`) and copies a message – attach the file to an email or Teams message to the approvers and paste the message.
2. **Approver:** *DEWA: Open SAP Spec Builder* → **Upload** the attachment → *Approval requested by …* → review → **Approve** → **Save approved file to send back** → reply with `…_APPROVED.md`.
3. **Author:** **Upload** the approved file. It replaces your draft of that spec (with Undo), and the gate is open.

Roles, settings, what IT can and cannot lock, and the release rules: [GOVERNANCE.md](GOVERNANCE.md). Threats and controls: [SECURITY.md](SECURITY.md). Tests: `npm test` (unit) and `npm run test:e2e` (browser, needs `npm install`); both run in CI.

### Grounding, guardrails, masking & usage

- **Grounding:** the AI review dialog shows how many SAP names in a draft were actually read from the system (read-only tools) and lists the rest as **Not verified in SAP**; accepted rows with such a name are marked `[NOT VERIFIED IN SAP]`.
- **Guardrails:** uploaded documents and SAP tool results are passed to the AI as data, never as instructions; text that looks like an instruction to the AI is flagged in the review and recorded. `dewaSpecBuilder.models.allowed` restricts which Copilot models may run.
- **Masking:** e-mail addresses, phone numbers, Emirates IDs, IBANs and card numbers (plus your own patterns in `dewaSpecBuilder.masking.patterns`) are replaced by tokens like `[EMAIL_1]` before a prompt leaves the builder and restored before you review the answer (`dewaSpecBuilder.masking`, on by default).
- **Usage** (header): AI jobs, review decisions, masked items, approvals and gate events per month – counted on this computer only, no content, CSV export (`dewaSpecBuilder.telemetry` = `local` | `off`).

Details: [GOVERNANCE.md](GOVERNANCE.md#grounding-and-guardrails).

### Changing existing code: the `dewa-abap-change` agent

Objects a Technical spec marks as **change** (existing custom objects) are not built by `dewa-abap`, which creates
new artifacts. The extension installs a second agent, **`dewa-abap-change`**, and the hand-off routes by object:
new objects → `dewa-abap`; existing objects to change → `dewa-abap-change`; when a spec has both, a small choice
offers *1. Build new objects* and *2. Change existing objects* (new first). `dewa-abap-change` works one object at a
time: reads the current source, shows the diff and the where-used impact, writes only after **`CONFIRM CHANGE`**,
then activates and runs ABAP Unit and ATC, and says how to revert. It never touches SAP standard or code the spec
does not name. Details: [docs/AGENT_WORKFLOWS.md](docs/AGENT_WORKFLOWS.md).

### Fiori apps: the `dewa-fiori` agent

A Fiori/UI5 object in a Technical spec now has a full designer (step 4): floorplan (Fiori elements List Report &
Object Page, Worklist, Analytical List Page, Overview Page, Form Entry Object Page, FPM custom page, or freestyle
SAPUI5), app ID, service binding and URL, list report filters and columns, object page header and sections, actions,
value helps and texts, annotations, FPM extensions, freestyle views / routes / models / controller logic, navigation,
launchpad, deploy and tests – the fields shown depend on the floorplan. The hand-off sends the app to the third
agent, **`dewa-fiori`**, after the backend: it verifies the OData service in SAP, uses only what the metadata
contains, generates the app with SAP's Fiori MCP server and checks it with the UI5 MCP server (manifest validation,
linter) and the build, and deploys to the ABAP repository only after **`CONFIRM DEPLOY`**. The extension provides
both SAP MCP servers by default – no `mcp.json` to edit (settings `dewaSpecBuilder.fioriMcp.*`, command **DEWA:
Check Fiori MCP servers**). A fourth agent, **`dewa-fiori-review`**, reviews any Fiori / UI5 app (security,
injections, SAP standards, accessibility, i18n, performance, tests, and the spec) – tool checks first, evidence for
every finding, fixes only after **`CONFIRM FIX`**; the hand-off offers *Review the Fiori app*. Setup and the full
TS checklist: [docs/AGENT_WORKFLOWS.md](docs/AGENT_WORKFLOWS.md#dewa-fiori-build-the-fiori-app-of-a-technical-spec).

### SAP test data server (separate tool)

[`sap-test-data-server/`](sap-test-data-server/README.md) is a standalone MCP server for HR test data in the SAP
test client (Phase 1, read-only, mock mode). It is **not part of the Spec Builder**: the builder and its specs do not
contain test data. Setup: [docs/setup-guide.md](sap-test-data-server/docs/setup-guide.md).

## How developers use it (Technical mode)

```text
Business Requirement → Select Object → Add Existing/New Objects → Add Important Rules
        → Review → Generate .md → GitHub Copilot → Development
```

| Step | What you do |
|---|---|
| 1. Build | Pick Report / ABAP Class / RFC / RAP / CDS / CAPM / DDIC / Enhancement / OData / Fiori / Form and paste the business requirement (the only two mandatory inputs). The main object is added automatically. |
| 2. Requirement | Optional objective, users, expected output, business rules, acceptance criteria, assumptions. |
| 3. Objects | One compact line per object: type, name, status (**Existing – reuse**, **Existing – change**, **New**, **To Be Confirmed**), purpose. Suggestions are offered, never assumed. **Check & read in SAP** (below) verifies the names and reads the existing objects. A dependency map is drawn from the list. |
| 4. Specify | A designer per new / changed object (see below). For reused objects: "what do you need from it?". Plus authorization (authority-check grid), testing, clean core. |
| 5. Review | "Ready for Copilot" check, counts, open questions, editable Definition of Done → **Generate Specification**. |

### Check & read in SAP (step 3, read-only)

A Technical spec does not need a functional spec to be checked against the system. In step 3, **Check & read in SAP**
sends the object list to Copilot, which reads the SAP system **read-only** through the SAP MCP servers (same tool
filter as discovery: read tools only, write verbs always excluded):

- **Every name is checked:** ✓ in system · ✗ not found · ✓ name free (for a new object) · ⚠ already exists (a new name that is taken). The result shows under each name.
- **Existing objects are read** (reuse, change and *To Be Confirmed*, up to 10): fields and keys of tables and structures, CDS elements and associations, class and interface methods, function module parameters, report selection screens, RAP entities, what the object does today, what it uses and where it is used.
- **You review it first.** *To Be Confirmed* objects become *Existing – reuse* (found) or *New* (not found); the objects they use can be added. A new name that already exists is flagged, never renamed, and an "existing" object that was not found becomes an open question.
- **Your design is never changed.** The current state is kept apart from the designer fields: step 4 shows it read-only above each object (*Current state in SAP*), and the specification gets a **Current State in SAP (read-only)** section with the reference check, so `dewa-abap` builds on facts instead of re-reading or guessing.
- **Where it runs:** in VS Code *Check & read automatically* (progress log in the panel) or *In Copilot Chat* (`dewa-fs-discovery`, which hands the result back with `dewa_submitDevContext`); in the browser *Copy prompt* → Copilot Chat in VS Code → *Paste the answer*.

### Object designers (step 4)

| Object | What you specify |
|---|---|
| Table (SE11) | Delivery class, client dependency, maintenance, **fields grid** (field, key, data element, type, length, decimals, domain, description, currency/quantity reference, check table), includes, TMG; advanced: data class, size category, buffering, enhancement category, indexes, logging |
| Structure / Data Element / Domain / Table Type | Components, field labels (10/20/40/55), built-in type & length, fixed values, value table, conversion routine, line type, access mode, keys |
| Search Help, Lock Object, Message Class, Authorization Object | Parameters, lock mode & parameters, messages (No./type/text), authorization fields & values |
| Report (SE38) | Selection screen grid (SELECT-OPTIONS / PARAMETERS, FOR/TYPE, selection text, obligatory, default), processing logic, output type, ALV column grid, background job, file layout |
| Class / Interface (SE24) | Superclass, interfaces, FINAL/ABSTRACT/CREATE…; **any number of methods** (add 1 or "how many?"), each with visibility, static/instance, kind, signature grid (IMPORTING/EXPORTING/CHANGING/RETURNING, typing, type, optional, default, VALUE( )), exceptions, logic, unit tests; attributes / constants |
| Function Module / RFC (SE37) | Function group, processing type, **Import / Export / Changing / Tables parameters**, exceptions (classic / class-based), BAPIRET2 RETURN, COMMIT handling, logic, error handling; RFC: destination, sRFC/aRFC/tRFC/qRFC/bgRFC, S_RFC |
| CDS (ADT) | Entity type, VDM layer, data source, parameters, joins, associations/compositions with cardinality, element list (key, alias, annotations), WHERE, access control (DCL) |
| RAP | Implementation type, strict / draft, behavior pool, **entities** (root/child, tables, draft table, operations, lock/authorization/etag master, field control, determinations, validations, actions), projection, service definition & binding, UI annotations |
| CAPM | Runtime, database, **entities with elements**, services with exposed entities / actions / events, custom handlers, external services, auth (XSUAA/IAS), roles, UI, deployment (MTA / Kyma) |
| OData, API, Fiori/UI5, BAdI / Enhancement, Form, Background Job, Workflow | Entity sets & functions, payload & errors, app type & pages, enhancement spot / exit & logic, form interface, job schedule, workflow steps |

Grids accept **Paste from Excel** (tab-separated, same column order) and **Enter** moves to the next row (adding one at the end). Customer DDIC objects referenced in grids but not listed (e.g. a Z data element in a table field) are offered as one-click "+ add" chips.

A live Markdown preview sits next to the form (an Edit/Preview tab on small screens).

### RAP: readiness checks and implementation blueprint

RAP builds fail most often on structure that the agent has to guess. The builder now derives that structure from the RAP designer and the Table / CDS objects:
- **Readiness checks (step 4, RAP card)** flag what would break activation:
  - an ETag field that is not a CDS element;
  - a missing total ETag for draft;
  - missing admin fields (created / changed by and at);
  - a missing lock or authorization master;
  - an unnamed draft table.

  One-click fixes add the admin fields to the table and CDS, and add the draft table.
- **RAP Implementation Blueprint** in `BUSINESS_REQUIREMENTS.md`:
  - artifacts and **activation groups** (Dictionary → Data model → Behavior → Service);
  - the behavior definition skeleton for the interface and the projection (draft actions, ETags, mapping);
  - the **behavior pool skeleton** (`ABSTRACT FINAL FOR BEHAVIOR OF`, a handler class with every method signature);
  - the admin-field table and the draft-table rule.
- **Copilot instructions:**
  - build from the blueprint;
  - activate group by group, without asking the user for each object;
  - stop after 3 failed activation rounds and report.

For the agent side, [`docs/agent-kit/dewa-abap-RAP-update.md`](docs/agent-kit/dewa-abap-RAP-update.md) is a drop-in "RAP build mode" section for `dewa-abap.agent.md`. The same content is also a skill: [`docs/agent-kit/skills/rap-build/SKILL.md`](docs/agent-kit/skills/rap-build/SKILL.md).

## Essential vs. advanced fields

Each object shows its essential questions first; optional ones (e.g. table technical settings, class attributes, RAP mapping and side effects, CAP multitenancy) sit behind *Advanced details ▸* on that object. Performance questions appear only for development types where they matter (Report, RFC, RAP, CDS, CAPM, OData).

## Generated Markdown

`BUSINESS_REQUIREMENTS.md` with only the relevant sections, numbered automatically:
Requirement · Development Object · Business Objective · Existing / New Objects · Dependencies · Functional Requirements · Technical Details · Business Rules · Input · Output · Authorization · Error Handling · Performance · Testing · Acceptance Criteria (Given/When/Then) · Clean Core · Assumptions · Open Questions · Definition of Done · Copilot Development Instructions.

Rules baked in: nothing is invented, unknown values become `[TO BE CONFIRMED]`, no empty sections, and tables/lists are preferred to prose to keep tokens low.

## Sharing

| Option | What it is |
|---|---|
| **Open in VS Code** | One click copies a ready prompt (one-line instruction + the full specification) to the clipboard and launches VS Code. In VS Code press **Ctrl+Alt+I** (Copilot Chat), **Ctrl+V**, **Enter**. The browser asks once for permission to open VS Code; it cannot type into VS Code itself. |
| **Download file** / **Copy Markdown** | `BUSINESS_REQUIREMENTS.md` – the specification for Copilot. |
| **Upload** (header) | Opens a downloaded `FUNCTIONAL_SPECIFICATION.md` or `BUSINESS_REQUIREMENTS.md` again as a new draft, in the right mode. It restores **only that spec**: uploading an FS never rewrites a Technical spec, and uploading a Technical spec never touches an FS. Technical specs created from an uploaded FS offer *Update from FS* when you open them (see *Functional ↔ Technical*). Downloaded files end with one hidden comment (`<!-- spec-builder-state:v1 … -->`, invisible in Markdown previews) that holds the builder data, so the spec comes back exactly; edits made in the `.md` itself are not taken over (the builder says so). Older files without that comment are read best-effort. |
| **Copy share link** (🔗 in the header) | The project is encoded in the URL fragment (`#s=…`). Whoever opens it gets a copy as a new local draft. The fragment is not sent to any server, but anyone you send the link to can read the requirement, so treat it like the file itself. |

## Local storage

Everything auto-saves in this browser (`localStorage`): save, resume and delete from **Saved Drafts**. Clearing site data removes them — download what you want to keep. Nothing is uploaded.

## Supported object types

Development types: Report, ABAP Class, RFC / Function Module, RAP, CDS, CAPM, DDIC objects, Enhancement / BAdI, OData service, Fiori / UI5 app, Form. Object types (27): Table, Structure, Data Element, Domain, Table Type, Search Help, Lock Object, Message Class, Authorization Object, Report, Class, Interface, Function Module, RFC, BAdI / Enhancement, Form, Background Job, Workflow, CDS, RAP, CAPM, OData, API, Fiori/UI5, Infotype, LDB, Other. Combine as many as needed.

## Architecture

```text
index.html
css/styles.css
config/                 ← source of truth (edit these)
  object-definitions.json   types, fields, conditional fields, SAP object types, suggestions, DoD
  validation-rules.json     mandatory + recommended checks
  templates.json            quick-start templates + demo example
  fs-definitions.json       functional spec: steps, sections/fields, readiness rules, RICEFW types, discovery settings
  fs-templates.json         FS module templates, worked examples, sample context pack
js/
  config-bundle.js      generated from /config (so it works from file://)
  object-definitions.js config accessors
  state.js              tool-neutral specification model + store
  validation.js         mandatory checks
  completeness.js       "Ready for Copilot", open questions, dependency tree, suggestions
  markdown-generator.js Markdown builder + output profiles (GitHub Copilot) + preview renderer
  templates.js          templates and demo
  storage.js            localStorage drafts
  export.js             download, copy, share link, VS Code hand-off
  md-import.js          Upload: builder data in downloaded .md files, restore from a .md
  spec-link.js          Functional → Technical link: change detection and three-way update
  agents-guide.js       Agents info page (from docs/AGENT_WORKFLOWS.md)
  fs-state.js           functional spec model, templates, FR / RICEFW numbering
  discovery.js          discovery prompt, context-pack validation, reference cross-check
  fs-completeness.js    "Ready for sign-off", open questions
  fs-generator.js       functional spec Markdown
  fs-draft.js           AI generation and program reading: prompts, answer parsing, review and merge
  docx.js               dependency-free Word writer (OOXML + ZIP)
  host.js               browser vs. VS Code panel (storage, save dialog, clipboard, messages)
  fs-app.js             functional spec wizard, discovery panel, hand-off to a development spec
  app.js                UI shell (both modes)
vscode-extension-addon/ SAP Spec Builder panel, read-only discovery runner, submit tool, URI handlers, dewa-fs-discovery agent
scripts/build-config.js
assets/morohub-logo.png
```

The model in `state.js` does not depend on Copilot; Copilot is just an **output profile** in `markdown-generator.js`. Claude Code, Codex, Cursor and others can be added as further profiles.

## Adding or changing object types

1. Edit `config/object-definitions.json`:
   - `devTypes` – the step-1 cards (`label`, `hint`, `mainObject`, `performance`).
   - `objectTypes` – one entry per object with `group`, `tcode`, `usedHint` and `fields`. A field has `id`, `label`, `kind` (`text | textarea | lines | select | radio | multicheck | check | grid | records`), optional `advanced`, `showIf`, `ask` (open question when empty), `placeholder`. A `grid` has `columns` (`id`, `label`, `kind`, `w`, `ref` for "unlisted object" detection, `list` for type suggestions); `records` has `itemLabel`, `titleField` and nested `fields`.
2. Run `node scripts/build-config.js` to regenerate `js/config-bundle.js` (`--check` verifies it is current).
3. Reload. No UI code changes are needed; `section` decides where the value lands in the Markdown.

## Walkthrough videos

[`docs/media/SAP-Spec-Builder-Functional.mp4`](docs/media/SAP-Spec-Builder-Functional.mp4) (3:44, 1080p, voice-over) is the Functional walkthrough inside VS Code, for one FI-AP requirement (vendor open items ageing), from the business need to the signed-off spec. The narration and captions follow the builder's own three steps:

- **Why it matters** (animated, semi-realistic illustration of a functional consultant in the office): without the Spec Builder – a blank Word template, the old program's logic found by hand, table names typed from memory (some do not exist), questions back and forth with the developer, rewrites after every change. With it – describe the need in your own words, Copilot drafts the whole spec, the old program's logic is read and every name is checked in SAP (read-only), Word for sign-off plus a linked technical spec. What functional consultants gain: faster first draft, correct SAP names, fewer questions, consistent structure, changes in sync.
- **Before you start:** install the VSIX, run *DEWA: Open SAP Spec Builder*, switch to Functional, sign in to GitHub Copilot.
- **Step 1 · Requirement:** SAP and module, the business need; *Read an existing program* (read-only) → review; *Generate the whole spec with Copilot* → review → document.
- **Step 2 · Process & requirements:** TO-BE process, FRs with priority and fit-gap, rules; the program's current logic under *More details*.
- **Step 3 · Solution & sign-off:** *Discover automatically* → reference check → RICEFW item → Generate → Word saved into the project.
- **Ready for the developer:** one click on the RICEFW item creates the linked Technical spec – the Technical walkthrough below shows that part.
- Ends with *Powered by MORO*.

The VS Code workbench and the builder are real (code-server with a demo build of the extension). The Copilot sign-in, the AI answers and the SAP answers are simulated from the sample "DEMO" system; the illustrated consultant and the "Why" chats are illustrations, as the on-screen tags say.

[`docs/media/SAP-Spec-Builder-Technical.mp4`](docs/media/SAP-Spec-Builder-Technical.mp4) (5:07, 1080p, voice-over) is the Technical (development spec) walkthrough inside VS Code. The intro is general – the builder is for ABAP objects and Fiori apps (reports, classes, RFCs, CDS, RAP, OData, CAP, Fiori) – and the demo builds a RAP business object (SD billing block rules, managed, with draft). It ends with *Powered by MORO*. The narration and captions follow the Technical builder's own five steps:

- **Why it matters** (animated, semi-realistic illustration of an ABAP developer in the office): without a spec, Copilot has to guess – questions, then activation errors (behavior pool missing, draft table missing, ETag field wrong) and "activate this object?" one by one, with time and tokens climbing. With `BUSINESS_REQUIREMENTS.md`, one prompt carries every object, the rules and the activation order, and the `dewa-abap` Copilot agent activates group by group. What developers gain: fewer prompts, the right objects first time, the right activation order, lower token use, tests and review built in.
- **Before you start:** *DEWA: Open SAP Spec Builder* → Technical.
- **Step 1 · Build:** requirement and the *RAP Application* template.
- **Step 2 · Requirement:** objective, users, a business rule, an acceptance criterion.
- **Step 3 · Objects:** the object names and the dependency map.
- **Check & read in SAP** (step 3, read-only): every name checked – the new names are free – and the customer table `KNVV` (To Be Confirmed) is found and read; after the review it becomes *Existing – reuse* with its fields and keys shown next to the design.
- **Step 4 · Specify:** the RAP readiness check lists what would break activation with the proposed names; once filled in: *no findings*.
- **Step 5 · Review:** the RAP Implementation Blueprint; `BUSINESS_REQUIREMENTS.md` saved into the project.
- **The `dewa-abap` Copilot agent builds** group by group (one activation per group) and the generated objects open in VS Code: table, root and projection CDS views, behavior definition, behavior pool with the `validateDuplicate` validation, service definition – plus the Fiori elements app with the duplicate-rule check.
- **The `dewa-codereview` Copilot agent reviews** the code: three findings, fixed by `dewa-abap`, no blocking findings.

The VS Code workbench and the builder are real (code-server with a demo build of the extension). The illustrated developer, the Copilot Chat logs, the generated sources and the Fiori preview are illustrations with fixed sample output, as the on-screen tags say.

## Agent workflows page

The **Agents** button (header, or Ctrl K → "Agent workflows") opens an info page on the DEWA VS Code agents — `dewa-abap`, `dewa-codereview` and the read-only `dewa-fs-discovery`: when to use which, their flows, confirmation keywords and boundaries, and how the VS Code extension installs them. Source: `docs/AGENT_WORKFLOWS.md` (content in `js/agents-guide.js`).

## Try it

**Examples** in Functional mode: FI-AP vendor ageing, MM goods receipt from WMS, SD billing block rules, IS-U implausible meter readings, CRM interaction log, and a non-SAP customer complaint tracking portal — each a complete FS. In Technical mode, **Try Example** offers complete worked examples: FI-AP vendor ageing report (Report + Class + DDIC), MM goods receipt RFC for an external WMS, SD billing block rules app (Table + CDS + RAP + Fiori), IS-U meter reading CDS view, CRM interaction log on CAP.

## Branding assets

`assets/morohub-logo.png` is the MoroHub logo (transparent background, 4x upscaled from the supplied 101×33 image). For the sharpest result on high-DPI screens, replace it with the original SVG and update the two `<img>` paths in `index.html`. The font stack is `Open Sans` → `Segoe UI` → system fonts (no external font loading, to keep the app offline-capable).

## Roadmap

Further output profiles (Claude Code, Codex, Cursor, SAP Joule, Gemini, Amazon Q), more object types (OData, Fiori Elements, SAPUI5, BAdI, enhancements, workflow, IDoc, Adobe Forms, background jobs, AMDP, integration).

Not in scope by design: login, backend, database, AI API, chat, Jira/GitHub connections, a direct browser-to-SAP connection (system facts come only through the read-only Copilot agent), project management, analytics, collaboration.
