# <img width="24px" src="./Logo/256.png" alt="Sonarr"></img> Sonarr + Discover

> **An unofficial fork of [Sonarr](https://github.com/Sonarr/Sonarr) that adds a built-in Discover page** for finding new shows to add — trending, popular, anticipated, and most-watched, straight from your Sonarr sidebar.
>
> This is **not** an official Sonarr release and is not affiliated with or endorsed by the Sonarr team. It tracks Sonarr's `v5-develop` branch and adds one feature on top. For everything *except* the Discover feature, upstream Sonarr documentation applies.

---

## What this fork adds

A **Discover** tab in the sidebar (just above Calendar) that helps you find shows to add — instead of only searching by name:

- **Four lists** powered by [Trakt](https://trakt.tv): **Trending · Popular · Anticipated · Most Watched**
- A **poster grid** with ratings, network, year, status, and synopsis
- **"In Library" badges** on shows you already track
- Click a show → hands off to Sonarr's **native Add Series** flow (root folder, quality profile, monitoring — all the usual options)
- Click a show you already have → jumps to its series page

<!-- Add a screenshot at docs/discover.png and it will show here -->
<p align="center"><img src="./docs/discover.png" alt="Discover page" width="800"></p>

### Why

Sonarr is great at *managing* the shows you know you want, but it has no built-in way to *discover* new ones — a [long-requested feature](https://github.com/Sonarr/Sonarr/issues/5867) that Radarr has (its Discover tab) but Sonarr does not. This fork fills that gap natively.

### How it works

- **Data:** the trending/popular/anticipated/most-watched lists come from Trakt's public endpoints. The fork **reuses Sonarr's own built-in Trakt client id** (the same one already used for Trakt import lists) — so there is **no API key to configure and no secret to manage**.
- **Posters:** resolved server-side. TMDb poster art is fetched **without an API key** by reading TMDb's public pages; results are cached (24h). List results are cached (30m). The grid renders as soon as the list arrives and posters fill in progressively as each lookup returns, so one slow lookup never holds up the page; each lookup is capped at 8s, and a show whose artwork can't be found still appears, with a titled placeholder in place of the poster.
- **Add flow:** reuses Sonarr's existing Add Series UI — nothing is reimplemented, so it behaves exactly like adding a series normally.

> ### ⚠️ Disclaimer: Trakt's future is uncertain
>
> The **lists** (trending/popular/anticipated/most-watched) currently come from **Trakt**, and Trakt is actively **tightening API access** — see [Updating Trakt Limits for 2026](https://forums.trakt.tv/t/updating-trakt-limits-for-2026/101592). Community reports indicate creating API connections is becoming **VIP-gated** (roughly one connection per user), plus a Fair-Use rate policy and [Cloudflare blocking](https://github.com/trakt/trakt-api/issues/740) of automated calls.
>
> What this means for you:
> - **Today it works.** This fork reuses Sonarr's own built-in, public Trakt client id — you don't configure or manage any key.
> - **No guarantees going forward.** Because every install shares that one public key, Trakt could rate-limit, Cloudflare-block, or otherwise restrict it at any time, with no action on your part. The Trakt-powered lists may degrade or stop working, and **that is outside this fork's control**.
> - **Posters are unaffected** — they come from TMDb, not Trakt.
> - **Direction of travel:** the resilient path is to source the lists from **TMDb** (which also offers trending/popular/discover endpoints) so the feature no longer depends on Trakt. That's the intended evolution; see [issues](https://github.com/izored/Sonarr/issues).
>
> **Use this feature understanding that the Trakt data source is best-effort and may change or break due to decisions made by Trakt, not by this project.**

The whole feature is an **additive diff**: five new files plus three tiny edits (a route, a sidebar entry, and translation strings). That is deliberate — it keeps rebasing on top of upstream Sonarr painless (see [docs/MAINTAINING.md](docs/MAINTAINING.md)).

**Endpoints added:** `GET /api/v5/discover?list={trending|popular|anticipated|watched}` and `GET /api/v5/discover/poster?tmdbId={id}`.

---

## Install

> ⚠️ This is a v5 build (based on Sonarr `v5-develop`). Running it will migrate your database to v5, which is **one-way** — [back up](https://wiki.servarr.com/sonarr/system#backup) your database first.

### Docker (recommended for "set and forget")

Docker is the cleanest way to run a custom build long-term: updates come from pulling a new image, so nothing ever self-overwrites your binaries.

```bash
docker run -d --name sonarr-discover \
  -p 8989:8989 \
  -v /path/to/config:/config \
  -v /path/to/tv:/tv \
  -v /path/to/downloads:/downloads \
  ghcr.io/izored/sonarr-discover:latest
```

Images are built by CI from this repo (see [`.github/workflows/fork-build.yml`](.github/workflows/fork-build.yml)). Build it yourself with the included [`Dockerfile`](Dockerfile): `docker build -t sonarr-discover .`

### Windows (build from source)

Requires **.NET SDK 10.0.302**, **Node 20.11.1**, **Yarn 1.22.19**.

```powershell
git clone https://github.com/izored/Sonarr.git
cd Sonarr
git checkout feature/discover
dotnet build src/Sonarr.sln -c Release      # backend  -> _output/net10.0
yarn install; yarn build                    # frontend -> _output/UI
```

Then deploy over an existing Windows install with the helper script — it stops the service, copies the build, and restarts:

```powershell
./scripts/Update-SonarrDiscover.ps1
```

**Important on Windows/native installs:** turn **off** Sonarr's built-in auto-update (*Settings → General → Updates*), otherwise it can replace your custom build with an official one. Docker installs are not affected by this.

### With an AI assistant (easiest for non-technical setups)

Not comfortable with the command line? Hand the whole job to an AI coding assistant that has terminal access to your server. See **[docs/INSTALL-WITH-AI.md](docs/INSTALL-WITH-AI.md)** for a ready-to-paste prompt — it detects your platform, backs up your data, installs the feature, and makes it survive updates, checking with you before anything irreversible.

---

## Staying current with upstream Sonarr

Because the feature is a clean additive diff, keeping up with Sonarr is a short rebase — full details and a copy-paste workflow are in **[docs/MAINTAINING.md](docs/MAINTAINING.md)**. In short:

```bash
git fetch upstream
git rebase upstream/v5-develop   # conflicts are rare (only 3 small shared edits)
# rebuild + redeploy (or let CI build the Docker image)
```

---

## Support

**For issues with the Discover feature or this fork**, use this repo's issue tracker — **please do not** raise fork-specific issues with the upstream Sonarr project. For everything else, upstream Sonarr's excellent resources apply:

- [Sonarr Wiki](https://wiki.servarr.com/Sonarr) · [FAQ](https://wiki.servarr.com/sonarr/faq) · [Forums](https://forums.sonarr.tv/) · [Discord](https://discord.gg/M6BvZn5)

---

## Credits & License

This fork stands entirely on the work of the **[Sonarr](https://github.com/Sonarr/Sonarr) team and contributors** — all the hard parts are theirs. Please [support Sonarr](https://opencollective.com/sonarr).

- Licensed under [GNU GPL v3](http://www.gnu.org/licenses/gpl.html), same as upstream Sonarr.
- Sonarr is Copyright 2010-2025 the Sonarr contributors.
- The "Sonarr" name and logo belong to the Sonarr project; this fork uses them only to indicate its origin and is not an official Sonarr product.
