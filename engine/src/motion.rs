//! Motion: linked bodies, joints, motors, contact, tyres, rotors, wings, jets and water.
//!
//! Bodies form trees. Joint space mass matrix by composite inertias, forces by Newton-Euler, contact and
//! joint stops by projected Gauss-Seidel at velocity level, semi-implicit stepping with implicit servo gains.
use crate::math::*;
use crate::gale::Gale;

pub const G: f64 = 9.80665;

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind { Fixed, Free, Hinge, Slide }

#[derive(Clone)]
pub struct Body {
    pub parent: i32, pub kind: Kind, pub axis: V3, pub t0: V3, pub r0: M3,
    pub mass: f64, pub com: V3, pub inertia: M3,
    pub lo: f64, pub hi: f64, pub damping: f64, pub friction: f64, pub armature: f64,
    pub qi: usize, pub vi: usize, pub tree: usize,
    pub r: M3, pub p: V3, pub a: V3, pub w: V3, pub vp: V3, pub c: V3,
    pub fx: V3, pub mx: V3, // outside force, and its moment about the tree's reference point
}
impl Body {
    pub fn new(parent: i32, kind: Kind, axis: V3, t0: V3, mass: f64, com: V3, inertia: M3) -> Body {
        Body { parent, kind, axis: axis.unit(), t0, r0: M3::I, mass, com, inertia, lo: -1e9, hi: 1e9, damping: 0.0, friction: 0.0, armature: 0.0, qi: 0, vi: 0, tree: 0,
            r: M3::I, p: V3::ZERO, a: V3::ZERO, w: V3::ZERO, vp: V3::ZERO, c: V3::ZERO, fx: V3::ZERO, mx: V3::ZERO }
    }
    /// Velocity of a point fixed in the body, given in world coordinates.
    #[inline] pub fn vel(&self, x: V3) -> V3 { self.vp + self.w.cross(x - self.p) }
    #[inline] pub fn world(&self, l: V3) -> V3 { self.p + self.r * l }
}
pub fn nq(k: Kind) -> usize { match k { Kind::Fixed => 0, Kind::Free => 7, _ => 1 } }
pub fn nv(k: Kind) -> usize { match k { Kind::Fixed => 0, Kind::Free => 6, _ => 1 } }

/// mode 0 torque, 1 hold an angle, 2 hold a speed. `w0` is the no-load speed; torque fades to nothing there.
/// mode 3 counts steps: a magnet with `kp` teeth, pulled towards `target` with at most `max`. Past the speed `w0` it pulls less, as one over speed. Pulled more than half a tooth out of line it falls into the next one and never knows.
#[derive(Clone)]
pub struct Motor { pub body: usize, pub mode: u8, pub kp: f64, pub kd: f64, pub max: f64, pub w0: f64, pub target: f64, pub out: f64, held: bool }
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Form { Ball(f64), Box(V3), Rod(f64, f64) }
#[derive(Clone)]
pub struct Solid { pub body: i32, pub form: Form, pub p: V3, pub r: M3, pub mu: f64, pub bounce: f64, pub belt: V3, pub tag: f64, pub on: bool }
/// A round touching point on a body. `k` and `c` make it springy; zero means hard.
#[derive(Clone)]
pub struct Probe { pub body: usize, pub p: V3, pub r: f64, pub mu: f64, pub k: f64, pub c: f64, pub load: f64 }
/// `grip` is cornering stiffness per newton of load, per radian of slip. Zero means it only slides once friction gives out.
#[derive(Clone)]
pub struct Wheel { pub body: usize, pub p: V3, pub axis: V3, pub r: f64, pub hw: f64, pub mu: f64, pub grip: f64, pub crr: f64, pub k: f64, pub c: f64, pub load: f64 }
#[derive(Clone)]
pub struct Rotor {
    pub body: usize, pub p: V3, pub axis: V3, pub dir: f64, pub d: f64, pub j0: f64, pub dj: f64, pub ct: Vec<f64>, pub cq: Vec<f64>,
    pub inertia: f64, pub ke: f64, pub ohm: f64, pub i0: f64, pub imax: f64, pub lag: f64, pub hub: f64, pub pack: usize,
    pub throttle: f64, pub coll: f64, pub tilt: [f64; 2], pub flap: [f64; 2], pub omega: f64, pub thrust: f64, pub torque: f64, pub amps: f64, pub wash: f64,
}
/// One slice of a wing or tail. `ctrl` picks a control channel, `gain` is radians of angle of attack per unit of it.
#[derive(Clone)]
pub struct Strip {
    pub body: usize, pub p: V3, pub fwd: V3, pub up: V3, pub area: f64, pub cla: f64, pub a0: f64, pub clmax: f64, pub cd0: f64, pub ind: f64,
    pub ctrl: i32, pub gain: f64, pub wash: i32, pub washk: f64, pub group: usize, pub from: i32, pub eps: f64, pub cl: f64, pub alpha: f64,
}
#[derive(Clone)]
pub struct Drag { pub body: usize, pub p: V3, pub cda: V3 }
#[derive(Clone)]
pub struct Jet { pub body: usize, pub p: V3, pub dir: V3, pub thrust: f64 }
#[derive(Clone)]
pub struct Hull { pub body: usize, pub p: V3, pub vol: f64, pub size: f64, pub cda: V3 }
#[derive(Clone)]
pub struct Field { pub x0: f64, pub y0: f64, pub dx: f64, pub nx: usize, pub ny: usize, pub h: Vec<f64> }
#[derive(Clone)]
pub struct Pack { pub chem: u8, pub cells: f64, pub ah: f64, pub ohm: f64, pub soc: f64, pub volts: f64, pub amps: f64, pub extra: f64 }
impl Pack {
    /// Resting volts per cell. 0 LiPo or Li-ion, 1 LiFePO4, 2 NiMH.
    pub fn rest(chem: u8, s: f64) -> f64 {
        let s = s.clamp(0.0, 1.0);
        let t: &[f64] = match chem { 1 => &[2.5, 3.1, 3.2, 3.23, 3.25, 3.27, 3.28, 3.3, 3.32, 3.34, 3.45], 2 => &[0.95, 1.12, 1.18, 1.21, 1.23, 1.24, 1.25, 1.27, 1.3, 1.34, 1.42], _ => &[3.0, 3.45, 3.61, 3.69, 3.73, 3.77, 3.83, 3.92, 4.0, 4.08, 4.2] };
        let k = (s * 10.0).min(9.999); let i = k as usize; t[i] + (t[i + 1] - t[i]) * (k - i as f64)
    }
}
/// Joints that drive each other: a belt, a pair of gears, a screw. The joints, each times its ratio, have to add up to `at`. `k` and `c` make it springy (`k` nought: stiff). `slack` is how far it can move before it bites.
/// It gives way at `max`: it slips there, or jumps `tooth` at a time if it has teeth.
#[derive(Clone)]
pub struct Drive { pub of: Vec<(usize, f64)>, pub at: f64, pub k: f64, pub c: f64, pub slack: f64, pub max: f64, pub tooth: f64, pub force: f64, /** Teeth it has jumped, or how far it has slid. */ pub slips: f64 }
/// A cord from point to point, running freely through the ones between. It pulls when it's longer than `len` and never pushes, unless `both` makes it a spring. Points on body -1 stay put.
/// `pin`: its first point is a loop on a pin that points along `.0`. It slides off, for good, once the cord pulls far enough along the pin to beat the rubbing, `.1`.
#[derive(Clone)]
pub struct Cord { pub at: Vec<(i32, V3)>, pub len: f64, pub k: f64, pub c: f64, pub both: bool, pub pin: Option<(V3, f64)>, pub on: bool, pub pull: f64, pub long: f64 }
/// One thing pushing on one body at one moment, in the world's own directions: a force and a twist, at a place. `kind` 0 its own joint, 1 a joint of something fixed to it, 2 touching, 3 a weld, 4 a cord, 5 air, water, jets and shoves together.
#[derive(Clone, Copy, Debug)]
pub struct Felt { pub body: usize, pub kind: u8, pub id: usize, pub x: V3, pub f: V3, pub m: V3 }
/// How a body speeds up: its balance point, then its spin and how fast that changes.
#[derive(Clone, Copy, Debug, Default)]
pub struct Rush { pub a: V3, pub w: V3, pub dw: V3 }
#[derive(Clone)]
pub struct Weld { pub a: usize, pub b: usize, pub pa: V3, pub pb: V3, pub rel: M3, pub stiff_turn: bool, pub on: bool, pub force: f64 }

#[derive(Clone)]
pub struct Env { pub rho: f64, pub wind: V3, pub gust: f64, pub water: f64, pub wave: f64, pub wavelen: f64, pub ground: bool, pub g: f64, pub iters: usize, pub mu: f64, pub shear: bool, /** How big the sudden gusts are, m/s. Only in a gale. */ pub jolt: f64 }
impl Default for Env { fn default() -> Self { Env { rho: 1.225, wind: V3::ZERO, gust: 0.0, water: f64::NAN, wave: 0.0, wavelen: 4.0, ground: true, g: G, iters: 30, mu: 0.8, shear: false, jolt: 0.0 } } }

#[derive(Clone, Default)]
struct Tree { s: usize, e: usize, root: usize, o: V3 }
#[derive(Clone)]
struct Touch { a: usize, b: i32, x: V3, n: V3, t: [V3; 2], depth: f64, mu: f64, k: f64, c: f64, belt: V3, bounce: f64, key: u64, lam: [f64; 3], w: [f64; 3], bias: f64, cfm: f64, slip: f64, from: (u8, usize), row: usize, fair: bool }

