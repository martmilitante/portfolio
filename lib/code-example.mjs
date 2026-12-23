import { createElement } from "react";

export const codeTheme = "dark-plus";

const labels = {
  html: "HTML",
  typescript: "TypeScript",
  javascript: "JavaScript",
  json: "JSON",
  css: "CSS",
  sql: "SQL",
  bash: "Shell",
  python: "Python",
  text: "Plain text",
};

/** @typedef {keyof typeof labels} ExampleLanguage */
/** @typedef {{content: string, color?: string}} CodeToken */

/** Recognize only strong syntax signals. Descriptions and test scenarios remain plain text.
 * @param {string} source
 * @returns {ExampleLanguage}
 */
export function detectExampleLanguage(source) {
  const code = source.trim();
  if (!code || /^(?:test scenario|scenario|steps?|expected(?: result)?):/i.test(code) || /^\d+\.\s/.test(code)) return "text";
  if (/^(?:<!doctype\s+html\b|<!--|<(?:html|head|body|div|section|main|script|form|dialog|button|input|p|a|span|label|meta|style|h[1-6])(?:\s|>|\/))/i.test(code)) return "html";
  if (/^[{[]/.test(code)) {
    try {
      JSON.parse(code);
      return "json";
    } catch {}
  }
  if (/^(?:@(?:media|supports|keyframes)\b|[:.#][\w-]+\s*\{)/.test(code) && /[\w-]+\s*:[^{};]+[;}]/.test(code)) return "css";
  if (/^(?:select\s+[\s\S]+?\s+from\s+|create\s+(?:table|index)\b|insert\s+into\b|update\s+\w+\s+set\b|delete\s+from\b|with\s+\w+\s+as\s*\()/i.test(code)) return "sql";
  if (/^(?:#!\/[^\n]*(?:bash|sh)|(?:npm|pnpm|yarn|npx)\s+(?:install|add|run|test|exec|build|ci|dlx)\b|git\s+(?:clone|status|add|commit|checkout|switch|push|pull)\b|docker\s+(?:compose|build|run)\b)/.test(code)) return "bash";
  if (/^(?:async\s+def\s+\w+\s*\(|def\s+\w+\s*\(|from\s+[\w.]+\s+import\s+\w+)/.test(code)) return "python";
  if (/^(?:export\s+)?(?:type\s+\w+\s*=|interface\s+\w+\s*\{)/m.test(code) || /\b(?:const|let|var)\s+\w+\s*:\s*[\w<{[]/.test(code) || /\b(?:function|async\s+function)\s+\w+\s*\([^\n)]*\b\w+\s*:\s*\w+/.test(code)) return "typescript";
  if (/^(?:(?:export\s+)?(?:async\s+)?function\s+\w+\s*\(|(?:const|let|var)\s+\w+\s*=|(?:import|export)\s+(?:\{|\*)|use(?:Effect|Memo|Callback|State)\(|(?:console|document|window)\.[\w.]+\s*\(|(?:await\s+)?fetch\s*\()/m.test(code)) return "javascript";
  return "text";
}

/**
 * Restore exact original line separators and validate every token. A grammar
 * that changes the example's source must fall back to its original text.
 * @param {string} source
 * @param {ReadonlyArray<ReadonlyArray<{content: string, color?: string}>>} lines
 * @returns {CodeToken[] | null}
 */
export function preserveSourceTokens(source, lines) {
  const parts = source.split(/(\r\n|\r|\n)/);
  const originalLines = parts.filter((_, index) => index % 2 === 0);
  // Some grammars omit an empty trailing line.
  const tokenLines = [...lines];
  if (tokenLines.length === originalLines.length - 1 && originalLines[originalLines.length - 1] === "") tokenLines.push([]);
  if (tokenLines.length !== originalLines.length) return null;
  /** @type {CodeToken[]} */
  const tokens = [];
  tokenLines.forEach((line, index) => {
    line.forEach(token => tokens.push({
      content: token.content,
      color: /^#[\da-f]{6}$/i.test(token.color ?? "") ? token.color : undefined,
    }));
    const separator = parts[index * 2 + 1];
    if (separator) tokens.push({ content: separator });
  });
  return tokens.map(token => token.content).join("") === source ? tokens : null;
}

/** @param {string} source */
export async function highlightExample(source) {
  const language = detectExampleLanguage(source);
  const fallback = { language, label: labels[language], tokens: [{ content: source }], highlighted: false };
  // Bounded server highlighting, while long and unrecognized snippets remain readable.
  if (language === "text" || source.length > 16000) return fallback;
  try {
    const { codeToTokens } = await import("shiki");
    const result = await codeToTokens(source, { lang: language, theme: codeTheme });
    const tokens = preserveSourceTokens(source, result.tokens);
    return tokens ? { language, label: labels[language], tokens, highlighted: true } : fallback;
  } catch {
    return fallback;
  }
}

/** Render database strings as React text children only, never as HTML.
 * @param {CodeToken[]} tokens
 */
export function codeTokenNodes(tokens) {
  return tokens.map((token, index) =>
    /^#[\da-f]{6}$/i.test(token.color ?? "")
      ? createElement("span", { key: index, style: { color: token.color } }, token.content)
      : token.content
  );
}
