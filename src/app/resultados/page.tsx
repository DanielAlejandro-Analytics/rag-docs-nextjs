import type { Metadata } from "next";
import { Cases } from "@/components/Cases";
import { Meter, Metrics } from "@/components/Metrics";
import { evalData, pct } from "@/lib/eval-data";

export const metadata: Metadata = { title: "Resultados del eval · RAG sobre la documentación de Next.js" };

const METHOD = {
  bm25: "BM25 con la pregunta tal cual",
  "bm25+rewrite": "BM25 + reescritura con Gemini",
  "rrf(bm25, bm25+rewrite)": "Fusión RRF de ambas",
} as Record<string, string>;

const LANGS = [
  ["en", "Preguntas en inglés"],
  ["es", "Preguntas en español"],
] as const;

export default function Resultados() {
  const { baseline, summary, retrievalRuns } = evalData;
  return (
    <>
      <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
        Responde bien {summary.correct} de {evalData.questions} preguntas
      </h1>
      <p className="mt-3 mb-10 max-w-[72ch] text-muted">
        Cada pregunta tiene una respuesta de referencia. Aquí están los números, los métodos comparados y todos los casos, incluidos los que fallaron.
      </p>

      <div className="grid grid-cols-1 gap-x-8 gap-y-12 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
        <Metrics />

        <section aria-labelledby="busqueda" className="panel">
          <h2 id="busqueda" className="panel-title">
            Qué método encuentra mejor el fragmento
          </h2>
          <div tabIndex={0} role="region" aria-labelledby="busqueda" className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[44rem] text-sm">
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="py-2 text-left font-normal">
                    Método
                  </th>
                  <th scope="col" colSpan={2} className="py-2 pl-6 text-left font-normal">
                    Recall@5
                  </th>
                  {["Recall@1", "Recall@10", "MRR@10"].map((h) => (
                    <th key={h} scope="col" className="py-2 pl-6 text-right font-normal">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              {LANGS.map(([lang, label]) => (
                <tbody key={lang}>
                  <tr>
                    <th scope="rowgroup" colSpan={6} className="border-t border-line pt-4 pb-1 text-left font-semibold">
                      {label}
                    </th>
                  </tr>
                  {retrievalRuns
                    .filter((r) => r.lang === lang)
                    .map((r) => {
                      const used = r.method === "bm25+rewrite";
                      return (
                        <tr key={r.method} className={used ? "font-semibold text-key" : ""}>
                          <th scope="row" className={`py-2 text-left ${used ? "" : "font-normal"}`}>
                            {METHOD[r.method] ?? r.method}
                            {used && " (en uso)"}
                          </th>
                          <td className="w-40 py-2 pl-6">
                            <Meter parts={[{ ratio: r.recall["recall@5"], color: used ? "var(--key)" : "var(--line)" }]} />
                          </td>
                          <td className="py-2 pl-3 text-right whitespace-nowrap">{pct(r.recall["recall@5"])}</td>
                          <td className="py-2 pl-6 text-right whitespace-nowrap">{pct(r.recall["recall@1"])}</td>
                          <td className="py-2 pl-6 text-right whitespace-nowrap">{pct(r.recall["recall@10"])}</td>
                          <td className="py-2 pl-6 text-right whitespace-nowrap">{pct(r.mrr)}</td>
                        </tr>
                      );
                    })}
                </tbody>
              ))}
            </table>
          </div>
          <p className="mt-4 max-w-[72ch] text-sm text-muted">
            La fusión mejora el inglés pero empeora el español: la pregunta original en español solo agrega ruido a una búsqueda por palabras sobre documentación en
            inglés.
          </p>
        </section>
      </div>

      <div className="mt-12">
        <Cases cases={evalData.cases} />
      </div>

      <section aria-labelledby="aprendido" className="panel mt-12">
        <h2 id="aprendido" className="panel-title">
          Qué se aprendió
        </h2>
        <dl className="grid gap-x-12 gap-y-6 lg:grid-cols-2 [&_dd]:mt-1 [&_dd]:max-w-[72ch] [&_dd]:text-muted [&_dt]:font-semibold">
          <div>
            <dt>Reescribir la consulta funciona</dt>
            <dd>
              El puntaje de respuestas correctas subió de {pct(baseline.accuracy)} a {pct(summary.accuracy)} y las incorrectas bajaron de {baseline.incorrect} a{" "}
              {summary.incorrect}.
            </dd>
          </div>
          <div>
            <dt>Cuando no encuentra, no inventa</dt>
            <dd>
              Sin reescritura, todas las respuestas incorrectas fueron casos donde la búsqueda no trajo el fragmento correcto, y en todos el modelo dijo que no tenía la
              información.
            </dd>
          </div>
          <div>
            <dt>Reescribir también tiene un riesgo</dt>
            <dd>
              En la pregunta sobre cuánto dura fresca una función en caché, el modelo agregó vocabulario de versiones antiguas (
              <code className="text-text">unstable_cache</code>) y la búsqueda se fue al modelo de caché anterior.
            </dd>
          </div>
          <div>
            <dt>Las referencias tienen límites</dt>
            <dd>
              Algunas respuestas usan un fragmento válido que no estaba en la lista, así que el recall real puede ser algo mayor. No se ajustaron referencias después de
              ver los resultados.
            </dd>
          </div>
        </dl>
      </section>
    </>
  );
}
