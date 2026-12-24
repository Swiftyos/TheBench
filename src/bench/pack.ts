// The whole design pack: concepts, blueprints, circuit, papers, CAD and the printable book. Loaded only when someone
// opens one of them, and each part is worked out once per design.
import { strToU8, zipSync } from "fflate";
import kalam from "/assets/kalam.ttf?url";
import { blueprints, panelDxf, type Drawing } from "./blueprints";
import { stepScript } from "./cad";
import { circuit, kicad } from "./circuit";
import { concepts, pick, type Concept } from "./concepts";
import { diagrams } from "./diagrams";
import { csv, html, papers, type Papers, type Row } from "./docs";
import { bom } from "./engine";
import { firmware } from "./firmware";
import { toSTL, type Build, type Kernel } from "./geometry";
import { guide } from "./kit";
import { cornerOf } from "./shape";
import { esc, FONT_CSS, standalone } from "./sheet";
import { sketch } from "./sketch";
import { revision, slug, today, type Spec } from "./spec";

export type Pack = ReturnType<typeof makePack>;
const once = <T,>(f: () => T) => { let v: T | undefined; return () => (v ??= f()); };

export function makePack(kernel: Kernel, spec: Spec, build: Build, date = today()) {
  const ideas = once((): (Concept & { svg: string })[] => concepts(kernel, spec, build).map((c) => ({ ...c, svg: sketch(c, spec).svg })));
  const drawings = once((): Drawing[] => blueprints(kernel, spec, build, { date })), circuits = once((): Drawing[] => diagrams(spec, date));
  return { spec, build, date, ideas, best: () => pick(ideas()), drawings, circuits, papers: once((): Papers => papers(spec, build, ideas(), [...drawings(), ...circuits()], date)) };
}
export { csv, FONT_CSS, html, standalone };

/** One file to print or send: cover, plan, concepts, then every sheet at full size. */
export function book(p: Pack, picture: string, handFont = ""): string {
  const { spec } = p, sheet = (svg: string) => `<section class="sheet">${svg}</section>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(spec.name)} design book</title>
<style>${FONT_CSS}${handFont ? `@font-face{font-family:hand;src:url(data:font/ttf;base64,${handFont})}` : ""}
@page{size:A4;margin:16mm}@page wide{size:A3 landscape;margin:0}
body{margin:0;background:#f3efde;color:#141411;font:14px/1.5 ui-monospace,Menlo,monospace}h1,h2{font-family:"Arial Narrow",sans-serif;font-weight:800;text-transform:uppercase;line-height:1.05;break-after:avoid}h1{font-size:44px;margin:0 0 10px}h2{font-size:24px;border-bottom:3px solid;margin:34px 0 10px}
.paper{max-width:900px;margin:auto;padding:28px}.cover img{width:100%;background:#fffdf5}.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:11.5px}td,th{border:1px solid;padding:4px 6px;text-align:left;vertical-align:top}tr{break-inside:avoid}
.sheet{margin:24px auto;max-width:1500px;background:#fff}.sheet svg{display:block;width:100%;height:auto}.idea{max-width:900px;margin:16px auto}.idea svg{display:block;width:100%;height:auto;border:1px solid}
@media print{body{background:#fff}.paper{padding:0;max-width:none}.sheet{page:wide;margin:0;max-width:none;break-before:page;height:297mm;width:420mm}.sheet svg{width:420mm;height:297mm}.ideas{break-before:page}.ideas .idea{break-inside:avoid;width:86%;margin:8px auto}}</style>
<div class="paper cover"><h1>${esc(spec.name)}</h1><p>${esc(spec.blurb)}</p>${/^data:image\/png;base64,[\w+/=]+$/.test(picture) ? `<img alt="The finished build" src="${picture}">` : ""}<p>Design book, revision ${revision(spec)}, ${p.date}. DRAFT. Checked by computer, never built or approved.</p></div>
<div class="paper">${html(p.papers().prd)}</div>
<div class="paper ideas"><h2>Concept sketches</h2>${p.ideas().map((c) => `<div class="idea">${c.svg}</div>`).join("")}</div>
${[...p.drawings(), ...p.circuits()].map((d) => sheet(d.svg)).join("")}</html>`;
}

const parts = (spec: Spec, grams: number): Row[] => bom(spec, grams).map((r) => ({ item: r.item, qty: r.qty, approx_usd_each: r.price, for: r.why }));
export const netlist = (spec: Spec): Row[] => circuit(spec).flatMap((c) => c.pins.filter((q) => q.net).map((q) => ({ net: q.net, ref: c.ref, value: c.value, pin: q.no, pin_name: q.name })));
export function files(p: Pack, picture: string, link: string, handFont = ""): Record<string, Uint8Array> {
  const { spec, build } = p, out: Record<string, string | Uint8Array> = {
    "START-HERE.html": guide(spec, build, picture, link), "main.py": firmware(spec), "parts.csv": csv(parts(spec, build.grams)), [`${slug(spec.name)}.bench.json`]: JSON.stringify(spec, null, 2) + "\n",
    "design-book.html": book(p, picture, handFont), "docs/prd.md": p.papers().prd,
    "cad/make-step.py": stepScript(build.pieces.map((x) => x.tree), cornerOf), "cad/panel.dxf": panelDxf(build.pieces.find((x) => x.name === "panel")!.tree),
    [`circuit/${slug(spec.name)}.kicad_sch`]: kicad(spec, p.date), "circuit/netlist.csv": csv(netlist(spec)),
  };
  for (const x of build.pieces) out[`print/${x.name}.stl`] = toSTL(x);
  for (const [name, rows] of Object.entries(p.papers().registers)) out[`docs/${name}.csv`] = csv(rows);
  for (const d of p.drawings()) out[`drawings/${d.number}-${d.id}.svg`] = standalone(d.svg);
  for (const d of p.circuits()) out[`circuit/${d.number}-${d.id}.svg`] = standalone(d.svg);
  const hand = handFont ? `<style>@font-face{font-family:hand;src:url(data:font/ttf;base64,${handFont})}</style>` : "";
  for (const c of p.ideas()) out[`concepts/${c.id}-${slug(c.name)}.svg`] = c.svg.replace(/(<svg[^>]*>)/, `$1${hand}`);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, typeof v === "string" ? strToU8(v) : v]));
}
export async function kit(p: Pack, picture: string, link: string): Promise<Blob> {
  let font = "";
  try { const bytes = new Uint8Array(await (await fetch(kalam)).arrayBuffer()); for (let i = 0; i < bytes.length; i += 32768) font += String.fromCharCode(...bytes.subarray(i, i + 32768)); font = btoa(font); } catch { /* the sketches fall back to another handwriting font */ }
  return new Blob([zipSync(files(p, picture, link, font), { level: 6 }) as BlobPart], { type: "application/zip" });
}
