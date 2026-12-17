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
const progress = document.querySelector("#progress");
const menuEl = document.querySelector("#menu");
const compactBtn = document.querySelector("#compact");
const slot = document.querySelector("#slot");
const backBtn = document.querySelector("#back");
const forwardBtn = document.querySelector("#forward");
const reloadBtn = document.querySelector("#reload");

const THEMES = ["dusk", "dawn", "graphite"];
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
document.querySelector("#theme").addEventListener("click", () => {
  const next = THEMES[(THEMES.indexOf(state?.theme || "dusk") + 1) % THEMES.length];
  window.sable.theme(next);
});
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

document.addEventListener("pointerdown", (event) => {
  if (!menuEl.hidden && !menuEl.contains(event.target)) closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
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
addr.addEventListener("blur", () => app.classList.remove("force"));

function render() {
  if (!state) return;
  document.documentElement.dataset.theme = state.theme || "dusk";
  app.classList.toggle("compact", Boolean(state.compact));
  compactBtn.setAttribute("aria-pressed", String(Boolean(state.compact)));
  compactBtn.textContent = state.compact ? "Icons" : "Compact";

  const active = state.tabs.find((tab) => tab.id === state.activeTabId) || null;
  const space = state.spaces.find((item) => item.id === state.activeSpaceId);
  spaceLabel.textContent = space?.name || "";
  backBtn.disabled = !active?.canBack;
  forwardBtn.disabled = !active?.canForward;
  reloadBtn.innerHTML = active?.loading ? ICONS.stop : ICONS.reload;
  reloadBtn.setAttribute("aria-label", active?.loading ? "Stop" : "Reload");
  progress.hidden = !active?.loading;
  newtab.hidden = Boolean(active?.url);

  if (document.activeElement !== addr) addr.value = active?.url || "";

  const pinned = state.tabs.filter((tab) => tab.pinned);
  const open = state.tabs.filter((tab) => !tab.pinned);
  pinnedEl.hidden = pinned.length === 0;
  pinnedEl.replaceChildren(...pinned.map((tab) => pinButton(tab)));
  tabsEl.replaceChildren(...open.map((tab) => row(tab)));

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
    ...state.visits.map((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = item.title || item.url;
      button.title = item.url;
      button.addEventListener("click", () => go(item.url));
      return button;
    }),
  );

  downloadsEl.replaceChildren();
  if (state.download) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = state.download.state === "progress" ? `Downloading ${state.download.name}` : state.download.name;
    if (state.download.state === "done") button.addEventListener("click", () => window.sable.openDownload(state.download.path));
    downloadsEl.append(button);
  }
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
    item("Copy address", () => navigator.clipboard.writeText(tab.url || "").catch(() => {})),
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

window.sable.ready();
sendBounds();
