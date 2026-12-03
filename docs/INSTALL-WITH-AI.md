# Option C — Install with an AI assistant

The most reliable path for most people: hand the job to an AI coding assistant that has
terminal access to the machine running Sonarr (e.g. Claude Code, or any agent with a shell).
It will detect your platform, back things up, install the Discover feature, and make it
survive updates — checking with you before anything irreversible.

## How to use it

1. Open your AI assistant **on the machine that runs Sonarr** (or one with SSH/terminal access to it).
2. Copy **everything inside the box below** and paste it as your message.
3. Answer its questions (where Sonarr lives, confirm the backup, etc.) and let it work.

---

> **You are installing the "Sonarr + Discover" fork onto my existing Sonarr. Follow these steps carefully.**
>
> **What this is:** a fork of Sonarr (`https://github.com/izored/Sonarr`, branch `feature/discover`) that adds a Discover tab (Trending/Popular/Anticipated/Most Watched from Trakt, with TMDb poster art). It is based on Sonarr **v5** and adds the feature via a small additive diff.
>
> **Non-negotiable safety rules:**
> - **This is a one-way upgrade.** If my Sonarr is currently v4, installing this migrates my database to v5 and I **cannot** go back to v4. Tell me this and get my explicit "yes" before doing anything that touches my database or binaries.
> - **Back up first.** Before any change, copy my Sonarr config directory (the folder containing `config.xml` and `sonarr.db`) to a safe, timestamped location, and keep a copy of the current `bin` folder for rollback. Confirm the backup exists before proceeding.
> - Never delete my library, downloads, `config.xml`, or `sonarr.db`.
> - If a step fails, stop and show me the error instead of guessing.
>
> **Step 1 — Understand my setup.** Determine: my OS; whether Sonarr runs as a Docker container, a service, or an app; the install directory and the data/config directory; and my current Sonarr version (`/api/v3/system/status`, or the About page). Report this back before continuing.
>
> **Step 2 — Pick the install method.**
> - **If I already run Sonarr in Docker:** the cleanest option is to build the fork's image from source (it ships a `Dockerfile`) or use a published image if one exists, then run it against a **copy** of my config volume. Prefer this.
> - **If Sonarr is a native/service install:** build from source and deploy over my install (Step 3).
>
> **Step 3 — Build from source (native installs).** Install the exact toolchain the fork needs: **.NET SDK 10.0.404**, **Node.js 24.19.0**, **Yarn 1.22.22**. Then:
> ```
> git clone https://github.com/izored/Sonarr.git
> cd Sonarr && git checkout feature/discover
> dotnet build src/Sonarr.sln -c Release      # ALWAYS build the whole .sln — a single .csproj fails on StyleCop
> yarn install --frozen-lockfile && yarn build
> ```
> This produces the backend in `_output/net10.0` and the frontend in `_output/UI`.
>
> **Step 4 — Deploy (native installs).** Stop the Sonarr service. Back up the current `bin` (rename it). Copy `_output/net10.0/*` into the install's `bin\` folder (exclude any `UI` subfolder). **Critical detail:** a **Release** build serves the web UI from `<InstallDir>\bin\UI`; only a Debug build looks for `<InstallDir>\UI`. Put it in the wrong place and the API works but every page returns 404, with a log line like `File ...\UI\index.html not found` that names the folder Sonarr expects. Copy `_output/UI/*` into `bin\UI`. Start the service.
>
> **Step 5 — Make it survive updates.** Sonarr's built-in updater will otherwise replace my custom build with an official one. Disable it: set **Settings → General → Updates → Automatic = off** and mechanism to **External** (or via the API: `PUT /api/v3/config/host` with `updateAutomatically=false`, `updateMechanism="external"`). Docker installs ignore the built-in updater, so this only matters for native installs.
>
> **Step 6 — Verify.** Confirm the service is running; `GET /api/v5/discover?list=trending&limit=3` returns shows (with my API key header `X-Api-Key`); my series count is unchanged; the web UI loads and shows a **Discover** tab in the sidebar above Calendar. Report the results.
>
> **Step 7 — Tell me how to keep it.** Explain, briefly: (a) my install won't auto-update anymore, by design; (b) to pull in newer Sonarr later while keeping Discover, the fork stays current by rebasing on upstream — `git fetch upstream && git rebase upstream/develop` (rarely conflicts because it's an additive diff), then rebuild and redeploy; (c) the repo includes `scripts/Update-SonarrDiscover.ps1` (Windows) that rebuilds and redeploys in one command; (d) where my backups are, in case I want to roll back.
>
> Work step by step, confirm the irreversible parts with me first, and keep my data safe.

---

**Why this works well:** the assistant adapts to *your* OS and install layout, does the backup and verification you'd otherwise forget, and knows the two things that trip people up — the **v5 UI-folder location** and the **auto-update trap**. If you get stuck, paste the error back to it.

> Tested reference: this exact process was used to install the feature on a Windows service install (Sonarr in `C:\ProgramData\Sonarr`, Release build with the UI at `C:\ProgramData\Sonarr\bin\UI`). Your paths will differ; let the assistant discover them.