#[derive(Clone)]
pub struct Sim {
    pub bodies: Vec<Body>, pub motors: Vec<Motor>, pub solids: Vec<Solid>, pub probes: Vec<Probe>, pub wheels: Vec<Wheel>, pub rotors: Vec<Rotor>, pub strips: Vec<Strip>,
    pub drags: Vec<Drag>, pub jets: Vec<Jet>, pub hulls: Vec<Hull>, pub packs: Vec<Pack>, pub welds: Vec<Weld>, pub drives: Vec<Drive>, pub cords: Vec<Cord>, /** Things that touch although they belong to one machine: (0 probe or 1 wheel, which, which solid). */ pub meets: Vec<(u8, usize, usize)>, /** Note down every push on every body as it goes. */ pub feel: bool, pub felt: Vec<Felt>, pub rush: Vec<Rush>, pub field: Option<Field>, pub env: Env,
    pub shoves: Vec<(usize, V3, V3)>, pub ctrl: Vec<f64>, pub q: Vec<f64>, pub v: Vec<f64>, pub t: f64, pub blow: V3, /** Real wind, with swirls in it. Without one, gusts push on everything alike. */ pub gale: Option<Gale>, pub hits: usize,
    trees: Vec<Tree>, sw: Vec<V3>, sv: Vec<V3>, m: Vec<f64>, l: Vec<f64>, bias: Vec<f64>, memo: Vec<(u64, [f64; 3])>, groups: Vec<(f64, f64)>, rng: Rng,
    jac: Vec<f64>, inv: Vec<f64>,
}

impl Sim {
    pub fn new() -> Sim {
        Sim { bodies: vec![], motors: vec![], solids: vec![], probes: vec![], wheels: vec![], rotors: vec![], strips: vec![], drags: vec![], jets: vec![], hulls: vec![], packs: vec![], welds: vec![], drives: vec![], cords: vec![], meets: vec![], feel: false, felt: vec![], rush: vec![], field: None, env: Env::default(),
            shoves: vec![], ctrl: vec![0.0; 32], q: vec![], v: vec![], t: 0.0, blow: V3::ZERO, gale: None, hits: 0, trees: vec![], sw: vec![], sv: vec![], m: vec![], l: vec![], bias: vec![], memo: vec![], groups: vec![(0.0, 0.0); 16], rng: Rng::new(7), jac: vec![], inv: vec![] }
    }
    pub fn seed(&mut self, s: u64) { self.rng = Rng::new(s); if let Some(g) = &self.gale { self.gale = Some(Gale::new(g.rough, s)); } }
    /// Bodies must be added parent first, one tree at a time.
    pub fn add(&mut self, mut b: Body) -> usize {
        let i = self.bodies.len();
        b.qi = self.q.len(); b.vi = self.v.len();
        if b.parent < 0 { b.tree = self.trees.len(); self.trees.push(Tree { s: b.vi, e: b.vi, root: i, o: b.t0 }); } else { b.tree = self.bodies[b.parent as usize].tree; }
        if b.kind == Kind::Free { let q = Quat::of(b.r0); self.q.extend([b.t0.x, b.t0.y, b.t0.z, q.w, q.x, q.y, q.z]); } else { self.q.extend(std::iter::repeat(0.0).take(nq(b.kind))); }
        self.v.extend(std::iter::repeat(0.0).take(nv(b.kind)));
        self.trees[b.tree].e = self.v.len();
        self.bodies.push(b);
        let n = self.v.len();
        self.m = vec![0.0; n * n]; self.l = vec![0.0; n * n]; self.bias = vec![0.0; n]; self.sw = vec![V3::ZERO; n]; self.sv = vec![V3::ZERO; n];
        i
    }
    pub fn motor(&mut self, body: usize, mode: u8, kp: f64, kd: f64, max: f64, w0: f64) -> usize { self.motors.push(Motor { body, mode, kp, kd, max, w0, target: 0.0, out: 0.0, held: false }); self.motors.len() - 1 }

    pub fn pose(&mut self) {
        for i in 0..self.bodies.len() {
            let (rp, pp, wp, vpp) = match self.bodies[i].parent { -1 => (M3::I, V3::ZERO, V3::ZERO, V3::ZERO), k => { let b = &self.bodies[k as usize]; (b.r, b.p, b.w, b.vp) } };
            let (q, v) = (&self.q, &self.v);
            let b = &mut self.bodies[i];
            let (rj, pj) = (rp * b.r0, pp + rp * b.t0);
            match b.kind {
                Kind::Fixed => { b.r = rj; b.p = pj; b.w = wp; b.vp = vpp + wp.cross(pj - pp); }
                Kind::Free => { b.r = Quat { w: q[b.qi + 3], x: q[b.qi + 4], y: q[b.qi + 5], z: q[b.qi + 6] }.mat(); b.p = V3::from(&q[b.qi..]); b.vp = V3::from(&v[b.vi..]); b.w = V3::from(&v[b.vi + 3..]); }
                Kind::Hinge => { b.a = rj * b.axis; b.r = rj * M3::turn(b.axis, q[b.qi]); b.p = pj; b.w = wp + b.a * v[b.vi]; b.vp = vpp + wp.cross(pj - pp); }
                Kind::Slide => { b.a = rj * b.axis; b.r = rj; b.p = pj + b.a * q[b.qi]; b.w = wp; b.vp = vpp + wp.cross(b.p - pp) + b.a * v[b.vi]; }
            }
            b.c = b.p + b.r * b.com; b.fx = V3::ZERO; b.mx = V3::ZERO;
        }
        for t in &mut self.trees { t.o = self.bodies[t.root].p; }
    }
    /// Outside force `f` on body `i` at world point `x`.
    pub fn push(&mut self, i: usize, x: V3, f: V3) { let o = self.trees[self.bodies[i].tree].o; let b = &mut self.bodies[i]; b.fx += f; b.mx += (x - o).cross(f); }
    pub fn twist(&mut self, i: usize, m: V3) { self.bodies[i].mx += m; }

    pub fn air_at(&self, x: V3) -> V3 {
        if let Some(g) = &self.gale { return g.at(x, x.z - self.ground_at(x.x, x.y).0, self.env.wind, self.env.gust, self.env.jolt); }
        let k = if self.env.shear { (x.z.max(0.3) / 10.0).powf(0.15) } else { 1.0 };
        self.env.wind * k + self.blow
    }
    pub fn water_at(&self, x: V3) -> f64 {
        if self.env.water.is_nan() { return f64::NEG_INFINITY; }
        if self.env.wave == 0.0 { return self.env.water; }
        let k = std::f64::consts::TAU / self.env.wavelen; let w = (self.env.g * k).sqrt();
        self.env.water + self.env.wave * ((k * x.x - w * self.t).sin() * 0.7 + (k * 0.62 * x.x + k * 0.78 * x.y - w * self.t).sin() * 0.3)
    }
    pub fn ground_at(&self, x: f64, y: f64) -> (f64, V3) {
        let Some(f) = &self.field else { return (0.0, V3::Z) };
        let (u, w) = (((x - f.x0) / f.dx).clamp(0.0, f.nx as f64 - 1.001), ((y - f.y0) / f.dx).clamp(0.0, f.ny as f64 - 1.001));
        let (i, j) = (u as usize, w as usize); let (a, b) = (u - i as f64, w - j as f64);
        let h = |i: usize, j: usize| f.h[j * f.nx + i];
        let (h00, h10, h01, h11) = (h(i, j), h(i + 1, j), h(i, j + 1), h(i + 1, j + 1));
        let z = h00 * (1.0 - a) * (1.0 - b) + h10 * a * (1.0 - b) + h01 * (1.0 - a) * b + h11 * a * b;
        let gx = ((h10 - h00) * (1.0 - b) + (h11 - h01) * b) / f.dx; let gy = ((h01 - h00) * (1.0 - a) + (h11 - h10) * a) / f.dx;
        (z, v3(-gx, -gy, 1.0).unit())
    }

