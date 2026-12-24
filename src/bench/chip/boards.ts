// The boards a design can go on: what each has room for, which pin does what, and the few lines of Verilog that differ from board to board.
import { num, module, type Mod } from "./hdl";
import type { Chip } from "./cells";
import type { Plan } from "./whole";

type Lamps = { pins: string[]; /** Lit, or pressed, when the pin is 0. */ low: boolean; /** Kind of pin, if it isn't the usual 3.3 volts. */ io?: string };
export type Part = { name: string; /** 4-input lookup tables. */ cells: number; blocks: number; /** Big single-port memories, 256 Kbit each. */ huge: number; times: number; price: number };
export type Board = {
  name: string; fpga: string; family: "ice40" | "gowin" | "ecp5"; /** The crystal, in Hz, and its pin. */ hz: number; clock: string; /** Clock used when there is a screen, as near 25.175 MHz as the board gets. */ video: number; /** The same board with different chips on, smallest first. */ parts: Part[]; fit: Chip;
  lights: Lamps; keys: Lamps & { say: string }; /** Into the chip, out of it. */ serial: [string, string]; /** Four wires to a Pico: clock, data, select, ready. */ pico: string[]; /** Places for a loudspeaker filter, and for an amplifier board; the first one that is free gets used. */ pin: string[]; i2s: string[][];
  hdmi: "pmod" | "pairs" | "serial"; /** Data 0, 1, 2 and the clock, positive then negative side. */ tmds?: [string[], string[]]; vga?: { red: string[]; green: string[]; blue: string[]; hs: string; vs: string; pmod?: boolean };
  build: { file: string; tool: string; load: string }; /** What could not be looked up, said plainly. */ doubts: Partial<Record<"price" | "part" | "keys" | "lights" | "vga" | "hdmi" | "load" | "speed", string>>; /** Where the pins and sizes come from. */ from: string[];
};
export type BoardId = "nano9k" | "nano20k" | "icebreaker" | "colorlight" | "ulx3s";

// Delays: what one step costs with a typical wire. iCE40 from Project IceStorm's measured table, Gowin from the DS117 and DS102 data sheets with wires at about the same again, ECP5 rounded from similar chips.
const ICE: Chip = { blocks: [[256, 16], [512, 8], [1024, 4], [2048, 2]], by: 16, loose: false, ns: { out: 1.4, level: 3.6, carry: 0.3, ride: 4.6, memory: 3.6, big: 11.2, times: 12, setup: 0.1 } };
const GOWIN: Chip = { blocks: [[512, 32], [1024, 16], [2048, 8], [4096, 4], [8192, 2], [16384, 1]], small: 4, by: 18, loose: true, ns: { out: 0.76, level: 1.6, carry: 0.1, ride: 1.5, memory: 5.1, big: 5.1, times: 8, setup: 0.6 } };
const FAST: Chip = { ...GOWIN, ns: { out: 0.4, level: 1.1, carry: 0.06, ride: 1, memory: 3.5, big: 3.5, times: 6, setup: 0.4 } }, ECP: Chip = { blocks: [[512, 32], [1024, 16], [2048, 8], [4096, 4], [8192, 2], [16384, 1]], small: 4, by: 18, loose: true, ns: { out: 0.6, level: 1.2, carry: 0.08, ride: 1, memory: 5.6, big: 5.6, times: 6, setup: 0.4 } };
const GIT = "https://raw.githubusercontent.com/", APICULA = `${GIT}YosysHQ/apicula/master/examples/`, LITEX = `${GIT}litex-hub/litex-boards/master/litex_boards/platforms/`;

