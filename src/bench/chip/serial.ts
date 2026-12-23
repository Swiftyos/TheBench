// Talking to the outside: power up, SPI words from a Pico, a serial port, buttons. And stand-ins for what sits at the other end of the wires.
import { both, cat, module, num, wide, type Mod } from "./hdl";

/** Nothing moves until the clock is steady and the memories have loaded: an iCE40's block memories read as noughts for a few microseconds after power up. */
export const wake = (): Mod => module("wake", "Holds the chip still until its clock is steady and its memories have loaded.", (m) => {
  const steady = m.in("steady", 1, "the clock generator has settled"), s = m.reg("s", 2), n = m.reg("n", 10), on = m.reg("up");
  m.clock(() => { s.set(cat(s.at(0), steady)); m.when(s.at(1), () => { n.set(n.add(1)); m.when(n.all(), () => on.set(1)); }, () => { n.set(0); on.set(0); }); }); m.out("on", on, "goes high 1,023 ticks later");
});

/** Words from a Pico: SPI mode 0, highest bit first, 16 bits at a time. The clock pin is sampled, so it may run at a quarter of the chip's clock at most. */
export const spi = (): Mod => module("spi", "Collects 16-bit words from an SPI master (mode 0, highest bit first, no faster than a quarter of clk).", (m) => {
  const sck = m.in("sck", 1, "the sender's clock"), mosi = m.in("mosi", 1, "the data, one bit at each rise of sck"), cs = m.in("cs", 1, "low while words are being sent"), c = m.reg("c", 3), d = m.reg("d", 2), off = m.reg("off", 2, 3); m.clock(() => { c.set(cat(c.low(2), sck)); d.set(cat(d.at(0), mosi)); off.set(cat(off.at(0), cs)); }, "bring the pins into step with the clock");
  const rise = m.wire("rise", c.at(1).and(c.at(2).not())), n = m.reg("n", 4), bits = m.reg("bits", 16), got = m.reg("got"); m.clock(() => { got.set(both(rise, n.all(), off.at(1).not())); m.when(off.at(1), () => n.set(0), () => m.when(rise, () => { bits.set(cat(bits.low(15), d.at(1))); n.set(n.add(1)); })); });
  m.out("w", bits, "the word that came in"); m.out("push", got, "a whole word is ready"); m.out("stop", off.at(1), "the sender has let go");
});

/** Ticks per bit on a serial line. */
export const beat = (hz: number, baud = 115200) => Math.round(hz / baud);
export const send = (div: number): Mod => module("send", `Sends bytes down a serial line: a low start bit, eight bits lowest first, a high stop bit. ${div} ticks a bit.`, (m) => {
  const b = m.in("b", 8, "the byte to send"), go = m.in("go", 1, "start sending it"), n = m.reg("n", 4, 0, "bits still to send"), t = m.reg("t", wide(div - 1)), s = m.reg("s", 9, 511), busy = m.wire("busy_now", n.any());
  m.clock(() => m.when(busy, () => m.when(t.eq(div - 1), () => { t.set(0); s.set(cat(num(1, 1), s.top(8))); n.set(n.sub(1)); }, () => t.set(t.add(1))), () => m.when(go, () => { s.set(cat(b, num(0, 1))); n.set(10); })));
  m.out("tx", s.at(0), "the serial line"); m.out("busy", busy, "still sending");
});
export const hear = (div: number): Mod => module("hear", "Receives bytes from a serial line, looking at the middle of each bit.", (m) => {
  const rx = m.in("rx", 1, "the serial line"), r = m.reg("r", 2, 3), n = m.reg("n", 4), t = m.reg("t", wide(div - 1)), b = m.reg("bits", 8), got = m.reg("fresh"), line = r.at(1); m.clock(() => {
    r.set(cat(r.at(0), rx)); got.set(0);
    m.when(n.none(), () => m.when(line.not(), () => { n.set(10); t.set(div >> 1); }), () => m.when(t.none(), () => { t.set(div - 1); n.set(n.sub(1)); m.when(n.eq(10), () => m.when(line, () => n.set(0)), () => m.when(n.eq(1), () => got.set(line), () => b.set(cat(line, b.top(7))))); }, () => t.set(t.sub(1))));
  }); m.out("b", b, "the byte that came in"); m.out("got", got, "a whole byte has come in");
});
/** Buttons bounce for a few milliseconds, so their level only counts once it has held. */
export const buttons = (n: number, low: boolean, hold: number): Mod => module("buttons", `Steadies ${n} buttons${low ? ", which read 0 when pressed" : ""}.`, (m) => {
  const pins = m.in("pins", n, "straight from the buttons"), a = m.reg("a", n), b = m.reg("b", n), t = m.reg("t", wide(hold - 1)), was = m.reg("was", n), down = m.reg("held", n);
  m.clock(() => { a.set(low ? pins.not() : pins); b.set(a); m.when(t.eq(hold - 1), () => { t.set(0); was.set(b); down.set(b.and(was).or(down.and(b.or(was)))); }, () => t.set(t.add(1))); }); m.out("down", down, "1 while pressed");
});