    fn outside(&mut self, dt: f64) {
        // Gusts: slowly wandering air, about three seconds to forget.
        if let Some(g) = &mut self.gale { g.step(self.env.wind, dt); let x = self.bodies.first().map_or(V3::ZERO, |b| b.p); self.blow = self.air_at(x); }
        else if self.env.gust > 0.0 {
            let k = (-dt / 3.0f64).exp(); let s = self.env.gust * (1.0 - k * k).sqrt();
            self.blow = self.blow * k + v3(self.rng.normal() * s, self.rng.normal() * s, self.rng.normal() * s * 0.5);
        } else { self.blow = V3::ZERO; }
        for k in 0..self.shoves.len() { let (i, l, f) = self.shoves[k]; let x = self.bodies[i].world(l); self.push(i, x, f); }
        let rho = self.env.rho;
        for p in &mut self.packs { p.amps = p.extra; }
        for i in 0..self.rotors.len() {
            let mut r = self.rotors[i].clone();
            let b = &self.bodies[r.body]; let x = b.world(r.p);
            let base = b.r * r.axis; let (e1, e2) = { let e = b.r * r.axis.side(); (e, base.cross(e)) };
            // Blades follow the swashplate a moment late. Hinged or bendy ones (a hub stiffness says so) also stay level in space while the body turns under them.
            let soft = r.hub > 0.0; let slip = if soft { b.w.cross(base) } else { V3::ZERO };
            for (k, e) in [e1, e2].iter().enumerate() { r.flap[k] += (r.tilt[k] - r.flap[k] - r.lag * slip.dot(*e)) * (dt / (r.lag + dt)); }
            let up = (base + e1 * r.flap[0] + e2 * r.flap[1]).unit();
            let air = self.air_at(x) - b.vel(x);
            let vax = -air.dot(up); // speed along the thrust direction
            let cross = air + up * vax;
            let n = r.omega / std::f64::consts::TAU;
            let j = if n.abs() > 0.5 { vax / (n.abs() * r.d) } else { 0.0 };
            let look = |t: &[f64]| { let k = ((j - r.j0) / r.dj).clamp(0.0, t.len() as f64 - 1.001); let i = k as usize; t[i] + (t[i + 1] - t[i]) * (k - i as f64) };
            let (ct, cq) = (look(&r.ct), look(&r.cq));
            // Pitch control scales lift; drag of the blades never goes away.
            let c = r.coll; let floor = r.cq[0].max(cq) * 0.22;
            let (ct, cq) = if c == 1.0 { (ct, cq) } else { let ct1 = look(&r.ct) - r.ct_at(0.0) * (1.0 - c); (ct1, floor + (cq - floor).max(0.0) * c.abs().powf(1.5)) };
            let q = rho * n * n; let d4 = r.d.powi(4);
            let mut thrust = q * d4 * ct * r.omega.signum(); let torque = q * d4 * r.d * cq;
            // Close to the ground the same power holds up more.
            if self.env.ground && up.z > 0.7 { let h = (x.z - self.ground_at(x.x, x.y).0).max(0.25 * r.d); let g = 1.0 / (1.0 - (r.d / (8.0 * h)).powi(2)).max(0.7); thrust *= g; }
            let p = &self.packs.get(r.pack); let volts = p.map_or(12.0, |p| p.volts);
            // Electric motor against blade drag, solved for the speed at the end of the step.
            let (ke, res) = (r.ke, r.ohm.max(1e-4)); let vm = r.throttle.clamp(-1.0, 1.0) * volts;
            let w = r.omega; let dq = 2.0 * torque / w.abs().max(20.0);
            // Throttle shut, the controller lets go: no current, so its own friction and its blades are all that slow it.
            let off = r.throttle == 0.0; let mut amps = if off { 0.0 } else { (vm - ke * w) / res };
            if amps.abs() > r.imax { amps = amps.signum() * r.imax; }
            let gain = if amps.abs() >= r.imax || off { 0.0 } else { ke * ke / res };
            let net = ke * (amps - r.i0 * if w.abs() > if off { 0.0 } else { 1.0 } { w.signum() } else { 0.0 }) - torque * w.signum();
            let mut dw = dt * net / (r.inertia + dt * (gain + dq));
            // Friction brings it to a stop. It never starts it turning the other way.
            if off && w * (w + dw) < 0.0 { dw = -w; }
            r.omega = w + dw; r.amps = amps;
            if let Some(p) = self.packs.get_mut(r.pack) { p.amps += (amps * vm / volts.max(0.1)).max(0.0); }
            r.thrust = thrust; r.torque = torque;
            let area = std::f64::consts::FRAC_PI_4 * r.d * r.d;
            r.wash = (vax * vax + 2.0 * thrust.max(0.0) / (rho * area)).sqrt() - vax.abs();
            // Sideways flow drags on the blades and leans on the hub.
            let side = cross * (0.0025 * rho * area * r.omega.abs() * r.d * 0.5 * 4.0);
            let spin = r.dir; let bi = r.body;
            let mut m = up * (-spin * (torque * r.omega.signum() + r.inertia * dw / dt));
            if !soft { let h = up * (spin * r.inertia * r.omega); m += h.cross(self.bodies[bi].w); }
            m += (e1.cross(base) * r.flap[0] + e2.cross(base) * r.flap[1]) * -r.hub;
            self.push(bi, x, up * thrust + side); self.twist(bi, m);
            self.rotors[i] = r;
        }
        // Wings
        for g in &mut self.groups { *g = (0.0, 0.0); }
        for i in 0..self.strips.len() {
            let s = &self.strips[i]; let b = &self.bodies[s.body];
            let x = b.world(s.p); let (f, n) = (b.r * s.fwd, b.r * s.up);
            let mut air = self.air_at(x) - b.vel(x);
            if s.wash >= 0 { let r = &self.rotors[s.wash as usize]; air -= b.r * r.axis * (r.wash * s.washk); }
            if s.from >= 0 { let cl = self.strips[s.from as usize].cl; air -= n * (air.norm() * s.eps * cl); }
            let (af, an) = (air.dot(f), air.dot(n)); let v2 = af * af + an * an;
            if v2 < 1e-6 { continue; }
            let c = if s.ctrl >= 0 { self.ctrl[s.ctrl as usize] * s.gain } else { 0.0 };
            let alpha = an.atan2(-af); let a = alpha - s.a0 + c;
            let (cl, cd) = polar(alpha, a, s.cla, s.clmax, s.cd0, s.ind);
            let q = 0.5 * rho * v2 * s.area; let u = (f * af + n * an) * (1.0 / v2.sqrt());
            let lift = n * alpha.cos() + f * alpha.sin();
            let (bi, g) = (s.body, s.group.min(15));
            self.push(bi, x, lift * (q * cl) + u * (q * cd));
            self.groups[g].0 += cl * self.strips[i].area; self.groups[g].1 += self.strips[i].area;
            self.strips[i].cl = cl; self.strips[i].alpha = alpha;
        }
        for i in 0..self.drags.len() {
            let d = &self.drags[i]; let b = &self.bodies[d.body]; let x = b.world(d.p);
            let u = b.r.inv(self.air_at(x) - b.vel(x)); let k = 0.5 * rho * u.norm();
            let (bi, f) = (d.body, b.r * v3(u.x * d.cda.x, u.y * d.cda.y, u.z * d.cda.z) * k); self.push(bi, x, f);
        }
        for i in 0..self.jets.len() { let j = &self.jets[i]; if j.thrust != 0.0 { let b = &self.bodies[j.body]; let (bi, x, f) = (j.body, b.world(j.p), b.r * j.dir * j.thrust); self.push(bi, x, f); } }
        if !self.env.water.is_nan() {
            for i in 0..self.hulls.len() {
                let h = &self.hulls[i]; let b = &self.bodies[h.body]; let x = b.world(h.p);
                let under = ((self.water_at(x) - x.z) / h.size + 0.5).clamp(0.0, 1.0); if under == 0.0 { continue; }
                let u = b.r.inv(-b.vel(x)); let k = 0.5 * 1000.0 * under; let n = u.norm() + 0.05;
                let f = b.r * v3(u.x * h.cda.x, u.y * h.cda.y, u.z * h.cda.z) * (k * n) + V3::Z * (1000.0 * self.env.g * h.vol * under);
                let bi = h.body; self.push(bi, x, f);
            }
        }
        for p in &mut self.packs {
            p.volts = p.cells * (Pack::rest(p.chem, p.soc)) - p.amps * p.ohm; p.volts = p.volts.max(p.cells * 0.5);
            p.soc = (p.soc - p.amps * dt / 3600.0 / p.ah).max(0.0);
        }
    }

