const assert = require("node:assert/strict");
const { test } = require("node:test");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const read = path => readFileSync(join(__dirname, "..", path), "utf8");

test("public layout is permanently light with no preference provider or toggle", () => {
  assert.match(read("app/layout.tsx"), /<html lang="en" className="light">/);
  assert.match(read("app/layout.tsx"), /<Toaster theme="light"/);
  assert.doesNotMatch(read("app/layout.tsx"), /ThemeProvider|ScrollProgress|defaultTheme|enableSystem|suppressHydrationWarning/);
  assert.doesNotMatch(read("app/components/Header.tsx"), /ModeToggle|useTheme/);
  const css = read("app/globals.css");
  assert.match(css, /color-scheme: light/);
  assert.doesNotMatch(css, /\.dark\b|gradient\(|@keyframes|\.glass\b/);
  assert.match(read("app/privacy/page.tsx"), /no longer reads or writes a theme preference/);
});

test("portfolio sections use restrained, static neutral styling", () => {
  for (const name of ["Hero", "About", "TechStack", "Experience", "Projects", "Contact", "Header", "Drawer"]) {
    const component = read(`app/components/${name}.tsx`);
    assert.doesNotMatch(component, /bg-gradient|gradient\(|glass-card|hover-lift|emerald-|dark:|motion\.div|animate-ping|animate-gradient/);
  }
  assert.match(read("app/components/Projects.tsx"), /src=\{project\.image\}/);
  assert.match(read("app/components/Hero.tsx"), /href="#projects"/);
  assert.match(read("app/components/Hero.tsx"), /href="#contact"/);
  assert.match(read("app/components/Contact.tsx"), /onSubmit=\{handleSubmit\}/);
  assert.match(read("app/components/Drawer.tsx"), /overflow-y-auto/);
});

test("keyboard focus indicators have visible colors and menu restoration", () => {
  assert.match(read("app/globals.css"), /outline: 2px solid hsl\(var\(--ring\)\)/);
  for (const name of ["button", "input", "textarea", "sheet"]) {
    const source = read(`components/ui/${name}.tsx`);
    assert.match(source, /ring-ring/);
    assert.doesNotMatch(source, /ring-transparent/);
  }
  assert.match(read("app/components/Header.tsx"), /aria-expanded=\{isOpen\}/);
  assert.match(read("app/components/Drawer.tsx"), /onCloseAutoFocus/);
  assert.match(read("app/components/Drawer.tsx"), /getElementById\("main-menu-toggle"\)\?\.focus\(\)/);
});

function luminance(name) {
  const css = read("app/globals.css");
  const [h,s,l] = css.match(new RegExp(`--${name}: (\\d+) (\\d+)% (\\d+)%;`)).slice(1).map(Number);
  const saturation=s/100, light=l/100;
  const a=saturation*Math.min(light,1-light);
  const channel=n=>{const k=(n+h/30)%12; return light-a*Math.max(-1,Math.min(k-3,9-k,1));};
  const linear=v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;
  return 0.2126*linear(channel(0))+0.7152*linear(channel(8))+0.0722*linear(channel(4));
}
function ratio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}

test("neutral text and focus palette meets contrast thresholds on actual surface tokens", () => {
  for (const pair of [["foreground","background"],["foreground","card"],["muted-foreground","background"],["muted-foreground","card"],["primary-foreground","primary"],["secondary-foreground","secondary"],["destructive-foreground","destructive"]]) {
    assert.ok(ratio(...pair)>=4.5, pair.join(" / "));
  }
  for(const pair of [["ring","background"],["ring","card"],["input","card"]]) assert.ok(ratio(...pair)>=3, pair.join(" / "));
});

test("blog title links stay discoverable with a neutral accent on all public lists", () => {
  for (const path of ["app/blog/page.tsx", "app/blog/[slug]/page.tsx", "app/PortfolioHome.tsx"]) {
    const source = read(path);
    assert.match(source, /className="underline decoration-primary underline-offset-4"/);
    assert.doesNotMatch(source, /decoration-(?:emerald|green|teal)-/);
  }
});
