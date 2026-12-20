const app = document.querySelector("#app");
const addr = document.querySelector("#addr");
const hero = document.querySelector("#hero");
const pinnedEl = document.querySelector("#pinned");
const tabsEl = document.querySelector("#tabs");
const spacesEl = document.querySelector("#spaces");
const spaceLabel = document.querySelector("#space-label");
const newtab = document.querySelector("#newtab");
const recentEl = document.querySelector("#recent");
const downloadsEl = document.querySelector("#downloads");
const mediaEl = document.querySelector("#media");
const progress = document.querySelector("#progress");
const menuEl = document.querySelector("#menu");
const compactBtn = document.querySelector("#compact");
const settingsBtn = document.querySelector("#settings");
const starBtn = document.querySelector("#star");
const findForm = document.querySelector("#find-form");
const findInput = document.querySelector("#find");
const glanceBar = document.querySelector("#glance-bar");
const cmdForm = document.querySelector("#cmd-form");
const cmdInput = document.querySelector("#cmd");
const cmdList = document.querySelector("#cmd-list");
const panelEl = document.querySelector("#panel");
const slot = document.querySelector("#slot");
const backBtn = document.querySelector("#back");
const forwardBtn = document.querySelector("#forward");
const reloadBtn = document.querySelector("#reload");

const THEMES = [
  ["dusk", "Dusk"],
  ["dawn", "Dawn"],
  ["graphite", "Graphite"],
];
const ICONS = {
  back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 6 9 12l6 6"/></svg>',
  forward: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m9 6 6 6-6 6"/></svg>',
  reload: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 12a8 8 0 1 1-2.2-5.5"/><path d="M20 4v6h-6"/></svg>',
  stop: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 7l10 10M17 7 7 17"/></svg>',
  min: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 12h14"/></svg>',
  max: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="5" width="14" height="14" rx="1.5"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 7l10 10M17 7 7 17"/></svg>',
};

backBtn.innerHTML = ICONS.back;
forwardBtn.innerHTML = ICONS.forward;
reloadBtn.innerHTML = ICONS.reload;
document.querySelector("#min").innerHTML = ICONS.min;
document.querySelector("#max").innerHTML = ICONS.max;
document.querySelector("#close").innerHTML = ICONS.close;

let state = null;

function tick() {
  document.querySelector("#clock").textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}
tick();
setInterval(tick, 30_000);

function sendBounds() {
  const rect = slot.getBoundingClientRect();
  window.sable.bounds({ x: rect.x, y: rect.y, width: rect.width, height: rect.height });
}
new ResizeObserver(sendBounds).observe(slot);
window.addEventListener("resize", sendBounds);

document.querySelector("#add-tab").addEventListener("click", () => window.sable.newTab());
document.querySelector("#add-space").addEventListener("click", () => window.sable.addSpace());
compactBtn.addEventListener("click", () => window.sable.compact(!state?.compact));
settingsBtn.addEventListener("click", () => window.sable.panel("settings"));
starBtn.addEventListener("click", () => window.sable.bookmark());
document.querySelector("#glance-close").addEventListener("click", () => window.sable.glanceClose());
document.querySelector("#glance-keep").addEventListener("click", () => window.sable.glanceKeep());
findForm.addEventListener("submit", (event) => {
  event.preventDefault();
  window.sable.find(findInput.value);
});
findInput.addEventListener("input", () => window.sable.find(findInput.value));
cmdForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const current = cmdList.querySelector("[aria-current='true']");
  current?.click();
});
cmdInput.addEventListener("input", renderCommand);
backBtn.addEventListener("click", () => state?.activeTabId && window.sable.back(state.activeTabId));
forwardBtn.addEventListener("click", () => state?.activeTabId && window.sable.forward(state.activeTabId));
reloadBtn.addEventListener("click", () => state?.activeTabId && window.sable.reload(state.activeTabId));
document.querySelector("#min").addEventListener("click", () => window.sable.window("minimize"));
document.querySelector("#max").addEventListener("click", () => window.sable.window("maximize"));
document.querySelector("#close").addEventListener("click", () => window.sable.window("close"));
document.querySelector("#drag").addEventListener("dblclick", () => window.sable.window("maximize"));

