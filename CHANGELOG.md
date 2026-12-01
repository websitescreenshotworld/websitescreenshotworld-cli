# Changelog

All notable changes to the command line are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 0.2.2 - 2026-12-01

Built on `@websitescreenshotworld/sdk` 0.5.0.

### Added

- `wsw get <capture-id>` prints `pageTitle` and `pageDescription` with the capture: the page's title, and its
  description meta tag (or its `og:description` when it has no other). Both are `null` when the page has neither.

## 0.2.1 - 2026-11-15

The first published 0.2 release: 0.2.0 was tagged but never reached npm (trusted publishing was not yet set up for the
package, and the release workflow would have published it without the `wsw` command). Same code as 0.2.0.

### Fixed

- The release workflow builds before publishing, so the package keeps its `wsw` command.

## 0.2.0 - 2026-11-15 (not published)

Built on `@websitescreenshotworld/sdk` 0.4.0.

### Added

- `wsw render-link <url>`: prints a signed render link - a URL that is itself a screenshot - made locally from
  `WSW_RENDER_SECRET` and the key's prefix (from `WSW_INSTANT_SNAP_API_KEY` or `--key-prefix`). `--html` prints an
  `<img>` tag. Nothing is sent.

## 0.1.0 - 2026-11-15

The first release, built on `@websitescreenshotworld/sdk` 0.3.0.

### Added

- `wsw screenshot`, `wsw pdf`, `wsw video` and `wsw markdown`: a capture saved under the name the API suggests (or
  `-o`), or written to standard output with `-o -`; `wsw markdown` prints the page text by default. Every capture
  option of the API has a flag, and each command offers only the ones its media accepts.
- `wsw get` (a capture as JSON, or its file with `-o`), `wsw trigger` (Auto Schedule trigger now), `wsw account`
  (whose key this is), `wsw devices`, `wsw countries` and `wsw defaults`.
- `--json` on every command, and exit codes for scripts: 0 done, 1 refused by the API or the network, 2 a wrong
  command line, before anything is sent.
- Keys from `WSW_INSTANT_SNAP_API_KEY` and `WSW_AUTO_SCHEDULE_API_KEY`, never from the command line.
