// Writes the game as one page: node scripts/build-pages.ts <folder>
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
export function page(): string {
  const read = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), "utf8");
  const code = ["engine.ts", "main.ts"].map((f) => stripTypeScriptTypes(read(f)).replace(/^import .*;$/gm, "").replace(/^export /gm, "")).join("\n");
  return read("index.html").replace('<script type="module" src="./main.js"></script>', () => `<script type="module">\n${code}</script>`);
}
const out = process.argv[2];
if (out !== undefined && import.meta.main) { mkdirSync(out, { recursive: true }); writeFileSync(`${out}/index.html`, page()); }
