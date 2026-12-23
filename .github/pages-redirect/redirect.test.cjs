const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

const html = readFileSync(join(__dirname, "index.html"), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const origin = "https://reymartmilitante.dev";
const cases = [
  ["/portfolio/", origin + "/"],
  ["/portfolio", origin + "/"],
  ["/portfolio/index.html#contact", origin + "/#contact"],
  ["/portfolio/#tools-and-techstacks", origin + "/#tools-and-techstacks"],
  ["/portfolio/blog/", origin + "/blog"],
  ["/portfolio/blog/native-dialog-keyboard-focus-checklist", origin + "/blog/native-dialog-keyboard-focus-checklist"],
  ["/blog", origin + "/blog"],
  ["/portfolio/?redirect=https://evil.example/#secret", origin + "/"],
  ["/portfolio/blog/example?token=secret#private", origin + "/blog/example"],
  ["/portfolio//evil.example", origin + "/"],
  ["/portfolio/blog/%2F%2Fevil.example", origin + "/"],
  ["/portfolio/unknown", origin + "/"],
];

for (const [input, expected] of cases) {
  test(input, () => {
    const source = new URL("https://martmilitante.github.io" + input);
    const destinations = [];
    vm.runInNewContext(script, {
      location: {
        pathname: source.pathname,
        hash: source.hash,
        search: source.search,
        replace: (destination) => destinations.push(destination),
      },
    });
    assert.deepEqual(destinations, [expected]);
  });
}
test("accessible fallback links without JavaScript", () => {
  assert.match(html, /<h1>My portfolio has moved<\/h1>/);
  assert.match(html, /<a href="https:\/\/reymartmilitante\.dev\/" rel="noreferrer">/);
  assert.match(html, /<a href="https:\/\/reymartmilitante\.dev\/blog" rel="noreferrer">/);
});
