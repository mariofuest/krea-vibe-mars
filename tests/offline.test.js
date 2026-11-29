// The service worker must cache every file the page loads, or the app won't start offline.
// A missing file in FILES would also make the whole offline install fail.
var test = require("node:test");
var assert = require("node:assert");
var fs = require("fs");
var path = require("path");

var root = path.join(__dirname, "..");
var sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
var files = Array.from(sw.matchAll(/^  "([^"]+)",?$/gm)).map(function (m) { return m[1]; }).filter(function (f) { return f !== "./"; });

test("every file in the offline list exists", function () {
  files.forEach(function (f) { assert.ok(fs.existsSync(path.join(root, f)), "missing: " + f); });
});

test("every script, stylesheet, font and icon of the page is in the offline list", function () {
  var html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  var refs = Array.from(html.matchAll(/(?:src|href)="([^"#:]+)"/g)).map(function (m) { return m[1]; });
  refs.forEach(function (r) { assert.ok(files.indexOf(r) >= 0, "not cached for offline: " + r); });
  var css = fs.readFileSync(path.join(root, "style.css"), "utf8");
  Array.from(css.matchAll(/url\("(assets\/[^"]+)"\)/g)).forEach(function (m) {
    assert.ok(files.indexOf(m[1]) >= 0, "font/image from style.css not cached: " + m[1]);
  });
});
