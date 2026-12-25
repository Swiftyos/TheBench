// Lets the designing model find real parts people can buy, and load their STEP files so a design can use one.
import type { Tool } from "../tools/tool";
import { PARTS, type RealPart, findParts, partById } from "./catalog";
import { loadPart, partMesh } from "./store";

const num = (n: number) => String(Math.round(n * 10) / 10);
const sizeText = (p: RealPart) => `${num(p.size[1])} wide × ${num(p.size[0])} deep × ${num(p.size[2])} tall mm`;
const grams = (kg: number) => (kg < 1 ? `${Math.round(kg * 1000)} g` : `${num(kg)} kg`);
const line = (p: RealPart) => `- ${p.id}: ${p.name} — ${sizeText(p)}${p.kg === undefined ? "" : `, ${grams(p.kg)}`}, $${p.price.toFixed(2)}${partMesh(p.id) ? " (STEP loaded)" : ""}. ${p.about}`;

export const partTools = (): Tool[] => [
  {
    name: "find_parts",
    title: "Find real parts",
    reads: true,
    description:
      "Searches a catalogue of real parts people can buy, each with a STEP file of the real shape: motors, servos, switches, buttons, displays and sensors. With only a query it lists the best matches with their id, size and price. With an id it downloads and saves that part's STEP file, reads its real shape, and says it is ready. Then start_design with the person's words naming that real part; the design draws it as that part.",
    input: {
      type: "object",
      properties: {
        query: { type: "string", maxLength: 80, description: 'Words for what you need, such as "servo" or "stepper motor". Leave it out when giving an id.' },
        id: { type: "string", maxLength: 40, description: 'The id of one part, such as "adafruit-324", to download and load its STEP file.' },
      },
      additionalProperties: false,
    },
    async run(a) {
      const wish = typeof a.id === "string" ? a.id.trim() : "";
      if (wish) {
        const hit = partById(wish);
        if (!hit) return { say: `There's no real part with the id "${wish}". Call find_parts with a query such as "servo" to see the ids. Nothing was changed.`, failed: true };
        try {
          const { part, mesh, downloaded } = await loadPart(hit.id);
          const tris = mesh.triangles.length / 3;
          return {
            say: `${part.name} (${part.id}): ${sizeText(part)}${part.kg === undefined ? "" : `, ${grams(part.kg)}`}, $${part.price.toFixed(2)}, by ${part.maker}: ${part.url}. Its STEP file ${downloaded ? "was downloaded, saved" : "was already saved"} and read as ${tris.toLocaleString("en-GB")} triangles.\n\nNext: start_design with the person's words. When they want this part, name it in the words: the piece is drawn as this real part, at its real size, weight and price (its part: "${part.id}").`,
            data: { id: part.id, name: part.name, size: part.size, kg: part.kg, price: part.price, url: part.url, triangles: tris, downloaded },
          };
        } catch (e) {
          return { say: `${e instanceof Error ? e.message : String(e)} Nothing was changed.`, failed: true };
        }
      }
      const q = typeof a.query === "string" ? a.query.trim() : "",
        found = findParts(q);
      if (!found.length) return { say: `No real part matches "${q}". The catalogue has ${PARTS.length} parts. Call find_parts with no query to see them all.`, failed: true };
      return {
        say: `${q ? `Real parts matching "${q}"` : "Real parts in the catalogue"}:\n${found.map(line).join("\n")}\n\nCall find_parts with the id of one, such as {"id": "${found[0].id}"}, to download and load its STEP file. Then start_design with the person's words naming that real part.`,
        data: { parts: found.map((p) => ({ id: p.id, name: p.name, size: p.size, kg: p.kg, price: p.price, url: p.url })) },
      };
    },
  },
];
