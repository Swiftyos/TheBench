// What an aircraft has to do, when the words don't settle it by themselves. "A plane that goes 40 km" does, and code reads that. "Something to get my insulin over from the mainland" doesn't, so the small model picks from a short list.
// It only ever fills in a job: what goes along, how far, and what it leaves the ground from. It's never asked what the aircraft should look like. The sums settle that.
import { FULL, mayBeReal } from "../air/mission";
import { NEEDS } from "../air/needs";
import type { Value } from "../machine/family";
import type { Heard } from "../machine/families/goal";
import { mean, type Odds, pick } from "./odds";

type Answer = { /** How the model is told of it. */ says: string /** What it comes to as settings. */; set: Record<string, Value> /** What the design's own log says. */; is: string };
type Asking = { intro: string; list: Record<string, Answer>; shots: [string, string][] /** What the log calls it. */; what: string /** How to put it right. */; fix: string };
/** The model picks this when nobody said. Then the Bench goes by what's usual, and says so. */
const UNSAID = "unsaid";
/** A job in the air that nothing here can do. */
export const OTHER = "other";

export const ASKS = {
  load: {
    what: "Takes along",
    fix: "Say how many people or how many kilograms to change it",
    intro: "Somebody wants an aircraft. What has to go along in it?",
    list: {
      one: { says: "The person themselves, or one other person.", set: { people: 1 }, is: "one person" },
      few: { says: "A few people: a family, friends, or passengers.", set: { people: 4 }, is: "four people" },
      looks: { says: "Only a camera, to film, look at, check, count or find something.", set: { camera: true }, is: "a camera" },
      small: { says: "Something small and light to be delivered.", set: { payload: 1 }, is: "a parcel of 1 kg" },
      heavy: { says: "A heavy load, more than somebody can lift.", set: { payload: 100 }, is: "a load of 100 kg" },
      other: { says: "It does another job in the air, such as spraying, towing or dropping something.", set: {}, is: "a job the Bench has no aircraft for yet" },
      unsaid: { says: "They don't say.", set: {}, is: "" },
    },
    shots: [
      ["a plane", UNSAID],
      ["I want to commute over the traffic", "one"],
      ["a glider that tows a banner", OTHER],
      ["check on the cattle at the far end of the ranch", "looks"],
      ["an aircraft to take us all to my mum's", "few"],
      ["get a generator up to the mountain hut", "heavy"],
      ["send medicine to the island", "small"],
      ["a little electric plane for the weekend", UNSAID],
      ["count the seals along the coast from the air", "looks"],
      ["something to put out grass fires from above", OTHER],
    ],
  },
  /** For a full-size one, in place of `load`. */
  crew: {
    what: "Aboard",
    fix: "Say how many people or how many kilograms to change it",
    intro: "Somebody wants a full-size aircraft. Who or what goes along in it?",
    list: {
      one: { says: "Only the pilot.", set: { people: 1 }, is: "a pilot" },
      few: { says: "A pilot and a few more: a crew at work, somebody they've come for, a family or some friends.", set: { people: 4 }, is: "four people, the pilot among them" },
      many: { says: "A group: a dozen or so passengers, soldiers or workers.", set: { people: 12 }, is: "twelve people, the pilot among them" },
      freight: { says: "Goods, post or heavy loads, and nobody but the pilot.", set: { payload: 1000 }, is: "a load of 1,000 kg" },
      other: { says: "It does a job with special gear, such as spraying, towing, or dropping water.", set: { people: 1 }, is: "a pilot, and a job the Bench has no aircraft for yet" },
      unsaid: { says: "They don't say.", set: {}, is: "" },
    },
    shots: [
      ["a full-size plane", UNSAID],
      ["a police helicopter", "few"],
      ["a mail plane for the outback", "freight"],
      ["a helicopter to lift logs out of the forest", "freight"],
      ["a crop duster", OTHER],
      ["a racing plane", "one"],
      ["a plane to bring the whole football team home", "many"],
      ["a vet's plane, to get to sick cattle", "few"],
      ["a helicopter that ferries workers to the wind farm", "many"],
      ["a quiet helicopter", UNSAID],
    ],
  },
  far: {
    what: "Goes",
    fix: "Say how many kilometres, or how many minutes in the air, to change it",
    intro: "Somebody wants an aircraft. How far does it have to go on one trip?",
    list: {
      field: { says: "It stays close by: round a field, a farm, a beach or a building.", set: { loiter: 30 }, is: "round and round close by for half an hour" },
      town: { says: "Across a town, over a valley, or to somewhere nearby.", set: { range: 20 }, is: "20 km, about across a town" },
      towns: { says: "From one town to another, or out to an island, a ship or a camp.", set: { range: 100 }, is: "100 km, about from one town to the next" },
      country: { says: "Across a country, or to the one next door.", set: { range: 1000 }, is: "1,000 km, about across a country" },
      ocean: { says: "Thousands of kilometres, from one continent to another.", set: { range: 6500 }, is: "6,500 km, about across an ocean" },
      unsaid: { says: "They don't say.", set: {}, is: "" },
    },
    shots: [
      ["a plane", UNSAID],
      ["check the fences on my farm", "field"],
      ["take the family to France for the weekend from Kent", "country"],
      ["get blood samples from the clinic to the hospital in the next town", "towns"],
      ["fly to New York from London", "ocean"],
      ["a quiet electric plane", UNSAID],
      ["a helicopter to look after the lighthouses", "towns"],
      ["a police helicopter", UNSAID],
      ["film my surf lesson", "field"],
      ["hop over the bay to work", "town"],
    ],
  },
  from: {
    what: "Takes off",
    fix: "Say what it leaves the ground from to change it",
    intro: "Somebody wants an aircraft. What does it take off from?",
    list: {
      up: { says: "Somewhere with no room to run: a roof, a garden, a yard, a boat, a clearing or a street.", set: { from: "up" }, is: "straight up, because there's no room to run" },
      hand: { says: "Somebody's hand.", set: { from: "thrown" }, is: "from somebody's hand" },
      runway: { says: "A runway, an airfield, or a big open field.", set: { from: "runway" }, is: "along a runway or a field" },
      /* The military definition of a short take-off is 1,500 ft, or 457 m, to clear a 50 ft obstacle. */
      short: { says: "A short or rough strip, with not much room to run.", set: { from: "runway", runway: 500 }, is: "from a short strip, in 500 m or less" },
      unsaid: { says: "They don't say.", set: {}, is: "" },
    },
    shots: [
      ["a plane", UNSAID],
      ["it has to leave from the deck of my boat", "up"],
      ["there's a grass strip behind the barn", "runway"],
      ["it has to get in and out of a tiny airstrip in the hills", "short"],
      ["I'd chuck it off the hill to start it", "hand"],
      ["a plane to film the harvest", UNSAID],
      ["fly out of our back garden", "up"],
      ["from the local flying club", "runway"],
      ["the beach we land on isn't very long", "short"],
      ["a plane that goes 100 km", UNSAID],
    ],
  },
} satisfies Record<string, Asking>;
export type AskId = keyof typeof ASKS;

