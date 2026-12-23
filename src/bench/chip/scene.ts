// What gets drawn: letters, tiles, a map, and the demonstration scenes, worked out with the same sums as the Pico program.
import { COMMANDS, TILE } from "./gpu";

/** The common 5 by 7 dot letters, from space to underline. Each is five columns, top dot in the lowest bit. */
const LETTERS = "0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649552250 0005030000 001c224100 0041221c00 14083e0814 08083e0808 0050300000 0808080808 0060600000 2010080402 3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0056360000 0814224100 1414141414 0041221408 0201510906 324979413e 7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040".split(" ");
/** Tiles drawn by hand, a hex digit a pixel, a dot left clear. Letters sit at their ASCII numbers, 32 to 95. */
const ART: Record<number, string> = {
  1: "dddddddd ededdded eeeeeeee e8eeee8e eeeeeeee eee8eeee 8eeeee8e eeeeeeee", 2: "eeeeeeee ee8eeeee eeeeee8e eeeeeeee e8eeeeee eeee8eee eeeeeeee 8eeeeee8", 3: ".......e ......ee .....eee ....eeee ...eeeee ..eeeeee .eeeeeee eeeeeeee", 4: "e....... ee...... eee..... eeee.... eeeee... eeeeee.. eeeeeee. eeeeeeee",
  5: "........ ...cc... ..cbbc.. .cbccbc. .cbccbc. ..cbbc.. ...cc... ........", 6: "........ ...99999 ..999999 .9999999 99999999 99999999 .6666666 ........", 7: "........ 999..... 99999... 999999.. 99999999 99999999 6666666. ........", 8: "......22 ....2211 ..221111 22111111 11111111 11111111 11111111 11111111", 9: "22...... 1122.... 111122.. 11111122 11111111 11111111 11111111 11111111", 10: "11111111 11111111 11111111 11111111 11111111 11111111 11111111 11111111",
  16: "aaaaaaaa abbbbbbb abbbbbbb abbbbbbb abbbbbbb abbbbbbb a8888888 ........", 17: "aaaaaaa. bbbbbb8. bbbbbb8. bbbbbb8. bbbbbb8. bbbbbb8. 8888888. ........", 18: "dddddddd dccccccc dccccccc dccccccc dccccccc dccccccc d8888888 ........", 19: "ddddddd. cccccc8. cccccc8. cccccc8. cccccc8. cccccc8. 8888888. ........", 20: "66666666 65555555 65555555 65555555 65555555 65555555 68888888 ........", 21: "6666666. 5555558. 5555558. 5555558. 5555558. 5555558. 8888888. ........",
  22: "55555555 56666666 56555555 56555555 56555555 56555555 56555555 56555555", 24: "..9999.. .999999. 99999966 99999966 99999966 99999666 .966666. ..6666..", 25: ".6777777 67777777 67777777 45555555 45555555 45555555 .4444444 ........", 26: "77777777 77777777 77777777 55555555 55555555 55555555 44444444 ........", 27: "7777776. 77777776 77777776 55555554 55555554 55555554 4444444. ........",
  96: "........ ........ a....... ba...... cbaaa... .cb99999 ..999999 cb999999", 97: "........ ........ ........ ..aaa... 99999a.. 99669.a. 966669aa 966669aa", 98: "cb999999 ..999999 .cb99999 cbaaa... ba...... a....... ........ ........", 99: "99669.aa 99999.a. 9999.a.. ..aaa... ........ ........ ........ ........",
};
// The same slopes and coin, with the far hills behind them instead of the sky.
for (const [t, of] of [[11, 3], [12, 4], [13, 5]]) ART[t] = ART[of].replace(/\./g, "1");
/** Where the finer pieces of the console's game start. */ export const FINE = { ball: 100, paddle: 104 };
/** Tile memory: 16 words a tile, four pixels a word, the first pixel lowest. */
export const art = (): number[] => {
  const out = new Array<number>(TILE.words).fill(0), put = (t: number, dot: (x: number, y: number) => number) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out[t * 16 + y * 2 + (x >> 2)] |= dot(x, y) << ((x & 3) * 4); };
  LETTERS.forEach((l, i) => put(32 + i, (x, y) => (x >= 1 && x <= 5 && (parseInt(l.slice(x * 2 - 2, x * 2), 16) >> y) & 1 ? 9 : 0))); for (const [t, rows] of Object.entries(ART)) { const r = rows.split(" "); put(Number(t), (x, y) => (r[y][x] === "." ? 0 : parseInt(r[y][x], 16))); }
  // Finer pieces for the console's big screen, worked out instead of drawn, as squares of four tiles: a ball 16 dots across, and a paddle of 48 by 14 in three pieces.
  const square = (t: number, dot: (x: number, y: number) => number) => { for (let i = 0; i < 4; i++) put(t + i, (x, y) => dot(x + (i & 1) * 8, y + (i >> 1) * 8)); };
  square(FINE.ball, (x, y) => ((x - 7.5) ** 2 + (y - 7.5) ** 2 < 57 ? (x + y < 20 ? 9 : 6) : 0)); for (let k = 0; k < 3; k++) square(FINE.paddle + k * 4, (x, y) => { const at = x + k * 16; return (at - Math.min(40.5, Math.max(6.5, at))) ** 2 + (y - 6.5) ** 2 < 49 ? (y < 6 ? 7 : y < 12 ? 5 : 4) : 0; }); return out;
};
/** A made-up landscape, 64 tiles by 32, that joins up with itself at both ends. */
export const land = (): number[] => {
  const out = new Array<number>(TILE.across * TILE.down).fill(0), at = (x: number, y: number, t: number) => { out[y * TILE.across + ((x + TILE.across) % TILE.across)] = t; }, is = (x: number, y: number) => out[y * TILE.across + x], high = (x: number) => Math.round(24 - 2.2 * Math.sin((x * Math.PI) / 16) - 1.4 * Math.sin((x * Math.PI * 3) / 32 + 1));
  for (let x = 0; x < TILE.across; x++) { const far = Math.round(18 - 3 * Math.sin((x * Math.PI) / 8)), was = Math.round(18 - 3 * Math.sin(((x - 1) * Math.PI) / 8)), next = Math.round(18 - 3 * Math.sin(((x + 1) * Math.PI) / 8)); for (let y = far; y < TILE.down; y++) at(x, y, 10); if (was > far) at(x, far, 8); else if (next > far) at(x, far, 9); }
  for (let x = 0; x < TILE.across; x++) { const h = high(x), was = high(x - 1), next = high(x + 1); for (let y = h; y < TILE.down; y++) { if (y === h && (was === h + 1 || next === h + 1)) at(x, h, (was === h + 1 ? 3 : 4) + (is(x, h) ? 8 : 0)); else at(x, y, y === h ? 1 : 2); }
    if (x % 7 === 3) { let y = h - 3; while (is(x, y) && is(x, y) !== 10) y--; at(x, y, is(x, y) ? 13 : 5); } }
  for (const [x, y] of [[5, 5], [19, 8], [33, 4], [47, 7], [58, 10]]) { at(x, y, 6); at(x + 1, y, 7); } return out;
};

