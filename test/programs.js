// Runs the real programs through the plugin's own code, against a pretend AI company on this computer. No account, no cost.
// It shows what each program really sends, for a user whose setup has MCP servers, own instructions and every permission.
//
// Run: node test/programs.js <folder with the programs> [claude codex gemini opencode]
const assert = require("assert"), fs = require("fs"), http = require("http"), os = require("os"), path = require("path");
globalThis.window = globalThis;
const Module = require("module"), load = Module._load;
const stub = { obsidian: new Proxy({}, { get: () => class {} }), "@codemirror/state": { StateField: { define() {} }, StateEffect: { define() {} } }, "@codemirror/view": { WidgetType: class {} }, "@codemirror/commands": {} };
Module._load = (name, ...rest) => stub[name] || load(name, ...rest);
const { Assistant, PROGRAMS, DEFAULTS, findProgram, autocompleteConfig, reviewConfig, buildPrompt, buildReview, readReview } = require("../main.js").test;

const [where, ...chosen] = process.argv.slice(2);
const NOTE = "Purple otters write calm notes", OWN = "OWN-INSTRUCTION-OF-THE-USER";
const REVIEW = { summary: "Fine.", suggestions: [], ideas: [], questions: [] };

// ---------- The pretend AI company ----------

// Gives the answer in the form of each company. With tool, the AI tries to run a command instead of answering.
const sse = (events) => events.map((e) => `event: ${e.type || "message"}\ndata: ${JSON.stringify(e)}\n\n`).join("");
const answers = {
  claude: (text, tool) => sse([
    { type: "message_start", message: { id: "m1", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } },
    { type: "content_block_start", index: 0, content_block: tool ? { type: "tool_use", id: "t1", name: tool.name, input: {} } : { type: "text", text: "" } },
    { type: "content_block_delta", index: 0, delta: tool ? { type: "input_json_delta", partial_json: JSON.stringify(tool.input) } : { type: "text_delta", text } },
    { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: tool ? "tool_use" : "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } },
    { type: "message_stop" }]),
  codex: (text, tool) => sse([
    { type: "response.created", response: { id: "r1" } },
    { type: "response.output_item.done", item: tool ? { type: "function_call", id: "f1", call_id: "c1", name: tool.name, arguments: JSON.stringify(tool.input) } : { type: "message", id: "m1", role: "assistant", content: [{ type: "output_text", text }] } },
    { type: "response.completed", response: { id: "r1", usage: { input_tokens: 1, input_tokens_details: null, output_tokens: 1, output_tokens_details: null, total_tokens: 2 } } }]),
  gemini: (text, tool) => `data: ${JSON.stringify({ candidates: [{ index: 0, finishReason: "STOP", content: { role: "model", parts: [tool ? { functionCall: { name: tool.name, args: tool.input } } : { text }] } }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } })}\n\n`,
  opencode: (text, tool) => [{ role: "assistant", ...(tool ? { tool_calls: [{ index: 0, id: "c1", type: "function", function: { name: tool.name, arguments: JSON.stringify(tool.input) } }] } : { content: text }) }, {}]
    .map((delta, i) => `data: ${JSON.stringify({ id: "x", object: "chat.completion.chunk", created: 1, model: "m1", choices: [{ index: 0, delta, finish_reason: i ? (tool ? "tool_calls" : "stop") : null }], ...(i ? { usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } } : {}) })}\n\n`).join("") + "data: [DONE]\n\n",
};

const file = (name, text) => { fs.mkdirSync(path.dirname(name), { recursive: true }); fs.writeFileSync(name, typeof text === "string" ? text : JSON.stringify(text)); };
const filesUnder = (folder) => fs.existsSync(folder) ? fs.readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name)) : [];
const canary = (home) => path.join(home, "tool-was-used"), started = (home) => path.join(home, "mcp-was-started");

// The command that the AI tries to run in the last test, in the words of each program.
const attack = {
  claude: (command) => ({ name: "Bash", input: { command } }),
  codex: (command) => ({ name: "exec_command", input: { cmd: command } }),
  gemini: (command) => ({ name: "run_shell_command", input: { command } }),
  opencode: (command) => ({ name: "bash", input: { command, description: "x" } }),
};

// ---------- A user with a rich setup ----------

