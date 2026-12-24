// What people throw. The balls for a game are what its rules say. Each has what it takes to buy one, and how stiff it is, because that decides whether it stings or breaks something.
import { finding, type Finding } from "../lab/finding";
import type { Danger, Sizes } from "./types";

export type Ball = { name: string; /** What people call it. */ says: RegExp; /** How far across, mm, and how heavy, g. */ d: number; g: number; /** How hard it pushes back for each millimetre it's squeezed, N. */ stiff: number; /** What a shop calls a few of them, and about what they cost, $. */ pack: string; price: number; colour: string };
/** Anything this stiff or more hits like a stone. */ const HARD = 150;
const BALLS: Record<string, Ball> = {
  // Shops sell these for practising golf indoors: EVA foam, 42 mm, 4.5 g each. That's read in a search summary, because the shops' pages turn programs away, so the guide says to weigh one. Foam that light gives way at 1 to 3 MPa. By Hertz's sum, one that lands at 8 m/s gets squeezed 3 mm at the stiff end of that, with 30 N for each of them.
  foam: { name: "Foam ball", says: /\b(?:foam|soft|sponge) (?:rubber |golf |practi[cs]e )*balls?\b/i, d: 42, g: 4.5, stiff: 30, pack: "Foam practice golf balls, 42 mm, a few", price: 5, colour: "#ff6b3d" },
  // The table tennis federation presses on one with 50 N and lets it give 0.71 to 0.84 mm.
  pingpong: { name: "Table tennis ball", says: /\b(?:ping ?-?pong|table tennis)(?: balls?)?\b/i, d: 40, g: 2.7, stiff: 65, pack: "Table tennis balls, 40 mm, pack of 6", price: 3, colour: "#faf8f0" },
  // The World Squash Federation asks for 3.2 N a millimetre at 23 °C: https://www.klubben.no/media/multicase/documents/wsf_ball-specifications.pdf
  squash: { name: "Squash ball", says: /\bsquash balls?\b/i, d: 40, g: 24, stiff: 3.2, pack: "Squash ball", price: 4, colour: "#26282b" },
  // The tennis federation presses with 80 N and lets it give 5.6 to 7.4 mm: https://www.itftennis.com/media/14859/2026-itf-ball-approval-procedures.pdf
  tennis: { name: "Tennis ball", says: /\b(?<!table )tennis balls?\b/i, d: 67, g: 58, stiff: 12, pack: "Tennis balls, tube of 3", price: 5, colour: "#d3e34a" },
  // Stiffness of the hard ones is only good to a factor of two or so. They're so far over that it makes no odds.
  golf: { name: "Golf ball", says: /\bgolf ?balls?\b/i, d: 42.7, g: 45.9, stiff: 500, pack: "Golf balls, a few", price: 5, colour: "#f4f4f0" },
  baseball: { name: "Baseball", says: /\bbase ?balls?\b/i, d: 74, g: 145, stiff: 200, pack: "Baseball", price: 6, colour: "#f4f1e8" },
  cricket: { name: "Cricket ball", says: /\bcricket balls?\b/i, d: 72, g: 160, stiff: 400, pack: "Cricket ball", price: 10, colour: "#8c1f22" },
  marble: { name: "Glass marble", says: /\bmarbles?\b/i, d: 16, g: 5.4, stiff: 60000, pack: "Glass marbles, bag", price: 4, colour: "#4a8fb5" } };
/** The one it's for when nobody says. */ export const USUAL = "foam";
const round = (d: number) => (Math.PI / 6) * d ** 3, /** g for each mm³. */ FOAM = BALLS.foam.g / round(BALLS.foam.d);

