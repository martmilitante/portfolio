import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { codeTheme, codeTokenNodes, detectExampleLanguage, highlightExample, preserveSourceTokens } from "../lib/code-example.mjs";

const posts = JSON.parse(readFileSync(new URL("../lib/launch-posts.json", import.meta.url), "utf8"));
const html = '<!doctype html>\n<button id="preview">Preview</button>\n<script>document.querySelector("button").onclick = () => {};</script>';
const fullText = result => result.tokens.map(token => token.content).join("");
const colors = result => new Set(result.tokens.map(token => token.color).filter(Boolean));

test("recognizes actual bundled blog examples and deployed HTML example shape", () => {
  assert.deepEqual(posts.map(post => detectExampleLanguage(post.snippet)), ["javascript", "typescript", "text"]);
  assert.equal(detectExampleLanguage(html), "html");
  assert.equal(detectExampleLanguage("This is descriptive prose and not JavaScript."), "text");
  assert.equal(detectExampleLanguage("Test scenario: retries\n1. POST /api"), "text");
});

test("the Dark+ grammar highlights JS, TS and HTML using more than one color", async () => {
  assert.equal(codeTheme, "dark-plus");
  for (const source of [posts[0].snippet, posts[1].snippet, html]) {
    const result = await highlightExample(source);
    assert.equal(result.highlighted, true, result.language);
    assert.ok(colors(result).size > 1, result.language);
    assert.equal(fullText(result), source);
  }
});

test("preserves indentation, mixed line endings, blank lines and trailing newlines", async () => {
  const source = "const greeting = 'hello';\r\n\tconsole.log(greeting);\n\n";
  assert.equal(fullText(await highlightExample(source)), source);
  assert.deepEqual(preserveSourceTokens("a\r\n  b\n", [[{content:"a",color:"#AABBCC"}],[{content:"  b"}]]),
    [{content:"a",color:"#AABBCC"},{content:"\r\n"},{content:"  b",color:undefined},{content:"\n"}]);
  assert.equal(preserveSourceTokens("alpha", [[{content:"different"}]]), null);
});

test("rendered database snippet characters are text, not executable markup or styles", async () => {
  const source = '<script>alert("unsafe")</script>';
  const result = await highlightExample(source);
  const markup = renderToStaticMarkup(createElement("code", null, codeTokenNodes(result.tokens)));
  assert.equal(fullText(result), source);
  assert.match(markup, /&lt;/);
  assert.doesNotMatch(markup, /<script\b|<\/script>/i);
  const crafted = [{content:'<img src=x onerror="alert(1)">', color:"red; background:url(https://example.invalid)"}];
  const plain = renderToStaticMarkup(createElement("code", null, codeTokenNodes(crafted)));
  assert.doesNotMatch(plain, /<img\b|style=/);
  assert.match(plain, /&lt;img/);
});

test("unknown or oversized examples render unchanged as plain text tokens", async () => {
  const oversized = "const thing = 1;\n".repeat(1000);
  assert.ok(oversized.length > 16000);
  for (const source of [posts[2].snippet, oversized]) {
    const result = await highlightExample(source);
    assert.equal(result.highlighted, false);
    assert.equal(fullText(result), source);
  }
});

test("article uses a server-rendered scrollable dark editor with visible keyboard focus", () => {
  const component = readFileSync(new URL("../app/blog/CodeExample.tsx", import.meta.url),"utf8");
  const page = readFileSync(new URL("../app/blog/[slug]/page.tsx", import.meta.url),"utf8");
  const css = readFileSync(new URL("../app/globals.css", import.meta.url),"utf8");
  assert.match(component, /import "server-only"/);
  assert.match(component, /tabIndex=\{0\}/);
  assert.match(component, /codeTokenNodes\(tokens\)/);
  assert.doesNotMatch(component, /dangerouslySetInnerHTML|use client/);
  assert.match(page, /<CodeExample source=\{snippet\} \/>/);
  assert.match(css, /color-scheme: light/);
  assert.match(css, /\.code-editor \{[\s\S]*?background: #1e1e1e;/);
  assert.match(css, /\.code-editor pre \{[\s\S]*?overflow-x: auto;/);
  assert.match(css, /\.code-editor pre:focus-visible/);
});
