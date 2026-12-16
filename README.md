# Sable

Vertical tabs and spaces for Chrome. This is Zen's layout as an extension, not a second browser engine.

Chrome does not let an extension delete the top tab strip or draw its own window. Zen can, because Zen is Firefox. Sable does the part Chrome allows:

- a side panel with pinned tabs, spaces (Chrome tab groups), drag to reorder, and reopen
- a new tab page with search and your top sites
- Alt+S opens the sidebar

## Install

1. Clone this repo, or download it as a ZIP and unzip it.
2. Open `chrome://extensions`.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose this folder (the one that contains `manifest.json`).
5. Click the Sable toolbar icon. If you don't see it, open the puzzle-piece menu and pin Sable.

The sidebar lists tabs in the current window. **Space** starts a tab group. Right-click a tab to pin, mute, move, or close it. **Compact** keeps favicons only. **Theme** cycles Dusk, Dawn, and Graphite, and the new tab page follows.

To use it in Incognito, open the extension's details and allow Incognito.

## Remove

On `chrome://extensions`, click Remove. Your real tabs stay where Chrome put them.
