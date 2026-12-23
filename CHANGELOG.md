# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-23

First stable version. Arc 0.2.0-beta.3 can update from Settings → About; notes and settings are kept.

### Added

- Prices widget in place of Crypto: more than 60 currencies (Iran and the UAE included), gold, silver and coins, each in the currency you choose. Your coins are kept
- World clock, Tasks and System widgets
- Notes: Markdown with headings, checklists and links; a large window with search, pins, a trash and full screen (F11)
- Weather: any city in the world, night icons and a four-day forecast
- Material setting: solid, translucent, or Liquid Glass on macOS 26
- Five accent colours; gold is the default
- Pomodoro: a notification and a sound when a phase ends; the time stays right after sleep
- Undo after you delete a note or a task

### Changed

- New look: dark, gold accent, translucent widgets, Geist font
- New installs start with the dark theme. Your saved theme is kept
- Drag a widget by its title; the lock switch is in Settings → General
- Settings are saved as small changes, one at a time, with a backup file
- Dependencies updated: Tauri 2.13, Vite 8.4, TipTap 3.35, Vitest 5

### Fixed

- Resetting the settings no longer deletes notes
- Undo (Ctrl+Z) in a note can no longer bring back the text of another note
- A broken settings file no longer makes the app start empty without a copy
- Starting Arc a second time opens the settings instead of a second set of widgets
- Showing and hiding a widget quickly no longer leaves it in the wrong state
- A widget on a screen that is gone moves back to the main screen
- Calendar: "today" changes at midnight, and Jalali dates are right in every time zone
- Prices show when they are old, and small prices no longer show as $0

### Security

- Content Security Policy is on, and each window has only the permissions it needs
- GitHub Actions are pinned to commits; CI runs lint, tests and Rust checks on Windows, macOS and Linux

## [0.2.0-beta.3] - 2026-11-09

Pre-release (beta). First version with in-app updates: install this one by hand once; later versions update from Settings → About.

### Added

- In-app updates: Settings → About checks for a new version and installs it in place (settings are kept; no uninstall step)

## [0.2.0-beta.2] - 2026-11-09

Pre-release (beta).

### Added

- Clock widget: choose a time zone in Settings → Clock (default: device time)

### Fixed

- Theme switch now updates native window backgrounds (missing Tauri permission)
- Crypto: delisted Binance pairs no longer show frozen prices; missing coins fall back to CoinGecko

### Changed

- Dependencies updated: Vite 8, ESLint 10, TypeScript 6.0, Tauri 2.12 (JS + Rust)

## [0.2.0-beta.0] - 2026-08-03

Pre-release (beta). Not a stable v1 — expect bugs and breaking changes.

### Changed

- Notes widget uses a live rich-text editor (TipTap); markdown formats as you type — no Edit/Preview toggle
- About panel shows version and Beta label

## [0.1.0] - 2026-07-23

### Added

- Initial open-source release of Arc
- Desktop widgets: Clock, Calendar, Crypto, Weather, Notes, Pomodoro
- Workspace settings: theme, arrange, keep-on-top, lock, autostart
- Optional Jalali calendar / Persian locale support

[Unreleased]: https://github.com/ahuryx/arc/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/ahuryx/arc/compare/v0.2.0-beta.3...v1.0.0
[0.2.0-beta.3]: https://github.com/ahuryx/arc/compare/v0.2.0-beta.2...v0.2.0-beta.3
[0.2.0-beta.2]: https://github.com/ahuryx/arc/compare/v0.2.0-beta.1...v0.2.0-beta.2
[0.2.0-beta.0]: https://github.com/ahuryx/arc/compare/v0.1.0...v0.2.0-beta.0
[0.1.0]: https://github.com/ahuryx/arc/releases/tag/v0.1.0
