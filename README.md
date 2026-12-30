# Draft in the Loop

An [Obsidian](https://obsidian.md) plugin for people who write their own text and want help with it, not a text written for them.

- **While you write:** a grey suggestion finishes your sentence. Tab takes it, Esc or typing on removes it.
- **When you are done:** a review in a side panel, with changes you accept one by one. Your note stays as it is until you press **Apply**.

It runs on an AI program that is already installed and signed in on your computer: [Claude Code](https://code.claude.com/docs), [Codex](https://developers.openai.com/codex/cli), [Gemini CLI](https://geminicli.com/docs) or [OpenCode](https://opencode.ai/docs). Or on a model that runs on your own computer, with no account: [Ollama](https://ollama.com), [LM Studio](https://lmstudio.ai) or [llama.cpp](https://github.com/ggml-org/llama.cpp).

![A grey suggestion that finishes a sentence](docs/suggestion.png)

![The review panel beside a note, with a proposed change and the Apply, Skip and Copy buttons](docs/review.png)

## What you need

- Obsidian 1.15.1 or later, on a computer. It does not work on a phone or tablet.
- One of the programs below. The plugin is free and asks for no payment itself.

**With an account**, installed and signed in on your computer. **The account may cost money.**

| Program | Account | Your text goes to | Tested |
| --- | --- | --- | --- |
| Claude Code | A paid Claude plan or a pay-per-use Anthropic account | Anthropic | In Obsidian, with a real account |
| Codex | A ChatGPT account or an OpenAI API key | OpenAI | In Obsidian, with a real account |
| Gemini CLI | A Gemini API key or a company account. [Personal Google accounts stopped working](https://developers.googleblog.com/an-important-update-transitioning-gemini-cli-to-antigravity-cli/) in June 2026 | Google | With a pretend account only |
| OpenCode | An account with the company whose model you choose | That company | With a pretend account only |

**On your computer**, with no account and no cost per use. The program must be running, with a model downloaded.

| Program | Address it answers at | Your text goes to | Tested |
| --- | --- | --- | --- |
| Ollama | `http://localhost:11434` | Ollama, on your computer | With a pretend server only |
| LM Studio | `http://localhost:1234`, once its server is turned on | LM Studio, on your computer | With a pretend server only |
| llama.cpp | `http://127.0.0.1:9931`, where `llama-server` answers. Older versions use port 8080 | llama.cpp, on your computer | With a pretend server only |

A local model is as quick and as good as your computer allows. A small one suits suggestions. Reviews ask for a structured answer, which very small models often get wrong.

"With a pretend server" means that the plugin runs in Obsidian and talks to a test server that answers the way these programs do. "With a pretend account" means that the real program runs through the plugin's own code, against a pretend AI company on the test computer. If you use one of those, [tell me](https://github.com/JOduMonT/draft-in-the-loop/issues) how the suggestions are.

Tested on Windows 11. macOS and Linux should work, but the plugin has not been tried in Obsidian there yet. [Tell me](https://github.com/JOduMonT/draft-in-the-loop/issues) how it goes.

## Install

The plugin is not in Obsidian's community directory yet.

**By hand**

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/JOduMonT/draft-in-the-loop/releases/latest).
2. Put them in `<your vault>/.obsidian/plugins/draft-in-the-loop/`.
3. Restart Obsidian, then turn on **Draft in the Loop** in Settings > Community plugins.

**With [BRAT](https://github.com/TfTHacker/obsidian42-brat)**, which also keeps it up to date: add the beta plugin `JOduMonT/draft-in-the-loop`.

## Use

Choose your program first: Settings > Draft in the Loop > **AI program**. It starts on Claude Code. OpenCode also needs a model, written as `company/model`, the way `opencode models` lists them. Ollama and LM Studio need the name of a model you downloaded: the settings page lists the ones they offer. llama.cpp uses the model that `llama-server` was started with.

### Suggestions

A new install suggests nothing, because no folder is chosen. Go to Settings > Draft in the Loop > **Folders** and write one folder per line, or `/` for the whole vault.

Then write. After a short pause at the end of a line, a suggestion appears.

| Key | What it does |
| --- | --- |
| Tab | Takes the suggestion |
| Esc | Removes it |
| Keep typing | Removes it, or keeps the rest if you type the same letters |

The pencil at the bottom right turns suggestions on and off.

### Review

1. Open the panel with the speech bubble in the left bar, or the command **Review this note**.
2. Choose a prompt, and add a wish if you like. Select a passage first to review only that part.
3. Press **Review**, then **Apply**, **Skip** or **Copy** for each change. Ctrl+Z (Cmd+Z on a Mac) takes back one change at a time.
4. Click a card to see where its change goes: the note selects that passage, or puts the cursor where a new paragraph would go.
5. **Apply all** takes every open change at once, except those with a number to check: you apply those one by one.
6. An idea has **Apply** too: the AI writes it as changes, shown as new cards to Apply or Skip. Your note waits for you.
7. Select a question to copy it, or use its copy button.

Six prompts are ready: full review, clarity, style, refine, titles, and a ghostwriter that asks you questions and writes from your answers. You can edit them and add your own.

#### Your prompts are notes

Each prompt is a note in `Draft in the Loop/prompts`. The note's name is the prompt's name, and its text is what the AI should do. Edit them in Obsidian like any note, keep them in git, or share one by sending its file. Other tools, such as your own AI agents, can read the same folder.

```markdown
---
command: edit
---
Arrange my words into a clear first draft. Use only what I wrote.
```

#### Run a prompt from your note with @

Give a prompt a **command** (in the prompt window, or the `command` property of its note). Then type `@` and the first letters in any note, and pick it from the list: the `@word` is removed and the review of that note starts. The six ready prompts answer to `@review`, `@clarity`, `@style`, `@refine`, `@titles` and `@ask`. An e-mail address such as `me@example.com` never opens the list.

### Settings

The AI program and its model, pause length, folders, longest suggestion, your writing style in your own words, the folder of the prompt library, and the path of the program if the plugin does not find it. For Ollama, LM Studio and llama.cpp: the address instead of the path. A small, fast model suits suggestions best.

## What is sent, and where

Text goes through the program you chose to the company in the table above. With Ollama, LM Studio or llama.cpp, it goes to that program at the address in the settings: your own computer, unless you give another computer's address. That company's terms say what happens with it, for example [Anthropic's data usage page](https://code.claude.com/docs/en/data-usage).

| | Suggestions | Review |
| --- | --- | --- |
| **When** | After each pause in your own typing, only in the folders you chose | Only when you press Review or Use my answers |
| **What** | Up to 1500 characters before the cursor and 300 after it, and your style text | The note or your selection, its title, the prompt, your wish, your answers and your style text |

- **Not sent:** other notes, and the properties at the top of a note (unless you select them for a review).
- **No telemetry:** the plugin collects nothing about you and contacts no other service. The programs may contact their own makers, for example to look for updates.
- **Usage:** with a local model, nothing is counted or billed. With an account, each suggestion and review counts toward the limits of your plan, or is billed to your pay-per-use account. A longer pause uses less. On a plan, the plugin stops when Claude Code reports that paid extra usage has started, or Codex that the plan is used up and paid credits are next.
- **Your own instructions:** Gemini CLI also sends your personal `GEMINI.md`, and OpenCode your personal `AGENTS.md`, if you have one. They have no switch for that. Claude Code and Codex do not send yours.

**Outside your vault**, the plugin:

- looks for the program in the usual install folders, and runs it. Ollama, LM Studio and llama.cpp are not started by the plugin: it only sends requests to their address
- creates a folder, `draft-in-the-loop`, in your computer's temporary folder, so that the program reads no project files. For Gemini CLI it holds its settings and the plugin's instructions, with your style text

Claude Code, Codex and OpenCode are started so that they keep no copy of the conversation. **Gemini CLI does keep one** in `.gemini/tmp` in your home folder. The plugin asks it to delete those after a day, which happens at its next start.

It never reads your sign-in: the program handles that by itself. An `ANTHROPIC_API_KEY` in your environment is not passed on to Claude Code.

**Inside your vault**, it saves its settings in the plugin folder and your prompts as notes in `Draft in the Loop/prompts`. Removing the plugin leaves your prompts there.

**Coming from 1.6 or older?** Your prompts were in one file, `prompts.sqlite`. The first time the plugin reads your prompts, each prompt becomes a note in a `prompts` folder next to that file, and the file stays as a backup: delete it when you are happy. A name with a character that a file name cannot have, such as `:`, gets a `-` instead.

## What you can count on

Some things are enforced by the plugin's code. Others are instructions: text that the AI usually follows, but can miss.

| Enforced by code | Instruction to the AI |
| --- | --- |
| Nothing changes in your note until you press Tab or Apply | Never invent a fact about you |
| Suggestions only in the folders you chose | Keep your meaning, with no new claims |
| The AI gets no tools and none of your MCP servers, so text in a note cannot make it open files or run programs | Follow your writing style |
| The maximum length of a suggestion | Write in the language of your text |
| With OpenCode, nothing is sent if your chosen model is not available. It would otherwise switch to a free one from another company | |
| A warning when a proposed change holds a number that is not in your text. Apply all leaves those for you | |

So read each change before you accept it. You are the author.

Found a way around one of these? Please [report it privately](SECURITY.md).

## Your account

The plugin starts your own, unmodified copy of the program on your computer. It offers no sign-in of its own. Whether you may use your account this way is between you and the company, so check its terms. Anthropic's pages do not clearly say whether a plugin like this may be used with a Claude plan, so read [Anthropic's terms for Claude Code](https://code.claude.com/docs/en/legal-and-compliance).

This is an independent project. It is not made, endorsed or supported by Anthropic, OpenAI, Google, OpenCode, Ollama, LM Studio, llama.cpp or Obsidian.

## Develop

There is no build step: `main.js` is the source.

```sh
npm ci
npm test        # text handling, settings, review, prompt library, and the local models against a pretend server
npm run lint    # Obsidian's own plugin rules
```

`node test/programs.js <folder with the programs>` runs the real programs against a pretend AI company on your computer. It checks that they get no tools, start no MCP server and send your text once, even when the user's own setup allows everything. It needs no account.

On Windows, `test/run-e2e.ps1` drives real Obsidian windows with empty test vaults. It makes two real requests, so it uses a little of your account. For a local model: set `PROVIDER` (`ollama`, `lmstudio` or `llamacpp`), `MODEL` and `ADDRESS` first. See [RELEASING.md](RELEASING.md) for releases.

## Licence

[MIT](LICENSE)
