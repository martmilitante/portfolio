import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { readFileSync } from "node:fs";
import { before, after, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";

const posts = JSON.parse(readFileSync(new URL("../lib/launch-posts.json", import.meta.url), "utf8"));
const canonicalOrigin = "https://reymartmilitante.dev";
const publicPaths = ["/", "/about", "/contact", "/privacy", "/blog", ...posts.map(post => `/blog/${post.slug}`)];
let server, origin;
let serverLog = "";
const documents = new Map();

function attrs(markup) {
  return Object.fromEntries([...markup.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
}
function elements(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\b[^>]*>`, "gi"))].map(match => attrs(match[0]));
}
function metadata(html, key, name = "property") {
  return elements(html, "meta").find(tag => tag[name] === key)?.content;
}
function structuredData(html) {
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)].map(([, json]) => JSON.parse(json));
}
function decoded(value) {
  return value?.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
}
function canonicalURL(path) { return new URL(path, canonicalOrigin).href; }

before(async () => {
  // The check exercises the built application, isolated from the live CMS
  // and from any local/production database credentials.
  const reservation = createServer().listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise((resolve, reject) => reservation.close(error => error ? reject(error) : resolve()));
  origin = `http://127.0.0.1:${port}`;
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
    env: { ...process.env, BLOG_DATABASE_URL: "", VERCEL_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  server.stdout.on("data", chunk => { serverLog += chunk; });
  server.stderr.on("data", chunk => { serverLog += chunk; });
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null) break;
    try { if ((await fetch(origin + "/robots.txt", { signal: AbortSignal.timeout(1000) })).ok) return; }
    catch { /* Wait for the application to listen. */ }
    await sleep(250);
  }
  throw new Error("Built Next.js application did not start:\n" + serverLog);
});

after(async () => {
  if (server && server.exitCode === null && server.signalCode === null) {
    const stopped = once(server, "exit");
    server.kill();
    await stopped;
  }
});

test("every published route exposes consistent canonical/social/RSS metadata and is indexable", async () => {
  for (const path of publicPaths) {
    const response = await fetch(origin + path, { redirect: "manual" });
    assert.equal(response.status, 200, path);
    const html = await response.text();
    documents.set(path, html);
    const links = elements(html, "link");
    const canonicals = links.filter(link => link.rel === "canonical");
    assert.equal(canonicals.length, 1, path);
    const canonical = canonicalURL(path);
    assert.equal(new URL(canonicals[0].href).href, canonical, path);
    assert.equal(new URL(metadata(html, "og:url")).href, canonical, path);
    assert.equal(metadata(html, "og:description"), metadata(html, "description", "name"), path);
    assert.equal(metadata(html, "twitter:description", "name"), metadata(html, "description", "name"), path);
    assert.equal(metadata(html, "twitter:title", "name"), metadata(html, "og:title"), path);
    const title = decoded(html.match(/<title>(.*?)<\/title>/s)?.[1]);
    assert.ok(title?.includes(decoded(metadata(html, "og:title"))), path);
    assert.match(metadata(html, "og:image"), /^https:\/\/reymartmilitante\.dev\/images\/profile\.png$/, path);
    assert.equal(metadata(html, "og:image:width"), "750", path);
    assert.equal(metadata(html, "og:image:height"), "750", path);
    assert.equal(links.find(link => link.rel === "alternate" && link.type === "application/rss+xml")?.href, canonicalOrigin + "/feed.xml", path);
    assert.doesNotMatch(metadata(html, "robots", "name") ?? "", /noindex/i, path);
    assert.equal([...html.matchAll(/<h1\b/g)].length, 1, path);
  }
});

test("sitemap, feed, archive and homepage expose canonical, crawlable article links", async () => {
  const sitemapResponse = await fetch(origin + "/sitemap.xml");
  assert.equal(sitemapResponse.status, 200);
  const sitemap = await sitemapResponse.text();
  const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => new URL(url).href);
  assert.deepEqual(new Set(listed), new Set(publicPaths.map(canonicalURL)));
  assert.equal(listed.length, publicPaths.length);
  const robots = await (await fetch(origin + "/robots.txt")).text();
  assert.match(robots, /User-Agent: \*/i);
  assert.match(robots, /Sitemap: https:\/\/reymartmilitante\.dev\/sitemap\.xml/);
  assert.doesNotMatch(robots, /^Disallow:\s*\/\s*$/m);
  const feed = await (await fetch(origin + "/feed.xml")).text();
  const archive = documents.get("/blog");
  const home = documents.get("/");
  for (const path of ["/blog", "/about", "/contact", "/privacy"]) {
    assert.ok(elements(home, "a").some(anchor => anchor.href === path), "Homepage exposes " + path);
    assert.ok(elements(archive, "a").some(anchor => anchor.href === path), "Blog archive exposes " + path);
  }
  assert.equal(metadata(archive, "description", "name"), "Practical notes on React, TypeScript, Node.js, and testing web applications.");
  for (const post of posts) {
    const path = `/blog/${post.slug}`;
    assert.ok(feed.includes(canonicalURL(path)), path);
    assert.ok(elements(archive, "a").some(anchor => anchor.href === path), path);
    assert.ok(elements(home, "a").some(anchor => anchor.href === path), path);
    assert.ok(elements(archive, "time").some(time => time.dateTime === post.published), post.published);
  }
});

