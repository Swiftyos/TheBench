// Getting a picture out: screen timing, the palette, DVI encoding, and a monitor to look at it with.
import { both, cat, choose, count, either, first, module, num, rep, type Bits, type Mod } from "./hdl";

/** 640 × 480 at 60 Hz as published by VESA and in every monitor's manual. Dots across, lines down. */
export const SCREEN = { dots: 640, front: 16, sync: 96, back: 48, across: 800, lines: 480, below: 10, vsync: 2, above: 33, down: 525, mhz: 25.175, hz: 59.94 };
/** The sixteen colours it starts with, 4 bits each of red, green and blue: seven shades for shading, then plain ones. */
export const INKS = [0x112, 0x224, 0x237, 0x35a, 0x48c, 0x6ae, 0x9cf, 0xeff, 0x000, 0xfff, 0xe43, 0xf92, 0xfd4, 0x5b4, 0x2a7, 0xc5b];

/** The wires of a picture, and what each one says. */
export const PINS: Record<string, string> = { hsync: "low between lines", vsync: "low between pictures", de: "high while the picture is visible", red: "how much red", green: "how much green", blue: "how much blue" };

export type Raster = { /** Picture size; each pixel is one dot at 640 and two at 320. */ w: 320 | 640; /** Pixels in one memory word. */ per: 4 | 8; /** Draws each row just before the beam shows it, instead of keeping a whole picture. */ beam: boolean };
/** Counts dots and lines, fetches pixels, turns their numbers into colours. */
export const scan = (o: Raster): Mod => module("scan", "Counts dots and lines for the monitor, fetches the picture and looks up its colours.", (m) => {
  const S = SCREEN, wide = o.w === 640, step = o.per * (wide ? 1 : 2), bits = Math.log2(step), words = o.w / o.per, ab = Math.ceil(Math.log2((words * o.w * 3) / 4));
  const on = m.in("on", 1, "starts the picture"), word = m.in("word", o.per * 4, "pixels just fetched"), ink = m.in("ink", 1, "a new colour is coming in"), ink_at = m.in("ink_at", 4, "which colour"), ink_rgb = m.in("ink_rgb", 12, "its red, green and blue");
  const x = m.reg("x", 10, 0, "dot along the line, 0 to 799"), y = m.reg("y", 10, 0, "line, 0 to 524"), last = m.wire("last_dot", x.eq(S.across - 1)), end = m.wire("last_line", y.eq(S.down - 1));
  m.clock(() => m.when(on, () => { x.set(last.pick(0, x.add(1))); m.when(last, () => y.set(end.pick(0, y.add(1)))); }), `${S.across} dots a line, ${S.down} lines a picture`);
  const lit = m.reg("lit", 1, 1, "this line is in the picture"); m.clock(() => m.when(on.and(last), () => lit.set(end.or(lit.and(y.ne(S.lines - 1))))));
  const show = m.wire("show", both(x.at(9).and(x.at(8, 7).any()).not(), lit, on), "inside the visible picture: 640 is 512 and 128"), fetch = m.wire("get", show.and(x.low(bits).eq(0)), "time for the next word"), col = m.wire("col", x.at(9, bits));
  if (o.beam) {
    const row = wide ? y.low(9) : y.at(8, 1), first = wide ? S.down - 1 : S.down - 2;
    m.out("fetch", fetch, "read a word of pixels"); m.out("fetch_at", cat(row.at(0), col), "which row buffer, and how far along it");
    const at = y.eq(first), next = wide ? y.lt(S.lines - 1) : both(y.lt(S.lines - 2), y.at(0).not());
    m.out("next_row", both(on, x.eq(0), either(at, next)), "start drawing the next row now"); m.out("row", at.pick(0, row.add(1)), "the row to draw"); m.out("frame", both(on, x.eq(0), at), "a new picture starts");
  } else {
    const base = m.reg("base", ab, 0, "first word of this row"); m.clock(() => m.when(last, () => m.when(lit.not(), () => base.set(0), () => (wide ? base.set(base.add(words)) : m.when(y.at(0), () => base.set(base.add(words)))))), wide ? undefined : "every row is shown on two lines");
    m.out("fetch", fetch, "read a word of pixels"); m.out("fetch_at", base.add(col.zx(ab)), "word to fetch"); m.out("blank", both(on, x.eq(0), y.eq(S.lines)), "the last visible line is done");
  }
  // Fetching, shifting and colouring take a tick each, so the sync signals wait the same four ticks.
  const got = m.reg("got", 1, 0, "the word is here"), run = m.reg("run", o.per * 4, 0, "pixels waiting their turn, next one lowest"); m.clock(() => { got.set(fetch); m.when(got, () => run.set(word), () => (wide ? run.set(run.shr(4)) : m.when(x.at(0), () => run.set(run.shr(4))))); });
  const inks = m.mem("inks", 12, 16, { data: INKS, apart: true, says: "sixteen colours, 4 bits each of red, green and blue" }); m.clock(() => m.when(ink, () => m.store(inks, ink_at, ink_rgb))); const rgb = m.read("rgb", inks, run.low(4), undefined, "the colour of this dot");
  const h = m.wire("h", both(x.ge(S.dots + S.front), x.lt(S.dots + S.front + S.sync)).not(), "sync pulses go low"), v = m.wire("v", both(y.ge(S.lines + S.below), y.lt(S.lines + S.below + S.vsync)).not()), hs = m.reg("hs", 4, 15), vs = m.reg("vs", 4, 15), de = m.reg("ds", 4, 0), pix = m.reg("pix", 12, 0);
  m.clock(() => { hs.set(cat(hs.low(3), h)); vs.set(cat(vs.low(3), v)); de.set(cat(de.low(3), show)); pix.set(de.at(2).pick(rgb, 0)); }, "line everything up again");
  m.out("hsync", hs.top(), "low between lines"); m.out("vsync", vs.top(), "low between pictures"); m.out("de", de.top(), "high while the picture is visible"); m.out("red", pix.at(11, 8), "how much red"); m.out("green", pix.at(7, 4), "how much green"); m.out("blue", pix.at(3, 0), "how much blue");
});

