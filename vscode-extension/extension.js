'use strict';
/* DEWA SAP Spec Builder – standalone VS Code extension.
   Built by scripts/build-vsix.js from vscode-extension-addon/ (src/, agents/) and the builder's dist file (media/). */
const vscode = require('vscode');
const specBuilder = require('./src/index');
const agentInstaller = require('./src/agentInstaller');
const fioriMcp = require('./src/fioriMcp');
const agentEvals = require('./src/agentEvals');
const buildReport = require('./src/buildReportCommand');
const updater = require('./src/updater');

/* The agents are declared in the manifest (contributes.chatAgents / chatPromptFiles), so Copilot lists them without
   copying anything. This command is the fallback for hosts that do not read extension agents (older VS Code, SAP
   Business Application Studio): it writes them to .github/agents and .github/prompts of the open folder. */
async function addAgentsToWorkspace(context) {
  try {
    const folders = vscode.workspace.workspaceFolders || [];
    if (!folders.length) { vscode.window.showWarningMessage('Open a folder first: the DEWA agents are written to its .github/agents and .github/prompts.'); return; }
    let folder = folders[0];
    if (folders.length > 1) {
      const pick = await vscode.window.showQuickPick(folders.map(function (f) { return { label: f.name, description: f.uri.fsPath, folder: f }; }), { placeHolder: 'Workspace folder for the DEWA agents' });
      if (!pick) return;
      folder = pick.folder;
    }
    const all = await agentInstaller.addToWorkspace(vscode, context, folder.uri.fsPath, { ask: true });
    const word = { written: 'added', current: 'up to date', kept: 'kept (your copy differs)', 'missing-source': 'not found in the extension package' };
    const parts = Object.keys(all).map(function (f) { return f.replace(/\.agent\.md$/, '').replace(/^(.*)\.prompt\.md$/, '/$1') + ' ' + (word[all[f]] || all[f]); });
    vscode.window.showInformationMessage('DEWA agents in ' + folder.name + '/.github: ' + parts.join(' · ') + '. Open Copilot Chat and pick them in the agent list (Reload Window if they do not show yet).');
  } catch (e) {
    vscode.window.showErrorMessage('Could not add the DEWA agents to the workspace: ' + (e && e.message || e));
  }
}

/* earlier versions copied the agents into …/User/prompts; remove the unedited copies so nothing is listed twice */
async function removeOldCopies(context) {
  try {
    const r = await agentInstaller.removeOldCopies(context);
    const kept = Object.keys(r).filter(function (f) { return r[f] === 'kept-edited'; });
    if (kept.length && !context.globalState.get('dewaSpecBuilder.keptCopiesNoted')) {
      await context.globalState.update('dewaSpecBuilder.keptCopiesNoted', true);
      vscode.window.showInformationMessage('DEWA SAP Spec Builder now provides its agents itself. Your edited copies in the VS Code prompts folder were kept (' + kept.join(', ') + '); delete them if the agents show up twice.');
    }
  } catch (e) { console.error('DEWA Spec Builder: old agent copies not cleaned up', e); }
}

function activate(context) {
  specBuilder.activate(context, vscode);
  context.subscriptions.push(vscode.commands.registerCommand('dewa.specBuilder.installAgent', function () { return addAgentsToWorkspace(context); }));
  // evals for the DEWA agents (dry run with the chosen Copilot model, no tools)
  // Copilot Build Reports: the 3 files of /dewa-build-report → one HTML page (PDF / Word made in the page on click)
  context.subscriptions.push(vscode.commands.registerCommand('dewa.specBuilder.buildReport', function () {
    return buildReport.command(vscode, context).catch(function (e) { vscode.window.showErrorMessage('Build report page failed: ' + (e && e.message || e)); });
  }));
  context.subscriptions.push(vscode.commands.registerCommand('dewa.specBuilder.testAgents', function () {
    return agentEvals.command(vscode, context).catch(function (e) { vscode.window.showErrorMessage('Agent evals failed: ' + (e && e.message || e)); });
  }));
  removeOldCopies(context);
  // updates from the GitHub releases, without git / PowerShell / cmd (DEWA: Check for updates + a silent daily check)
  try { updater.activate(context, vscode); } catch (e) { console.error('DEWA Spec Builder: updater not started', e); }
  // SAP Fiori + UI5 MCP servers for dewa-fiori (on by default; never let them break the extension)
  try { fioriMcp.activate(context, vscode); } catch (e) { console.error('DEWA Spec Builder: Fiori MCP servers not registered', e); }
}

function deactivate() {}

module.exports = { activate: activate, deactivate: deactivate };
