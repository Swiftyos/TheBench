// What keeps a walking machine from pushing itself over. Walking into a wall or a table leg, its feet would go on stepping forward under a body that has stopped, and in a second it's on its side.
// So it minds how fast it's really going, which its servos can tell it, and how far it's leaning, which its motion sensor can. At the first touch it slows and feels its way. Still held up, it stops, takes a step back and waits to be sent another way.
import { clamp, wrapAngle } from "../../sim/engine";
import { creep, type Sim } from "../play";

/** Share of its standing height it crouches by. */
const DUCK = 1 / 6;
type Going = { a: number; y: number; r: number };
export class Stumble {
  private share = 1; private quick = 1; /** How much of the speed it asks for it has been getting lately. A tall one is slow to get going, and that isn't a touch. */ private usual = 0; private careful = 0; private held = 0; /** Seconds left of getting its balance, then of stepping back. */ private settle = 0; private back = 0; private shut: { x: number; y: number; yaw: number } | null = null; private tipping = 0; private stood = 0;
  /** How far it's crouching, m. Lower is harder to tip. */ low = 0;
  /** `top` is its best speed ahead, m/s. Planting its feet and standing still only helps something that stays up when it stands still. Two legs stay up by stepping, and their speed comes and goes with each stride, so `stands` is false for them and they just walk. */
  constructor(private readonly sim: Sim, private readonly top: number, private readonly stands = true) {}
  /** Whether it has given up on the way it was sent. */
  get stopped() { return !!this.shut; }
  reset() { this.usual = 0; this.share = this.quick = 1; this.careful = this.held = this.settle = this.back = this.tipping = 0; this.shut = null; }
  /** What it was going to do, made safe. `to` is what it's being asked for, m/s. */
  tick(dt: number, now: Going, to: Going): Going {
    const free = () => ({ a: creep(now.a, to.a, dt * 0.5), y: creep(now.y, to.y, dt * 0.4), r: creep(now.r, to.r, dt * 2.5) }); if (!this.stands) return free();
    const s = this.sim, fast = Math.hypot(now.a, now.y), v = s.going, lean = Math.hypot(s.roll, s.pitch);
    // It drops a sixth of its height the moment it's caught, and comes back up slowly. Over 72 ways across a room that took the falls from 4 to none; a deeper crouch leaves its legs too bent to catch itself, and it falls more.
    this.stood ||= s.at[2]; const duck = this.settle > 0 || this.back > 0.3 ? this.stood * DUCK : 0; this.low += clamp(duck - this.low, -this.stood * 0.55 * dt, this.stood * 2.2 * dt);
    // The way that's blocked opens again once it's asked for something else, or has turned to face somewhere else.
    if (this.shut) { const { x, y, yaw } = this.shut, along = to.a * x + to.y * y; if (this.settle <= 0 && this.back <= 0 && (along < this.top * 0.12 || Math.abs(wrapAngle(s.yaw - yaw)) > 0.35)) this.reset(); }
    // First it gets its balance: it stops pushing at once, and puts its feet down for the way it's facing now and not the way it was facing before. (Stepping the way it's being thrown sounds better and was worse: 5 falls in 9 against 1 in 30.) Then it steps back.
    if (this.settle > 0) { const calm = lean < 0.06 && Math.abs(s.spin[2]) < 0.8; this.settle -= calm ? dt * 4 : dt; return { a: creep(now.a, 0, dt * 30), y: creep(now.y, 0, dt * 30), r: clamp(wrapAngle(s.yaw - s.w.gait(0).yaw) * 10, -4, 4) }; }
    if (this.back > 0) { const { x, y } = this.shut!, k = (this.back -= dt) > 0.3 ? -this.top * 0.4 : 0; return { a: creep(now.a, x * k, dt * 0.8), y: creep(now.y, y * k, dt * 0.8), r: 0 }; }
    if (this.shut) { const { x, y } = this.shut, along = Math.max(0, to.a * x + to.y * y); return { a: creep(now.a, to.a - along * x, dt * 0.5), y: creep(now.y, to.y - along * y, dt * 0.5), r: creep(now.r, to.r, dt * 2.5) }; }
    this.careful = Math.max(0, this.careful - dt);
    if (fast > this.top * 0.25) { const got = clamp((v[0] * now.a + v[1] * now.y) / (fast * fast), -0.5, 1.2); this.share += (got - this.share) * Math.min(1, dt / 0.2); this.quick += (got - this.quick) * Math.min(1, dt / 0.04); this.usual += (Math.min(1, got) - this.usual) * Math.min(1, dt / 0.5); if (this.quick < this.usual * 0.65 && fast > this.top * 0.38) this.careful = 1.2; this.held = this.share < 0.45 ? this.held + dt : 0; } else { this.usual = 0; this.share = this.quick = 1; this.held = 0; }
    // Being swung round or tipped by something it's touching is worse than being held.
    this.tipping = lean > 0.13 || (this.careful > 0 && Math.abs(s.spin[2] - now.r) > 1.5) ? this.tipping + dt : 0;
    if (fast > this.top * 0.15 && (this.held > 0.1 || this.tipping > 0.03)) { this.shut = { x: now.a / fast, y: now.y / fast, yaw: s.yaw }; this.settle = 1.2; this.back = 1; }
    if (this.careful > 0) { const most = this.top * 0.45, ask = Math.hypot(to.a, to.y), k = ask > most ? most / ask : 1, quick = fast > most ? 8 : 0.5; return { a: creep(now.a, to.a * k, dt * quick), y: creep(now.y, to.y * k, dt * quick), r: creep(now.r, to.r * 0.6, dt * 2.5) }; }
    return free();
  }
}
