'use strict';
/* The Spec Builder's Copilot agents – dewa-fs-discovery (read-only SAP discovery), dewa-abap (new backend objects),
   dewa-abap-change (changes existing ABAP from a Technical spec), dewa-fiori (the Fiori app of a Technical spec),
   dewa-fiori-review (reviews Fiori / UI5 front ends), dewa-codereview (reviews ABAP / CDS / RAP / CAP) – and the
   /dewa-build-report prompt.

   How Copilot finds them:
   1. The extension manifest declares them (contributes.chatAgents / chatPromptFiles, see package.contributes.json),
      so VS Code lists them wherever the extension is installed – local, remote, any profile.
   2. For hosts that do not read extension agents (older VS Code, SAP Business Application Studio) the command
      "DEWA: Add agents to this workspace" writes them to .github/agents and .github/prompts of the open folder,
      the workspace location every Copilot version with custom agents reads.
   Earlier versions copied the files into …/User/prompts. Those copies would now show up twice, so start-up removes
   the ones this extension wrote and nobody edited; an edited copy is never deleted. */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const FILE = 'dewa-fs-discovery.agent.md';
const FILES = [FILE, 'dewa-abap.agent.md', 'dewa-abap-change.agent.md', 'dewa-fiori.agent.md', 'dewa-fiori-review.agent.md', 'dewa-codereview.agent.md', 'dewa-build-report.prompt.md',
  'dewa-abap-unit.prompt.md', 'dewa-abap-standards.instructions.md', 'dewa-fiori-standards.instructions.md'];
const isInstructions = (file) => /\.instructions\.md$/.test(file);
/* where the extension ships a file: agents/ (agents, prompts) or instructions/ (DEWA standards) */
function sourcePath(extensionPath, file) { return path.join(extensionPath, isInstructions(file) ? 'instructions' : 'agents', file); }
// the first agent keeps its original key, so existing installations are recognised
function hashKey(file) { return file === FILE ? 'dewaSpecBuilder.agentHash' : 'dewaSpecBuilder.agentHash:' + file; }

function hash(buf) { return crypto.createHash('sha256').update(buf).digest('hex'); }

/* where earlier versions copied the files: globalStorageUri is …/User/globalStorage/<publisher.name>, the prompts
   folder its sibling …/User/prompts */
function promptsDir(globalStoragePath) { return path.join(path.dirname(path.dirname(globalStoragePath)), 'prompts'); }

/* the workspace location of a file: agents → .github/agents, prompts → .github/prompts, standards → .github/instructions */
function workspacePath(root, file) { return path.join(root, '.github', isInstructions(file) ? 'instructions' : /\.prompt\.md$/.test(file) ? 'prompts' : 'agents', file); }

/* remove the …/User/prompts copies of earlier versions that nobody edited (they would be listed twice next to the
   agents the manifest declares) → { file: 'removed' | 'kept-edited' | 'none' } */
async function removeOldCopies(context) {
  const out = {};
  let dir;
  try { dir = promptsDir(context.globalStorageUri.fsPath); } catch (e) { return out; }
  for (const file of FILES) {
    const dest = path.join(dir, file), key = hashKey(file), last = context.globalState.get(key);
    if (!fs.existsSync(dest)) { out[file] = 'none'; continue; }
    if (!last) { out[file] = 'none'; continue; } // not ours (we never wrote it): leave it alone
    if (hash(fs.readFileSync(dest)) === last) {
      fs.unlinkSync(dest);
      await context.globalState.update(key, undefined);
      out[file] = 'removed';
    } else out[file] = 'kept-edited';
  }
  return out;
}

/* copy the files into <root>/.github/agents and .github/prompts → { file: 'written' | 'current' | 'kept' | 'missing-source' }.
   A different file already there (an edited or older copy) is replaced only after Replace (opts.ask) or with opts.force. */
async function addToWorkspace(vscode, context, root, opts) {
  opts = opts || {};
  const out = {};
  const differ = [];
  for (const file of FILES) {
    const src = sourcePath(context.extensionPath, file);
    if (!fs.existsSync(src)) { out[file] = 'missing-source'; continue; }
    const dest = workspacePath(root, file);
    if (fs.existsSync(dest) && hash(fs.readFileSync(dest)) !== hash(fs.readFileSync(src))) differ.push(file);
  }
  let replace = !!opts.force;
  if (differ.length && !replace && opts.ask) {
    const pick = await vscode.window.showWarningMessage(differ.length + ' agent file(s) in .github differ from the version in DEWA SAP Spec Builder (' + differ.join(', ') + '). Replace them?', 'Replace', 'Keep mine');
    replace = pick === 'Replace';
  }
  for (const file of FILES) {
    if (out[file]) continue;
    const src = fs.readFileSync(sourcePath(context.extensionPath, file));
    const dest = workspacePath(root, file);
    if (fs.existsSync(dest)) {
      if (hash(fs.readFileSync(dest)) === hash(src)) { out[file] = 'current'; continue; }
      if (!replace) { out[file] = 'kept'; continue; }
    }
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, src);
    out[file] = 'written';
  }
  return out;
}

module.exports = { removeOldCopies: removeOldCopies, addToWorkspace: addToWorkspace, workspacePath: workspacePath, sourcePath: sourcePath, promptsDir: promptsDir, hashKey: hashKey, FILE: FILE, FILES: FILES };