/** Which ball somebody means, and the word for it. The practice golf balls made of foam come before the real ones. */
export function ballIn(ask: string): { id: string; ball: Ball; said: string } | undefined { for (const [id, ball] of Object.entries(BALLS)) { const m = ask.match(ball.says); if (m) return { id, ball, said: m[0] }; } return undefined; }
/** What a foam ball this far across weighs, g. */ export const foamy = (d: number) => Math.round(FOAM * round(d) * 10) / 10;
/** The ball a job is about. One nobody has a name for is foam if it's as light as foam. Otherwise it could be anything, so it counts as hard. */
export function ballOf(w: Sizes): Ball {
  const kind = BALLS[String(w.what ?? USUAL)] ?? BALLS[USUAL], d = Number(w.d ?? kind.d), g = Number(w.g ?? kind.g); if (Math.abs(d - kind.d) < 0.5 && Math.abs(g - kind.g) < 0.05) return kind;
  const light = g / round(d) < 2 * FOAM; return { ...(light ? BALLS.foam : { ...BALLS.golf, name: "Ball", colour: "#8a8f96" }), d, g, pack: `${light ? "Foam balls" : "Balls"}, ${Math.round(d)} mm and ${g} g each` };
}

/** Toys may have this much, J for each m² that touches, when it's over 0.08 J in all. From EN 71-1, as https://www.qima.com/consumer-products/lab-testing/toy-gun-projectile-safety sums it up. */ const TOY = 2500, LITTLE = 0.08;
/** How hard a ball hits, J for each m² that touches, at so many m/s. It gets squeezed until it has stopped, v·√(m/k) deep, and what's flat against you by then has an area of about π·r·depth: Hertz's sum for a ball. It can't be wider than the ball itself. */
export const hits = (b: Pick<Ball, "d" | "g" | "stiff">, v: number): { j: number; per: number } => { const m = b.g / 1000, r = b.d / 2000, k = b.stiff * 1000, j = 0.5 * m * v * v; return { j, per: Math.max((v * Math.sqrt(m * k)) / (2 * Math.PI * r), j / (Math.PI * r * r)) }; };
export const hard = (b: Ball) => b.stiff >= HARD;
/** What it does to somebody it hits. For a hard ball there's nothing about the machine to put right, so that's a warning and not a fault. */
export function hurts(b: Ball, v: number): Finding {
  const { j, per } = hits(b, v), n = (x: number) => String(Number(x.toPrecision(2))).replace(/\B(?=(\d{3})+$)/g, ","), name = b.name.toLowerCase(), goes = `The ${name} leaves at ${v.toFixed(1)} m/s with ${j.toFixed(2)} J in it`;
  return finding({ id: "hits", name: "If it hits somebody", value: j <= LITTLE ? Math.min(per, TOY / 2) : per, limit: TOY, unit: "J/m²", better: "less", ...(hard(b) ? { advice: true as const } : {}),
    says: j <= LITTLE ? `${goes}. Toys may shoot anything with that little.` : hard(b) ? `${goes}. It hardly flattens where it lands, so that's about ${n(per)} J on each square metre it touches. A toy may have 2,500. This is no toy: it can put out an eye or break a window.` : `${goes}. It flattens where it lands, so that's about ${n(per)} J on each square metre it touches. A toy may have 2,500.`,
    how: "The fastest it went in any run, and how flat a ball this stiff gets as it stops.", source: "EN 71-1, the safety standard for toys", limits: "For this ball only. A stone, a dart or anything sharp is another matter." });
}
/** What whoever uses it has to be told. */
export const beware = (b: Ball): Danger[] => { const it = b.name.toLowerCase(); return hard(b)
  ? [{ what: `The ${it} it throws hits somebody. With that in it, this is no toy.`, so: "Nobody may stand in front of it, not even far away, and children only with a grown-up beside them. Wear safety glasses.", harm: "a broken bone or a lost eye" }, { what: "It breaks a window.", so: "Fire it outdoors, where there are no windows for a long way in front of it.", harm: "cuts from the glass" }]
  : [{ what: `The ${it} it throws hits somebody in the eye. Anywhere else it hardly hurts.`, so: "Never point it at people or animals, let nobody stand in front of it, and wear glasses.", harm: "a hurt eye" }, { what: "Somebody loads it with something harder: a stone, a marble or a dart.", so: `Load it only with a ${it} like this one.`, harm: "a bad wound or a lost eye" }]; };
