"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from "react";
import type { AskChunk, AskEvent } from "@/lib/ask";
import { Answer } from "./Answer";
import { Fragments } from "./Fragments";
import { Pipeline, type StepTimes } from "./Pipeline";

const EXAMPLES = [
  "¿Cómo revalido datos en caché después de una mutación?",
  "¿Cuándo usar Server Components frente a Client Components?",
  "¿Cómo manejo errores con error.tsx y not-found.tsx?",
  "¿Qué pasó con el middleware en Next.js 16?",
];

export type Run = {
  id: number;
  question: string;
  status: "running" | "done" | "error";
  ms: StepTimes;
  query?: string;
  chunks?: AskChunk[];
  answer?: string;
  cited?: number[];
  model?: string;
  error?: string;
};

type Props = { dailyLimit: number; maxLength: number; totalChunks: number; model: string; example: Run; exampleDate: string };

// Lo que oye un lector de pantalla: solo el cambio de etapa, no la respuesta entera.
function announce(run: Run) {
  if (run.status === "error") return "";
  if (run.status === "done") return "Respuesta lista.";
  if (run.chunks) return "Redactando la respuesta.";
  return run.query ? "Buscando fragmentos." : "Reescribiendo la consulta.";
}

const linkButton = "py-1 text-link underline underline-offset-4 hover:decoration-2";

