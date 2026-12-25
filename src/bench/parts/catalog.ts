// Real parts people can buy, each with a STEP file of the real thing. The Bench uses these in designs, so a motor or a servo is drawn as the part it really is, at its real size, weight and price.
// Sizes are the bounding box measured from the STEP file: deep (front to back), wide (left to right), tall (up), in mm.
// Prices are USD from the maker's shop page, December 2026. Licences are those of the CAD files.
import type { Vec } from "../sim/engine";

export type RealPart = {
  /** How the Bench names it, such as "adafruit-324". */
  id: string;
  name: string;
  maker: string;
  /** The maker's own product number. */
  sku: string;
  /** The shop page to buy it from. */
  url: string;
  /** Where its STEP file comes from. */
  step: string;
  licence: string;
  tags: string[];
  about: string;
  /** Deep, wide, tall in mm, measured from its STEP file. */
  size: Vec;
  /** Colour in the 3D view. */
  colour: string;
  price: number;
  /** Kilograms, when the maker gives it. */
  kg?: number;
};

const BASE = "https://raw.githubusercontent.com/adafruit/Adafruit_CAD_Parts/main/";
const LICENCE = "MIT (Adafruit CAD Parts)";

type Row = readonly [sku: string, name: string, path: string, size: readonly [number, number, number], colour: string, tags: string, about: string, price: number, kg?: number];

const ROWS: readonly Row[] = [
  ["324", "NEMA-17 stepper motor", "324 NEMA-17 Stepper Motor/324 NEMA-17 Stepper Motor.step", [55, 42.3, 42.3], "#3b3f45", "stepper motor nema 17 motion robot", "A 200-step stepper motor with a 5 mm shaft, 42 mm square frame.", 14],
  ["1143", "Micro servo, metal gears", "1143 Micro Servo - High Torque Metal Gear/1143 Micro Servo High Torque Metal Gear.step", [31.3, 12, 30.7], "#2f5fa8", "servo motor motion robot arm", "A small geared servo that turns to an angle, with a horn.", 9.95, 0.0134],
  ["2201", "Sub-micro servo SG51R", "2201 Submicro servo/2201 Submicro Servo SG51R.step", [11.8, 30.1, 24.9], "#2f5fa8", "servo motor motion micro", "A very small servo, 5 g, for light things like eyes or tiny arms.", 5.95, 0.005],
  ["3777", "TT gear motor", "3777 TT Motor/3777 TT Motor.step", [36.6, 22.4, 70.6], "#e0b21a", "motor geared wheel drive robot car", "The yellow gearbox motor that drives a small wheeled robot.", 2.95, 0.0306],
  ["711", "DC toy motor", "711 DC Toy Motor/711 DC Toy Motor.step", [20, 17, 38], "#b9bec4", "motor dc spin fan", "A plain 3 V toy motor with a 2 mm shaft that spins fast.", 1.95, 0.0175],
  ["413", "Large solenoid", "413 Large Solenoid/413 Large Solenoid.step", [24, 29, 69.7], "#8a8f96", "solenoid push pull latch linear motion", "A push-pull solenoid that pulls or pushes when powered.", 14.95],
  ["805", "Slide switch", "805 slide switch/805 slide switch.step", [4, 11.7, 8], "#2b2b2b", "switch slide on off power", "A small slide switch for turning a circuit on and off.", 0.95],
  ["562", "10K potentiometer", "562 10K Potentiometer/562 10K Potentiometer.step", [25.3, 17.5, 24.8], "#2f6f4e", "knob dial rotary volume input", "A twist knob that gives a changing resistance, for a dial.", 0.95],
  ["931", "OLED display 128x32", "931 OLED 128x32 I2C/931 OLED 128x32 I2C.step", [20.6, 34, 2.6], "#1b2a5e", "display screen oled i2c text", "A small flat OLED screen that connects by I2C.", 9.95],
  ["4440", "OLED display 0.91 inch", "4440 0.91 OLED I2C Display/4440 0.91 OLED I2C Display.step", [21.6, 34.1, 5.5], "#1b2a5e", "display screen oled i2c text", "A tiny 0.91 inch OLED screen on a purple board.", 12.5],
  ["2652", "BME280 sensor board", "2652 Adafruit BME280/Adafruit BME280.step", [19.1, 17.8, 3], "#7a3ea8", "sensor temperature humidity pressure weather", "A small sensor board that reads temperature, humidity and air pressure.", 14.95],
  ["3191", "Power relay FeatherWing", "3191 Power Relay FeatherWing/3191 Power Relay FeatherWing.step", [22.9, 50.8, 22.5], "#2f7d4a", "relay switch power board feather", "A board with a relay for switching a lamp, pump or other big load.", 9.95, 0.0168],
  ["3221", "Toggle switch", "3221 Toggle Switch/3221 Toggle Switch.step", [13.2, 10, 33.3], "#b9bec4", "switch toggle on off lever power", "A metal lever switch that stays where it's flipped.", 0.95, 0.005],
  ["916", "Metal push button", "916 metal button/916 Metal Button.step", [19, 21.9, 37.2], "#b9bec4", "button push switch metal momentary", "A round metal push button that springs back.", 4.95],
  ["471", "Arcade button 30 mm", "471 Arcade Button 30mm/471 Arcade Button 30mm.step", [33.9, 34.4, 42.4], "#d24a3a", "button push arcade big red", "A big bright push button for a game or a control panel.", 5.95, 0.012],
];

export const PARTS: readonly RealPart[] = ROWS.map(([sku, name, path, size, colour, tags, about, price, kg]) => ({
  id: `adafruit-${sku}`,
  name,
  maker: "Adafruit",
  sku,
  url: `https://www.adafruit.com/product/${sku}`,
  step: BASE + path.split("/").map(encodeURIComponent).join("/"),
  licence: LICENCE,
  tags: tags.split(" "),
  about,
  size: [size[0], size[1], size[2]],
  colour,
  price,
  ...(kg === undefined ? {} : { kg }),
}));

const wordsOf = (s: string) =>
  s
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((w) => w.replace(/s$/, ""));

/** One part by its id, its number, or its number with the maker in front. */
export function partById(id: string): RealPart | undefined {
  const k = id.trim().toLowerCase();
  if (!k) return undefined;
  return PARTS.find((p) => p.id === k || p.sku === k || `${p.maker.toLowerCase()}-${p.sku}` === k);
}

/** The parts that best match some words, the nearest first. No words gives the first few. */
export function findParts(query: string, most = 8): RealPart[] {
  const q = query.trim().toLowerCase(),
    want = wordsOf(q);
  if (!want.length) return PARTS.slice(0, most);
  const scored = PARTS.map((p, i) => {
    const hay = `${p.id} ${p.name} ${p.tags.join(" ")} ${p.about}`.toLowerCase(),
      got = new Set(wordsOf(hay));
    const hits = want.filter((w) => got.has(w) || hay.includes(w)).length;
    return { p, i, score: hits + (hay.includes(q) ? 2 : 0) + (p.name.toLowerCase().includes(q) ? 1 : 0) };
  }).filter((x) => x.score > 0);
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return scored.slice(0, most).map((x) => x.p);
}
