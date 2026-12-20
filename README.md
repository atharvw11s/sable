# Sable

Calm vertical-tab browser experiment.

## What ships today

**Electron app** (Chromium *inside* Electron — not a Chromium source fork):

- Vertical tabs, spaces, glass sidebar, compact mode  
- Settings, bookmarks, history, split, glance, unpacked extensions  

**Windows (no Node):** [latest release](https://github.com/atharvw11s/sable/releases/latest) — unzip and run `Sable.exe`.

```bash
npm install && npm start
npm run pack:win   # Windows package
```

## Real Chromium (not Electron)

Arc and Dia are **closed source**. Zen is **open source but Firefox**. For an **open Chromium** Arc-like base, see **[Ardia](https://github.com/ardia-browser/ardia)**.

Full write-up: **[docs/REAL_CHROMIUM.md](docs/REAL_CHROMIUM.md)** — licenses, Codespaces limits, fork paths, UI targets (floating center new-tab bar, resizable glass sidebar, compact without hover jank).

## Use (Electron build)

- Address shows the host until focused  
- Compact / Alt+\\  
- Right-click tab: pin, mute, split, preview  
- Settings: theme, search, sidebar side, library, extensions  
