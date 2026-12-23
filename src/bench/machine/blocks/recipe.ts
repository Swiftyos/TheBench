// What a recipe gets and gives: the interview's answers in, blocks out. A recipe only says what sits on what and a sensible starting size. The kit does the rest.
import type { Set, Value } from "../family";
import type { Extra, SortId } from "./interview";
import type { Block } from "./kit";
export type Answers = { ask: string; name: string; sort: SortId; way: string; extras: Extra[]; look: { color: string; accent: string; label: string; /** Colours somebody picked for single parts, by sort of part. See paint.ts. */ parts?: Record<string, string> }; /** Shaped like: duck, dog, person. */ like?: string; /** Numbers and choices, as block.slot. */ tune?: Record<string, Value>; minutes?: number; /** Kilograms it has to carry. */ load?: number };
export type Draft = { /** Settings of the first block, the one everything else sits on. */ body: Set; /** Its kind, if it isn't a plain case. */ root?: string; blocks: Block[]; lives: "inside" | "outside"; plug: boolean; /** How long a charge should last. */ minutes?: number; load?: number; /** Extras this recipe has already dealt with. */ done?: Extra[] };
export type Recipe = (a: Answers, has: (x: Extra) => boolean) => Draft;
