const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const { join } = require("node:path");
const read = (path) => readFileSync(join(__dirname, "..", path), "utf8");

test("public trust routes provide headings, canonical URLs and sitemap discovery", () => {
  for (const route of ["about", "contact", "privacy"]) {
    const page = read(`app/${route}/page.tsx`);
    assert.match(page, /<h1\b/);
    assert.ok(page.includes("pageMetadata({"));
    assert.ok(page.includes(`path: "/${route}"`));
    assert.ok(read("app/sitemap.ts").includes(`"/${route}"`));
  }
});
test("home and blog share visible trust navigation", () => {
  for (const route of ["app/PortfolioHome.tsx", "app/blog/layout.tsx", "app/components/InformationPage.tsx"]) {
    assert.ok(read(route).includes("<TrustLinks />"));
  }
  const footer = read("app/components/TrustLinks.tsx");
  for (const route of ["about", "contact", "privacy", "blog"]) assert.ok(footer.includes(`href="/${route}"`));
});
test("current ownership verification and ad-tag opt-out remain intact", () => {
  assert.equal(read("public/ads.txt").trim(), "google.com, pub-1408883847467440, DIRECT, f08c47fec0942fa0");
  for (const path of ["app/layout.tsx", "app/PortfolioHome.tsx", "app/blog/layout.tsx", "app/blog/[slug]/page.tsx", "app/blog/sponsored-placement.tsx"]) {
    assert.doesNotMatch(read(path), /pagead2\.googlesyndication\.com|adsbygoogle/);
  }
});
test("privacy disclosure covers current services and conditional future ads", () => {
  const privacy = read("app/privacy/page.tsx");
  for (const practice of ["EmailJS", "Web Analytics", "Speed Insights", "theme preference", "web beacons", "IP addresses", "technologies/partner-sites"]) assert.ok(privacy.includes(practice));
  assert.match(privacy, /does not currently load Google ad tags/);
});
test("the contact form discloses the provider and names social links", () => {
  const contact = read("app/components/Contact.tsx");
  assert.ok(contact.includes('href="/privacy"'));
  assert.ok(contact.includes("aria-label={social.label}"));
  assert.match(contact, /<Icon aria-hidden="true"[^>]*\/>\s*\{social\.label\}/);
  assert.ok(contact.includes('value={formData.website}'));
  assert.ok(contact.includes("break-all"));
  assert.doesNotMatch(contact, /Your message will be sent securely/);
});
test("landing content does not wait for motion JavaScript or update on pointer movement", () => {
  assert.doesNotMatch(read("app/PortfolioHome.tsx"), /mousemove|mousePosition/);
  for (const component of ["Hero", "About", "TechStack", "Projects", "Experience", "Contact"]) {
    assert.doesNotMatch(read(`app/components/${component}.tsx`), /initial=\{\{[^}]*opacity: 0/);
  }
});