document.querySelector("#addr-form").addEventListener("submit", (event) => {
  event.preventDefault();
  go(addr.value);
});
document.querySelector("#hero-form").addEventListener("submit", (event) => {
  event.preventDefault();
  go(hero.value);
  hero.value = "";
});

function go(raw) {
  if (!state?.activeTabId) return;
  window.sable.navigate(state.activeTabId, raw);
  addr.blur();
}

function renderMedia() {
  const playing = state.tabs.find((tab) => tab.audible) || null;
  mediaEl.hidden = !playing;
  mediaEl.replaceChildren();
  if (!playing) return;
  const label = document.createElement("span");
  label.className = "who";
  label.textContent = playing.title || "Audio";
  const mute = document.createElement("button");
  mute.type = "button";
  mute.textContent = playing.muted ? "🔇" : "🔊";
  mute.addEventListener("click", () => window.sable.mute(playing.id));
  mediaEl.append(label, mute);
}

function hostLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

addr.addEventListener("focus", () => {
  const active = state?.tabs.find((tab) => tab.id === state.activeTabId);
  addr.value = active?.url || "";
  addr.select();
});

document.addEventListener("pointerdown", (event) => {
  if (!menuEl.hidden && !menuEl.contains(event.target)) closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMenu();
    if (!cmdForm.hidden) {
      cmdForm.hidden = true;
      cmdInput.value = "";
    }
    if (!findForm.hidden) {
      findForm.hidden = true;
      findInput.value = "";
      window.sable.find("");
    }
  }
});

window.sable.onState((next) => {
  state = next;
  render();
  sendBounds();
});
window.sable.onFocusAddress(() => {
  app.classList.add("force");
  addr.focus();
  addr.select();
});
window.sable.onFocusHero(() => {
  hero.focus();
  hero.select();
});
window.sable.onFocusCommand(() => {
  app.classList.add("force");
  cmdForm.hidden = false;
  cmdInput.focus();
  cmdInput.select();
  renderCommand();
});
window.sable.onFocusFind(() => {
  findForm.hidden = false;
  findInput.focus();
  findInput.select();
});
addr.addEventListener("blur", () => app.classList.remove("force"));
cmdInput.addEventListener("blur", () => app.classList.remove("force"));

function render() {
  if (!state) return;
  document.documentElement.dataset.theme = state.theme || "dusk";
  app.classList.toggle("compact", Boolean(state.compact));
  app.classList.toggle("right", state.settings?.sidebar === "right");
  compactBtn.setAttribute("aria-pressed", String(Boolean(state.compact)));
  compactBtn.textContent = state.compact ? "▣" : "▢";
  starBtn.setAttribute("aria-pressed", String(Boolean(state.starred)));
  starBtn.textContent = state.starred ? "★" : "☆";
  glanceBar.hidden = !state.glanceUrl;

  const active = state.tabs.find((tab) => tab.id === state.activeTabId) || null;
  const space = state.spaces.find((item) => item.id === state.activeSpaceId);
  spaceLabel.textContent = space?.name || "";
  backBtn.disabled = !active?.canBack;
  forwardBtn.disabled = !active?.canForward;
  reloadBtn.innerHTML = active?.loading ? ICONS.stop : ICONS.reload;
  reloadBtn.setAttribute("aria-label", active?.loading ? "Stop" : "Reload");
  progress.hidden = !active?.loading;
  newtab.hidden = Boolean(active?.url) || Boolean(state.panel);
  panelEl.hidden = !state.panel;
  if (state.panel) renderPanel();

  if (document.activeElement !== addr) addr.value = active?.url ? hostLabel(active.url) : "";

  const pinned = state.tabs.filter((tab) => tab.pinned);
  const open = state.tabs.filter((tab) => !tab.pinned);
  pinnedEl.hidden = pinned.length === 0;
  pinnedEl.replaceChildren(...pinned.map((tab) => pinButton(tab)));
  tabsEl.replaceChildren(...open.map((tab) => row(tab)));
  renderMedia();

  spacesEl.replaceChildren(
    ...state.spaces.map((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-label", item.name);
      button.setAttribute("aria-current", String(item.active));
      const dot = document.createElement("span");
      dot.className = `dot ${item.hue}`;
      button.append(dot);
      button.addEventListener("click", () => window.sable.setSpace(item.id));
      button.addEventListener("contextmenu", (event) => spaceMenu(event, item));
      return button;
    }),
  );

  recentEl.replaceChildren(
    ...(state.bookmarks || []).slice(0, 4).map((item) => pill(item.title || item.url, item.url)),
    ...(state.visits || []).slice(0, 6).map((item) => pill(item.title || item.url, item.url)),
  );

  downloadsEl.replaceChildren();
  for (const item of state.downloads || []) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = item.state === "progress" ? `Downloading ${item.name}` : item.name;
    if (item.state === "done") button.addEventListener("click", () => window.sable.openDownload(item.path));
    downloadsEl.append(button);
  }
  if (!cmdForm.hidden) renderCommand();
}

