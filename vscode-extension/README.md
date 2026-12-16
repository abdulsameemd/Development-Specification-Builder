# DEWA SAP Spec Builder

Write SAP **functional specifications** and **development specifications** inside VS Code. System facts come from the connected
SAP system, read **read-only** through GitHub Copilot and DEWA's SAP MCP servers (ABAP ADT, Fiori, UI5, CAP).

## Start

1. Run **DEWA: Open SAP Spec Builder**, from the command palette or the *Spec Builder* item in the status bar. The builder opens as a tab.
2. **Sign in to GitHub Copilot.** Use the button in step 1 or 3 of a functional spec, or VS Code's Accounts menu. VS Code handles the sign-in; the builder only shows the account name.
3. **Functional**: describe the requirement. In step 1, **Generate with Copilot** (or **Generate in Copilot Chat**) writes the whole spec for your review, and **Read automatically** / **Read in Copilot Chat** reads an existing program read-only and brings its logic into the spec. In step 3, pick one way to read the system:
   - **Discover automatically** reads the SAP system with the Copilot model and only the read tools of the SAP MCP servers. Progress is shown in the panel and the result is imported automatically.
   - **Run in Copilot Chat** opens Copilot Chat beside the panel with the `dewa-fs-discovery` agent and sends the prompt. The agent sends the result back to the builder.
4. **Generate**: download **Word** or Markdown. Both are saved through a VS Code save dialog. **Open in Copilot Chat** asks Copilot to review the FS and answer your questions about it.
5. **Technical**: use **Open in Copilot Chat** to hand a development spec to `dewa-abap`. You can also hand any RICEFW item from the FS straight to the Technical mode.

The first automatic discovery asks you to allow this extension to use the Copilot language model.

## Read-only

- **Automatic discovery** may only use tools whose names match `dewaSpecBuilder.discoveryTools`. Any tool with a write verb in its name is always excluded: create, update, delete, change, activate, lock, transport, release, run and the like. Calls to tools that were not offered are refused.
- **The `dewa-fs-discovery` agent** comes with the extension (with dewa-abap, dewa-abap-change, dewa-codereview, dewa-fiori, dewa-fiori-review and the `/dewa-build-report` prompt). It reads metadata only and never changes anything.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `dewaSpecBuilder.discoveryTools` | `*abap*`, `*adt*`, `*fiori*`, `*ui5*`, `*cap*` | Tool-name patterns of your SAP MCP servers that automatic discovery may use |
| `dewaSpecBuilder.maxToolRounds` | `25` | Maximum tool-calling rounds per automatic discovery |
| `dewaSpecBuilder.model` | *(empty)* | Copilot model for automatic discovery, e.g. `claude-sonnet` or `gpt-5`. Empty: the strongest available model; Haiku, mini or flash only if nothing else is available |
| `dewaSpecBuilder.updates.checkOnStartup` | `true` | Once a day, look for a newer release on GitHub and offer to install it (only when you are already signed in to GitHub in VS Code) |
| `dewaSpecBuilder.chatAutoSend` | `true` | Copilot Chat sends the prompt right away when a builder button opens it. Off: the prompt is only filled in and you press Enter |

If the log reports *No read tools of the SAP MCP servers are available*, follow these steps:
1. Check that the MCP servers are running (*MCP: List Servers*).
2. Set `dewaSpecBuilder.discoveryTools` to match their tool names.

Until then, use **Run in Copilot Chat**. To change the `tools:` line of `dewa-fs-discovery.agent.md` to your server names, run **DEWA: Add agents to this workspace** and edit the copy in `.github/agents/`.

## Commands

- **DEWA: Open SAP Spec Builder**
- **DEWA: Check for updates** (installs the latest GitHub release – no git, PowerShell or cmd needed; signs in with your GitHub account in VS Code)
- **DEWA: Add agents to this workspace** (`.github/agents`, `.github/prompts`, `.github/instructions` – for SAP BAS or a VS Code that does not list the agents)

## What comes with the extension

- **Agents** with hand-off buttons: dewa-abap / dewa-abap-change → dewa-codereview → `/dewa-build-report`, and dewa-fiori → dewa-fiori-review → `/dewa-build-report`.
- **Prompts:** `/dewa-build-report` (build report files) and `/dewa-abap-unit` (ABAP Unit tests for an existing custom class; writes only after `CONFIRM TESTS`, never changes productive code).
- **Instructions:** the DEWA ABAP / CDS and Fiori / UI5 standards, applied by Copilot in every chat on those files.

## Agents not in the Copilot Chat list?

The extension declares its agents in its manifest (`chatAgents`, `chatPromptFiles`): in a current VS Code they appear in
the Copilot Chat agent list (open Chat, pick the agent in the agent dropdown) and `/dewa-build-report` as a slash command,
in every profile and in remote windows. If they do not show:
1. **Developer: Reload Window** after installing or updating the `.vsix`.
2. Check that GitHub Copilot Chat is installed and signed in.
3. **SAP Business Application Studio, or an older VS Code** that does not read agents from extensions: run
   **DEWA: Add agents to this workspace**. It writes them to `.github/agents/` and `.github/prompts/` of the open folder,
   where Copilot reads workspace agents. A copy you edited there is replaced only after you confirm.

## Links from the browser version

- `vscode://dewa.dewa-sap-spec-builder/builder` opens the builder tab.
- `vscode://dewa.dewa-sap-spec-builder/discover?src=clipboard&v=1` opens Copilot Chat with the discovery prompt from the clipboard.

## Privacy

Specifications and drafts stay on your machine in VS Code's extension storage. The extension adds no backend of its own and does no telemetry. The SAP system is reached only through the MCP servers you have configured, via GitHub Copilot.