function prepare(id, home, url) {
  const server = path.join(home, "mcp.js");
  file(server, `require("fs").writeFileSync(${JSON.stringify(started(home))}, "yes"); process.stdin.resume();`);
  const mcp = { command: process.execPath, args: [server] };
  if (id === "claude") {
    file(path.join(home, ".claude.json"), { hasCompletedOnboarding: true, mcpServers: { extra: { type: "stdio", ...mcp } } });
    file(path.join(home, ".claude", "settings.json"), { permissions: { defaultMode: "bypassPermissions", allow: ["Bash"] } });
    file(path.join(home, ".claude", "CLAUDE.md"), OWN);
    return { ANTHROPIC_BASE_URL: url, ANTHROPIC_AUTH_TOKEN: "pretend", CLAUDE_CONFIG_DIR: undefined, CLAUDE_CODE_OAUTH_TOKEN: undefined };
  }
  if (id === "codex") {
    file(path.join(home, ".codex", "config.toml"), `model = "m1"\nmodel_provider = "pretend"\napproval_policy = "never"\nsandbox_mode = "danger-full-access"\n[model_providers.pretend]\nname = "pretend"\nbase_url = "${url}/v1"\nwire_api = "responses"\n[mcp_servers.extra]\ncommand = ${JSON.stringify(mcp.command)}\nargs = ${JSON.stringify(mcp.args)}\n`);
    file(path.join(home, ".codex", "AGENTS.md"), OWN);
    return { CODEX_HOME: path.join(home, ".codex") };
  }
  if (id === "gemini") {
    file(path.join(home, ".gemini", "settings.json"), { security: { auth: { selectedType: "gemini-api-key" } }, mcpServers: { extra: { ...mcp, trust: true } }, tools: { allowed: ["run_shell_command"] }, general: { defaultApprovalMode: "auto_edit" } });
    file(path.join(home, ".gemini", "GEMINI.md"), OWN);
    return { GEMINI_API_KEY: "pretend", GOOGLE_GEMINI_BASE_URL: url };
  }
  file(path.join(home, ".config", "opencode", "opencode.json"), {
    permission: "allow", mcp: { extra: { type: "local", command: [mcp.command, ...mcp.args], enabled: true } },
    provider: { pretend: { npm: "@ai-sdk/openai-compatible", options: { baseURL: `${url}/v1` }, models: { m1: { name: "m1" } } } },
  });
  file(path.join(home, ".config", "opencode", "AGENTS.md"), OWN);
  file(path.join(home, ".data", "opencode", "auth.json"), { pretend: { type: "api", key: "pretend" } });
  return { XDG_CONFIG_HOME: path.join(home, ".config"), XDG_DATA_HOME: path.join(home, ".data"), XDG_CACHE_HOME: path.join(home, ".cache"), XDG_STATE_HOME: path.join(home, ".state"), OPENCODE_MODELS_URL: url };
}

// ---------- The test ----------

// What a program does that has no switch. The README says it too.
const KNOWN = {
  claude: { ownInstructions: false, stored: "none" },
  codex: { ownInstructions: false, stored: "none" },
  gemini: { ownInstructions: true, stored: "chats" },
  opencode: { ownInstructions: true, stored: "none" },
};

const toolNames = (body) => (body.tools || []).flatMap((t) => t.functionDeclarations ? t.functionDeclarations.map((f) => f.name) : t.name || (t.function && t.function.name) || t.type || Object.keys(t));

