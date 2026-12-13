"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Run } from "./Ask";

export type StepTimes = { rewrite?: number; search?: number; answer?: number };

const seconds = (ms: number) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
const fmt = (ms: number) => (ms < 100 ? `${ms} ms` : seconds(ms));

function Elapsed() {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = setInterval(() => setMs(performance.now() - start), 100);
    return () => clearInterval(timer);
  }, []);
  return <span aria-hidden="true">{seconds(ms)}</span>;
}

const Spinner = () => (
  <span className="spinner">
    <span>{"|\n/\n-\n\\"}</span>
  </span>
);

// Los tres pasos del RAG con su tiempo medido en el servidor. Cada fila cambia cuando el paso ocurre, no antes.
export function Pipeline({ run, totalChunks, model, fresh }: { run: Run; totalChunks: number; model: string; fresh: boolean }) {
  const total = totalChunks.toLocaleString("es-CL");
  const steps: { key: keyof StepTimes; label: string; detail: ReactNode }[] = [
    { key: "rewrite", label: "Reescribir", detail: run.query ?? "pasar la pregunta a términos de la documentación" },
    { key: "search", label: "Buscar", detail: run.chunks ? `${run.chunks.length} de ${total} fragmentos` : `comparar con ${total} fragmentos` },
    { key: "answer", label: "Redactar", detail: run.model ?? model },
  ];
  const current = steps.findIndex((s) => run.ms[s.key] === undefined);

  return (
    <ol className="mt-4 bg-deep px-4 py-3 text-sm">
      {steps.map((s, i) => {
        const ms = run.ms[s.key];
        const done = ms !== undefined;
        const busy = i === current && run.status === "running";
        const failed = i === current && run.status === "error";
        return (
          <li
            key={s.key}
            className={`grid grid-cols-[1.5rem_6.5rem_minmax(0,1fr)_auto] gap-x-2 py-0.5 max-sm:grid-cols-[1.5rem_minmax(0,1fr)_auto] ${done || busy ? "" : "text-muted"}`}
          >
            <span aria-hidden="true" className={failed ? "text-danger" : done || busy ? "text-key" : ""}>
              {done ? "ok" : failed ? "no" : busy ? <Spinner /> : "··"}
            </span>
            <span>{s.label}</span>
            <span
              key={done ? "done" : "wait"}
              className={`[overflow-wrap:anywhere] max-sm:col-start-2 max-sm:row-start-2 ${done ? "" : "text-muted"} ${done && fresh ? "print-line" : ""}`}
            >
              {s.detail}
            </span>
            <span className="text-right text-muted max-sm:col-start-3 max-sm:row-start-1">{done ? fmt(ms) : busy && <Elapsed />}</span>
          </li>
        );
      })}
    </ol>
  );
}
