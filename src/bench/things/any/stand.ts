// A foot, a post or a chain of arms, or legs that spread, and something at the top. Lamps, trophies, tripods, stools, coat stands, bird baths, a paper flower on its stem.
import { bulbOf, lamp, riseOf, shadeFor } from "./light";
import { barFor, footFor, natural, stockUp, weigh, type Piece, type Vec, type Way } from "./way";

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(lo, hi), Math.max(lo, v)), RAD = Math.PI / 180, OPEN = new Set(["cup", "tray", "bowl", "tube"]);
/** Finishes something off, or joins it to something else, so it's no bigger than what it's on needs. */
const SMALL = /\b(?:finial|cap|knob|tip|point|hub|collar|joint|connector|screw|bolt|bracket|clamp|holder|socket|mount|(?:camera|mounting) plate|ferrule|ball joint)$/i;
/** What goes round the head and makes most of its width. */
const RAYS = /\b(?:petal|blade|ray|feather|spike|leaf|leave|spoke|frond|flame)s?$/i, LEAF = /\b(?:leaf|leave|petal|feather|frond)s?$/i;

export const stand: Way = {
  id: "stand",
  roles: [
    { id: "leg", says: "one of the legs it stands on", words: /\b(?:legs?|stilts?)$/i },
    { id: "post", says: "the post, stem or arm that holds the top up", words: /\b(?:post|pole|stem|stalk|column|mast|upright|arm|neck|gooseneck|shaft|trunk|spine|riser|pillar|tower|rod|boom|pedestal|support|leg)s?$/i, not: /\b(?:hook|cross|hanging|curtain|threaded|push|pull|tension|side)\b/i },
    { id: "foot", says: "what it stands on", words: /\b(?:base|foot|feet|plinth|foundation|ground|base ?plate|bottom|pot|rock|mound|stand)$/i, not: /\b(?:pads?|felt|rubber|bulb|lamp|light|holder|socket)\b/i },
  ],
  set(t) {
    const H = t.W[2], wide = Math.min(t.W[0], t.W[1]), bulb = bulbOf(t);
    // Who's who goes by what stands on what, from the floor up. Names only say which of them is the post.
    const pile = t.pile().filter((p) => p !== bulb), legs = pile.find((p) => p.role === "leg" && p.n >= 3), isPost = (p: Piece) => p === legs || (p.role === "post" && p.n === 1) || (p.role === "leg" && p.n < 3), first = pile.findIndex(isPost), last = pile.findLastIndex(isPost), posts = pile.filter((p) => isPost(p) && p !== legs), heads = pile.slice(first < 0 ? 1 : last + 1).filter((p, i, list) => !list.slice(0, i + 1).some((q) => q.n > 1)); let foot: Piece | undefined = first < 0 ? pile[0] : pile[first - 1];
    // Something big was put on the foot beside the post: that's the top.
    if (!heads.length && foot && posts.length) { const lost = t.on(foot).filter((p) => p.side === "top" && p.n === 1 && !posts.includes(p) && p !== bulb && !["front", "back"].includes(t.word(p)?.side ?? ""))[0]; if (lost) heads.push(lost); }
    const shade = bulb && [...heads, ...t.pieces].find((p) => p.n === 1 && p !== foot && /shade$|\bglobe$|\bdiffuser$/i.test(p.name)) || (bulb && heads.find((p) => p.shape === "dome" || p.shape === "ball" || p.shape === "cone")); if (shade && !heads.includes(shade)) heads.unshift(shade); if (shade && ["ball", "disc", "block", "board"].includes(shade.shape)) t.turnInto(shade, "dome");

    // The top first: as wide as the whole thing, unless it's a finishing touch or something round it makes the width.
    const head = heads[0], round = head ? t.on(head).filter((p) => p.n > 1) : [], rays = round.find((p) => p.n > 2 && RAYS.test(p.name)), arms = posts.length === 1 && t.on(posts[0]).some((p) => p.n >= 3 && /\b(?:hook|peg|arm|branch|branche|hanger)s?$/i.test(p.name)), share = !head ? 0 : SMALL.test(head.name) || (arms && ["ball", "dome", "cone", "block", "rod", "cup", "wheel"].includes(head.shape)) ? 0 : rays ? 0.34 : round.length ? 0.76 : 0.96; if (rays && head && ["block", "board", "sheet"].includes(head.shape)) t.turnInto(head, "disc");
    const small = 2.2 * barFor(t.of, H, 2 + H / 100); let tops = heads.map((p, i): Vec => { const z = i ? t.size(p) : t.fit(p, natural(p.shape, share ? wide * share : small, p.of)); return p === shade ? shadeFor(z) : z; }); const tall = () => (shade ? riseOf(tops[0]) : 0) + tops.slice(shade ? 1 : 0).reduce((a, z) => a + z[2], 0); if (tall() > 0.75 * H && !shade) { const k = (0.75 * H) / tall(); tops = tops.map((z) => z.map((v) => v * k) as Vec); }
    const above = heads.reduce((a, p, i) => a + weigh(p, tops[i]), 0) + (bulb ? 0.12 : 0), push = clamp(above * 9.81 * 0.3 + H / 100, 2, 40);

    // The foot: wide enough that a push at the top doesn't send it over.
    if (!foot && !legs) { const out = t.idea.where === "outside"; foot = t.add(out ? { name: "Ground spike", shape: "tray", of: "steel", does: "holds the post up", why: "to stand it in the ground", role: "foot" } : { name: "Foot", shape: "disc", does: "stops it falling over", why: "or it would fall over", role: "foot" }); if (out) t.hold("ground"); }
    if (foot?.guess && ["cushion", "sheet", "rod", "cord", "wedge"].includes(foot.shape)) t.turnInto(foot, "disc", foot.of === "rubber" || foot.of === "cloth" || foot.of === "foam" ? t.of : foot.of);
    let z = 0; const spike = t.held === "ground", pot = !!foot && OPEN.has(foot.shape) && !spike; if (foot && !legs) {
      // A name plate or a switch on its front needs a front to go on.
      const sided = !pot && !spike && t.on(foot).some((p) => p.shape !== "cord" && ["front", "back", "left", "right", "left and right"].includes(t.word(p)?.side ?? "")); if (sided && foot.guess && foot.shape === "disc") t.turnInto(foot, "block");
      const T = spike ? 150 : pot ? natural(foot.shape, 1, foot.of)[2] : 0, kg = above + 0.2 + H * 2e-4, least = Math.max(footFor(kg, H, Math.min(push, kg * 1.6), H * 0.45), 0.55 * Math.max(...tops.map((q) => Math.min(q[0], q[1])), 0)), F = spike ? 100 : clamp(Math.max(least, pot ? 0.3 * H : 0), 40, Math.max(wide, 0.42 * H + 40)), like = natural(foot.shape, F, foot.of), flat = Math.max(like[2], stockUp(foot.of, clamp(H * 0.03, foot.of === "steel" ? 4 : 8, 40))), s = t.fit(foot, spike ? [F, F, T] : [Math.max(like[0], F), F, pot ? F * T : foot.shape === "ball" || foot.shape === "dome" || foot.shape === "cone" ? F * 0.5 : foot.shape === "block" ? clamp(F * 0.42, 18, 0.24 * H) : flat]);
      if (F > 1.05 * wide) t.say(`${foot.name}: ${Math.round(F)} mm wide, so a nudge at the top can't send it over`); t.put(foot, { at: [0, 0, s[2] / 2], size: s, on: [] }); z = s[2]; if (pot || spike) z = Math.max(4, s[2] * 0.06);
      if (pot && posts.length) { const fill = t.add({ name: "Plaster", shape: "disc", of: "plaster", does: "holds the post up", why: "a post in a pot needs something round it", on: foot, side: "inside" }), d = Math.min(s[0], s[1]) * 0.8; t.put(fill, { at: [0, 0, z + s[2] * 0.3], size: [d, d, s[2] * 0.6], on: [foot], by: "in" }); }
    }

    // Posts: whatever height is left, and thick enough for that push. A board stands on its edge.
    const base = z; let end: Vec = [0, 0, z], lean = 0; const left = Math.max(H - z - tall(), 0.06 * H); if (!posts.length && !legs && left > 0.15 * H) posts.push(t.add({ name: "Post", shape: "rod", of: ["paper", "card", "cloth", "felt"].includes(t.of) ? "wood" : t.of, does: "holds the top up", why: `to bring it up to ${Math.round(H)} mm`, role: "post" }));
    const L = left / Math.max(1, posts.length), thick = (p: Piece, long: number): Vec => { const need = barFor(p.of, long, push, { pipe: p.shape === "tube" }), d = clamp(need, 3, wide * 0.7); return p.shape === "board" ? t.fit(p, [Math.max(stockUp(p.of, d * 0.7), 3), Math.max(d * 1.8, wide * 0.3), long]) : p.shape === "block" ? t.fit(p, [Math.max(stockUp(p.of, d), 6), Math.max(stockUp(p.of, d), 6), long]) : t.fit(p, [stockUp(p.of, d), stockUp(p.of, d), long]); };
    if (legs) {
      const flat = share > 0 && tops[0][2] > 8, up = posts.length ? Math.min(0.6 * H, left * 0.7) : left, r1 = Math.max(wide / 2, footFor(above + 1, H, push, H * 0.6) / 2) * 0.96, n = clamp(legs.n, 3, 6), d = Math.max(barFor(legs.of, Math.hypot(up, r1), push / 2, { pipe: legs.shape === "tube" }), 8), r0 = flat ? 0.34 * Math.min(tops[0][0], tops[0][1]) : (d * 0.95) / Math.sin(Math.PI / n), across: number | [number, number] = legs.shape === "board" ? [stockUp(legs.of, d * 0.7), d * 1.8] : stockUp(legs.of, d);
      const hub = flat ? head! : (head && share === 0 && !posts.length ? head : t.add({ name: "Hub", shape: "disc", of: t.of, does: "joins the legs", why: "to join the legs to" })), hz = flat ? tops[0] : t.fit(hub, [Math.max(tops[0]?.[0] ?? 0, 2 * r0 + 3 * d), Math.max(tops[0]?.[1] ?? 0, 2 * r0 + 3 * d), clamp(d * 1.8, 14, 45)]), low = flat ? up : up - hz[2]; if (!flat) t.put(hub, { at: [0, 0, low + hz[2] / 2], size: hz, on: [], as: "disc" });
      t.put(legs, ...Array.from({ length: n }, (_, i) => { const a = (360 / n) * (i + 0.5) * RAD, top = low + hz[2] * 0.6, A: Vec = [r1 * Math.cos(a), r1 * Math.sin(a), 0], b: Vec = [r0 * Math.cos(a), r0 * Math.sin(a), top], w = Array.isArray(across) ? across : [across, across], len = Math.hypot(r1 - r0, top); return { at: [(A[0] + b[0]) / 2, (A[1] + b[1]) / 2, top / 2] as Vec, size: [w[0], w[1], len] as Vec, tip: -Math.atan2(r1 - r0, top) / RAD, turn: a / RAD, by: "socket" as const, on: [hub] }; })); end = [0, 0, up]; if (!flat && heads[0] === hub) { heads.shift(); tops.shift(); }
    }
    // Several arms fold on each other, each hinged on the end of the last, so the top hangs in front of the foot. One post, or several that aren't arms, goes straight up.
    if (posts.length > 1 && posts.some((p) => /\b(?:arm|boom|joint|elbow)\b/i.test(p.name))) { let on: string | undefined; const up = (H - z) / (posts.length - 0.3), same = posts.map((p) => thick(p, up)).sort((a, b) => a[0] * a[1] - b[0] * b[1])[0]; posts.forEach((p, i) => { const s = i % 2 ? 50 : -20, len = up / Math.cos(20 * RAD) / (i % 2 ? 1.1 : 1), w = same, to: Vec = [end[0] + len * Math.sin(s * RAD), 0, end[2] + len * Math.cos(s * RAD)], y = i % 2 ? w[1] + 1 : 0; t.bar(p, [end[0], y, end[2]], [to[0], y, to[2]], [w[0], w[1]], { on: [i ? posts[i - 1] : foot!], ...(i ? {} : { by: "socket" as const }), way: i ? [0, 1, 0] : [0, 0, 1] }); on = t.move(p, { joint: "hinge", at: [end[0], y, end[2]], axis: [0, 1, 0], lo: -30, hi: 30, stays: true, says: `Bend the ${p.name.toLowerCase()}`, ...(on ? { on } : {}) }); p.moves = "turns"; end = to; lean = -20; }); }
    else posts.forEach((p, i) => { const w = thick(p, L), into = !i && foot && !pot && !spike && !legs ? Math.min(z * 0.65, Math.max(6, w[0] * 1.2), 30) : 0; t.put(p, { at: [0, 0, end[2] + (L - into) / 2], size: [w[0], w[1], L + into], on: [i ? posts[i - 1] : (legs ? t.named(/^hub/i)[0] ?? legs : foot!)], ...(into ? { by: "socket" as const } : {}) }); end = [0, 0, end[2] + L]; });

    // Then the top, one thing on another, and what goes round it leaning out.
    const under = posts.at(-1) ?? legs ?? foot!; if (shade && bulb) { lamp(t, { shade, bulb, size: tops[0], end, on: under, ...(lean ? { tip: lean } : {}) }); end = [end[0], end[1], end[2] + riseOf(tops[0])]; } heads.forEach((p, i) => { if (t.placed(p)) return; const s = tops[i]; t.put(p, { at: [end[0], end[1], end[2] + s[2] / 2], size: s, on: [i ? heads[i - 1] : under] }); end = [end[0], end[1], end[2] + s[2]]; });
    if (rays && head && t.placed(head)) { const c = t.at(head)!, h = c.size!, r = Math.min(h[0], h[1]) / 2 - 2, long = Math.max(wide / 2 - r, 12) / Math.sin(65 * RAD), s = t.fit(rays, [Math.max(0.4, stockUp(rays.of, rays.shape === "sheet" ? 0.4 : 2)), Math.min(long * 0.8, ((2 * Math.PI * (r + long * 0.4)) / rays.n) * 0.96), long]); t.round(rays, r, c.at[2] + h[2] / 2 - 1, { size: s, tip: 65, on: [head], by: "pocket", ...(LEAF.test(rays.name) ? { as: "leaf" as const } : {}) }); }
    // What goes on the post: hooks and branches all the way round near the top, where a hand reaches; leaves out to either side, halfway up.
    for (const p of t.pieces) { if (t.placed(p) || !p.n || posts.length !== 1 || t.host(p) !== posts[0]) continue; const w = t.at(posts[0])!.size!, r = w[0] / 2;
      if (LEAF.test(p.name)) { const n = t.word(p)?.count ?? 2, long = clamp(wide * 0.42, 15, 400), s = t.fit(p, [Math.max(0.4, stockUp(p.of, p.shape === "sheet" ? 0.4 : 2)), long * 0.45, long]); t.round(p, r - 0.5, base + left * 0.42, { n, from: 90, size: s, tip: 52, on: [posts[0]], as: "leaf", by: "pocket" }); }
      else if (p.n >= 3 && /\b(?:hook|peg|arm|branch|branche)s?$/i.test(p.name)) { const s = t.fit(p, [clamp(wide * 0.2, 25, 110), 8, clamp(wide * 0.2, 25, 90)]); t.round(p, r + 0.2, base + left - s[2] * 0.7, { size: s, on: [posts[0]] }); } }
  },
};
