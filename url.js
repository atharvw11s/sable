const ENGINES = {
  google: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  duck: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  bing: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
};

function normalize(input, engine = "google") {
  const value = String(input || "").trim();
  if (!value) return null;
  if (/^(javascript|data|file|chrome|edge|about):/i.test(value)) return null;
  if (/^https?:\/\//i.test(value)) return value;
  if (/^(mailto|magnet):/i.test(value)) return value;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) return null;
  if (/^(localhost|(\d{1,3}\.){3}\d{1,3})(:\d+)?([/?#].*)?$/i.test(value)) return `http://${value}`;
  if (/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(value)) return `https://${value}`;
  const build = ENGINES[engine] || ENGINES.google;
  return build(value);
}

function isWeb(url) {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

function isExternalProtocol(url) {
  return typeof url === "string" && /^(mailto|magnet):/i.test(url);
}

module.exports = { normalize, isWeb, isExternalProtocol, ENGINES };
