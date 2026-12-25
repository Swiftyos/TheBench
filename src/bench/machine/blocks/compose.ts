// From the interview's answers to a list of blocks: what goes on what, and sensible sizes to start from. The search and the person change the numbers later.
import type { Kernel } from "../../geometry";
import type { Engine } from "../../sim/engine";
import { repicked } from "../adjust";
import { assemble, type Built } from "../model";
import { SORTS, type Extra, type SortId } from "./interview";
import { block as b, KINDS, Kit, type Block, type Order } from "./kit";
import type { Dress } from "./looks";
import type { Answers, Draft, Recipe } from "./recipe";
import "./parts";
import "./body";
import { biped, DRESS } from "./dress";
import { BIRD } from "./head";
import "./move";
import "./safe";
import "./sweep";
import "./blade";
import { arm } from "./arms";
import { boat } from "./boat";
import { device } from "./device";
import { handler } from "./feed";
import { fitting, furniture } from "./house";
import { bedmachine } from "./make";
import { station } from "./post";
import { ride } from "./ride";
import { worn } from "./worn";

export type { Answers };
/** Extras that need nothing more than putting on. */
const PLAIN: Extra[] = ["camera", "map", "bump", "line", "microphone", "speaker", "buttons", "keys", "keyboard", "dial", "gamepad", "handle", "tray", "brush", "mop", "mower", "winch", "pump", "tail", "ai", "computer", "weather", "scale", "motion", "card", "code", "gps", "clock", "remote", "memory"];

const ROBOT: Record<string, Recipe> = {
  "two wheels": (_, has) => { const vac = has("brush") || has("mop"); return { body: vac ? { shape: "drum", long: 330, wide: 330, tall: 88 } : has("line") ? { shape: "box", long: 130, wide: 96, tall: 34 } : has("tray") ? { shape: "drum", long: 300, wide: 300, tall: 160 } : { shape: "box", long: 190, wide: 150, tall: 80 }, blocks: [b("wheels", { plan: "two", size: vac ? 66 : has("line") ? 42 : 90, speed: vac ? 0.35 : has("line") ? 0.6 : 0.6 })], lives: "inside", plug: false, minutes: has("line") ? 60 : 90 }; },
  balance: () => ({ body: { shape: "box", long: 64, wide: 130, tall: 200 }, blocks: [b("wheels", { plan: "balance", size: 86, speed: 0.8 })], lives: "inside", plug: false, minutes: 45 }),
  "four wheels": (_, has) => ({ body: { shape: "box", long: has("mower") ? 520 : 280, wide: has("mower") ? 360 : 190, tall: has("mower") ? 130 : 90, of: "asa" }, blocks: [b("wheels", { plan: "four", size: has("mower") ? 170 : 115, speed: has("mower") ? 0.45 : 0.9 })], lives: "outside", plug: false, minutes: 60 }),
  tracks: () => ({ body: { shape: "box", long: 260, wide: 140, tall: 80, of: "asa" }, blocks: [b("wheels", { plan: "tracks", size: 70, speed: 0.4 })], lives: "outside", plug: false, minutes: 60 }),
  "two legs": (a, has) => { const own = DRESS[biped(a.like)]?.recipe; if (own) return own(a, has); const bird = a.like === "duck" || a.like === "dinosaur"; return { body: bird ? { shape: "pod", long: 128, wide: 100, tall: 78 } : { shape: "torso", long: 92, wide: 150, tall: 150 }, blocks: [b("legs", { legs: "2", tall: bird ? 92 : 170, bird }), b("head", { like: bird ? a.like! : "person", size: bird ? 78 : 92 }), ...(bird ? [] : [b("arms", { long: 180 })])], lives: "inside", plug: false, minutes: 45 }; },
  "four legs": (a) => ({ body: { shape: "box", long: 251, wide: 70, tall: 80 }, blocks: [b("legs", { legs: "4", tall: 185 }), ...(a.extras.includes("tray") && (a.like === "cat" || a.like === "dinosaur") ? [] : [b("head", { like: a.like === "cat" ? "cat" : a.like === "dinosaur" ? "dinosaur" : "dog", size: 100 })])], lives: "inside", plug: false, minutes: 60 }),
  "six legs": () => ({ body: { shape: "box", long: 200, wide: 110, tall: 56 }, blocks: [b("legs", { legs: "6", tall: 100 })], lives: "inside", plug: false, minutes: 45 }),
  "air cushion": () => ({ body: { shape: "box", long: 280, wide: 200, tall: 40, of: "petg" }, blocks: [b("cushion", {})], lives: "inside", plug: false, minutes: 8 }),
};
export const RECIPES: Partial<Record<SortId, Recipe>> = { robot: (a, has) => (ROBOT[a.way] ?? ROBOT["two wheels"])(a, has), arm, bedmachine, boat, device, fitting, furniture, handler, ride, station, worn };

