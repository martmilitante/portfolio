const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const read = path => readFileSync(join(__dirname, "..", path), "utf8");

test("portfolio card uses current profile and light-theme tokens, not stale image", () => {
  const data = read("app/staticData/data.ts");
  const projects = read("app/components/Projects.tsx");
  const preview = read("app/components/PortfolioProjectPreview.tsx");
  assert.match(data, /heading: "Reymart Militante Portfolio",[\s\S]*?image: null,\s*preview: "portfolio"/);
  assert.doesNotMatch(data, /portfolio-preview\.png/);
  assert.match(data, /crawlvero-v2\.webp/);
  assert.match(projects, /project\.preview === "portfolio" \? \(\s*<PortfolioProjectPreview \/>/);
  assert.match(projects, /src=\{project\.image\}/);
  for (const field of ["headline", "specialization", "summary", "location"]) assert.match(preview, new RegExp("profile\\." + field));
  assert.match(preview, /role="img"/);
  assert.match(preview, /hsl\(var\(--primary\)\)/);
  assert.doesNotMatch(preview, /#[0-9a-f]{6}|emerald|<a\b|<button\b/i);
});

test("all mobile or tablet drawer navigation items share left alignment", () => {
  const home = read("app/PortfolioHome.tsx");
  const drawer = home.match(/<Drawer isOpen=[\s\S]*?<\/Drawer>/)[0];
  const buttons = [...drawer.matchAll(/<Button\b([\s\S]*?)>/g)];
  assert.equal(buttons.length, 6);
  for (const [,attrs] of buttons) assert.match(attrs, /className="justify-start text-base font-medium"/);
  assert.match(drawer, /href="\/blog"/);
  assert.ok(drawer.indexOf('href="/blog"') < drawer.indexOf('href="#experience"'));
});
