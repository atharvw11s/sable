const filterEl = document.querySelector("#filter");
const pinnedEl = document.querySelector("#pinned");
const listEl = document.querySelector("#list");
const menuEl = document.querySelector("#menu");
const spaceForm = document.querySelector("#space-form");
const spaceName = document.querySelector("#space-name");
const compactBtn = document.querySelector("#compact");

const THEMES = ["dusk", "dawn", "graphite"];
const COLORS = ["grey", "blue", "cyan", "green", "yellow", "orange", "pink", "purple", "red"];

let settings = { theme: "dusk", compact: false };
let tabs = [];
let groups = [];
let menuTabId = null;

filterEl.addEventListener("input", render);
document.querySelector("#new-tab").addEventListener("click", () => chrome.tabs.create({ active: true }));
document.querySelector("#new-space").addEventListener("click", () => {
  spaceForm.hidden = false;
  spaceName.value = "";
  spaceName.focus();
});
spaceForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = spaceName.value.trim() || "Space";
  spaceForm.hidden = true;
  const tab = await chrome.tabs.create({ active: true });
  const groupId = await chrome.tabs.group({ tabIds: [tab.id] });
  const used = new Set(groups.map((group) => group.color));
  const color = COLORS.find((item) => !used.has(item)) ?? "blue";
  await chrome.tabGroups.update(groupId, { title, color });
});
document.querySelector("#reopen").addEventListener("click", async () => {
  const [recent] = await chrome.sessions.getRecentlyClosed({ maxResults: 1 });
  if (!recent) return;
  await chrome.sessions.restore(recent.tab?.sessionId ?? recent.window?.sessionId);
});
compactBtn.addEventListener("click", () => save({ compact: !settings.compact }));
document.querySelector("#theme").addEventListener("click", () => {
  const next = THEMES[(THEMES.indexOf(settings.theme) + 1) % THEMES.length];
  save({ theme: next });
});

document.addEventListener("pointerdown", (event) => {
  if (!menuEl.hidden && !menuEl.contains(event.target)) closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

chrome.storage.local.get(settings, (stored) => {
  settings = { ...settings, ...stored };
  applySettings();
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.theme) settings.theme = changes.theme.newValue;
  if (changes.compact) settings.compact = changes.compact.newValue;
  applySettings();
});

for (const event of ["onCreated", "onRemoved", "onUpdated", "onMoved", "onActivated", "onAttached", "onDetached"]) {
  chrome.tabs[event].addListener(() => schedule());
}
for (const event of ["onCreated", "onRemoved", "onUpdated", "onMoved"]) {
  chrome.tabGroups[event].addListener(() => schedule());
}

let timer = 0;
function schedule() {
  window.clearTimeout(timer);
  timer = window.setTimeout(load, 40);
}

function save(patch) {
  settings = { ...settings, ...patch };
  chrome.storage.local.set(patch);
  applySettings();
}

function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  document.body.classList.toggle("is-compact", settings.compact);
  compactBtn.setAttribute("aria-pressed", String(settings.compact));
  compactBtn.textContent = settings.compact ? "Icons" : "Compact";
}

async function load() {
  const win = await chrome.windows.getCurrent();
  [tabs, groups] = await Promise.all([
    chrome.tabs.query({ windowId: win.id }),
    chrome.tabGroups.query({ windowId: win.id }),
  ]);
  tabs.sort((a, b) => a.index - b.index);
  render();
}

