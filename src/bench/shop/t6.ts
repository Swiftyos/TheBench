// The T6 fixture of design 01 §10: 51 modules over 52 bays of the container chopshop.
// Envelopes, masses and piece lists are placeholders from the brief (§4.2) until measurements replace them.
// Each module carries the equipment type the safety study asks for, so the layout fixture can be safety-checked.
import { defaultUtilities, type PowerModule, type ShopPlan } from "./plan";

type Mod = PowerModule & { w: number; d: number; h: number; kg: number; pieces: number[] };

type ModFields = Pick<Mod, "id" | "name" | "bay" | "w" | "d" | "h" | "kg"> & Partial<Mod>;
const mod = (m: ModFields): Mod =>
  ({
    group: "asm",
    connectedKw: 0.1,
    diversifiedKw: 0.05,
    phase: "L1",
    starter: "none",
    cableMm2: 1.5,
    lengthM: 6,
    estop: true,
    isolator: true,
    meter: true,
    ...m,
  }) as Mod;

const LOWER_RACK = { w: 0.7, d: 0.62, h: 1.0, kg: 41, pieces: [41] };
const UPPER_RACK = { w: 0.7, d: 0.62, h: 1.2, kg: 41, pieces: [41] };

/** A fresh copy of the T6 shop plan. Every call returns its own copy. */
export function t6Shop(): ShopPlan {
  const named: Mod[] = [
    mod({ id: "tool", name: "Tool rack", type: "rack", group: "asm", bay: "AL00", w: 0.7, d: 0.6, h: 1.0, kg: 110, pieces: [70, 40] }),
    mod({ id: "router", name: "Panel router", type: "router", group: "cut", connectedKw: 5.5, diversifiedKw: 2.8, phase: "3ph", starter: "vsd", cableMm2: 4, lengthM: 10, bay: ["AL01", "AU01"], w: 0.7, d: 0.5, h: 2.4, kg: 700, pieces: [180, 160, 140, 120, 100] }),
    mod({ id: "mill", name: "Mill tower", type: "mill", group: "cut", connectedKw: 4, diversifiedKw: 2, phase: "3ph", starter: "vsd", cableMm2: 4, lengthM: 12, bay: "AL02", w: 0.7, d: 0.6, h: 1.0, kg: 480, pieces: [200, 120, 90, 70] }),
    mod({ id: "oven", name: "Cure oven", type: "oven", group: "comp", connectedKw: 6, diversifiedKw: 2.5, phase: "3ph", cableMm2: 4, lengthM: 14, bay: "AL03", w: 0.7, d: 0.6, h: 1.0, kg: 380, pieces: [210, 100, 70] }),
    mod({ id: "electronics", name: "Electronics bench", type: "bench", group: "el", connectedKw: 2, diversifiedKw: 0.8, phase: "L1", cableMm2: 2.5, lengthM: 10, bay: "BL00", w: 0.7, d: 0.6, h: 0.95, kg: 140, pieces: [90, 50] }),
    mod({ id: "printer-AU02", name: "Printer tower 1", type: "printer", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L1", cableMm2: 2.5, lengthM: 10, bay: "AU02", w: 0.65, d: 0.6, h: 1.15, kg: 62, pieces: [62] }),
    mod({ id: "printer-AU03", name: "Printer tower 2", type: "printer", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L2", cableMm2: 2.5, lengthM: 11, bay: "AU03", w: 0.65, d: 0.6, h: 1.15, kg: 62, pieces: [62] }),
    mod({ id: "printer-AU04", name: "Printer tower 3", type: "printer", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L3", cableMm2: 2.5, lengthM: 12, bay: "AU04", w: 0.65, d: 0.6, h: 1.15, kg: 62, pieces: [62] }),
    mod({ id: "printer-BU04", name: "Printer tower 4", type: "printer", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L1", cableMm2: 2.5, lengthM: 13, bay: "BU04", w: 0.65, d: 0.6, h: 1.15, kg: 62, pieces: [62] }),
    mod({ id: "inspection", name: "Inspection bench", type: "bench", group: "insp", connectedKw: 1, diversifiedKw: 0.4, phase: "L2", cableMm2: 1.5, lengthM: 9, bay: "AU05", w: 0.7, d: 0.55, h: 1.0, kg: 45, pieces: [45] }),
  ];
  const taken = new Set(named.flatMap((m) => (Array.isArray(m.bay) ? m.bay : [m.bay as string])));
  const towers = ["AL", "AU", "BL", "BU"];
  const trays: Mod[] = [];
  for (const row of towers) {
    for (let k = 0; k < 13; k++) {
      const id = row + String(k).padStart(2, "0");
      if (taken.has(id)) continue;
      trays.push(mod({ id: "tray-" + id, name: "Tray rack " + id, type: "rack", bay: id, ...(row[1] === "U" ? UPPER_RACK : LOWER_RACK) }));
    }
  }
  return {
    name: "Workshop layout (T6 fixture)",
    ask: "A 52-bay workshop served by a gantry arm",
    modules: [...named, ...trays],
    utilities: defaultUtilities(),
  };
}
