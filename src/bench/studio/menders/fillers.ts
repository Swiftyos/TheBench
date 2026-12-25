// Gaps that no cut can close for good, because nobody saws or cuts that closely: a bearing in a laser-cut hole, a lid of card, a drawer in a cabinet. Something fills them, or somebody measures first.
import type { Filler } from "../../machine/reshape";
import type { Item } from "../../machine/model";
import { isMetal } from "../../lab/life";
import { fits } from "../../lab/stack";
import type { Mender, Remedy } from "./kinds";
import { and, called, fitOf, isMade, itemsOf, mm, withShapes } from "./parts";

/** What fits which kind of issue. */
const KINDS: [RegExp, Filler][] = [
  [/^fit-bearing-in-its-seat/, "compound"],
  [/^fit-drawer-between|^fit-shelf-between/, "measure"],
  [/^fit-shaft-in-its-bore/, "ream"],
  [/^fit-(fork-round|standoff-between)/, "shim"],
  [/^fit-(lid|cover|cap|plug|hatch|bin).*-in-the-/, "tape"],
];
/** Card and paper: nobody cuts those to a tenth of a millimetre, and their patterns are drawn flat. */
const limp = (x: Item) => x.how === "fold" || /^(card|paper|cardboard|felt|cloth)$/.test(x.mat ?? "");
export const fillers: Mender = {
  id: "fillers",
  knows: (i) => KINDS.some(([re]) => re.test(i.id)),
  *tries(i, c): Iterable<Remedy> {
    const [, what] = KINDS.find(([re]) => re.test(i.id))!,
      parts = itemsOf(i, c),
      f = fitOf(i),
      by = what === "compound" || what === "ream" ? parts.find((x) => x.how === "buy") : parts[0],
      on = parts.find((x) => isMade(x) && x !== by);
    if (!on || !by) return;
    if (what === "tape") {
      // Only for one that's loose. Tape in a tight one makes it worse.
      if (f && f.likely[1] > (f.chain.most ?? Infinity) && (limp(on) || limp(by))) yield { key: `tape-${by.type}`, says: `Wrap a strip of tape along the edge of the ${called(by)}, so it stays on`, plan: withShapes(c, { do: "fill", on: on.type, by: by.type, with: "tape" }) };
      return;
    }
    if (what === "shim") {
      // Only for those that are loose, and enough to leave each in the middle of what it may have. The same sort of joint is often loose in several places: one bag of washers does them all.
      const kind = (id: string) => /^fit-(fork-round|standoff-between)/.exec(id)?.[0],
        loose = fits(c.made).flatMap((q) => {
          const on = q.ok || kind(q.id) !== kind(i.id) ? undefined : c.made.m.items.find((x) => isMade(x) && q.fit.items.includes(x.key) && (/fork/.test(i.id) ? x.key === q.fit.items[1] : true)),
            it = c.made.m.items.find((x) => x.key === q.fit.items[0]),
            { least = 0, most = 0 } = q.fit.chain,
            more = q.fit.likely[1] > most ? Math.round(((q.fit.likely[0] + q.fit.likely[1] - least - most) / 2) * 10) / 10 : 0;
          return on && it && more >= 0.1 ? [{ on, by: it, more }] : [];
        }),
        where = [...new Set(loose.map((q) => q.on))].map(called);
      if (loose.length)
        yield {
          key: `shim-${kind(i.id)}`,
          says: `Put thin washers, ${and([...new Set(loose.map((q) => `${mm(q.more)} mm`))])} of them, ${/fork/.test(i.id) ? `on the screws that the ${and([...new Set(where)])} turn on` : `under each ${called(loose[0].by)}`}`,
          plan: withShapes(c, ...loose.map((q) => ({ do: "fill", on: q.on.type, by: q.by.type, with: "shim", mm: q.more }) as const)),
        };
      return;
    }
    if (what === "ream") {
      const d = Number(/ream it to ([\d.]+) mm/i.exec(i.says)?.[1] ?? 0);
      if (d && on.how !== "print") yield { key: `ream-${on.type}-${by.type}`, says: `Ream the ${called(on)}'s hole to exactly ${mm(d)} mm`, plan: withShapes(c, { do: "fill", on: on.type, by: by.type, with: "ream", mm: d }) };
      return;
    }
    if (what === "measure") {
      // How much smaller it has to be than the space: whatever else goes in there with it, and what it's drawn with to spare.
      const thing = called(by).replace(/ .*/, ""),
        { least = 0, most = 2, sizes = [] } = f?.chain ?? {},
        less = Math.round((sizes.slice(2).reduce((a, q) => a - q.way * q.mm, 0) + (least + Math.min(most, least + 4)) / 2) * 10) / 10;
      yield { key: `measure-${by.type}`, says: `Put the frame together first, measure the space, and cut the ${thing} ${mm(less)} mm narrower`, plan: withShapes(c, { do: "fill", on: on.type, by: by.type, with: "measure", mm: less }) };
      return;
    }
    // The same bearing is often loose in more than one part. Each of them gets the glue, and is named.
    const loose = fits(c.made).flatMap((q) => (!q.ok && /^fit-bearing-in-its-seat/.test(q.id) && q.fit?.items.some((k) => c.made.m.items.find((x) => x.key === k)?.type === by.type) ? q.fit.items.flatMap((k) => c.made.m.items.filter((x) => x.key === k && isMade(x))) : [])),
      seats = [...new Map([on, ...loose].map((x) => [x.type, x])).values()],
      // Retaining compound only sets where it's shut in between two metals (Loctite 638, technical data sheet). In wood or plastic it's epoxy.
      glueOf = (x: Item) => (x.mat && isMetal(x.mat) ? "compound" : "epoxy") as Filler,
      glues = and([...new Set(seats.map((x) => (glueOf(x) === "compound" ? "retaining compound" : "epoxy")))]),
      fills = seats.map((x) => ({ do: "fill", on: x.type, by: by.type, with: glueOf(x) }) as const),
      where = and(seats.map(called));
    // Glue only bridges a thin gap, so a hole that's a lot too wide is drawn smaller as well.
    const fix = i.finding?.fixes?.length ? 0 : Number(/draw it ([\d.]+) mm/.exec(i.says)?.[1] ?? 0),
      now = fitOf(i)?.chain.sizes[0]?.mm ?? 0,
      by_ = fix && now ? Math.round((fix - now) * 100) / 100 : 0;
    if (by_ && Math.abs(by_) < 1) yield { key: `seat-${on.type}-${by.type}`, says: `Cut the bearing's hole ${fix} mm across and set it in ${glueOf(on) === "compound" ? "retaining compound" : "epoxy"}`, plan: withShapes(c, { do: "gap", on: on.type, by: by.type, mm: by_, way: "z" }, ...fills) };
    yield { key: `compound-${on.type}-${by.type}`, says: `Set the ${called(by)} in the ${where} with ${glues}`, plan: withShapes(c, ...fills) };
  },
};
