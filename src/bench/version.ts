// The Bench's version, in one place: the page, the Mac app and the toolbox for AI apps all read it here.
// Each time it's published the number goes up: the last one for fixes, the middle one for something new. Add a line at the top, then run scripts/release.sh.
export type Release = { v: string; on: string; /** What somebody using it would notice, in their words. */ news: string[] };
/** Every release, newest first. How many there are is the build number. */
export const RELEASES: [Release, ...Release[]] = [
  { v: "0.2.0", on: "2026-12-23", news: ["Colours: give each part its own, from ready ones, a picker or a set that goes together", "A realistic 3D view. Stop moving it and it sharpens into a photograph", "Take apart: a slider from all together to every part on its own", "The robot dog and the Micro Duck, drawn again", "Everyday things such as bottles, bags, lamps and cake, not only machines"] },
  { v: "0.1.0", on: "2026-12-23", news: ["The first complete Bench, for the web and the Mac"] },
];
export const VERSION = RELEASES[0].v;
