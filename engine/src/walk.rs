//! Walking. Works out where the body will have tipped to by the end of the step and puts the next foot there
//! (capture point stepping: Pratt 2006, Khadiv 2020). Feet are placed by solving each leg backwards from its foot.
use crate::{math::*, motion::*};

/// One leg: the bodies from hip to foot, the motor that turns each hinge, and the middle of its sole.
#[derive(Clone)]
pub struct Leg { pub foot: usize, pub sole: V3, pub flat: bool, /** Which feet swing together. */ pub group: usize, /** Where the foot stands under the body. */ pub home: V3, pub rest: Vec<f64>, pub chain: Vec<usize>, pub motors: Vec<usize>, pub q: Vec<f64>, from: V3, to: V3, yaw0: f64, share: f64, up: bool, /** Has landed already this step. */ down: bool, /** How far the sole reaches ahead, behind and to each side. */ sole_f: f64, sole_b: f64, sole_w: f64 }

/// Everything that can be tuned about a walk.
#[derive(Clone, Copy, Debug)]
pub struct Gait { pub period: f64, pub height: f64, pub lift: f64, pub wide: f64, pub both: f64, pub press: f64, pub tilt: f64, pub rate: f64, pub trim: f64, pub lean: f64, pub along: f64, pub across: f64, pub early: f64, pub dig: f64, pub look: f64, pub duck: f64, pub drive: f64, /** How much the weight spread away from the middle slows the tipping. */ pub soft: f64, /** How far the step is hurried or held back to meet the tipping. */ pub pace: f64 }
impl Gait {
    pub const N: usize = 19;
    pub const NONE: Gait = Gait { period: 0.0, height: 0.0, lift: 0.0, wide: 0.0, both: 0.0, press: 0.0, tilt: 0.0, rate: 0.0, trim: 0.0, lean: 0.0, along: 0.0, across: 0.0, early: 0.0, dig: 0.0, look: 0.0, duck: 0.0, drive: 0.0, soft: 0.0, pace: 0.0 };
    pub fn from(s: &[f64]) -> Gait { Gait { period: s[0], height: s[1], lift: s[2], wide: s[3], both: s[4], press: s[5], tilt: s[6], rate: s[7], trim: s[8], lean: s[9], along: s[10], across: s[11], early: s[12], dig: s[13], look: s[14], duck: s[15], drive: s[16], soft: s[17], pace: s[18] } }
    pub fn list(&self) -> Vec<f64> { vec![self.period, self.height, self.lift, self.wide, self.both, self.press, self.tilt, self.rate, self.trim, self.lean, self.along, self.across, self.early, self.dig, self.look, self.duck, self.drive, self.soft, self.pace] }
    /// A fair first guess for a machine whose body rides at `height`, standing `wide` either side of the middle.
    pub fn guess(height: f64, wide: f64, pair: bool, quick: f64) -> Gait {
        let w = (G / height).sqrt(); // numbers below are what `teach` settled on for robots from 0.8 to 5 kg
        if pair { Gait { period: 1.5 / w, height, lift: height * 0.075, wide, both: 0.06, press: 1.7, tilt: 0.3, rate: 0.05, trim: 0.0, lean: 0.0, along: 1.0, across: 0.9, early: 0.98, dig: 0.03, look: 0.002, duck: 0.0, drive: 0.03, soft: 1.0, pace: 0.7 } }
        else { Gait { period: (1.15 / w).max(0.72 / quick), height, lift: height * 0.09, wide, both: 0.02, press: 0.8, tilt: 0.35, rate: 0.005, trim: 0.0, lean: 0.0, along: 1.0, across: 0.9, early: 0.94, dig: 0.005, look: 0.005, duck: 0.0, drive: 0.05, soft: 0.0, pace: 0.0 } }
    }
    /// Six legs or more. Nothing tips, so the slowest servo sets the pace, not gravity.
    /// Nine such robots from 1.1 to 3.9 kg took 216 shoved outings on open bumpy ground without a fall. So did eleven four-legged ones on the trot above, over 264.
    pub fn crawl(height: f64, quick: f64) -> Gait { let w = (G / height).sqrt(); Gait { period: (4.0 / w).max(1.8 / quick), height, lift: height * 0.28, both: 0.16, tilt: 0.35, early: 0.88, dig: 0.02, look: 0.005, ..Gait::NONE } }
}

/// Longest stride on many legs, as a share of the ride height.
const REACH: f64 = 0.65;
#[derive(Clone)]
pub struct Walker {
    pub base: usize, pub legs: Vec<Leg>, pub gait: Gait, /** Forward, left, turning: metres and radians a second. */ pub want: V3, /** Extra body height and tilt (roll, pitch) asked for. */ pub pose: V3, pub on: bool,
    pub t: f64, pub swing: usize, pub steps: usize, pub yaw: f64, pub moving: bool, pub quiet: f64, pub fell: bool, slack: f64, clock: f64, past: Vec<(V3, f64)>, fix: V3, asked: V3, lead: f64, pub tip: V3, pub plan: V3, now: V3, mass: f64, tree: usize, floor: f64, pairs: bool, /** How far through the swing, 0 to 1. */ pub through: f64, /** Spread of the weight about its middle, squared. */ spread2: f64, hold_press: V3, haste: f64, quick: f64, /** Three feet or more stay down at a time. */ steady: bool, /** Where the body should be by now. */ place: V3,
}
fn yaw_of(r: M3) -> f64 { r.1.x.atan2(r.0.x) }
fn about_z(a: f64) -> M3 { M3::turn(V3::Z, a) }
fn wrap(a: f64) -> f64 { let t = std::f64::consts::TAU; a - t * (a / t).round() }
fn flat(v: V3) -> V3 { v3(v.x, v.y, 0.0) }