    /// What the bodies' own movement, and everything pushing on them, asks of each joint when the joints move at `v` and everything is still where it was.
    fn carry(&self, v: &[f64], tree: usize) -> (Vec<f64>, Vec<V3>) {
        let n = self.bodies.len(); let mut ws = vec![V3::ZERO; n]; let mut vs = ws.clone(); let mut acc = vec![(V3::ZERO, V3::ZERO); n]; let mut frc = acc.clone(); let mut out = vec![0.0; v.len()];
        for i in 0..n {
            let b = &self.bodies[i]; if b.tree != tree { continue; } let o = self.trees[b.tree].o; let (wp, vpp, pp, up) = if b.parent >= 0 { let k = b.parent as usize; (ws[k], vs[k], self.bodies[k].p, acc[k]) } else { (V3::ZERO, V3::ZERO, V3::ZERO, (V3::ZERO, V3::Z * self.env.g)) }; let (mut aw, mut av) = up;
            match b.kind {
                Kind::Fixed => { ws[i] = wp; vs[i] = vpp + wp.cross(b.p - pp); }
                Kind::Free => { vs[i] = V3::from(&v[b.vi..]); ws[i] = V3::from(&v[b.vi + 3..]); av += vs[i].cross(ws[i]); }
                Kind::Hinge => { let qd = v[b.vi]; ws[i] = wp + b.a * qd; vs[i] = vpp + wp.cross(b.p - pp); let vl = if b.parent >= 0 { vpp + (pp - o).cross(wp) } else { V3::ZERO }; aw += wp.cross(b.a) * qd; av += (wp.cross(self.sv[b.vi]) + vl.cross(b.a)) * qd; }
                Kind::Slide => { let qd = v[b.vi]; ws[i] = wp; vs[i] = vpp + wp.cross(b.p - pp) + b.a * qd; av += wp.cross(b.a) * qd; }
            }
            acc[i] = (aw, av); let d = b.c - o; let dd = d.dot(d); let io = b.r * b.inertia * b.r.t() + M3(v3(dd - d.x * d.x, -d.x * d.y, -d.x * d.z), v3(-d.y * d.x, dd - d.y * d.y, -d.y * d.z), v3(-d.z * d.x, -d.z * d.y, dd - d.z * d.z)) * b.mass; let (w, h) = (ws[i], d * b.mass); let vo = vs[i] + (b.p - o).cross(w);
            let (lm, pm) = (io * w + h.cross(vo), vo * b.mass + w.cross(h)); frc[i] = (io * aw + h.cross(av) + w.cross(lm) + vo.cross(pm) - b.mx, av * b.mass + aw.cross(h) + w.cross(pm) - b.fx);
        }
        for i in (0..n).rev() { let b = &self.bodies[i]; if b.tree != tree { continue; } let (t, f) = frc[i]; for k in b.vi..b.vi + nv(b.kind) { out[k] = self.sw[k].dot(t) + self.sv[k].dot(f); } if b.parent >= 0 { let p = b.parent as usize; frc[p].0 += t; frc[p].1 += f; } }
        (out, ws)
    }
    /// Things that spin fast twist themselves round as they go. Taking that twist from the start of the step feeds them energy, a little each time, until they fly apart.
    /// Taking it from the middle of the step doesn't (the implicit midpoint rule keeps energy and spin exactly for a loose body), so this finds the speeds that agree with their own middle.
    fn spin(&mut self, dt: f64, v0: &[f64], push: &[f64], soft: &[f64]) {
        for ti in 0..self.trees.len() {
            let fast = self.bodies.iter().filter(|b| b.tree == ti && b.kind != Kind::Fixed).map(|b| b.w.norm() * dt).fold(0.0, f64::max); if fast < 0.004 { continue; }
            let nn = v0.len(); let (s, e) = (self.trees[ti].s, self.trees[ti].e); let n = e - s; let mut v = self.v.clone(); let mut a = vec![0.0; n * n]; let mut last = f64::INFINITY;
            for go in 0..12 {
                let mut mid = v.clone(); for k in s..e { mid[k] = 0.5 * (v[k] + v0[k]); } let (bias, ws) = self.carry(&mid, ti);
                let mut r: Vec<f64> = (s..e).map(|k| { let t: f64 = (s..e).map(|l| self.m[k * nn + l] * (v[l] - v0[l])).sum(); dt * (push[k] - soft[k] * v[k] - bias[k]) - t }).collect();
                for k in 0..n { for l in 0..n { a[k * n + l] = self.m[(s + k) * nn + s + l]; } a[k * n + k] += dt * soft[s + k]; }
                // How all that changes with speed. It goes as speed squared, so one step either side gives it exactly. When nothing's very fast, each body's own twist is near enough.
                if fast > 0.05 { for l in 0..n { let was = mid[s + l]; let d = 1.0 + was.abs(); mid[s + l] = was + d; let up = self.carry(&mid, ti).0; mid[s + l] = was - d; let down = self.carry(&mid, ti).0; mid[s + l] = was; for k in 0..n { a[k * n + l] += 0.25 * dt * (up[s + k] - down[s + k]) / d; } } }
                else { for (i, b) in self.bodies.iter().enumerate().filter(|(_, b)| b.tree == ti) { let iw = b.r * b.inertia * b.r.t(); let w = ws[i]; let l = iw * w; let mut own = vec![]; let mut k = i as i32; while k >= 0 { let c = &self.bodies[k as usize]; own.extend(c.vi..c.vi + nv(c.kind)); k = c.parent; }
                    for &q in &own { let x = self.sw[q]; let t = (w.cross(iw * x) + x.cross(l)) * (0.5 * dt); for &p in &own { a[(p - s) * n + q - s] += self.sw[p].dot(t); } } } }
                if !level(&mut a, &mut r, n) { break; } let mut off = 0.0f64; for k in 0..n { v[s + k] += r[k]; off = off.max(r[k].abs() / (1.0 + v[s + k].abs())); }
                if !off.is_finite() || go > 6 && off > last { break; } last = off; if off < 1e-9 { self.v[s..e].copy_from_slice(&v[s..e]); break; }
            }
        }
    }

    fn dynamics(&mut self, dt: f64) {
        let n = self.bodies.len(); let nn = self.v.len();
        let mut acc = vec![(V3::ZERO, V3::ZERO); n]; let mut frc = vec![(V3::ZERO, V3::ZERO); n]; let mut comp = vec![(0.0, V3::ZERO, M3::ZERO); n];
        for i in 0..n {
            let b = &self.bodies[i]; let o = self.trees[b.tree].o;
            let d = b.c - o; let iw = b.r * b.inertia * b.r.t();
            let dd = d.dot(d); let io = iw + M3(v3(dd - d.x * d.x, -d.x * d.y, -d.x * d.z), v3(-d.y * d.x, dd - d.y * d.y, -d.y * d.z), v3(-d.z * d.x, -d.z * d.y, dd - d.z * d.z)) * b.mass;
            let h = d * b.mass; let vo = b.vp + (b.p - o).cross(b.w);
            let (mut aw, mut av) = if b.parent >= 0 { acc[b.parent as usize] } else { (V3::ZERO, V3::Z * self.env.g) };
            match b.kind {
                Kind::Fixed => {}
                Kind::Free => { av += b.vp.cross(b.w); for k in 0..3 { let e = V3::axis(k); self.sw[b.vi + k] = V3::ZERO; self.sv[b.vi + k] = e; self.sw[b.vi + 3 + k] = e; self.sv[b.vi + 3 + k] = (b.p - o).cross(e); } }
                Kind::Hinge => { let qd = self.v[b.vi]; let sv = (b.p - o).cross(b.a); self.sw[b.vi] = b.a; self.sv[b.vi] = sv;
                    let (wl, vl) = if b.parent >= 0 { let p = &self.bodies[b.parent as usize]; (p.w, p.vp + (p.p - o).cross(p.w)) } else { (V3::ZERO, V3::ZERO) };
                    aw += wl.cross(b.a) * qd; av += (wl.cross(sv) + vl.cross(b.a)) * qd; }
                Kind::Slide => { let qd = self.v[b.vi]; self.sw[b.vi] = V3::ZERO; self.sv[b.vi] = b.a; av += b.w.cross(b.a) * qd; }
            }
            acc[i] = (aw, av);
            let (lm, pm) = (io * b.w + h.cross(vo), vo * b.mass + b.w.cross(h));
            frc[i] = (io * aw + h.cross(av) + b.w.cross(lm) + vo.cross(pm) - b.mx, av * b.mass + aw.cross(h) + b.w.cross(pm) - b.fx);
            comp[i] = (b.mass, h, io);
        }
        self.m.iter_mut().for_each(|x| *x = 0.0);
        for i in (0..n).rev() {
            let (mc, hc, ic) = comp[i]; let (fn_, ff) = frc[i];
            let b = &self.bodies[i];
            for k in b.vi..b.vi + nv(b.kind) {
                let (sw, sv) = (self.sw[k], self.sv[k]);
                self.bias[k] = sw.dot(fn_) + sv.dot(ff);
                let (gn, gf) = (ic * sw + hc.cross(sv), sv * mc - hc.cross(sw));
                let mut a = i as i32;
                while a >= 0 { let ab = &self.bodies[a as usize]; for l in ab.vi..ab.vi + nv(ab.kind) { let x = self.sw[l].dot(gn) + self.sv[l].dot(gf); self.m[k * nn + l] = x; self.m[l * nn + k] = x; } a = ab.parent; }
            }
            if b.parent >= 0 { let p = b.parent as usize; comp[p].0 += mc; comp[p].1 += hc; comp[p].2 = comp[p].2 + ic; frc[p].0 += fn_; frc[p].1 += ff; }
        }
        // Joint friction, damping and servo gains act on the speed at the end of the step, which keeps them stable.
        let mut push = vec![0.0; nn]; let mut soft = vec![0.0; nn];
        for i in 0..n { let b = &self.bodies[i]; if matches!(b.kind, Kind::Hinge | Kind::Slide) { let k = b.vi; self.m[k * nn + k] += b.armature; /* All but stopped, it sticks: `contacts` holds it. */ soft[k] = b.damping + if self.v[k].abs() < STICK { 0.0 } else { b.friction / self.v[k].abs() }; } }
        for w in &self.wheels { let b = &self.bodies[w.body]; if b.kind == Kind::Hinge { soft[b.vi] += w.crr * w.load * w.r / self.v[b.vi].abs().max(0.5); } }
        let base_soft = soft.clone();
        let gains = |m: &Motor, dt: f64| match m.mode { 1 => m.kp * dt + m.kd, 2 => m.kd, _ => 0.0 };
        for m in &mut self.motors { m.held = false; }
        // A motor flat out loses push evenly as it speeds up, down to none at its top speed. Which way each one pushes when it's on that line.
        let mut flat = vec![0.0f64; self.motors.len()]; let over = |want: f64, v: f64, m: &Motor| m.w0 > 0.0 && want * v > 0.0 && want.abs() > m.max * (1.0 - v.abs() / m.w0);
        let v0 = self.v.clone();
        for m in &mut self.motors { if m.mode == 0 { m.out = limit(m.target, v0[self.bodies[m.body].vi], m.max, m.w0); } }
        for pass in 0..2 {
            soft.copy_from_slice(&base_soft); push.iter_mut().for_each(|x| *x = 0.0);
            for (m, way) in self.motors.iter().zip(&flat) {
                let b = &self.bodies[m.body]; let k = b.vi;
                if m.mode == 3 { let (pull, stiff) = steps(m, self.q[b.qi], v0[k]); push[k] += pull; soft[k] += stiff.max(0.0) * dt + m.kd; continue; }
                if *way != 0.0 { push[k] += way * m.max; soft[k] += m.max / m.w0; } else if m.held || m.mode == 0 { push[k] += m.out; } else { soft[k] += gains(m, dt); push[k] += if m.mode == 1 { m.kp * (m.target - self.q[b.qi]) } else { m.kd * m.target }; }
            }
            for t in &self.trees { chol(&self.m, &mut self.l, &soft, dt, nn, t.s, t.e); }
            for k in 0..nn { self.v[k] = dt * (push[k] - soft[k] * v0[k] - self.bias[k]); }
            for t in &self.trees { solve(&self.l, &mut self.v, nn, t.s, t.e); }
            for k in 0..nn { self.v[k] += v0[k]; }
            if pass == 1 { break; }
            let mut again = false;
            for (m, way) in self.motors.iter_mut().zip(&mut flat) {
                if m.mode == 3 { continue; } let (start, end) = (v0[self.bodies[m.body].vi], self.v[self.bodies[m.body].vi]);
                if m.mode == 0 { let want = m.target.clamp(-m.max, m.max); if start * want < m.w0 * want.abs() && over(want, end, m) { *way = want.signum(); again = true; } continue; }
                let b = &self.bodies[m.body]; let v = self.v[b.vi];
                let want = if m.mode == 1 { m.kp * (m.target - self.q[b.qi]) - (m.kp * dt + m.kd) * v } else { m.kd * (m.target - v) };
                if start * want < m.w0 * want.abs() && over(want, end, m) { *way = want.signum(); m.held = true; again = true; continue; }
                let got = limit(want, v0[b.vi], m.max, m.w0); m.out = got;
                if got != want { m.held = true; again = true; }
            }
            if !again { break; }
        }
        self.spin(dt, &v0, &push, &soft);
        for (m, way) in self.motors.iter_mut().zip(&flat) { if *way != 0.0 { m.out = way * m.max - m.max / m.w0 * self.v[self.bodies[m.body].vi]; } }
    }

