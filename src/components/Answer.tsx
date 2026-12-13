// Markdown mínimo para las respuestas del modelo: bloques de código, listas, `código`, **negrita** y citas [n].
// Todo se renderiza como texto de React (nunca HTML), porque la respuesta viene de un modelo.
import type { ReactNode } from "react";

// Conecta las citas [n] con la lista de fragmentos. Sin esto, se muestran como texto.
export type CiteLink = { count: number; active: number | null; onHover: (n: number | null) => void; onSelect: (n: number) => void };

function inline(text: string, key: string, cite?: CiteLink): ReactNode[] {
  return text.split(/(\[[^\]]+\]\([^)\s]+\)|\*\*[^*]+\*\*|`[^`]+`|\[\d+(?:\s*,\s*\d+)*\])/g).map((part, i) => {
    const k = `${key}-${i}`;
    const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (link) {
      // Solo enlaces a la documentación de Next.js; cualquier otra URL queda como texto.
      const href = link[2].startsWith("/docs/") ? `https://nextjs.org${link[2]}` : null;
      const label = inline(link[1], k, cite);
      return href ? (
        <a key={k} href={href} target="_blank" rel="noopener noreferrer" className="underline text-link underline-offset-4 hover:decoration-2">
          {label}
        </a>
      ) : (
        <span key={k}>{label}</span>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 1)
      return (
        <code key={k} className="bg-deep box-decoration-clone px-1 py-0.5 [overflow-wrap:anywhere]">
          {part.slice(1, -1)}
        </code>
      );
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={k}>{inline(part.slice(2, -2), k, cite)}</strong>;
    if (/^\[\d/.test(part))
      return part.match(/\d+/g)!.map((d, j) => {
        const n = Number(d);
        if (!cite || n < 1 || n > cite.count)
          return (
            <span key={`${k}-${j}`} className="font-semibold text-key">
              [{n}]
            </span>
          );
        return (
          <button
            key={`${k}-${j}`}
            type="button"
            aria-label={`Ver el fragmento ${n}`}
            onClick={() => cite.onSelect(n)}
            onPointerEnter={() => cite.onHover(n)}
            onPointerLeave={() => cite.onHover(null)}
            onFocus={() => cite.onHover(n)}
            onBlur={() => cite.onHover(null)}
            className={`px-0.5 font-semibold ${cite.active === n ? "bg-link text-link-ink" : "text-key"}`}
          >
            [{n}]
          </button>
        );
      });
    return part;
  });
}

function prose(block: string, key: string, cite?: CiteLink): ReactNode {
  const lines = block.split("\n").filter((l) => l.trim());
  const item = /^\s*(?:[-*]|\d+\.)\s+/;
  if (lines.length && lines.every((l) => item.test(l))) {
    const ordered = /^\s*\d+\./.test(lines[0]);
    const List = ordered ? "ol" : "ul";
    return (
      <List key={key} className={`space-y-1 pl-5 ${ordered ? "list-decimal" : "list-disc"}`}>
        {lines.map((l, i) => (
          <li key={i}>{inline(l.replace(item, ""), `${key}-${i}`, cite)}</li>
        ))}
      </List>
    );
  }
  return <p key={key}>{inline(lines.join(" "), key, cite)}</p>;
}

export function Answer({ text, cite }: { text: string; cite?: CiteLink }) {
  const parts = text.split(/```[^\n]*\n([\s\S]*?)```/g); // impares = código
  return (
    <div className="max-w-[72ch] space-y-4 leading-relaxed">
      {parts.map((part, i) =>
        i % 2 ? (
          <pre key={i} tabIndex={0} className="overflow-x-auto bg-deep p-4 text-sm leading-6">
            <code>{part.replace(/\n$/, "")}</code>
          </pre>
        ) : (
          part
            .split(/\n\s*\n/)
            .filter((b) => b.trim())
            .map((b, j) => prose(b, `${i}-${j}`, cite))
        ),
      )}
    </div>
  );
}