/** The four words sent while the picture is off, picked by {c1, c0}, bit 9 first. From the DVI 1.0 standard. */
export const CONTROL = [0b1101010100, 0b0010101011, 0b0101010100, 0b1010101011];
/** One colour of a DVI cable: 8 bits become 10 with few changes and as many ones as noughts. */
export const tmds = (): Mod => module("tmds", "Turns 8 bits of one colour into the 10 bits a DVI cable carries, following the DVI 1.0 standard.", (m) => {
  const d = m.in("d", 8, "how bright this colour is"), c = m.in("c", 2, "sent while the picture is off"), de = m.in("de", 1, "high while the picture is visible"), n = m.wire("n", count(d), "ones in the byte"), flip = m.wire("flip", either(n.gt(4), n.eq(4).and(d.at(0).not())), "use XNOR, it changes less");
  let bit = d.at(0); const q: Bits[] = [bit]; for (let i = 1; i < 8; i++) q.push((bit = m.wire("q" + i, bit.xor(d.at(i)).xor(flip))));
  const s = m.reg("s", 9, 0, "after the first stage"), de1 = m.reg("de1"), c1 = m.reg("c1", 2); m.clock(() => { s.set(cat(flip.not(), ...q.reverse())); de1.set(de); c1.set(c); });
  const ones = m.wire("ones", count(s.low(8))), more = m.wire("more", cat(ones, num(0, 1)).sub(8), "ones less noughts"), lean = m.reg("lean", 5, 0, "ones sent so far less noughts"), even = m.wire("even", either(lean.eq(0), ones.eq(4))), same = m.wire("same", lean.top().eq(more.top()), "it would lean further the same way"), out = m.reg("out", 10, 0), x = s.at(8);
  const inv = m.wire("inv", even.pick(x.not(), same), "send it upside down");
  m.clock(() => m.when(de1, () => { out.set(cat(inv, x, s.low(8).xor(rep(inv, 8)))); lean.set(even.pick(x.pick(lean.add(more), lean.sub(more)), inv.pick(lean.sub(more).add(cat(num(0, 3), x, num(0, 1))), lean.add(more).sub(cat(num(0, 3), x.not(), num(0, 1)))))); }, () => { out.set(choose(c1, CONTROL.map((v) => num(v, 10)))); lean.set(0); }));
  m.out("q", out, "sent lowest bit first");
});

