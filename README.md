# Draft in the Loop

An [Obsidian](https://obsidian.md) plugin for people who write their own text and want help with it, not a text written for them.

- **While you write:** a grey suggestion finishes your sentence. Tab takes it, Esc or typing on removes it.
- **When you are done:** a review in a side panel, with changes you accept one by one. Your note stays as it is until you press **Apply**.

It runs on the [Claude Code](https://code.claude.com/docs) program that is already installed and signed in on your computer.

![A grey suggestion that finishes a sentence](docs/suggestion.png)

![The review panel beside a note, with a proposed change and the Apply, Skip and Copy buttons](docs/review.png)

## What you need

- Obsidian 1.15.1 or later, on a computer. It does not work on a phone or tablet.
- [Claude Code](https://code.claude.com/docs), installed and signed in with your own account. **Claude Code needs a paid Claude plan or a pay-per-use Anthropic account.** The plugin is free and asks for no payment itself.

Tested on Windows 11. macOS and Linux should work, but the plugin has not been tried in Obsidian there yet. [Tell me](https://github.com/JOduMonT/draft-in-the-loop/issues) how it goes.

## Install

The plugin is not in Obsidian's community directory yet.

**By hand**

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest release](https://github.com/JOduMonT/draft-in-the-loop/releases/latest).
2. Put them in `<your vault>/.obsidian/plugins/draft-in-the-loop/`.
3. Restart Obsidian, then turn on **Draft in the Loop** in Settings > Community plugins.

**With [BRAT](https://github.com/TfTHacker/obsidian42-brat)**, which also keeps it up to date: add the beta plugin `JOduMonT/draft-in-the-loop`.

## Use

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

Six prompts are ready: full review, clarity, style, refine, titles, and a ghostwriter that asks you questions and writes from your answers. You can edit them and add your own.

### Settings

Pause length, folders, speed or quality, longest suggestion, your writing style in your own words, where the prompt library is stored, and the path of Claude Code if the plugin does not find it.

## What is sent, and where

Text goes to Anthropic, the company behind Claude, through Claude Code. [Claude Code's data usage page](https://code.claude.com/docs/en/data-usage) explains what Anthropic does with it.

| | Suggestions | Review |
| --- | --- | --- |
| **When** | After each pause in your own typing, only in the folders you chose | Only when you press Review or Use my answers |
| **What** | Up to 1500 characters before the cursor and 300 after it, and your style text | The note or your selection, its title, the prompt, your wish, your answers and your style text |

- **Not sent:** other notes, and the properties at the top of a note (unless you select them for a review).
- **No telemetry:** the plugin collects nothing about you and contacts no other service. It starts Claude Code with its optional traffic turned off.
- **Usage:** each suggestion and review counts toward the limits of your Claude plan, or is billed to your pay-per-use account. A longer pause uses less. On a plan, the plugin stops when Claude Code reports that paid extra usage has started.

**Outside your vault**, the plugin:

- looks for the Claude Code program in its usual install folders, and runs it
- creates an empty folder, `draft-in-the-loop`, in your computer's temporary folder, so that Claude Code reads no project files

It never reads your sign-in. Claude Code handles that by itself. An `ANTHROPIC_API_KEY` in your environment is not passed on.

**Inside your vault**, it saves its settings in the plugin folder and your prompts in `Draft in the Loop/prompts.sqlite`. Removing the plugin leaves your prompts there.

## What you can count on

Some things are enforced by the plugin's code. Others are instructions: text that the AI usually follows, but can miss.

| Enforced by code | Instruction to the AI |
| --- | --- |
| Nothing changes in your note until you press Tab or Apply | Never invent a fact about you |
| Suggestions only in the folders you chose | Keep your meaning, with no new claims |
| The AI gets no tools, so text in a note cannot make it open files or run programs | Follow your writing style |
| The maximum length of a suggestion | Write in the language of your text |
| A warning when a proposed change holds a number that is not in your text | |

So read each change before you accept it. You are the author.

## Your account

The plugin starts your own, unmodified copy of Claude Code on your computer. It offers no sign-in of its own. I found no page where Anthropic says whether a plugin like this may be used with a Claude plan, so [Anthropic's terms for Claude Code](https://code.claude.com/docs/en/legal-and-compliance) are yours to check.

This is an independent project. It is not made, endorsed or supported by Anthropic or Obsidian.

## Develop

There is no build step: `main.js` is the source.

```sh
npm ci
npm test        # text handling, settings, review and prompt library, without Claude
npm run lint    # Obsidian's own plugin rules
```

On Windows, `test/run-e2e.ps1` drives real Obsidian windows with empty test vaults. It makes a few real requests to Claude, so it uses a little of your account. See [RELEASING.md](RELEASING.md) for releases.

## Licence

[MIT](LICENSE)
