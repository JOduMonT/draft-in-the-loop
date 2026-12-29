# Releasing

1. Change `version` in `manifest.json` and `package.json`, then run `npm install` to update the lock file.
2. If `minAppVersion` changed, add a line to `versions.json`: `"<plugin version>": "<minAppVersion>"`.
3. Run `npm test`, `npm run lint` and, on Windows, `test/run-e2e.ps1`.
4. Commit and push to `main`. Wait until the **Check** workflow passes.
5. Push a tag that is exactly the version, with no "v": `git tag 1.3.1 && git push origin 1.3.1`.

The **Release** workflow tests again, signs where the files come from, and publishes `main.js`, `manifest.json` and `styles.css`. To check a downloaded file: `gh attestation verify main.js --repo JOduMonT/draft-in-the-loop`.

# Submitting to Obsidian's community directory

**Not submitted yet.** The requirements are in [Obsidian's developer docs](https://docs.obsidian.md).

Ready:

- [x] The id, name and description follow the naming rules
- [x] README, licence and manifest in the root of a public repository
- [x] A release whose tag is the manifest version, with the three files attached
- [x] The README says which account, costs, network use and outside files are involved
- [x] No telemetry, no self-update, no obfuscated code
- [x] Obsidian's lint rules pass with no errors

Before submitting:

- [ ] Ask Anthropic whether a public plugin may start the user's own Claude Code when it is signed in with a Claude plan. Their pages do not settle this.
- [ ] Try the plugin in Obsidian on macOS and Linux, or say in the directory entry that it is tested on Windows only
- [ ] Optional: add `getSettingDefinitions()`, so that the options show up in Obsidian's settings search. The lint shows one warning about this.
- [ ] Check that the name is still free

To submit: sign in at [community.obsidian.md](https://community.obsidian.md) with an Obsidian account, connect GitHub, choose Plugins > New plugin, and give the address of this repository.
