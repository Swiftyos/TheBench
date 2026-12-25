// What a mender is: somebody who knows how to put one kind of issue right.
import type { Kernel } from "../../geometry";
import type { Finding } from "../../lab/finding";
import type { Engine } from "../../sim/engine";
import type { Check } from "../checks";
import type { Made, Plan } from "../plan";

/** Something the Bench shows as wrong with a design. */
export type Issue = {
  /** Two builds of a design have the same issue when this is the same. */ key: string;
  /** Where it's shown: "card" for the checks on the design's own card, or the study that found it. */ on: string;
  id: string;
  name: string;
  says: string;
  /** How far over its limit, as a share of it. */ bad: number;
  finding?: Finding;
  check?: Check;
};
/** The design as it is now, and what to build and test it with. */
export type Case = { k: Kernel; e: Engine; plan: Plan; made: Made };
/** One thing to try. Nobody is shown it before it's been built and put through every check. */
export type Remedy = {
  key: string;
  /** What it does, for the button's line: "Drill a 9 mm hole in the leg for each bolt". */ says: string;
  plan: Plan;
  /** It changes how the design looks, in a few words. Tried only when nothing gentler works. */ looks?: string;
  /** It gives up some of what was asked for, in a few words: "holds 8 kg, not 12". Never done without asking. */ less?: string;
  /** What it does to the price and the weight, when that's enough to matter. */ costs?: string;
  /** The finding itself asks for this very change, because without it the thing isn't safe. What it costs is said, but it isn't held back for it. */ told?: true;
};
export type Mender = {
  id: string;
  /** Whether it knows about this kind of issue. Cheap: it's asked about every one. */ knows: (i: Issue, c: Case) => boolean;
  /** Only its own cure will do, so nobody else is asked: how fast a child may go isn't put right with a longer wheelbase. */ alone?: true;
  /** What to try, gentlest first: what changes nothing anybody sees, then what does, then what gives something up. Work out sizes from the finding and the shapes, don't guess. Each is asked for only when the one before was no good, so a search belongs here. While it's searching it can hand back null now and then, so the page stays awake. */ tries: (
    i: Issue,
    c: Case,
  ) => Iterable<Remedy | null>;
};