export function Ask({ dailyLimit, maxLength, totalChunks, model, example, exampleDate }: Props) {
  const [question, setQuestion] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [selected, setSelected] = useState(0);
  // null hasta la primera respuesta: el conteo real lo lleva el servidor.
  const [remaining, setRemaining] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  const recall = useRef(0); // posición al recorrer el historial con ↑ y ↓

  const run = runs.find((r) => r.id === selected) ?? example;
  const isExample = run === example;
  const running = runs.some((r) => r.status === "running");
  const exhausted = remaining === 0;
  const blocked = running || exhausted;
  const active = hovered ?? pinned;
  const visited = runs.filter((r) => r.status !== "error" || r.id === run.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest("input, textarea, [contenteditable]")) return;
      e.preventDefault();
      input.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  function show(id: number) {
    setSelected(id);
    setPinned(null);
    setHovered(null);
  }

  async function send(q: string) {
    const text = q.trim();
    if (text.length < 3 || blocked) return;
    const id = runs.length + 1;
    const patch = (change: Partial<Run>) =>
      setRuns((all) => all.map((r) => (r.id === id ? { ...r, ...change, ms: { ...r.ms, ...change.ms } } : r)));

    setRuns((all) => [...all, { id, question: text, status: "running", ms: {} }]);
    show(id);
    setQuestion("");
    recall.current = 0;
    const controller = new AbortController();
    abort.current = controller;

    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: text }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = await res.json();
        if (typeof data.remaining === "number") setRemaining(data.remaining);
        patch({ status: "error", error: data.error });
        return;
      }
      // Una línea JSON por paso; un trozo de red puede traer media línea o varias.
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let finished = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const e = JSON.parse(line) as AskEvent;
          if (e.type === "quota") setRemaining(e.remaining);
          else if (e.type === "rewrite") patch({ query: e.query, ms: { rewrite: e.ms } });
          else if (e.type === "search") patch({ chunks: e.chunks, ms: { search: e.ms } });
          else {
            finished = true;
            if (e.type === "answer") patch({ status: "done", answer: e.answer, cited: e.cited, model: e.model, ms: { answer: e.ms } });
            else patch({ status: "error", error: e.error });
          }
        }
      }
      if (!finished) patch({ status: "error", error: "La conexión se cortó antes de terminar. Vuelve a intentarlo." });
    } catch {
      patch({
        status: "error",
        error: controller.signal.aborted ? "Cancelaste la pregunta." : "No hubo conexión con el servidor. Revisa tu red y vuelve a intentarlo.",
      });
    }
  }

  function onPromptKey(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    // isComposing: with an IME (Japanese, Chinese) Enter confirms characters, it must not send.
    if (e.nativeEvent.isComposing) return;
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(question);
    } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && runs.length && (!question || recall.current)) {
      e.preventDefault();
      recall.current = Math.min(Math.max(recall.current + (e.key === "ArrowUp" ? 1 : -1), 0), runs.length);
      setQuestion(recall.current ? runs[runs.length - recall.current].question : "");
    }
  }

  function select(n: number) {
    const next = pinned === n ? null : n;
    setPinned(next);
    if (next)
      document.getElementById(`fragmento-${n}`)?.scrollIntoView({
        block: "nearest",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  }

  const quota =
    remaining === null
      ? `Hasta ${dailyLimit} preguntas por día`
      : exhausted
        ? "Ya usaste tus preguntas de hoy. Vuelve mañana."
        : `Quedan ${remaining} de ${dailyLimit} preguntas hoy`;

  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
      <div className="min-w-0">
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            send(question);
          }}
          className="panel"
        >
          <h2 className="panel-title">
            <label htmlFor="q">Tu pregunta</label>
          </h2>
          <div className="flex gap-3">
            <span aria-hidden="true" className="font-semibold text-key">
              &gt;
            </span>
            <textarea
              ref={input}
              id="q"
              value={question}
              onChange={(e) => {
                recall.current = 0;
                setQuestion(e.target.value);
              }}
              onKeyDown={onPromptKey}
              maxLength={maxLength}
              enterKeyHint="send"
              placeholder="Escribe tu duda sobre Next.js 16, en español o inglés"
              className="prompt-input w-full resize-none bg-transparent text-base placeholder:text-muted focus:outline-none"
            />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <p className="text-sm text-muted">
              {quota}
              <span className="hidden pointer-fine:inline">
                {" · "}
                <kbd className="text-text">/</kbd> para escribir
                {runs.length > 0 && (
                  <>
                    {" · "}
                    <kbd className="text-text">↑</kbd> repite la anterior
                  </>
                )}
              </span>
            </p>
            {/* aria-disabled en vez de disabled: así no se pierde el foco del teclado al enviar. */}
            <button type="submit" aria-disabled={blocked || question.trim().length < 3} className="btn mr-2 mb-1.5">
              Preguntar
            </button>
          </div>
        </form>

        <ul aria-label="Preguntas de ejemplo" className={`mt-4 grid sm:grid-cols-2 sm:gap-x-4 ${runs.length ? "max-lg:hidden" : ""}`}>
          {EXAMPLES.map((ex) => (
            <li key={ex}>
              <button
                type="button"
                onClick={() => send(ex)}
                aria-disabled={blocked}
                className="row h-full w-full px-3 py-2 text-left text-sm text-link aria-disabled:cursor-default aria-disabled:text-muted"
              >
                {ex}
              </button>
            </li>
          ))}
        </ul>

        <section aria-labelledby="respuesta" className="panel mt-8">
          <h2 id="respuesta" className="panel-title">
            {isExample ? "Respuesta de ejemplo" : "Respuesta"}
          </h2>
          <p role="status" className="sr-only">
            {isExample ? "" : announce(run)}
          </p>
          <p className="text-lg leading-snug font-semibold text-balance [overflow-wrap:anywhere]">{run.question}</p>
          {isExample && (
            <p className="mt-1 text-sm text-muted">Corrida real guardada el {exampleDate}. Haz tu pregunta y verás estos pasos en vivo.</p>
          )}

          {/* Si se rechazó antes de empezar (límite diario, sin red), ningún paso corrió. */}
          {(run.status !== "error" || run.ms.rewrite !== undefined) && <Pipeline run={run} totalChunks={totalChunks} model={model} fresh={!isExample} />}

          {run.status === "running" && (
            <button type="button" onClick={() => abort.current?.abort()} className={`${linkButton} mt-4 text-sm`}>
              Cancelar
            </button>
          )}
          {run.status === "error" && (
            <div className="mt-5">
              <p role="alert" className="text-danger">
                {run.error}
              </p>
              {!exhausted && (
                <button type="button" onClick={() => send(run.question)} aria-disabled={running} className={`${linkButton} mt-2`}>
                  Volver a preguntar
                </button>
              )}
            </div>
          )}
          {run.answer && (
            <div key={run.id} className={`mt-5 ${isExample ? "" : "print-block"}`}>
              <Answer text={run.answer} cite={{ count: run.chunks?.length ?? 0, active, onHover: setHovered, onSelect: select }} />
            </div>
          )}
        </section>

        {visited.length > 1 && (
          <section aria-labelledby="historial" className="mt-8">
            <h2 id="historial" className="px-3 font-semibold">
              Preguntas de esta visita
            </h2>
            <ol className="mt-2">
              {visited.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    aria-current={r.id === run.id}
                    onClick={() => show(r.id)}
                    className={`row w-full truncate px-3 py-1.5 text-left text-sm ${r.id === run.id ? "row-active" : "text-link"}`}
                  >
                    {r.question}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      <Fragments
        chunks={run.chunks}
        cited={run.cited}
        running={run.status === "running"}
        active={active}
        pinned={pinned}
        fresh={!isExample}
        onHover={setHovered}
        onSelect={select}
      />
    </div>
  );
}