    fn sdf(&self, s: &Solid, x: V3) -> (f64, V3) {
        let (p, r) = if s.body >= 0 { let b = &self.bodies[s.body as usize]; (b.world(s.p), b.r * s.r) } else { (s.p, s.r) };
        let l = r.inv(x - p);
        let (d, n) = match s.form {
            Form::Ball(rad) => (l.norm() - rad, l.unit()),
            Form::Box(h) => {
                let q = l.abs() - h;
                if q.x <= 0.0 && q.y <= 0.0 && q.z <= 0.0 { let i = if q.x > q.y && q.x > q.z { 0 } else if q.y > q.z { 1 } else { 2 }; (q.at(i), V3::axis(i) * l.at(i).signum()) }
                else { let o = v3(q.x.max(0.0) * l.x.signum(), q.y.max(0.0) * l.y.signum(), q.z.max(0.0) * l.z.signum()); let d = o.norm(); (d, o * (1.0 / d)) }
            }
            Form::Rod(rad, half) => {
                let rr = (l.x * l.x + l.y * l.y).sqrt(); let (a, b) = (rr - rad, l.z.abs() - half); let out = if rr > 1e-9 { v3(l.x / rr, l.y / rr, 0.0) } else { V3::X }; let up = V3::Z * l.z.signum();
                if a <= 0.0 && b <= 0.0 { if a > b { (a, out) } else { (b, up) } } else { let (a, b) = (a.max(0.0), b.max(0.0)); let d = (a * a + b * b).sqrt(); (d, (out * a + up * b) * (1.0 / d)) }
            }
        };
        (d, r * n)
    }
    fn reach(s: &Solid) -> f64 { match s.form { Form::Ball(r) => r, Form::Box(h) => h.norm(), Form::Rod(r, h) => (r * r + h * h).sqrt() } }

    fn touches(&mut self, dt: f64) -> Vec<Touch> {
        let mut out: Vec<Touch> = vec![];
        let blank = |a: usize, b: i32, x: V3, n: V3, depth: f64, mu: f64, k: f64, c: f64, key: u64, from: (u8, usize)| Touch { a, b, x, n, t: [V3::ZERO; 2], depth, mu, k, c, belt: V3::ZERO, bounce: 0.0, key, lam: [0.0; 3], w: [0.0; 3], bias: 0.0, cfm: 0.0, slip: 0.0, from, row: 0, fair: false };
        let centres: Vec<V3> = self.solids.iter().map(|s| if s.body >= 0 { self.bodies[s.body as usize].world(s.p) } else { s.p }).collect();
        // Two things held rigidly together, such as a hand and what's in it, don't push on each other as well.
        let joined: Vec<(usize, usize)> = self.welds.iter().filter(|w| w.on).map(|w| (self.bodies[w.a].tree, self.bodies[w.b].tree)).collect();
        let held = |a: usize, b: usize| a == b || joined.iter().any(|&(p, q)| (p, q) == (a, b) || (q, p) == (a, b));
        for (i, p) in self.probes.iter().enumerate() {
            let b = &self.bodies[p.body]; let x = b.world(p.p);
            if self.env.ground { let (h, n) = self.ground_at(x.x, x.y); let d = p.r - (x.z - h) * n.z; if d > -0.002 { let mut t = blank(p.body, -1, x - n * p.r, n, d, p.mu * self.env.mu / 0.8, p.k, p.c, (i as u64) << 16, (0, i)); t.t = [n.side(), V3::ZERO]; out.push(t); } }
            for (j, s) in self.solids.iter().enumerate() {
                if !s.on || (s.body >= 0 && held(self.bodies[s.body as usize].tree, b.tree) && !self.meets.contains(&(0, i, j))) { continue; }
                let go = b.vel(x) - if s.body >= 0 { self.bodies[s.body as usize].vel(x) } else { V3::ZERO }; let far = Self::reach(s) + p.r + go.norm() * dt * 1.5; let dd = x - centres[j]; if dd.dot(dd) > far * far { continue; }
                let (d, n) = self.sdf(s, x); let depth = p.r - d;
                /* Anything that could get there within this step counts, or a small fast thing jumps clean through a thin one. */ if depth > -0.0005 || depth > 1.5 * dt * go.dot(n) { let mut t = blank(p.body, s.body, x - n * p.r, n, depth, (p.mu * s.mu).sqrt(), p.k, p.c, ((i as u64) << 16) | (j as u64 + 1), (0, i)); t.bounce = s.bounce; t.fair = self.meets.contains(&(0, i, j)); t.t = [n.side(), V3::ZERO];
                    if s.belt != V3::ZERO { let r = if s.body >= 0 { self.bodies[s.body as usize].r * s.r } else { s.r }; t.belt = r * s.belt; } out.push(t); }
            }
        }
        for (i, w) in self.wheels.iter().enumerate() {
            let b = &self.bodies[w.body]; let (c, a) = (b.world(w.p), b.r * w.axis);
            // Lowest point of a flat-treaded disc, seen along the surface normal.
            let foot = |n: V3| { let s = a.dot(n); let d = n - a * s; let d = if d.norm() > 1e-6 { d.unit() } else { a.side() }; c - d * w.r - a * (w.hw * (s * 12.0).clamp(-1.0, 1.0)) };
            let mut hit = |n: V3, x: V3, depth: f64, body: i32, mu: f64, key: u64, belt: V3| {
                let mut t = blank(w.body, body, x, n, depth, mu, w.k, w.c, key, (1, i));
                let roll = a.cross(n).unit(); t.t = [if roll.norm() > 0.5 { roll } else { n.side() }, V3::ZERO]; t.belt = belt;
                if w.grip > 0.0 { t.slip = b.vp.dot(t.t[0]).abs().max(0.4) / w.grip; } out.push(t);
            };
            if self.env.ground { let (_, n) = self.ground_at(c.x, c.y); let x = foot(n); let (h, n) = self.ground_at(x.x, x.y); let d = -(x.z - h) * n.z; if d > -0.002 { hit(n, x, d, -1, w.mu * self.env.mu / 0.8, ((i as u64 + 4096) << 16) | 0, V3::ZERO); } }
            for (j, s) in self.solids.iter().enumerate() {
                if !s.on || (s.body >= 0 && held(self.bodies[s.body as usize].tree, b.tree) && !self.meets.contains(&(1, i, j))) { continue; }
                let far = Self::reach(s) + w.r + w.hw; let dd = c - centres[j]; if dd.dot(dd) > far * far { continue; }
                let (_, n) = self.sdf(s, c); let x = foot(n); let (d, n) = self.sdf(s, x);
                if d < 0.0 { let r = if s.body >= 0 { self.bodies[s.body as usize].r * s.r } else { s.r }; hit(n, x, -d, s.body, (w.mu * s.mu).sqrt(), ((i as u64 + 4096) << 16) | (j as u64 + 1), r * s.belt); }
            }
        }
        out
    }
    /// Adds the row that turns joint speeds into speed along `d` at `x` (or spin about `d`).
    fn row(&self, body: usize, x: V3, d: V3, sign: f64, spin: bool, out: &mut [f64]) { row(&self.bodies, body, x, d, sign, spin, out); }