/** How sure the model must be, asked both ways round. Under this it's a guess, and a guess never sizes an aircraft. */
const SURE = 0.5;
/** And before it takes one for a full-size aircraft. Given nothing to go by, as in "a helicopter", it still leans that way. */
const VERY = 0.85;
type Mind = { odds: Odds; signal?: AbortSignal };
/** One question, asked with its answers forwards and backwards. Nothing comes back when the model isn't sure. */
async function sure<T extends string>(b: Mind, q: { id: string; intro: string; list: Record<T, string>; shots: [string, T][]; says: string }, least = SURE): Promise<T | null> {
  const put = (w: string) => `They say: "${w}"\nThe letter:`,
    o = { id: q.id, intro: q.intro, list: q.list, shots: q.shots.map(([w, a]): [string, T] => [put(w), a]), says: put(q.says.replace(/\s+/g, " ").trim().slice(0, 300)), letters: true, bare: true, raw: true };
  const p = mean(await Promise.all([pick(b.odds, o, b.signal), pick(b.odds, { ...o, back: true }, b.signal)])),
    best = (Object.keys(p) as T[]).reduce((a, x) => (p[x] > p[a] ? x : a));
  return p[best] >= least ? best : null;
}
/** "A rescue helicopter" and "a helicopter that does loops" both name the same shape. One carries people and the other fits in the hand. Nobody should get a toy that says it lifts patients. */
const SIZES = {
  real: "A full-size one, for people to ride in or for the work that real ones do.",
  model: "A small one flown by remote control, for fun, for a child or as a hobby.",
  unsaid: "They don't say, and it could be either.",
} as const;
const SIZED: [string, keyof typeof SIZES][] = [
  ["a helicopter", UNSAID],
  ["a police helicopter", "real"],
  ["a helicopter that does loops and rolls", "model"],
  ["a plane I can fly in the park", "model"],
  ["a crop duster", "real"],
  ["a foam plane", "model"],
  ["a plane", UNSAID],
  ["a mail plane for the outback", "real"],
  ["a helicopter for my son's birthday", "model"],
  ["an aeroplane with two wings", UNSAID],
  ["a helicopter to lift logs out of the forest", "real"],
  ["a glider", UNSAID],
];
/** Whether they mean a full-size one, when their words name something that flies and don't settle it. */
export async function fullSize(b: { odds?: Odds; signal?: AbortSignal }, words: string): Promise<boolean> {
  if (FULL.test(words)) return true;
  if (!b.odds || !mayBeReal(words)) return false;
  const a = await sure({ odds: b.odds, signal: b.signal }, { id: "craft-size", intro: "Somebody wants something that flies. Which kind do they mean?", list: SIZES, shots: SIZED, says: words }, VERY).catch((x) => {
    if (b.signal?.aborted) throw x;
    return null;
  });
  return a === "real";
}
/** Which of the questions their words leave open. */
export const open = (told: Heard, full = false): AskId[] => [
  ...(["people", "payload", "camera", "glide"].some((k) => k in told) ? [] : [full ? ("crew" as const) : ("load" as const)]),
  ...(["range", "loiter", "hover", "glide"].some((k) => k in told) ? [] : ["far" as const]),
  /* A full-size one uses a runway unless they say otherwise. */ ...(full || ["from", "runway", "hover", "layout", "glide"].some((k) => k in told) ? [] : ["from" as const]),
];
export type Took = { id: AskId; answer: string; set: Record<string, Value>; what: string; is: string; why: string };
/** Fills in what they left out, from what they said. Nothing here is a fact: each is something the Bench took their words to mean, and it says so. */
export async function takenFor(b: { odds?: Odds; signal?: AbortSignal }, words: string, told: Heard, full = false): Promise<Took[]> {
  if (!b.odds) return [];
  const odds = b.odds,
    got = await Promise.all(
      open(told, full).map(async (id): Promise<Took | null> => {
        const q: Asking = ASKS[id],
          a = await sure({ odds, signal: b.signal }, { id: `craft-${id}`, intro: q.intro, list: Object.fromEntries(Object.entries(q.list).map(([k, x]) => [k, x.says])), shots: q.shots, says: words }).catch((x) => {
            if (b.signal?.aborted) throw x;
            return null;
          });
        /* Nobody gets aboard to go round a field for half an hour, unless they say so. */ if (a === "field" && (full || Number(told.people?.v))) return null;
        return !a || a === UNSAID ? null : { id, answer: a, set: q.list[a].set, what: q.what, is: q.list[a].is, why: a === OTHER ? "So this one only flies there and back" : `Going by what you said. ${q.fix}` };
      }),
    );
  return got.filter((x) => x !== null);
}

