# Security policy

## Supported versions

Only the latest release gets security fixes. Update from the [releases page](https://github.com/JOduMonT/draft-in-the-loop/releases/latest) before you report.

## Report a vulnerability

Please report it privately, not in a public issue:

1. Open [Report a vulnerability](https://github.com/JOduMonT/draft-in-the-loop/security/advisories/new).
2. Say what happens, the steps to see it, and the version of the plugin, of Obsidian and of the AI program you chose.

Once a fix is released, the advisory is published with credit to you, unless you prefer to stay unnamed.

## What counts

Anything that breaks a promise in [What you can count on](README.md#what-you-can-count-on), for example:

- text in a note that makes the AI open files, run programs or reach your MCP servers
- a change written into a note without Tab or Apply
- text sent outside the folders you chose, or to another place than the one in the settings
- your sign-in or an API key read, stored or passed on by the plugin

An AI that ignores an instruction, such as your writing style, is a known limit, not a vulnerability. So are problems in Claude Code, Codex, Gemini CLI, OpenCode, Ollama, LM Studio or llama.cpp themselves: please report those to their makers.

## How releases are checked

Every release is built by GitHub Actions and signed with an [artifact attestation](https://docs.github.com/actions/security-for-github-actions/using-artifact-attestations). To check a download:

```
gh attestation verify main.js -R JOduMonT/draft-in-the-loop
```