function pinButton(tab) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "pin";
  button.title = tab.title;
  button.setAttribute("aria-label", tab.title);
  button.setAttribute("aria-current", String(tab.id === state.activeTabId));
  button.append(mark(tab));
  button.addEventListener("click", () => window.sable.activate(tab.id));
  button.addEventListener("auxclick", (event) => middleClose(event, tab));
  button.addEventListener("contextmenu", (event) => tabMenu(event, tab));
  return button;
}

function row(tab) {
  const wrap = document.createElement("div");
  wrap.className = "tab";
  wrap.draggable = true;
  wrap.setAttribute("aria-current", String(tab.id === state.activeTabId));
  const open = document.createElement("button");
  open.type = "button";
  open.className = "title";
  const label = document.createElement("span");
  label.className = "tab-label";
  label.textContent = tab.title;
  open.append(mark(tab), label);
  open.addEventListener("click", () => window.sable.activate(tab.id));
  open.addEventListener("auxclick", (event) => middleClose(event, tab));
  const close = document.createElement("button");
  close.type = "button";
  close.className = "x";
  close.setAttribute("aria-label", `Close ${tab.title}`);
  close.textContent = "×";
  close.addEventListener("click", () => window.sable.closeTab(tab.id));
  wrap.append(open, close);
  wrap.addEventListener("contextmenu", (event) => tabMenu(event, tab));
  wrap.addEventListener("dragstart", (event) => {
    event.dataTransfer.setData("text/plain", tab.id);
    event.dataTransfer.effectAllowed = "move";
  });
  wrap.addEventListener("dragover", (event) => event.preventDefault());
  wrap.addEventListener("drop", (event) => {
    event.preventDefault();
    const from = event.dataTransfer.getData("text/plain");
    if (from) window.sable.move(from, tab.id);
  });
  return wrap;
}

function mark(tab) {
  if (tab.favicon) {
    const img = document.createElement("img");
    img.className = "mark";
    img.alt = "";
    img.src = tab.favicon;
    img.addEventListener("error", () => img.replaceWith(letter(tab)));
    return img;
  }
  return letter(tab);
}

function letter(tab) {
  const node = document.createElement("span");
  node.className = "letter";
  const source = tab.title || tab.url || "•";
  node.textContent = source.trim().charAt(0).toUpperCase() || "•";
  return node;
}

function middleClose(event, tab) {
  if (event.button !== 1) return;
  event.preventDefault();
  window.sable.closeTab(tab.id);
}