/** Which of the things it has to do they want changed, and which way, when code can't tell from the words. */
const CHANGES: [string, string][] = [
  ["it can't reach the far field and back", "range+"],
  ["the battery is flat before I'm done looking", "loiter+"],
  ["it won't fit through the hangar door", "span+"],
  ["my brother wants to come as well", "people+"],
  ["it takes for ever to get there", "cruise+"],
  ["the field it lands in is tiny", "runway+"],
  ["it comes in too hot when it lands", "stall+"],
  ["I only ever go next door", "range-"],
  ["we'd rather send two boxes at a time", "payload+"],
  ["nobody sits in the back", "people-"],
  ["I don't like it", "none"],
  ["paint it like a shark", "none"],
];
const ways = (): Record<string, string> =>
  Object.fromEntries([...["range", "loiter", "payload", "people", "cruise", "span", "runway", "stall"].flatMap((k) => [`${k}+`, `${k}-`].map((id) => [id, `${NEEDS[k][id.endsWith("+") ? "more" : "less"].replace(/^./, (c) => c.toUpperCase())}.`])), ["none", "None of those, or they don't say."]]);
export async function changeIn(b: Mind, words: string): Promise<{ slot: string; harder: boolean } | null> {
  const a = await sure(b, { id: "craft-change", intro: "Somebody has an aircraft design and wants it changed. What should it do from now on?", list: ways(), shots: CHANGES, says: words }).catch((x) => {
    if (b.signal?.aborted) throw x;
    return null;
  });
  return !a || a === "none" ? null : { slot: a.slice(0, -1), harder: a.endsWith("+") };
}
