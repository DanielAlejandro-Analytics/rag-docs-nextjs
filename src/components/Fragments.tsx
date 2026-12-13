import type { AskChunk } from "@/lib/ask";
import { docPath, docUrl } from "@/lib/doc-path";

type Props = {
  chunks?: AskChunk[];
  cited?: number[];
  running: boolean;
  active: number | null;
  pinned: number | null;
  fresh: boolean;
  onHover: (n: number | null) => void;
  onSelect: (n: number) => void;
};

const DELAYS = [0, 60, 110, 150, 180];

export function Fragments({ chunks, cited, running, active, pinned, fresh, onHover, onSelect }: Props) {
  const top = chunks?.[0]?.score || 1;
  return (
    <aside aria-labelledby="fragmentos" className="panel min-w-0 self-start px-0 lg:sticky lg:top-8">
      <h2 id="fragmentos" className="panel-title ml-3">
        Fragmentos encontrados
      </h2>
      <p className="px-5 text-sm text-muted">
        La respuesta solo puede usar los cinco mejores.{" "}
        {cited &&
          (cited.length ? (
            <>
              En <span className="font-semibold text-key">este color</span>, los que cita.
            </>
          ) : (
            <span className="text-warn">Esta vez no citó ninguno: compruébala con las fuentes.</span>
          ))}
      </p>
      {chunks ? (
        <ol className="mt-3">
          {chunks.map((c, i) => {
            const used = cited?.includes(c.n);
            return (
              <li
                key={c.n}
                id={`fragmento-${c.n}`}
                onPointerEnter={() => onHover(c.n)}
                onPointerLeave={() => onHover(null)}
                style={{ animationDelay: `${DELAYS[i]}ms` }}
                className={`scroll-my-16 px-5 py-3 ${active === c.n ? "row-active" : ""} ${fresh ? "print-line" : ""}`}
              >
                <button type="button" aria-pressed={pinned === c.n} onClick={() => onSelect(c.n)} className="flex w-full items-baseline gap-3 text-left">
                  <span className={`font-semibold ${used ? "text-key" : "text-muted"}`}>[{c.n}]</span>
                  <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{c.heading}</span>
                  {cited && !used && <span className="shrink-0 text-sm text-muted">sin citar</span>}
                </button>
                <p className="mt-1 line-clamp-2 text-sm text-muted" lang="en">
                  {c.excerpt}
                </p>
                <div className="mt-1.5 flex items-center justify-between gap-4 text-sm">
                  <a
                    href={docUrl(c.file)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-w-0 truncate py-0.5 text-link underline underline-offset-4 hover:decoration-2"
                  >
                    {docPath(c.file).split("/").slice(-2).join("/")}
                    <span className="sr-only"> (abre la documentación en otra pestaña)</span>
                  </a>
                  <span className="flex shrink-0 items-center gap-2 text-muted" title="Puntaje BM25: cuánto coincide con la consulta reescrita">
                    <span aria-hidden="true" className="block h-2 w-16 border border-current">
                      <span className="block h-full bg-current" style={{ width: `${(c.score / top) * 100}%` }} />
                    </span>
                    <span className="sr-only">Puntaje </span>
                    {c.score.toLocaleString("es-CL", { minimumFractionDigits: 1 })}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      ) : running ? (
        // Reserva el alto de las cinco filas para que nada salte cuando lleguen.
        <ol aria-hidden="true" className="mt-3">
          {DELAYS.map((d, i) => (
            <li key={d} className="h-[7.4rem] px-5 py-3 text-muted">
              [{i + 1}] buscando
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 px-5">Esta pregunta no llegó a la búsqueda.</p>
      )}
    </aside>
  );
}
