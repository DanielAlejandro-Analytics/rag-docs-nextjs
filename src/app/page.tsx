import { Ask, type Run } from "@/components/Ask";
import { Metrics } from "@/components/Metrics";
import { DAILY_LIMIT, MAX_QUESTION } from "@/lib/ask";
import { evalData, fmtDate } from "@/lib/eval-data";
import recorded from "../../data/example-run.json";

const { date, ...run } = recorded;
const example: Run = { id: 0, status: "done", ...run };

export default function Home() {
  return (
    <>
      <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">Pregúntale a la documentación de Next.js</h1>
      <p className="mt-3 mb-10 max-w-[72ch] text-muted">
        Busca entre {evalData.chunks.toLocaleString("es-CL")} fragmentos de la documentación oficial y responde solo con lo que encuentra. Cada cita te lleva a
        su fuente.
      </p>
      <Ask
        dailyLimit={DAILY_LIMIT}
        maxLength={MAX_QUESTION}
        totalChunks={evalData.chunks}
        model={evalData.model}
        example={example}
        exampleDate={fmtDate(`${date}T12:00:00Z`)}
      />
      <div className="mt-14">
        <Metrics linkToCases />
      </div>
    </>
  );
}