test("published articles have accurate author and visible hierarchy with canonical breadcrumbs", () => {
  const about = structuredData(documents.get("/about")).find(item => item["@type"] === "ProfilePage");
  assert.equal(about.mainEntity.name, "Reymart Militante");
  assert.equal(about.mainEntity.url, canonicalURL("/about"));
  for (const post of posts) {
    const path = `/blog/${post.slug}`;
    const html = documents.get(path);
    const data = structuredData(html);
    const article = data.find(item => item["@type"] === "BlogPosting");
    const breadcrumb = data.find(item => item["@type"] === "BreadcrumbList");
    assert.equal(article.headline, post.title);
    assert.equal(article.author.url, about.mainEntity.url);
    assert.equal(article.author["@id"], about.mainEntity["@id"]);
    assert.equal(article.mainEntityOfPage, canonicalURL(path));
    assert.equal(article.datePublished, post.published);
    assert.deepEqual(breadcrumb.itemListElement.map(item => [item.position, item.item]), [
      [1, canonicalURL("/")], [2, canonicalURL("/blog")], [3, canonicalURL(path)],
    ]);
    const visibleBreadcrumb = html.match(/<nav aria-label="Breadcrumb"[\s\S]+?<\/nav>/)?.[0];
    assert.ok(visibleBreadcrumb);
    assert.ok(elements(visibleBreadcrumb, "a").some(anchor => anchor.href === "/blog"));
    assert.ok(elements(html, "li").some(li => li["aria-current"] === "page"));
    assert.match(html, /By <a[^>]*href="\/about"[^>]*>Reymart Militante<\/a>/);
    const relatedLinks = elements(html.match(/<nav aria-label="Related articles"[\s\S]+?<\/nav>/)[0], "a");
    assert.equal(relatedLinks.length, Math.min(3, posts.length - 1));
    assert.ok(!relatedLinks.some(anchor => anchor.href === path));
  }
});

test("contact profile links expose a visible text label, not only an icon", () => {
  for (const path of ["/", "/contact"]) {
    const html = documents.get(path);
    for (const [label, url] of [["GitHub", "https://github.com/martmilitante"], ["LinkedIn", "https://www.linkedin.com/in/reymartmilitante/"]]) {
      const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)];
      const link = links.find(([, attributes]) => attrs(attributes).href === url && attrs(attributes)["aria-label"] === label);
      assert.ok(link, path + label);
      assert.equal(link[2].replace(/<[^>]*>/g, "").trim(), label);
      assert.match(link[2], /aria-hidden="true"/);
    }
  }
});

test("unknown articles stay out of the sitemap and are returned as not found", async () => {
  const response = await fetch(origin + "/blog/seo-test-nonexistent-example", { redirect: "manual" });
  assert.equal(response.status, 404);
  const html = await response.text();
  assert.match(metadata(html, "robots", "name") ?? "", /noindex/i);
  assert.equal(elements(html, "link").find(link => link.rel === "canonical"), undefined);
});

test("dynamic media rejects unknown assets for GET and HEAD without private redirects", async () => {
  const path = `/blog/${posts[0].slug}/media/seo-test-unknown-asset`;
  for (const method of ["GET", "HEAD"]) {
    const response = await fetch(origin + path, { method, redirect: "manual" });
    assert.equal(response.status, 404, method);
    assert.equal(response.headers.get("location"), null, method);
    assert.equal(response.headers.get("cache-control"), "private, no-store", method);
  }
});

test("existing public image optimization and icon routes return image responses", async () => {
  for (const path of ["/icon", "/apple-icon", "/_next/image?url=%2Fimages%2Fcrawlvero-v2.webp&w=640&q=75"]) {
    const response = await fetch(origin + path, { redirect: "manual" });
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("content-type") ?? "", /^image\//, path);
    assert.ok((await response.arrayBuffer()).byteLength > 0, path);
  }
});

test("contact API validation and honeypot branches still avoid provider calls", async () => {
  for (const [body, expected] of [[{}, 400], [{ website: "synthetic-test" }, 200]]) {
    const response = await fetch(origin + "/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, expected);
  }
});
