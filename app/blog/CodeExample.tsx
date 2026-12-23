import "server-only";
import { codeTokenNodes, highlightExample } from "@/lib/code-example.mjs";

export default async function CodeExample({ source }: { source: string }) {
  const { label, tokens } = await highlightExample(source);

  return (
    <figure className="code-editor">
      <figcaption className="code-editor-label">{label}</figcaption>
      <pre tabIndex={0} aria-label={`${label} code example`}>
        <code>{codeTokenNodes(tokens)}</code>
      </pre>
    </figure>
  );
}
