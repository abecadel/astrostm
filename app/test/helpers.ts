import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Load a page's <body> markup (without its module script) into the jsdom document. */
export function loadPage(relPath: string): void {
  const html = readFileSync(resolve(__dirname, "..", relPath), "utf8");
  const body = html.match(/<body[^>]*>([\s\S]*)<\/body>/)![1]!.replace(/<script[\s\S]*?<\/script>/g, "");
  document.body.innerHTML = body;
  document.documentElement.className = "";
}

export const flush = () => new Promise((r) => setTimeout(r, 0));
export const tick = (ms: number) => new Promise((r) => setTimeout(r, ms));
