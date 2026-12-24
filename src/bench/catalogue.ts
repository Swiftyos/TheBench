// The Bench parts shelf. Models may only choose from this list, so every pin, hole and price is written by a person.
// Dimensions are nominal hobby-module sizes: the fit test plate exists because clones vary.

export type Cut = { shape: "circle"; d: number; x?: number; y?: number } | { shape: "rect"; w: number; h: number; x?: number; y?: number };
export type Signal = { id: string; label: string; unit: string; min: number; max: number; rest: number; step: number; toggle?: boolean;
  /** Once a rule is on, the reading must come back this far past the limit to turn it off, so nothing chatters. */
  band: number };
export type Action = { id: string; label: string; unit: string; min: number; max: number; usual: number; toggle?: boolean };
export type Wire = { pin: string; to: "3V3" | "GND" | "LOAD" | `GP${number}`; note?: string };
export type PartId =
  | "distance" | "climate" | "light" | "motion" | "button" | "knob" | "soil"
  | "screen" | "lamp" | "lights" | "buzzer" | "servo" | "pump" | "wheels";
export type Part = {
  id: PartId; name: string; module: string; kind: "sense" | "act"; blurb: string;
  /** Words a person might use for it; also drives the no-model fallback. */
  words: RegExp;
  /** Behind-the-panel footprint in mm, and the holes it needs through the panel. */
  face?: { w: number; h: number; depth: number; cuts: Cut[] };
  /** Lives outside the case on a cable. */
  cable?: boolean;
  /** On a rover these look forward instead of up. */
  forward?: boolean;
  /** Extra board taped inside the case. */
  inside?: { name: string; w: number; h: number; depth: number };
  wires: Wire[];
  mA: { typical: number; peak: number };
  /** Rough hobby-shop price in USD. */
  price: number;
  extras?: { name: string; price: number }[];
  signals?: Signal[]; actions?: Action[];
  tip: string;
};

const pct = (id: string, label: string, rest: number, band = 2): Signal => ({ id, label, unit: "%", min: 0, max: 100, rest, step: 1, band });
const flag = (id: string, label: string): Signal => ({ id, label, unit: "", min: 0, max: 1, rest: 0, step: 1, toggle: true, band: 0 });
const level = (id: string, label: string, usual = 100): Action => ({ id, label, unit: "%", min: 0, max: 100, usual });

