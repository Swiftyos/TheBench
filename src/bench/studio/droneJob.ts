// What a drone is for, when the words don't settle it by themselves. "A drone that sprays 20 litres" does, and code reads that. "Something to keep the slugs off my beans" doesn't, so the small model picks the job from a short list, and the kind of drone follows from the job.
import { ruledOut } from "../machine/blocks/interview";
import type { Value } from "../machine/family";
import { droneGoal, type Heard, jobbed } from "../machine/families/goal";
import { mean, type Odds, pick } from "./odds";

/** Each job: how the model is told of it, what to call it on screen, and the same thing in words that code can read. */
export const JOBS = {
  fun: { says: "Racing it, doing tricks, or a hobby kit to build and learn from.", name: "flying for fun", as: "" },
  selfie: { says: "A tiny one that follows somebody about and films them.", name: "following you and filming", as: "a tiny flying camera that films me" },
  photos: { says: "Ordinary photos and videos from the air. Also any drone with no purpose given.", name: "photos and videos from the air", as: "a camera drone" },
  film: { says: "Film and television crews, with a cinema camera.", name: "filming for cinema", as: "a cinema drone" },
  map: { says: "Measuring or mapping land and building sites, or seeing how crops are growing.", name: "mapping land from above", as: "a mapping drone" },
  find: { says: "Finding people or animals, or seeing in the dark by warmth: police, rescue, fire, lost pets.", name: "finding people and animals by their warmth", as: "a drone with a thermal camera" },
  inspect: { says: "Looking closely at something high up or hard to reach: roofs, pylons, bridges.", name: "looking closely at things out of reach", as: "a folding camera drone with a zoom lens" },
  spray: { says: "Putting a liquid on crops or plants.", name: "spraying crops", as: "a crop spraying drone" },
  spread: { says: "Scattering something dry: seed, feed, fertiliser, salt.", name: "spreading seed or feed", as: "a drone that spreads seed" },
  haul: { says: "Moving something heavy, more than a full rucksack's worth.", name: "carrying heavy loads", as: "a cargo drone" },
  parcel: { says: "Taking something small and light to somebody.", name: "delivering small things", as: "a cargo drone that delivers 1 kg" },
  indoors: { says: "Flying safely in rooms or close to people, for children, or for somebody learning to fly with goggles on.", name: "flying safely near people", as: "a tiny camera drone with propeller guards to fly indoors" },
  other: { says: "Another job in the air that none of these does.", name: "", as: "" },
} as const;
export type Job = keyof typeof JOBS;

