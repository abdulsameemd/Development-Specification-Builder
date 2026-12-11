'use strict';
// Run: node --test vscode-extension-addon/test/*.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const runner = require('../src/discoveryRunner');
const submitTool = require('../src/submitPackTool');
const panel = require('../src/specBuilderPanel');
const index = require('../src/index');
const MARKER = require('../src/fsDiscovery').MARKER;

/* ---------------------------------------------------------------- fake vscode */
class TextPart { constructor(v) { this.value = v; } }
class ToolCallPart { constructor(callId, name, input) { this.callId = callId; this.name = name; this.input = input; } }
class ToolResultPart { constructor(callId, content) { this.callId = callId; this.content = content; } }
class ToolResult { constructor(content) { this.content = content; } }

/* script: array of model turns; each turn is a list of parts ({text} or {call:[name,input]}) */
function fakeVscode(o) {
  o = o || {};
  const calls = { invoked: [], requests: [], posts: [], commands: [], saved: [], registered: {} };
  let turn = 0;
  const model = {
    name: 'GPT test',
    sendRequest: async function (messages, options) {
      calls.requests.push({ messages: messages.slice(), tools: (options.tools || []).map(function (t) { return t.name; }) });
      const parts = (o.script || [[{ text: 'done' }]])[Math.min(turn++, (o.script || [1]).length - 1)];
      return { stream: (async function* () { for (const p of parts) yield p.call ? new ToolCallPart('c' + turn + p.call[0], p.call[0], p.call[1]) : new TextPart(p.text); })() };
    }
  };
  const vscode = {
    calls: calls,
    LanguageModelTextPart: TextPart, LanguageModelToolCallPart: ToolCallPart, LanguageModelToolResultPart: ToolResultPart, LanguageModelToolResult: ToolResult,
    LanguageModelChatMessage: { User: function (c) { return { role: 'user', content: c }; }, Assistant: function (c) { return { role: 'assistant', content: c }; } },
    CancellationTokenSource: function () { this.token = { isCancellationRequested: false }; this.cancel = function () { this.token.isCancellationRequested = true; }; this.dispose = function () {}; },
    lm: {
      selectChatModels: async function () { return o.noModel ? [] : [model]; },
      tools: o.tools || [{ name: 'abap_adt_get_object', description: 'read' }, { name: 'abap_adt_create_object' }, { name: 'abapAdtActivateObject' }, { name: 'fiori_search_apps' }, { name: 'copilot_readFile' }],
      invokeTool: async function (name, opts) {
        calls.invoked.push(name);
        if (o.onInvoke) o.onInvoke(name);
        if (o.toolError) throw new Error('boom');
        return new ToolResult([new TextPart('{"name":"BSIK"}')]);
      },
      registerTool: function (name, impl) { calls.registered[name] = impl; return { dispose() {} }; }
    },
    extensions: { getExtension: function () { return o.noCopilot ? undefined : {}; } },
    authentication: {
      getSession: async function (p, s, opt) { return o.signedOut && !opt.createIfNone ? undefined : { account: { label: 'consultant@dewa' } }; },
      onDidChangeSessions: function () { return { dispose() {} }; }
    },
    env: { clipboard: { text: o.clipboard || '', readText: async function () { return this.text; }, writeText: async function (t) { this.text = t; } }, openExternal: async function () {} },
    commands: {
      executeCommand: async function (id, args) { calls.commands.push({ id: id, args: args }); if (o.rejectMode && args && args.mode !== 'agent') throw new Error('unknown mode'); },
      registerCommand: function (id, fn) { calls.registered[id] = fn; return { dispose() {} }; }
    },
    workspace: {
      workspaceFolders: [{ uri: { fsPath: '/ws' } }],
      fs: { writeFile: async function (uri, bytes) { calls.saved.push({ uri: uri, bytes: Buffer.from(bytes) }); } },
      getConfiguration: function () { return { get: function (k, d) { return (o.config || {})[k] !== undefined ? o.config[k] : d; } }; }
    },
    Uri: { joinPath: function (u) { return { fsPath: path.join.apply(path, [u.fsPath].concat([].slice.call(arguments, 1))) }; }, file: function (p) { return { fsPath: p }; } },
    window: {
      showSaveDialog: async function (opt) { calls.saveDialog = opt; return o.cancelSave ? undefined : opt.defaultUri; },
      showInformationMessage: async function () {}, showTextDocument: async function () {},
      createWebviewPanel: function () { return fakePanel(calls); },
      registerWebviewPanelSerializer: function (t, s) { calls.registered['serializer:' + t] = s; return { dispose() {} }; },
      registerUriHandler: function (h) { calls.registered.uri = h; return { dispose() {} }; },
      createStatusBarItem: function () { return { show() { calls.registered.status = this; }, dispose() {} }; }
    },
    StatusBarAlignment: { Right: 2 }, ViewColumn: { Active: -1 }
  };
  return vscode;
}
function fakePanel(calls) {
  const p = { webview: { cspSource: 'vscode-resource:', options: null, html: '', posted: [], postMessage: async function (m) { p.webview.posted.push(m); return true; }, onDidReceiveMessage: function (fn) { p.receive = fn; return { dispose() {} }; } },
    reveal: function () { p.revealed = true; }, onDidDispose: function (fn) { p.dispose = fn; } };
  calls.panel = p;
  return p;
}
function fakeContext(dir) {
  const state = {};
  return { extensionPath: dir || os.tmpdir(), subscriptions: [], globalState: { get: function (k, d) { return state[k] === undefined ? d : state[k]; }, update: async function (k, v) { state[k] = v; } }, state: state };
}
function router(vs, ctx) {
  const posts = [];
  const r = panel.createRouter(vs, ctx || fakeContext(), {
    post: function (m) { posts.push(m); },
    getAuth: async function () { return { copilot: !vs.calls.noCopilot, signedIn: true, account: 'consultant@dewa' }; },
    signIn: async function () {},
    agentInstructions: function () { return 'READ ONLY'; },
    config: function () { return vs.workspace.getConfiguration(); }
  });
  return { r: r, posts: posts };
}

/* ------------------------------------------------------------ tool selection */
test('write tools are excluded even when allow-listed; non-SAP tools are not offered', () => {
  const t = runner.selectTools([{ name: 'abap_adt_get_object' }, { name: 'abap_adt_create_object' }, { name: 'abapAdtActivateObject' }, { name: 'adt_run_unit_tests' }, { name: 'fiori_search_apps' }, { name: 'copilot_readFile' }, { name: 'adt_get_dataset_info' }], []);
  assert.deepStrictEqual(t.allowed.map((x) => x.name), ['abap_adt_get_object', 'fiori_search_apps', 'adt_get_dataset_info']);
  assert.deepStrictEqual(t.blocked.map((x) => x.name), ['abap_adt_create_object', 'abapAdtActivateObject', 'adt_run_unit_tests']);
  assert.deepStrictEqual(runner.selectTools([{ name: 'srv_lookup' }, { name: 'x_lookup' }], ['srv_*']).allowed.map((x) => x.name), ['srv_lookup']);
});

/* --------------------------------------------------------------- tool loop */
test('runs the tool loop with read tools only and returns the final answer', async () => {
  const vs = fakeVscode({ script: [[{ text: 'Checking' }, { call: ['abap_adt_get_object', { name: 'BSIK' }] }], [{ text: 'Summary\n```json\n{"kind":"dewa-sap-context-pack","version":1}\n```' }]] });
  const progress = [];
  const text = await runner.run(vs, { prompt: MARKER + ' x', instructions: 'READ ONLY', onProgress: (p) => progress.push(p) });
  assert.match(text, /dewa-sap-context-pack/);
  assert.deepStrictEqual(vs.calls.invoked, ['abap_adt_get_object']);
  assert.deepStrictEqual(vs.calls.requests[0].tools, ['abap_adt_get_object', 'fiori_search_apps']);
  assert.ok(progress.some((p) => p.status === 'done' && /BSIK/.test(p.text)));
  assert.ok(progress.some((p) => p.status === 'blocked' && /create_object/.test(p.text)));
  assert.match(vs.calls.requests[0].messages[0].content, /^READ ONLY[\s\S]*DEWA-FS-DISCOVERY v1/);
});

