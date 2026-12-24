// Things to carry, and where the extras go.
import { clamp } from "../../../sim/engine";
import { bit, part } from "../../shelf";
import { box, cut, join, type V2 } from "../../solid";
import { block as b, kind, type Block } from "../kit";
import type { Recipe } from "../recipe";
import { DARK, G, lidLong, lidWide } from "./common";

kind("ride-tray", {
  name: "Tray", says: "carries things", group: "tool", likes: "top", slots: [{ id: "carry", name: "Carries", unit: "kg", says: "the heaviest thing you strap to it", min: 0.5, max: 10, step: 0.5, usual: 2 }], foot: () => [116, 116, 0],
  build(k, s, v) {
    const kg = Number(v.carry), [w, d] = s.room.map((x) => clamp(x - 6, 96, 240)), pw = w - 24, pd = d - 30, h = clamp((kg / 0.6e-6) / (pw * pd), 45, Math.min(170, 1.3 * Math.min(pw, pd)));
    k.made(s, "tray", "Tray", cut(join(box(w, d, 24, [0, 0, 16], 12), box(w - 24, d - 24, 4.4, [0, 0, 2.2], 6)), box(w - 5, d - 5, 40, [0, 0, 27], 10), ...[1, -1].map((q) => box(29, 4, 60, [0, q * (d / 2 - 13), 0]))), "asa", { color: k.o.accent, note: "The two slots take the hooks of the strap" });
    k.own(s.link, "parcel", `A parcel, ${kg} kg`, [bit(box(pw, pd, h, [0, 0, 7.2 + h / 2], 3), "#c79a62", "wood"), bit(box(pw + 0.6, 46, 0.4, [0, 0, 7.2 + h]), "#b5854c")], kg, k.at(s, [0, 0, 0]), k.turnOf(s)); k.buy(s, part("cargo-strap", "Elastic strap with two hooks, 25 mm", 0.05, 4, [bit(cut(box(25, pd + 4.4, h + 6.4, [0, 0, 4.2 + (h + 6.4) / 2]), box(40, pd + 0.6, h * 2 + 20, [0, 0, 7.6 - 10])), DARK, "rubber"), bit(box(30, 26, 5, [0, 0, h + 12.9], 2), "#3a3b3e", "metal")], { note: "Price is nominal" }));
    k.m.fact("carries", "Carries", kg, "kg", "more"); k.log("Tray", `${Math.round(w)} × ${Math.round(d)} mm, with a strap`, `A stop at 0.6 g pushes ${kg} kg forward with ${Math.round(kg * 0.6 * G)} N, so it's strapped down`); k.step("Fit the tray", "Screw it down before anything goes on it. Hook the strap in both slots and check it's tight before you set off.", ["tray", "cargo-strap"]);
  },
});
const EXTRAS = ["lights", "screen", "speaker", "tray", "gps", "solar"] as const;
export const ride: Recipe = (a, has) => {
  const kart = a.way === "kart", board = a.way === "skateboard", low = !kart && !board, tray = has("tray"), sun = has("solar"), gps = has("gps"), shared = low && tray, /* On a bicycle or scooter the box carries the tray, so it has to be long enough for whatever else is on its lid. */ long = shared ? lidLong(sun, gps) : 200;
  const blocks: Block[] = [b("case", { long: Math.max(200, long), wide: shared ? lidWide(sun) : 130, tall: board ? 82 : 110, of: "asa" }, { id: "box", on: "body", side: board ? "bottom" : "top" })], add_ = (x: string, set: Block["set"], o: Partial<Block>, as = x) => { if (has(x as (typeof EXTRAS)[number])) blocks.push(b(as, set, o)); };
  add_("lights", { tint: "white" }, { on: "nose", side: "front" }); add_("screen", { inch: kart ? 3.5 : board ? 2 : 2.8, shows: "panel" }, board ? { on: "pod-screen", side: "top", spin: 180 } : { on: "dash", side: "back" }); add_("speaker", {}, { on: "box", side: kart ? "top" : "right" }); add_("gps", {}, { on: board ? "pod-gps" : shared ? "lid-gps" : "box", side: "top" });
  add_("tray", {}, { id: "tray", on: kart ? "rack-tray" : board ? "mid-tray" : "lid-tray", side: "top" }, "ride-tray"); add_("solar", { watts: board ? 2 : shared ? 3 : 10 }, { on: kart ? "rack-sun" : board ? "mid-sun" : shared ? "lid-sun" : "box", side: "top", ...(low && !shared ? {} : { spin: 90, at: [0, 0] as V2 }) });
  const done = a.extras.filter((x) => (EXTRAS as readonly string[]).includes(x)), at = (most: number, usual = 75) => clamp(a.load ?? usual, 20, most), far = (kmh: number): Record<string, number> => (a.minutes ? { range: Math.round((a.minutes / 60) * kmh) } : {}), rest = { blocks, lives: "outside" as const, plug: false, done };
  if (a.way === "bicycle") return { root: "own-bike", body: { rider: at(130), ...far(20) }, ...rest }; if (a.way === "scooter") return { root: "scooter-frame", body: { rider: at(125), ...far(19) }, ...rest }; if (board) return { root: "board-frame", body: { rider: at(120), ...far(18) }, ...rest };
  return { root: "kart-frame", body: { rider: at(130) }, minutes: 30, ...rest };
};