const C = COMMANDS, whole = (v: number) => Math.round(v) & 0xffff, quarter = (v: number) => Math.round(v * 4) & 0xffff, word = (op: number, low: number) => (op << 12) | low;
/** The words for each drawing command. The Pico program has the same functions under the same names. A colour is its number times 16, plus how many sixteenths of the next one to mix in. */
export const draw = {
  clear: (c: number) => [word(C.clear.op, c)], rect: (c: number, x: number, y: number, w: number, h: number) => [word(C.rect.op, c), whole(x), whole(y), whole(x + w - 1), whole(y + h - 1)],
  line: (c: number, x0: number, y0: number, x1: number, y1: number) => [word(C.line.op, (Math.abs(Math.round(y1) - Math.round(y0)) > Math.abs(Math.round(x1) - Math.round(x0)) ? 0x200 : 0) | c), whole(x0), whole(y0), whole(x1), whole(y1)],
  /** Only drawn if its corners run clockwise, which hides the far side of a solid. */ face: (c: number, ...p: number[]) => [word(C.tri.op, c), ...p.map(quarter)],
  tri: (c: number, ...p: number[]) => [word(C.tri.op, ((p[2] - p[0]) * (p[5] - p[1]) - (p[3] - p[1]) * (p[4] - p[0]) < 0 ? 0x100 : 0) | c), ...p.map(quarter)],
  /** flip: 1 left to right, 2 upside down, 8 twice the size. */ sprite: (t: number, x: number, y: number, flip = 0) => [word(C.sprite.op, (flip << 8) | t), whole(x), whole(y)],
  text: (c: number, x: number, y: number, s: string, big = false) => { const b = [...s.toUpperCase().slice(0, 64)].map((k) => k.charCodeAt(0) & 127); return [word(C.text.op, ((c >> 4) << 8) | (big ? 128 : 0) | (b.length - 1)), whole(x), whole(y), ...Array.from({ length: (b.length + 1) >> 1 }, (_, i) => b[2 * i] | ((b[2 * i + 1] ?? 32) << 8))]; },
  tiles: (x: number, y: number, big = false) => [word(C.tiles.op, big ? 0x800 : 0), whole(x), whole(y)], show: () => [word(C.show.op, 0)], load: (at: number, words: number[]) => [word(C.load.op, words.length), at, ...words], ink: (i: number, rgb: number) => [word(C.ink.op, i), rgb],
};
/** What the screen shows before anything is sent: every colour, and a line of text. */
export const boot = (w: 320 | 640, name: string): number[] => { const h = (w * 3) / 4, k = w / 16, big = w === 640; return [...draw.clear(0x80), ...Array.from({ length: 16 }, (_, i) => draw.rect(i << 4, i * k, h * 0.62, k, h * 0.2)).flat(), ...draw.text(0x90, w / 2 - (name.length * (big ? 16 : 8)) / 2, h * 0.3, name, big), ...draw.text(0x60, w / 2 - (21 * (big ? 16 : 8)) / 2, h * 0.42, "WAITING FOR THE PICO.", big), ...draw.show()]; };

