// Throwing. Somebody stands it on the floor, loads it and lets go. What counts is how far in front of it the ball comes back down to where it started.
import type { Shot } from "../blocks/arm";
import type { Measure } from "../types";

export const throws: Measure = {
  id: "throws", says: "throw or launch something a set distance", hears: /\b(?:throw|throws|throwing|launch|launches|fling|flings|hurl|hurls|catapult|trebuchet|lob|lobs|shoot|shoots)\b/i, unit: "m", better: "more", fact: "Throws", usual: { want: 5, with: { d: 46, g: 4.5 } }, also: ["waits"],
  needs: (j) => [{ does: "throws", with: { far: j.least ?? 5, ...j.with }, as: "throw" }, { does: "holds back", with: {}, on: "hook", as: "latch" }, { does: "stands", with: {}, as: "feet" }],
  tries: (j, { got, worst }) => `Stand it on a level floor with ${Math.ceil(got * 1.5)} m clear in front of it, and nobody there. Load it, stand to one side and let it go. The ball should come down about ${got.toFixed(1)} m in front of it. Everything in it can be a little out, and then it may be ${worst.toFixed(1)} m. You asked for ${j.least} m. Try it five times: the third best is what it really does.`,
  line: (j) => `Throws a ${j.with.d} mm ball that weighs ${j.with.g} g at least ${j.least} m.`,
  run(t) {
    const shot = t.get<Shot>("throw.ball"), front = Math.max(...t.rig.m.feet.filter((f) => f.link === t.rig.bone("#base").link).map((f) => t.s.point(f.link, f.at)[0]), t.s.w.place(0)[0]); t.until(0.3, 0.1, () => false);
    const z0 = shot.at()[2]; let was = shot.at(), up = false, land = -Infinity; t.act("let-go");
    t.until(6, 0.002, () => { const p = shot.at(); up ||= p[2] > z0 + 0.1; if (up && p[2] <= z0 && was[2] > z0) { land = was[0] + ((p[0] - was[0]) * (was[2] - z0)) / (was[2] - p[2]); return true; } was = p; return false; }); return land - front;
  } };
