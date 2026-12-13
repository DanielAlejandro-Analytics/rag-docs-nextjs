// Lógica del servidor para /api/ask: carga el corpus una vez, limita por visitante y arma la respuesta.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { buildIndex, search, type Chunk } from "./bm25.ts";
import { modelOf } from "./llm.ts";
import { answerQuestion, rewriteQuery } from "./rag.ts";

export const DAILY_LIMIT = 5;
export const GLOBAL_DAILY_LIMIT = 150; // tope total, para que nadie con muchas IPs agote la cuota gratuita
export const MAX_QUESTION = 500;

let cached: { index: ReturnType<typeof buildIndex>; nextVersion: string } | undefined;
function corpus() {
  if (!cached) {
    const { nextVersion, chunks } = JSON.parse(readFileSync(join(process.cwd(), "data/corpus.json"), "utf8")) as {
      nextVersion: string;
      chunks: Chunk[];
    };
    cached = { index: buildIndex(chunks), nextVersion };
  }
  return cached;
}

// Contador en memoria por instancia; se reinicia con cada arranque en frío y no se comparte entre
// instancias. Basta para un demo: el plan gratuito de Gemini no cobra. Pasar a Redis/KV si hay abuso real.
const usage = new Map<string, { day: string; count: number }>();
let total = { day: "", count: 0 };
export function takeQuota(visitor: string): { ok: boolean; remaining: number; reason?: "visitor" | "global" } {
  const day = new Date().toISOString().slice(0, 10);
  if (total.day !== day) {
    total = { day, count: 0 };
    usage.clear(); // los contadores de días anteriores ya no sirven
  }
  const count = usage.get(visitor)?.count ?? 0;
  if (count >= DAILY_LIMIT) return { ok: false, remaining: 0, reason: "visitor" };
  if (total.count >= GLOBAL_DAILY_LIMIT) return { ok: false, remaining: DAILY_LIMIT - count, reason: "global" };
  usage.set(visitor, { day, count: count + 1 });
  total.count++;
  return { ok: true, remaining: DAILY_LIMIT - count - 1 };
}

export type AskChunk = { n: number; file: string; heading: string; score: number; excerpt: string };

// Primeras líneas del fragmento como texto plano: sin bloques de código, etiquetas, enlaces ni marcas de Markdown.
export const excerptOf = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[#*`>[\]]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 220);

// Cada paso se emite cuando termina de verdad, con su duración, para que la página muestre el avance real.
export type AskEvent =
  | { type: "quota"; remaining: number }
  | { type: "rewrite"; query: string; ms: number }
  | { type: "search"; chunks: AskChunk[]; ms: number }
  | { type: "answer"; answer: string; cited: number[]; model: string; ms: number }
  | { type: "error"; error: string };

export async function* askSteps(question: string): AsyncGenerator<AskEvent> {
  const { index } = corpus();
  let start = performance.now();
  const lap = () => {
    const now = performance.now();
    const ms = Math.round(now - start);
    start = now;
    return ms;
  };

  const query = await rewriteQuery(question);
  yield { type: "rewrite", query, ms: lap() };

  const hits = search(index, query, 5);
  const chunks = hits.map((h, i) => ({
    n: i + 1,
    file: h.chunk.file,
    heading: h.chunk.heading,
    score: Math.round(h.score * 10) / 10,
    excerpt: excerptOf(h.chunk.text),
  }));
  yield { type: "search", chunks, ms: lap() };

  const { answer, cited } = await answerQuestion(question, hits.map((h) => h.chunk));
  yield { type: "answer", answer, cited, model: modelOf("gemini"), ms: lap() };
}
