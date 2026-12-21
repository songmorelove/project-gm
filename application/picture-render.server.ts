/**
 * SVG text → PNG for the pictures shown when a link is shared (dream team, player, team, listing). resvg may be started
 * only once in a process, and several picture routes can share one, so the start lives on globalThis.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { Resvg, initWasm } from "@resvg/resvg-wasm";

const root = process.cwd();
const shared = globalThis as { __gmResvg?: Promise<void> | null };
let fonts: Promise<Uint8Array[]> | null = null;
const ready = () => (shared.__gmResvg ??= readFile(join(root, "node_modules", "@resvg", "resvg-wasm", "index_bg.wasm")).then(b => initWasm(b)).catch(e => { shared.__gmResvg = null; throw e; }));
const fontFiles = () => (fonts ??= Promise.all(["thai-700", "latin-700", "thai-500", "latin-500"].map(n => readFile(join(root, "assets", "fonts", `anuphan-${n}.ttf`)).then(b => new Uint8Array(b)))).catch(e => { fonts = null; throw e; }));

export async function svgToPng(svg: string): Promise<Uint8Array<ArrayBuffer>> {
  const [fontBuffers] = await Promise.all([fontFiles(), ready()]);
  return new Uint8Array(new Resvg(svg, { font: { fontBuffers, loadSystemFonts: false, defaultFontFamily: "Anuphan" } }).render().asPng());
}