/** Everything the interview settled, as blocks on a body. */
export function compose(a: Answers): Order {
  const had = (x: Extra) => a.extras.includes(x), make = RECIPES[a.sort]; if (!make) throw new Error(`No recipe for ${a.sort}`); const ways = Object.keys(SORTS[a.sort].ways); if (!ways.includes(a.way)) throw new Error(`"${a.way}" isn't one of the ways to make this. It can be ${ways.join(", ")}`); const d = make(a, had), has = (x: Extra) => had(x) && !d.done?.includes(x), blocks: Block[] = [{ id: "body", kind: d.root ?? "case", set: d.body }, ...d.blocks], put = (x: Block) => { if (!blocks.some((y) => y.kind === x.kind)) blocks.push(x); }, dim = (k: string) => Number(a.tune?.[`body.${k}`] ?? d.body?.[k] ?? 160);
  // Eyes and cameras belong in the head if there is one. A drawn face needs a flat one.
  const head = blocks.find((x) => x.kind === "head"), face = has("face") && !(head && head.set?.like !== "person"); const inch = a.sort === "robot" && a.way === "two legs" && head?.set?.like === biped(a.like) ? DRESS[biped(a.like)]?.head?.screen : undefined; if (face && head && !inch) head.set = { ...head.set, like: "plain" };
  if (face) put(b("screen", { inch: inch ?? 2.4, shows: "face" }, head ? { on: "head" } : {})); else if (has("screen")) put(b("screen", { inch: 3.5, shows: has("weather") || has("wind") ? "weather" : has("clock") ? "clock" : has("ai") || has("computer") ? "chat" : has("gamepad") ? "game" : "panel" }));
  // Picking things up takes an arm. A robot shaped like a person already has two.
  if (a.sort === "robot" && (has("arm") || (has("grip") && !blocks.some((x) => x.kind === "arms")))) put(b("arm", { tool: "grip" }, { on: "body" }));
  /* first in its row, so it ends up at the back, away from the blade */ if (has("mower")) put(b("kill")); if (has("music")) put(b("music")); if (has("lights")) put(b("lights")); if (has("solar")) put(b("solar", { watts: a.sort === "robot" ? /* no bigger than its back */ Math.max(2, Math.min(10, Math.round(Math.min((dim("long") - 52) / 1.3, (dim("wide") - 22) / 0.78) ** 2 / 5600))) : 10 }));
  for (const x of a.extras) if (has(x) && PLAIN.includes(x) && KINDS[x]) put(b(x));
  /* a drawn face fills the front of the head, so then the camera stays on the body */ if (head && !face) for (const x of blocks) if (x.kind === "camera") x.on = "head";
  // A head in the middle of its shoulders leaves no room beside it: a scanner stands on a shelf at the chest and the GPS goes high on the back.
  // On a square body a dog's hips fill both ends. What looks ahead goes in its nose, a tail on the cap behind, and whatever else would be on the front or the back lies on top.
  const drawn = a.sort === "robot" && a.way === "two legs" ? DRESS[biped(a.like)] : undefined, dog = a.way === "four legs" && String(a.tune?.["body.shape"] ?? "box") === "box", goes: NonNullable<Dress["goes"]> = dog ? { tail: { on: "legs.tail" }, weather: { on: "legs.tail" }, ...(String(a.tune?.["head.like"] ?? head?.set?.like) === "dog" ? { bump: { on: "head.far" }, lights: { on: "head.brow" }, speaker: { on: "head.top", side: "top" }, microphone: { on: "head.ear" } } : { bump: { on: "legs.nose" }, lights: { on: "legs.nose" }, ...(head ? {} : { camera: { on: "legs.nose" } }) }) } : (drawn?.goes ?? {});
  for (const x of blocks.slice(1)) if (goes[x.kind]) Object.assign(x, goes[x.kind]); else if (dog && /front|back/.test(KINDS[x.kind].likes ?? "") && !x.on && !x.side) x.side = "top"; else if (drawn?.front && KINDS[x.kind].likes === "front" && !x.on && !x.side) x.side = drawn.front;
  if (a.sort === "robot" && head && !BIRD.includes(String(head.set?.like))) for (const x of blocks) if (goes[x.kind]) continue; else if (x.kind === "map") x.side = "front"; else if (x.kind === "gps") x.side = "back";
  if (has("brush")) for (const x of blocks) if (x.kind === "map") x.at = [-0.62, 0]; // behind the dust bin, which lifts out through the top
  if (a.sort === "robot" && !has("bump") && !has("map") && !has("line") && (has("brush") || has("mower") || has("tray"))) put(b("bump"));
  // What keeps it and everybody near it safe goes on whether or not anybody asked.
  if (a.sort === "robot" && (has("brush") || has("mower"))) put(b("bumper")); if (has("mower")) put(b("gps")); if (a.sort === "robot" && d.lives !== "outside" && a.way !== "balance" && a.way !== "air cushion" && !has("line") && !dog && !(a.way === "two legs" && DRESS[biped(a.like)]?.edges)) put(b("edge"));
  for (const [key, v] of Object.entries(a.tune ?? {})) { const [id, slot] = key.split("."), x = blocks.find((y) => y.id === id); if (x) x.set = { ...x.set, [slot]: v }; }
  // Hips and necks are printed in one piece with the body, so a walking robot's body is always printed. A hovercraft's has straight sides.
  const first = blocks[0], own = first.set ?? {}; if (blocks.some((x) => x.kind === "legs") && (own.of === "ply" || own.of === "mdf")) first.set = { ...own, of: "petg" }; if (blocks.some((x) => x.kind === "cushion") && (own.shape === "pod" || own.shape === "torso")) first.set = { ...own, shape: "box" };
  return { name: a.name, blocks, color: a.look.color, accent: a.look.accent, label: a.look.label, sort: a.sort, way: a.way, lives: d.lives, plug: d.plug, minutes: a.minutes ?? d.minutes ?? 60, load: a.load ?? d.load ?? (a.sort === "robot" && had("tray") ? 0.6 : undefined) };
}
/** Builds it, weighs it, and builds it again knowing its weight, until the motors it picked still suit. */
export function construct(kernel: Kernel, e: Engine, o: Order, most = 6, rough = false): Built & { kit: Kit } {
  let was: Built | undefined; for (let n = 0; ; n++) { const kit = new Kit(o, e, was); let last = false;
    // Too hot inside? Slots first, then a fan. Out in the rain it can't have slots, so it gets a fan behind foam instead.
    const cool = o.blocks.find((x) => x.kind === "cooling"), outside = o.lives === "outside", hot = (kit.gear.stuffy ?? 0) > 0.97 && cool?.set?.how !== "fan" && n < most + 1 && /* a case the kit draws itself, not one that brings its own vents */ o.blocks.some((x) => x.kind === "case" && x.id === kit.homeId);
    // No room for the fan it asked for? Make the body a little bigger and try again.
    const wedged = !hot && !!kit.homeId && cool?.set?.how === "fan" && kit.airy === "fan" && !(kit.gear.cool as { fan?: number } | undefined)?.fan, grow = wedged && o.sort === "robot" && n < most - 1;
    // Its screws are worked out once, at the end.
    const again = kit.gear.cramped && !kit.gear.roomy && n < most; kit.machine.prints = o.prints; kit.machine.reshape = o.reshape; kit.machine.adjust = o.adjust; const built = assemble(kernel, e, kit.machine, { rough: (kg) => { last = !hot && !grow && !again && (n >= most - 1 || (!!was && Math.abs(kg - was.kg) < kg * 0.04)); return rough || !last; } }); kit.was = undefined; /* or every draft would keep the one before it, shapes and all */ if (hot) { o = { ...o, blocks: [...o.blocks.filter((x) => x !== cool), b("cooling", { how: outside || cool || kit.gear.stuffy > 1.35 ? "fan" : "slots" })] }; was = Object.assign(built, { kit }); continue; }
    if (grow) { const root = o.blocks.find((x) => x.id === kit.homeId)!, size = kit.gear.size as [number, number, number]; o = { ...o, blocks: o.blocks.map((x) => (x === root ? { ...x, set: { ...x.set, long: Math.ceil(Number(x.set?.long ?? size[0]) * 1.25), wide: Math.ceil(Number(x.set?.wide ?? size[1]) * 1.25), tall: Math.ceil(Number(x.set?.tall ?? size[2]) * 1.25) } } : x)) }; was = Object.assign(built, { kit }); continue; }
    if (last) { repicked(kit.why, o.adjust); return Object.assign(built, { kit }); } was = Object.assign(built, { kit }); }
}
