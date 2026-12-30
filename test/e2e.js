// Drives a separate Obsidian (own profile, throwaway vault). Started by run-e2e.ps1: node e2e.js <part> <port> <folder for pictures>
const [PART, PORT, SHOTS] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page" && t.url.includes("index.html")); } catch {}
    if (!page) await sleep(500);
  }
  if (!page) throw new Error("test Obsidian did not open");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  ws.onclose = () => { console.error(PART, "ERROR: test Obsidian closed too early"); process.exit(1); };
  let id = 0; const open = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (open.has(d.id)) { open.get(d.id)(d); open.delete(d.id); } };
  const cdp = (method, params = {}) => new Promise((r) => { open.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (code) => {
    const r = await cdp("Runtime.evaluate", { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "page error");
    return r.result.result.value;
  };
  const key = async (k, code) => { for (const type of ["rawKeyDown", "keyUp"]) await cdp("Input.dispatchKeyEvent", { type, key: k, code: k, windowsVirtualKeyCode: code }); };
  const type = (text) => cdp("Input.insertText", { text });
  let failed = 0;
  const check = (name, ok, extra = "") => { if (!ok) failed++; console.log(`${ok ? "pass" : "FAIL"} | ${name} ${extra}`); };
  const waitFor = async (code, ms = 8000) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await run(code); if (v) return v; await sleep(100); } return null; };
  const GHOST = `return document.querySelector(".draft-in-the-loop-ghost")?.textContent || ""`;
  const TEXT = `return app.workspace.getLeavesOfType("markdown")[0].view.editor.getValue()`;
  const note = async (p, text) => {
    await run(`const p=${JSON.stringify(p)}; const old=app.vault.getAbstractFileByPath(p); if(old) await app.vault.delete(old);
      const dir=p.slice(0,p.lastIndexOf("/")); if(!app.vault.getAbstractFileByPath(dir)) await app.vault.createFolder(dir);
      const f=await app.vault.create(p, ${JSON.stringify(text)}); await app.workspace.getLeaf(false).openFile(f,{state:{mode:"source"}});
      const e=app.workspace.activeEditor.editor; e.focus(); e.setCursor(e.offsetToPos(e.getValue().length));`);
    await sleep(300);
  };
  const stub = (reply) => run(`const c=P(); c.writer.calls=0; c.writer.ask=async()=>{c.writer.calls++; await sleep(50); return ${JSON.stringify(reply)};}`);

  const shot = async (name, socket) => {
    let send = cdp, other;
    if (socket) {
      other = new WebSocket(socket); await new Promise((r) => (other.onopen = r));
      send = (method, params = {}) => new Promise((r) => { other.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === 1) r(d); }; other.send(JSON.stringify({ id: 1, method, params })); });
    }
    const picture = await send("Page.captureScreenshot", { format: "png" });
    require("fs").writeFileSync(`${SHOTS}/${name}.png`, Buffer.from(picture.result.data, "base64"));
    if (other) other.close();
  };

  await cdp("Emulation.setFocusEmulationEnabled", { enabled: true });
  await waitFor(`return !!(window.app && app.workspace && app.workspace.layoutReady)`, 15000);
  // A new vault asks whether to trust its author. That window holds the keyboard until it is answered; this vault is our own.
  const trusted = await waitFor(`const b=[...document.querySelectorAll(".modal-container button")].find(b=>b.textContent.startsWith("Trust author")); if(b) b.click(); return !!b`, 10000);
  await sleep(1000);
  await run(`app.setting.close(); await app.plugins.setEnable(true); await app.plugins.enablePluginAndSave("draft-in-the-loop");
    window.P=()=>app.plugins.plugins["draft-in-the-loop"]; `);
  check("no window is in the way", trusted && !(await run(`return document.querySelector(".modal-container")?.innerText`)));
  check("plugin loads", await run(`return !!P()`), "Obsidian " + (await run(`try { return require("electron").ipcRenderer.sendSync("version"); } catch { return "?"; }`)) + ", installer " + (await run(`return navigator.userAgent.match(/obsidian\\/([\\d.]+)/)?.[1]`)));

  check("a fresh install has no folder, so it sends nothing", (await run(`return P().status.textContent`)) === "✏️ no folder");
  await run(`P().settings.folders=["Notes/Inbox/"]; await P().save(); P().showStatus()`);
  // The two real requests go to Claude Code, unless another program is named.
  // ADDRESS is where Ollama or LM Studio answers.
  const { PROVIDER, PROGRAM = "", MODEL = "", ADDRESS = "" } = process.env;
  if (PROVIDER && PART !== "settings") await run(`const s=P().settings, id=${JSON.stringify(PROVIDER)}; s.provider=id; if(s.addresses[id]){ if(${JSON.stringify(ADDRESS)}) s.addresses[id]=${JSON.stringify(ADDRESS)}; } else s.programs[id]=${JSON.stringify(PROGRAM)}; s.models[id]=${JSON.stringify(MODEL)}; await P().save()`);

  if (PART === "write") {
    // A real answer
    await note("Notes/Inbox/a.md", "");
    let t = Date.now();
    await type("An instruction is a request. A guardrail is");
    let ghost = await waitFor(GHOST, 15000);
    check("real suggestion appears", !!ghost, `${Date.now() - t} ms, pause included: "${ghost}"`);
    check("the note is unchanged until Tab", (await run(TEXT)) === "An instruction is a request. A guardrail is");
    await shot("write");

    await key("Tab", 9);
    check("Tab writes the suggestion", (await run(TEXT)) === "An instruction is a request. A guardrail is" + ghost && !(await run(GHOST)));
    await run(`P().writer.stop()`);

    // Stubbed answers from here: behaviour only, no plan usage
    await stub("is a lock that holds.");
    await note("Notes/Inbox/b.md", "");
    await type("A guardrail is");
    check("suggestion shows", (await waitFor(GHOST, 3000)) === " a lock that holds.");
    await key("Escape", 27);
    check("Esc dismisses, text stays", !(await run(GHOST)) && (await run(TEXT)) === "A guardrail is", await run(`return "open window: "+(document.querySelector(".modal-container")?.textContent.slice(0,80)||"none")+", focus: "+document.activeElement.className`));
    await type(" a");
    await sleep(100);
    await stub("a lock that holds.");
    ghost = await waitFor(GHOST, 3000);
    await type(" l");
    await sleep(100);
    check("typing the same letters keeps the rest", (await run(GHOST)) === "ock that holds.", `"${await run(GHOST)}"`);
    await type("x");
    check("typing something else removes it", !(await run(GHOST)));

    await stub("NONE");
    await note("Notes/Inbox/c.md", "- first point\n");
    await type("- second point here");
    await sleep(900);
    await key("Tab", 9);
    check("Tab still indents a list without a suggestion", /\n[\t ]+- second point here$/.test(await run(TEXT)), JSON.stringify(await run(TEXT)));

    await stub("is a lock.");
    await note("Notes/Other/d.md", "");
    await type("A guardrail outside the Inbox is");
    await sleep(1000);
    check("outside Notes/Inbox nothing is sent", (await run(`return P().writer.calls`)) === 0);

    await note("Notes/Inbox/e.md", "Some text that is already here is");
    await run(`await app.vault.modify(app.workspace.getActiveFile(), "Some text an agent wrote from outside is")`);
    await sleep(1000);
    check("an agent's edit asks for nothing", (await run(`return P().writer.calls`)) === 0);

    await run(`await P().toggle()`);
    await type(" more words here is");
    await sleep(900);
    check("off means nothing is sent", (await run(`return P().writer.calls`)) === 0 && (await run(`return P().status.textContent`)).includes("off"));
    await run(`await P().toggle()`);

    await run(`P().writer.ask=async()=>{P().writer.calls++; throw new Error("Claude plan limit reached");}`);
    await type(" and one more is"); await sleep(900);
    await type(" and another is"); await sleep(900);
    check("a problem shows a warning and pauses", (await run(`return P().status.textContent`)).includes("⚠️") && (await run(`return P().writer.calls`)) === 1);
  }

  if (PART === "settings") {
    // Settings page, used the way a person does
    await run(`P().pausedUntil=0; P().showStatus(); app.setting.open(); app.setting.openTabById("draft-in-the-loop");
      window.row=(name)=>[...app.setting.activeTab.containerEl.querySelectorAll(".setting-item")].find(r=>r.querySelector(".setting-item-name")?.textContent===name);
      window.put=async(name,value)=>{const i=row(name).querySelector("input,textarea,select"); i.value=value; i.dispatchEvent(new Event(i.tagName==="SELECT"?"change":"input",{bubbles:true})); await new Promise(r=>setTimeout(r,150));};
      window.saved=()=>P().loadData();`);
    await sleep(500);
    const names = await run(`return [...app.setting.activeTab.containerEl.querySelectorAll(".setting-item-name")].map(x=>x.textContent)`);
    check("settings page shows every option", names.length === 10, names.join(" | "));
    const searchable = await run(`return app.setting.activeTab.settingItems.map((x) => x.name)`);
    check("every option shows in Obsidian's settings search", JSON.stringify(searchable) === JSON.stringify(names), searchable.join(" | "));
    // Settings open in a window of their own.
    await sleep(500);
    await shot("settings", (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page" && t.title.startsWith("Settings"))?.webSocketDebuggerUrl);

    await run(`row("Review and prompt library").querySelector("button").click()`); await sleep(500);
    check("the settings button opens the review panel", (await run(`return app.workspace.getLeavesOfType("draft-in-the-loop-review").length`)) === 1);
    await run(`app.workspace.detachLeavesOfType("draft-in-the-loop-review")`);
    await run(`await put("Pause before a suggestion","50")`);
    check("a pause that is too short is refused, with a message", (await run(`return P().settings.delayMs`)) === 500 && /200 to 10000/.test(await run(`return row("Pause before a suggestion").textContent`)));
    await run(`await put("Pause before a suggestion","1500")`);
    check("the new pause is saved, message gone", (await run(`return (await saved()).delayMs`)) === 1500 && !/Still using/.test(await run(`return row("Pause before a suggestion").textContent`)));
    await run(`await put("Folders","Notes/Nope")`);
    check("an unknown folder is flagged", /Folder not found: Notes\/Nope/.test(await run(`return row("Folders").textContent`)));
    await run(`await put("Folders","Notes\\\\Other\\n")`);
    check("the new folder is saved", JSON.stringify(await run(`return (await saved()).folders`)) === '["Notes/Other/"]', await run(`return row("Folders").querySelector(".draft-in-the-loop-note").textContent`));
    await run(`await put("Longest suggestion","3"); await put("Speed or quality","haiku"); await put("Writing style","Like a pirate.")`);
    const s = await run(`return await saved()`);
    check("length, speed and style are saved", s.maxWords === 3 && s.models.claude === "haiku" && s.style === "Like a pirate.");
    await run(`row("Suggestions").querySelector(".checkbox-container").click()`); await sleep(200);
    check("the switch matches the pencil", (await run(`return P().status.textContent`)).includes("off"));
    await run(`row("Suggestions").querySelector(".checkbox-container").click()`); await sleep(200);
    await run(`await put("AI program","opencode"); window.fill=async(name,value)=>{const i=row(name).querySelector("input"); i.value=value; i.dispatchEvent(new Event("change")); await new Promise(r=>setTimeout(r,150));};`);
    check("another program changes the page", (await run(`return !!row("Model") && !!row("Path of OpenCode") && !row("Speed or quality") && row("Folders").textContent.includes("the company of the model you choose")`)) === true);
    await run(`await fill("Model","gpt")`);
    check("a model without its company is refused", (await run(`return row("Model").textContent.includes("company/model") && P().settings.models.opencode === ""`)) === true);
    await run(`await fill("Model","acme/m1")`);
    check("the page says where the text goes", (await run(`return row("AI program").textContent.includes("acme (through OpenCode)")`)) === true && (await run(`return (await saved()).models.opencode`)) === "acme/m1");
    await run(`await put("AI program","ollama")`); await sleep(500);
    check("a local model says the text stays here", (await run(`return !!row("Address of Ollama") && !row("Path of Ollama") && row("AI program").textContent.includes("Ollama on this computer, and no further") && row("Folders").textContent.includes("sent to Ollama on this computer")`)) === true);
    const modelText = await waitFor(`const t=row("Model").textContent; return !t.includes("Asking Ollama") && t`, 10000) || "";
    check("the page says whether Ollama answers", ["Ollama is not answering at http://localhost:11434", "Available: ", "No model downloaded yet"].some((t) => modelText.includes(t)), modelText);
    await run(`await fill("Address of Ollama","localhost:11434")`);
    check("an address without http is refused", (await run(`return row("Address of Ollama").textContent.includes("such as http://") && P().settings.addresses.ollama === "http://localhost:11434"`)) === true);
    await run(`await fill("Address of Ollama","http://192.168.1.20:11434/v1/")`);
    check("another computer's address is saved, and the page says so", (await run(`return (await saved()).addresses.ollama === "http://192.168.1.20:11434" && row("AI program").textContent.includes("Ollama at 192.168.1.20:11434")`)) === true);
    await run(`await fill("Address of Ollama","http://localhost:11434"); await fill("Model","qwen3:1.7b")`);
    check("the Ollama model is saved", (await run(`return (await saved()).models.ollama`)) === "qwen3:1.7b");
    await run(`await put("AI program","claude")`);
    check("the way back keeps the Claude model", (await run(`return P().settings.models.claude`)) === "haiku");
    await run(`await app.plugins.disablePlugin("draft-in-the-loop"); await app.plugins.enablePlugin("draft-in-the-loop"); app.setting.close();`);
    check("settings survive a restart of the plugin", (await run(`return JSON.stringify([P().settings.delayMs,P().settings.folders,P().settings.maxWords,P().settings.models.claude,P().settings.enabled])`)) === '[1500,["Notes/Other/"],3,"haiku",true]');

    await stub("is one two three four five.");
    await note("Notes/Other/f.md", ""); await type("The new folder now is");
    await sleep(1100);
    check("nothing before the longer pause ends", (await run(`return P().writer.calls`)) === 0);
    await sleep(900);
    check("the new folder works, cut at 3 words", (await run(GHOST)) === " one two three", `"${await run(GHOST)}"`);
    await note("Notes/Inbox/g.md", ""); await type("The old folder now is"); await sleep(2000);
    check("the old folder no longer asks", (await run(`return P().writer.calls`)) === 1);
    await run(`P().settings.folders=["/"]`);
    await note("Notes/h.md", ""); await type("Anywhere in the vault is"); await sleep(2000);
    check("/ means the whole vault", (await run(`return P().writer.calls`)) === 2);
  }

  if (PART === "review") {
    // Review panel
    const PANEL = `const el=app.workspace.getLeavesOfType("draft-in-the-loop-review")[0].view.contentEl; const cards=()=>[...el.querySelectorAll(".draft-review-card")]; const press=(root,label)=>[...root.querySelectorAll("button")].find(b=>b.textContent===label).click();`;
    const review = (reply) => run(`const c=P(); c.reviewer.sent=[]; c.reviewer.ask=async(q)=>{c.reviewer.sent.push(q); await sleep(100); return ${JSON.stringify(reply)};}`);
    const done = (ms) => waitFor(`${PANEL} return !el.parentElement.querySelector(".draft-review").textContent.includes("is reading") && [...el.querySelectorAll("button")].some(b=>b.textContent==="Review")`, ms);
    const panel = (code) => run(`${PANEL} ${code}`);
    const start = async (ms = 5000) => { await panel(`press(el,"Review")`); await sleep(150); return done(ms); };
    const DRAFT = "---\nmood: private words\n---\nAn instruction is a request. In order to be able to understand it well, it is important that you should know that the AI usually follow it.\n\nA guardrail is a lock. The system enforce it no matter what the AI decide.\n";
    const BODY = DRAFT.slice(DRAFT.indexOf("An instruction"));

    await note("Notes/Other/Instruction or guardrail.md", DRAFT);
    await run(`document.querySelector('[aria-label="Review this note"]').click()`);
    await waitFor(`return !!app.workspace.getLeavesOfType("draft-in-the-loop-review")[0]?.view.contentEl.querySelector("select")`);
    check("the button opens the panel with the six prompts", (await panel(`return [...el.querySelectorAll("option")].map(o=>o.textContent).join("|")`)) === "Clarity (@clarity)|Full review (@review)|Ghostwriter, ask me questions (@ask)|Refine (@refine)|Style (@style)|Titles (@titles)");
    check("the ready prompts are notes in the vault", (await waitFor(`return app.vault.getFiles().filter(f=>f.path.startsWith("Draft in the Loop/prompts/")).length === 6`, 5000)) === true);
    await sleep(300);
    check("it says what will be sent", /Whole note: Instruction or guardrail, \d+ words/.test(await panel(`return el.textContent`)));

    // One real review
    let from = Date.now();
    const answered = await start(120000);
    const real = await panel(`return JSON.stringify({n:cards().length, text:el.querySelector("p")?.textContent, first:cards()[0]?.innerText})`);
    check("a real review gives suggestions", answered && JSON.parse(real).n > 0, `${Math.round((Date.now() - from) / 1000)} s ${real}`);
    check("in the language of the note", / (the|is|and|to) /.test(JSON.parse(real).text || ""), JSON.parse(real).text);
    check("the note is unchanged until Apply", (await run(TEXT)) === DRAFT);
    await sleep(300);
    await shot("review");

    // Prepared answers from here
    await review({ summary: "Good start.", suggestions: [
      { original: "In order to be able to understand it well, it is important that you should know that the AI usually follow it.", proposed: "The AI usually follows it.", why: "Shorter." },
      { original: "The system enforce it no matter what the AI decide.", proposed: "The system enforces it, whatever the AI decides, 99 times.", why: "Grammar." },
      { original: "This is not in the note", proposed: "x", why: "y" },
      { original: "", proposed: "Know which one you wrote.", why: "Ending." }], ideas: [{ text: "Request or lock?", why: "Short." }], questions: ["When did you mix them up?", "Who should read this?"] });
    await start();
    const sent = await run(`return P().reviewer.sent[0]`);
    check("properties are not sent", !sent.includes("private words") && sent.includes("A guardrail is a lock."));
    check("cards, idea and questions show, one unusable left out", (await panel(`return cards().length`)) === 5 && /1 suggestion left out/.test(await panel(`return el.textContent`)));
    check("a new number is flagged", /not in your note: 99/.test(await panel(`return cards()[1].textContent`)));
    await panel(`press(cards()[0],"Apply")`); await sleep(200);
    await panel(`press(cards()[1],"Apply")`); await sleep(200);
    const both = DRAFT.replace(/In order .* follow it\./, "The AI usually follows it.").replace(/The system enforce.*\n/, "The system enforces it, whatever the AI decides, 99 times.\n");
    check("Apply changes only that passage", (await run(TEXT)) === both, (await run(TEXT)) === both ? "" : JSON.stringify(await run(TEXT)));
    const undo = async () => { await cdp("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "z", code: "KeyZ", windowsVirtualKeyCode: 90, modifiers: 2 }); await cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "z", code: "KeyZ", windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(150); };
    await undo();
    check("Ctrl+Z takes back one suggestion", (await run(TEXT)) === DRAFT.replace(/In order .* follow it\./, "The AI usually follows it."));
    await undo();
    check("Ctrl+Z again takes back the other", (await run(TEXT)) === DRAFT);
    await panel(`press(cards()[2],"Apply")`); await sleep(200);
    check("a new paragraph goes at the end", (await run(TEXT)) === DRAFT.trimEnd() + "\n\nKnow which one you wrote.\n");
    await undo();
    await panel(`press(cards()[2].nextSibling || cards()[3],"Copy")`); await sleep(100);

    // Answers go back to Claude
    await panel(`const t=el.querySelectorAll(".draft-review-questions textarea"); t[0].value="Last week, in a workshop"; press(el,"Use my answers")`);
    await sleep(200); await done(5000);
    const second = await run(`return P().reviewer.sent[1]`);
    check("answers go back with their question, empty ones do not", second.includes("Q: When did you mix them up?\nA: Last week, in a workshop") && !second.includes("Who should read"));
    await panel(`press(cards()[1],"Skip")`);
    check("Skip removes the card, note unchanged", (await panel(`return cards().length`)) === 4 && (await run(TEXT)) === DRAFT);

    // The note changed after the review
    await run(`const e=app.workspace.getLeavesOfType("markdown")[0].view.editor; e.setValue(e.getValue().replace("In order to","To"))`);
    await panel(`press(cards()[0],"Apply")`); await sleep(200);
    check("a changed passage is refused, with a message", /changed since the review/.test(await panel(`return cards()[0].textContent`)) && (await run(TEXT)) === DRAFT.replace("In order to", "To"));

    // Selected text, and the reading view
    await run(`const e=app.workspace.getLeavesOfType("markdown")[0].view.editor; e.setValue(${JSON.stringify(DRAFT)}); const at=e.getValue().indexOf("A guardrail"); e.setSelection(e.offsetToPos(at), e.offsetToPos(at+22))`);
    await start();
    check("only the selected text is sent", (await run(`return P().reviewer.sent[2]`)).includes("<TEXT>A guardrail is a lock.</TEXT>"));
    await run(`const v=app.workspace.getLeavesOfType("markdown")[0].view; await v.setState({...v.getState(),mode:"preview"},{history:false})`); await sleep(300);
    await start();
    await panel(`press(cards()[0],"Apply")`); await sleep(600);
    check("Apply works from the reading view", (await run(`return app.workspace.getLeavesOfType("markdown")[0].view.editor.getValue()`)).includes("The AI usually follows it."));

    // Apply all, a click on a card, a question to copy, and an idea written as changes
    await run(`const v=app.workspace.getLeavesOfType("markdown")[0].view; await v.setState({...v.getState(),mode:"source"},{history:false}); v.editor.setValue(${JSON.stringify(DRAFT)}); v.editor.setCursor(0,0)`);
    await review({ summary: "", suggestions: [
      { original: "In order to be able to understand it well, it is important that you should know that the AI usually follow it.", proposed: "The AI usually follows it.", why: "Shorter." },
      { original: "The system enforce it no matter what the AI decide.", proposed: "The system enforces it, 99 times.", why: "Grammar." },
      { original: "", proposed: "Know which one you wrote.", why: "Ending." }], ideas: [{ text: "Put the guardrail first.", why: "Lead with the lock." }], questions: ["When did you mix them up?"] });
    await start();
    await sleep(300); await shot("review-all");
    const EDITOR = `const e=app.workspace.getLeavesOfType("markdown")[0].view.editor;`;
    check("Apply all shows how many changes it takes", (await panel(`return el.querySelector(".draft-review-all").textContent`)) === "Apply all (3)");
    await panel(`cards()[1].querySelector(".draft-review-why").click()`); await sleep(200);
    check("a click on a card selects its passage in the note", (await run(`${EDITOR} return e.getSelection()`)) === "The system enforce it no matter what the AI decide." && (await run(`return !!document.activeElement.closest(".cm-editor")`)));
    await panel(`cards()[2].querySelector(".draft-review-why").click()`); await sleep(200);
    check("a click on a new paragraph puts the cursor where it goes", (await run(`${EDITOR} return e.posToOffset(e.getCursor())`)) === DRAFT.trimEnd().length);
    check("the note is unchanged by the clicks", (await run(TEXT)) === DRAFT);
    await panel(`navigator.clipboard.writeText=async(t)=>{window.copied=t}; el.querySelector('[aria-label="Copy the question"]').click()`); await sleep(200);
    check("a question can be selected and copied", (await panel(`const q=el.querySelector(".draft-review-question .draft-review-text"); return q.closest("label")===null && getComputedStyle(q).userSelect==="text" && window.copied`)) === "When did you mix them up?");
    await panel(`el.querySelector(".draft-review-all").click()`); await sleep(800);
    const all = DRAFT.replace(/In order .* follow it\./, "The AI usually follows it.").trimEnd() + "\n\nKnow which one you wrote.\n";
    check("Apply all applies all but the change with a new number", (await run(TEXT)) === all, JSON.stringify(await run(TEXT)));
    check("it says what is left", /Applied 2\. 1 left for you to check/.test(await panel(`return el.textContent`)) && (await panel(`return !!cards()[1].querySelector("button.mod-cta")`)) && !(await panel(`return el.querySelector(".draft-review-all").isShown()`)));
    await undo();
    check("Ctrl+Z takes back one of them", (await run(TEXT)) === DRAFT.replace(/In order .* follow it\./, "The AI usually follows it."));
    await review({ summary: "", suggestions: [{ original: "A guardrail is a lock.", proposed: "A guardrail is a lock, and it comes first.", why: "Leads." }], ideas: [], questions: [] });
    await panel(`press(cards()[3],"Apply")`); await sleep(300); await done(5000);
    const forIdea = await run(`return P().reviewer.sent[0]`);
    check("an idea's Apply asks for its changes", forIdea.includes("Idea: Put the guardrail first.") && forIdea.includes("<TEXT>An instruction is a request. The AI usually follows it."));
    check("they show as a card, and the note waits for Apply", /Written as 1 change below/.test(await panel(`return cards()[3].textContent`)) && /comes first/.test(await panel(`return cards()[4].textContent`)) && (await run(TEXT)) === DRAFT.replace(/In order .* follow it\./, "The AI usually follows it."));
    await panel(`press(cards()[4],"Apply")`); await sleep(300);
    check("the idea's change applies", (await run(TEXT)).includes("A guardrail is a lock, and it comes first."));

    // Stop, and a problem
    await run(`P().reviewer.ask=()=>new Promise((r,j)=>{P().reviewer.job={resolve:r,reject:j}})`);
    await panel(`press(el,"Review")`); await sleep(200); await panel(`press(el,"Stop")`); await sleep(200);
    check("Stop stops", /Stopped\. Your note is unchanged/.test(await panel(`return el.textContent`)));
    await run(`P().reviewer.ask=async()=>{throw new Error("Claude plan limit reached")}`);
    await start();
    check("a problem is shown", /No review: Claude plan limit reached/.test(await panel(`return el.textContent`)));

    // Prompt library, used the way a person does
    const modal = `const m=document.querySelector(".modal"); const set=(s,v)=>{const i=m.querySelector(s); i.value=v; i.dispatchEvent(new Event("input",{bubbles:true}))}; const click=(l)=>[...m.querySelectorAll("button")].find(b=>b.textContent===l).click();`;
    await panel(`el.querySelector('[aria-label="New prompt"]').click()`); await sleep(200);
    await run(`${modal} set("input","Clarity"); set("textarea","x"); click("Save")`);
    check("a name that exists is refused", /already has this name/.test(await run(`return document.querySelector(".modal").textContent`)));
    await run(`${modal} set("input","For managers"); set("textarea","Rewrite it for managers."); click("Save")`); await sleep(200);
    check("a new prompt is saved and picked", (await panel(`return el.querySelector("select").selectedOptions[0].textContent`)) === "For managers");
    await panel(`el.querySelector('[aria-label="Edit this prompt"]').click()`); await sleep(200);
    await shot("prompt");
    await run(`${modal} set("textarea","Rewrite it for new managers."); click("Save")`); await sleep(200);
    await review({ summary: "", suggestions: [], ideas: [], questions: [] });
    await start();
    check("the edited prompt is the one sent", (await run(`return P().reviewer.sent[0]`)).includes("<TASK>Rewrite it for new managers.</TASK>") && /Nothing to change/.test(await panel(`return el.textContent`)));
    await run(`await app.plugins.disablePlugin("draft-in-the-loop"); await app.plugins.enablePlugin("draft-in-the-loop")`);
    check("the library survives a restart", (await run(`return P().library.all().length`)) === 7);
    await run(`await P().openReview()`); await sleep(300);
    await panel(`const s=el.querySelector("select"); s.value="For managers.md"; el.querySelector('[aria-label="Edit this prompt"]').click()`); await sleep(200);
    await run(`${modal} click("Delete")`); const asked = await run(`return P().library.all().length`);
    await run(`${modal} click("Delete for good?")`); await sleep(200);
    check("Delete asks once more, then deletes", asked === 7 && (await run(`return P().library.all().length`)) === 6);

    // @command in a note runs a prompt that is a note in the library folder
    await run(`await app.vault.create("Draft in the Loop/prompts/Managers.md", ${JSON.stringify("---\ncommand: managers\n---\nRewrite it for managers.\n")})`); await sleep(300);
    await note("Notes/Other/Command.md", "A guardrail is a lock.\n\n");
    await review({ summary: "", suggestions: [], ideas: [], questions: [] });
    await type("Mail me@man and @man");
    const offered = await waitFor(`return [...document.querySelectorAll(".suggestion-item")].map(x=>x.textContent).join("|")`, 3000);
    check("@ and the first letters offer the command", /@managers/.test(offered || ""), offered || "nothing offered");
    await key("Enter", 13); await sleep(300);
    await done(5000);
    check("choosing it removes the @word and runs that prompt", (await run(TEXT)) === "A guardrail is a lock.\n\nMail me@man and " && (await run(`return P().reviewer.sent[0]`)).includes("<TASK>Rewrite it for managers.</TASK>"));
    await type("@zz"); await sleep(300);
    check("no matching command, no list", !(await run(`return !!document.querySelector(".suggestion-container .suggestion-item")`)));
    await run(`app.workspace.detachLeavesOfType("draft-in-the-loop-review")`); await sleep(200);
    check("the panel closes after a review", (await run(`return app.workspace.getLeavesOfType("draft-in-the-loop-review").length`)) === 0);
  }

  await run(`await app.plugins.disablePluginAndSave("draft-in-the-loop")`);
  check("turns off cleanly", !(await run(`return !!P()`)));
  console.log(PART, failed ? `${failed} FAILED` : "ALL PASS");
  ws.onclose = null;
  ws.send(JSON.stringify({ id: ++id, method: "Browser.close" })); // Obsidian closes before it answers
  await sleep(500);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(PART, "ERROR", e.message); process.exit(1); });