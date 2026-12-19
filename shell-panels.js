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
  ]
    .filter(([label]) => !query || String(label).toLowerCase().includes(query))
    .slice(0, 8);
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
  const search = heading("Search engine");
  const engines = choice(
    [
      ["google", "Google"],
      ["duck", "DuckDuckGo"],
      ["bing", "Bing"],
    ],
    state.settings?.search || "google",
    (id) => window.sable.settings({ search: id }),
  );
  const side = heading("Sidebar");
  const sides = choice(
    [
      ["left", "Left"],
      ["right", "Right"],
    ],
    state.settings?.sidebar || "left",
    (id) => window.sable.settings({ sidebar: id }),
  );
  const startup = heading("Startup");
  const restore = document.createElement("button");
  restore.type = "button";
  restore.className = "row-btn";
  restore.textContent = state.settings?.restore === false ? "Start with a new tab" : "Reopen previous tabs";
  restore.addEventListener("click", () => window.sable.settings({ restore: state.settings?.restore === false }));
  const pages = heading("Library");
  const library = document.createElement("div");
  library.className = "choice";
  library.append(actionButton("History", () => window.sable.panel("history")), actionButton("Bookmarks", () => window.sable.panel("bookmarks")));
  const keys = heading("Shortcuts");
  const hint = document.createElement("p");
  hint.className = "space-label";
  hint.textContent =
    "Ctrl+T new tab · Ctrl+W close · Ctrl+L address · Ctrl+K commands · Ctrl+F find · Ctrl+D bookmark · Ctrl+H history · Alt+\\ compact. Right-click a tab to split, mute, duplicate, or preview.";
  panelEl.append(title, theme, themes, search, engines, side, sides, startup, restore, pages, library, keys, hint);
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
  if (clear) panelEl.append(actionButton(rows.length ? "Clear all" : "Empty", clear));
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