test('refuses a call to a tool that was not offered (e.g. a write tool)', async () => {
  const vs = fakeVscode({ script: [[{ call: ['abap_adt_create_object', { name: 'ZX' }] }], [{ text: 'ok' }]] });
  const progress = [];
  await runner.run(vs, { prompt: 'p', onProgress: (p) => progress.push(p) });
  assert.deepStrictEqual(vs.calls.invoked, []);
  assert.ok(progress.some((p) => p.status === 'blocked' && /Refused/.test(p.text)));
});

test('stops at the round limit and asks for the pack without tools', async () => {
  const vs = fakeVscode({ script: [[{ call: ['fiori_search_apps', { query: 'aging' }] }], [{ call: ['fiori_search_apps', { query: 'aging' }] }], [{ text: 'final' }]] });
  const text = await runner.run(vs, { prompt: 'p', maxRounds: 2 });
  assert.strictEqual(text, 'final');
  assert.strictEqual(vs.calls.requests.length, 3);
  assert.deepStrictEqual(vs.calls.requests[2].tools, []);
});

test('reports tool errors to the model and keeps going', async () => {
  const pack = '```json\n{"kind":"dewa-sap-context-pack","version":1}\n```';
  const vs = fakeVscode({ toolError: true, script: [[{ call: ['fiori_search_apps', {}] }], [{ text: pack }]] });
  assert.strictEqual(await runner.run(vs, { prompt: 'p' }), pack);
});

test('cancellation stops the loop', async () => {
  const token = { isCancellationRequested: false };
  const vs = fakeVscode({ onInvoke: () => { token.isCancellationRequested = true; }, script: [[{ call: ['fiori_search_apps', {}] }, { call: ['abap_adt_get_object', {}] }], [{ text: 'x' }]] });
  await assert.rejects(runner.run(vs, { prompt: 'p', token: token }), (e) => e.code === 'CANCELLED');
  // one SAP call at a time (default): after cancelling, no further call and no further model round
  assert.deepStrictEqual(vs.calls.invoked, ['fiori_search_apps']);
  assert.strictEqual(vs.calls.requests.length, 1);
});

test('clear errors when no model or no SAP tools are available', async () => {
  await assert.rejects(runner.run(fakeVscode({ noModel: true }), { prompt: 'p' }), (e) => e.code === 'NO_MODEL');
  await assert.rejects(runner.run(fakeVscode({ tools: [{ name: 'copilot_readFile' }] }), { prompt: 'p' }), (e) => e.code === 'NO_TOOLS');
});

test('agent front matter is stripped from the instructions', () => {
  const md = fs.readFileSync(path.join(__dirname, '../agents/dewa-fs-discovery.agent.md'), 'utf8');
  const ins = runner.instructionsFromAgentFile(md);
  assert.ok(!/^---/.test(ins) && /Read only/i.test(ins));
});

/* ------------------------------------------------------------- submit tool */
test('submit tool delivers a valid pack and rejects other input', async () => {
  const vs = fakeVscode();
  const got = [];
  submitTool.register(vs, async (p) => { got.push(p); return true; });
  const tool = vs.calls.registered.dewa_submitContextPack;
  const ok = await tool.invoke({ input: { kind: 'dewa-sap-context-pack', version: 1 } });
  assert.strictEqual(got.length, 1);
  assert.match(ok.content[0].value, /imported/);
  const bad = await tool.invoke({ input: { kind: 'other' } });
  assert.strictEqual(got.length, 1);
  assert.match(bad.content[0].value, /Not sent/);
});

