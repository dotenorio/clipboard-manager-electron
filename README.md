[![CI](https://github.com/dotenorio/clipboard-manager-electron/actions/workflows/ci.yml/badge.svg)](https://github.com/dotenorio/clipboard-manager-electron/actions/workflows/ci.yml)

# Clipboard Manager Electron

A clipboard manager built with Electron. It lives in your system tray, remembers
what you copy and lets you copy it again with a click or a shortcut.
Works on Windows, Linux and macOS.

<p align="center">
  <img src="docs/history-light.png" alt="Clipboard history window, light theme" width="49%">
  <img src="docs/search-dark.png" alt="Searching the history, dark theme" width="49%">
</p>

Press `CmdOrCtrl+Shift+L` to search everything you copied. The tray menu keeps the
newest clips one click away.

## Download

Get the installer for your system from the
[latest release](https://github.com/dotenorio/clipboard-manager-electron/releases/latest).
On Windows there is also a `.zip`: extract it anywhere and run the `.exe`, no installation needed.

To update, just run the new version: it replaces the one that is running.
Launching the app while it is already running opens the history window.

The builds are not code-signed yet:

* **Windows** shows a SmartScreen warning: click *More info* → *Run anyway*.
* **macOS** may say the app is damaged. Move it to Applications and run
  `xattr -cr /Applications/clipboard-manager-electron.app` once.

## History

Clips are kept in a SQLite database (`history.db` in the app's data folder) and
never leave your computer. Choose how many to keep in the tray menu, from 10 up
to *Unlimited*; searching stays fast with tens of thousands of clips.

The tray menu lists the 10 newest clips and 30 more in a submenu. Everything else
is one search away with `CmdOrCtrl+Shift+L`.

## Shortcuts

* `CmdOrCtrl+Shift+0` … `CmdOrCtrl+Shift+9`: copy clip #1 (newest) … #10
* `CmdOrCtrl+Shift+L`: open a window with the whole clipboard history (by @savannahar68).
  Type to search, `↑` `↓` to move, `Esc` to close. `Enter` or a click pastes the clip into
  the application you were using; `Shift+Enter` only copies it.

### Pasting into other applications

Pasting needs a helper that can press `Ctrl+V` (`Cmd+V`) for you:

* **Windows:** built in.
* **macOS:** allow the app in *System Settings → Privacy & Security → Accessibility*
  (it asks the first time).
* **Linux:** install `xdotool` (X11) or `wtype` (Wayland).

Without it, choosing a clip only copies it. To always copy only, turn off
*Paste when choosing from search* in the tray menu.
* `CmdOrCtrl+Shift+Y`: open the tray menu _(Windows and macOS)_

If another app already uses one of these shortcuts, it is skipped and a warning is logged.

## Development

You need [Node.js](https://nodejs.org/) 22 or newer.

```
git clone https://github.com/dotenorio/clipboard-manager-electron.git
cd clipboard-manager-electron
npm install
npm start
```

* `npm test`: unit tests
* `npm run lint`: ESLint ([neostandard](https://github.com/neostandard/neostandard) style)

### Build installers

```
npm run build -- --win     # NSIS installer and portable .exe
npm run build -- --linux   # AppImage, .deb and .rpm
npm run build -- --mac     # .dmg (must run on a Mac)
```

The files end up in `dist/`.

### Release

1. Bump `version` in `package.json` and merge it into `master`.
2. On GitHub, open *Actions* → *Release* → *Run workflow* (or push a tag like `v4.0.0`).
3. The workflow builds every platform and attaches the files to a draft release.
   Review it and publish it.

Every pull request also builds installers: download them from the *Build* run's
*Artifacts* to test before releasing.

## Upgrading from 3.x

Your history and settings are kept: the first time 4.x starts, it moves the clips
from `copied.json` into `history.db`.

A running 3.x copy cannot hand over to a newer version: quit it from the tray
before starting 4.x for the first time. From 4.x on, starting a newer version
replaces the one that is running.