export const PARTS: Part[] = [
  {
    id: "distance", name: "Distance eye", module: "RCWL-1601 ultrasonic sensor (3.3 V)", kind: "sense", forward: true,
    blurb: "Sees how far away something is, 2 cm to 3 m.",
    words: /distance|how (close|far)|close to|near(by)?\b|approach|obstacle|bump|avoid|parking|proximity|wave|hand over|level of|fill level/i,
    face: { w: 46, h: 21, depth: 16, cuts: [{ shape: "circle", d: 16.6, x: -13 }, { shape: "circle", d: 16.6, x: 13 }] },
    wires: [{ pin: "VCC", to: "3V3" }, { pin: "TRIG", to: "GP2" }, { pin: "ECHO", to: "GP3" }, { pin: "GND", to: "GND" }],
    mA: { typical: 3, peak: 8 }, price: 4,
    signals: [{ id: "distance.cm", label: "Distance", unit: "cm", min: 2, max: 300, rest: 120, step: 1, band: 2 }],
    tip: "Buy the 3.3 V version (RCWL-1601 or HC-SR04P). The classic HC-SR04 sends 5 V back and can damage the Pico.",
  },
  {
    id: "climate", name: "Climate sensor", module: "SHT31 temperature + humidity breakout (I²C, address 0x44)", kind: "sense",
    blurb: "Temperature and humidity.",
    words: /temperature|humid|climate|thermo|too (hot|cold|warm)|room gets|heat|freez|greenhouse|mould|mold|weather|damp/i,
    face: { w: 20, h: 18, depth: 8, cuts: [-6, -2, 2, 6].map((x) => ({ shape: "rect", w: 2, h: 11, x })) },
    wires: [{ pin: "VIN", to: "3V3" }, { pin: "SDA", to: "GP4" }, { pin: "SCL", to: "GP5" }, { pin: "GND", to: "GND" }],
    mA: { typical: 1, peak: 2 }, price: 6,
    signals: [
      { id: "climate.temperature", label: "Temperature", unit: "°C", min: -10, max: 50, rest: 21, step: 0.5, band: 0.5 },
      pct("climate.humidity", "Humidity", 45),
    ],
    tip: "Mount it away from the Pico. A closed case reads a degree or two warm.",
  },
  {
    id: "light", name: "Light sensor", module: "GL5528 photoresistor + 10 kΩ resistor", kind: "sense", forward: true,
    blurb: "Knows bright from dark.",
    words: /dark|bright|sunlight|daylight|sunset|sunrise|night ?light|ambient light|light (level|sensor)|lights? (is|are|goes?) off/i,
    face: { w: 10, h: 10, depth: 8, cuts: [{ shape: "circle", d: 5.4 }] },
    wires: [{ pin: "LEG 1", to: "3V3" }, { pin: "LEG 2", to: "GP26", note: "also joins the 10 kΩ resistor" }, { pin: "10 kΩ", to: "GND", note: "from LEG 2 to ground" }],
    mA: { typical: 1, peak: 1 }, price: 0.5, extras: [{ name: "10 kΩ resistor", price: 0.1 }],
    signals: [pct("light.level", "Brightness", 60, 3)],
    tip: "The reading is relative, not lux. Watch it in your own room, then set the threshold.",
  },
  {
    id: "motion", name: "Motion sensor", module: "AM312 mini PIR", kind: "sense", forward: true,
    blurb: "Notices a warm body moving within about 3 m.",
    words: /motion|movement|moves|someone|somebody|presence|walks?|intruder|burglar|cat|visitor|pir\b/i,
    face: { w: 13, h: 13, depth: 14, cuts: [{ shape: "circle", d: 10.6 }] },
    wires: [{ pin: "VCC", to: "3V3" }, { pin: "OUT", to: "GP6" }, { pin: "GND", to: "GND" }],
    mA: { typical: 1, peak: 1 }, price: 2,
    signals: [flag("motion.detected", "Motion")],
    tip: "Give it a minute to settle after power-up. It can't see through glass.",
  },
  {
    id: "button", name: "Big button", module: "12 mm panel-mount momentary button", kind: "sense",
    blurb: "Press it.",
    words: /button|press|push|doorbell|click|tap\b|snooze|start it/i,
    face: { w: 17, h: 17, depth: 20, cuts: [{ shape: "circle", d: 12.3 }] },
    wires: [{ pin: "LEG 1", to: "GP7" }, { pin: "LEG 2", to: "GND" }],
    mA: { typical: 0, peak: 1 }, price: 1,
    signals: [flag("button.pressed", "Button")],
    tip: "No resistor needed: the firmware turns on the Pico's internal pull-up.",
  },
  {
    id: "knob", name: "Knob", module: "10 kΩ linear potentiometer, 6 mm shaft", kind: "sense",
    blurb: "Turn it to set a level.",
    words: /knob|dial|turn it|potentiometer|adjust|dimmer|volume|slider/i,
    face: { w: 18, h: 20, depth: 14, cuts: [{ shape: "circle", d: 7.3 }] },
    wires: [{ pin: "LEFT", to: "GND" }, { pin: "MIDDLE", to: "GP27" }, { pin: "RIGHT", to: "3V3" }],
    mA: { typical: 1, peak: 1 }, price: 1.5, extras: [{ name: "Knob cap, 6 mm", price: 0.5 }],
    signals: [pct("knob.level", "Knob", 50)],
    tip: "If it turns backwards, swap the two outer wires.",
  },
  {
    id: "soil", name: "Soil probe", module: "Capacitive soil moisture sensor v1.2", kind: "sense", cable: true,
    blurb: "Tells you when a plant is thirsty.",
    words: /soil|plants?\b|water(ing)? (my|the|a)|thirsty|basil|garden|herb|moisture/i,
    wires: [{ pin: "VCC", to: "3V3" }, { pin: "AOUT", to: "GP28" }, { pin: "GND", to: "GND" }],
    mA: { typical: 5, peak: 6 }, price: 3,
    signals: [pct("soil.moisture", "Soil moisture", 55)],
    tip: "Calibrate it: note the raw value in dry air and in a glass of water, then edit DRY and WET in main.py. Keep the electronics end out of the soil.",
  },
  {
    id: "screen", name: "Little screen", module: "SSD1306 0.96\" OLED, 128×64 (I²C, address 0x3C)", kind: "act",
    blurb: "Shows a live reading. Can flash an alert.",
    words: /screen|display|show(s|ing)? (me|the|a)?|read-?out|oled|monitor|clock|tells? me/i,
    face: { w: 28, h: 28, depth: 8, cuts: [{ shape: "rect", w: 24.5, h: 14, y: 1.5 }] },
    wires: [{ pin: "VCC", to: "3V3" }, { pin: "SDA", to: "GP4" }, { pin: "SCL", to: "GP5" }, { pin: "GND", to: "GND" }],
    mA: { typical: 12, peak: 25 }, price: 4,
    actions: [{ id: "screen.alert", label: "Flash the screen", unit: "", min: 0, max: 1, usual: 1, toggle: true }],
    tip: "Check the pin order printed on yours. Some boards swap VCC and GND.",
  },
  {
    id: "lamp", name: "Status light", module: "5 mm LED + 330 Ω resistor", kind: "act",
    blurb: "One small, friendly light.",
    words: /\bled\b|status light|indicator|glow|blink|pilot light/i,
    face: { w: 9, h: 9, depth: 10, cuts: [{ shape: "circle", d: 5.2 }] },
    wires: [{ pin: "LONG LEG", to: "GP10", note: "through the 330 Ω resistor" }, { pin: "SHORT LEG", to: "GND" }],
    mA: { typical: 4, peak: 5 }, price: 0.2, extras: [{ name: "330 Ω resistor", price: 0.1 }],
    actions: [level("lamp.glow", "Status light")],
    tip: "The long leg is positive. Don't skip the resistor.",
  },
  {
    id: "lights", name: "Light bar", module: "8 × WS2812 RGB stick", kind: "act",
    blurb: "Eight colour LEDs in a row.",
    words: /colou?r|rgb|neopixel|light bar|night ?light|lights? up|mood|lamp|turns? (red|green|blue)|\b(red|green|blue|amber)\b/i,
    face: { w: 53, h: 12, depth: 8, cuts: [{ shape: "rect", w: 51, h: 6 }] },
    wires: [{ pin: "5V", to: "LOAD" }, { pin: "DIN", to: "GP11" }, { pin: "GND", to: "GND" }],
    mA: { typical: 60, peak: 160 }, price: 4,
    actions: [level("lights.red", "Light bar red"), level("lights.green", "Light bar green"), level("lights.blue", "Light bar blue"), level("lights.amber", "Light bar amber")],
    tip: "Firmware caps brightness to keep the current sensible. If colours flicker on USB power, add a 74AHCT125 level shifter on DIN.",
  },
  {
    id: "buzzer", name: "Buzzer", module: "Passive piezo buzzer, 12 mm", kind: "act",
    blurb: "Beeps at any pitch.",
    words: /buzz|beep|alarm|sound|chime|ring|noise|doorbell|siren|tone/i,
    face: { w: 14, h: 14, depth: 11, cuts: [{ shape: "circle", d: 3 }, { shape: "circle", d: 2, x: 3.6 }, { shape: "circle", d: 2, x: -3.6 }, { shape: "circle", d: 2, y: 3.6 }, { shape: "circle", d: 2, y: -3.6 }] },
    wires: [{ pin: "+", to: "GP8", note: "through a 100 Ω resistor" }, { pin: "−", to: "GND" }],
    mA: { typical: 5, peak: 15 }, price: 1, extras: [{ name: "100 Ω resistor", price: 0.1 }],
    actions: [{ id: "buzzer.beep", label: "Beep", unit: "Hz", min: 200, max: 4000, usual: 1200 }],
    tip: "Get a passive piezo. An active buzzer only plays one note.",
  },
  {
    id: "servo", name: "Servo arm", module: "SG90 micro servo", kind: "act",
    blurb: "An arm that moves to an angle, 0 to 180°.",
    words: /servo|\barm\b|wave[sd]? (a|its|the)|flag|lid|latch|open(s|ing)? (the|a)|lever|flip|pointer|points|feeder|feed\b|gate|curtain|robot/i,
    face: { w: 33, h: 13.5, depth: 24, cuts: [{ shape: "rect", w: 23, h: 12.6 }, { shape: "circle", d: 1.8, x: -13.9 }, { shape: "circle", d: 1.8, x: 13.9 }] },
    wires: [{ pin: "RED", to: "LOAD" }, { pin: "ORANGE", to: "GP12" }, { pin: "BROWN", to: "GND" }],
    mA: { typical: 120, peak: 650 }, price: 3, extras: [{ name: "470 µF capacitor across servo power", price: 0.3 }],
    actions: [{ id: "servo.angle", label: "Servo arm", unit: "°", min: 0, max: 180, usual: 90 }],
    tip: "It pushes about 1 kg at 1 cm from the shaft, less further out. Keep fingers clear while testing.",
  },
  {
    id: "pump", name: "Water pump", module: "5 V mini submersible pump + logic-level MOSFET module", kind: "act", cable: true,
    blurb: "Gives a timed drink, then waits a minute.",
    words: /pump|water(s|ing)?\b (my|the|a|it|them|itself)|irrigat|self-water/i,
    inside: { name: "MOSFET module", w: 34, h: 17, depth: 12 },
    wires: [{ pin: "MOSFET SIG", to: "GP9" }, { pin: "MOSFET VIN", to: "LOAD" }, { pin: "MOSFET GND", to: "GND" }, { pin: "PUMP", to: "LOAD", note: "to the MOSFET module's output terminals, not the Pico" }],
    mA: { typical: 150, peak: 385 }, price: 5, extras: [{ name: "1N5819 diode across the pump", price: 0.1 }],
    actions: [{ id: "pump.dose", label: "Pump water for", unit: "s", min: 1, max: 10, usual: 3 }],
    tip: "Use a module that switches fully at 3.3 V. Put the tube's end above the waterline, or it will siphon the tank dry.",
  },
  {
    id: "wheels", name: "Wheels", module: "2 × N20 6 V 100 rpm gearmotors + 43 mm wheels + DRV8833 driver", kind: "act",
    blurb: "Two driven wheels. Turns your build into a rover.",
    words: /wheel|rover|drives?\b|car\b|vehicle|roams?|robot (that|which) (moves|drives|follows)|follows? me|buggy/i,
    inside: { name: "DRV8833 driver", w: 20, h: 18, depth: 8 },
    wires: [
      { pin: "DRV IN1", to: "GP16" }, { pin: "DRV IN2", to: "GP17" }, { pin: "DRV IN3", to: "GP18" }, { pin: "DRV IN4", to: "GP19" },
      { pin: "DRV VM", to: "LOAD" }, { pin: "DRV SLP", to: "3V3", note: "marked EEP on some boards" }, { pin: "DRV GND", to: "GND" },
    ],
    mA: { typical: 240, peak: 900 }, price: 14,
    actions: [level("wheels.forward", "Drive forward", 60), level("wheels.back", "Drive back", 50), level("wheels.turn", "Spin on the spot", 50)],
    tip: "OUT1/OUT2 go to the left motor, OUT3/OUT4 to the right. If a wheel runs backwards, swap its two wires. Test with the wheels off the table.",
  },
];

export const PART = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, Part>;
export const SIGNALS = PARTS.flatMap((p) => p.signals ?? []);
export const ACTIONS = PARTS.flatMap((p) => p.actions ?? []);
export const SIGNAL = Object.fromEntries(SIGNALS.map((s) => [s.id, s])) as Record<string, Signal>;
export const ACTION = Object.fromEntries(ACTIONS.map((a) => [a.id, a])) as Record<string, Action>;
export const partOf = (id: string) => PART[id.split(".")[0] as PartId] as Part | undefined;

/** Raspberry Pi Pico header positions, from the official pinout. */
export const PICO_PINS: string[] = [
  "GP0", "GP1", "GND", "GP2", "GP3", "GP4", "GP5", "GND", "GP6", "GP7", "GP8", "GP9", "GND", "GP10", "GP11", "GP12", "GP13", "GND", "GP14", "GP15",
  "GP16", "GP17", "GND", "GP18", "GP19", "GP20", "GP21", "GND", "GP22", "RUN", "GP26", "GP27", "GND", "GP28", "ADC_VREF", "3V3", "3V3_EN", "GND", "VSYS", "VBUS",
];
