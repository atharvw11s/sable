# Real Chromium path (not Electron)

## License facts (2026)

| Project | Engine | Open source? |
|---------|--------|----------------|
| **Arc** | Chromium | **No** — proprietary (The Browser Company / Atlassian). Shutting down ~22 Dec 2026. |
| **Dia** | Chromium | **No** — proprietary. |
| **Zen** | **Firefox (Gecko)** | **Yes** — [zen-browser/desktop](https://github.com/zen-browser/desktop) (MPL). Not Chromium. |
| **Ardia** | Chromium | **Yes** — [ardia-browser/ardia](https://github.com/ardia-browser/ardia) (GPLv3 / Apache for app code). Arc-like sidebar, splits, Windows builds. |
| **Cra** | Chromium | **Yes** — [VictorKildahl/cra](https://github.com/VictorKildahl/cra), macOS-first Arc replacement. |
| **Sable (this repo, today)** | Electron + Chromium | Open — but **Electron shell**, not a Chromium source fork. |

You cannot “copy Arc/Dia source.” You *can* study **behavior** from videos/docs and implement against **open** code (Ardia, Zen, Chromium). Zen’s compact/transparency lives in Firefox chrome CSS/JS, not Blink.

## What you asked for (target behavior)

Inspired by Zen + Arc + Dia UX (behavior only):

1. **UI** = Sable website inner window (no fake desktop wallpaper behind the frame).
2. **Expanded sidebar** — glass / translucent chrome.
3. **Compact** — stable icon strip; no janky hover-grow that breaks clicks; edge hover optional like Zen, not required.
4. **New tab** — small **floating center** omnibox / command bar (Arc ⌘T, Dia “Ask” style). **Not** a full page living inside the sidebar.
5. **Sidebar resizable** by drag; width persisted.
6. **Performance** — Chromium `args.gn` / official build flags when forking; not Electron packer flags.

## Why Codespaces alone is not enough

A **full Chromium checkout + link** needs roughly:

- Tens of GB disk  
- Many hours of compile  
- High RAM  

Default GitHub Codespaces sizes are usually too small for a clean Chromium `ninja chrome`. Codespaces is fine for:

- Editing this repo  
- Building the **current Electron** Sable  
- Studying Ardia/Zen trees if you clone them with LFS/submodules carefully  

It is **not** a substitute for a local or self-hosted builder for a Chromium fork.

## Practical paths (pick one)

### A — Use an existing open Chromium Arc-like browser (fastest)

1. Download **Ardia** (Windows installers on their site/releases).  
2. Or contribute upstream to Ardia if you want Sable branding/themes.  
3. Keep this repo as the Electron prototype / UI experiments.

### B — Fork Ardia or another Chromium-based open project

1. Fork [ardia-browser/ardia](https://github.com/ardia-browser/ardia).  
2. Rebrand chrome (name, icons, glass tokens from Sable website CSS).  
3. Adjust compact + floating NTP to match the list above.  
4. Build with **their** documented pipeline (not Electron).

### C — Chromium source overlay (slowest, purest)

1. Follow [Chromium build instructions](https://chromium.googlesource.com/chromium/src/+/main/docs/README.md) on a strong machine.  
2. Patch `chrome/browser/ui` for vertical sidebar layout, hide horizontal tab strip, floating omnibox WebUI.  
3. Ship official_build + thin LTO style `args.gn`.  
4. CI needs self-hosted runners; standard GHA free tier will not finish Chromium.

### D — Stay on Electron (current Sable releases)

Shipable today: [Releases](https://github.com/atharvw11s/sable/releases).  
Engine is still a wrapper. Do not call it “Chromium at source.”

## UI tokens to reuse from the website demo

When implementing native chrome or a fork skin, match the **inner** shell only:

- Glass: `color-mix` sidebar + `backdrop-filter: blur(22px)`  
- Sidebar width ~15.25rem expanded; compact ~48–64px icons  
- Floating command: fixed, ~34rem max-width, top ~16%, centered  
- No outer wallpaper / window-in-desktop frame  

## Codespaces (this repo)

```bash
# In a Codespace on atharvw11s/sable
npm install
npm start          # Electron Sable only
npm run pack:win   # Windows zip if tooling allows
```

For real Chromium work, open Codespace on **ardia** (or your Chromium tree), not only on this Electron tree.

## Bottom line

- **Arc/Dia source: unavailable.**  
- **Zen source: available, Firefox.**  
- **Ardia: available Chromium + Arc-like UI.**  
- **This repo: Electron Sable + docs toward a real fork.**  

Next engineering step that actually ships a Chromium product: fork/skin **Ardia** or start Chromium patches on a machine that can compile Chromium — not more Electron pretending to be source.
