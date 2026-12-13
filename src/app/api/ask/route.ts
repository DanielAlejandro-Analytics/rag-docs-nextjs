import { askSteps, MAX_QUESTION, takeQuota, type AskEvent } from "@/lib/ask";
import { QuotaError } from "@/lib/llm";

export async function POST(request: Request) {
  let question: unknown;
  try {
    const raw = await request.text();
    if (raw.length > MAX_QUESTION * 4) return Response.json({ error: "Petición demasiado grande." }, { status: 413 });
    ({ question } = JSON.parse(raw));
  } catch {
    return Response.json({ error: "Petición inválida." }, { status: 400 });
  }
  if (typeof question !== "string" || question.trim().length < 3 || question.length > MAX_QUESTION) {
    return Response.json({ error: `Escribe una pregunta de 3 a ${MAX_QUESTION} caracteres.` }, { status: 400 });
  }

  // En Vercel, el primer valor de x-forwarded-for es la IP del visitante.
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const quota = takeQuota(visitor);
  if (!quota.ok) {
    const error =
      quota.reason === "global"
        ? "El demo llegó a su límite de preguntas de hoy. Vuelve mañana."
        : "Llegaste al límite de preguntas de hoy. Vuelve mañana.";
    return Response.json({ error, remaining: quota.remaining }, { status: 429 });
  }

  // Una línea JSON por paso (NDJSON). El estado HTTP ya salió con 200, así que los fallos viajan como un evento más.
  const text = question.trim();
  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      let open = true;
      const send = (event: AskEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          open = false; // el visitante cerró la página
        }
      };
      send({ type: "quota", remaining: quota.remaining });
      try {
        for await (const event of askSteps(text)) {
          send(event);
          if (!open) break; // sin visitante no se gasta cuota en la respuesta
        }
      } catch (e) {
        if (!(e instanceof QuotaError)) console.error(e);
        send({
          type: "error",
          error:
            e instanceof QuotaError
              ? "Se agotó la cuota gratuita del modelo por ahora. Intenta más tarde."
              : "No se pudo generar la respuesta. Vuelve a intentarlo.",
        });
      }
      if (open) controller.close();
    },
  });
  return new Response(body, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store, no-transform", "x-accel-buffering": "no" },
  });
}