impl Walker {
    /// `legs` as (foot body, sole point in it, has a flat sole, swing group). Joint angles the sim holds now are the resting pose.
    pub fn new(sim: &mut Sim, base: usize, legs: &[(usize, V3, bool, usize)], gait: Gait) -> Walker {
        sim.pose(); let (r, p) = (sim.bodies[base].r, sim.bodies[base].p); let tree = sim.bodies[base].tree; let pairs = legs.iter().filter(|l| l.3 == 0).count() == 1; let steady = (0..2).all(|g| legs.iter().filter(|l| l.3 == g).count() > 2);
        let legs: Vec<Leg> = legs.iter().map(|&(foot, sole, flat, group)| {
            let mut chain = vec![]; let mut i = foot; while i != base { chain.push(i); i = sim.bodies[i].parent as usize; } chain.reverse();
            let motors = chain.iter().map(|&b| sim.motors.iter().position(|m| m.body == b).unwrap_or(usize::MAX)).collect(); let q: Vec<f64> = chain.iter().map(|&b| if sim.bodies[b].kind == Kind::Hinge { sim.q[sim.bodies[b].qi] } else { 0.0 }).collect();
            let home = r.inv(sim.bodies[foot].world(sole) - p); let reach = |f: &dyn Fn(V3) -> f64| sim.probes.iter().filter(|p| p.body == foot).map(|p| f(p.p - sole)).fold(0.0, f64::max); let (sole_f, sole_b, sole_w) = if flat { (reach(&|d| d.x), reach(&|d| -d.x), reach(&|d| d.y.abs())) } else { (0.0, 0.0, 0.0) }; Leg { foot, sole, flat, group, home, rest: q.clone(), q, chain, motors, from: V3::ZERO, to: V3::ZERO, yaw0: 0.0, share: 1.0, up: false, down: false, sole_f, sole_b, sole_w }
        }).collect();
        let yaw = yaw_of(r); let mass = sim.mass(tree); let floor = legs.iter().map(|l| sim.bodies[l.foot].world(l.sole).z).fold(f64::MAX, f64::min);
        let quick = legs.iter().flat_map(|l| l.motors.iter()).filter(|&&m| m != usize::MAX).map(|&m| if sim.motors[m].w0 > 0.0 { sim.motors[m].w0 } else { 1e3 }).fold(1e3, f64::min);
        // No height given: work out settings from how it is standing.
        let gait = if gait.height > 0.0 { gait } else { if steady { Gait::crawl(p.z - floor, quick) } else { Self::first(&legs, p.z - floor, pairs, quick) } }; let slack = sim.motors.iter().map(|m| if m.mode == 1 { m.kd / m.kp.max(1e-6) } else { 0.0 }).fold(0.0, f64::max); Walker { slack, clock: 0.0, past: vec![], fix: V3::ZERO, asked: V3::ZERO, base, legs, gait, want: V3::ZERO, pose: V3::ZERO, on: true, t: 0.0, swing: 1, steps: 0, yaw, moving: false, quiet: 0.0, fell: false, lead: 0.0, tip: V3::ZERO, plan: V3::ZERO, now: V3::ZERO, mass, tree, floor, pairs, through: 0.0, spread2: Self::gyration(sim, tree), hold_press: V3::ZERO, haste: 1.0, quick, steady, place: flat(p) }
    }
    /// How far the weight is spread from its middle, squared, as felt when tipping sideways or forwards.
    fn gyration(sim: &Sim, tree: usize) -> f64 { let c = sim.com(tree); let m = sim.mass(tree); sim.bodies.iter().filter(|b| b.tree == tree).map(|b| { let d = b.c - c; let i = b.r * b.inertia * b.r.t(); 0.5 * (i.0.x + i.1.y) + b.mass * (d.z * d.z + 0.5 * (d.x * d.x + d.y * d.y)) }).sum::<f64>() / m }
    /// Settings that mean the same on any size of machine, turned into real ones for this one.
    pub fn set(&mut self, x: &[f64]) { self.gait = Self::scaled(x, self.gait.height, self.legs.iter().map(|l| l.home.y.abs()).sum::<f64>() / self.legs.len() as f64, self.quick); }
    pub fn scaled(x: &[f64], h: f64, wide: f64, quick: f64) -> Gait { let w = (G / h).sqrt(); let k = 1.0 / (G * h).sqrt(); Gait { period: x[0] / w + x[18] / quick, height: h, lift: x[1] * h, wide: x[2] * wide, both: x[3], press: x[4], tilt: x[5], rate: x[6] / w, trim: x[7], lean: x[8] * k, along: x[9], across: x[10], early: x[11], dig: x[12], look: x[13], duck: x[14], drive: x[15], soft: x[16], pace: x[17] } }
    pub fn tuning() -> (Vec<f64>, Vec<f64>, Vec<f64>) { let r = [(1.4, 0.55, 2.4), (0.075, 0.03, 0.25), (1.0, 0.75, 1.4), (0.05, 0.0, 0.3), (1.7, 0.0, 6.0), (0.3, 0.0, 1.5), (0.4, 0.0, 1.5), (0.0, -0.15, 0.15), (0.0, -0.8, 0.8), (1.0, 0.4, 1.5), (0.9, 0.3, 1.5), (0.95, 0.6, 1.0), (0.03, 0.0, 0.08), (0.003, -0.03, 0.03), (0.0, -0.2, 0.2), (0.03, 0.0, 0.2), (1.0, 0.0, 2.5), (0.7, 0.0, 1.0), (0.2, 0.0, 1.2)]; (r.iter().map(|x| x.0).collect(), r.iter().map(|x| x.1).collect(), r.iter().map(|x| x.2).collect()) }
    /// Two legs: settings that mean the same at any size, taught by trial and error on eight robots from 0.5 to 3 kg that were pushed about on bumpy ground and given a new order every couple of seconds.
    /// On 1,040 such outings of 14 or 20 seconds it hadn't met, many on robots new to it, 27 ended in a fall.
    pub const BEST: [f64; 19] = [0.8562, 0.0747, 1.1469, 0.0077, 2.2456, 0.0, 0.4565, 0.0033, -0.2134, 0.9286, 0.8833, 0.9125, 0.0335, -0.0214, -0.0051, 0.0139, 0.4507, 0.2677, 0.6379];
    fn first(legs: &[Leg], height: f64, pairs: bool, quick: f64) -> Gait { let wide = legs.iter().map(|l| l.home.y.abs()).sum::<f64>() / legs.len() as f64; if pairs { Self::scaled(&Self::BEST, height, wide, quick) } else { Gait::guess(height, wide, false, quick) } }
    /// Foot place and turn for joint angles `q`, seen from the body, with each hinge's axis and centre.
    fn reach(sim: &Sim, l: &Leg, q: &[f64]) -> (M3, V3, [(V3, V3); 10]) {
        let (mut r, mut p) = (M3::I, V3::ZERO); let mut ax = [(V3::ZERO, V3::ZERO); 10];
        for (k, &i) in l.chain.iter().enumerate() { let b = &sim.bodies[i]; p = p + r * b.t0; r = r * b.r0; if b.kind == Kind::Hinge { ax[k] = (r * b.axis, p); r = r * M3::turn(b.axis, q[k]); } }
        (r, p + r * l.sole, ax)
    }
    /// Joint angles that put the sole at `to` with the foot turned to `face`, both seen from the body.
    fn solve(sim: &Sim, l: &Leg, to: V3, face: M3, size: f64) -> Vec<f64> {
        let n = l.chain.len(); let mut q = l.q.clone(); let turn = if l.flat { size * 0.5 } else { 0.0 };
        for _ in 0..7 {
            let (r, p, ax) = Self::reach(sim, l, &q); let e = to - p; let m = face * r.t(); let w = v3(m.2.y - m.1.z, m.0.z - m.2.x, m.1.x - m.0.y) * 0.5 * turn;
            if e.norm() < size * 1e-4 && w.norm() < size * 1e-4 { break; }
            let mut a = [[0.0f64; 11]; 10]; let cols: Vec<(V3, V3)> = (0..n).map(|k| (ax[k].0.cross(p - ax[k].1), ax[k].0 * turn)).collect(); let damp = (size * 0.03).powi(2);
            for i in 0..n { for j in 0..n { a[i][j] = cols[i].0.dot(cols[j].0) + cols[i].1.dot(cols[j].1); } a[i][i] += damp; a[i][n] = cols[i].0.dot(e) + cols[i].1.dot(w) + damp * 0.02 * (l.rest[i] - q[i]); }
            for i in 0..n { let d = a[i][i]; for j in i..=n { a[i][j] /= d; } for k in 0..n { if k != i { let f = a[k][i]; if f != 0.0 { for j in i..=n { a[k][j] -= f * a[i][j]; } } } } }
            for i in 0..n { let b = &sim.bodies[l.chain[i]]; if b.kind == Kind::Hinge { q[i] = (q[i] + a[i][n].clamp(-0.5, 0.5)).clamp(b.lo, b.hi); } }
        }
        q
    }
    fn load(sim: &Sim, foot: usize) -> f64 { sim.probes.iter().filter(|p| p.body == foot).map(|p| p.load).sum() }
    /// Middle of the feet that are down, and how much each group carries.
    fn under(&self, at: &[V3], group: usize) -> V3 { let (mut s, mut n) = (V3::ZERO, 0.0); for (l, p) in self.legs.iter().zip(at) { if l.group == group { s += *p; n += 1.0; } } s * (1.0 / n) }

