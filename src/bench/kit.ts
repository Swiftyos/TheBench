// The one page a person opens first. The rest of the kit is put together in pack.ts.
import { PART } from "./catalogue";
import { bom, check, steps, total, wiring } from "./engine";
import type { Build } from "./geometry";
import { describeRule, type Spec } from "./spec";

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const LOAD_STEPS = [
  "Hold the white BOOTSEL button on the Pico while you plug it into your Mac. A drive called RPI-RP2 appears.",
  "Download the MicroPython .uf2 file for your exact Pico from micropython.org/download and drag it onto that drive. You only do this once.",
  "In Chrome, open this build in Protoran Bench and press Send to Pico. Or use the free Thonny app to save main.py onto the Pico.",
];

export function guide(spec: Spec, build: Build, picture: string, link: string): string {
  const rows = bom(spec, build.grams);
  const table = (head: string[], body: unknown[][]) => `<table><tr>${head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</table>`;
  const L = build.layout;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(spec.name)}</title>
<style>body{font:15px/1.55 ui-monospace,Menlo,monospace;background:#f3efde;color:#141411;max-width:820px;margin:auto;padding:24px}h1{font:800 52px/1 "Arial Narrow",sans-serif;text-transform:uppercase;margin:0 0 8px}h2{border-bottom:3px solid;margin-top:36px}table{border-collapse:collapse;width:100%}td,th{border:1px solid;padding:6px 8px;text-align:left;vertical-align:top}img{max-width:100%}li{margin:0 0 10px}@media print{body{background:#fff}}</style>
<h1>${esc(spec.name)}</h1><p>${esc(spec.blurb)}</p>${/^data:image\/png;base64,[\w+/=]+$/.test(picture) ? `<img alt="Preview" src="${picture}">` : ""}
<p><a href="${esc(link)}">Open and remix this build</a></p>
<h2>What it does</h2><ul>${spec.rules.map((r) => `<li>${esc(describeRule(r))}</li>`).join("") || "<li>Shows a live reading.</li>"}</ul>
<h2>Check these first</h2><ul>${check(spec, { w: L.w, h: L.h, d: L.d + L.panel }, build.watertight).filter((c) => c.level !== "ok").map((c) => `<li><b>${esc(c.title)}.</b> ${esc(c.detail)}</li>`).join("")}</ul>
<h2>Parts, about $${total(rows).toFixed(0)}</h2><p>Rough hobby-shop prices, not quotes.</p>${table(["Item", "Qty", "About", "For"], rows.map((r) => [r.item, r.qty, "$" + (r.qty * r.price).toFixed(2), r.why]))}
<h2>Wiring</h2>${table(["Part", "Its pin", "Goes to", "Pico pin", "Note"], wiring(spec).map((w) => [w.partName, w.pin, w.to, w.physical, w.note ?? ""]))}
<h2>Load the code</h2><ol>${LOAD_STEPS.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>
<h2>Build it</h2><ol>${steps(spec).map((s) => `<li><b>${esc(s.title)}.</b> ${esc(s.body)}</li>`).join("")}</ol>
<h2>What's in this folder</h2><ul><li><b>design-book.html.</b> The plan, sketches, blueprints and circuit in one file. Print it, or save it as a PDF.</li><li><b>print.</b> STL files for the printer.</li><li><b>drawings</b> and <b>circuit.</b> Each sheet on its own, a KiCad schematic and a net list.</li><li><b>cad.</b> A FreeCAD script that makes STEP files, and the panel as DXF for laser cutting.</li><li><b>docs.</b> The PRD, and requirements, tests and hazards as spreadsheets.</li></ul>
<h2>Good to know</h2><ul>${spec.parts.map((id) => `<li><b>${esc(PART[id].name)}.</b> ${esc(PART[id].tip)}</li>`).join("")}</ul></html>`;
}

export function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
}