function tabMenu(event, tab) {
  event.preventDefault();
  const items = [
    item(tab.pinned ? "Unpin" : "Pin", () => window.sable.pin(tab.id)),
    item(tab.muted ? "Unmute" : "Mute", () => window.sable.mute(tab.id)),
    item("Duplicate", () => window.sable.duplicate(tab.id)),
    item(state.splitId === tab.id ? "Unsplit" : "Split beside", () => window.sable.split(tab.id)),
    item("Preview", () => tab.url && window.sable.glance(tab.url)),
    item("Copy address", () => navigator.clipboard.writeText(tab.url || "").catch(() => {})),
    item("Close others", () => window.sable.closeOthers(tab.id)),
  ];
  if (state.spaces.length > 1) {
    const hint = document.createElement("div");
    hint.className = "hint";
    hint.textContent = "Move to space";
    items.push(hint);
    for (const space of state.spaces) {
      if (space.id === state.activeSpaceId) continue;
      items.push(item(space.name, () => window.sable.moveToSpace(tab.id, space.id)));
    }
  }
  items.push(item("Close", () => window.sable.closeTab(tab.id), true));
  openMenu(event, items);
}

function spaceMenu(event, space) {
  event.preventDefault();
  const items = [
    item("Rename", () => rename(space)),
  ];
  if (state.spaces.length > 1) items.push(item("Delete", () => window.sable.deleteSpace(space.id), true));
  openMenu(event, items);
}

function rename(space) {
  const name = window.prompt("Space name", space.name);
  if (name != null) window.sable.renameSpace(space.id, name);
}

function item(label, run, danger) {
  const button = document.createElement("button");
  button.type = "button";
  if (danger) button.className = "danger";
  button.textContent = label;
  button.addEventListener("click", () => {
    closeMenu();
    run();
  });
  return button;
}

function openMenu(event, nodes) {
  menuEl.replaceChildren(...nodes);
  menuEl.hidden = false;
  const rect = menuEl.getBoundingClientRect();
  menuEl.style.left = `${Math.max(8, Math.min(event.clientX, window.innerWidth - rect.width - 8))}px`;
  menuEl.style.top = `${Math.max(8, Math.min(event.clientY, window.innerHeight - rect.height - 8))}px`;
}

function closeMenu() {
  menuEl.hidden = true;
}

function pill(label, url) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.title = url;
  button.addEventListener("click", () => go(url));
  return button;
}

function renderCommand() {
  const query = cmdInput.value.trim().toLowerCase();
  const rows = [
    ["New tab", () => window.sable.newTab()],
    ["Settings", () => window.sable.panel("settings")],
    ["History", () => window.sable.panel("history")],
    ["Bookmarks", () => window.sable.panel("bookmarks")],
    ["Compact mode", () => window.sable.compact(!state?.compact)],
    ...(state?.tabs || []).map((tab) => [tab.title || "Tab", () => window.sable.activate(tab.id)]),
    ...(state?.bookmarks || []).map((item) => [item.title || item.url, () => go(item.url)]),
    ...(state?.spaces || []).map((item) => [item.name, () => window.sable.setSpace(item.id)]),
  ].filter(([label]) => !query || String(label).toLowerCase().includes(query)).slice(0, 8);
  cmdList.replaceChildren(
    ...rows.map(([label, run], index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = label;
      if (index === 0) button.setAttribute("aria-current", "true");
      button.addEventListener("click", () => {
        cmdForm.hidden = true;
        cmdInput.value = "";
        run();
      });
      return button;
    }),
  );
}

function renderPanel() {
  panelEl.replaceChildren();
  if (state.panel === "settings") settingsPanel();
  if (state.panel === "history") listPanel("History", state.visits || [], (url) => window.sable.forgetHistory(url), () => window.sable.forgetHistory(null));
  if (state.panel === "bookmarks") listPanel("Bookmarks", state.bookmarks || [], (url) => window.sable.forgetBookmark(url));
}