    fn contacts(&mut self, dt: f64, v0: &[f64]) {
        let mut ts = self.touches(dt); self.hits = ts.len();
        for p in &mut self.probes { p.load = 0.0; } for w in &mut self.wheels { w.load = 0.0; }
        let nn = self.v.len();
        // Every row: speed along it must reach `goal`, with softness `cfm`, impulse kept between `lo` and `hi`.
        struct Line { goal: f64, cfm: f64, w: f64, lam: f64, lo: f64, hi: f64 }
        let mut lines: Vec<Line> = vec![];
        let mut jac = std::mem::take(&mut self.jac); let mut inv = std::mem::take(&mut self.inv); jac.clear(); inv.clear();
        let start = |jac: &mut Vec<f64>| { let s = jac.len(); jac.resize(s + nn, 0.0); s };
        for b in &self.bodies {
            if !matches!(b.kind, Kind::Hinge | Kind::Slide) { continue; }
            let q = self.q[b.qi]; if b.friction > 0.0 && v0[b.vi].abs() < STICK { let s = start(&mut jac); jac[s + b.vi] = 1.0; lines.push(Line { goal: 0.0, cfm: 0.0, w: 0.0, lam: 0.0, lo: -b.friction * dt, hi: b.friction * dt }); }
            for (gap, sign) in [(q - b.lo, 1.0), (b.hi - q, -1.0)] { if gap < 0.02 { let s = start(&mut jac); jac[s + b.vi] = sign; lines.push(Line { goal: if gap > 0.0 { -gap / dt } else { (-gap * 0.2 / dt).min(2.0) }, cfm: 0.0, w: 0.0, lam: 0.0, lo: 0.0, hi: 1e12 }); } }
        }
        let mut weld_rows = vec![];
        for (wi, w) in self.welds.iter().enumerate() {
            if !w.on { continue; }
            let (a, b) = (&self.bodies[w.a], &self.bodies[w.b]); let (xa, xb) = (a.world(w.pa), b.world(w.pb)); let gap = xa - xb;
            weld_rows.push((wi, lines.len()));
            for k in 0..3 { let e = V3::axis(k); let s = start(&mut jac); self.row(w.a, xa, e, 1.0, false, &mut jac[s..s + nn]); self.row(w.b, xb, e, -1.0, false, &mut jac[s..s + nn]); lines.push(Line { goal: -0.2 * gap.at(k) / dt, cfm: 1e-6, w: 0.0, lam: 0.0, lo: -1e12, hi: 1e12 }); }
            if w.stiff_turn { let e = Quat::of(a.r * w.rel * b.r.t()); let err = v3(e.x, e.y, e.z) * (2.0 * if e.w < 0.0 { -1.0 } else { 1.0 });
                for k in 0..3 { let d = V3::axis(k); let s = start(&mut jac); self.row(w.a, xa, d, 1.0, true, &mut jac[s..s + nn]); self.row(w.b, xb, d, -1.0, true, &mut jac[s..s + nn]); lines.push(Line { goal: -0.2 * err.at(k) / dt, cfm: 1e-6, w: 0.0, lam: 0.0, lo: -1e12, hi: 1e12 }); } }
        }
        // `z` is how much push a unit of speed is worth over this step, so what's springy is as stiff at the end of the step as it says.
        let spring = |k: f64, c: f64| { let z = dt * k + c; (z, 1.0 / (dt * z)) };
        let mut drive_rows = vec![];
        for (di, d) in self.drives.iter().enumerate() {
            let e = d.of.iter().map(|&(b, r)| r * self.q[self.bodies[b].qi]).sum::<f64>() - d.at; let most = if d.max > 0.0 { d.max * dt } else { 1e12 };
            let mut add = |jac: &mut Vec<f64>, sign: f64, off: f64, lo: f64| { let s = start(jac); for &(b, r) in &d.of { jac[s + self.bodies[b].vi] += sign * r; } drive_rows.push((di, lines.len(), sign));
                // `off` is how far past its bite it is, in the way this row pushes back.
                let (goal, cfm) = if off < 0.0 && lo == 0.0 { (off / dt, 0.0) } else if d.k > 0.0 { let (z, f) = spring(d.k, d.c); (d.k * off / z, f) } else { (0.2 * off / dt, 0.0) }; lines.push(Line { goal, cfm, w: 0.0, lam: 0.0, lo, hi: most }); };
            if d.slack > 0.0 { for sign in [-1.0, 1.0] { let off = -sign * e - d.slack / 2.0; if off > -0.05 * d.slack.max(1e-3) - 0.05 { add(&mut jac, sign, off, 0.0); } } } else { add(&mut jac, -1.0, e, -most); }
        }
        let mut cord_rows = vec![];
        for (ci, c) in self.cords.iter_mut().enumerate() {
            c.pull = 0.0; if !c.on { continue; } let at: Vec<V3> = c.at.iter().map(|&(b, p)| if b < 0 { p } else { self.bodies[b as usize].world(p) }).collect(); c.long = at.windows(2).map(|w| (w[1] - w[0]).norm()).sum(); let over = c.long - c.len;
            if !c.both && over < -0.02 - 40.0 * dt { continue; } let s = start(&mut jac); let row = |i: usize, d: V3, jac: &mut Vec<f64>| { let (b, _) = c.at[i]; if b >= 0 { row(&self.bodies, b as usize, at[i], d, 1.0, false, &mut jac[s..s + nn]); } };
            for i in 0..at.len() - 1 { let d = at[i + 1] - at[i]; let n = d.norm(); if n > 1e-9 { let u = d * (1.0 / n); row(i, u, &mut jac); row(i + 1, -u, &mut jac); } }
            let (goal, cfm) = if over < 0.0 && !c.both { (over / dt, 0.0) } else if c.k > 0.0 { let (z, f) = spring(c.k, c.c); (c.k * over / z, f) } else { (0.2 * over / dt, 1e-6) }; cord_rows.push((ci, lines.len(), at)); lines.push(Line { goal, cfm, w: 0.0, lam: 0.0, lo: if c.both { -1e12 } else { 0.0 }, hi: 1e12 });
        }
        let plain = lines.len();
        for t in &mut ts {
            t.t[1] = t.n.cross(t.t[0]); t.row = jac.len() / nn.max(1);
            for d in [t.n, t.t[0], t.t[1]] { let s = start(&mut jac); self.row(t.a, t.x, d, 1.0, false, &mut jac[s..s + nn]); if t.b >= 0 { self.row(t.b as usize, t.x, d, -1.0, false, &mut jac[s..s + nn]); } }
            if let Some(m) = self.memo.iter().find(|m| m.0 == t.key) { t.lam = m.1; }
        }
        let rows = if nn > 0 { jac.len() / nn } else { 0 };
        inv.extend_from_slice(&jac);
        let mut span = vec![(nn, 0); rows];
        for r in 0..rows {
            let j = &mut inv[r * nn..(r + 1) * nn];
            for t in &self.trees { if j[t.s..t.e].iter().any(|x| *x != 0.0) { solve(&self.l, j, nn, t.s, t.e); span[r].0 = span[r].0.min(t.s); span[r].1 = span[r].1.max(t.e); } }
        }
        let dot = |a: &[f64], b: &[f64]| a.iter().zip(b).map(|(x, y)| x * y).sum::<f64>();
        for r in 0..plain { let (s, e) = span[r]; lines[r].w = if e > s { dot(&jac[r * nn + s..r * nn + e], &inv[r * nn + s..r * nn + e]) } else { 1.0 }; }
        let v = &mut self.v;
        for t in &mut ts {
            for k in 0..3 { let r = t.row + k; let (s, e) = span[r]; t.w[k] = if e > s { dot(&jac[r * nn + s..r * nn + e], &inv[r * nn + s..r * nn + e]) } else { 1e9 }; }
            let r = t.row; let (s, e) = span[r]; let near = if e > s { dot(&jac[r * nn + s..r * nn + e], &v[s..e]) } else { 0.0 };
            if t.k > 0.0 { let z = dt * t.k + t.c; t.cfm = 1.0 / (dt * z); t.bias = if t.depth > 0.0 { t.k * t.depth / z } else { t.depth / dt }; }
            else { t.cfm = t.w[0] * 0.001; t.bias = if t.depth > 0.0 { ((t.depth - 0.0003).max(0.0) * 0.15 / dt).min(1.0) } else { t.depth / dt }; }
            if t.bounce > 0.0 && near < -0.25 && (t.depth > -0.0005 || t.depth - near * dt > 0.0) { t.bias = t.bias.max(-near * t.bounce); t.cfm = 0.0; }
            for k in 0..3 { if t.lam[k] != 0.0 { let r = t.row + k; let (s, e) = span[r]; for i in s..e { v[i] += inv[r * nn + i] * t.lam[k]; } } }
        }
        // Something heavy resting on something light passes its weight down slowly, so it's given longer to.
        let heft: Vec<f64> = self.trees.iter().enumerate().map(|(i, _)| self.bodies.iter().filter(|b| b.tree == i).map(|b| b.mass).sum()).collect(); let steep = ts.iter().filter(|t| t.b >= 0 && t.n.z.abs() > 0.5).map(|t| { let (a, b) = (self.bodies[t.a].tree, self.bodies[t.b as usize].tree); let (top, low) = if t.n.z > 0.0 { (a, b) } else { (b, a) }; if self.bodies[self.trees[top].root].kind == Kind::Free { heft[top] / heft[low] } else { 1.0 } }).fold(1.0, f64::max);
        let least = self.env.iters; let tries = if steep > 30.0 && steep.is_finite() { least + (steep * 4.0).min(4000.0) as usize } else { least };
        for go in 0..tries { let mut most = 0.0f64;
            for r in 0..plain { let (s, e) = span[r]; if e <= s { continue; } let l = &mut lines[r];
                let rel = dot(&jac[r * nn + s..r * nn + e], &v[s..e]); let new = (l.lam + (l.goal - rel - l.cfm * l.lam) / (l.w + l.cfm)).clamp(l.lo, l.hi); let d = new - l.lam; l.lam = new; if d != 0.0 { for i in s..e { v[i] += inv[r * nn + i] * d; } } }
            for t in &mut ts {
                let r = t.row; let (s, e) = span[r]; if e <= s { continue; }
                let rel = dot(&jac[r * nn + s..r * nn + e], &v[s..e]); let new = (t.lam[0] + (t.bias - rel - t.cfm * t.lam[0]) / (t.w[0] + t.cfm)).max(0.0); let d = new - t.lam[0]; t.lam[0] = new; most = most.max(d.abs() * t.w[0]); if d != 0.0 { for i in s..e { v[i] += inv[r * nn + i] * d; } }
                let soft = if t.slip > 0.0 { t.slip / t.lam[0].max(1e-9) } else { 0.0 };
                let mut want = [0.0; 2];
                for k in 0..2 { let r = t.row + 1 + k; let (s, e) = span[r]; let rel = (if e > s { dot(&jac[r * nn + s..r * nn + e], &v[s..e]) } else { 0.0 }) - t.belt.dot(t.t[k]); want[k] = t.lam[1 + k] - (rel + soft * t.lam[1 + k]) / (t.w[1 + k] + soft); }
                let (size, cap) = ((want[0] * want[0] + want[1] * want[1]).sqrt(), t.mu * t.lam[0]); let k = if size > cap { cap / size.max(1e-12) } else { 1.0 }; let k = if t.fair && size > cap { share(want, [t.w[1] + soft, t.w[2] + soft], cap) } else { [k; 2] };
                for i in 0..2 { let new = want[i] * k[i]; let d = new - t.lam[1 + i]; t.lam[1 + i] = new; if d != 0.0 { let r = t.row + 1 + i; let (s, e) = span[r]; for j in s..e { v[j] += inv[r * nn + j] * d; } } }
            }
            if go + 1 >= least && most < 1e-7 { break; }
        }
        self.memo.clear();
        for t in &ts { self.memo.push((t.key, t.lam)); let load = t.lam[0] / dt; if t.from.0 == 0 { self.probes[t.from.1].load += load; } else { self.wheels[t.from.1].load += load; } }
        for d in &mut self.drives { d.force = 0.0; }
        for (di, r, sign) in drive_rows { let l = &lines[r]; let d = &mut self.drives[di]; d.force += sign * l.lam / dt;
            // At its limit something gives: a belt jumps a tooth, or whatever holds by rubbing slides until it can hold again.
            if d.max > 0.0 && l.lam >= l.hi * (1.0 - 1e-9) || l.lo < 0.0 && l.lam <= l.lo * (1.0 - 1e-9) { let way = -sign * l.lam.signum(); let e = d.of.iter().map(|&(b, q)| q * (self.q[self.bodies[b].qi] + dt * self.v[self.bodies[b].vi])).sum::<f64>() - d.at; let keep = d.slack / 2.0 + if d.k > 0.0 { d.max / d.k } else { 0.0 };
                /* It rides up one side of the tooth and is over once it's past halfway to the next. */ if d.tooth > 0.0 { if e * way > keep + d.tooth / 2.0 { d.at += way * d.tooth; d.slips += way; } } else if e * way > keep { d.slips += e * way - keep; d.at += way * (e * way - keep); } } }
        if self.feel { self.felt.clear(); for (i, b) in self.bodies.iter().enumerate() { if b.fx != V3::ZERO || b.mx != V3::ZERO { let o = self.trees[b.tree].o; self.felt.push(Felt { body: i, kind: 5, id: 0, x: b.p, f: b.fx, m: b.mx - (b.p - o).cross(b.fx) }); } } }
        let push = |felt: &mut Vec<Felt>, body: i32, kind: u8, id: usize, x: V3, f: V3, m: V3| if body >= 0 { felt.push(Felt { body: body as usize, kind, id, x, f, m }) };
        for (ci, r, at) in cord_rows { let c = &mut self.cords[ci]; let t = lines[r].lam / dt; c.pull = t; for i in 0..at.len() - 1 { let d = at[i + 1] - at[i]; let n = d.norm(); if n > 1e-9 && self.feel { let u = d * (t / n); push(&mut self.felt, c.at[i].0, 4, ci, at[i], u, V3::ZERO); push(&mut self.felt, c.at[i + 1].0, 4, ci, at[i + 1], -u, V3::ZERO); } }
            if let Some((way, mu)) = c.pin { let d = if c.at[0].0 >= 0 { self.bodies[c.at[0].0 as usize].r * way } else { way }; let u = (at[1] - at[0]).unit(); let along = u.dot(d); if t > 1e-9 && along > mu * (u - d * along).norm() { c.on = false; } } }
        for (wi, r) in weld_rows { let w = &mut self.welds[wi]; let g = |k: usize| lines[r + k].lam / dt; let f = v3(g(0), g(1), g(2)); w.force = f.norm(); if self.feel { let m = if w.stiff_turn { v3(g(3), g(4), g(5)) } else { V3::ZERO }; let (xa, xb) = (self.bodies[w.a].world(w.pa), self.bodies[w.b].world(w.pb)); push(&mut self.felt, w.a as i32, 3, wi, xa, f, m); push(&mut self.felt, w.b as i32, 3, wi, xb, -f, -m); } }
        if self.feel { for (i, t) in ts.iter().enumerate() { let f = (t.n * t.lam[0] + t.t[0] * t.lam[1] + t.t[1] * t.lam[2]) * (1.0 / dt); if f != V3::ZERO { push(&mut self.felt, t.a as i32, 2, i, t.x, f, V3::ZERO); push(&mut self.felt, t.b, 2, i, t.x, -f, V3::ZERO); } } self.reactions(dt, v0); }
        self.jac = jac; self.inv = inv;
    }