/** A Pico sending words by SPI. It waits for the ready pin before each batch and holds cs low until everything is sent, as the real program does. */
export const pico = (batch: number, given?: number[]): Mod => module("pico", "Stands in for a Pico sending words.", (m) => {
  const deep = given ? wide(given.length) : 12, ready = m.in("ready"), words = m.mem("words", 16, 2 ** deep, given && { data: given }), todo = m.reg("todo", 13, given?.length ?? 0, "words to send, set from outside"), at = m.reg("at", 13), n = m.reg("n", 7), s = m.reg("s", 16), cs = m.reg("cs_now", 1, 1), wait = m.reg("pause", 6), left = m.reg("left", 8), more = at.ne(todo), w = m.read("w", words, at.low(deep));
  // Four ticks a bit: the data changes as the clock falls and is taken as it rises.
  m.clock(() => m.when(wait.any(), () => wait.set(wait.sub(1)), () => m.when(n.any(), () => { n.set(n.sub(1)); m.when(n.low(2).eq(1), () => s.set(s.shl(1))); }, () => m.when(more, () => m.when(cs.or(left.none()), () => m.when(ready, () => { cs.set(0); left.set(batch); wait.set(4); }), () => { s.set(w); at.set(at.add(1)); left.set(left.sub(1)); n.set(64); }), () => m.when(cs.not(), () => { cs.set(1); wait.set(20); })))));
  m.out("sck", both(n.any(), n.low(2).eq(0).or(n.low(2).eq(3)).not())); m.out("mosi", s.top()); m.out("cs", cs);
});
/** Somebody reading the serial line, with a clock of their own that starts at each start bit. */
export const reader = (div: number): Mod => module("reader", "Stands in for a computer at the end of the serial line.", (m) => {
  const tx = m.in("tx"), t = m.reg("t", 16), on = m.reg("on"), bits = m.reg("bits", 10), k = m.reg("k", 4), n = m.reg("n", 12), wrong = m.reg("wrong", 8, 0, "frames without a proper start or stop"), page = m.mem("page", 8, 4096);
  const all = cat(tx, bits.top(9)); m.clock(() => m.when(on, () => m.when(t.eq(div - 1), () => { t.set(0); k.set(k.add(1)); bits.set(all); m.when(k.eq(9), () => { on.set(0); m.when(all.at(9).and(all.at(0).not()), () => { m.store(page, n, all.at(8, 1)); n.set(n.add(1)); }, () => wrong.set(wrong.add(1))); }); }, () => t.set(t.add(1))), () => m.when(tx.not(), () => { on.set(1); t.set((div >> 1) + 1); k.set(0); })));
});
