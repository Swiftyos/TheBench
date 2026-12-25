// Lets the designing model find real parts people can buy, and load their STEP files so a design can use one.
import type { Vec } from "../sim/engine";
import type { Tool } from "../tools/tool";
import { PARTS, type RealPart, findParts, partById, partKinds } from "./catalog";
import { loadPart, partMesh } from "./store";

const num = (n: number) => String(Math.round(n * 10) / 10);
const sizeText = (s: Vec | undefined) => (s ? `${num(s[1])} wide × ${num(s[0])} deep × ${num(s[2])} tall mm` : "size read when its STEP file is loaded");
const grams = (kg: number) => (kg < 0.01 ? `${Math.round(kg * 1e4) / 10} g` : kg < 1 ? `${Math.round(kg * 1000)} g` : `${num(kg)} kg`);
const cost = (p: RealPart) => (p.price === undefined ? "price varies by supplier" : `$${p.price.toFixed(2)}`);
const line = (p: RealPart) => `- ${p.id}: ${p.name} — ${sizeText(p.size)}${p.kg === undefined ? "" : `, ${grams(p.kg)}`}, ${cost(p)}${partMesh(p.id) ? " (STEP loaded)" : ""}. ${p.about}`;
const kinds = () => partKinds(24).map((k) => k.kind);

export const partTools = (): Tool[] => [
  {
    name: "find_parts",
    title: "Find real parts",
    reads: true,
    description: `Searches a catalogue of ${PARTS.length} real parts people can buy and standard workshop hardware, each with a STEP file of the real shape: screws, nuts, washers, bearings, gears, pulleys, spacers, motors, servos, switches, buttons, displays, sensors, boards, batteries, cables and more. With words for what you need it lists the best matches with their id, size and price. With an id it downloads and saves that part's STEP file, reads its real shape, and says it is ready. Then start_design with the person's words naming that real part; the design draws it as that part.`,
    input: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 80, description: 'Words for what you need, such as "servo" or "stepper motor". Leave it out to see what kinds of part the catalogue holds.' },
        id: { type: "string", maxLength: 80, description: 'The id of one part, such as "adafruit-324" or "iso4762_socket_head_cap_screw_m3x12", to download and load its STEP file.' },
      },
      additionalProperties: false,
    },
    async run(a) {
      const wish = typeof a.id === "string" ? a.id.trim() : "";
      if (wish) {
        const hit = partById(wish);
        if (!hit) return { say: `There's no real part with the id "${wish}". Call find_parts with words such as "servo" to see matching ids. Nothing was changed.`, failed: true };
        try {
          const { part, mesh, downloaded } = await loadPart(hit.id);
          const tris = mesh.triangles.length / 3;
          return {
            say: `${part.name} (${part.id}): ${sizeText(part.size ?? mesh.size)}${part.kg === undefined ? "" : `, ${grams(part.kg)}`}, ${cost(part)}, ${part.maker}${part.sku ? ` ${part.sku}` : ""}: ${part.url}. Its STEP file ${downloaded ? "was downloaded, saved" : "was already saved"} and read as ${tris.toLocaleString("en-GB")} triangles.\n\nNext: start_design with the person's words. When they want this part, name it in the words: the piece is drawn as this real part, at its real size, and its real weight and price when known (its part: "${part.id}").`,
            data: { id: part.id, name: part.name, size: part.size ?? mesh.size, kg: part.kg, price: part.price, url: part.url, triangles: tris, downloaded },
          };
        } catch (e) {
          return { say: `${e instanceof Error ? e.message : String(e)} Nothing was changed.`, failed: true };
        }
      }
      const q = typeof a.query === "string" ? a.query.trim() : "";
      if (!q) {
        const all = kinds();
        return {
          say: `The catalogue has ${PARTS.length} real parts and standard hardware from Adafruit and step.parts, each with a STEP file. Search with words for what you need, such as "servo", "stepper motor", "M3 screw", "washer", "gear", "pulley", "bearing", "display", "sensor", "battery" or "cable", or give a product number such as "324".${all.length ? ` Kinds: ${all.join(", ")}.` : ""}`,
          data: { count: PARTS.length, kinds: all },
        };
      }
      const found = findParts(q);
      if (!found.length) return { say: `No real part matches "${q}". The catalogue has ${PARTS.length} parts. Try simpler words such as "servo", "motor" or "switch". Nothing was changed.`, failed: true };
      return {
        say: `${found.length} real parts matching "${q}":\n${found.map(line).join("\n")}\n\nCall find_parts with the id of one, such as {"id": "${found[0].id}"}, to download and load its STEP file. Then start_design with the person's words naming that real part.`,
        data: { parts: found.map((p) => ({ id: p.id, name: p.name, size: p.size, kg: p.kg, price: p.price, url: p.url })) },
      };
    },
  },
];
