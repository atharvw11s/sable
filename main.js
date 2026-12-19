const { app, BrowserWindow, BrowserView, ipcMain, session, shell, Menu, dialog } = require("electron");
const fs = require("fs");
const path = require("path");
const { normalize, isWeb, isExternalProtocol } = require("./url");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const HUES = ["mist", "tide", "sea", "clay", "ink"];
const THEME_BG = { dusk: "#171a21", dawn: "#f4f1ea", graphite: "#101216" };

app.setName("Sable");
app.setAppUserModelId("app.sable.browser");
app.userAgentFallback = UA;

let win = null;
let seq = 1;
let contentRect = { x: 248, y: 40, width: 900, height: 700 };
let attached = null;
let shown = new Set();
let fullscreenTab = null;
const closed = [];

const model = {
  theme: "dusk",
  compact: false,
  spaces: [],
  activeSpaceId: null,
  tabs: new Map(),
  visits: [],
  downloads: [],
  bookmarks: [],
  extensions: [],
  settings: { search: "google", sidebar: "left", restore: true },
  panel: null,
  splitId: null,
  glanceUrl: null,
  glanceView: null,
};

function uid() {
  seq += 1;
  return `t${Date.now().toString(36)}${seq}`;
}

function sessionPath() {
  return path.join(app.getPath("userData"), "session.json");
}

function space() {
  return model.spaces.find((item) => item.id === model.activeSpaceId) || model.spaces[0];
}

function tabOf(id) {
  return model.tabs.get(id);
}

function activeTab() {
  const current = space();
  return current ? tabOf(current.activeTabId) : null;
}

function publicTab(tab) {
  return {
    id: tab.id,
    url: tab.url,
    title: tab.title || (tab.url ? hostOf(tab.url) : "New tab"),
    pinned: tab.pinned,
    loading: tab.loading,
    favicon: safeIcon(tab.favicon),
    canBack: tab.canBack,
    canForward: tab.canForward,
    audible: tab.audible,
    muted: Boolean(tab.muted),
  };
}

function snapshot() {
  const current = space();
  return {
    theme: model.theme,
    compact: model.compact,
    activeSpaceId: current?.id || null,
    spaces: model.spaces.map((item) => ({
      id: item.id,
      name: item.name,
      hue: item.hue,
      active: item.id === current?.id,
    })),
    tabs: current
      ? current.tabIds.map((id) => tabOf(id)).filter(Boolean).map(publicTab)
      : [],
    activeTabId: current?.activeTabId || null,
    visits: model.visits.slice(0, 40),
    downloads: model.downloads.slice(0, 12),
    bookmarks: model.bookmarks.slice(0, 80),
    extensions: model.extensions.map((item) => ({
      name: item.name || "Extension",
      path: item.path,
      id: item.id || "",
      error: Boolean(item.error),
    })),
    settings: model.settings,
    panel: model.panel,
    splitId: model.splitId,
    glanceUrl: model.glanceUrl,
    starred: Boolean(activeTab()?.url && model.bookmarks.some((item) => item.url === activeTab().url)),
  };
}

function broadcast() {
  if (!win || win.isDestroyed()) return;
  win.webContents.send("state", snapshot());
  win.setTitle(titleOf(activeTab()));
  win.setBackgroundColor(THEME_BG[model.theme] || THEME_BG.dusk);
  placeActive();
}

