# Maintaining this fork

The goal of this document: **keep the Discover feature working on top of a moving upstream Sonarr, indefinitely, with as little effort as possible.**

## The core idea: keep the diff additive

Upstream Sonarr (`Sonarr/Sonarr`, branch `develop`) moves fast. A fork rots when it carries a large, tangled diff that conflicts on every sync. This fork is designed the opposite way — the Discover feature is almost entirely **new files**, with only **four** small edits to files upstream also touches:

| Kind | Files |
|------|-------|
| **New (never conflict)** | `src/NzbDrone.Core/Discover/*`, `src/Sonarr.Api.V5/Discover/*`, `frontend/src/Discover/*`, `scripts/Update-SonarrDiscover.ps1`, `Dockerfile`, `.github/workflows/fork-build.yml`, `docs/*` |
| **Small shared edits (occasional conflicts)** | `frontend/src/App/AppRoutes.tsx` (one route), `frontend/src/Components/Page/Sidebar/PageSidebar.tsx` (one nav item), `frontend/src/System/Status/MoreInfo/MoreInfo.tsx` (one `<ForkInfo />` line), `src/NzbDrone.Core/Localization/Core/en.json` (a few strings) |

Only those four shared edits can ever conflict, and each is a tiny, obvious insertion. **When adding to this fork, prefer new files over editing upstream ones.** That is what keeps sync cheap.

## Remotes

```bash
git remote -v
# origin    https://github.com/izored/Sonarr.git   (your fork)
# upstream  https://github.com/Sonarr/Sonarr.git    (official Sonarr)
```

If `upstream` is missing: `git remote add upstream https://github.com/Sonarr/Sonarr.git`

## Syncing with upstream (the routine)

```bash
git fetch upstream
git checkout feature/discover
git rebase upstream/develop
```

- **No conflicts?** Rebuild and you're done.
- **Conflicts?** They'll be in one of the four shared files above. Open each, keep both upstream's change and the Discover insertion (route / nav item / fork rows / strings), then `git add <file>` and `git rebase --continue`.

Then force-push the rebased branch to your fork:

```bash
git push --force-with-lease origin feature/discover
```

> Prefer **rebase** over merge here — it keeps the Discover change as a clean set of commits on top of the latest Sonarr, which is far easier to reason about and to re-sync next time.

## Rebuild & redeploy after a sync

**Windows install:**
```powershell
./scripts/Update-SonarrDiscover.ps1        # builds backend + frontend, deploys, restarts the service
```

**Docker:** just push to `feature/discover` (or run the workflow) — CI rebuilds and publishes `ghcr.io/izored/sonarr-discover:latest`. Pull it and recreate the container.

## Keeping it alive automatically

[`.github/workflows/fork-build.yml`](../.github/workflows/fork-build.yml) runs:

- **on push** to `feature/discover` — builds and publishes the Docker image, and
- **on a weekly schedule** — attempts a clean rebase onto the latest `upstream/develop` and, if it succeeds with no conflicts, rebuilds and republishes.

> **Note:** GitHub only runs scheduled workflows from the repository's **default branch**. This fork's default branch is still `v5-develop`, which does not carry this workflow, so the weekly run has never fired. Make `feature/discover` the default branch (repo **Settings → General → Default branch**) to turn it on; until then, sync by hand with the routine above.

If the weekly auto-rebase **fails** (a real conflict in one of the four shared files), the workflow stops and leaves `feature/discover` untouched, so you can resolve it by hand with the routine above. This means the fork keeps itself current for free most weeks, and only asks for you when upstream actually touches the same lines.

## Don't let the built-in updater fight you (bare-metal only)

Sonarr's built-in updater will happily replace your custom `bin` with an official build. On a Windows/native install, disable it: **Settings → General → Updates → Automatic = off**, and set the mechanism to **External**. (Docker installs ignore the built-in updater entirely — another reason Docker is the low-maintenance path.)

## Versioning

Tag fork releases so users can pin a known-good build, e.g. `v5-discover-2026.08.05`. The CI image is also tagged with the short commit SHA, so `ghcr.io/izored/sonarr-discover:<sha>` is always reproducible.