/* ----------------------------------------------------------------- HTML */
test('every script gets the nonce, a strict CSP and the host seed are injected', () => {
  const raw = '<!doctype html><html><head><meta charset="utf-8"><script>var a="</scr"+"ipt>";</script></head><body><script>x()</script><script src="x.js"></script></body></html>';
  const html = panel.buildHtml(raw, { nonce: 'N0', cspSource: 'vscode-resource:', storage: { 'apb.k': '</script><script>alert(1)</script>' } });
  assert.strictEqual((html.match(/<script(?=[\s>])/g) || []).length, (html.match(/<script nonce="N0"/g) || []).length);
  assert.match(html, /Content-Security-Policy" content="default-src 'none';[^"]*script-src 'nonce-N0';/);
  assert.match(html, /window\.APB_HOST = \{"kind":"vscode"/);
  assert.ok(!/alert\(1\)<\/script>/.test(html.split('window.APB_HOST')[1].split(';</script>')[0]), 'seed cannot close the script tag');
});

test('the packaged builder works under the CSP: no inline handlers, all scripts nonced', () => {
  const dist = path.join(__dirname, '../../dist/SAP-Development-Specification-Builder.html');
  const html = panel.buildHtml(fs.readFileSync(dist, 'utf8'), { nonce: 'N1', cspSource: 'x' });
  assert.ok(!/\son(click|load|input|change|submit)=/i.test(html));
  assert.ok(!/<script(?![^>]*nonce="N1")(?=[\s>])/i.test(html));
  assert.ok(!/<(link|script)[^>]+(href|src)="https?:/i.test(html), 'no remote resources');
});

/* ---------------------------------------------------------------- router */
test('router ignores unknown or malformed messages', async () => {
  const { r } = router(fakeVscode());
  assert.strictEqual(await r.handle({ type: 'eval', code: '1' }), false);
  assert.strictEqual(await r.handle(null), false);
  assert.strictEqual(await r.handle({ type: 'storage', key: 'other.key', value: 'x' }), false);
  assert.strictEqual(await r.handle({ type: 'open-chat', agent: 'some-agent', prompt: 'x' }), false);
  assert.strictEqual(await r.handle({ type: 'discover', mode: 'auto', prompt: 'no marker' }), false);
});

test('storage messages persist in globalState', async () => {
  const ctx = fakeContext();
  const { r } = router(fakeVscode(), ctx);
  await r.handle({ type: 'storage', key: 'apb.drafts.v1', value: '{"a":1}' });
  assert.deepStrictEqual(ctx.globalState.get(panel.STORAGE_KEY), { 'apb.drafts.v1': '{"a":1}' });
  await r.handle({ type: 'storage', key: 'apb.drafts.v1', value: null });
  assert.deepStrictEqual(ctx.globalState.get(panel.STORAGE_KEY), {});
});

test('save-file writes through a save dialog in the workspace folder with a safe name', async () => {
  const vs = fakeVscode();
  const { r, posts } = router(vs);
  await r.handle({ type: 'save-file', name: '../../etc/FS_FI.docx', mime: 'x', base64: Buffer.from('PK').toString('base64') });
  assert.strictEqual(vs.calls.saveDialog.defaultUri.fsPath, path.join('/ws', 'FS_FI.docx'));
  assert.strictEqual(vs.calls.saved[0].bytes.toString(), 'PK');
  assert.ok(posts.some((p) => p.type === 'saved'));
  assert.strictEqual(panel.safeName('evil.exe'), 'evil.exe.md');
});

test('clipboard read/write reply to the request id', async () => {
  const vs = fakeVscode({ clipboard: 'pack' });
  const { r, posts } = router(vs);
  await r.handle({ type: 'clipboard-read', id: 'r1' });
  assert.deepStrictEqual(posts.pop(), { type: 'reply', id: 'r1', ok: true, value: 'pack' });
  await r.handle({ type: 'clipboard-write', id: 'r2', text: 'hello' });
  assert.strictEqual(vs.env.clipboard.text, 'hello');
});

test('automatic discovery streams progress and returns the result', async () => {
  const vs = fakeVscode({ script: [[{ call: ['abap_adt_get_object', { name: 'LFA1' }] }], [{ text: '```json\n{"kind":"dewa-sap-context-pack","version":1}\n```' }]] });
  const { r, posts } = router(vs);
  await r.handle({ type: 'discover', mode: 'auto', prompt: MARKER + '\nctx' });
  assert.ok(posts.some((p) => p.type === 'discovery-progress' && /LFA1/.test(p.text)));
  assert.match(posts.filter((p) => p.type === 'discovery-result')[0].text, /dewa-sap-context-pack/);
});

test('chat discovery opens Copilot Chat with the agent and the submit-tool hint', async () => {
  const vs = fakeVscode();
  const { r, posts } = router(vs);
  await r.handle({ type: 'discover', mode: 'chat', prompt: MARKER + '\nctx' });
  const open = vs.calls.commands.find((c) => c.id === 'workbench.action.chat.open');
  assert.strictEqual(open.args.mode, 'dewa-fs-discovery');
  assert.match(open.args.query, /dewa_submitContextPack/);
  assert.ok(posts.some((p) => p.type === 'discovery-progress' && p.status === 'done'));
});

test('open-chat hands a development spec to dewa-abap (with fallback)', async () => {
  const vs = fakeVscode({ rejectMode: true });
  const { r } = router(vs);
  await r.handle({ type: 'open-chat', agent: 'dewa-abap', prompt: 'Implement …' });
  assert.strictEqual(vs.calls.commands.length, 2);
  assert.strictEqual(vs.calls.commands[1].args.mode, 'agent');
  assert.match(vs.calls.commands[1].args.query, /dewa-abap/);
});

/* --------------------------------------------------------------- activate */
test('activate registers command, serializer, tool, status bar and URI routes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-'));
  fs.mkdirSync(path.join(dir, 'media'));
  fs.writeFileSync(path.join(dir, 'media/spec-builder.html'), '<html><head></head><body><script>1</script></body></html>');
  const vs = fakeVscode();
  const ctx = fakeContext(dir);
  const api = index.activate(ctx, vs);
  ['dewa.specBuilder.open', 'serializer:dewaSpecBuilder', 'dewa_submitContextPack', 'uri', 'status'].forEach((k) => assert.ok(vs.calls.registered[k], k));
  assert.deepStrictEqual(await api.handleUri({ path: '/builder', query: '' }), { status: 'opened-builder' });
  assert.match(vs.calls.panel.webview.html, /window\.APB_HOST/);
  // the chat tool delivers into the open panel
  const res = await vs.calls.registered.dewa_submitContextPack.invoke({ input: { kind: 'dewa-sap-context-pack', version: 1 } });
  assert.match(res.content[0].value, /imported/);
  assert.strictEqual(vs.calls.panel.webview.posted.pop().type, 'discovery-result');
  // panel message → router
  await vs.calls.panel.receive({ type: 'auth-status' });
  assert.strictEqual(vs.calls.panel.webview.posted.pop().account, 'consultant@dewa');
});

/* ----------------------------------------------------------- agent install */
const installer = require('../src/agentInstaller');
function installCtx() {
  const user = fs.mkdtempSync(path.join(os.tmpdir(), 'User-'));
  const ext = fs.mkdtempSync(path.join(os.tmpdir(), 'ext-'));
  fs.mkdirSync(path.join(ext, 'agents'));
  fs.writeFileSync(path.join(ext, 'agents', installer.FILE), 'v1');
  const ctx = fakeContext(ext);
  ctx.globalStorageUri = { fsPath: path.join(user, 'globalStorage', 'dewa.dewa-sap-spec-builder') };
  return { ctx: ctx, ext: ext, dest: path.join(user, 'prompts', installer.FILE) };
}

test('agents are declared in the manifest (chatAgents / chatPromptFiles), every file is shipped and named', () => {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, '../../vscode-extension/package.json'), 'utf8'));
  const agents = installer.FILES.filter((f) => /\.agent\.md$/.test(f)).sort();
  assert.deepStrictEqual(m.contributes.chatAgents.map((x) => x.path).sort(), agents.map((f) => './agents/' + f));
  assert.deepStrictEqual(m.contributes.chatPromptFiles.map((x) => x.path), ['./agents/dewa-build-report.prompt.md', './agents/dewa-abap-unit.prompt.md']);
  assert.deepStrictEqual(m.contributes.chatInstructions.map((x) => x.path), ['./instructions/dewa-abap-standards.instructions.md', './instructions/dewa-fiori-standards.instructions.md']);
  for (const x of [].concat(m.contributes.chatPromptFiles, m.contributes.chatInstructions)) assert.ok(installer.FILES.includes(path.basename(x.path)), x.path + ' is in installer.FILES');
  assert.strictEqual(m.contributes.configuration.properties['dewaSpecBuilder.installAgent'], undefined, 'nothing is copied on start-up any more');
  for (const f of agents) {
    const md = fs.readFileSync(path.join(__dirname, '../agents', f), 'utf8');
    assert.match(md, new RegExp('^---\\n(?:[^\\n]*\\n)*?name: "' + f.replace('.agent.md', '') + '"\\n'), f + ' has name: in its front matter');
  }
});

test('start-up removes the unedited User/prompts copies of earlier versions, keeps edited ones and files that are not ours', async () => {
  const t = installCtx();
  const dir = path.dirname(t.dest);
  fs.mkdirSync(dir, { recursive: true });
  const crypto = require('crypto');
  const h = (x) => crypto.createHash('sha256').update(x).digest('hex');
  fs.writeFileSync(t.dest, 'v1'); await t.ctx.globalState.update('dewaSpecBuilder.agentHash', h('v1'));               // ours, unedited
  fs.writeFileSync(path.join(dir, 'dewa-abap.agent.md'), 'my edits'); await t.ctx.globalState.update(installer.hashKey('dewa-abap.agent.md'), h('a1')); // ours, edited
  fs.writeFileSync(path.join(dir, 'dewa-fiori.agent.md'), 'someone else'); // never written by us
  const r = await installer.removeOldCopies(t.ctx);
  assert.strictEqual(r[installer.FILE], 'removed');
  assert.ok(!fs.existsSync(t.dest));
  assert.strictEqual(t.ctx.globalState.get('dewaSpecBuilder.agentHash'), undefined);
  assert.strictEqual(r['dewa-abap.agent.md'], 'kept-edited');
  assert.strictEqual(fs.readFileSync(path.join(dir, 'dewa-abap.agent.md'), 'utf8'), 'my edits');
  assert.strictEqual(r['dewa-fiori.agent.md'], 'none');
  assert.ok(fs.existsSync(path.join(dir, 'dewa-fiori.agent.md')));
  assert.strictEqual(installer.promptsDir(t.ctx.globalStorageUri.fsPath), dir);
});

test('DEWA: Add agents to this workspace writes .github/agents and .github/prompts; a different copy is replaced only after Replace', async () => {
  const t = installCtx();
  for (const f of installer.FILES) { const src = installer.sourcePath(t.ext, f); fs.mkdirSync(path.dirname(src), { recursive: true }); fs.writeFileSync(src, f + ' v1'); }
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-'));
  const all = (v) => Object.fromEntries(installer.FILES.map((f) => [f, v]));
  assert.deepStrictEqual(await installer.addToWorkspace(fakeVscode(), t.ctx, ws), all('written'));
  assert.strictEqual(fs.readFileSync(path.join(ws, '.github/agents/dewa-abap.agent.md'), 'utf8'), 'dewa-abap.agent.md v1');
  assert.strictEqual(fs.readFileSync(path.join(ws, '.github/prompts/dewa-build-report.prompt.md'), 'utf8'), 'dewa-build-report.prompt.md v1');
  assert.ok(!fs.existsSync(path.join(ws, '.github/agents/dewa-build-report.prompt.md')));
  assert.strictEqual(fs.readFileSync(path.join(ws, '.github/prompts/dewa-abap-unit.prompt.md'), 'utf8'), 'dewa-abap-unit.prompt.md v1');
  assert.strictEqual(fs.readFileSync(path.join(ws, '.github/instructions/dewa-abap-standards.instructions.md'), 'utf8'), 'dewa-abap-standards.instructions.md v1');
  assert.deepStrictEqual(await installer.addToWorkspace(fakeVscode(), t.ctx, ws), all('current'));
  const mine = path.join(ws, '.github/agents/dewa-abap-change.agent.md');
  fs.writeFileSync(mine, 'my edits');
  const vs = fakeVscode();
  const asked = [];
  vs.window.showWarningMessage = async (msg) => { asked.push(msg); return 'Keep mine'; };
  assert.strictEqual((await installer.addToWorkspace(vs, t.ctx, ws, { ask: true }))['dewa-abap-change.agent.md'], 'kept');
  assert.match(asked[0], /dewa-abap-change\.agent\.md/);
  assert.strictEqual(fs.readFileSync(mine, 'utf8'), 'my edits');
  vs.window.showWarningMessage = async () => 'Replace';
  assert.strictEqual((await installer.addToWorkspace(vs, t.ctx, ws, { ask: true }))['dewa-abap-change.agent.md'], 'written');
  assert.strictEqual(fs.readFileSync(mine, 'utf8'), 'dewa-abap-change.agent.md v1');
});

