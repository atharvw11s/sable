# Sable

A Chromium browser in its own window: vertical tabs, spaces, compact mode, settings, bookmarks, history, split view, and glance previews.

**Download (Windows, no Node):** [Sable-win64.zip](https://github.com/atharvw11s/sable/releases/download/v0.3.0/Sable-win64.zip)

If v0.3.0 is not up yet, use the [latest release](https://github.com/atharvw11s/sable/releases) or run the **Build Windows** workflow under Actions.

1. Unzip.
2. Open `Sable-win32-x64`.
3. Run `Sable.exe`.

Windows may block unsigned apps: **More info → Run anyway**.

## Features

- Vertical tabs and pin essentials
- Spaces (workspaces) with rename / delete
- Compact mode (Alt+\\) — icon rail, hover to expand
- Settings: theme, search engine, sidebar side, session restore
- Bookmarks (Ctrl+D) and history (Ctrl+H)
- Split view — right-click a tab → Split beside
- Glance preview — right-click a tab → Preview
- Find in page (Ctrl+F), command palette (Ctrl+K)
- Mute, duplicate, close others, drag reorder

## Shortcuts

| Key | Action |
|-----|--------|
| Ctrl+T | New tab |
| Ctrl+W | Close tab |
| Ctrl+L | Address bar |
| Ctrl+K | Commands |
| Ctrl+F | Find |
| Ctrl+D | Bookmark |
| Ctrl+H | History |
| Ctrl+Tab | Next tab |
| Ctrl+Shift+T | Reopen closed |
| Alt+\\ | Compact |

## Build from source

Needs [Node.js](https://nodejs.org):

```
npm install
npm start
```

Windows package:

```
npm run pack:win
```

The old Chrome side-panel experiment lives in `extension/`.