    /// One turn of the controller, `dt` since the last. Sets the targets of every leg motor.
    pub fn tick(&mut self, sim: &mut Sim, dt: f64) {
        if !self.on { return; } if self.steady { return self.glide(sim, dt); }
        self.clock += dt; if (self.want - self.asked).norm() > 1e-9 { self.asked = self.want; self.past.clear(); self.fix = self.fix * 0.5; }
        sim.pose(); let g = self.gait; let b = &sim.bodies[self.base]; let (r, p, spin) = (b.r, b.p, b.w); let weight = self.mass * sim.env.g; let size = g.height;
        if r.2.z < 0.5 || p.z - self.floor < g.height * 0.45 { self.fell = true; }
        let com = sim.com(self.tree); let (mom, _) = (0..sim.bodies.len()).filter(|&i| sim.bodies[i].tree == self.tree).fold((V3::ZERO, 0.0), |(s, _), i| { let b = &sim.bodies[i]; (s + b.vel(b.c) * b.mass, 0.0) }); let vel = mom * (1.0 / self.mass); self.now = vel;
        let at: Vec<V3> = self.legs.iter().map(|l| sim.bodies[l.foot].world(l.sole)).collect(); let load: Vec<f64> = self.legs.iter().map(|l| Self::load(sim, l.foot)).collect();
        let hold = 1 - self.swing.min(1); let tall = (com.z - self.floor).max(g.height * 0.5); let w = (sim.env.g * tall / (tall * tall + self.spread2 * g.soft)).sqrt(); let head = about_z(self.yaw); let left = head * V3::Y;
        let xi = flat(com) + flat(vel) * (1.0 / w) - head * V3::X * (g.trim * size); self.tip = xi; let mid = (self.under(&at, 0) + self.under(&at, 1)) * 0.5;
        let go = self.want.norm() > 1e-3; let grow = (w * g.period).exp(); let sway = 2.0 * g.wide / (1.0 + grow); let side = |group: usize| if group == 0 { 1.0 } else { -1.0 };
        let mut press = [V3::ZERO; 2]; let mut share = [0.5, 0.5];
        if !self.moving {
            // Standing: lean on whichever part of the feet stops the tipping. Step if that is not enough.
            let off = xi - flat(mid); let along = off.dot(head * V3::X); let across = off.dot(left); let room = if self.pairs { g.wide } else { size * 0.5 };
            self.lead += dt; let steady = head * V3::X * (along * (1.0 + g.press * 1.2)); press = [steady, steady];
            let need = across.abs() > room * 0.75 || along.abs() > size * 0.28;
            if go || need || self.lead < 0.0 {
                if self.pairs && !need { // shift onto the standing foot before lifting the other
                    let s = side(1 - self.swing); let goal = s * (g.wide - sway * 1.05); let u = (across + (across - goal) * 1.2).clamp(-g.wide, g.wide); share = [0.5 + 0.5 * u / g.wide, 0.5 - 0.5 * u / g.wide];
                    if (across - goal) * s >= 0.0 || self.quiet > 0.6 { self.start(&at, r); } self.quiet += dt;
                } else { if self.pairs { self.swing = if across > 0.0 { 0 } else { 1 }; } self.start(&at, r); }
            } else {
                self.quiet = 0.0; let u = (across * (1.0 + g.press * 1.2)).clamp(-g.wide, g.wide); if self.pairs { share = [0.5 + 0.5 * u / g.wide, 0.5 - 0.5 * u / g.wide]; }
            }
        }
        if self.moving {
            self.t += dt; self.yaw += self.want.z * dt; let u0 = flat(self.under(&at, hold)); let start = g.both * g.period; let whole = g.period - start; let out = left * side(self.swing);
            // Hurry or hold back the step so the foot lands when the body has tipped to where a steady walk would have it.
            let v = head * v3(self.want.x + self.fix.x, self.want.y + self.fix.y, 0.0); let on = v * (g.period / (grow - 1.0)) + if self.pairs { out * sway } else { V3::ZERO };
            let tipped = (xi - u0).dot(out); let ends = (on.dot(out) * grow).max(sway * 0.3); let mut rate = 1.0;
            if self.t > start { let to_go = (1.0 - self.through).max(0.0) * whole; if self.pairs && g.pace > 0.0 && to_go > dt { let wait = if tipped > sway * 0.3 { (ends / tipped).max(1e-3).ln() / w } else { to_go * (0.6 + 0.8 * (tipped / (sway * 0.3)).max(0.0)) }; rate = 1.0 + g.pace * (to_go / wait.max(to_go * 0.4) - 1.0); rate = rate.clamp(0.65, 1.8); } self.through += dt / whole * rate; } self.haste = rate;
            let s = self.through; let left_t = (1.0 - s).max(0.0) * whole / rate + (start - self.t).max(0.0); let lean_on = u0 + self.hold_press; let end = lean_on + (xi - lean_on) * (w * left_t).exp();
            // Where the tipping point should sit from the next foot, for a steady walk at the speed asked for.
            let b = v * (g.period / (grow - 1.0)) - if self.pairs { out * sway } else { V3::ZERO };
            let good = u0 + v * g.period + if self.pairs { out * (2.0 * g.wide) } else { V3::ZERO }; let raw = end - b; let miss = raw - good; let mut next = good + head * v3(miss.dot(head * V3::X) * g.along, miss.dot(left) * g.across, 0.0);
            // Keep the step inside what the legs can reach, and never cross them.
            let near = self.legs.iter().map(|l| l.sole_w).fold(0.0, f64::max) * 2.06; let rel = next - u0; let (mut fx, mut fy) = (rel.dot(head * V3::X), rel.dot(left)); let far = size * if self.pairs { 0.75 } else { 0.55 }; fx = fx.clamp(-far, far); if self.pairs { let s = side(self.swing); fy = s * (fy * s).clamp((g.wide * 1.3).max(near), (g.wide * 2.0 + size * 0.55).max((g.wide * 1.3).max(near))); } else { fy = fy.clamp(-far * 0.7, far * 0.7); } next = u0 + head * v3(fx, fy, 0.0); self.plan = next;
            // Lean on the standing foot to stay on the steady path.
            let path = u0 + on * (w * (g.period - left_t)).exp().min(grow * 1.2); let d = (xi - path) * g.press; press[hold] = d; press[self.swing] = d;
            let k = (self.t / start.max(1e-6)).clamp(0.0, 1.0); share[hold] = 0.5 + 0.5 * k; share[self.swing] = 0.5 - 0.5 * k; if s > 0.0 { share[hold] = 1.0; share[self.swing] = 0.0; }
            for i in 0..self.legs.len() { if self.legs[i].group == self.swing { let home = self.legs[i].home; let mut to = next; if !self.pairs { let turn = about_z(self.yaw + self.want.z * g.period * 0.5); to = next + turn * flat(self.spread(i, home)); } self.legs[i].to = to; self.legs[i].up = s > 0.0; if s <= 0.0 { self.legs[i].from = at[i]; } } else { self.legs[i].up = false; } }
            let down = self.legs.iter().zip(&load).filter(|(l, _)| l.group == self.swing).all(|(_, f)| *f > weight * 0.08);
            let there = !self.pairs || self.legs.iter().zip(&at).filter(|(l, _)| l.group == self.swing).all(|(l, p)| flat(*p - l.to).norm() < size * 0.16); if (s > 0.55 && down && (there || s > 0.85)) || s > 1.3 {
                self.steps += 1;
                // Every two steps, compare how far it went with what was asked, and lean the next steps that way.
                self.past.push((p, self.clock)); let k = self.past.len(); if k >= 5 { let (a, t) = self.past[k - 3]; let went = about_z(self.yaw - self.want.z * (self.clock - t) * 0.5).inv(flat(p - a)) * (1.0 / (self.clock - t).max(0.05)); let most = size * w * 0.12; let e = v3(self.want.x, self.want.y, 0.0) - went; self.fix += v3(e.x.clamp(-most, most), e.y.clamp(-most, most), 0.0) * 0.22; self.fix = v3(self.fix.x.clamp(-most, most), self.fix.y.clamp(-most, most), 0.0); self.past.drain(..k - 4); } self.floor = self.legs.iter().zip(&at).filter(|(l, _)| l.group == self.swing).map(|(_, p)| p.z).sum::<f64>() / self.legs.iter().filter(|l| l.group == self.swing).count() as f64;
                let calm = !go && (xi - flat(mid)).norm() < size * 0.22 && flat(vel).norm() < size * 1.2; self.quiet = if calm { self.quiet + 1.0 } else { 0.0 };
                if self.quiet >= 2.0 { self.moving = false; self.lead = 0.0; self.quiet = 0.0; for l in &mut self.legs { l.up = false; } } else { self.swing = 1 - self.swing; self.start(&at, r); }
            }
        }
        // The body is steered level through the feet that are down; the others fly to their mark.
        let (roll, pitch) = (r.2.y.atan2(r.2.z), (-r.2.x).asin()); let lspin = head.inv(spin); let lean = g.lean * self.want.x;
        let aim = head * M3::turn(V3::Y, self.pose.z + lean + g.duck - g.tilt * (pitch - lean - g.duck) - g.rate * lspin.y) * M3::turn(V3::X, self.pose.y - g.tilt * roll - g.rate * lspin.x);
        let up = self.floor + g.height + self.pose.x; let n = [self.legs.iter().filter(|l| l.group == 0).count() as f64, self.legs.iter().filter(|l| l.group == 1).count() as f64];
        let mut leaned = V3::ZERO; for i in 0..self.legs.len() {
            let l = &self.legs[i]; let group = l.group.min(1); let (to, face, force);
            if l.up {
                let see = (g.look + self.slack + dt * 0.5).max(0.0); let s = self.through + see / (g.period * (1.0 - g.both)) * self.haste; let k = (s / g.early).clamp(0.0, 1.0); let e = k * k * (3.0 - 2.0 * k); let h = if s < 1.0 { let a = (std::f64::consts::PI * s.min(1.0)).sin(); a * (1.0 + 0.35 * (std::f64::consts::TAU * s).sin()) } else { 0.0 };
                let xy = flat(l.from) + (l.to - flat(l.from)) * e; let z = l.from.z + (self.floor - l.from.z) * e + g.lift * h - g.dig * size * (s * s).min(2.0);
                to = r.inv(xy + V3::Z * z - p - flat(vel) * see); face = r.t() * about_z(self.yaw); force = V3::ZERO;
            } else {
                // Let the body roll on over the foot: cancel the drag of the servos, then nudge towards the speed asked for.
                let see = g.look + self.slack + dt * 0.5; let goal = if self.moving { head * v3(self.want.x + self.fix.x, self.want.y + self.fix.y, 0.0) } else { V3::ZERO }; let body = v3(p.x + vel.x * see + (goal.x - vel.x) * g.drive, p.y + vel.y * see + if self.pairs { 0.0 } else { (goal.y - vel.y) * g.drive }, up); let foot = v3(at[i].x, at[i].y, self.floor.min(at[i].z)); to = aim.inv(foot - body); let turn = yaw_of(sim.bodies[l.foot].r); face = aim.t() * about_z(if l.flat { turn + wrap(self.yaw - turn) * 0.15 } else { self.yaw }); force = V3::Z * (weight * share[group] / n[group]);
            }
            let q = Self::solve(sim, l, to, face, size); self.legs[i].share = force.z / weight;
            // Lean on the servos hard enough to carry the load, through the point of the foot that should press.
            let l = &self.legs[i]; let (_, sole, ax) = Self::reach(sim, l, &q); let d = press[group]; let d = head.inv(d); let d = head * v3(d.x.clamp(-l.sole_b * 0.8, l.sole_f * 0.8), d.y.clamp(-l.sole_w * 0.7, l.sole_w * 0.7), 0.0); if group == hold && !l.up { leaned = d; }
            let (f, at) = (aim.inv(force), sole + aim.inv(d)); self.legs[i].q = q.clone();
            for (k, &m) in self.legs[i].motors.iter().enumerate() { if m == usize::MAX { continue; } let kp = sim.motors[m].kp.max(1e-6); let max = sim.motors[m].max; let t = (-ax[k].0.dot((at - ax[k].1).cross(f))).clamp(-max, max); sim.motors[m].target = q[k] + t / kp; }
        }
        self.hold_press = leaned;
    }
    /// Three or more feet stay down, so it can't tip. The body glides along the path asked for, and each foot comes down where the body is going to need it.
    fn glide(&mut self, sim: &mut Sim, dt: f64) {
        sim.pose(); let g = self.gait; let b = &sim.bodies[self.base]; let (r, p, spin) = (b.r, b.p, b.w); let weight = self.mass * sim.env.g; let size = g.height;
        if r.2.z < 0.5 || p.z - self.floor < size * 0.45 { self.fell = true; }
        let com = sim.com(self.tree); let mom = (0..sim.bodies.len()).filter(|&i| sim.bodies[i].tree == self.tree).fold(V3::ZERO, |s, i| { let b = &sim.bodies[i]; s + b.vel(b.c) * b.mass }); let vel = mom * (1.0 / self.mass); self.now = vel; self.tip = flat(com);
        let at: Vec<V3> = self.legs.iter().map(|l| sim.bodies[l.foot].world(l.sole)).collect(); let load: Vec<f64> = self.legs.iter().map(|l| Self::load(sim, l.foot)).collect();
        // Where it should be by now, never far from where it really is.
        let go = self.want.norm() > 1e-3; let ask = v3(self.want.x, self.want.y, 0.0); if self.moving { self.yaw += self.want.z * dt; self.place += about_z(self.yaw) * ask * dt; }
        let off = flat(p) - self.place; let far = size * 0.3; if off.norm() > far { self.place = flat(p) - off * (far / off.norm()); } let real = yaw_of(r); self.yaw = real - wrap(real - self.yaw).clamp(-0.2, 0.2);
        if !self.moving && (go || self.lead < 0.0) { self.moving = true; self.t = 0.0; self.quiet = 0.0; for l in &mut self.legs { l.up = false; l.down = false; } }
        // Faster means longer strides, until a leg runs out of reach. After that it means quicker ones.
        let rush = ask.norm() + self.want.z.abs() * self.legs.iter().map(|l| flat(l.home).norm()).fold(0.0, f64::max); let period = g.period.min(REACH * size / rush.max(1e-6)).max(0.9 / self.quick);
        let head = about_z(self.yaw); let start = g.both * period; let whole = period - start; let mut trust = [1.0, 1.0]; self.through = 0.0;
        if self.moving {
            self.t += dt; let s = ((self.t - start) / whole).max(0.0); self.through = s; let k = (self.t / start.max(1e-6)).clamp(0.0, 1.0); trust[1 - self.swing] = 0.1 + 0.9 * k; trust[self.swing] = 1.0 - k;
            let left = (1.0 - s).max(0.0) * whole + (start - self.t).max(0.0); let ahead = left + (period + start) * 0.5; let turn = about_z(self.yaw + self.want.z * ahead); let mid = self.place + about_z(self.yaw + self.want.z * ahead * 0.5) * ask * ahead; self.plan = mid;
            let mut done = true; for i in 0..self.legs.len() { let l = &mut self.legs[i]; if l.group != self.swing { continue; }
                l.to = mid + turn * flat(l.home); if s > 0.0 && !l.up && !l.down { l.up = true; l.from = at[i]; } if l.up && s > 0.6 && load[i] > weight * 0.015 { l.up = false; l.down = true; } done &= l.down; }
            if done || s > 1.5 { self.steps += 1; self.quiet = if go { 0.0 } else { self.quiet + 1.0 }; for l in &mut self.legs { l.up = false; l.down = false; } if self.quiet >= 2.0 { self.moving = false; self.lead = 0.0; self.quiet = 0.0; } else { self.swing = 1 - self.swing; self.t = 0.0; } }
        }
        let on: Vec<f64> = self.legs.iter().map(|l| if l.up { 0.0 } else if l.down { 0.05 } else { trust[l.group.min(1)] }).collect(); let all: f64 = on.iter().sum::<f64>().max(1e-9);
        let level = at.iter().zip(&on).map(|(p, w)| p.z * w).sum::<f64>() / all; self.floor += (level - self.floor) * (dt * 5.0 / period).min(1.0);
        // Share the weight between the feet that are down so it balances about the middle of the machine.
        let c = flat(com); let mut m = M3::diag(1e-9, size * size * 1e-3, size * size * 1e-3); for (p, &w) in at.iter().zip(&on) { let (x, y) = (p.x - c.x, p.y - c.y); let u = v3(1.0, x, y) * w; m = m + M3(u, u * x, u * y); }
        let (a, b, d) = (m.0, m.1, m.2); let det = a.dot(b.cross(d)); let part = if det.abs() > 1e-12 { b.cross(d) * (weight / det) } else { v3(weight / all, 0.0, 0.0) };
        let (roll, pitch) = (r.2.y.atan2(r.2.z), (-r.2.x).asin()); let lspin = head.inv(spin); let aim = head * M3::turn(V3::Y, self.pose.z - g.tilt * pitch - g.rate * lspin.y) * M3::turn(V3::X, self.pose.y - g.tilt * roll - g.rate * lspin.x); let up = self.floor + g.height + self.pose.x;
        let see = g.look + self.slack + dt * 0.5; let next = if self.moving { self.place + head * ask * see } else { self.place };
        for i in 0..self.legs.len() {
            let l = &self.legs[i]; let push = if l.up { 0.0 } else { (on[i] * part.dot(v3(1.0, at[i].x - c.x, at[i].y - c.y))).max(0.0) };
            let to = if l.up {
                let s = self.through + see / whole; let k = (s / g.early).clamp(0.0, 1.0); let e = k * k * (3.0 - 2.0 * k); let h = if s < 1.0 { (std::f64::consts::PI * s).sin() * (1.0 + 0.35 * (std::f64::consts::TAU * s).sin()) } else { 0.0 };
                let z = l.from.z + (self.floor - l.from.z) * e + g.lift * h - g.dig * size * (s * s).min(1.0) - g.lift * (s - 1.0).clamp(0.0, 0.8); r.inv(flat(l.from) + (l.to - flat(l.from)) * e + V3::Z * z - p - flat(vel) * see)
            } else { aim.inv(v3(at[i].x - next.x, at[i].y - next.y, at[i].z - up)) };
            let q = Self::solve(sim, l, to, M3::I, size); let l = &mut self.legs[i]; l.share = push / weight; l.q = q.clone(); let l = &self.legs[i]; let (_, sole, ax) = Self::reach(sim, l, &q); let f = aim.inv(V3::Z * push);
            for (k, &m) in l.motors.iter().enumerate() { if m == usize::MAX { continue; } let kp = sim.motors[m].kp.max(1e-6); let max = sim.motors[m].max; let t = (-ax[k].0.dot((sole - ax[k].1).cross(f))).clamp(-max, max); sim.motors[m].target = q[k] + t / kp; }
        }
    }
    fn spread(&self, i: usize, home: V3) -> V3 { let g = self.legs[i].group; let (mut s, mut n) = (V3::ZERO, 0.0); for l in &self.legs { if l.group == g { s += l.home; n += 1.0; } } home - s * (1.0 / n) }
    fn start(&mut self, at: &[V3], _r: M3) { self.moving = true; self.t = 0.0; self.through = 0.0; self.quiet = self.quiet.min(2.0); for (l, p) in self.legs.iter_mut().zip(at) { l.from = *p; l.to = *p; l.yaw0 = self.yaw; } }
    pub fn velocity(&self) -> V3 { about_z(self.yaw).inv(self.now) }
}

