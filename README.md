# Grace

Grace is a personal Windows research dashboard with a local Node server and optional Ollama and speech models. Paper trades are simulated. Prices may lag and financial coverage can be incomplete.

## Desktop · 1.1.3.2

**Financials** — Open a US ticker and use Refresh SEC. The chart stays where it is. Choose a period with the Period list or a column heading. Overview compares it with a year earlier, Statements holds every row and its filing, and Ratios explains each measure. Valuation uses the latest price and trailing year instead of the chosen period. Ask Grace attaches that company and period to your draft. Remove it to ask something else. Online data also requests a Yahoo price and Nasdaq capitalization. Select a valuation to see its inputs or draft a question. An estimated market-cap multiple may differ from diluted P/E. Forecast fields depend on coverage. A dash indicates unavailable data. N/M indicates a nonpositive denominator or multiple.

**Charts** — Price labels beside the axis show each enabled line at the last visible candle. The legend above the chart follows the pointer or the arrow keys. Point at a legend entry for an explanation and distance, or click it to select the line. The gear beside Indicators changes periods, colors, width and opacity. To draw Fibonacci levels, choose Fibonacci, press at the start of the move, drag to its end and release. Drag a handle to adjust the selected drawing. The gear in the drawing row holds levels, styles, snapping, locks and hidden drawings. Price zones are off until you turn them on. Ask Grace on a selection prepares a question for you to review and send.

**Chat** — Try “GME basic EPS”, “GME diluted EPS TTM” or “GME P/E” with GME selected. Simple lookups use saved data. Ask about a company in your own words, such as “What changed in its balance sheet over two years?”, “Give me the case for and against” or “What three things should I watch?”. Grace reads its saved filings without a visit to Financials and names the period she used. On a chart, ask where the golden pocket is or what the weekly RSI says. Ask about plans or coming events for the dated announcements in saved news. Flag for review saves a separate excerpt and note under Memory until removed. Flags do not change model behavior. See AGENTS.md for the finance skills and test workflow.

**Lessons** — Ask a general question such as “Why do receivables matter if they grow faster than sales?” and Grace answers from a lesson built into the app. A second set of lessons covers valuation. Bring your own numbers, for example “Free cash flow is $12 million, growth is 3% forever and the discount rate is 9%. What is it worth?”, and Grace works the sum and shows each step. The reply says it is general education and names its public sources. Lessons work without Ollama and arrive with app updates. Ask about a period in Financials, for example “Do any of these figures deserve a closer look?”, and Grace compares related figures with the company’s own earlier periods. An unusual figure is a reason to read further, not proof of anything.

**Corrections** — Open a flag under Memory and choose **Review this correction** to record what went wrong, the correction, its evidence and how you tested it. Approve stays closed until every step is filled in. News, earlier answers and price moves do not count as evidence. An approved correction appears as your own note beside similar questions about the same company. If it is about a filed period, it appears only with replies about that same period. You can edit it, turn it off or remove it. It never changes the lessons, the rules or the model, and it stays on this PC.

See [START HERE](START%20HERE.md) for personal setup and the optional AI and voice downloads. Distribute only the freshly built ZIP.

Grace opens in a Microsoft Edge app window with its own browser profile. The desktop and browser launchers share the stable SQLite database and one local server. You may need to grant microphone and notification permissions again. Wait for the saved status before closing. The server exits about five seconds after the last window or browser tab closes. Ollama is managed separately.

1. Use Windows with Microsoft Edge and Node.js with built-in SQLite. For a legacy installation still using private and cache folders, complete the migration below before opening the desktop version.
2. From a Git checkout, run `./build-desktop.ps1` in PowerShell. Extract the entire `dist/Grace-1.1.3.2-Setup.zip` and double-click **Install Grace.cmd**. The installer copies application files to `%LOCALAPPDATA%\Programs\Grace\1.1.3.2` and creates Desktop and Start menu shortcuts for your account.
3. Close earlier Grace tabs and wait five seconds. Open **Grace**. If another stable server is already running, its version stays active until the last tab closes. For browser mode, use **Start MyAgent.cmd**. To work on source changes use **Start Development.cmd** in the repository.