    /// What each joint passes on, found from how everything really speeded up in this step: the pushes on whatever hangs off a joint, and the weight and swing of it, have to add up to what the joint gives.
    fn reactions(&mut self, dt: f64, v0: &[f64]) {
        let n = self.bodies.len(); let mut r: Vec<Rush> = vec![Rush::default(); n]; let mut o = vec![V3::ZERO; n]; let mut sum = vec![(V3::ZERO, V3::ZERO); n];
        for i in 0..n {
            let b = &self.bodies[i]; let rate = |k: usize| (self.v[b.vi + k] - v0[b.vi + k]) / dt; let (rp, ap, pp) = if b.parent >= 0 { let k = b.parent as usize; (r[k], o[k], self.bodies[k].p) } else { (Rush::default(), V3::ZERO, V3::ZERO) };
            let x = b.p - pp; let base = ap + rp.dw.cross(x) + rp.w.cross(rp.w.cross(x));
            let (a, w, dw) = match b.kind { Kind::Fixed => (base, rp.w, rp.dw), Kind::Free => (v3(rate(0), rate(1), rate(2)), b.w, v3(rate(3), rate(4), rate(5))), Kind::Hinge => (base, b.w, rp.dw + b.a * rate(0) + rp.w.cross(b.a) * v0[b.vi]), Kind::Slide => (base + rp.w.cross(b.a) * (2.0 * v0[b.vi]) + b.a * rate(0), rp.w, rp.dw) };
            let d = b.c - b.p; let ac = a + dw.cross(d) + w.cross(w.cross(d)); o[i] = a; r[i] = Rush { a: ac, w, dw }; let io = b.r * b.inertia * b.r.t(); let f = (ac + V3::Z * self.env.g) * b.mass; sum[i] = (f, io * dw + w.cross(io * w) + d.cross(f));
        }
        for q in &self.felt { let b = &self.bodies[q.body]; let s = &mut sum[q.body]; s.0 = s.0 - q.f; s.1 = s.1 - q.m - (q.x - b.p).cross(q.f); }
        for i in (0..n).rev() { let (f, m) = sum[i]; let b = &self.bodies[i]; self.felt.push(Felt { body: i, kind: 0, id: i, x: b.p, f, m }); if b.parent >= 0 { let p = b.parent as usize; let x = b.p - self.bodies[p].p; sum[p].0 += f; sum[p].1 += m + x.cross(f); self.felt.push(Felt { body: p, kind: 1, id: i, x: b.p, f: -f, m: -m }); } }
        self.rush = r;
    }

    pub fn step(&mut self, dt: f64) {
        self.pose(); self.outside(dt); let v0 = self.v.clone(); self.dynamics(dt); self.contacts(dt, &v0);
        for m in &mut self.motors { if m.held || m.mode == 0 { continue; } let b = &self.bodies[m.body]; let v = self.v[b.vi]; if m.mode == 3 { let (pull, stiff) = steps(m, self.q[b.qi], v0[b.vi]); m.out = pull - (stiff.max(0.0) * dt + m.kd) * v; continue; } m.out = (if m.mode == 1 { m.kp * (m.target - self.q[b.qi]) - (m.kp * dt + m.kd) * v } else { m.kd * (m.target - v) }).clamp(-m.max, m.max); }
        for b in &self.bodies {
            match b.kind {
                Kind::Fixed => {}
                Kind::Free => { for k in 0..3 { self.q[b.qi + k] += dt * self.v[b.vi + k]; } let q = Quat { w: self.q[b.qi + 3], x: self.q[b.qi + 4], y: self.q[b.qi + 5], z: self.q[b.qi + 6] }.spun(V3::from(&self.v[b.vi + 3..]), dt); self.q[b.qi + 3] = q.w; self.q[b.qi + 4] = q.x; self.q[b.qi + 5] = q.y; self.q[b.qi + 6] = q.z; }
                _ => self.q[b.qi] += dt * self.v[b.vi],
            }
        }
        self.t += dt;
    }