function settingsPanel() {
  const title = document.createElement("h2");
  title.textContent = "Settings";
  const theme = heading("Theme");
  const themes = document.createElement("div");
  themes.className = "choice";
  for (const [id, label] of THEMES) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-pressed", String(state.theme === id));
    button.addEventListener("click", () => window.sable.theme(id));
    themes.append(button);
  }
  const search = heading("Search");
  const engines = choice(
    [["google", "Google"], ["duck", "DuckDuckGo"], ["bing", "Bing"]],
    state.settings?.search || "google",
    (id) => window.sable.settings({ search: id }),
  );
  const side = heading("Sidebar");
  const sides = choice(
    [["left", "Left"], ["right", "Right"]],
    state.settings?.sidebar || "left",
    (id) => window.sable.settings({ sidebar: id }),
  );
  const startup = heading("Startup");
  const restore = document.createElement("button");
  restore.type = "button";
  restore.className = "row-btn";
  restore.textContent = state.settings?.restore === false ? "Start with a new tab" : "Reopen tabs";
  restore.addEventListener("click", () => window.sable.settings({ restore: state.settings?.restore === false }));
  const pages = heading("Library");
  const library = document.createElement("div");
  library.className = "choice";
  library.append(actionButton("History", () => window.sable.panel("history")), actionButton("Bookmarks", () => window.sable.panel("bookmarks")));
  const extHead = heading("Extensions");
  const extNote = document.createElement("p");
  extNote.className = "space-label";
  extNote.textContent = "Unpacked Chromium folders (a manifest.json). Many Chrome extensions will not load. Restart after adding.";
  const addExt = actionButton("Add folder", () => window.sable.addExtension());
  const extList = document.createElement("div");
  for (const ext of state.extensions || []) {
    const line = document.createElement("div");
    line.className = "list-row";
    const name = document.createElement("span");
    name.className = "link";
    name.textContent = (ext.error ? "Failed · " : "") + (ext.name || ext.path);
    const drop = document.createElement("button");
    drop.type = "button";
    drop.className = "quiet";
    drop.textContent = "Remove";
    drop.addEventListener("click", () => window.sable.removeExtension(ext.path));
    line.append(name, drop);
    extList.append(line);
  }
  const keys = heading("Shortcuts");
  const hint = document.createElement("p");
  hint.className = "space-label";
  hint.textContent = "Ctrl+T new tab, Ctrl+W close, Ctrl+L address, Ctrl+K commands, Ctrl+F find, Ctrl+D bookmark, Ctrl+H history, Alt+\\ compact. Right-click a tab to split, mute, or preview it.";
  panelEl.append(title, theme, themes, search, engines, side, sides, startup, restore, pages, library, extHead, extNote, addExt, extList, keys, hint);
}

function heading(text) {
  const node = document.createElement("h3");
  node.textContent = text;
  return node;
}

function choice(options, current, run) {
  const wrap = document.createElement("div");
  wrap.className = "choice";
  for (const [id, label] of options) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-pressed", String(current === id));
    button.addEventListener("click", () => run(id));
    wrap.append(button);
  }
  return wrap;
}

function actionButton(label, run) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", run);
  return button;
}

function listPanel(title, rows, remove, clear) {
  const headingNode = document.createElement("h2");
  headingNode.textContent = title;
  panelEl.append(headingNode);
  if (clear) panelEl.append(actionButton(rows.length ? "Clear" : "Empty", clear));
  if (!rows.length) {
    const empty = document.createElement("p");
    empty.className = "space-label";
    empty.textContent = "Nothing here yet.";
    panelEl.append(empty);
    return;
  }
  for (const row of rows) {
    const line = document.createElement("div");
    line.className = "list-row";
    const open = document.createElement("button");
    open.type = "button";
    open.className = "link";
    open.textContent = row.title || row.url;
    open.title = row.url;
    open.addEventListener("click", () => {
      window.sable.panel(state.panel);
      go(row.url);
    });
    const drop = document.createElement("button");
    drop.type = "button";
    drop.className = "quiet";
    drop.textContent = "Remove";
    drop.addEventListener("click", () => remove(row.url));
    line.append(open, drop);
    panelEl.append(line);
  }
}

window.sable.ready();
sendBounds();