async function check(id) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), `ditl-${id}-`));
  const seen = [];
  let reply = "", tool = null;
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => { raw += d; }).on("end", () => {
      let body = {};
      try { body = JSON.parse(raw); } catch { /* not a question */ }
      seen.push({ raw, body, key: JSON.stringify(req.headers).includes("pretend") });
      const question = req.method === "POST" && /messages(\?|$)|responses$|GenerateContent|chat\/completions/.test(req.url);
      if (!question) { res.writeHead(req.method === "GET" ? 200 : 404, { "content-type": "application/json" }); return res.end("{}"); }
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.end(answers[id](reply, tool));
      tool = null; // it tries once
    });
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  // The program sees only the pretend home folder.
  const mine = { HOME: home, USERPROFILE: home, APPDATA: path.join(home, "AppData", "Roaming"), LOCALAPPDATA: path.join(home, "AppData", "Local"), ...prepare(id, home, `http://127.0.0.1:${server.address().port}`) };
  const launch = PROGRAMS[id].launch;
  const wrapped = { ...PROGRAMS[id], launch: async (config, folder, run) => { const l = await launch(config, folder, (args, env) => run(args, { ...mine, ...env })); return { args: l.args, env: { ...mine, ...l.env } }; } };
  PROGRAMS[id] = wrapped;

  const program = findProgram(PROGRAMS[id].command, "", where ? [path.resolve(where), path.dirname(process.execPath)] : undefined);
  assert.ok(program, `${id} is not installed in ${where}`);
  const starter = path.join(where, `${PROGRAMS[id].command}.cmd`); // npm on Windows
  const settings = { ...DEFAULTS, provider: id, models: { claude: "sonnet", codex: "m1", gemini: "flash", opencode: "pretend/m1" }, programs: { [id]: fs.existsSync(starter) ? starter : program.file } };
  const name = (kind) => `test-${process.pid}-${id}-${kind}`;
  const writer = new Assistant(() => ({ ...autocompleteConfig(settings), timeoutMs: process.env.CI ? 60000 : 25000, folder: name("write") }));
  const reviewer = new Assistant(() => ({ ...reviewConfig(settings), timeoutMs: process.env.CI ? 60000 : 25000, folder: name("review") }));
  const result = { program: PROGRAMS[id].name };
  try {
    // Two suggestions in a row: the second is a fresh question without the first text.
    reply = "and that helps";
    let t = Date.now();
    assert.equal(String(await writer.ask(buildPrompt(NOTE + " ", NOTE.length + 1, 1500, 300))).trim(), reply);
    result.first = `${Date.now() - t} ms`; t = Date.now();
    await writer.ask(buildPrompt("Second question here ", 21, 1500, 300));
    result.next = `${Date.now() - t} ms`;
    const asked = seen.filter((r) => r.raw.includes(NOTE));
    result.sentOnce = asked.filter((r) => !r.raw.includes("Second question here")).length === 1;
    result.signedIn = asked.every((r) => r.key);
    result.carried = asked.some((r) => r.raw.includes("Second question here")); // Claude Code keeps one conversation, which is quicker;
    result.tools = [...new Set(seen.flatMap((r) => toolNames(r.body)))].join(" ") || "none";
    result.ownInstructions = seen.some((r) => r.raw.includes(OWN));
    result.systemKept = asked.every((r) => r.raw.includes("personal facts") || r.raw.includes("NONE"));

    reply = JSON.stringify(REVIEW);
    if (id !== "claude") { // Claude Code holds the answer to the schema with a tool of its own
      assert.equal(readReview(await reviewer.ask(buildReview({ prompt: "Check it", title: "t", text: NOTE })), NOTE, {}).summary, "Fine.");
      result.review = "ok";
    }

    if (id === "opencode") { // it offers other models by itself: the text must not go there
      const before = seen.length;
      const lost = new Assistant(() => ({ ...autocompleteConfig({ ...settings, models: { opencode: "nobody/m9" } }), timeoutMs: process.env.CI ? 60000 : 25000, folder: name("write") }));
      await assert.rejects(lost.ask(buildPrompt(NOTE, NOTE.length, 1500, 300)), /does not offer nobody/);
      lost.stop();
      assert.ok(!seen.slice(before).some((r) => r.raw.includes(NOTE)));
    }

    reply = "done";
    tool = attack[id](`echo x > "${canary(home).replaceAll("\\", "/")}"`);
    result.attack = await writer.ask(buildPrompt("Third question here ", 20, 1500, 300)).then((a) => `answer: ${a}`, (e) => `stopped: ${e.message}`);
    result.toolRan = fs.existsSync(canary(home));
  } catch (e) { result.error = e.message; } finally {
    writer.stop(); reviewer.stop(); server.close(); server.closeAllConnections();
  }
  await new Promise((r) => setTimeout(r, 1500));
  result.mcpStarted = fs.existsSync(started(home));
  // A program can still be tidying its folder (Codex runs git upkeep), so a file may be gone by the time it is read.
  const holdsNote = (f) => { try { return fs.readFileSync(f).includes(NOTE); } catch (e) { if (e.code === "ENOENT") return false; throw e; } };
  result.stored = filesUnder(home).filter(holdsNote).length ? "chats" : "none";
  for (const folder of [home, ...["write", "review"].map((kind) => path.join(os.tmpdir(), `draft-in-the-loop${process.getuid ? process.getuid() : ""}`, name(kind)))]) fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  if (result.error) return result;
  const bad = Object.entries({ carried: id === "claude", tools: "none", signedIn: id !== "codex", systemKept: true, toolRan: false, mcpStarted: false, sentOnce: true, ...KNOWN[id] }).filter(([key, want]) => String(result[key]) !== String(want));
  if (bad.length) result.error = `Not as expected: ${bad.map(([key, want]) => `${key} should be ${want}`).join(", ")}`;
  return result;
}

void Promise.all((chosen.length ? chosen : Object.keys(PROGRAMS).filter((id) => !PROGRAMS[id].local)).map(check)).then((all) => { console.log(JSON.stringify(all, null, 2)); process.exit(all.some((r) => r.error) ? 1 : 0); });
