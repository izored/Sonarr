# Changelog

Notable changes to **this fork** — that is, to the [Discover feature](README.md#what-this-fork-adds)
and the fork's own tooling and docs. For everything else, see upstream Sonarr's
[release notes](https://github.com/Sonarr/Sonarr/releases).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This fork tracks upstream `v5-develop` continuously and does not cut its own
versioned releases, so changes are grouped under dated headings.

## Unreleased

### Fixed

- **Discover no longer freezes while poster art is loading.** The poster
  resolver awaited *every* TMDb lookup before the grid rendered anything, so a
  single slow lookup blocked the whole tab. Measured on a cold cache: the 40
  poster lookups for one list took **66 s** in total, dominated by a single
  lookup that alone took **60.5 s** — and Discover showed nothing but a loading
  spinner for that entire time. Posters are now published to the grid
  individually as they resolve, so the grid appears as soon as the list itself
  arrives (~300 ms) and fills in progressively.

- **A show whose poster cannot be found is no longer dropped from the grid.**
  Shows were filtered out unless their poster had resolved, so any lookup that
  failed silently removed that show — and when TMDb was unreachable the grid
  rendered completely empty with no error. Every show returned by the list is
  now rendered; where artwork cannot be found, the card shows a titled
  placeholder instead of a poster.

- **Poster lookups now time out.** Each request is capped at 8 seconds, so a
  hung TMDb request can no longer stall the page indefinitely.

### Changed

- README: the Posters section previously stated that "shows with no artwork
  anywhere are hidden so the grid is always real posters", which no longer
  describes the behaviour after the fixes above.
