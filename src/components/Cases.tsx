"use client";

import { useState, type KeyboardEvent } from "react";
import { docPath, docUrl } from "@/lib/doc-path";
import type { EvalCase } from "@/lib/eval-data";
import { Answer } from "./Answer";

const VERDICT = {
  correct: { label: "correcta", className: "text-muted" },
  partial: { label: "parcial", className: "font-semibold text-warn" },
  incorrect: { label: "incorrecta", className: "font-semibold text-danger" },
} as const;
type Filter = "all" | "ok" | "fail";

function Detail({ c }: { c: EvalCase }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-lg leading-snug font-semibold text-balance" lang="en">
          {c.question}
        </p>
        <p className="mt-2 text-muted">
          Respuesta <span className={VERDICT[c.correctness].className}>{VERDICT[c.correctness].label}</span>. {c.citesOk} de {c.cites} citas respaldan lo que afirma.
        </p>
      </div>
      <div>
        <h3 className="font-semibold">Qué dijo el juez</h3>
        <p className="mt-1 max-w-[72ch] text-muted" lang="en">
          {c.reason}
        </p>
      </div>
      <div>
        <h3 className="mb-1 font-semibold">Respuesta generada</h3>
        <div lang="en">
          <Answer text={c.answer} />
        </div>
      </div>
      <div>
        <h3 className="font-semibold">Consulta reescrita</h3>
        <p className="mt-2 bg-deep px-4 py-3 text-sm [overflow-wrap:anywhere]" lang="en">
          {c.query}
        </p>
      </div>
      <div>
        <h3 className="font-semibold">Fragmentos encontrados</h3>
        <p className="mt-1 text-sm text-muted">
          {c.rank >= 1 && c.rank <= 5 ? `El de referencia salió en el puesto ${c.rank}.` : "El de referencia no salió entre los cinco primeros."}
        </p>
        <ol className="mt-2 space-y-1 text-sm">
          {c.retrieved.map((id, i) => {
            const [file, anchor] = id.split("#");
            return (
              <li key={id} className="flex items-baseline gap-3">
                <span className={i + 1 === c.rank ? "font-semibold text-key" : "text-muted"}>[{i + 1}]</span>
                <a
                  href={docUrl(file)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-w-0 py-0.5 text-link underline underline-offset-4 [overflow-wrap:anywhere] hover:decoration-2"
                >
                  {docPath(file)}
                  {anchor && `#${anchor}`}
                </a>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

export function Cases({ cases }: { cases: EvalCase[] }) {
  const ok = cases.filter((c) => c.correctness === "correct");
  const failed = cases.filter((c) => c.correctness !== "correct");
  const lists: Record<Filter, EvalCase[]> = { all: cases, ok, fail: failed };
  const [filter, setFilter] = useState<Filter>("all");
  // Abre en la primera falla: es lo que más dice del sistema.
  const [selected, setSelected] = useState((failed[0] ?? cases[0]).id);
  const [open, setOpen] = useState(false); // solo se ve en móvil, donde el detalle va dentro de la lista
  const shown = lists[filter];
  const current = shown.find((c) => c.id === selected) ?? shown[0];
  const tabs: [Filter, string][] = [
    ["all", `Todas (${cases.length})`],
    ["ok", `Correctas (${ok.length})`],
    ["fail", `Con fallas (${failed.length})`],
  ];

  function onKeyDown(e: KeyboardEvent<HTMLUListElement>) {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const button = (e.target as HTMLElement).closest<HTMLElement>("[data-case]");
    if (!step || !button) return;
    e.preventDefault();
    const next = shown[shown.findIndex((c) => c.id === button.dataset.case) + step];
    if (!next) return;
    e.currentTarget.querySelector<HTMLElement>(`[data-case="${next.id}"]`)?.focus();
    setSelected(next.id);
  }

  return (
    <section aria-labelledby="casos-titulo" id="casos" className="panel scroll-mt-8">
      <h2 id="casos-titulo" className="panel-title">
        Las {cases.length} preguntas
      </h2>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
        <p className="max-w-[72ch] text-sm text-muted">Están en inglés, el idioma de la documentación. Elige una para ver la respuesta y el veredicto.</p>
        <div role="group" aria-label="Filtrar preguntas" className="-mx-3 flex flex-wrap">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => {
                setFilter(key);
                setOpen(false);
              }}
              className={`row px-3 py-1.5 text-sm ${filter === key ? "row-active" : "text-link"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 lg:grid lg:h-[44rem] lg:max-h-[80dvh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <ul onKeyDown={onKeyDown} className="-mx-5 lg:mr-0 lg:overflow-y-auto lg:overscroll-contain lg:border-r lg:border-line">
          {shown.map((c) => {
            const on = c.id === current.id;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  data-case={c.id}
                  aria-current={on}
                  onClick={() => {
                    setOpen(on ? !open : true);
                    setSelected(c.id);
                  }}
                  className={`row grid w-full grid-cols-[minmax(0,1fr)_auto] items-baseline gap-4 px-5 py-1.5 text-left text-sm focus-visible:-outline-offset-2 ${
                    on ? (open ? "row-active" : "row-active-lg") : ""
                  }`}
                >
                  <span className="lg:truncate" lang="en">
                    {c.question}
                  </span>
                  <span className={VERDICT[c.correctness].className}>{VERDICT[c.correctness].label}</span>
                </button>
                {on && open && (
                  <div className="border-b border-line px-5 py-5 lg:hidden">
                    <Detail c={c} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <div
          key={current.id}
          tabIndex={0}
          role="region"
          aria-label="Detalle de la pregunta"
          className="hidden overflow-y-auto overscroll-contain px-8 py-2 focus-visible:-outline-offset-2 lg:block"
        >
          <Detail c={current} />
        </div>
      </div>
    </section>
  );
}