function render() {
  const query = filterEl.value.trim().toLowerCase();
  const match = (tab) => !query || `${tab.title} ${tab.url ?? ""}`.toLowerCase().includes(query);
  const pinned = tabs.filter((tab) => tab.pinned && match(tab));
  pinnedEl.hidden = pinned.length === 0;
  pinnedEl.replaceChildren(...pinned.map(pinButton));

  const shown = tabs.filter((tab) => !tab.pinned && match(tab));
  const byGroup = new Map(groups.map((group) => [group.id, []]));
  const loose = [];
  for (const tab of shown) {
    if (tab.groupId > -1 && byGroup.has(tab.groupId)) byGroup.get(tab.groupId).push(tab);
    else loose.push(tab);
  }
  const ordered = groups
    .map((group) => ({ group, items: byGroup.get(group.id) ?? [] }))
    .filter((entry) => entry.items.length || !query)
    .sort((a, b) => (a.items[0]?.index ?? 9999) - (b.items[0]?.index ?? 9999));

  const nodes = [];
  for (const entry of ordered) nodes.push(groupBlock(entry.group, entry.items));
  if (loose.length || (!query && ordered.length === 0)) {
    nodes.push(section(query ? "Matches" : "Tabs", loose));
  }
  if (!pinned.length && !shown.length) {
    listEl.replaceChildren(el("p", "empty", query ? "No tab matches." : "No open tabs."));
    return;
  }
  listEl.replaceChildren(...nodes);
}

function pinButton(tab) {
  const button = el("button", "pin");
  button.type = "button";
  button.title = tab.title;
  button.setAttribute("aria-label", tab.title);
  button.setAttribute("aria-current", String(tab.active));
  button.append(mark(tab));
  button.addEventListener("click", () => activate(tab));
  button.addEventListener("auxclick", (event) => closeIfMiddle(event, tab));
  button.addEventListener("contextmenu", (event) => openMenu(event, tab));
  return button;
}

function groupBlock(group, items) {
  const wrap = document.createElement("section");
  const head = el("div", "group-head");
  const dot = el("span", `dot ${group.color || "grey"}`);
  const name = el("button", "name");
  name.type = "button";
  name.textContent = group.title || "Space";
  name.title = "Rename space";
  name.addEventListener("click", () => rename(head, group));
  const count = el("span", "count");
  count.textContent = String(items.length);
  const fold = el("button", "fold");
  fold.type = "button";
  fold.textContent = group.collapsed ? "Show" : "Hide";
  fold.addEventListener("click", () => chrome.tabGroups.update(group.id, { collapsed: !group.collapsed }));
  head.append(dot, name, count, fold);
  wrap.append(head);
  if (!group.collapsed) {
    for (const tab of items) wrap.append(row(tab));
  }
  head.addEventListener("dragover", (event) => event.preventDefault());
  head.addEventListener("drop", (event) => dropOn(event, items[0]?.index ?? 0, group.id));
  return wrap;
}

function section(label, items) {
  const wrap = document.createElement("section");
  const head = el("div", "group-head");
  head.append(el("span", "dot"), Object.assign(el("span", "name"), { textContent: label }));
  wrap.append(head);
  for (const tab of items) wrap.append(row(tab));
  if (!items.length) wrap.append(el("p", "empty", "Nothing here yet."));
  return wrap;
}

function row(tab) {
  const button = el("div", "row");
  button.draggable = true;
  button.setAttribute("aria-current", String(tab.active));
  const open = el("button", "title");
  open.type = "button";
  const label = el("span", "label");
  label.textContent = tab.title || hostOf(tab) || "New tab";
  open.append(mark(tab), label);
  open.addEventListener("click", () => activate(tab));
  open.addEventListener("auxclick", (event) => closeIfMiddle(event, tab));
  const close = el("button", "close");
  close.type = "button";
  close.setAttribute("aria-label", `Close ${tab.title}`);
  close.textContent = "×";
  close.addEventListener("click", () => chrome.tabs.remove(tab.id));
  button.append(open, close);
  button.addEventListener("contextmenu", (event) => openMenu(event, tab));
  button.addEventListener("dragstart", (event) => {
    event.dataTransfer.setData("text/plain", String(tab.id));
    event.dataTransfer.effectAllowed = "move";
  });
  button.addEventListener("dragover", (event) => event.preventDefault());
  button.addEventListener("drop", (event) => dropOn(event, tab.index, tab.groupId));
  return button;
}