const SHOTS: [string, Job][] = [
  ["a drone", "photos"],
  ["something that chucks grain about for my hens from the air", "spread"],
  ["my cat gets out at night, a drone to help", "find"],
  ["a quadcopter to solder together with my daughter", "fun"],
  ["a drone for the gutters, I can't go up ladders", "inspect"],
  ["get sandbags over the river when it floods, by drone", "haul"],
  ["a flying thing my boy can use in the lounge", "indoors"],
  ["drone for our trip to Iceland", "photos"],
  ["drone to get rid of greenfly on the roses", "spray"],
  ["a drone that writes words in the sky with smoke", "other"],
  ["how big is my paddock? a drone to tell me", "map"],
  ["send my neighbour her keys by drone", "parcel"],
  ["a drone for shooting our feature with the big lenses", "film"],
  ["a little drone that comes along on my bike rides and records me", "selfie"],
];
/** How sure the model must be, asked both ways round. Under this it's a guess, and a guess never sizes a drone. */
const SURE = 0.5;
/** What the model makes of the job, or nothing if it isn't sure. */
export async function jobIn(b: { odds: Odds; signal?: AbortSignal }, words: string): Promise<Job | null> {
  const put = (w: string) => `The wish: "${w}"\nThe letter:`,
    o = {
      id: "drone-job",
      intro: "Somebody wants a drone. What will it mostly be used for?",
      list: Object.fromEntries(Object.entries(JOBS).map(([id, j]) => [id, j.says])) as Record<Job, string>,
      shots: SHOTS.map(([w, j]): [string, Job] => [put(w), j]),
      says: put(words.replace(/\s+/g, " ").trim().slice(0, 300)),
      letters: true,
      bare: true,
      raw: true,
    };
  const p = mean(await Promise.all([pick(b.odds, o, b.signal), pick(b.odds, { ...o, back: true }, b.signal)])),
    best = (Object.keys(p) as Job[]).reduce((a, x) => (p[x] > p[a] ? x : a));
  return p[best] >= SURE ? best : null;
}
/** Words for the plain flat drone that hobbyists build, or numbers that only fit one. Those are taken as they're said. */
const HOBBY = /\b(?:rac(?:e|es|er|ing)|freestyle|acrobat\w*|tricks|fpv|diy|hobby|(?:hexa|octo|multi) ?copt[eo]rs?|kit|flat|carbon)\b/i;
const LOOSE = /^(?:camera|photos?|photograph\w*|pictures?|film(?:s|ing)?|video\w*|footage|4k|8k)$/;
/** Drones people know by name, and what each is for. A name is exact, so nobody has to guess. From DJI's own pages. */
const KNOWN: [RegExp, string][] = [
  [/\bneo\b/i, "a tiny flying camera that films me"],
  [/\bflip\b/i, "a folding camera drone under 249 g with full propeller guards"],
  [/\b(?:mini|lito)\b/i, "a folding camera drone under 249 g"],
  [/\bair ?[23]/i, "an all-rounder folding camera drone"],
  [/\bmavic\b/i, "a folding flagship camera drone"],
  [/\bavata\b/i, "a first-person drone for newcomers, flown with goggles"],
  [/\binspire\b/i, "a cinema drone"],
  [/\bmatrice\b/i, "a drone with a thermal camera"],
  [/\bagras\b/i, "a crop spraying drone"],
  [/\bflycart\b/i, "a cargo drone"],
];
/** Only these on either side of "drone" say nothing about what it's for. */
const PLAINLY = /^(?:please |can you |could you |i(?:'d| would)? (?:want|like|need) |(?:make|design|build) (?:me )?)*(?:an? |the |my )?(?:big |large |huge |nice |good |new |cool )*(?:drone|quad ?copt[eo]r)s?[.!?]?$/i;
/** What the design's own log says about that. */
export const jobSays = (u: { job: Job; by: "you" | "model" | "bench"; like?: string /** They did say, and nobody could tell what they meant. */; lost?: boolean }): [pick: string, because: string] =>
  u.like
    ? [`the same work as a ${u.like.replace(/^./, (c) => c.toUpperCase())}`, `You said "${u.like}"`]
    : u.job === "other"
      ? ["a job the Bench has no drone for yet", "So this is an ordinary camera drone. It can go there and look"]
      : u.lost
        ? [JOBS.photos.name, "The Bench couldn't tell what it's for from your words, so this is an ordinary camera drone. Say it another way and it's designed for that"]
        : [JOBS[u.job].name, u.by === "model" ? "Going by what you said. Say so if it's for something else" : "You didn't say what it's for, so it's the kind most people mean. Say what you'll use it for and it's designed for that"];
/** Settings for a drone whose words left its job open: from the model where it's sure, otherwise a folding camera drone, which is what most people mean. Nothing at all if the words did settle it. */
export async function jobFor(b: { odds?: Odds; signal?: AbortSignal }, words: string, told: Heard): Promise<{ told: Heard; job: Job; by: "you" | "model" | "bench"; like?: string /** They did say, and nobody could tell what they meant. */; lost?: boolean } | null> {
  /* "Camera" by itself says what's on it, and not what it's for: a flying camera to see whether the chimney is falling apart. */ const loose = told.eye?.v === "cam-three" && LOOSE.test(told.eye.said) && !["kit", "limit", "frame", "payload"].some((x) => x in told);
  if ((jobbed(told) && !loose) || ["prop", "rotors"].some((x) => x in told) || HOBBY.test(words)) return null;
  /* Nearly every job here is done with a camera, and they don't want one. */ if (ruledOut(words).includes("camera")) return null;
  /* Such as "something like a Mavic". */ const known = /\b(?:dji|like (?:an?|the))\b/i.test(words) ? KNOWN.find(([re]) => re.test(words)) : undefined;
  if (known) return { told: { ...droneGoal(known[1]), ...told }, job: "photos", by: "you", like: words.match(known[0])?.[0] };
  const said = PLAINLY.test(words.trim()) ? "photos" : b.odds ? await jobIn({ odds: b.odds, signal: b.signal }, words).catch(() => null) : null;
  if (said === "fun" || (loose && (!said || ["photos", "film", "other"].includes(said)))) return null;
  /* A load in their own words, such as "250 g", stays what it is. */ if (!said && "payload" in told) return null;
  const job: Job = said ?? "photos",
    by = said && !PLAINLY.test(words.trim()) ? "model" : "bench",
    /* A size is all they said about it, so the size picks the camera. */ as = job !== "photos" && job !== "other" ? JOBS[job].as : /\b(?:big|large|huge)\b/i.test(words) ? "a flagship camera drone" : /\btiny\b/i.test(words) ? JOBS.selfie.as : JOBS.photos.as,
    more: Record<string, { v: Value; said: string }> = droneGoal(as);
  return { told: loose ? { ...told, ...more } : { ...more, ...told }, job, by, ...(!said ? { lost: true } : {}) };
}