test('hand-offs: every handoffs[].agent is an agent we ship (or agent mode); builder → reviewer → /dewa-build-report', () => {
  const dir = path.join(__dirname, '../agents');
  const ours = fs.readdirSync(dir).filter((f) => f.endsWith('.agent.md')).map((f) => f.replace('.agent.md', ''));
  const handoffs = {};
  for (const a of ours) {
    const fm = /^---\n([\s\S]*?)\n---\n/.exec(fs.readFileSync(path.join(dir, a + '.agent.md'), 'utf8'))[1];
    const block = /^handoffs:\n((?:  .*\n?)*)/m.exec(fm + '\n');
    handoffs[a] = block ? [...block[1].matchAll(/^    agent: (\S+)$/gm)].map((x) => x[1]) : [];
    for (const to of handoffs[a]) assert.ok(to === 'agent' || ours.includes(to), a + ' → ' + to);
    if (block) assert.match(block[1], /send: false/, a + ': the developer sees the prompt first');
  }
  assert.deepStrictEqual(handoffs, { 'dewa-abap': ['dewa-codereview'], 'dewa-abap-change': ['dewa-codereview'], 'dewa-codereview': ['agent'], 'dewa-fiori': ['dewa-fiori-review'], 'dewa-fiori-review': ['agent'], 'dewa-fs-discovery': [] });
  assert.match(fs.readFileSync(path.join(dir, 'dewa-codereview.agent.md'), 'utf8'), /prompt: "\/dewa-build-report /);
});

test('DEWA standards instructions: generated from the agent files and up to date; front matter with applyTo', () => {
  const gen = require('../../scripts/build-instructions');
  assert.deepStrictEqual(gen.run(true), [], 'run node scripts/build-instructions.js');
  const abap = fs.readFileSync(path.join(__dirname, '../instructions/dewa-abap-standards.instructions.md'), 'utf8');
  assert.match(abap, /^---\nname: "DEWA ABAP standards"\ndescription: ".+"\napplyTo: ".*\*\.abap.*"\n---\n/);
  for (const h of ['## 1.12 ', '## 1.13 ', '## 1.14 ', '## 2.1 Object naming', '## 2.7 DEWA program header']) assert.ok(abap.includes(h), h);
  assert.doesNotMatch(abap, /# 3\. Self-check/);
  const fiori = fs.readFileSync(path.join(__dirname, '../instructions/dewa-fiori-standards.instructions.md'), 'utf8');
  assert.match(fiori, /applyTo: ".*webapp.*"/);
  assert.match(fiori, /Never edit `webapp\/localService/);
  assert.match(fiori, /No real data/);
});

test('the dewa-abap-change agent file: front matter, ADT tools only, the confirmation and scope rules', () => {
  const md = fs.readFileSync(path.join(__dirname, '../agents/dewa-abap-change.agent.md'), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(md);
  assert.ok(fm, 'front matter');
  assert.match(fm[1], /^description: .*EXISTING custom ABAP/m);
  assert.match(fm[1], /^tools: \['adt-mcp-server\/\*'\]$/m);
  for (const rule of [/DEWA-ABAP-CHANGE v1/, /Existing Objects to Change/, /Never modify SAP standard objects/, /starts? with \*\*STOP\*\*/, /\*\*`CONFIRM CHANGE`\*\*/, /where-used/, /backward compatible/, /release or import\s+transports/, /how to revert/, /DEWA program header \/ change history/, /\(AI: dewa-abap-change\)/, /Never rewrite the original header fields/]) assert.match(md, rule);
});

test('the dewa-abap agent file: the user\'s guardrails + the Spec Builder hand-off contract and DEWA standards', () => {
  const md = fs.readFileSync(path.join(__dirname, '../agents/dewa-abap.agent.md'), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(md);
  assert.ok(fm, 'front matter');
  assert.match(fm[1], /^name: "dewa-abap"$/m);
  assert.match(fm[1], /^tools: \[.*"adt-mcp-server\/\*"\]$/m);
  for (const rule of [/BUSINESS_REQUIREMENTS\.md/, /\*\*STOP\.\*\*/, /`\[TO BE CONFIRMED\]`/, /\*\*dewa-abap-change\*\*/, /\*\*dewa-fiori\*\*/,
    /Names and types exactly as in Technical Design/, /`CONFIRM ARTEFACT`/, /RAP Implementation Blueprint/, /FOR BEHAVIOR OF/, /After \*\*3\*\* unsuccessful rounds/,
    /Classic Report \(On-Prem only\)/, /BAPIRET2/, /CL_SALV_TABLE/, /cl_abap_dyn_prg/, /AUTHORITY-CHECK/, /\*\*EN and AR\*\* texts/, /FOR ALL ENTRIES` only after checking/,
    /cl_bali_log/, /cl_numberrange_runtime/, /## 2\.7 DEWA program header \(mandatory\)/, /\*Program Name {12}: <OBJECT_NAME>/, /\*Transport Request No {4}: /, /\*& AI Development/, /\*AI Model {16}: /, /\*Human Review {12}: Pending/, /\*& Change History/, /No header, no activation/, /Never use `sy-uname`/, /\(AI: <agent>\)/, /\*\*Never release\*\* a transport/, /define view entity/, /strict \( 2 \)/, /#B00020/]) assert.match(md, rule);
  // every line of the header template is 72 columns, closed by * in column 72
  const tpl = /```abap\n(\*&-[\s\S]*?)\n```/.exec(md)[1].split('\n');
  assert.ok(tpl.length > 25 && tpl.every((l) => l.length === 72 && l[0] === '*' && l[71] === '*'), 'header template 72 columns');
  assert.match(md, /_Developed by Abdulsamee Mohammed - SAP TECHNICAL SERVICES \| MORO \|_\s*$/);
});

test('the dewa-codereview agent file: ADT tools, read-only review, evidence, security never auto-fixed, CONFIRM FIX / CONFIRM REVIEW', () => {
  const md = fs.readFileSync(path.join(__dirname, '../agents/dewa-codereview.agent.md'), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(md);
  assert.ok(fm, 'front matter');
  assert.match(fm[1], /^name: "dewa-codereview"$/m);
  assert.match(fm[1], /^tools: \[read, search, edit, todo, "adt-mcp-server\/\*"\]$/m);
  for (const rule of [/DEWA-CODEREVIEW v1/, /never change an object during the review/, /Evidence or it is not a finding/, /\*\*Security findings are never auto-fixed\.\*\*/,
    /\*\*`CONFIRM FIX`\*\*/, /\*\*`CONFIRM REVIEW`\*\*/, /ATC/, /run_unit_tests/, /where-used/, /cl_abap_dyn_prg/, /SEC-INJ/, /PERF-DB/, /STY/, /CLEAN/, /RAP/, /SPEC – against the Technical spec/,
    /never release or import a transport/, /SAP standard/, /STY-HDR – DEWA program header/, /\(AI: dewa-codereview\)/, /\*\*EN and AR\*\*/, /not run/]) assert.match(md, rule);
});

test('/dewa-build-report: the prompt file is generated from the 3 templates (not out of date) and the build agents offer it', () => {
  const reports = require('../../scripts/build-reports');
  const root = path.join(__dirname, '..', '..');
  const md = fs.readFileSync(path.join(root, reports.PROMPT_FILE), 'utf8');
  assert.strictEqual(md, reports.promptFile(root), 'run: node scripts/build-reports.js --prompt');
  assert.match(md, /^---\ndescription: .*\nmode: 'agent'\n---\n/);
  for (const s of [/Template A – Dashboard/, /Template B – As-built Technical Specification/, /Template C – Build summary/, /reports\/<ID>\/dashboard\.md/, /reports\/<ID>\/ts-asbuilt\.md/,
    /reports\/<ID>\/build-summary\.md/, /npm run build:reports/, /Never invent or estimate/, /Session store not available/, /## 13\. Approval & Decisions/, /## 7\. Open items \(for you\)/, /"model_info"/]) assert.match(md, s);
  for (const a of ['dewa-abap', 'dewa-abap-change', 'dewa-codereview']) assert.match(fs.readFileSync(path.join(__dirname, '../agents/' + a + '.agent.md'), 'utf8'), /`\/dewa-build-report`/, a);
});

test('the panel accepts the dewa-abap-change agent for Copilot Chat', async () => {
  const vs = fakeVscode();
  const { r } = router(vs);
  await r.handle({ type: 'open-chat', agent: 'dewa-abap-change', prompt: 'DEWA-ABAP-CHANGE v1 …' });
  const open = vs.calls.commands.filter((c) => c.id === 'workbench.action.chat.open').pop();
  assert.ok(open, 'Copilot Chat opened');
  assert.strictEqual(open.args.mode, 'dewa-abap-change');
  assert.match(open.args.query, /^DEWA-ABAP-CHANGE v1/);
});

test('the VSIX manifest carries the add-on contributions and the builder extension ID', () => {
  const stage = path.join(__dirname, '../../build/vsix/package.json');
  if (!fs.existsSync(stage)) return; // run scripts/build-vsix.js first
  const m = JSON.parse(fs.readFileSync(stage, 'utf8'));
  const cfg = require('../../config/fs-definitions.json').discovery;
  assert.strictEqual(m.publisher + '.' + m.name, cfg.extensionId);
  const cmds = m.contributes.commands.map((x) => x.command);
  assert.ok(cmds.includes('dewa.specBuilder.open') && cmds.includes('dewa.specBuilder.installAgent'));
  assert.strictEqual(m.contributes.languageModelTools[0].name, submitTool.TOOL_NAME);
  assert.ok(['dewaSpecBuilder.discoveryTools', 'dewaSpecBuilder.maxToolRounds'].every((k) => m.contributes.configuration.properties[k]));
  assert.ok(m.activationEvents.includes('onUri') && m.activationEvents.includes('onWebviewPanel:dewaSpecBuilder'));
});

/* ------------------------------------------- real DEWA tool names (first run) */
test('DEWA ADT/Fiori tool names: read tools kept, write tools excluded', () => {
  const keep = ['mcp_adt_mcp_serve_abap_repository_search_object', 'mcp_adt_mcp_serve_abap_destination_list', 'mcp_adt_mcp_serve_abap_transport_get_request', 'mcp_adt_mcp_serve_abap_transport_get_unified_diff', 'mcp_adt_mcp_serve_abap_atc_run_get_result'];
  const drop = ['mcp_adt_mcp_serve_abap_atc_run_start', 'mcp_adt_mcp_serve_abap_object_activate', 'mcp_adt_mcp_serve_abap_object_create', 'mcp_adt_mcp_serve_abap_object_edit_file', 'mcp_adt_mcp_serve_abap_object_run_action', 'mcp_adt_mcp_serve_abap_objects_generator_run', 'mcp_adt_mcp_serve_abap_transport_create_request', 'mcp_adt_mcp_serve_abap_unit_run_tests', 'mcp_fiori-mcp2_execute_functionality', 'mcp_fiori-mcp2_generate_fiori_app_cap', 'mcp_fiori-mcp2_generate_fiori_app_odata'];
  keep.forEach((n) => assert.strictEqual(runner.isWriteTool(n), false, n));
  drop.forEach((n) => assert.strictEqual(runner.isWriteTool(n), true, n));
});

test('picks the strongest Copilot model, honours the setting', () => {
  const ms = [{ name: 'Claude Haiku 5.5', family: 'claude-haiku-5.5' }, { name: 'GPT-5 mini', family: 'gpt-5-mini' }, { name: 'Claude Sonnet 5.5', family: 'claude-sonnet-5.5' }, { name: 'GPT-5', family: 'gpt-5' }];
  assert.strictEqual(runner.pickModel(ms).name, 'Claude Sonnet 5.5');
  assert.strictEqual(runner.pickModel(ms, 'sonnet').name, 'Claude Sonnet 5.5');
  assert.strictEqual(runner.pickModel(ms, 'haiku').name, 'Claude Haiku 5.5');
  assert.strictEqual(runner.pickModel([{ name: 'Claude Haiku 5.5' }]).name, 'Claude Haiku 5.5');
});

test('repeated identical calls are not executed again', async () => {
  const same = { call: ['abap_adt_get_object', { name: 'SBE' }] };
  const vs = fakeVscode({ script: [[same], [same], [same], [{ text: '```json\n{"kind":"dewa-sap-context-pack","version":1}\n```' }]] });
  const progress = [];
  await runner.run(vs, { prompt: 'p', onProgress: (p) => progress.push(p) });
  assert.deepStrictEqual(vs.calls.invoked, ['abap_adt_get_object']);
  assert.strictEqual(progress.filter((p) => /repeated call skipped/.test(p.text)).length, 2);
});

test('an answer without a context pack gets one repair turn', async () => {
  const vs = fakeVscode({ script: [[{ text: 'I looked at things.' }], [{ text: '```json\n{"kind":"dewa-sap-context-pack","version":1}\n```' }]] });
  const text = await runner.run(vs, { prompt: 'p' });
  assert.ok(runner.hasPack(text));
  assert.strictEqual(vs.calls.requests.length, 2);
  assert.deepStrictEqual(vs.calls.requests[1].tools, []);
});

test('write tools are reported in one log line', async () => {
  const vs = fakeVscode({ script: [[{ text: '```json\n{"kind":"dewa-sap-context-pack","version":1}\n```' }]] });
  const progress = [];
  await runner.run(vs, { prompt: 'p', onProgress: (p) => progress.push(p) });
  assert.strictEqual(progress.filter((p) => p.status === 'blocked').length, 1);
});

/* ------------------------------------------------------------------ AI draft */
const drafter = require('../src/draftRunner');
const DRAFT_JSON = '```json\n{"kind":"fs-draft","version":1,"frs":[{"title":"Log a complaint"}]}\n```';

test('draft: one request without tools returns the JSON answer', async () => {
  const vs = fakeVscode({ script: [[{ text: 'Summary\n' + DRAFT_JSON }]] });
  const { r, posts } = router(vs);
  await r.handle({ type: 'draft', prompt: drafter.MARKER + '\nrequirement' });
  assert.strictEqual(vs.calls.requests.length, 1);
  assert.deepStrictEqual(vs.calls.requests[0].tools, []);
  assert.strictEqual(vs.calls.invoked.length, 0);
  assert.ok(posts.some((p) => p.type === 'draft-progress' && /GPT test/.test(p.text)));
  assert.match(posts.filter((p) => p.type === 'draft-result')[0].text, /Log a complaint/);
});

test('draft: repair turn when the JSON is missing', async () => {
  const vs = fakeVscode({ script: [[{ text: 'Here are some ideas in prose.' }], [{ text: DRAFT_JSON }]] });
  const { r, posts } = router(vs);
  await r.handle({ type: 'draft', prompt: drafter.MARKER + '\nrequirement' });
  assert.strictEqual(vs.calls.requests.length, 2);
  assert.match(posts.filter((p) => p.type === 'draft-result')[0].text, /fs-draft/);
});

test('draft: rejects prompts without the marker and reports a missing model', async () => {
  const vs = fakeVscode({ noModel: true });
  const { r, posts } = router(vs);
  assert.strictEqual(await r.handle({ type: 'draft', prompt: 'no marker' }), false);
  await r.handle({ type: 'draft', prompt: drafter.MARKER + '\nx' });
  assert.strictEqual(posts.filter((p) => p.type === 'draft-error')[0].code, 'NO_MODEL');
});

/* ------------------------------------------------------ Copilot Chat buttons */
test('open-chat sends automatically unless chatAutoSend is off; ask mode for FS review', async () => {
  let vs = fakeVscode();
  let { r } = router(vs);
  await r.handle({ type: 'open-chat', agent: 'dewa-abap', prompt: 'Implement …' });
  assert.strictEqual(vs.calls.commands[0].args.isPartialQuery, false);
  assert.strictEqual(vs.calls.commands[0].args.mode, 'dewa-abap');
  await r.handle({ type: 'open-chat', agent: 'ask', prompt: 'Review this functional specification …' });
  assert.strictEqual(vs.calls.commands[1].args.mode, 'ask');
  assert.strictEqual(await r.handle({ type: 'open-chat', agent: 'some-other-agent', prompt: 'x' }), false);
  vs = fakeVscode({ config: { chatAutoSend: false } });
  ({ r } = router(vs));
  await r.handle({ type: 'open-chat', agent: 'dewa-abap', prompt: 'Implement …' });
  assert.strictEqual(vs.calls.commands[0].args.isPartialQuery, true);
});

test('draft in Copilot Chat opens agent mode with the submit-draft hint', async () => {
  const vs = fakeVscode();
  const { r, posts } = router(vs);
  await r.handle({ type: 'draft', mode: 'chat', prompt: drafter.MARKER + '\nrequirement' });
  const open = vs.calls.commands.find((c) => c.id === 'workbench.action.chat.open');
  assert.strictEqual(open.args.mode, 'agent');
  assert.strictEqual(open.args.isPartialQuery, false);
  assert.match(open.args.query, /^FS-DRAFT v1[\s\S]*dewa_submitFsDraft/);
  assert.strictEqual(vs.calls.requests.length, 0);
  assert.ok(posts.some((p) => p.type === 'draft-progress' && /Copilot Chat is drafting/.test(p.text)));
  assert.strictEqual(await r.handle({ type: 'draft', mode: 'other', prompt: drafter.MARKER }), false);
});

test('submit-draft tool delivers a valid draft and refuses anything else', async () => {
  const vs = fakeVscode();
  const got = [];
  let open = true;
  submitTool.registerDraft(vs, async (d) => { if (open) got.push(d); return open; });
  const tool = vs.calls.registered[submitTool.DRAFT_TOOL_NAME];
  const text = async (input) => (await tool.invoke({ input: input })).content[0].value;
  assert.match(await text({ kind: 'fs-draft', version: 1, frs: [{ title: 'Log a complaint' }] }), /sent to the Spec Builder/);
  assert.strictEqual(got.length, 1);
  assert.match(await text({ kind: 'dewa-sap-context-pack' }), /^Not sent/);
  assert.match(await text({ kind: 'fs-draft', version: 1, frs: [{ title: 'x'.repeat(250000) }] }), /too large/);
  open = false;
  assert.match(await text({ kind: 'fs-draft', version: 1 }), /panel is not open/);
  assert.strictEqual(got.length, 1);
});

test('deliverDraft posts the draft to the open panel as a draft-result', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-'));
  const vs = fakeVscode();
  const b = panel.createSpecBuilder(vs, fakeContext(dir), {});
  assert.strictEqual(await b.deliverDraft({ kind: 'fs-draft' }), false);
  b.open();
  assert.strictEqual(await b.deliverDraft({ kind: 'fs-draft', version: 1 }), true);
  const m = vs.calls.panel.webview.posted.pop();
  assert.strictEqual(m.type, 'draft-result');
  assert.match(m.text, /```json\n\{"kind":"fs-draft"/);
});

/* ------------------------------------------------- read an existing program */
const programReader = require('../src/programReader');
const PROG_JSON = '```json\n{"kind":"fs-draft","version":1,"currentLogic":"Lists open items","programs":[{"type":"PROG","name":"ZFI_AGEING","role":"main"}]}\n```';

test('program reader: read tools only, own instructions, returns the fs-draft', async () => {
  const vs = fakeVscode({ script: [[{ call: ['abap_adt_get_object', { name: 'ZFI_AGEING' }] }, { call: ['abap_adt_create_object', { name: 'X' }] }], [{ text: PROG_JSON }]] });
  const text = await programReader.run(vs, { prompt: programReader.MARKER + '\nObjects to read: ZFI_AGEING', allowPatterns: runner.DEFAULT_ALLOW });
  assert.match(text, /ZFI_AGEING/);
  assert.deepStrictEqual(vs.calls.invoked, ['abap_adt_get_object']);
  assert.ok(!vs.calls.requests[0].tools.includes('abap_adt_create_object'));
  const first = vs.calls.requests[0].messages[0].content;
  assert.match(first, /READ ONLY/);
  assert.match(first, /fs-draft/);
  assert.doesNotMatch(first, /dewa-sap-context-pack/);
});

test('program reader: repair turn asks for the fs-draft when the answer has none', async () => {
  const vs = fakeVscode({ script: [[{ text: 'The program lists open items.' }], [{ text: PROG_JSON }]] });
  const text = await programReader.run(vs, { prompt: programReader.MARKER + '\nx', allowPatterns: runner.DEFAULT_ALLOW });
  assert.strictEqual(vs.calls.requests.length, 2);
  assert.deepStrictEqual(vs.calls.requests[1].tools, []);
  assert.match(vs.calls.requests[1].messages.pop().content, /fs-draft/);
  assert.match(text, /currentLogic/);
});

test('read-program route: auto streams progress and returns a draft-result; chat opens dewa-fs-discovery', async () => {
  let vs = fakeVscode({ script: [[{ call: ['abap_adt_get_object', { name: 'ZFI_AGEING' }] }], [{ text: PROG_JSON }]] });
  let { r, posts } = router(vs);
  assert.strictEqual(await r.handle({ type: 'read-program', mode: 'auto', prompt: 'no marker' }), false);
  await r.handle({ type: 'read-program', mode: 'auto', prompt: programReader.MARKER + '\nObjects to read: ZFI_AGEING' });
  assert.ok(posts.some((p) => p.type === 'draft-progress' && p.key && /ZFI_AGEING/.test(p.text)));
  assert.match(posts.filter((p) => p.type === 'draft-result')[0].text, /ZFI_AGEING/);
  vs = fakeVscode();
  ({ r, posts } = router(vs));
  await r.handle({ type: 'read-program', mode: 'chat', prompt: programReader.MARKER + '\nx' });
  const open = vs.calls.commands.find((c) => c.id === 'workbench.action.chat.open');
  assert.strictEqual(open.args.mode, 'dewa-fs-discovery');
  assert.match(open.args.query, /dewa_submitFsDraft/);
});

test('the discovery agent can hand a program draft back', () => {
  const agent = fs.readFileSync(path.join(__dirname, '../agents/dewa-fs-discovery.agent.md'), 'utf8');
  assert.match(agent, /tools:.*'dewa_submitFsDraft'/);
  assert.match(agent, /FS-PROGRAM v1/);
});

/* ------------------------------------------- check & read in SAP (development spec) */
const devReader = require('../src/devReader');
const DEV_JSON = '```json\n{"kind":"dewa-dev-context","version":1,"checked":[{"name":"VBRK","result":"verified"}],"objects":[{"name":"VBRK","type":"Table","summary":"Billing header"}]}\n```';

test('read-dev route: auto reads with read tools only and returns a devctx-result; chat opens dewa-fs-discovery', async () => {
  let vs = fakeVscode({ script: [[{ call: ['abap_adt_get_object', { name: 'VBRK' }] }], [{ text: DEV_JSON }]] });
  let { r, posts } = router(vs);
  assert.strictEqual(await r.handle({ type: 'read-dev', mode: 'auto', prompt: 'no marker' }), false);
  assert.strictEqual(await r.handle({ type: 'read-dev', mode: 'other', prompt: devReader.MARKER }), false);
  await r.handle({ type: 'read-dev', mode: 'auto', prompt: devReader.MARKER + '\nObjects to check: VBRK' });
  // write tools and the builder's own submit tools are never offered
  const offered = vs.calls.requests[0].tools;
  assert.ok(offered.indexOf('abap_adt_get_object') >= 0);
  assert.ok(!offered.some((t) => /create|activate|submit/i.test(t)));
  assert.ok(posts.some((p) => p.type === 'devctx-progress' && p.key && /VBRK/.test(p.text)));
  assert.match(posts.filter((p) => p.type === 'devctx-result')[0].text, /dewa-dev-context/);
  vs = fakeVscode();
  ({ r, posts } = router(vs));
  await r.handle({ type: 'read-dev', mode: 'chat', prompt: devReader.MARKER + '\nx' });
  const open = vs.calls.commands.find((c) => c.id === 'workbench.action.chat.open');
  assert.strictEqual(open.args.mode, 'dewa-fs-discovery');
  assert.match(open.args.query, /dewa_submitDevContext/);
});

test('read-dev asks again for the JSON when the model forgets it', async () => {
  const vs = fakeVscode({ script: [[{ text: 'VBRK exists.' }], [{ text: DEV_JSON }]] });
  const { r, posts } = router(vs);
  await r.handle({ type: 'read-dev', mode: 'auto', prompt: devReader.MARKER + '\nx' });
  assert.match(posts.filter((p) => p.type === 'devctx-result')[0].text, /dewa-dev-context/);
  assert.strictEqual(vs.calls.requests.length, 2);
  assert.deepStrictEqual(vs.calls.requests[1].tools, []);
});

test('submit-dev tool delivers a valid SAP check and refuses anything else', async () => {
  const vs = fakeVscode();
  const got = [];
  let open = true;
  submitTool.registerDev(vs, async (d) => { if (open) got.push(d); return open; });
  const tool = vs.calls.registered[submitTool.DEV_TOOL_NAME];
  const text = async (input) => (await tool.invoke({ input: input })).content[0].value;
  assert.match(await text({ kind: 'dewa-dev-context', version: 1, checked: [] }), /sent to the Spec Builder/);
  assert.strictEqual(got.length, 1);
  assert.match(await text({ kind: 'fs-draft' }), /^Not sent/);
  assert.match(await text({ kind: 'dewa-dev-context', version: 1, objects: [{ summary: 'x'.repeat(500000) }] }), /too large/);
  open = false;
  assert.match(await text({ kind: 'dewa-dev-context', version: 1 }), /panel is not open/);
});

test('deliverDev posts the SAP check to the open panel; the tool is registered and declared', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-'));
  const vs = fakeVscode();
  const b = panel.createSpecBuilder(vs, fakeContext(dir), {});
  assert.strictEqual(await b.deliverDev({ kind: 'dewa-dev-context' }), false);
  b.open();
  assert.strictEqual(await b.deliverDev({ kind: 'dewa-dev-context', version: 1 }), true);
  const m = vs.calls.panel.webview.posted.pop();
  assert.strictEqual(m.type, 'devctx-result');
  assert.match(m.text, /"kind":"dewa-dev-context"/);
  const vs2 = fakeVscode();
  index.activate(fakeContext(fs.mkdtempSync(path.join(os.tmpdir(), 'sb-'))), vs2);
  assert.ok(vs2.calls.registered.dewa_submitDevContext);
  const decl = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.contributes.json'), 'utf8')).contributes.languageModelTools;
  assert.ok(decl.some((t) => t.name === 'dewa_submitDevContext'));
  const agent = fs.readFileSync(path.join(__dirname, '../agents/dewa-fs-discovery.agent.md'), 'utf8');
  assert.match(agent, /tools:.*'dewa_submitDevContext'/);
  assert.match(agent, /DEV-CONTEXT v1/);
});

/* --------------------------------------------------- approval gates and audit trail */
test('the auth message carries the approval, guardrail and usage policy from the settings', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sb-'));
  const vs = fakeVscode({ config: { gates: 'warn', 'approvers.functional': ['Alice'], 'approvers.technical': ['bob', 7], masking: false, telemetry: 'off', 'models.allowed': ['gpt-5*'] } });
  const b = panel.createSpecBuilder(vs, fakeContext(dir), {});
  const auth = await b.getAuth();
  assert.deepStrictEqual(auth.policy, { gates: 'warn', requireSapCheck: true, approvers: { functional: ['Alice'], technical: ['bob', '7'] },
    masking: false, maskingPatterns: [], telemetry: 'off', modelsAllowed: ['gpt-5*'], namespaces: {} });
  const def = await panel.createSpecBuilder(fakeVscode(), fakeContext(dir), {}).getAuth();
  assert.strictEqual(def.policy.gates, 'enforce'); // enforced unless IT relaxes it
  assert.deepStrictEqual(def.policy.approvers, { functional: [], technical: [] });
  assert.strictEqual(def.policy.masking, true); // masking and local usage statistics are on by default
  assert.strictEqual(def.policy.telemetry, 'local');
  const decl = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.contributes.json'), 'utf8')).contributes.configuration.properties;
  assert.strictEqual(decl['dewaSpecBuilder.gates'].default, 'enforce');
  assert.ok(decl['dewaSpecBuilder.approvers.functional'] && decl['dewaSpecBuilder.approvers.technical'] && decl['dewaSpecBuilder.gates.requireSapCheck']);
  assert.strictEqual(decl['dewaSpecBuilder.namespaces'].type, 'object');
  assert.ok(decl['dewaSpecBuilder.models.allowed'] && decl['dewaSpecBuilder.masking.patterns'] && decl['dewaSpecBuilder.telemetry'].enum.join() === 'local,off');
});

test('audit entries are appended as JSON lines to .dewa/audit/<spec-id>.jsonl; bad input is refused', async () => {
  const vs = fakeVscode();
  const files = {};
  vs.workspace.fs.createDirectory = async function () {};
  vs.workspace.fs.readFile = async function (uri) { if (!(uri.fsPath in files)) throw new Error('missing'); return files[uri.fsPath]; };
  vs.workspace.fs.writeFile = async function (uri, bytes) { files[uri.fsPath] = Buffer.from(bytes); };
  const { r } = router(vs);
  const entry = (type) => ({ type: 'audit', specId: 'xabc123', kind: 'functional', title: 'Vendor ageing', entry: { at: '2026-11-10T10:00:00Z', by: 'alice', type: type, data: { gate: 'G1' } } });
  assert.strictEqual(await r.handle(entry('approved')), true);
  assert.strictEqual(await r.handle(entry('handoff')), true);
  const file = path.join('/ws', '.dewa', 'audit', 'xabc123.jsonl');
  const lines = files[file].toString('utf8').trim().split('\n').map(JSON.parse);
  assert.deepStrictEqual(lines.map((l) => l.type), ['approved', 'handoff']);
  assert.strictEqual(lines[0].by, 'alice');
  assert.strictEqual(await r.handle(Object.assign(entry('x'), { specId: '../evil' })), false);
  assert.strictEqual(await r.handle({ type: 'audit', specId: 'xabc123' }), false);
  await r.handle({ type: 'open-settings' });
  assert.ok(vs.calls.commands.some((c) => c.id === 'workbench.action.openSettings'));
});

test('the dewa-fiori agent file: front matter, SAP Fiori / UI5 / ADT tools, the grounding, check and deploy rules', () => {
  const md = fs.readFileSync(path.join(__dirname, '../agents/dewa-fiori.agent.md'), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(md);
  assert.ok(fm, 'front matter');
  assert.match(fm[1], /^description: .*SAP Fiori apps/m);
  assert.match(fm[1], /^tools: \['fiori-mcp\/\*', 'ui5-mcp\/\*', 'adt-mcp-server\/\*'/m);
  for (const rule of [/DEWA-FIORI v1/, /starts? with \*\*STOP\*\*/, /download_odata_service_metadata/, /generate_fiori_app_odata/,
    /list_functionality` → `get_functionality_details` → `execute_functionality/, /Never edit `webapp\/localService\/\*\*\/metadata\.xml`/,
    /Never write or change backend objects/, /FF_SIMPLE/, /get_api_reference/, /run_manifest_validation/, /run_ui5_linter/, /npm run build/,
    /\*\*`CONFIRM CHANGE`\*\*/, /\*\*`CONFIRM DEPLOY`\*\*/, /Never deploy to production/, /SAP_UX_FIORI_TOOLS_DISABLE_TELEMETRY=true/]) assert.match(md, rule);
  const skill = fs.readFileSync(path.join(__dirname, '../../docs/agent-kit/skills/fiori-build/SKILL.md'), 'utf8');
  assert.match(skill, /^---\nname: fiori-build\n/);
  assert.ok(skill.includes(md.split('\n---\n')[1].slice(0, 400)), 'skill body = agent body');
  const mcp = JSON.parse(fs.readFileSync(path.join(__dirname, '../../docs/agent-kit/fiori/mcp.example.json'), 'utf8'));
  assert.match(mcp.servers['fiori-mcp'].args.join(' '), /@sap-ux\/fiori-mcp-server@\d+\.\d+\.\d+/, 'pinned');
  assert.match(mcp.servers['ui5-mcp'].args.join(' '), /@ui5\/mcp-server@\d+\.\d+\.\d+/, 'pinned');
  assert.strictEqual(mcp.servers['fiori-mcp'].env.SAP_UX_FIORI_TOOLS_DISABLE_TELEMETRY, 'true');
});

test('the panel accepts the dewa-fiori agent for Copilot Chat', async () => {
  const vs = fakeVscode();
  const { r } = router(vs);
  await r.handle({ type: 'open-chat', agent: 'dewa-fiori', prompt: 'DEWA-FIORI v1 …' });
  const open = vs.calls.commands.filter((c) => c.id === 'workbench.action.chat.open').pop();
  assert.strictEqual(open.args.mode, 'dewa-fiori');
  assert.match(open.args.query, /^DEWA-FIORI v1/);
});

test('the dewa-fiori-review agent file: tools, read-only review, the check catalogue, evidence, CONFIRM FIX', () => {
  const md = fs.readFileSync(path.join(__dirname, '../agents/dewa-fiori-review.agent.md'), 'utf8');
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(md);
  assert.ok(fm, 'front matter');
  assert.match(fm[1], /^description: Reviews SAP Fiori \/ SAPUI5 front-end apps/m);
  assert.match(fm[1], /^tools: \['ui5-mcp\/\*', 'fiori-mcp\/\*', 'adt-mcp-server\/\*', 'search', 'runCommands', 'edit'\]$/m);
  for (const rule of [/DEWA-FIORI-REVIEW v1/, /Tools present\?/, /Evidence or it is not a finding/, /never change a file during the review/,
    /\*\*`CONFIRM FIX`\*\*/, /run_ui5_linter/, /run_manifest_validation/, /@sap-ux\/eslint-plugin-fiori-tools/, /npm audit --omit=dev/, /npm run build/,
    /### SEC – security layers/, /innerHTML/, /sap\.ui\.core\.HTML/, /eval`, `new Function`/, /\$filter`, keys or binding paths built by string concatenation/,
    /open redirect/, /CSRF/, /authorization master/, /@AccessControl\.authorizationCheck/, /passwords, tokens, API keys/, /frameOptions/, /ignoreCertError/,
    /### STD – SAP standards/, /jQuery\.sap\.\*/, /IAsyncContentCreation/, /i18n\.properties/, /right-to-left/, /WCAG 2\.1 AA/, /Horizon/,
    /### PERF – performance/, /autoExpandSelect/, /N\+1/, /growing/, /onExit/, /### TEST/, /### SPEC – against the Technical spec/,
    /Approve \/ Approve with fixes \/ Reject/, /Never\*\* change backend objects, `webapp\/localService\/\*\*\/metadata\.xml`/, /never deploy/]) assert.match(md, rule);
  const skill = fs.readFileSync(path.join(__dirname, '../../docs/agent-kit/skills/fiori-review/SKILL.md'), 'utf8');
  assert.match(skill, /^---\nname: fiori-review\n/);
  assert.strictEqual(skill.split('\n---\n')[1], md.split('\n---\n')[1], 'skill body = agent body');
  const build = fs.readFileSync(path.join(__dirname, '../agents/dewa-fiori.agent.md'), 'utf8');
  assert.match(build, /Recommend a review with `dewa-fiori-review`/);
});

test('the panel accepts the dewa-fiori-review agent for Copilot Chat', async () => {
  const vs = fakeVscode();
  const { r } = router(vs);
  await r.handle({ type: 'open-chat', agent: 'dewa-fiori-review', prompt: 'DEWA-FIORI-REVIEW v1 …' });
  const open = vs.calls.commands.filter((c) => c.id === 'workbench.action.chat.open').pop();
  assert.strictEqual(open.args.mode, 'dewa-fiori-review');
});

test('read-program route: the builder may ask for a shorter SAP time budget (quick BRD search), never a longer one', async () => {
  const pr = require('../src/programReader');
  const orig = pr.run;
  const seen = [];
  pr.run = async function (vs, opts) { seen.push([opts.maxRounds, opts.budgetMs]); return 'ok'; };
  try {
    const vs = fakeVscode();
    const { r } = router(vs);
    await r.handle({ type: 'read-program', mode: 'auto', prompt: pr.MARKER + '\nquick', maxRounds: 3, budgetSeconds: 90 });
    await r.handle({ type: 'read-program', mode: 'auto', prompt: pr.MARKER + '\nfull', maxRounds: 8 });
    await r.handle({ type: 'read-program', mode: 'auto', prompt: pr.MARKER + '\nlonger', budgetSeconds: 3600 });
    assert.deepStrictEqual(seen, [[3, 90000], [8, 300000], [25, 300000]]);
  } finally {
    pr.run = orig;
  }
});

test('ts-draft route: TS-DRAFT v1 only, results as tsdraft-* (FS drafts keep draft-*); the runner accepts a dewa-ts-draft answer', async () => {
  const dr = require('../src/draftRunner');
  assert.ok(dr.hasTsDraft('x ```json\n{"kind": "dewa-ts-draft", "version": 1}\n```'));
  assert.ok(!dr.hasTsDraft('{"kind":"fs-draft","frs":[]}'));
  const orig = dr.run;
  const seen = [];
  dr.run = async function (vs, opts) { seen.push(opts.prompt.slice(0, 11)); return '{"kind":"dewa-ts-draft"}'; };
  try {
    const vs = fakeVscode();
    const { r, posts } = router(vs);
    assert.strictEqual(await r.handle({ type: 'ts-draft', mode: 'auto', prompt: 'FS-DRAFT v1\nx' }), false, 'FS prompt not on the TS route');
    await r.handle({ type: 'ts-draft', mode: 'auto', prompt: 'TS-DRAFT v1\ncomplete' });
    assert.deepStrictEqual(seen, ['TS-DRAFT v1']);
    assert.ok(posts.some((p) => p.type === 'tsdraft-result' && /dewa-ts-draft/.test(p.text)));
    assert.ok(!posts.some((p) => p.type === 'draft-result'));
    await r.handle({ type: 'ts-draft', mode: 'chat', prompt: 'TS-DRAFT v1\nchat' });
    const open = vs.calls.commands.filter((c) => c.id === 'workbench.action.chat.open').pop();
    assert.match(open.args.query, /^TS-DRAFT v1[\s\S]*Do not edit any files and do not call any tools/);
  } finally {
    dr.run = orig;
  }
});

test('the panel opens Copilot\'s built-in agent mode for non-SAP specs (DEWA-GENERIC v1)', async () => {
  const vs = fakeVscode();
  const { r } = router(vs);
  await r.handle({ type: 'open-chat', agent: 'agent', prompt: 'DEWA-GENERIC v1\nImplement …' });
  const open = vs.calls.commands.filter((c) => c.id === 'workbench.action.chat.open').pop();
  assert.ok(open, 'Copilot Chat opened');
  assert.match(open.args.query, /^DEWA-GENERIC v1/);
});
