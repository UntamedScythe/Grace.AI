# Grace Finance 1.1.3.2 for Windows

1. Use a 64-bit Windows PC with Microsoft Edge. Extract the entire ZIP to a writable folder. Keep the app folder beside the setup files.
2. Run **Install Grace.cmd**. If Node.js with SQLite is missing, setup offers to install Node.js LTS with Windows Package Manager. If Windows blocks a script, check the source and file integrity with the sender. Leave Windows protection enabled.
3. Open **Grace** from the Desktop. Choose a research horizon and focus. Auto research starts off. You can use the dashboard without AI.
4. For local chat, run **Configure Grace.cmd** from the extracted ZIP. Choose a model using the suggestion under **About Grace**. Setup installs Ollama if needed and downloads the model. Allow several GB of free space. Choose a smaller model if your PC struggles. English voice is a separate optional download for x64 PCs.
5. Reopen **About Grace**, select the installed model and save. Test voice with **Voice → Check mic**. For SEC downloads, use your own email in **Memory → Local data & backups**.

Grace includes short lessons on accounting and earnings quality. They need no setup, download or model. Ask “What is capitalizing a cost?” to try one.

Automatic research uses public internet sources. Quotes can be delayed. The practice account is a simulation. Grace does not place orders. Closing every Grace window and tab stops the dashboard after about five seconds. Ollama runs separately.

## Send feedback

Open **About Grace → Feedback & diagnostics**, pick the area, review the preview and save the JSON. Send it with the steps that caused the problem and what you expected. Never send your database, portfolio backup or login details. The report is optional.

## Updates and recovery

Checking for updates requires Git and access to the source repository. Otherwise ask the sender for the next ZIP. Export a backup from Memory before an upgrade. Close all windows and wait five seconds. **Repair Grace.cmd** checks installed files and preserves damaged copies. **Rollback Grace.cmd** is only for users with version 1.1.3.1 already installed. Your data lives separately under %LOCALAPPDATA%\Grace\Stable.
