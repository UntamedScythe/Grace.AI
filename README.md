# Grace

Grace is a personal Windows research dashboard with a local Node server and optional Ollama and speech models. Paper trades are simulated. Prices may lag and financial coverage can be incomplete.

## Run on Windows

1. Extract the source into a writable folder. Run **Setup AI.cmd** to install missing prerequisites and download the default Qwen model. This requires internet access.
2. For optional local speech, run `node setup-voice.mjs` in the app folder. It downloads Windows voice dependencies and models.
3. Open **Start MyAgent.cmd**. Grace uses http://127.0.0.1:4791 and stops the dashboard server when its last tab closes.
4. Under **Memory → Local data & backups → SEC contact**, configure the email used in SEC request headers. Open Overview and use **SEC ↓** to populate filing data. Auto research communicates with external market and research sources while enabled.

## Keep code and personal data separate

The source alone cannot recover a portfolio or conversation history. Use **Memory → Export portable copy** to make a separate plaintext backup. Keep that file private and outside any repository. Import it using **Memory → Import backup** on a fresh installation. Restoring replaces the current data. Keep a separate backup first.

Keep the entire `private/` and `cache/` folders, exported data, local contact details and downloaded models out of Git. Export filenames can vary. Review staged files before publishing. Reconfigure the SEC contact and voice models on a fresh installation.

See [CHANGELOG.md](CHANGELOG.md) and [ROADMAP.md](ROADMAP.md) for release details.

## Windows storage from 0.9.9.1

On the first upgrade, close earlier Grace windows and launch **Start MyAgent.cmd** from the original installation containing the previous private and cache folders. The migration stages verified copies before activating the new profile. Keep the original files until you have checked the new version and exported a backup. Later launches reuse the Windows profile even if you replace the application folder.

Under `%LOCALAPPDATA%\Grace\Stable` you will find

- `Finance\Data` — Grace.sqlite, backups and SEC contact.
- `Finance\Cache` — downloaded market and research data.
- `Models\Voice` — local speech recognition and synthesis resources.

Ollama manages its own language model installations. View active paths from **Memory → Local data & backups → Where Grace stores files**. The old installation’s data is a snapshot and will not receive updates. Do not start an earlier release against the upgraded database. Portable exports exclude the contact, downloaded research and models.

For an isolated development installation set GRACE_PROFILE_ROOT to a separate absolute folder before launching, using a clean source checkout without personal data. Test servers use workspace fixtures.
