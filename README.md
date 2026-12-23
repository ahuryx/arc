# Arc

Stay on top of time, weather, markets, notes, and focus with a collection of
desktop widgets.

Cross-platform desktop app for **Windows**, **macOS**, and **Linux**, built with
[Tauri 2](https://tauri.app/), [React](https://react.dev/), and
[TypeScript](https://www.typescriptlang.org/).

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Latest release](https://img.shields.io/github/v/release/ahuryx/arc)](https://github.com/ahuryx/arc/releases/latest)
[![Contributor Covenant](https://img.shields.io/badge/Contributor%20Covenant-2.1-4baaaa.svg)](CODE_OF_CONDUCT.md)
[![Build & Release](https://github.com/ahuryx/arc/actions/workflows/release.yml/badge.svg)](https://github.com/ahuryx/arc/actions/workflows/release.yml)

## Features

- **Nine widgets**
  - **Clock** and **World clock** — any time zone, 12 or 24 hours
  - **Calendar** — Gregorian or Jalali (شمسی)
  - **Prices** — currencies, gold and coins, each in the currency you choose,
    including Toman prices from Iran
  - **Weather** — now and the next four days, for any city
  - **Tasks** — a short to-do list
  - **Notes** — several notes with Markdown, and a large window with search,
    pins and a trash (<kbd>F11</kbd> for full screen)
  - **Pomodoro** — with a notification when a phase ends
  - **System** — processor, memory, disk and network
- **Your look** — dark, light or system theme; five accent colours; a solid or a
  translucent material, and Liquid Glass on macOS 26
- **Your layout** — columns on the left and right, or drag widgets anywhere;
  lock them, or keep them above other windows
- **Tray menu** — show, hide, arrange and lock widgets
- **Updates inside the app** — Settings → About

## Screenshots

<!-- Add screenshots or a short demo GIF here -->

## Download

Prebuilt installers for Windows, macOS, and Linux are published on the
[Releases page](https://github.com/ahuryx/arc/releases). Each release provides
platform-native packages (`.exe`, `.dmg`, AppImage/`.deb`/`.rpm`).

The installers are not signed with a paid certificate yet, so the system warns
you the first time:

- **Windows**: choose _More info_, then _Run anyway_
- **macOS**: open Arc once, then allow it in _System Settings → Privacy &
  Security → Open Anyway_

To build from source instead, follow the steps below.

## Requirements

- [Node.js](https://nodejs.org/) 22.13+
- [pnpm](https://pnpm.io/) 11
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- Platform toolchain:
  - **Windows**: WebView2 (preinstalled on Win10/11)
  - **macOS**: Xcode Command Line Tools
  - **Linux**: `webkit2gtk-4.1`, `libayatana-appindicator3-dev`, `librsvg2-dev`,
    `build-essential`, etc. — see the
    [Tauri Linux prerequisites](https://v2.tauri.app/start/prerequisites/#linux)

For full prerequisites, see the
[Tauri prerequisites guide](https://v2.tauri.app/start/prerequisites/).

## Quick start

```bash
git clone https://github.com/ahuryx/arc.git
cd arc
pnpm install
pnpm tauri dev
```

### Useful scripts

| Command            | Description                                           |
| ------------------ | ----------------------------------------------------- |
| `pnpm dev`         | Vite frontend only                                    |
| `pnpm build`       | Typecheck + production frontend build                 |
| `pnpm lint`        | ESLint                                                |
| `pnpm test`        | Unit tests                                            |
| `pnpm tauri dev`   | Run the full desktop app                              |
| `pnpm tauri build` | Produce installers / bundles for the current platform |

## Project layout

```
src/core/            Settings, notes and tasks stores, window manager, tray
src/feeds/           Weather and prices
src/widgets/         One folder per widget
src/notes/           Notes editor and the large notes window
src/settings/        Settings window
src/shell/           Window frames
src-tauri/src/       Rust host: files on disk, system numbers, window backdrop
src-tauri/capabilities/  What each window is allowed to do
CONTEXT.md           Words and rules for contributors
```

## Data and credits

Arc has no account, no tracking and no server of its own. Settings, notes and
tasks stay on your computer. The widgets read public data from:

- [Open-Meteo](https://open-meteo.com/) — weather and city search (CC BY 4.0)
- [Binance](https://www.binance.com/), [CoinGecko](https://www.coingecko.com/)
  and [Nobitex](https://nobitex.ir/) — coins
- [currency-api](https://github.com/fawazahmed0/exchange-api) — currencies
- [Gold API](https://gold-api.com/) — gold and silver
- Tehran cash market prices — see `src/feeds/prices/sources.ts`

Flags are from [circle-flags](https://github.com/HatScripts/circle-flags) (MIT),
coin icons from [Ledger](https://github.com/LedgerHQ/crypto-icons). The fonts
are [Geist](https://github.com/vercel/geist-font) and
[Vazirmatn](https://github.com/rastikerdar/vazirmatn) (both OFL 1.1).

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) and
follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please do not file public issues for security vulnerabilities. See
[SECURITY.md](SECURITY.md).

## License

This project is licensed under the [MIT License](LICENSE).
