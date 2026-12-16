const clock = document.querySelector("#clock");
const form = document.querySelector("#go");
const query = document.querySelector("#query");
const sites = document.querySelector("#sites");

function tick() {
  clock.textContent = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date());
}
tick();
setInterval(tick, 30_000);

chrome.storage.local.get({ theme: "dusk" }, (stored) => {
  document.documentElement.dataset.theme = stored.theme || "dusk";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = query.value.trim();
  if (!input) return;
  location.href = destination(input);
});

document.querySelector("#open").addEventListener("click", async () => {
  const win = await chrome.windows.getCurrent();
  await chrome.sidePanel.open({ windowId: win.id });
});

chrome.topSites.get((list) => {
  const picks = (list || []).slice(0, 8);
  sites.replaceChildren(
    ...picks.map((site) => {
      const link = document.createElement("a");
      link.className = "site";
      link.href = site.url;
      const mark = document.createElement("span");
      mark.className = "letter";
      mark.textContent = (site.title || "?").trim().charAt(0).toUpperCase();
      const label = document.createElement("span");
      label.textContent = site.title || site.url;
      link.append(mark, label);
      return link;
    }),
  );
});

function destination(input) {
  if (/^https?:\/\//i.test(input)) return input;
  if (/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(input)) return `https://${input}`;
  return `https://www.google.com/search?q=${encodeURIComponent(input)}`;
}
