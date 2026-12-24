// A few plain words about a drone, and the kind it comes to. The model here is a stand-in that always gives the answer it's told to.
import { beforeAll, describe, expect, it } from "vitest";
import { droneGoal } from "../src/bench/machine/families/goal";
import { quick } from "../src/bench/studio/checks";
import { type Job, JOBS, jobFor, jobIn, jobSays } from "../src/bench/studio/droneJob";
import { improving } from "../src/bench/studio/improve";
import type { Odds } from "../src/bench/studio/odds";
import { made } from "./droneGoals";
import { tools } from "./machineKit";

/** Answers with one job, this sure of it, whichever order the list comes in. */
const mind =
  (job: Job, sure = 0.9): Odds =>
  async (q) => {
    const line = q.messages[0].content.split("\n").find((x) => x.includes(JOBS[job].says)) as string;
    return { [line[0]]: sure };
  };
const never: Odds = async () => {
  throw new Error("Nobody should ask");
};
const jobOf = (words: string, odds?: Odds) => jobFor({ odds }, words, droneGoal(words));

describe("what a drone is for", () => {
  it("hears the same answer forwards and backwards", async () => {
    for (const job of Object.keys(JOBS) as Job[]) expect(await jobIn({ odds: mind(job) }, "a drone")).toBe(job);
  });
  it("takes a guess for no answer", async () => {
    expect(await jobIn({ odds: mind("haul", 0.4) }, "a drone")).toBeNull();
  });
  it("doesn't ask when the words settle it", async () => {
    for (const w of ["a drone that sprays 20 litres", "a racing drone", "a cinema drone", "a drone with 7 inch propellers"]) expect(await jobOf(w, never), w).toBeNull();
  });
  it("doesn't ask when the words say nothing", async () => {
    expect(await jobOf("a drone", never)).toMatchObject({ job: "photos", by: "bench" });
    expect((await jobOf("make me a big drone", never))?.told.eye.v).toBe("cam-trio");
  });
  it("designs for the job the model is sure of", async () => {
    expect((await jobOf("something to keep the slugs off my beans, a drone", mind("spray")))?.told.kit.v).toBe("spray-tank");
    expect((await jobOf("is the chimney falling apart? need a flying camera", mind("inspect")))?.told.eye.v).toBe("cam-twin");
  });
  it("leaves a plain camera drone alone, whatever the model says of films", async () => {
    expect(await jobOf("a drone for wedding videos", mind("film"))).toBeNull();
  });
  it("says so when no drone does that job", async () => {
    expect(await jobOf("a drone to clean windows", mind("other"))).toMatchObject({ job: "other", by: "model" });
  });
  it("says it couldn't tell, and not that nobody said", async () => {
    const u = await jobOf("a drone to clean windows", mind("inspect", 0.3));
    expect(u).toMatchObject({ job: "photos", by: "bench", lost: true });
    expect(jobSays(u as NonNullable<typeof u>)[1]).toMatch(/couldn't tell/);
    expect((await jobOf("a drone", never))?.lost).toBeUndefined();
  });
  it("knows the ones people know by name", async () => {
    const eye = async (w: string) => (await jobOf(w, never))?.told.eye?.v;
    expect(await eye("something like a Mavic")).toBe("cam-trio");
    expect(await eye("a drone like a DJI Mini")).toBe("cam-three");
    expect(await eye("a drone like the Inspire")).toBe("cam-cine");
  });
});
describe("with no model at all", () => {
  let t: Awaited<ReturnType<typeof tools>>;
  beforeAll(async () => {
    t = await tools();
  }, 60000);
  it.each([
    ["a drone", "folding"],
    ["a drone to inspect roofs", "folding"],
    ["a cinewhoop", "guarded"],
    ["a racing drone", "flat-plate"],
    ["a drone without a camera", "flat-plate"],
  ])(
    "%s",
    async (words, frame) => {
      const d = await made(t, words);
      expect(d.p.way).toBe("drone");
      expect(d.set.frame).toBe(frame);
      expect(d.stops).toEqual([]);
    },
    120000,
  );
  it("leaves the camera out when they don't want one", async () => {
    const { p, set } = await made(t, "a drone with no camera");
    expect(p.extras).not.toContain("camera");
    expect(set.camera).toBe(false);
  }, 120000);
  it("finds versions that work, though nobody publishes figures for its battery board", async () => {
    const { p, b } = await made(t, "a camera drone"),
      run = improving(t.k, t.e, p, { made: b, checks: quick(p, b) }, { wall: 4000, run: false });
    let r = run.next();
    while (!r.done) r = run.next();
    expect(r.value.tried).toBeGreaterThan(0);
    expect(r.value.worked).toBeGreaterThan(0);
  }, 120000);
});