async function dropOn(event, index, groupId) {
  event.preventDefault();
  const id = Number(event.dataTransfer.getData("text/plain"));
  if (!id) return;
  await chrome.tabs.move(id, { index });
  if (groupId > -1) await chrome.tabs.group({ tabIds: [id], groupId });
  else await chrome.tabs.ungroup(id).catch(() => {});
}

function rename(head, group) {
  const input = document.createElement("input");
  input.value = group.title || "";
  input.setAttribute("aria-label", "Space name");
  const name = head.querySelector(".name");
  name.replaceWith(input);
  input.focus();
  input.select();
  const commit = async () => {
    const title = input.value.trim() || "Space";
    await chrome.tabGroups.update(group.id, { title });
  };
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") input.blur();
    if (event.key === "Escape") load();
  });
  input.addEventListener("blur", () => void commit());
}

function mark(tab) {
  if (tab.favIconUrl && !tab.favIconUrl.startsWith("chrome://")) {
    const img = document.createElement("img");
    img.className = "favicon";
    img.alt = "";
    img.src = tab.favIconUrl;
    img.addEventListener("error", () => img.replaceWith(letter(tab)));
    return img;
  }
  return letter(tab);
}

function letter(tab) {
  const node = el("span", "letter");
  node.textContent = (tab.title || hostOf(tab) || "•").trim().charAt(0).toUpperCase();
  return node;
}

function hostOf(tab) {
  try {
    return new URL(tab.url || tab.pendingUrl || "").hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function activate(tab) {
  chrome.tabs.update(tab.id, { active: true });
  chrome.windows.update(tab.windowId, { focused: true });
}

function closeIfMiddle(event, tab) {
  if (event.button !== 1) return;
  event.preventDefault();
  chrome.tabs.remove(tab.id);
}

function openMenu(event, tab) {
  event.preventDefault();
  menuTabId = tab.id;
  const buttons = [
    item(tab.pinned ? "Unpin" : "Pin", () => chrome.tabs.update(tab.id, { pinned: !tab.pinned })),
    item(tab.mutedInfo?.muted ? "Unmute" : "Mute", () => chrome.tabs.update(tab.id, { muted: !tab.mutedInfo?.muted })),
    item("Copy address", () => navigator.clipboard.writeText(tab.url || "").catch(() => {})),
  ];
  if (tab.groupId > -1) {
    buttons.push(item("Remove from space", () => chrome.tabs.ungroup(tab.id)));
  }
  if (groups.length) {
    const label = el("div", "label");
    label.textContent = "Move to space";
    buttons.push(label);
    for (const group of groups) {
      if (group.id === tab.groupId) continue;
      buttons.push(item(group.title || "Space", () => chrome.tabs.group({ tabIds: [tab.id], groupId: group.id })));
    }
  }
  buttons.push(item("Close others", () => closeOthers(tab)));
  buttons.push(item("Close", () => chrome.tabs.remove(tab.id), true));
  menuEl.replaceChildren(...buttons);
  menuEl.hidden = false;
  const rect = menuEl.getBoundingClientRect();
  const left = Math.min(event.clientX, window.innerWidth - rect.width - 8);
  const top = Math.min(event.clientY, window.innerHeight - rect.height - 8);
  menuEl.style.left = `${Math.max(8, left)}px`;
  menuEl.style.top = `${Math.max(8, top)}px`;
}

function item(label, run, danger) {
  const button = el("button", danger ? "danger" : "");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", () => {
    closeMenu();
    void run();
  });
  return button;
}

async function closeOthers(tab) {
  const ids = tabs.filter((item) => item.id !== tab.id && !item.pinned).map((item) => item.id);
  if (ids.length) await chrome.tabs.remove(ids);
}

function closeMenu() {
  menuEl.hidden = true;
  menuTabId = null;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

load();
