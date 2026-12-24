import assert from "node:assert/strict";
import { test } from "node:test";
import { relatedArticles } from "../lib/blog-discovery.mjs";

const current = { slug: "current", topic: "React" };
const posts = [
  { slug: "new-node", topic: "Node.js" },
  { slug: "new-react", topic: "React" },
  current,
  { slug: "new-ts", topic: "TypeScript" },
  { slug: "old-react", topic: "React" },
  { slug: "old-node", topic: "Node.js" },
];

test("related articles prioritize the same topic, then fall back to the existing order", () => {
  assert.deepEqual(relatedArticles(posts, current).map(post => post.slug), ["new-react", "old-react", "new-node"]);
  assert.deepEqual(relatedArticles([current], current), []);
  assert.deepEqual(relatedArticles(posts, { slug: "none", topic: "CSS" }).map(post => post.slug), ["new-node", "new-react", "current"]);
});
