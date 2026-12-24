// The microphones, the ready-made module and the chips, as their own data sheets give them.

const INMP = "TDK INMP441 data sheet, DS-INMP441-00 rev 1.1", ICS = "TDK ICS-43434 data sheet, DS-000069 rev 1.2", S3 = "Espressif ESP32-S3 data sheet v2.2, table 5-6", PICO2 = "Raspberry Pi Pico 2 data sheet, section 5.3";
export type Curve = readonly (readonly [hz: number, db: number])[];
/** A microphone that sends numbers. Everything is for an ordinary one unless it says spread. */
export type Mic = {
  id: string; name: string; /** What 94 dB at 1 kHz comes out as, dB under full, and how far one may be from that. */ sens: number; spread: number; /** Its own hiss, as loud as this, dB(A). */ hiss: number;
  /** Where it starts to flatten the peaks, as a share of full. */ clip: number; /** Loudest steady note it takes before the peaks go wrong, dB. */ most: number;
  /** How it hears each note against 1 kHz, read off the sheet's drawing. */ hears: Curve; /** Corners where low notes fade, Hz: as many as it takes to match that drawing. */ low: readonly number[]; /** How far one may be from that drawing, dB: at 63 Hz, at 8 kHz, and at the notes between but not near 1 kHz (0 where the sheet says nothing). `sure` is whether the sheet says so. */ lean: { low: number; mid: number; high: number; sure: boolean };
  /** Samples a second it takes. */ rates: readonly (readonly [number, number])[]; /** Silent for this many samples after it's switched on. */ wakes: number; note?: string; source: string };
/** A module that gives a voltage, already weighed and averaged. */
export type Module = { id: string; name: string; /** dB for each volt. */ perVolt: number; volts: readonly [number, number]; range: readonly [number, number]; /** Its maker's word for how far off it may be, dB. */ spread: number; hears: readonly [number, number]; tau: number; mA: number; size: readonly [number, number]; source: string };
export type Chip = {
  id: string; name: string; /** Turns a second, Hz: what MicroPython sets, or the slower of two. */ hz: number;
  /** Turns for each kind of small step. */ turns: { load: number; store: number; sum: number; times: number; jump: number }; sure: string;
  /** Its voltage input. `off` is the most it may be out, volts, for inputs up to `to` volts. A Pico's error grows with the input and reaches `off` at `to`. */ input: { kind: "pico" | "s3"; pin: number; ranges: readonly { to: number; off: number }[]; sure: string }; /** Usual pins. */ pins: { SCK: number; WS: number; SD: number; A: number }; source: string };

export const MICS: Record<string, Mic> = {
  inmp441: { id: "inmp441", name: "INMP441 microphone board", sens: -26, spread: 3, hiss: 33, clip: 1, most: 117, low: [58.3], wakes: 4096, rates: [[7800, 50000]], lean: { low: 2, mid: 2, high: 2, sure: true }, source: INMP,
    hears: [[20, -11], [30, -7], [40, -4.8], [50, -3.6], [60, -2.9], [80, -1.7], [100, -1.15], [120, -0.75], [200, -0.25], [300, 0], [3000, 0], [4000, -0.1], [6000, -0.4], [8000, -0.8], [10000, -1.4], [12500, -2.2], [15000, -3], [18000, -3.7]] },
  ics43434: { id: "ics43434", name: "ICS-43434 microphone board", sens: -26, spread: 1, hiss: 29, clip: 0.8, most: 117, low: [38.5, 38.5], wakes: 640, rates: [[23000, 51600]], lean: { low: 2, mid: 0, high: 2, sure: false }, source: ICS, note: "Its maker has stopped making it, so buy it while shops still have it.",
    hears: [[10, -25.9], [20, -13.3], [30, -8], [40, -5.3], [50, -3.9], [60, -2.9], [80, -1.8], [100, -1.2], [200, -0.3], [500, 0], [1000, 0], [3000, 0.2], [5000, 0.6], [7000, 1.2], [8000, 1.5], [10000, 2.2], [12500, 3.8], [15000, 5.7], [17000, 7.2], [20000, 12]] } };
export const MODULES: Record<string, Module> = { sen0232: { id: "sen0232", name: "DFRobot SEN0232 sound level module", perVolt: 50, volts: [0.6, 2.6], range: [30, 130], spread: 1.5, hears: [31.5, 8500], tau: 0.125, mA: 22, size: [60, 43], source: "DFRobot's own page for SEN0232, wiki.dfrobot.com/SEN0232" } };

const M0 = "Arm Cortex-M0+ manual, table 3-1";
export const CHIPS: Record<string, Chip> = {
  rp2040: { id: "rp2040", name: "Raspberry Pi Pico (RP2040)", hz: 125e6, turns: { load: 2, store: 2, sum: 1, times: 1, jump: 2 }, sure: "Arm's own table. It takes the program to be in memory, as MicroPython keeps it.", input: { kind: "pico", pin: 28, ranges: [{ to: 3.3, off: 0.05 }], sure: "a guess of 1.5%: Raspberry Pi says only that its 3.3 V isn't very exact. The 30 mV it says the input loses on the way is allowed for in the program" }, pins: { SCK: 13, WS: 14, SD: 15, A: 28 }, source: `${M0}; ${PICO2}` },
  rp2350: { id: "rp2350", name: "Raspberry Pi Pico 2 (RP2350)", hz: 150e6, turns: { load: 2, store: 2, sum: 1, times: 1, jump: 3 }, sure: "Arm prints no table for this core. These are its slower cousin's, so a guess on the slow side.", input: { kind: "pico", pin: 28, ranges: [{ to: 3.3, off: 0.05 }], sure: "a guess, as for the Pico" }, pins: { SCK: 13, WS: 14, SD: 15, A: 28 }, source: PICO2 },
  "esp32-s3": { id: "esp32-s3", name: "ESP32-S3 board", hz: 160e6, turns: { load: 2, store: 2, sum: 1, times: 2, jump: 4 }, sure: "Its maker prints no table. These are guesses on the slow side.", input: { kind: "s3", pin: 4, ranges: [{ to: 1.6, off: 0.01 }, { to: 2.9, off: 0.05 }], sure: "its data sheet" }, pins: { SCK: 5, WS: 6, SD: 7, A: 4 }, source: S3 } };
/** A curve between its points, straight against the pitch as we hear it. */
export const along = (c: Curve, hz: number): number => { if (hz <= c[0][0]) return c[0][1] - 12 * Math.log2(c[0][0] / Math.max(1e-3, hz)); for (let i = 1; i < c.length; i++) if (hz <= c[i][0]) { const [a, x] = c[i - 1], [b, y] = c[i]; return x + ((y - x) * Math.log(hz / a)) / Math.log(b / a); } return c.at(-1)![1]; };
