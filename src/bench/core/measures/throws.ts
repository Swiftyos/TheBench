// Throwing. Somebody stands it on the floor, loads it and lets go. What counts is how far in front of it the ball comes back down to where it started.
import { ballOf, hurts, USUAL } from "../balls";
import type { Shot } from "../blocks/arm";
import type { Measure, Trial } from "../types";

/** Follows the ball up and back down to where it started, and gives back how far in front of the stand that is, m. */
function follow(t: Pick<Trial, "s" | "rig" | "get">) {
  const shot = t.get<Shot>("throw.ball"), front = Math.max(...t.rig.m.feet.filter((f) => f.link === t.rig.bone("#base").link).map((f) => t.s.point(f.link, f.at)[0]), t.s.w.place(0)[0]); let z0 = 0, was = shot.at(), up = false, land: number | undefined;
  return { /** It has settled, and counts from here. */ set() { was = shot.at(); z0 = was[2]; }, flies: () => up, fast: () => Math.hypot(...shot.v()), look(): number | undefined { if (land !== undefined) return land; const p = shot.at(); up ||= p[2] > z0 + 0.1; if (up && p[2] <= z0 && was[2] > z0) land = was[0] + ((p[0] - was[0]) * (was[2] - z0)) / (was[2] - p[2]) - front; was = p; return land; } };
}

export const throws: Measure = {
  id: "throws", says: "throw or launch something a set distance", hears: /\b(?:throw|throws|throwing|launch|launches|fling|flings|hurl|hurls|catapult|trebuchet|lob|lobs|shoot|shoots)\b/i, unit: "m", better: "more", fact: "Throws", sees: "how far it throws", fails: (j) => `it doesn't throw ${j.least} m`, usual: { want: 5, with: { d: ballOf({}).d, g: ballOf({}).g, what: USUAL } }, also: ["waits"],
  needs: (j) => [{ does: "throws", with: { far: j.least ?? 5, ...j.with }, as: "throw" }, { does: "holds back", with: {}, on: "hook", as: "latch" }, { does: "stands", with: {}, as: "feet" }],
  tries: (j, { got, worst }) => `Stand it on a level floor with ${Math.ceil(got * 1.5)} m clear in front of it, and nobody there. Load it, stand to one side and let it go. The ball should come down about ${got.toFixed(1)} m in front of it. Everything in it can be a little out, and then it may be ${worst.toFixed(1)} m. You asked for ${j.least} m. Try it five times: the third best is what it really does.`,
  line: (j) => `Throws a ${ballOf(j.with).name.toLowerCase()} (${j.with.d} mm, ${j.with.g} g) at least ${j.least} m.`,
  finds: (j, most) => (most.speed ? [hurts(ballOf(j.with), most.speed)] : []),
  run(t) {
    const ball = follow(t); t.until(0.3, 0.1, () => false); ball.set(); t.act("let-go");
    t.until(6, 0.002, () => { const far = ball.look(); if (ball.flies()) t.note("speed", ball.fast()); return far !== undefined; }); return ball.look() ?? -Infinity;
  },
  shows(t) { const ball = follow(t); let far: number | undefined; return { look: (at) => { if (at < 0.3) ball.set(); else far = ball.look(); }, says: () => (far !== undefined ? [["Landed", `${far.toFixed(1)} m away`]] : ball.flies() ? [["Ball", "in the air"]] : []) }; } };