/** Cheapest first: that is the order they are tried in. */
export const BOARDS: Record<BoardId, Board> = {
  nano9k: {
    name: "Tang Nano 9K", fpga: "GW1NR-LV9QN88PC6/I5", family: "gowin", hz: 27e6, clock: "52", video: 25.2e6, parts: [{ name: "GW1NR-9", cells: 8640, blocks: 26, huge: 0, times: 20, price: 23 }], fit: GOWIN,
    lights: { pins: ["10", "11", "13", "14", "15", "16"], low: true, io: "LVCMOS18" }, keys: { pins: ["3", "4"], low: true, io: "LVCMOS18", say: "the two small buttons on the board" }, serial: ["18", "17"], pico: ["25", "26", "27", "28"], pin: ["33", "31"], i2s: [["33", "34", "35"], ["31", "32", "36"]],
    hdmi: "pairs", tmds: [["71", "73", "75", "69"], ["70", "72", "74", "68"]], vga: { red: ["40", "41", "42", "51"], green: ["53", "54", "55", "56"], blue: ["57", "33", "34", "35"], hs: "29", vs: "30" }, build: { file: "tangnano9k.cst", tool: "--device GW1NR-LV9QN88PC6/I5 --vopt family=GW1N-9C|GW1N-9C", load: "openFPGALoader -b tangnano9k" },
    doubts: { price: "$23.37 in the one shop listing found; it was $14.99 in January 2022.", keys: "The buttons are taken to read 0 when pressed, from their pull-up setting; no page says so outright." }, from: [`${APICULA}tangnano9k.cst`, `${LITEX}sipeed_tang_nano_9k.py`, "https://wiki.sipeed.com/hardware/en/tang/Tang-Nano-9K/Nano-9K.html"],
  },
  nano20k: {
    name: "Tang Nano 20K", fpga: "GW2AR-LV18QN88C8/I7", family: "gowin", hz: 27e6, clock: "4", video: 25.2e6, parts: [{ name: "GW2AR-18", cells: 20736, blocks: 46, huge: 0, times: 48, price: 25 }], fit: FAST,
    lights: { pins: ["15", "16", "17", "18", "19", "20"], low: true }, keys: { pins: ["88", "87"], low: false, say: "the two small buttons on the board" }, serial: ["70", "69"], pico: ["73", "72", "71", "75"], pin: ["52"], i2s: [["52", "53", "74"]],
    hdmi: "pairs", tmds: [["35", "37", "39", "33"], ["36", "38", "40", "34"]], vga: { red: ["25", "26", "27", "28"], green: ["29", "30", "31", "77"], blue: ["41", "42", "48", "49"], hs: "76", vs: "80" }, build: { file: "tangnano20k.cst", tool: "--device GW2AR-LV18QN88C8/I7 --vopt family=GW2A-18C|GW2A-18C", load: "openFPGALoader -b tangnano20k" },
    doubts: { price: "$25 is a May 2023 price.", keys: "The buttons are taken to read 1 when pressed, from a setting in one example; if they work backwards, swap that in top.v.", hdmi: "The clock generator's DEVICE name for this chip, GW2AR-18C, is from memory: the example it was copied from is for the 9K." }, from: [`${APICULA}tangnano20k.cst`, `${LITEX}sipeed_tang_nano_20k.py`, "https://wiki.sipeed.com/hardware/en/tang/tang-nano-20k/nano-20k.html"],
  },
  icebreaker: {
    name: "iCEBreaker", fpga: "iCE40UP5K-SG48", family: "ice40", hz: 12e6, clock: "35", video: 25.125e6, parts: [{ name: "iCE40UP5K", cells: 5280, blocks: 30, huge: 4, times: 8, price: 69 }], fit: ICE,
    lights: { pins: ["26", "27", "25", "23", "21"], low: false }, keys: { pins: ["20", "19", "18"], low: false, say: "the three buttons on the snap-off end" }, serial: ["6", "9"], pico: ["27", "25", "21", "26"], pin: ["4", "23"], i2s: [["4", "2", "47"], ["26", "23", "21"]],
    hdmi: "pmod", vga: { red: ["4", "2", "47", "45"], blue: ["3", "48", "46", "44"], green: ["43", "38", "34", "31"], hs: "42", vs: "36", pmod: true }, build: { file: "icebreaker.pcf", tool: "--up5k --package sg48", load: "iceprog" },
    doubts: { price: "$69 on Crowd Supply; SparkFun asked $84.95.", vga: "The Pmod VGA pins come from a search result, not from its maker's sheet. Check the letters printed on it before plugging it in.", lights: "Two copies of the pin list put the five lights in a different order, so the running light may jump about.", keys: "The buttons are taken to read 1 when pressed, from their names in the pin list." }, from: [`${GIT}YosysHQ/icestorm/master/examples/icebreaker/icebreaker.pcf`, `${GIT}icebreaker-fpga/icebreaker-verilog-examples/main/icebreaker/icebreaker.pcf`, `${GIT}icebreaker-fpga/icebreaker-verilog-examples/main/icebreaker/dvi-12bit/dvi-12bit.v`, "Lattice FPGA-DS-02008"],
  },
  colorlight: {
    name: "Colorlight i5", fpga: "LFE5U-25F-6BG381C", family: "ecp5", hz: 25e6, clock: "P3", video: 25e6, parts: [{ name: "LFE5U-25F", cells: 24288, blocks: 56, huge: 0, times: 28, price: 70 }], fit: ECP,
    lights: { pins: ["U16"], low: true }, keys: { pins: ["C17", "B18"], low: true, say: "two buttons you wire from the holes marked C17 and B18 to ground" }, serial: ["H18", "J17"], pico: ["J20", "L18", "M18", "N17"], pin: ["G20"], i2s: [["G20", "K20", "L20"]],
    hdmi: "serial", tmds: [["G19", "E20", "C20", "J19"], []], build: { file: "colorlight_i5.lpf", tool: "--25k --package CABGA381|", load: "openFPGALoader -b colorlight-i5" },
    doubts: { price: "The price, with the base board it needs, is a guess.", load: "The upload command's board name is from memory.", speed: "The delays used for this chip are rounded from similar ones." }, from: [`${LITEX}colorlight_i5.py`, "Lattice DS1044"],
  },
  ulx3s: {
    name: "ULX3S", fpga: "LFE5U-6BG381C", family: "ecp5", hz: 25e6, clock: "G2", video: 25e6, parts: [{ name: "LFE5U-12F", cells: 12000, blocks: 32, huge: 0, times: 28, price: 145 }, { name: "LFE5U-85F", cells: 83640, blocks: 208, huge: 0, times: 156, price: 235 }], fit: ECP,
    lights: { pins: ["B2", "C2", "C1", "D2", "D1", "E2", "E1", "H3"], low: false }, keys: { pins: ["U1", "H16", "R1", "T1"], low: false, say: "the left and right buttons, and the two fire buttons" }, serial: ["M1", "L4"], pico: ["B11", "A10", "A9", "B9"], pin: ["E4"], i2s: [["C11", "A11", "B10"]],
    hdmi: "serial", tmds: [["A16", "A14", "A12", "A17"], []], vga: { red: ["A7", "C8", "C6", "A6"], green: ["A4", "A2", "C4", "F4"], blue: ["A8", "B8", "C7", "B6"], hs: "G3", vs: "H4" }, build: { file: "ulx3s.lpf", tool: "--85k --package CABGA381|0x41113043", load: "openFPGALoader -b ulx3s" },
    doubts: { price: "$145 with the 12F chip and $235 with the 85F, on Crowd Supply.", part: "How much the 12F chip holds is from memory.", speed: "The delays used for this chip are rounded from similar ones." }, from: [`${GIT}emard/ulx3s-misc/master/constraints/ulx3s_v20.lpf`, `${GIT}lawrie/ulx3s_examples/master/hdmi/clk_25_250_125_25.v`, "Lattice DS1044"],
  },
};
/** How a picture has to leave the chip for this board's socket. */
export const wayOut = (b: Board, out: string) => (out === "vga" ? "vga" : b.hdmi === "pmod" ? "rgb" : "tmds") as "vga" | "rgb" | "tmds";
/** Clock the chip runs at. Pictures need their own; everything else runs straight off the crystal. */
export const clockOf = (b: Board, screen: boolean) => (screen ? b.video : b.hz);

