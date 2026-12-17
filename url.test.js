const assert = require("node:assert/strict");
const { normalize, isWeb, isExternalProtocol } = require("./url");

assert.equal(normalize(""), null);
assert.equal(normalize("  "), null);
assert.equal(normalize("javascript:alert(1)"), null);
assert.equal(normalize("https://example.com/a"), "https://example.com/a");
assert.equal(normalize("example.com"), "https://example.com");
assert.equal(normalize("localhost:3000/x"), "http://localhost:3000/x");
assert.equal(normalize("zen browser"), "https://www.google.com/search?q=zen%20browser");
assert.equal(isWeb("https://a.co"), true);
assert.equal(isWeb(null), false);
assert.equal(isExternalProtocol("mailto:a@b.c"), true);
assert.equal(isExternalProtocol("https://a.co"), false);
console.log("url ok");