function titleOf(tab) {
  if (!tab) return "Sable";
  return `${tab.title || "New tab"} — Sable`;
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function safeIcon(url) {
  if (!url || typeof url !== "string") return "";
  if (/^https?:/i.test(url) || /^data:image\//i.test(url)) return url;
  return "";
}

function persist() {
  const data = {
    theme: model.theme,
    compact: model.compact,
    settings: model.settings,
    bookmarks: model.bookmarks.slice(0, 80),
    extensions: model.extensions.map((item) => ({ path: item.path, name: item.name || "" })),
    activeIndex: Math.max(0, model.spaces.findIndex((item) => item.id === model.activeSpaceId)),
    visits: model.visits.slice(0, 80),
    spaces: model.spaces.map((item) => ({
      id: item.id,
      name: item.name,
      hue: item.hue,
      activeIndex: Math.max(0, item.tabIds.indexOf(item.activeTabId)),
      tabs: item.tabIds
        .map((id) => tabOf(id))
        .filter(Boolean)
        .map((tab) => ({ url: tab.url, title: tab.title, pinned: tab.pinned })),
    })),
  };
  try {
    fs.mkdirSync(path.dirname(sessionPath()), { recursive: true });
    fs.writeFileSync(sessionPath(), JSON.stringify(data));
  } catch {
    /* keep running if the disk is busy */
  }
}

function remember(tab) {
  if (!isWeb(tab.url)) return;
  const title = tab.title || hostOf(tab.url);
  model.visits = [
    { title, url: tab.url },
    ...model.visits.filter((item) => item.url !== tab.url),
  ].slice(0, 40);
}

function makeView() {
  const view = new BrowserView({
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  const wc = view.webContents;
  wc.setUserAgent(UA);
  wc.setWindowOpenHandler(({ url, disposition }) => {
    const next = normalize(url);
    if (isExternalProtocol(url)) {
      shell.openExternal(url).catch(() => {});
      return { action: "deny" };
    }
    if (next) createTab(next, { active: disposition !== "background-tab" });
    return { action: "deny" };
  });
  wc.on("context-menu", (_event, params) => {
    const template = [
      { label: "Back", enabled: wc.navigationHistory?.canGoBack?.() ?? wc.canGoBack(), click: () => go(wc, -1) },
      { label: "Forward", enabled: wc.navigationHistory?.canGoForward?.() ?? wc.canGoForward(), click: () => go(wc, 1) },
      { label: "Reload", click: () => wc.reload() },
      { type: "separator" },
      { role: "copy", enabled: params.editFlags.canCopy },
      { role: "paste", enabled: params.editFlags.canPaste },
      { role: "selectAll" },
    ];
    if (params.linkURL) {
      template.push(
        { type: "separator" },
        {
          label: "Open link in new tab",
          click: () => {
            const next = normalize(params.linkURL);
            if (next) createTab(next, { active: false });
          },
        },
      );
    }
    Menu.buildFromTemplate(template).popup();
  });
  return view;
}

function go(wc, dir) {
  const history = wc.navigationHistory;
  if (history?.canGoBack && dir < 0 && history.canGoBack()) history.goBack();
  else if (history?.canGoForward && dir > 0 && history.canGoForward()) history.goForward();
  else if (dir < 0 && wc.canGoBack()) wc.goBack();
  else if (dir > 0 && wc.canGoForward()) wc.goForward();
}

function hook(tab) {
  const wc = tab.view.webContents;
  const touch = () => {
    tab.canBack = wc.navigationHistory?.canGoBack?.() ?? wc.canGoBack();
    tab.canForward = wc.navigationHistory?.canGoForward?.() ?? wc.canGoForward();
    tab.loading = wc.isLoading();
    broadcast();
  };
  wc.on("page-title-updated", (_event, title) => {
    tab.title = title;
    remember(tab);
    touch();
    persist();
  });
  wc.on("page-favicon-updated", (_event, icons) => {
    tab.favicon = icons?.[0] || "";
    broadcast();
  });
  wc.on("did-start-loading", () => {
    tab.loading = true;
    broadcast();
  });
  wc.on("did-stop-loading", touch);
  const navigated = (_event, url) => {
    if (isExternalProtocol(url)) {
      shell.openExternal(url).catch(() => {});
      return;
    }
    tab.url = url;
    tab.title = wc.getTitle() || hostOf(url);
    remember(tab);
    touch();
    persist();
  };
  wc.on("did-navigate", navigated);
  wc.on("did-navigate-in-page", navigated);
  wc.on("did-fail-load", (_event, code, _desc, url, isMain) => {
    if (!isMain || code === -3) return;
    tab.loading = false;
    tab.url = url || tab.url;
    broadcast();
  });
  wc.on("media-started-playing", () => {
    tab.audible = true;
    broadcast();
  });
  wc.on("media-paused", () => {
    tab.audible = false;
    broadcast();
  });
  wc.on("enter-html-full-screen", () => {
    fullscreenTab = tab.id;
    placeActive();
  });
  wc.on("leave-html-full-screen", () => {
    fullscreenTab = null;
    placeActive();
  });
  wc.on("before-input-event", (_event, input) => handleKey(input, _event));
  wc.on("destroyed", () => {});
}

function handleKey(input, event) {
  if (input.type !== "keyDown") return;
  const key = String(input.key || "").toLowerCase();
  const ctrl = input.control || input.meta;
  if (ctrl && input.shift && key === "t") {
    event.preventDefault();
    reopen();
    return;
  }
  if (ctrl && key === "t") {
    event.preventDefault();
    createTab(null, { active: true, focus: true });
    return;
  }
  if (ctrl && key === "w") {
    event.preventDefault();
    const tab = activeTab();
    if (tab) closeTab(tab.id);
    return;
  }
  if (ctrl && key === "l") {
    event.preventDefault();
    win?.webContents.send("focus-address");
    win?.webContents.focus();
    return;
  }
  if (ctrl && key === "tab") {
    event.preventDefault();
    cycle(input.shift ? -1 : 1);
    return;
  }
  if (input.alt && input.code === "Backslash") {
    event.preventDefault();
    model.compact = !model.compact;
    broadcast();
    persist();
    return;
  }
  if (ctrl && key === "k") {
    event.preventDefault();
    win?.webContents.send("focus-command");
    win?.webContents.focus();
    return;
  }
  if (ctrl && key === "f") {
    event.preventDefault();
    win?.webContents.send("focus-find");
    win?.webContents.focus();
    return;
  }
  if (ctrl && key === "d") {
    event.preventDefault();
    toggleBookmark();
    return;
  }
  if (ctrl && key === "h") {
    event.preventDefault();
    model.panel = model.panel === "history" ? null : "history";
    broadcast();
    return;
  }
  if (key === "escape") {
    if (model.glanceUrl || model.panel) {
      event.preventDefault();
      closeGlance();
      model.panel = null;
      broadcast();
    }
  }
  if (ctrl && (key === "=" || key === "+")) {
    event.preventDefault();
    zoom(0.5);
  } else if (ctrl && key === "-") {
    event.preventDefault();
    zoom(-0.5);
  } else if (ctrl && key === "0") {
    event.preventDefault();
    zoom(0, true);
  } else if (ctrl && input.shift && key === "i") {
    event.preventDefault();
    activeTab()?.view?.webContents.toggleDevTools();
  }
}

function zoom(delta, reset) {
  const wc = activeTab()?.view?.webContents;
  if (!wc) return;
  wc.setZoomLevel(reset ? 0 : Math.max(-3, Math.min(4, wc.getZoomLevel() + delta)));
}

function placeActive() {
  if (!win || win.isDestroyed()) return;
  const keep = new Set();
  const tab = activeTab();
  const base = contentRect;
  const alive = (item) => item && item.url && item.view && !item.view.webContents.isDestroyed();
  if (!model.panel && alive(tab)) {
    const split = model.splitId && model.splitId !== tab.id ? tabOf(model.splitId) : null;
    if (fullscreenTab === tab.id) {
      const bounds = win.getContentBounds();
      hold(tab.view, { x: 0, y: 0, width: bounds.width, height: bounds.height }, keep);
    } else if (alive(split)) {
      const gap = 8;
      const half = Math.max(120, Math.floor((base.width - gap) / 2));
      hold(tab.view, { ...base, width: half }, keep);
      hold(split.view, { x: base.x + half + gap, y: base.y, width: base.width - half - gap, height: base.height }, keep);
    } else {
      hold(tab.view, base, keep);
    }
  }
  if (!model.panel && model.glanceUrl && model.glanceView && !model.glanceView.webContents.isDestroyed()) {
    const width = Math.max(280, Math.min(480, Math.round(base.width * 0.42)));
    const height = Math.max(220, Math.round(base.height - 28));
    hold(model.glanceView, { x: base.x + base.width - width - 12, y: base.y + 12, width, height }, keep);
  }
  for (const view of [...shown]) {
    if (!keep.has(view)) {
      try { win.removeBrowserView(view); } catch { /* gone */ }
      shown.delete(view);
    }
  }
  attached = tab?.view || null;
}

function hold(view, rect, keep) {
  if (!shown.has(view)) {
    win.addBrowserView(view);
    shown.add(view);
  }
  keep.add(view);
  view.setBounds({
    x: Math.max(0, Math.round(rect.x)),
    y: Math.max(0, Math.round(rect.y)),
    width: Math.max(0, Math.round(rect.width)),
    height: Math.max(0, Math.round(rect.height)),
  });
}

function createTab(url, opts = {}) {
  const current = space();
  if (!current) return null;
  const tab = {
    id: uid(),
    url: null,
    title: "New tab",
    pinned: false,
    loading: false,
    favicon: "",
    canBack: false,
    canForward: false,
    audible: false,
    muted: false,
    view: makeView(),
  };
  hook(tab);
  model.tabs.set(tab.id, tab);
  const index = opts.index ?? current.tabIds.length;
  current.tabIds.splice(index, 0, tab.id);
  if (opts.active !== false) current.activeTabId = tab.id;
  if (url) openUrl(tab, url);
  broadcast();
  persist();
  if (opts.focus) win?.webContents.send(url ? "focus-address" : "focus-hero");
  return tab;
}

function openUrl(tab, raw) {
  const url = typeof raw === "string" && /^https?:/i.test(raw) ? raw : normalize(raw, model.settings.search);
  if (isExternalProtocol(raw) && !isWeb(url)) {
    shell.openExternal(String(raw)).catch(() => {});
    return;
  }
  if (!isWeb(url)) {
    tab.url = null;
    tab.title = "New tab";
    tab.loading = false;
    broadcast();
    return;
  }
  tab.url = url;
  tab.loading = true;
  tab.title = hostOf(url) || "Loading";
  tab.view.webContents.loadURL(url).catch(() => {});
  broadcast();
}

function closeTab(id, opts = {}) {
  const owner = model.spaces.find((item) => item.tabIds.includes(id));
  const tab = tabOf(id);
  if (!owner || !tab) return;
  if (tab.url) closed.unshift(tab.url);
  closed.splice(15);
  owner.tabIds = owner.tabIds.filter((item) => item !== id);
  if (model.splitId === id) model.splitId = null;
  if (attached === tab.view) attached = null;
  shown.delete(tab.view);
  if (fullscreenTab === id) fullscreenTab = null;
  try {
    win?.removeBrowserView(tab.view);
  } catch {
    /* already detached */
  }
  if (!tab.view.webContents.isDestroyed()) tab.view.webContents.destroy();
  model.tabs.delete(id);
  if (!opts.keepEmpty && !owner.tabIds.length) {
    createTab(null, { active: true });
    return;
  }
  if (owner.activeTabId === id) owner.activeTabId = owner.tabIds[owner.tabIds.length - 1] || null;
  broadcast();
  persist();
}

function activate(id) {
  const current = space();
  if (!current || !current.tabIds.includes(id)) return;
  current.activeTabId = id;
  broadcast();
  const tab = tabOf(id);
  if (tab?.url) tab.view.webContents.focus();
}

function cycle(step) {
  const current = space();
  if (!current || current.tabIds.length < 2) return;
  const index = current.tabIds.indexOf(current.activeTabId);
  const next = (index + step + current.tabIds.length) % current.tabIds.length;
  activate(current.tabIds[next]);
}

function reopen() {
  const url = closed.shift();
  if (url) createTab(url, { active: true });
}

function ensureSpace() {
  if (model.spaces.length) return;
  const id = uid();
  model.spaces.push({ id, name: "Personal", hue: "mist", tabIds: [], activeTabId: null });
  model.activeSpaceId = id;
}

function loadSession() {
  let saved = null;
  try {
    saved = JSON.parse(fs.readFileSync(sessionPath(), "utf8"));
  } catch {
    saved = null;
  }
  if (saved) {
    model.theme = THEME_BG[saved.theme] ? saved.theme : "dusk";
    model.compact = Boolean(saved.compact);
    model.bookmarks = Array.isArray(saved.bookmarks) ? saved.bookmarks.filter((item) => item && isWeb(item.url)).slice(0, 80) : [];
    model.extensions = Array.isArray(saved.extensions)
      ? saved.extensions.filter((item) => item && typeof item.path === "string").slice(0, 20)
      : [];
    if (saved.settings && typeof saved.settings === "object") {
      if (["google", "duck", "bing"].includes(saved.settings.search)) model.settings.search = saved.settings.search;
      if (["left", "right"].includes(saved.settings.sidebar)) model.settings.sidebar = saved.settings.sidebar;
      if (typeof saved.settings.restore === "boolean") model.settings.restore = saved.settings.restore;
    }
    model.visits = Array.isArray(saved.visits) ? saved.visits.filter((item) => item && isWeb(item.url)).slice(0, 40) : [];
    const spaces = Array.isArray(saved.spaces) ? saved.spaces : [];
    for (const item of spaces) {
      const id = uid();
      const spaceItem = {
        id,
        name: String(item.name || "Space").slice(0, 40),
        hue: HUES.includes(item.hue) ? item.hue : "mist",
        tabIds: [],
        activeTabId: null,
      };
      model.spaces.push(spaceItem);
      model.activeSpaceId = id;
      const tabs = model.settings.restore && Array.isArray(item.tabs) ? item.tabs : [];
      for (const savedTab of tabs) {
        const tab = createTab(isWeb(savedTab.url) ? savedTab.url : null, { active: false });
        if (!tab) continue;
        tab.pinned = Boolean(savedTab.pinned);
        if (savedTab.title) tab.title = String(savedTab.title).slice(0, 180);
      }
      spaceItem.tabIds = [
        ...spaceItem.tabIds.filter((tabId) => tabOf(tabId)?.pinned),
        ...spaceItem.tabIds.filter((tabId) => !tabOf(tabId)?.pinned),
      ];
      const wanted = Number.isInteger(item.activeIndex) ? item.activeIndex : 0;
      spaceItem.activeTabId = spaceItem.tabIds[wanted] || spaceItem.tabIds[0] || null;
    }
    const wantedSpace = Number.isInteger(saved.activeIndex) ? saved.activeIndex : 0;
    if (model.spaces[wantedSpace]) model.activeSpaceId = model.spaces[wantedSpace].id;
  }
  ensureSpace();
  const current = space();
  if (current && !current.tabIds.length) createTab(null, { active: true });
  if (current && !current.activeTabId) current.activeTabId = current.tabIds[0];
  persist();
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 760,
    minHeight: 520,
    frame: false,
    show: false,
    backgroundColor: THEME_BG[model.theme] || THEME_BG.dusk,
    title: "Sable",
    autoHideMenuBar: true,
    ...(fs.existsSync(path.join(__dirname, "icon.png")) ? { icon: path.join(__dirname, "icon.png") } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.setMenuBarVisibility(false);
  win.loadFile(path.join(__dirname, "shell.html"));
  win.once("ready-to-show", () => {
    win.show();
    if (!activeTab()?.url) win.webContents.send("focus-hero");
  });
  win.on("resize", placeActive);
  win.on("close", persist);
  win.webContents.on("before-input-event", (event, input) => handleKey(input, event));
  win.webContents.on("will-navigate", (event) => event.preventDefault());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
}

function downloads() {
  session.defaultSession.on("will-download", (_event, item) => {
    const dir = app.getPath("downloads");
    const save = uniquePath(dir, item.getFilename());
    item.setSavePath(save);
    model.downloads.unshift({ name: path.basename(save), path: save, state: "progress" });
    model.downloads = model.downloads.slice(0, 20);
    broadcast();
    item.once("done", (_event2, state) => {
      const row = model.downloads.find((entry) => entry.path === save);
      if (row) row.state = state === "completed" ? "done" : "failed";
      broadcast();
    });
  });
}

function uniquePath(dir, name) {
  const clean = name.replace(/[\\/]/g, "") || "download";
  const first = path.join(dir, clean);
  if (!fs.existsSync(first)) return first;
  const ext = path.extname(clean);
  const base = path.basename(clean, ext);
  for (let i = 1; i < 50; i += 1) {
    const next = path.join(dir, `${base} (${i})${ext}`);
    if (!fs.existsSync(next)) return next;
  }
  return first;
}

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(["media", "display-capture", "notifications", "fullscreen", "pointerLock", "clipboard-sanitized-write", "idle-detection"].includes(permission));
  });
  downloads();
  loadSession();
  loadSavedExtensions().finally(() => broadcast());
  createWindow();
  broadcast();
});

app.on("window-all-closed", () => app.quit());

ipcMain.on("bounds", (_event, rect) => {
  if (!rect || rect.width < 20 || rect.height < 20) return;
  contentRect = rect;
  placeActive();
});

function toggleBookmark() {
  const tab = activeTab();
  if (!tab?.url || !isWeb(tab.url)) return;
  const existing = model.bookmarks.findIndex((item) => item.url === tab.url);
  if (existing >= 0) model.bookmarks.splice(existing, 1);
  else model.bookmarks.unshift({ title: tab.title || hostOf(tab.url), url: tab.url });
  model.bookmarks = model.bookmarks.slice(0, 80);
  broadcast();
  persist();
}

function closeGlance() {
  if (model.glanceView && !model.glanceView.webContents.isDestroyed()) {
    shown.delete(model.glanceView);
    try { win?.removeBrowserView(model.glanceView); } catch { /* gone */ }
    model.glanceView.webContents.destroy();
  }
  model.glanceView = null;
  model.glanceUrl = null;
}

function openGlance(raw) {
  const url = normalize(raw, model.settings.search);
  if (!isWeb(url)) return;
  closeGlance();
  const view = makeView();
  model.glanceView = view;
  model.glanceUrl = url;
  view.webContents.loadURL(url).catch(() => {});
  broadcast();
}

ipcMain.handle("add-extension", async () => {
  const result = await dialog.showOpenDialog(win, {
    title: "Unpacked Chromium extension",
    properties: ["openDirectory"],
  });
  if (result.canceled || !result.filePaths[0]) return;
  const dir = result.filePaths[0];
  if (!fs.existsSync(path.join(dir, "manifest.json"))) return;
  try {
    const ext = await session.defaultSession.loadExtension(dir, { allowFileAccess: true });
    model.extensions = model.extensions.filter((item) => item.path !== dir);
    model.extensions.push({ path: dir, id: ext.id, name: ext.name, error: false });
  } catch {
    model.extensions.push({ path: dir, name: path.basename(dir), error: true });
  }
  persist();
  broadcast();
});

ipcMain.handle("remove-extension", async (_event, dir) => {
  const item = model.extensions.find((entry) => entry.path === dir);
  if (item?.id) {
    try { session.defaultSession.removeExtension(item.id); } catch { /* already gone */ }
  }
  model.extensions = model.extensions.filter((entry) => entry.path !== dir);
  persist();
  broadcast();
});

async function loadSavedExtensions() {
  for (const item of model.extensions) {
    if (!fs.existsSync(path.join(item.path, "manifest.json"))) {
      item.error = true;
      continue;
    }
    try {
      const ext = await session.defaultSession.loadExtension(item.path, { allowFileAccess: true });
      item.id = ext.id;
      item.name = ext.name;
      item.error = false;
    } catch {
      item.error = true;
    }
  }
}

ipcMain.handle("panel", (_event, name) => {
  model.panel = ["settings", "history", "bookmarks"].includes(name) && model.panel !== name ? name : null;
  broadcast();
});

ipcMain.handle("settings", (_event, patch) => {
  if (!patch || typeof patch !== "object") return;
  if (["google", "duck", "bing"].includes(patch.search)) model.settings.search = patch.search;
  if (["left", "right"].includes(patch.sidebar)) model.settings.sidebar = patch.sidebar;
  if (typeof patch.restore === "boolean") model.settings.restore = patch.restore;
  broadcast();
  persist();
});

ipcMain.handle("bookmark", () => toggleBookmark());

ipcMain.handle("forget-bookmark", (_event, url) => {
  model.bookmarks = model.bookmarks.filter((item) => item.url !== url);
  broadcast();
  persist();
});

ipcMain.handle("forget-history", (_event, url) => {
  model.visits = url ? model.visits.filter((item) => item.url !== url) : [];
  broadcast();
  persist();
});

ipcMain.handle("mute", (_event, id) => {
  const tab = tabOf(id);
  if (!tab) return;
  tab.muted = !tab.muted;
  tab.view.webContents.setAudioMuted(tab.muted);
  broadcast();
});

ipcMain.handle("duplicate", (_event, id) => {
  const tab = tabOf(id);
  if (tab?.url) createTab(tab.url, { active: true });
});

ipcMain.handle("close-others", (_event, id) => {
  const current = space();
  if (!current) return;
  for (const tabId of [...current.tabIds]) {
    const tab = tabOf(tabId);
    if (tabId !== id && tab && !tab.pinned) closeTab(tabId);
  }
});

ipcMain.handle("split", (_event, id) => {
  const current = space();
  if (!current || !current.tabIds.includes(id) || id === current.activeTabId) {
    model.splitId = null;
  } else {
    model.splitId = model.splitId === id ? null : id;
  }
  broadcast();
});

ipcMain.handle("glance", (_event, raw) => openGlance(raw));
ipcMain.handle("glance-close", () => {
  closeGlance();
  broadcast();
});
ipcMain.handle("glance-keep", () => {
  const url = model.glanceUrl;
  closeGlance();
  if (url) createTab(url, { active: true });
});

ipcMain.handle("find", (_event, text) => {
  const wc = activeTab()?.view?.webContents;
  if (!wc) return;
  if (!text) wc.stopFindInPage("clearSelection");
  else wc.findInPage(String(text));
});

ipcMain.on("shell-ready", () => broadcast());

ipcMain.on("window", (_event, action) => {
  if (!win) return;
  if (action === "minimize") win.minimize();
  if (action === "maximize") (win.isMaximized() ? win.unmaximize() : win.maximize());
  if (action === "close") win.close();
});

ipcMain.on("open-download", (_event, file) => {
  if (typeof file !== "string") return;
  const root = path.resolve(app.getPath("downloads"));
  const target = path.resolve(file);
  if (target === root || target.startsWith(root + path.sep)) shell.showItemInFolder(target);
});

ipcMain.handle("new-tab", () => {
  createTab(null, { active: true, focus: true });
});

ipcMain.handle("close-tab", (_event, id) => closeTab(id));

ipcMain.handle("activate", (_event, id) => activate(id));

ipcMain.handle("navigate", (_event, id, raw) => {
  const tab = tabOf(id) || activeTab();
  if (!tab) return;
  if (space() && !space().tabIds.includes(tab.id)) return;
  space().activeTabId = tab.id;
  openUrl(tab, raw);
  persist();
});

ipcMain.handle("back", (_event, id) => {
  const wc = tabOf(id)?.view?.webContents;
  if (wc) go(wc, -1);
});

ipcMain.handle("forward", (_event, id) => {
  const wc = tabOf(id)?.view?.webContents;
  if (wc) go(wc, 1);
});

ipcMain.handle("reload", (_event, id) => {
  const wc = tabOf(id)?.view?.webContents;
  if (!wc) return;
  if (wc.isLoading()) wc.stop();
  else wc.reload();
});

ipcMain.handle("pin", (_event, id) => {
  const tab = tabOf(id);
  const current = space();
  if (!tab || !current) return;
  tab.pinned = !tab.pinned;
  const pinned = current.tabIds.filter((item) => tabOf(item)?.pinned);
  const rest = current.tabIds.filter((item) => !tabOf(item)?.pinned);
  current.tabIds = [...pinned, ...rest];
  broadcast();
  persist();
});

ipcMain.handle("move", (_event, id, beforeId) => {
  const current = space();
  if (!current) return;
  const from = current.tabIds.indexOf(id);
  if (from < 0) return;
  current.tabIds.splice(from, 1);
  const to = beforeId ? current.tabIds.indexOf(beforeId) : current.tabIds.length;
  current.tabIds.splice(to < 0 ? current.tabIds.length : to, 0, id);
  broadcast();
  persist();
});

ipcMain.handle("reopen", () => reopen());

ipcMain.handle("compact", (_event, value) => {
  model.compact = Boolean(value);
  broadcast();
  persist();
});

ipcMain.handle("theme", (_event, value) => {
  if (!THEME_BG[value]) return;
  model.theme = value;
  broadcast();
  persist();
});

ipcMain.handle("add-space", () => {
  const id = uid();
  const hue = HUES[model.spaces.length % HUES.length];
  model.spaces.push({ id, name: "Space", hue, tabIds: [], activeTabId: null });
  model.activeSpaceId = id;
  createTab(null, { active: true, focus: true });
});

ipcMain.handle("set-space", (_event, id) => {
  if (!model.spaces.some((item) => item.id === id)) return;
  model.activeSpaceId = id;
  const current = space();
  if (current && !current.tabIds.length) createTab(null, { active: true });
  else broadcast();
});

ipcMain.handle("rename-space", (_event, id, name) => {
  const item = model.spaces.find((spaceItem) => spaceItem.id === id);
  if (!item) return;
  item.name = String(name || "Space").trim().slice(0, 40) || "Space";
  broadcast();
  persist();
});

ipcMain.handle("delete-space", (_event, id) => {
  if (model.spaces.length < 2) return;
  const item = model.spaces.find((spaceItem) => spaceItem.id === id);
  if (!item) return;
  for (const tabId of [...item.tabIds]) closeTab(tabId, { keepEmpty: true });
  model.spaces = model.spaces.filter((spaceItem) => spaceItem.id !== id);
  if (model.activeSpaceId === id) model.activeSpaceId = model.spaces[0].id;
  broadcast();
  persist();
});

ipcMain.handle("move-to-space", (_event, tabId, spaceId) => {
  const from = model.spaces.find((item) => item.tabIds.includes(tabId));
  const to = model.spaces.find((item) => item.id === spaceId);
  if (!from || !to || from === to) return;
  from.tabIds = from.tabIds.filter((id) => id !== tabId);
  to.tabIds.push(tabId);
  if (from.activeTabId === tabId) from.activeTabId = from.tabIds[from.tabIds.length - 1] || null;
  if (!from.tabIds.length) {
    model.activeSpaceId = from.id;
    createTab(null, { active: true });
  }
  to.activeTabId = tabId;
  model.activeSpaceId = to.id;
  broadcast();
  persist();
});
