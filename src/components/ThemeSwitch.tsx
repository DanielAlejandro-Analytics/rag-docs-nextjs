"use client";

import { useSyncExternalStore } from "react";

const THEMES = ["azul", "ambar", "papel"] as const;
const LABEL: Record<string, string> = { azul: "azul", ambar: "ámbar", papel: "papel" };

// El tema vive en <html data-theme>; el script del layout lo aplica antes de pintar.
const read = () => document.documentElement.dataset.theme ?? "azul";
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribe, read, () => "azul");
  const next = THEMES[(THEMES.indexOf(theme as (typeof THEMES)[number]) + 1) % THEMES.length];
  return (
    <button
      type="button"
      onClick={() => {
        document.documentElement.dataset.theme = next;
        try {
          localStorage.setItem("theme", next);
        } catch {
          // sin almacenamiento, el tema dura lo que dure la visita
        }
      }}
      className="-mx-2 px-2 py-2 underline underline-offset-4 hover:bg-bar-ink hover:text-bar focus-visible:outline-bar-ink"
    >
      Tema: {LABEL[theme]}
    </button>
  );
}