/** The corners of a cube and its six faces, each clockwise as seen from outside. */
const FACES = [[0, 1, 3, 2], [5, 4, 6, 7], [4, 0, 2, 6], [1, 5, 7, 3], [4, 5, 1, 0], [2, 3, 7, 6]];
export type Scene = "cube" | "scroll" | "lines";
export const SCENES: Record<Scene, { name: string; says: string }> = { cube: { name: "Spinning cube", says: "a solid cube, shaded by the light on each side" }, scroll: { name: "Scrolling hills", says: "a landscape sliding past, with a rocket and a score" }, lines: { name: "Spinning lines", says: "a ring of lines, to show what they look like close up" } };
/** One picture of a scene as words for the chip; n counts pictures. */
export function frame(scene: Scene, n: number, w: 320 | 640): number[] {
  const h = (w * 3) / 4, k = w / 320, big = w === 640, cell = big ? 16 : 8, out: number[] = [];
  if (scene === "cube") {
    const a = n * 0.03, b = 0.55 + 0.25 * Math.sin(n * 0.017), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), at: number[][] = [], see: number[][] = [];
    for (let i = 0; i < 8; i++) { const x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1, z = i & 4 ? 1 : -1, x1 = x * ca + z * sa, z1 = z * ca - x * sa, y1 = y * cb - z1 * sb, z2 = z1 * cb + y * sb, far = 4.2 + z2; at.push([x1, y1, z2]); see.push([w / 2 + (x1 * 230 * k) / far, h / 2 + 8 * k + (y1 * 230 * k) / far]); }
    out.push(...draw.clear(0x80), ...draw.text(0x90, cell, cell, "12 TRIANGLES", big));
    for (const f of FACES) {
      const [p, q, r, s] = f.map((i) => see[i]); if ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]) <= 0) continue; const m = [0, 1, 2].map((i) => (at[f[0]][i] + at[f[2]][i]) / 2), light = Math.max(0, -0.45 * m[0] - 0.65 * m[1] - 0.61 * m[2]), c = Math.floor(12 + 98 * light);
      out.push(...draw.face(c, p[0], p[1], q[0], q[1], r[0], r[1]), ...draw.face(c, p[0], p[1], r[0], r[1], s[0], s[1]));
    }
    out.push(...draw.text(0x60, cell, h - 2 * cell, `PICTURE ${String(n).padStart(5, "0")}`, big));
  } else if (scene === "scroll") {
    // The map is 64 tiles by 32. A big screen shows it at the bottom, tiles their true size, and paints sky and some slower clouds over the copy above.
    const x = w / 2 - 8, y = h * 0.42 + Math.round(18 * k * Math.sin(n * 0.05)); out.push(...draw.clear(0x50), ...draw.tiles(-n, h - 240)); if (big) { out.push(...draw.rect(0x50, 0, 0, w, 240)); for (let i = 0; i < 5; i++) { const cx = (((i * 167 - (n >> 1)) % 656) + 656) % 656 - 16, cy = 40 + ((i * 71) % 170); out.push(...draw.sprite(6, cx, cy), ...draw.sprite(7, cx + 8, cy)); } }
    for (const [t, dx, dy] of [[96, 0, 0], [97, 8, 0], [98, 0, 8], [99, 8, 8]]) out.push(...draw.sprite(t, x + dx, y + dy)); out.push(...draw.text(0x80, 8, 8, `SCORE ${String(n * 10).padStart(6, "0")}`));
  } else {
    const cx = w / 2, cy = h / 2; out.push(...draw.clear(0x80)); for (let i = 0; i < 24; i++) { const t = (i * Math.PI) / 12 + n * 0.02; out.push(...draw.line((1 + (i % 7)) << 4, cx + 22 * k * Math.cos(t), cy + 22 * k * Math.sin(t), cx + 105 * k * Math.cos(t), cy + 105 * k * Math.sin(t))); } out.push(...draw.text(0x90, cell, cell, "24 LINES", big));
  }
  return [...out, ...draw.show()];
}