**Recovery** — Close all windows and tabs and wait five seconds. In the extracted ZIP, **Repair Grace.cmd** preserves a damaged application folder beside the replacement. **Rollback Grace.cmd** switches the shortcuts back to an installed 1.1.3.1. It checks storage compatibility and backs up the database before changing its version marker. This works only for this pair of versions. Use Memory → Updates for Git-managed releases. Run **Install Grace.cmd** again to return to 1.1.3.2.

**Chat and speed test** — Grace shows one timed progress line until the answer is ready. Finance replies default to a short conclusion and up to three points. Choose Quick, Analyst or Deep research beside the message box, or ask for a “deep dive”. Context supplied shows which data a reply received. If the chart and conversation are about different companies, choose which one to use before sending. Cancel stops a pending request. Incomplete responses stay out of saved history. Performance → Test my PC compares direct Ollama and Grace Finance on the same fictional example, using the selected model. It can load that model twice. First text overlaps load and prompt processing, so do not add these times together. The timing export omits prompts, responses and account details.

**Diagnostics** — Performance measures server CPU and RAM separately from whole-PC CPU and GPU usage. Voice → Check mic measures three seconds of input locally and stops without transcription. Speak during the test. Stop cancels early. Wake listening needs to be re-enabled afterwards.

**Testing** — After building, run powershell.exe -NoProfile -File verify-install.ps1 in a new process. Keep the previous setup ZIP in dist to include rollback. Only add -Mic for a physical input check. Run node verify-chat.mjs for the chat controls in Chrome or Edge, with fictional companies and a simulated model. Run node verify-drawing.mjs for the chart, drawing and zone controls. Run node verify-financials.mjs for Financials and its questions. Run node verify-voice.mjs --installed for synthetic speech with installed local models.

Re-running setup verifies the installed files and recreates missing shortcuts. To uninstall Grace, close Grace and remove the two Grace shortcuts and the versioned application folder. Keep `%LOCALAPPDATA%\Grace` for your data and backups. Grace uses a local ZIP installer and has no Windows Apps uninstall entry.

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

## Development and releases

Use **Start Development.cmd** to run this checkout on port 4796 with its own empty profile under %LOCALAPPDATA%\Grace\Development. This profile has separate settings, cache, database and voice resources. Ollama is shared. Configure its SEC contact separately if needed. The development dashboard cannot install releases. Test servers use workspace fixtures.

**Start MyAgent.cmd** launches the stable dashboard on port 4791. Until a tagged update is installed, it uses the checkout itself, so source edits are visible to that launcher. After an installation it runs the selected snapshot under Stable\Updates and leaves the working tree untouched. Use the development launcher for new edits.

In **Memory → Updates & rollback**, choose **Check GitHub**. This uses Git with your existing credentials to read numeric tags such as v1.1.3.2 from UntamedScythe/Grace.AI. GitHub Desktop's bundled Git is a fallback. No tokens are stored by Grace. The checker fetches the candidate tag to a separate bare repository, checks its commit and file contents, and previews CHANGELOG.md. This verifies consistency with the GitHub tag, not the identity of the author. Only approve a trusted release.

To publish a candidate, commit the version change in storage.mjs and index.html with a matching changelog heading. Test it and push the commit. Publish a matching Git version tag separately when ready. Use the existing flat source layout and keep application entry points compatible with launch.mjs. Ordinary pushes do not create releases.

Close every stable tab and wait five seconds before restarting to apply an approved change. Export a portable backup first. Grace saves the previous application files and a verified SQLite snapshot under Stable\Updates. Rollback replaces the entire current database with the saved version, including its conversations and transactions. The displaced version becomes the next recovery option. A startup failure before database verification triggers recovery, which may require another launch if the database is busy. Keep the Updates directory private.