/// What a walk is marked on.
#[derive(Clone, Copy, Debug, Default)]
pub struct Marks { pub cost: f64, pub fell: bool, pub ahead: f64, pub back: f64, pub side: f64, pub turn: f64, pub wobble: f64, pub effort: f64 }
/// Runs one test course: stand, walk ahead, back, sideways, turn, take two shoves, stop. `fast` is the speed to aim for.
pub fn course(sim: &mut Sim, w: &mut Walker, fast: f64, dt: f64) -> Marks {
    let mut m = Marks::default(); let b = w.base; let vi = sim.bodies[b].vi; let n = (0.01 / dt).round() as usize; let (mut wob, mut eff, mut k) = (0.0, 0.0, 0.0); let mut done = 0.0;
    let legs: Vec<(V3, f64, f64)> = vec![(V3::ZERO, 0.6, 0.0), (v3(fast, 0.0, 0.0), 3.0, 0.0), (v3(-fast * 0.5, 0.0, 0.0), 2.0, 0.0), (v3(0.0, fast * 0.4, 0.0), 2.0, 0.0), (v3(fast * 0.6, 0.0, 0.8), 2.5, 0.0), (v3(fast * 0.6, 0.0, 0.0), 1.2, 0.55), (v3(fast * 0.6, 0.0, 0.0), 1.2, -0.55), (V3::ZERO, 1.5, 0.0)]; let all: f64 = legs.iter().map(|l| l.1).sum();
    for (i, (want, secs, shove)) in legs.iter().enumerate() {
        w.want = *want; let steps = (secs / 0.01) as usize; let (mut from, mut yaw) = (V3::ZERO, 0.0); let skip = steps / 3;
        for s in 0..steps {
            if s == skip { from = sim.bodies[b].p; yaw = yaw_of(sim.bodies[b].r); }
            if s == 20 { let side = about_z(w.yaw) * V3::Y; sim.v[vi] += side.x * shove * fast; sim.v[vi + 1] += side.y * shove * fast; }
            w.tick(sim, 0.01); for _ in 0..n { sim.step(dt); } let r = sim.bodies[b].r; wob += 1.0 - r.2.z; k += 1.0; eff += sim.motors.iter().map(|m| (m.out / m.max).powi(2)).sum::<f64>() / sim.motors.len() as f64;
            if w.fell || !sim.q[0].is_finite() { m.fell = true; m.cost = 12.0 * (1.0 - done / all) + 4.0; return m; } done += 0.01;
        }
        let t = (steps - skip) as f64 * 0.01; let now = sim.bodies[b].p; let go = about_z(-yaw) * flat(now - from) * (1.0 / t); let spun = wrap(yaw_of(sim.bodies[b].r) - yaw) / t; let sq = |x: f64| x * x;
        match i { 1 => { m.ahead = go.x; m.cost += 3.0 * sq(go.x / fast - 1.0) + sq(go.y / fast) + sq(spun); } 2 => { m.back = go.x; m.cost += 1.5 * sq(go.x / fast + 0.5) + sq(go.y / fast); } 3 => { m.side = go.y; m.cost += 1.5 * sq(go.y / fast - 0.4) + sq(go.x / fast); } 4 => { m.turn = spun; m.cost += sq(spun - 0.8); } 7 => { m.cost += sq(go.norm() / fast) * 2.0; } _ => {} }
    }
    m.wobble = (2.0 * wob / k).sqrt(); m.effort = (eff / k).sqrt(); m.cost += 6.0 * m.wobble + 1.5 * m.effort; m
}
/// Learns the tuning by trying. `make` builds a fresh robot; `rounds` of `size` tries each. Returns the best gait and its marks.
pub fn teach(make: impl Fn() -> (Sim, Walker), fast: f64, rounds: usize, size: usize, seed: u64) -> (Gait, Marks) {
    let (_, w) = make(); let (start, lo, hi) = range(&w.gait); let mut t = crate::tune::Tune::new(&start, &lo, &hi, 0.12, size, seed);
    for _ in 0..rounds { let g = t.ask(); let v: Vec<f64> = g.iter().map(|x| { let (mut s, mut w) = make(); w.gait = Gait::from(x); course(&mut s, &mut w, fast, 0.001).cost }).collect(); t.tell(&v); }
    let g = Gait::from(&t.best.1); let (mut s, mut w) = make(); w.gait = g; (g, course(&mut s, &mut w, fast, 0.001))
}
/// Start, lowest and highest value of each setting worth trying.
pub fn range(g: &Gait) -> (Vec<f64>, Vec<f64>, Vec<f64>) {
    let (h, p, w) = (g.height, g.period, g.wide); let r = [(0.55 * p, 1.5 * p), (0.86 * h, 1.05 * h), (0.06 * h, 0.35 * h), (0.75 * w, 1.35 * w), (0.0, 0.35), (0.0, 3.0), (0.0, 1.5), (0.0, 0.15), (-0.2, 0.2), (-0.6, 0.6), (0.4, 1.6), (0.4, 1.6), (0.6, 1.0), (0.0, 0.08), (-0.02, 0.03), (-0.2, 0.2), (0.0, 0.2), (0.0, 2.5), (0.0, 1.0)];
    (g.list(), r.iter().map(|x| x.0).collect(), r.iter().map(|x| x.1).collect())
}
