import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import { Nav } from "@/components/Nav";
import { ThemeSwitch } from "@/components/ThemeSwitch";
import { evalData } from "@/lib/eval-data";
import "./globals.css";

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "RAG sobre la documentación de Next.js",
  description: "Buscador RAG sobre la documentación de Next.js, con evaluación medible.",
};

export const viewport: Viewport = { themeColor: "#11206b" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  const system = [
    `Next.js ${evalData.nextVersion}`,
    `${evalData.chunks.toLocaleString("es-CL")} fragmentos`,
    "BM25 + reescritura",
    evalData.model,
  ];
  return (
    <html lang="es" data-theme="azul" suppressHydrationWarning className={`${plexMono.variable} h-full antialiased`}>
      <head>
        {/* Aplica el tema guardado antes de pintar, para que no parpadee. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");if(t==="ambar"||t==="papel")document.documentElement.dataset.theme=t}catch(e){}`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <header className="bg-bar text-bar-ink">
          <div className="mx-auto flex max-w-[100rem] flex-wrap items-stretch justify-between gap-x-6 px-4 sm:px-6">
            <p className="flex items-center py-2.5 font-semibold whitespace-nowrap">RAG · Docs de Next.js</p>
            <Nav />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[100rem] flex-1 px-4 py-8 sm:px-6 lg:py-10">{children}</main>
        <footer className="bg-bar text-sm text-bar-ink lg:sticky lg:bottom-0 lg:z-10">
          <div className="mx-auto flex max-w-[100rem] flex-wrap items-center justify-between gap-x-6 px-4 sm:px-6">
            <ul aria-label="Estado del índice" className="flex flex-wrap gap-x-6 py-2">
              {system.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <ThemeSwitch />
          </div>
        </footer>
      </body>
    </html>
  );
}
