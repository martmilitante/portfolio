const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const profile = require("../lib/profile.json");
const read = path => readFileSync(join(__dirname, "..", path), "utf8");

test("CV-aligned public profile preserves the five career entries", () => {
  assert.equal(profile.headline, "Full Stack Software Developer");
  assert.equal(profile.specialization, "AI & Agentic Development");
  assert.equal(profile.experience, "6+ years");
  assert.equal(profile.education.institution, "Eastern Visayas State University");
  assert.equal(profile.education.year, "2019");
  assert.deepEqual(profile.roles.map(({company, date}) => [company, date]), [
    ["Full Scale Teams PH Inc", "2025 – Present"],
    ["Noon Dalton", "2023 – 2025"],
    ["SeedTech Philippines Inc", "Sep 2022 – Jul 2023"],
    ["Intechsive Software Development", "Nov 2020 – Jul 2022"],
    ["Freelance", "2019 – 2020"]
  ]);
  assert.equal(profile.skills.length, 4);
});
test("public profile is shared across portfolio views and metadata without private phone data", () => {
  for (const path of ["app/components/Hero.tsx", "app/components/About.tsx", "app/components/Experience.tsx", "app/components/TechStack.tsx", "app/layout.tsx", "app/about/page.tsx"]) {
    assert.match(read(path), /@\/lib\/profile\.json/);
    assert.doesNotMatch(read(path), /\+63|\b09\d{9}\b/);
  }
  assert.doesNotMatch(JSON.stringify(profile), /\+63|\b09\d{9}\b/);
  assert.doesNotMatch(JSON.stringify(profile), /smartIT/i);
  assert.match(read("app/layout.tsx"), /sameAs: \[linkedinUrl\]/);
});
