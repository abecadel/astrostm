export function $<T extends HTMLElement = HTMLElement>(sel: string): T {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`missing element ${sel}`);
  return el;
}

const NIGHT_KEY = "astrostm.night";

/** Red night mode toggle (persisted per device; storage failures are ignored). */
export function initNightMode(): void {
  const apply = (on: boolean) => document.documentElement.classList.toggle("night", on);
  let on = false;
  try { on = localStorage.getItem(NIGHT_KEY) === "1"; } catch { /* private mode */ }
  apply(on);
  document.getElementById("night")?.addEventListener("click", () => {
    on = !on;
    apply(on);
    try { localStorage.setItem(NIGHT_KEY, on ? "1" : "0"); } catch { /* ignore */ }
  });
}

export function logTo(el: HTMLElement) {
  return (msg: string) => {
    const line = `${new Date().toISOString().slice(11, 23)}  ${msg}\n`;
    el.textContent = (line + (el.textContent ?? "")).slice(0, 20000);
  };
}