/** Everything a DVI cable needs, still 10 bits side by side. A small part made for the board turns them into fast single bits. */
export const dvi = (): Mod => module("dvi", "Makes the three colour channels of a DVI signal.", (m) => {
  const hs = m.in("hsync", 1, PINS.hsync), vs = m.in("vsync", 1, PINS.vsync), de = m.in("de", 1, PINS.de), rgb = ["red", "green", "blue"].map((n) => m.in(n, 4, PINS[n])), T = tmds();
  rgb.forEach((c, i) => { const n = ["red", "green", "blue"][i]; m.out(`tmds_${n}`, m.use(`${n}_code`, T, { d: cat(c, c), c: i === 2 ? cat(vs, hs) : num(0, 2), de }).q, "sent lowest bit first"); });
});

/** A monitor. It sees only the pins: it finds the edges of the sync pulses, measures them, and paints what arrives where the published timing says it belongs. */
export const monitor = (cable: "vga" | "dvi"): Mod => module("monitor", "Stands in for a monitor.", (m) => {
  const S = SCREEN; let hs: Bits, vs: Bits, rgb: Bits;
  if (cable === "vga") { hs = m.in("hsync"); vs = m.in("vsync"); rgb = cat(m.in("red", 4), m.in("green", 4), m.in("blue", 4)); }
  else {
    const undo = (n: string) => { const w = m.in(`tmds_${n}`, 10), b = w.low(8).xor(rep(w.at(9), 8)); return { w, d: cat(...Array.from({ length: 7 }, (_, i) => b.at(7 - i).xor(b.at(6 - i)).xor(w.at(8).not())), b.at(0)), off: either(...CONTROL.map((c) => w.eq(c))) }; }, [r, g, b] = ["red", "green", "blue"].map(undo), was = m.reg("was", 2, 3);
    const code = first([[b.w.eq(CONTROL[0]), num(0, 2)], [b.w.eq(CONTROL[1]), num(1, 2)], [b.w.eq(CONTROL[2]), num(2, 2)], [b.w.eq(CONTROL[3]), num(3, 2)]], was); m.clock(() => was.set(code)); hs = code.at(0); vs = code.at(1); rgb = b.off.pick(num(0, 12), cat(r.d.top(4), g.d.top(4), b.d.top(4)));
  }
  const h1 = m.reg("h1", 1, 1), v1 = m.reg("v1", 1, 1), hx = m.reg("hx", 12), vy = m.reg("vy", 11), tick = m.reg("ticks", 20), at = m.reg("at", 19), hfall = h1.and(hs.not()), hrise = hs.and(h1.not()), vfall = v1.and(vs.not()), vrise = vs.and(v1.not());
  const line = m.reg("line", 12, 0, "ticks from one line to the next"), hlow = m.reg("hlow", 12, 0, "ticks the sync stays low"), pic = m.reg("picture_ticks", 20, 0, "ticks from one picture to the next"), vlow = m.reg("vlow", 20), pics = m.reg("pictures", 16);
  const px = hx.sub(S.sync + S.back - 1), py = vy.sub(S.vsync + S.above), seen = m.wire("seen", both(px.lt(S.dots), py.lt(S.lines))), dots = m.mem("dots", 12, S.dots * S.lines);
  m.clock(() => {
    h1.set(hs); v1.set(vs); hx.set(hfall.pick(0, hx.eq(4095).pick(hx, hx.add(1)))); tick.set(vfall.pick(1, tick.add(1))); m.when(hfall, () => { line.set(hx.add(1)); vy.set(vy.eq(2047).pick(vy, vy.add(1))); }); m.when(hrise, () => hlow.set(hx.add(1)));
    m.when(vfall, () => { pic.set(tick); pics.set(pics.add(1)); at.set(0); vy.set(hfall.pick(num(1, 11), 0)); }, () => m.when(seen, () => { m.store(dots, at, rgb); at.set(at.add(1)); })); m.when(vrise, () => vlow.set(tick));
  });
});