    /// Distance along `d` from `o` to the first solid thing, ignoring the tree of body `skip`. Also what it hit (-1 ground, -2 nothing).
    pub fn ray(&self, o: V3, d: V3, max: f64, skip: i32) -> (f64, i32) {
        let mut best = (max, -2);
        let tree = if skip >= 0 { self.bodies[skip as usize].tree as i32 } else { -1 };
        if self.env.ground {
            if self.field.is_none() { if d.z < -1e-9 { let t = -o.z / d.z; if t >= 0.0 && t < best.0 { best = (t, -1); } } }
            else { let step = self.field.as_ref().unwrap().dx * 0.5; let mut t = 0.0; let mut last = 0.0; while t < best.0 { let x = o + d * t; if x.z < self.ground_at(x.x, x.y).0 { let (mut a, mut b) = (last, t); for _ in 0..12 { let m = 0.5 * (a + b); let x = o + d * m; if x.z < self.ground_at(x.x, x.y).0 { b = m } else { a = m } } best = (b, -1); break; } last = t; t += step; } }
        }
        for (j, s) in self.solids.iter().enumerate() {
            if !s.on || (s.body >= 0 && self.bodies[s.body as usize].tree as i32 == tree) { continue; }
            let (p, r) = if s.body >= 0 { let b = &self.bodies[s.body as usize]; (b.world(s.p), b.r * s.r) } else { (s.p, s.r) };
            let (lo, ld) = (r.inv(o - p), r.inv(d));
            let hit = match s.form {
                Form::Ball(rad) => { let b = lo.dot(ld); let c = lo.dot(lo) - rad * rad; let h = b * b - c; if h < 0.0 { None } else { let t = -b - h.sqrt(); if t >= 0.0 { Some(t) } else { None } } }
                Form::Box(h) => { let (mut t0, mut t1) = (0.0f64, best.0); let mut ok = true; for k in 0..3 { let (a, b) = (lo.at(k), ld.at(k)); if b.abs() < 1e-12 { if a.abs() > h.at(k) { ok = false; } } else { let (x, y) = ((-h.at(k) - a) / b, (h.at(k) - a) / b); t0 = t0.max(x.min(y)); t1 = t1.min(x.max(y)); } } if ok && t0 <= t1 && t0 > 0.0 { Some(t0) } else { None } }
                Form::Rod(rad, half) => { let a = ld.x * ld.x + ld.y * ld.y; let b = lo.x * ld.x + lo.y * ld.y; let c = lo.x * lo.x + lo.y * lo.y - rad * rad; let mut r: Option<f64> = None; if a > 1e-12 { let h = b * b - a * c; if h >= 0.0 { let t = (-b - h.sqrt()) / a; if t >= 0.0 && (lo.z + ld.z * t).abs() <= half { r = Some(t); } } } if ld.z.abs() > 1e-9 { let t = (half * -ld.z.signum() - lo.z) / ld.z; let (x, y) = (lo.x + ld.x * t, lo.y + ld.y * t); if t >= 0.0 && x * x + y * y <= rad * rad && r.map_or(true, |q| t < q) { r = Some(t); } } r }
            };
            if let Some(t) = hit { if t < best.0 { best = (t, j as i32); } }
        }
        best
    }
    pub fn mass(&self, tree: usize) -> f64 { self.bodies.iter().filter(|b| b.tree == tree).map(|b| b.mass).sum() }
    pub fn com(&self, tree: usize) -> V3 { let mut s = V3::ZERO; for b in self.bodies.iter().filter(|b| b.tree == tree) { s += b.c * b.mass; } s * (1.0 / self.mass(tree)) }
    /// Moving and stored energy of everything, for tests.
    pub fn energy(&self) -> f64 { self.bodies.iter().map(|b| { let v = b.vel(b.c); let w = b.r.inv(b.w); 0.5 * b.mass * v.dot(v) + 0.5 * w.dot(b.inertia * w) + b.mass * self.env.g * b.c.z }).sum() }
    /// Total momentum and spin about the world origin, for tests.
    pub fn momentum(&self) -> (V3, V3) { let (mut p, mut l) = (V3::ZERO, V3::ZERO); for b in &self.bodies { let v = b.vel(b.c) * b.mass; p += v; l += b.c.cross(v) + b.r * (b.inertia * b.r.inv(b.w)); } (p, l) }
}
impl Rotor {
    pub fn ct_at(&self, j: f64) -> f64 { let k = ((j - self.j0) / self.dj).clamp(0.0, self.ct.len() as f64 - 1.001); let i = k as usize; self.ct[i] + (self.ct[i + 1] - self.ct[i]) * (k - i as f64) }
}

/// Lift and drag of a slice at any angle. Attached flow up to the stall, a flat plate well past it.
pub fn polar(alpha: f64, a: f64, cla: f64, clmax: f64, cd0: f64, ind: f64) -> (f64, f64) { polar_soft(alpha, a, cla, clmax, cd0, ind, 0.14) }
/// The same, letting go of the flow over `soft` radians past the stall.
pub fn polar_soft(alpha: f64, a: f64, cla: f64, clmax: f64, cd0: f64, ind: f64, soft: f64) -> (f64, f64) {
    let stall = clmax / cla; let k = ((a.abs() - stall) / soft).clamp(0.0, 1.0); let k = k * k * (3.0 - 2.0 * k);
    let back = (alpha.abs() - std::f64::consts::FRAC_PI_2).max(0.0); // blowing from behind: no attached flow at all
    let k = if back > 0.0 { 1.0 } else { k };
    let att = (cla * a).clamp(-clmax, clmax); let sep = 1.05 * (2.0 * alpha).sin();
    let cl = att * (1.0 - k) + sep * k;
    (cl, (cd0 + ind * att * att) * (1.0 - k) + (cd0 + 1.9 * alpha.sin().powi(2)) * k)
}
/// What a motor can give at this speed. It can always brake at full strength.
pub fn limit(want: f64, v: f64, max: f64, w0: f64) -> f64 {
    let push = if w0 > 0.0 && want * v > 0.0 { max * (1.0 - v.abs() / w0).clamp(0.0, 1.0) } else { max };
    want.clamp(-push, push)
}
/// Rubbing can only do so much, and has to share it between two directions. How much of each it does, when both together are more than `cap`.
/// Where it takes a lot of push to stop a little movement, that push is better spent the other way: this is the share that leaves the least movement (one number, found by Newton's method).
fn share(want: [f64; 2], w: [f64; 2], cap: f64) -> [f64; 2] {
    if cap <= 0.0 { return [0.0; 2]; } let mut m = 0.0; for _ in 0..30 { let k = [w[0] / (w[0] + m), w[1] / (w[1] + m)]; let a = [want[0] * k[0], want[1] * k[1]]; let n = (a[0] * a[0] + a[1] * a[1]).sqrt(); if n <= cap * (1.0 + 1e-9) { break; } let fall = (a[0] * a[0] / (w[0] + m) + a[1] * a[1] / (w[1] + m)) / n; m += (n / cap - 1.0) * n / fall; }
    [w[0] / (w[0] + m), w[1] / (w[1] + m)]
}
/// What a motor that counts steps pulls with now, and how much less for each radian further on.
fn steps(m: &Motor, q: f64, v: f64) -> (f64, f64) { let t = if m.w0 > 0.0 && v.abs() > m.w0 { m.max * m.w0 / v.abs() } else { m.max }; let off = (m.target - q) * m.kp; (t * off.sin(), t * m.kp * off.cos()) }
/// Slower than this, a joint with friction in it sticks, rad/s or m/s.
const STICK: f64 = 0.02;
/// Adds the row that turns joint speeds into speed along `d` at `x` (or spin about `d`).
fn row(bodies: &[Body], body: usize, x: V3, d: V3, sign: f64, spin: bool, out: &mut [f64]) {
    let mut i = body as i32;
    while i >= 0 {
        let b = &bodies[i as usize];
        match b.kind {
            Kind::Fixed => {}
            Kind::Free => { if spin { for k in 0..3 { out[b.vi + 3 + k] += sign * d.at(k); } } else { let m = (x - b.p).cross(d); for k in 0..3 { out[b.vi + k] += sign * d.at(k); out[b.vi + 3 + k] += sign * m.at(k); } } }
            Kind::Hinge => out[b.vi] += sign * if spin { b.a.dot(d) } else { b.a.dot((x - b.p).cross(d)) },
            Kind::Slide => if !spin { out[b.vi] += sign * b.a.dot(d) },
        }
        i = b.parent;
    }
}
/// Solves a small full set of sums in place, swapping rows as it goes. False if they have no answer.
fn level(a: &mut [f64], x: &mut [f64], n: usize) -> bool {
    for k in 0..n { let p = (k..n).max_by(|&i, &j| a[i * n + k].abs().total_cmp(&a[j * n + k].abs())).unwrap(); if !(a[p * n + k].abs() > 1e-300) { return false; } if p != k { for j in k..n { a.swap(k * n + j, p * n + j); } x.swap(k, p); }
        for i in k + 1..n { let f = a[i * n + k] / a[k * n + k]; if f != 0.0 { for j in k..n { a[i * n + j] -= f * a[k * n + j]; } x[i] -= f * x[k]; } } }
    for i in (0..n).rev() { let mut t = x[i]; for j in i + 1..n { t -= a[i * n + j] * x[j]; } x[i] = t / a[i * n + i]; } true
}
fn chol(m: &[f64], l: &mut [f64], soft: &[f64], dt: f64, n: usize, s: usize, e: usize) {
    for i in s..e {
        for j in s..=i {
            let mut x = m[i * n + j]; if i == j { x += dt * soft[i]; }
            let (a, b) = (&l[i * n + s..i * n + j], &l[j * n + s..j * n + j]); for k in 0..a.len() { x -= a[k] * b[k]; }
            l[i * n + j] = if i == j { x.max(1e-14).sqrt() } else { x / l[j * n + j] };
        }
    }
}
fn solve(l: &[f64], x: &mut [f64], n: usize, s: usize, e: usize) {
    for i in s..e { let mut t = x[i]; for k in s..i { t -= l[i * n + k] * x[k]; } x[i] = t / l[i * n + i]; }
    for i in (s..e).rev() { let mut t = x[i]; for k in i + 1..e { t -= l[k * n + i] * x[k]; } x[i] = t / l[i * n + i]; }
}
