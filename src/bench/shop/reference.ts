// The reference container chopshop: the brief's 37-circuit example schedule, used by the power study's T6 tests.
// The module split and phase assignment are example placeholders from design doc 02, not measured data.
import { defaultUtilities, type PowerModule, type ShopPlan } from "./plan";

export const REFERENCE_MODULES: PowerModule[] = [
  { id: "cut-router", name: "Panel router", group: "cut", connectedKw: 5.5, diversifiedKw: 2.8, phase: "3ph", starter: "vsd", cableMm2: 4, lengthM: 10, estop: true, isolator: true, meter: true },
  { id: "cut-mill", name: "Mill tower", group: "cut", connectedKw: 4, diversifiedKw: 2, phase: "3ph", starter: "vsd", cableMm2: 4, lengthM: 12, estop: true, isolator: true, meter: true },
  { id: "cut-ex-wood", name: "Wood dust extraction", group: "cut", connectedKw: 3, diversifiedKw: 1.5, phase: "3ph", starter: "none", cableMm2: 2.5, lengthM: 8, estop: true, isolator: true, meter: true },
  { id: "cut-ex-metal", name: "Metal mist extraction", group: "cut", connectedKw: 3.5, diversifiedKw: 1.7, phase: "3ph", starter: "none", cableMm2: 4, lengthM: 9, estop: true, isolator: true, meter: true },
  { id: "add-p1", name: "Printer tower 1", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L1", starter: "none", cableMm2: 2.5, lengthM: 10, estop: true, isolator: true, meter: true },
  { id: "add-p2", name: "Printer tower 2", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L2", starter: "none", cableMm2: 2.5, lengthM: 11, estop: true, isolator: true, meter: true },
  { id: "add-p3", name: "Printer tower 3", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L3", starter: "none", cableMm2: 2.5, lengthM: 12, estop: true, isolator: true, meter: true },
  { id: "add-p4", name: "Printer tower 4", group: "add", connectedKw: 1.5, diversifiedKw: 1, phase: "L1", starter: "none", cableMm2: 2.5, lengthM: 13, estop: true, isolator: true, meter: true },
  { id: "form-press", name: "Forming press", group: "form", connectedKw: 4, diversifiedKw: 1.5, phase: "3ph", starter: "none", cableMm2: 4, lengthM: 11, estop: true, isolator: true, meter: true },
  { id: "form-weld", name: "Welding set", group: "form", connectedKw: 5, diversifiedKw: 2, phase: "L2", starter: "none", cableMm2: 4, lengthM: 13, estop: true, isolator: true, meter: true },
  { id: "form-ex", name: "Weld fume extraction", group: "form", connectedKw: 2, diversifiedKw: 1, phase: "L3", starter: "none", cableMm2: 2.5, lengthM: 8, estop: true, isolator: true, meter: true },
  { id: "form-heat", name: "Bending heater", group: "form", connectedKw: 3, diversifiedKw: 1.5, phase: "3ph", starter: "none", cableMm2: 4, lengthM: 9, estop: true, isolator: true, meter: true },
  { id: "comp-oven", name: "Cure oven", group: "comp", connectedKw: 6, diversifiedKw: 2.5, phase: "3ph", starter: "none", cableMm2: 4, lengthM: 14, estop: true, isolator: true, meter: true },
  { id: "comp-ex", name: "Composite extraction", group: "comp", connectedKw: 2.5, diversifiedKw: 1, phase: "L3", starter: "none", cableMm2: 2.5, lengthM: 9, estop: true, isolator: true, meter: true },
  { id: "comp-press", name: "Heat press", group: "comp", connectedKw: 3, diversifiedKw: 1.5, phase: "3ph", starter: "none", cableMm2: 4, lengthM: 10, estop: true, isolator: true, meter: true },
  { id: "el-pnp", name: "Pick-and-place", group: "el", connectedKw: 1.5, diversifiedKw: 0.8, phase: "L2", starter: "none", cableMm2: 2.5, lengthM: 11, estop: true, isolator: true, meter: true },
  { id: "el-reflow", name: "Reflow oven", group: "el", connectedKw: 4.5, diversifiedKw: 2, phase: "3ph", starter: "none", cableMm2: 4, lengthM: 12, estop: true, isolator: true, meter: true },
  { id: "el-ex", name: "Solder extraction", group: "el", connectedKw: 1, diversifiedKw: 0.4, phase: "L3", starter: "none", cableMm2: 1.5, lengthM: 9, estop: true, isolator: true, meter: true },
  { id: "el-bench", name: "Electronics bench power", group: "el", connectedKw: 2, diversifiedKw: 0.8, phase: "L1", starter: "none", cableMm2: 2.5, lengthM: 10, estop: true, isolator: true, meter: true },
  { id: "asm-cobot1", name: "Cobot 1", group: "asm", connectedKw: 1.2, diversifiedKw: 0.65, phase: "L1", starter: "servo", cableMm2: 2.5, lengthM: 12, estop: true, isolator: true, meter: true },
  { id: "asm-cobot2", name: "Cobot 2", group: "asm", connectedKw: 1.2, diversifiedKw: 0.65, phase: "L2", starter: "servo", cableMm2: 2.5, lengthM: 13, estop: true, isolator: true, meter: true },
  { id: "asm-cobot3", name: "Cobot 3", group: "asm", connectedKw: 1.2, diversifiedKw: 0.65, phase: "L3", starter: "servo", cableMm2: 2.5, lengthM: 14, estop: true, isolator: true, meter: true },
  { id: "asm-cobot4", name: "Cobot 4", group: "asm", connectedKw: 1.2, diversifiedKw: 0.65, phase: "L1", starter: "servo", cableMm2: 2.5, lengthM: 14, estop: true, isolator: true, meter: true },
  { id: "asm-gantry", name: "Gantry X/Z/R", group: "asm", connectedKw: 3.6, diversifiedKw: 2, phase: "3ph", starter: "servo", cableMm2: 4, lengthM: 10, estop: true, isolator: true, meter: true },
  { id: "asm-lifts", name: "Storage lifts (2)", group: "asm", connectedKw: 1.6, diversifiedKw: 0.9, phase: "L2", starter: "servo", cableMm2: 2.5, lengthM: 9, estop: true, isolator: true, meter: true },
  { id: "asm-shuttle", name: "Sheet loader and tray shuttle", group: "asm", connectedKw: 2.6, diversifiedKw: 1.5, phase: "L3", starter: "servo", cableMm2: 2.5, lengthM: 7, estop: true, isolator: true, meter: true },
  { id: "asm-grip", name: "Grippers and tool changers", group: "asm", connectedKw: 1.4, diversifiedKw: 1, phase: "L1", starter: "none", cableMm2: 2.5, lengthM: 8, estop: true, isolator: true, meter: true },
  { id: "insp-vision", name: "Vision inspection", group: "insp", connectedKw: 1, diversifiedKw: 0.4, phase: "L1", starter: "none", cableMm2: 1.5, lengthM: 8, estop: true, isolator: true, meter: true },
  { id: "insp-cmm", name: "Metrology bench", group: "insp", connectedKw: 1, diversifiedKw: 0.4, phase: "L2", starter: "none", cableMm2: 1.5, lengthM: 9, estop: true, isolator: true, meter: true },
  { id: "insp-thrust", name: "Thrust test rig", group: "insp", connectedKw: 1.5, diversifiedKw: 0.5, phase: "L3", starter: "none", cableMm2: 2.5, lengthM: 10, estop: true, isolator: true, meter: true },
  { id: "insp-joint", name: "Joint test rig", group: "insp", connectedKw: 0.5, diversifiedKw: 0.2, phase: "L1", starter: "none", cableMm2: 1.5, lengthM: 11, estop: true, isolator: true, meter: true },
  { id: "aux-light", name: "Lighting (LED and emergency)", group: "aux", connectedKw: 0.9, diversifiedKw: 0.9, phase: "L2", starter: "none", cableMm2: 1.5, lengthM: 14, estop: true, isolator: true, meter: true },
  { id: "aux-sockets", name: "Sockets and chargers", group: "aux", connectedKw: 0.4, diversifiedKw: 0.2, phase: "L3", starter: "none", cableMm2: 1.5, lengthM: 10, estop: true, isolator: true, meter: true },
  { id: "aux-ctrl", name: "Controls and network", group: "aux", connectedKw: 0.7, diversifiedKw: 0.4, phase: "L3", starter: "none", cableMm2: 1.5, lengthM: 4, estop: true, isolator: true, meter: true },
  { id: "hvac-mua", name: "Make-up air unit", group: "hvac", connectedKw: 5.5, diversifiedKw: 2.5, phase: "3ph", starter: "soft", cableMm2: 4, lengthM: 8, estop: true, isolator: true, meter: true },
  { id: "hvac-climate", name: "Climate units (2-3)", group: "hvac", connectedKw: 4.5, diversifiedKw: 2.5, phase: "3ph", starter: "soft", cableMm2: 4, lengthM: 8, estop: true, isolator: true, meter: true },
  { id: "comp-air", name: "Compressor", group: "air", connectedKw: 11, diversifiedKw: 4, phase: "3ph", starter: "dol", cableMm2: 6, lengthM: 16, estop: true, isolator: true, meter: true },
];

/** A fresh copy of the reference container chopshop plan. Every call returns its own copy. */
export function referenceShop(): ShopPlan {
  return {
    name: "Container chopshop",
    ask: "A 40 ft container chopshop on a 400 V three-phase site, with lights-out production",
    modules: REFERENCE_MODULES.map((m) => ({ ...m })),
    utilities: defaultUtilities(),
  };
}