/** For the ECP5: two bits at a time at five times the pixel clock, and the pin sends one on each half of a tick. */
export const pairs = (): Mod => module("pairs", "Sends each 10-bit code two bits at a time, lowest first. Its clock is five times the pixel clock.", (m) => {
  const flip = m.in("flip", 1, "changes with every pixel"), codes = ["red", "green", "blue"].map((c) => m.in(c, 10)), s = m.reg("s", 2, 0, "flip, a little later"), take = m.wire("take", s.odd(), "a new code has been steady for a tick or two"); m.clock(() => s.set(s.shl(1).or(flip.zx(2))));
  [...codes, num(0b0000011111, 10)].forEach((c, i) => { const n = ["red", "green", "blue", "beat"][i], r = m.reg(`${n}_bits`, 10); m.clock(() => m.when(take, () => r.set(c), () => r.set(r.shr(2)))); m.out(`${n}_now`, r.low(2), i === 3 ? "the pixel clock itself: five up, five down" : undefined); });
});

type Port = { way: "input" | "output"; n: string; pins: string[]; says: string; io?: string; pull?: boolean; fast?: boolean };
/** The outermost module, with one port for every pin the design uses, and the file that says which pin that is. */
export function wrap(b: Board, p: Plan, chip: Mod, out: string): { verilog: string; pins: Port[]; more: string } {
  const ports: Port[] = [], body: string[] = [], tie: Record<string, string> = {}, taken = new Set<string>(), screen = p.kind === "gpu" || p.kind === "console";
  const port = (way: Port["way"], n: string, pins: string[], says: string, o: Partial<Port> = {}) => { for (const x of pins) { if (taken.has(x)) throw new Error(`${b.name}: pin ${x} is used twice`); taken.add(x); } ports.push({ way, n, pins, says, ...o }); return n; }, wire = (n: string, w = 1) => (body.push(`  wire ${w > 1 ? `[${w - 1}:0] `.padEnd(6) : ""}${n};`), n), say = (s: string) => body.push(`  // ${s}`), line = (s: string) => body.push("  " + s);
  port("input", "clk_in", [b.clock], `${b.hz / 1e6} MHz from the board`); const way = screen ? wayOut(b, out) : "vga", codes = way === "tmds";
  // The clock.
  wire("clk"); wire("steady"); let more = "";
  if (!screen || (b.family === "ecp5" && !codes)) { line("assign clk = clk_in;"); line("assign steady = 1'b1;"); }
  else if (b.family === "ice40") { say("Clock generator: 12 MHz times 67, divided by 32, is 25.125 MHz."); line(`SB_PLL40_PAD #(.FEEDBACK_PATH("SIMPLE"), .DIVR(4'b0000), .DIVF(7'b1000010), .DIVQ(3'b101), .FILTER_RANGE(3'b001)) pll (.PACKAGEPIN(clk_in), .PLLOUTGLOBAL(clk), .RESETB(1'b1), .BYPASS(1'b0), .LOCK(steady));`); }
  else if (b.family === "gowin") {
    wire("fast"); say("Clock generator: 27 MHz times 14, divided by 3, is 126 MHz. A fifth of that is 25.2 MHz.");
    line(`rPLL #(.FCLKIN("27"), .DYN_IDIV_SEL("false"), .IDIV_SEL(2), .DYN_FBDIV_SEL("false"), .FBDIV_SEL(13), .DYN_ODIV_SEL("false"), .ODIV_SEL(4), .PSDA_SEL("0000"), .DYN_DA_EN("true"), .DUTYDA_SEL("1000"), .CLKOUT_FT_DIR(1'b1), .CLKOUTP_FT_DIR(1'b1), .CLKOUT_DLY_STEP(0), .CLKOUTP_DLY_STEP(0),`);
    line(`  .CLKFB_SEL("internal"), .CLKOUT_BYPASS("false"), .CLKOUTP_BYPASS("false"), .CLKOUTD_BYPASS("false"), .DYN_SDIV_SEL(2), .CLKOUTD_SRC("CLKOUT"), .CLKOUTD3_SRC("CLKOUT"), .DEVICE("${b.fpga.startsWith("GW2") ? "GW2AR-18C" : "GW1N-9C"}")) pll (`);
    line(`  .CLKIN(clk_in), .CLKFB(1'b0), .RESET(1'b0), .RESET_P(1'b0), .FBDSEL(6'd0), .IDSEL(6'd0), .ODSEL(6'd0), .PSDA(4'd0), .DUTYDA(4'd0), .FDLY(4'd0), .CLKOUT(fast), .LOCK(steady), .CLKOUTP(), .CLKOUTD(), .CLKOUTD3());`); line(`CLKDIV #(.DIV_MODE("5")) slower (.HCLKIN(fast), .RESETN(steady), .CLKOUT(clk));`);
  } else {
    wire("fast"); wire("around"); say("Clock generator: 25 MHz times 20 is 500 MHz inside; a quarter of that sends bits two at a time, a twentieth is the pixel clock.");
    line(`(* ICP_CURRENT="12" *) (* LPF_RESISTOR="8" *) (* MFG_ENABLE_FILTEROPAMP="1" *) (* MFG_GMCREF_SEL="2" *)`); line(`EHXPLLL #(.PLLRST_ENA("DISABLED"), .INTFB_WAKE("DISABLED"), .STDBY_ENABLE("DISABLED"), .DPHASE_SOURCE("DISABLED"), .OUTDIVIDER_MUXA("DIVA"), .CLKI_DIV(1), .CLKFB_DIV(10), .FEEDBK_PATH("INT_OP"),`);
    line(`  ${["OP", "OS", "OS2"].map((k, i) => `.CLK${k}_ENABLE("ENABLED"), .CLK${k}_DIV(${[2, 4, 20][i]}), .CLK${k}_CPHASE(0), .CLK${k}_FPHASE(0)`).join(", ")}) pll (`); line("  .CLKI(clk_in), .CLKFB(around), .CLKINTFB(around), .CLKOP(), .CLKOS(fast), .CLKOS2(clk), .RST(1'b0), .STDBY(1'b0), .PHASESEL0(1'b0), .PHASESEL1(1'b0), .PHASEDIR(1'b0), .PHASESTEP(1'b0), .PLLWAKESYNC(1'b0), .ENCLKOP(1'b0), .LOCK(steady));");
  }
  // Wires to a Pico, buttons, lights, the serial port.
  if (p.kind === "gpu" || p.kind === "sound") { port("input", "sck", [b.pico[0]], "from the Pico", { pull: true }); port("input", "mosi", [b.pico[1]], "from the Pico", { pull: true }); port("input", "cs", [b.pico[2]], "from the Pico, low while it sends", { pull: true }); Object.assign(tie, { sck: "sck", mosi: "mosi", cs: "cs" }); }
  if (p.kind === "gpu") tie.ready = port("output", "ready", [b.pico[3]], "to the Pico: room for more");
  if (p.kind === "cpu" || p.kind === "console") {
    tie.rx = port("input", "rx", [b.serial[0]], "serial in", { pull: true }); tie.tx = port("output", "tx", [b.serial[1]], "serial out, 115200 baud"); const n = p.keys, on = b.keys.low ? "~" : "", keys = port("input", "keys", b.keys.pins.slice(0, n), `${b.keys.say}: ${b.keys.low ? "0" : "1"} when pressed`, { io: b.keys.io, pull: b.keys.low }); wire("held", n);
    if (p.kind === "console" && n === 2) { port("input", "pad", b.pico.slice(0, 2), "left and right again for bigger buttons or a Pico: 0 when pressed", { pull: true }); say("Either set of buttons will do."); line(`assign held = ${on}${keys} | ~pad;`); } else line(`assign held = ${on}${keys};`); tie.keys = "held";
    if (p.kind === "cpu") { port("output", "tx_too", [[...b.pico, ...b.pin].find((x) => !b.lights.pins.includes(x))!], "the same, for a Pico to read"); line("assign tx_too = tx;"); }
  }
  // The picture.
  if (screen) {
    if (codes) {
      for (const c of ["red", "green", "blue"]) tie[`tmds_${c}`] = wire(c, 10); const [pos, neg] = b.tmds!, lanes = ["blue", "green", "red"];
      if (b.hdmi === "pairs") {
        const io = b.fpga.startsWith("GW2") ? "LVDS25" : "LVDS25E", buf = b.fpga.startsWith("GW2") ? "TLVDS_OBUF" : "ELVDS_OBUF"; port("output", "tmds_p", pos.slice(0, 3), "HDMI socket: blue, green, red", { io, fast: true }); port("output", "tmds_n", neg.slice(0, 3), "the same upside down", { io, fast: true }); port("output", "tmds_clk_p", [pos[3]], "HDMI socket: the pixel clock", { io, fast: true }); port("output", "tmds_clk_n", [neg[3]], "the same upside down", { io, fast: true }); wire("bits", 3); say("The chip's own serialisers send ten bits a pixel, bit 0 first.");
        lanes.forEach((c, i) => { line(`OSER10 send_${c} (.PCLK(clk), .FCLK(fast), .RESET(~steady), ${Array.from({ length: 10 }, (_, k) => `.D${k}(${c}[${k}])`).join(", ")}, .Q(bits[${i}]));`); line(`${buf} pair_${c} (.I(bits[${i}]), .O(tmds_p[${i}]), .OB(tmds_n[${i}]));`); }); line(`${buf} pair_clk (.I(clk), .O(tmds_clk_p), .OB(tmds_clk_n));`);
      } else {
        port("output", "tmds", pos, "HDMI socket: blue, green, red, clock. The other half of each pair follows by itself", { io: "LVCMOS33D", fast: true }); for (const c of [...lanes, "beat"]) wire(`${c}_now`, 2); say("Marks every pixel for the faster clock, so it takes each code while it is steady."); line("reg flip = 1'b0;"); line("always @(posedge clk) flip <= ~flip;"); line(`pairs shift (.clk(fast), .flip(flip), ${["red", "green", "blue"].map((c) => `.${c}(${c})`).join(", ")}, ${["red", "green", "blue", "beat"].map((c) => `.${c}_now(${c}_now)`).join(", ")});`);
        [...lanes, "beat"].forEach((c, i) => line(`ODDRX1F send_${c} (.SCLK(fast), .RST(1'b0), .D0(${c}_now[0]), .D1(${c}_now[1]), .Q(tmds[${i}]));`)); more = "pairs";
      }
    } else if (way === "rgb") {
      const at: [string, string, string[]][] = [["dvi_red", "red", ["48", "2", "3", "4"]], ["dvi_green", "green", ["44", "45", "46", "47"]], ["dvi_blue", "blue", ["34", "36", "42", "43"]], ["dvi_hs", "hsync", ["31"]], ["dvi_vs", "vsync", ["28"]], ["dvi_de", "de", ["32"]]]; for (const [n, c, pins] of at) { port("output", n, pins, `DVI Pmod: ${c === "de" ? "picture showing" : c}`); tie[c] = wire(c, pins.length); } port("output", "dvi_ck", ["38"], "DVI Pmod: pixel clock");
      say("Every pin leaves through its own register, and the clock goes out upside down, so the rest is steady when it rises."); for (const [n, c, pins] of at) pins.forEach((_, i) => { const x = pins.length > 1 ? `[${i}]` : ""; line(`SB_IO #(.PIN_TYPE(6'b01_0100)) ${n}${pins.length > 1 ? i : ""}_pin (.PACKAGE_PIN(${n}${x}), .OUTPUT_CLK(clk), .D_OUT_0(${c}${x}));`); }); line("SB_IO #(.PIN_TYPE(6'b01_0000)) dvi_ck_pin (.PACKAGE_PIN(dvi_ck), .OUTPUT_CLK(clk), .D_OUT_0(1'b0), .D_OUT_1(1'b1));");
    } else { const v = b.vga!; for (const c of ["red", "green", "blue"] as const) tie[c] = port("output", c, v[c], "VGA, lowest bit first"); tie.hsync = port("output", "hsync", [v.hs], "VGA"); tie.vsync = port("output", "vsync", [v.vs], "VGA"); }
  }
  // Sound.
  if (p.kind === "sound" || p.kind === "console") {
    if (p.audio === "i2s") { const g = b.i2s.find((l) => !l.some((x) => taken.has(x)))!; tie.bclk = port("output", "bclk", [g[0]], "amplifier board: BCLK"); tie.lrclk = port("output", "lrclk", [g[1]], "amplifier board: LRC"); tie.din = port("output", "din", [g[2]], "amplifier board: DIN"); }
    else if (b === BOARDS.ulx3s) { tie.speaker = wire("speaker"); port("output", "audio_l", ["E4", "D3", "C3", "B3"], "the board's own sound socket"); port("output", "audio_r", ["A3", "B5", "D5", "C5"], "the other side"); line("assign audio_l = {4{speaker}};"); line("assign audio_r = {4{speaker}};"); }
    else tie.speaker = port("output", "speaker", [b.pin.find((x) => !taken.has(x))!], "through a resistor and a capacitor to an amplifier");
  }
  if (p.kind === "cpu" || p.kind === "console") {
    const l = b.lights.pins.filter((x) => !taken.has(x)); wire("lit", 8); tie.leds = "lit"; if (l.length) { port("output", "lights", l, b.lights.low ? "lit by a 0" : "lit by a 1", { io: b.lights.io }); line(`assign lights = ${b.lights.low ? "~" : ""}lit${l.length === 8 ? "" : l.length === 1 ? "[0]" : `[${l.length - 1}:0]`};`); }
  }
  if (b === BOARDS.ulx3s) { port("output", "wifi_gpio0", ["L2"], "kept high, or the board's Wi-Fi chip takes over"); line("assign wifi_gpio0 = 1'b1;"); }
  tie.steady = "steady"; const all = chip.nets.filter((n) => n.kind === "in" || n.kind === "out"); line(`${chip.name} chip (.clk(clk), ${all.map((n) => `.${n.name}(${tie[n.name] ?? ""})`).join(", ")});`);
  const head = ports.map((q, i) => `  ${q.way.padEnd(6)} wire ${q.pins.length > 1 ? `[${q.pins.length - 1}:0]` : "     "} ${(q.n + (i < ports.length - 1 ? "," : "")).padEnd(12)} // ${q.says}`); return { verilog: `// Everything that is particular to the ${b.name}: its clock, its pins and the way its sockets are driven.\nmodule top (\n${head.join("\n")}\n);\n${body.join("\n")}\nendmodule\n`, pins: ports, more };
}
/** The pin file, in the form each maker's tools want. */
export function pinFile(b: Board, pins: Port[]): string {
  const each = pins.flatMap((q) => q.pins.map((at, i) => ({ q, at, n: q.pins.length > 1 ? `${q.n}[${i}]` : q.n }))), head = `# Which pin does what on the ${b.name}.`;
  if (b.family === "ice40") return [head, ...each.map(({ q, at, n }) => `set_io ${q.pull ? "-pullup yes " : ""}${n} ${at}`)].join("\n") + "\n";
  if (b.family === "gowin") return [head.replace("#", "//"), ...each.flatMap(({ q, at, n }) => [`IO_LOC "${n}" ${at};`, `IO_PORT "${n}" IO_TYPE=${q.io ?? "LVCMOS33"} PULL_MODE=${q.pull ? "UP" : "NONE"}${q.io === "LVDS25E" ? " DRIVE=8" : ""};`])].join("\n") + "\n";
  return [head, "BLOCK RESETPATHS;", "BLOCK ASYNCPATHS;", ...(b === BOARDS.ulx3s ? ["SYSCONFIG CONFIG_IOVOLTAGE=3.3 COMPRESS_CONFIG=ON MCCLK_FREQ=62 SLAVE_SPI_PORT=DISABLE MASTER_SPI_PORT=ENABLE SLAVE_PARALLEL_PORT=DISABLE;"] : []), `FREQUENCY PORT "clk_in" ${b.hz / 1e6} MHZ;`, ...each.flatMap(({ q, at, n }) => [`LOCATE COMP "${n}" SITE "${at}";`, `IOBUF PORT "${n}" IO_TYPE=${q.io ?? "LVCMOS33"} PULLMODE=${q.pull ? "UP" : "NONE"}${q.fast ? " DRIVE=4" : ""};`])].join("\n") + "\n";
}
/** Commands for the open tools: make builds, make load sends it to the board, make check runs the chip in Icarus Verilog against the answer found here. */
export function makefile(b: Board, part: Part, chip: string, hz: number, big: boolean): string {
  const V = `top.v ${chip}.v`, [a, c] = b.build.tool.split("|"), pins = b.build.file, mhz = (hz / 1e6).toFixed(3), us = part.name === "LFE5U-12F" ? ["--25k --package CABGA381", "0x21111043"] : [a, c], T = "\t";
  const rules = b.family === "ice40" ? [`chip.json: ${V} $(wildcard *.hex)`, `${T}yosys -q -l yosys.log -p 'synth_ice40 -dsp ${big ? "-spram " : ""}-top top -json $@' ${V}`, `chip.asc: chip.json ${pins}`, `${T}nextpnr-ice40 ${us[0]} --freq ${mhz} --json chip.json --pcf ${pins} --asc $@`, "chip.bin: chip.asc", `${T}icepack chip.asc $@`]
    : b.family === "gowin" ? [`chip.json: ${V} $(wildcard *.hex)`, `${T}yosys -q -l yosys.log -p 'synth_gowin ${b.fpga.startsWith("GW2") ? "-family gw2a " : ""}-top top -json $@' ${V}`, `pnr.json: chip.json ${pins}`, `${T}nextpnr-himbaechel ${us[0]} --vopt cst=${pins} --freq ${mhz} --json chip.json --write $@`, "chip.fs: pnr.json", `${T}gowin_pack -d ${us[1]} -o $@ pnr.json`]
      : [`chip.json: ${V} $(wildcard *.hex)`, `${T}yosys -q -l yosys.log -p 'synth_ecp5 -top top -json $@' ${V}`, `chip.config: chip.json ${pins}`, `${T}nextpnr-ecp5 ${us[0]} --freq ${mhz} --json chip.json --lpf ${pins} --textcfg $@`, "chip.bit: chip.config", `${T}ecppack ${us[1] ? `--idcode ${us[1]} ` : ""}chip.config $@`];
  const out = b.family === "ice40" ? "chip.bin" : b.family === "gowin" ? "chip.fs" : "chip.bit"; return [`# Builds the chip for the ${b.name} with free tools. OSS CAD Suite from YosysHQ has all of them in one download.`, "# make check   runs the chip in Icarus Verilog and compares it with the Bench's own simulation. Do this first.", "# make         builds it, and says at the end how big and how fast it came out", "# make load    sends it to the board over USB", `all: ${out}`, ...rules, `load: ${out}`, `${T}${b.build.load} ${out}`, "check:", `${T}iverilog -g2001 -o check.vvp check.v ${chip}.v`, `${T}vvp -n check.vvp`, "clean:", `${T}rm -f chip.json pnr.json chip.asc chip.config ${out} check.vvp yosys.log`, ".PHONY: all load check clean", ""].join("\n");
}
