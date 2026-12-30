# Releasing

1. Change `version` in `manifest.json` and `package.json`, then run `npm install` to update the lock file.
2. For the first release, or when `minAppVersion` changed, add a line to `versions.json`: `"<plugin version>": "<minAppVersion>"`.
3. Run `npm test`, `npm run lint` and, on Windows, `test/run-e2e.ps1` (the installer's Obsidian, which should match `minAppVersion`) and `test/run-e2e.ps1 -Latest` (the newest update your Obsidian downloaded).
4. Commit and push to `main`. Wait until the **Check** and **Programs** workflows pass. **Programs** installs the newest Claude Code, Codex, Gemini CLI and OpenCode, so it also fails when one of them changed. GitHub cancels a macOS check when it has no Mac free: run that one again.
5. Push a tag that is exactly the version, with no "v": `git tag 1.5.1 && git push origin 1.5.1`.

The **Release** workflow tests again, signs where the files come from, and publishes `main.js`, `manifest.json` and `styles.css`. To check a downloaded file: `gh attestation verify main.js --repo JOduMonT/draft-in-the-loop`.

## Rules on GitHub

- **`main`** can be neither deleted nor force-pushed. Others change it through a pull request that passes **Check** on Ubuntu and Windows. Repository admins may push directly.
- **Release tags** (those that start with a digit) cannot be moved or deleted, even by an admin. If a release went wrong, publish the next version (for example 1.6.1) instead of reusing the tag.
- **Actions:** only GitHub's own actions run, each pinned to a full commit. Dependabot proposes updates every week. A workflow that uses a version tag such as `@v7` is refused.

# Submitting to Obsidian's community directory

**Not submitted yet.** The requirements are in [Obsidian's developer docs](https://docs.obsidian.md).

Ready:

- [x] The id, name and description follow the naming rules
- [x] README, licence and manifest in the root of a public repository
- [x] A release whose tag is the manifest version, with the three files attached
- [x] The README says which account, costs, network use and outside files are involved
- [x] No telemetry, no self-update, no obfuscated code
- [x] Obsidian's lint rules pass with no errors and no warnings, and the options show up in Obsidian's settings search

Before submitting:

- [ ] Ask Anthropic whether a public plugin may start the user's own Claude Code when it is signed in with a Claude plan. Their pages do not settle this.
- [ ] Try Gemini CLI and OpenCode with a real account. So far they have run against a pretend AI company only.
- [ ] Try Ollama, LM Studio and llama.cpp with a real model. So far they have answered through a pretend server only.
- [ ] Try the plugin in Obsidian on macOS and Linux, or say in the directory entry that it is tested on Windows only
- [ ] Check that the name is still free

To submit: sign in at [community.obsidian.md](https://community.obsidian.md) with an Obsidian account, connect GitHub, choose Plugins > New plugin, and give the address of this repository.
