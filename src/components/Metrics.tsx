import Link from "next/link";
import { evalData, fmtDate, pct } from "@/lib/eval-data";

// Barra de 40 celdas. `parts` son tramos consecutivos de 0 a 1; lo que sobra queda vacío.
export function Meter({ parts }: { parts: { ratio: number; color: string }[] }) {
  const stops = parts.map((p, i) => {
    const start = parts.slice(0, i).reduce((sum, q) => sum + q.ratio, 0);
    return `${p.color} ${start * 100}% ${(start + p.ratio) * 100}%`;
  });
  return <span aria-hidden="true" className="meter block" style={{ background: `linear-gradient(90deg, ${stops.join(", ")}, var(--deep) 0)` }} />;
}

const KEY = "var(--key)";

export function Metrics({ linkToCases = false }: { linkToCases?: boolean }) {
  const { summary, recall5, questions } = evalData;
  const rows = [
    {
      label: "Respuestas correctas",
      value: pct(summary.accuracy),
      note: `Cada celda es una pregunta: ${summary.correct} correctas, ${summary.partial} parciales y ${summary.incorrect} incorrectas. Una parcial vale medio punto.`,
      parts: [
        { ratio: summary.correct / questions, color: KEY },
        { ratio: summary.partial / questions, color: "var(--warn)" },
        { ratio: summary.incorrect / questions, color: "var(--danger)" },
      ],
    },
    {
      label: "Citas que respaldan lo dicho",
      value: pct(summary.citationPrecision),
      note: "Según el modelo que hace de juez.",
      parts: [{ ratio: summary.citationPrecision, color: KEY }],
    },
    {
      label: "Encuentra el fragmento, en inglés",
      value: pct(recall5.en),
      note: "Recall@5: el fragmento correcto está entre los cinco primeros.",
      parts: [{ ratio: recall5.en, color: KEY }],
    },
    {
      label: "Encuentra el fragmento, en español",
      value: pct(recall5.es),
      note: "Las mismas preguntas, traducidas.",
      parts: [{ ratio: recall5.es, color: KEY }],
    },
  ];
  return (
    <section aria-labelledby="eval" className="panel">
      <h2 id="eval" className="panel-title">
        Qué tan bien responde
      </h2>
      <p className="max-w-[72ch] text-sm text-muted">
        Medido con {questions} preguntas el {fmtDate(evalData.date)}. Responde {evalData.model} y juzga {evalData.judge}, de otra familia para
        reducir el sesgo; aun así, un juez automático puede equivocarse. Las respuestas en español no se midieron.
      </p>
      <dl className={`mt-5 grid gap-x-12 gap-y-6 ${linkToCases ? "lg:grid-cols-2" : ""}`}>
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4">
            <dt>{r.label}</dt>
            <dd className="text-lg font-semibold text-key">{r.value}</dd>
            <dd className="col-span-2 mt-1">
              <Meter parts={r.parts} />
              <span className="mt-1.5 block text-sm text-muted">{r.note}</span>
            </dd>
          </div>
        ))}
      </dl>
      {linkToCases && (
        <Link href="/resultados#casos" className="mt-6 inline-block py-1 text-link underline underline-offset-4 hover:decoration-2">
          Ver las {questions} preguntas, también las que fallaron
        </Link>
      )}
    </section>
  );
}
