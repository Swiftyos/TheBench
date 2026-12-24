//! Wings by vortex lattice, propellers by blade elements, small turbines by their heat cycle.
use crate::math::*;
const PI: f64 = std::f64::consts::PI;

/// One flat, tapered piece of wing or tail. `lead` points are the front edge at the inner and outer end. x points forward, so chords run toward -x.
#[derive(Clone, Copy, Debug)]
pub struct Patch { pub lead: [V3; 2], pub chord: [f64; 2], pub twist: [f64; 2], pub ns: usize, pub nc: usize, pub flap: f64, pub channel: i32, pub mirror: f64, /** The outer end is a free tip. */ pub tip: bool }
#[derive(Clone, Debug)]
struct Horse { a: V3, b: V3, mid: V3, at: V3, n: V3, flap: bool, channel: i32, mirror: f64, area: f64, patch: usize, strip: usize, /** Which joined-up surface it's on, and the widest strip there. */ body: usize, wide: f64 }
/// How far to spread the wake of one strip where another meets it. Nothing on the same surface, whose strips line up, nor where one stands up across the other, like a fin on a tail.
fn core(a: (usize, f64, V3), b: (usize, f64, V3)) -> f64 { if a.0 == b.0 || a.2.dot(b.2).abs() < 0.7 { 0.0 } else { SPREAD * a.1.max(b.1) } }
const SPREAD: f64 = 0.5;
pub struct Lattice { v: Vec<Horse>, lu: Vec<f64>, piv: Vec<usize>, pub area: f64, wing: usize }
/// Force and moment (about the given point) per unit of dynamic pressure, plus lift carried by each strip.
#[derive(Clone, Debug, Default)]
pub struct Air { pub f: V3, pub m: V3, pub drag: f64, pub strips: Vec<(usize, V3, f64, f64)> }

/// Speed made at `p` by a unit vortex from `a` to `b`.
fn seg(p: V3, a: V3, b: V3) -> V3 { let (r1, r2) = (p - a, p - b); let c = r1.cross(r2); let (n1, n2) = (r1.norm(), r2.norm()); let d = n1 * n2 * (n1 * n2 + r1.dot(r2)); if d.abs() < 1e-12 || c.dot(c) < 1e-14 { V3::ZERO } else { c * ((n1 + n2) / (4.0 * PI * d)) } }
/// The same for one that runs from `a` to far behind.
fn tail(p: V3, a: V3, d: V3) -> V3 { let r = p - a; let n = r.norm(); let c = d.cross(r); let k = n * (n - r.dot(d)); if k < 1e-12 || c.dot(c) < 1e-14 { V3::ZERO } else { c * (1.0 / (4.0 * PI * k)) } }
/// The same with its middle spread over `core`. What leaves a wing is a sheet, and only the sums cut it into threads, so nothing behind should feel one thread more than its neighbours.
fn thick(p: V3, a: V3, d: V3, core: f64) -> V3 { let r = p - a; let n = r.norm(); let c = d.cross(r); if n < 1e-9 { V3::ZERO } else { c * ((n + r.dot(d)) / (4.0 * PI * n * (c.dot(c) + core * core))) } }
fn horse(p: V3, h: &Horse, back: V3, core: f64) -> V3 { seg(p, h.a, h.b) + if core > 0.0 { thick(p, h.b, back, core) - thick(p, h.a, back, core) } else { tail(p, h.b, back) - tail(p, h.a, back) } }

impl Lattice {
    /// `wing` patches count as the main wing for the reference area.
    pub fn new(ps: &[Patch], wing: usize) -> Result<Lattice, String> {
        let mut v: Vec<Horse> = vec![]; let mut strip = 0;
        // Pieces that share a corner are one surface.
        let mut body: Vec<usize> = (0..ps.len()).collect(); for i in 0..ps.len() { for j in 0..i { if ps[i].lead.iter().any(|a| ps[j].lead.iter().any(|b| (*a - *b).norm() < 1e-6)) { let (a, b) = (body[i], body[j]); if a != b { for x in &mut body { if *x == a { *x = b; } } } } } }
        for (pi, p) in ps.iter().enumerate() {
            let sp = p.lead[1] - p.lead[0]; let up = { let s = v3(0.0, sp.y, sp.z).unit(); let s = if s.y < 0.0 || (s.y == 0.0 && s.z < 0.0) { -s } else { s }; v3(0.0, -s.z, s.y) };
            for i in 0..p.ns {
                // Closer spacing toward the tips, where lift falls away quickly.
                let e = |i: f64| if p.tip { (PI / 2.0 * i / p.ns as f64).sin() } else { i / p.ns as f64 }; let (e0, e1, em) = (e(i as f64), e(i as f64 + 1.0), e(i as f64 + 0.5));
                let at = |e: f64, c: f64| p.lead[0] + sp * e - V3::X * ((p.chord[0] + (p.chord[1] - p.chord[0]) * e) * c); let tw = p.twist[0] + (p.twist[1] - p.twist[0]) * em; let n = up * tw.cos() - V3::X * tw.sin(); // front edge up leans the surface back
                for j in 0..p.nc { let (c0, c1) = (j as f64 / p.nc as f64, (j + 1) as f64 / p.nc as f64); let q = c0 + (c1 - c0) * 0.25; let (mut a, mut b) = (at(e0, q), at(e1, q)); if (b - a).cross(V3::X).dot(up) > 0.0 { std::mem::swap(&mut a, &mut b); }
                    let width = v3(0.0, sp.y, sp.z).norm() * (e1 - e0); let ch = p.chord[0] + (p.chord[1] - p.chord[0]) * em;
                    v.push(Horse { a, b, mid: at(em, q), at: at(em, c0 + (c1 - c0) * 0.75), n: n.unit(), flap: c0 >= 1.0 - p.flap - 1e-9, channel: p.channel, mirror: p.mirror, area: width * ch * (c1 - c0), patch: pi, strip, body: body[pi], wide: width }); }
                strip += 1;
            }
        }
        let widest: Vec<f64> = (0..ps.len()).map(|b| v.iter().filter(|h| h.body == b).map(|h| h.wide).fold(0.0, f64::max)).collect(); for h in &mut v { h.wide = widest[h.body]; }
        let n = v.len(); let back = -V3::X; let mut lu: Vec<f64> = vec![0.0; n * n]; for i in 0..n { for j in 0..n { lu[i * n + j] = horse(v[i].at, &v[j], back, core((v[i].body, v[i].wide, v[i].n), (v[j].body, v[j].wide, v[j].n))).dot(v[i].n); } }
        let mut piv: Vec<usize> = (0..n).collect();
        for k in 0..n { let p = (k..n).max_by(|&a, &b| lu[a * n + k].abs().total_cmp(&lu[b * n + k].abs())).unwrap(); if lu[p * n + k].abs() < 1e-12 { return Err("two wings lie on top of each other".into()); } if p != k { for j in 0..n { lu.swap(k * n + j, p * n + j); } piv.swap(k, p); }
            for i in k + 1..n { let f = lu[i * n + k] / lu[k * n + k]; if f == 0.0 { continue; } lu[i * n + k] = f; let (a, b) = lu.split_at_mut(i * n); let (row, src) = (&mut b[k + 1..n], &a[k * n + k + 1..k * n + n]); for j in 0..row.len() { row[j] -= f * src[j]; } } }
        let area = v.iter().filter(|h| h.patch < wing).map(|h| h.area).sum(); Ok(Lattice { v, lu, piv, area, wing })
    }
    /// Flow at `alpha`, `beta`, spinning at `rate` (rad per metre flown: divide by speed), with controls in radians.
    pub fn fly(&self, alpha: f64, beta: f64, rate: V3, ctrl: &[f64], about: V3) -> Air {
        let n = self.v.len(); let wind = v3(-alpha.cos() * beta.cos(), -beta.sin(), alpha.sin() * beta.cos()); let local = |p: V3| wind - rate.cross(p - about);
        let mut x: Vec<f64> = self.piv.iter().map(|&i| { let h = &self.v[i]; let c = if h.flap && h.channel >= 0 { ctrl.get(h.channel as usize).copied().unwrap_or(0.0) * h.mirror } else { 0.0 }; let nn = if c != 0.0 { (h.n - V3::X * c.sin()).unit() } else { h.n }; -local(h.at).dot(nn) }).collect();
        for i in 0..n { let mut t = x[i]; for j in 0..i { t -= self.lu[i * n + j] * x[j]; } x[i] = t; } for i in (0..n).rev() { let mut t = x[i]; for j in i + 1..n { t -= self.lu[i * n + j] * x[j]; } x[i] = t / self.lu[i * n + i]; }
        let back = -V3::X; let mut a = Air::default(); let strips = self.v.last().map_or(0, |h| h.strip + 1); a.strips = vec![(0, V3::ZERO, 0.0, 0.0); strips]; let mut gam = vec![0.0; strips]; let mut ends = vec![(V3::ZERO, V3::ZERO); strips]; let mut centre = vec![V3::ZERO; strips]; let mut kin = vec![(0, 0.0, V3::ZERO); strips];
        for (i, h) in self.v.iter().enumerate() {
            let mid = (h.a + h.b) * 0.5; let mut u = local(mid); for (j, g) in x.iter().enumerate() { if i != j { u += horse(mid, &self.v[j], back, core((h.body, h.wide, h.n), (self.v[j].body, self.v[j].wide, self.v[j].n))) * *g; } else { u += (tail(mid, h.b, back) - tail(mid, h.a, back)) * *g; } }
            let f = u.cross(h.b - h.a) * (2.0 * x[i]); a.f += f; a.m += (mid - about).cross(f); let s = &mut a.strips[h.strip]; s.0 = h.patch; s.1 = mid; s.2 += h.area; s.3 += f.dot(h.n); gam[h.strip] += x[i]; ends[h.strip] = (h.a, h.b); centre[h.strip] = h.mid; kin[h.strip] = (h.body, h.wide, h.n);
        }
        // Drag due to lift, read far behind the aircraft where it is cleanest.
        let flat = |p: V3| v3(0.0, p.y, p.z); let two = |p: V3, q: V3, c: f64| { let r = flat(p - q); V3::X.cross(r) * (-1.0 / (2.0 * PI * (r.dot(r) + c * c).max(1e-10))) };
        for i in 0..strips { let (p, q) = ends[i]; let mid = centre[i]; let mut w = V3::ZERO; for j in 0..strips { let c = core(kin[i], kin[j]); w += (two(mid, ends[j].1, c) - two(mid, ends[j].0, c)) * gam[j]; } let l = flat(q - p); a.drag += w.dot(V3::X.cross(l)) * gam[i] * -1.0; }
        a.drag = a.drag.abs(); a
    }
    /// Lift slope per radian, neutral point (x), and drag-due-to-lift factor k in CD = CD0 + k CL2.
    pub fn summary(&self, about: V3) -> (f64, f64, f64) { let z = V3::ZERO; let (a, b) = (self.fly(0.0, 0.0, z, &[], about), self.fly(0.05, 0.0, z, &[], about)); let (l0, l1) = (a.f.z / self.area, (b.f.z * 0.05f64.cos() + b.f.x * 0.05f64.sin()) / self.area); let cla = (l1 - l0) / 0.05; let np = about.x - (b.m.y - a.m.y) / (b.f.z - a.f.z); let (c, d) = (self.fly(0.1, 0.0, z, &[], about), self.fly(-0.1, 0.0, z, &[], about)); let lc = (c.f.z - d.f.z) / 2.0 / self.area; let _ = self.wing; (cla, np, (c.drag + d.drag) / 2.0 / self.area / (lc * lc)) }
}

/// Friction of a surface, laminar at first and turbulent later on.
pub fn skin(re: f64) -> f64 { let re = re.max(1e3); let lam = 1.328 / re.sqrt(); if re < 2e5 { lam } else { let t = 0.455 / re.log10().powf(2.58); (t - 1050.0 / re).max(lam) } }
/// Most lift a slice can make before it stalls. Small slow wings give up sooner. A fair curve through published small-scale tests.
pub fn best_lift(re: f64, camber: f64) -> f64 { (0.72 + 0.16 * ((re.clamp(2e4, 2e6) / 1e5).log10() + 0.7)).clamp(0.6, 1.2) + camber * 9.0 }

/// Propeller blades: how far out (share of radius), chord (share of radius) and angle (radians) at each station.
#[derive(Clone, Debug)]
pub struct Prop { pub d: f64, pub blades: f64, pub at: Vec<[f64; 3]>, pub foil: Foil }
/// What sort of blade it is.
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Make { Electric, Slow, Sport, Small }
/// How a thin blade section behaves at a Reynolds number of 100,000. `bare`: how far below its chord line it makes no lift, radians. `slope`, `small`: lift for each radian, and how that fades on tiny blades.
/// `top`, `grow`: most lift, and how much more it gets for ten times the Reynolds number. `rub`, `fade`: least drag, and how fast that falls with Reynolds number. `best`, `bend`: the lift where drag is least, and how it climbs either side.
/// `soft`: how gently the stall sets in, radians.
#[derive(Clone, Copy, Debug)]
pub struct Foil { pub bare: f64, pub slope: f64, pub small: f64, pub top: f64, pub grow: f64, pub rub: f64, pub fade: f64, pub best: f64, pub bend: f64, pub soft: f64 }
#[derive(Clone, Copy, Debug, Default)]
pub struct Spin { pub ct: f64, pub cq: f64, pub cp: f64, pub thrust: f64, pub torque: f64 }
/// What every blade of one make has in common. Angles in degrees. `lean` and `wash`: twist that comes with more pitch, and towards the tip.
/// `chord` and `off` are the average blade UIUC measured, from 15% to 100% of the radius: chord as a share of the radius, and how far the angle stands off the one the printed pitch would give.
struct Kin { bare: f64, lean: f64, wash: f64, top: f64, grow: f64, rub: f64, fade: f64, best: f64, chord: [f64; 18], off: [f64; 18] }
/// Slow flyers: wide, well curved blades for big slow aircraft and multicopters.
const SLOW: Kin = Kin { bare: 6.1941, lean: 1.0019, wash: -0.2362, top: 1.6435, grow: 0.8127, rub: 0.0242, fade: 0.2294, best: 0.6309,
    chord: [0.115, 0.134, 0.157, 0.1771, 0.1941, 0.2079, 0.218, 0.2246, 0.2273, 0.2264, 0.2211, 0.2124, 0.1996, 0.1821, 0.161, 0.135, 0.0939, 0.0514], off: [-19.0, -9.68, -4.7, -1.95, -0.43, 0.21, 0.22, 0.04, -0.2, -0.4, -0.58, -0.8, -1.01, -1.25, -1.53, -1.91, -2.42, -2.98] };
/// Sport: thick, strong blades made for engines.
const SPORT: Kin = Kin { bare: 2.3294, lean: 0.6626, wash: -2.3359, top: 1.5177, grow: 0.316, rub: 0.016, fade: 1.0985, best: 0.3697,
    chord: [0.1635, 0.1595, 0.1584, 0.1563, 0.1553, 0.1563, 0.1586, 0.1609, 0.1626, 0.163, 0.1614, 0.1564, 0.1477, 0.1339, 0.1153, 0.0901, 0.0566, 0.0161], off: [-19.73, -7.57, 0.4, 3.32, 4.05, 3.99, 3.59, 3.21, 2.92, 2.7, 2.49, 2.31, 2.13, 1.83, 1.58, 1.25, 0.59, -0.94] };
/// Thin electric: thin blades made for electric motors.
const ELECTRIC: Kin = Kin { bare: 2.0216, lean: -2.2072, wash: 0.9147, top: 1.31, grow: 0.0068, rub: 0.0089, fade: 1.1889, best: 0.5054,
    chord: [0.135, 0.1488, 0.173, 0.1905, 0.1995, 0.2038, 0.2028, 0.1978, 0.1895, 0.178, 0.1645, 0.1492, 0.133, 0.1165, 0.1003, 0.0853, 0.0648, 0.0438], off: [-16.72, -3.08, 1.18, 1.44, 1.18, 0.85, 0.78, 0.75, 0.72, 0.77, 0.8, 0.82, 0.84, 0.88, 0.76, 0.63, 0.16, -0.39] };
/// Small: 4 to 5 inches, for little drones. They differ from one another far more than the others do.
const SMALL: Kin = Kin { bare: 0.9694, lean: 1.4524, wash: 0.0392, top: 1.2951, grow: 0.0839, rub: 0.0347, fade: 0.4504, best: 0.359,
    chord: [0.1626, 0.1572, 0.1651, 0.1722, 0.1776, 0.1824, 0.1862, 0.1881, 0.1871, 0.1844, 0.1798, 0.173, 0.1648, 0.155, 0.1429, 0.1294, 0.1034, 0.0184], off: [-13.71, -5.2, -1.23, 0.39, 1.3, 1.83, 2.17, 2.42, 2.57, 2.63, 2.62, 2.64, 2.64, 2.56, 2.33, 1.87, 0.33, -2.12] };
/// Two propellers with like labels aren't made alike, so each one UIUC ran has its own: how much more its blades are twisted, in degrees, and how much wider and draggier they are (as logarithms).
/// The label's inches come first. All of it is fitted to 36 propellers with two, three and four blades, from 4 to 21 inches (tests/data/uiuc_apc.txt, by examples/fit_props.py).
/// Those come out 2 to 3% out, typically, standing still and flying. One left out of the fit altogether comes out about 5% out in thrust and 7% in power standing still, and about 15% flying:
/// blades really do stray from their labels by about a degree. Small ones stray most: 22% and 25%.
pub const RUN: [(Make, [f64; 5]); 36] = [(Make::Slow, [8.0, 3.8, -0.317, -0.068, 0.156]), (Make::Slow, [9.0, 4.7, -1.468, 0.040, -0.058]), (Make::Sport, [7.0, 6.0, -2.156, -0.067, 0.133]), (Make::Slow, [8.0, 6.0, 0.997, 0.014, 0.121]), (Make::Slow, [9.0, 6.0, 0.927, 0.003, 0.020]), (Make::Slow, [10.0, 4.7, 0.487, -0.020, -0.033]), (Make::Slow, [10.0, 7.0, -1.210, 0.047, -0.051]), (Make::Slow, [11.0, 3.8, -0.174, -0.042, -0.009]), (Make::Slow, [11.0, 4.7, 0.764, -0.021, -0.107]), (Make::Slow, [11.0, 7.0, 0.405, 0.053, -0.025]), (Make::Sport, [8.0, 4.0, -0.157, -0.057, -0.077]), (Make::Sport, [9.0, 6.0, -0.457, 0.051, -0.020]), (Make::Sport, [10.0, 5.0, 0.539, 0.064, -0.047]), (Make::Sport, [10.0, 6.0, 0.267, 0.067, -0.011]), (Make::Sport, [11.0, 5.0, 1.308, 0.030, 0.003]), (Make::Sport, [11.0, 6.0, 0.138, 0.088, 0.012]), (Make::Electric, [8.0, 4.0, 1.582, 0.017, -0.020]), (Make::Electric, [9.0, 6.0, 0.772, 0.062, 0.025]), (Make::Electric, [10.0, 5.0, 1.297, 0.035, 0.092]), (Make::Electric, [10.0, 7.0, 0.724, 0.002, 0.237]), (Make::Electric, [11.0, 7.0, 2.530, -0.096, -0.071]), (Make::Sport, [14.0, 13.0, 3.540, 0.119, 0.055]), (Make::Sport, [9.0, 6.0, -0.472, 0.087, -0.043]), (Make::Electric, [12.0, 6.0, -0.322, 0.113, -0.088]), (Make::Electric, [14.0, 7.0, -0.794, 0.061, -0.087]), (Make::Electric, [14.0, 10.0, -1.583, -0.002, 0.009]), (Make::Electric, [18.0, 8.0, -0.362, 0.056, -0.042]), (Make::Electric, [18.0, 12.0, -2.076, 0.079, 0.004]), (Make::Electric, [21.0, 13.0, -1.826, 0.084, -0.026]), (Make::Small, [4.2, 4.0, 3.065, 0.151, 0.318]), (Make::Small, [4.2, 2.0, 0.652, -0.060, -0.045]), (Make::Small, [5.0, 3.75, 1.675, 0.083, 0.402]), (Make::Small, [5.0, 3.75, -0.493, 0.356, -0.150]), (Make::Small, [5.0, 3.75, -3.038, 0.087, 0.121]), (Make::Small, [5.118, 2.756, -0.123, 0.121, -0.538]), (Make::Small, [5.0, 3.157, -1.734, -0.197, -0.076])];
impl Foil {
    /// The usual section for this make.
    pub fn of(make: Make) -> Foil { let k = match make { Make::Electric => &ELECTRIC, Make::Slow => &SLOW, Make::Sport => &SPORT, Make::Small => &SMALL }; Foil { bare: k.bare.to_radians(), slope: 6.28, small: 0.1423, top: k.top, grow: k.grow, rub: k.rub, fade: k.fade, best: k.best, bend: 0.0785, soft: 0.4 } }
    /// Lift and drag numbers of a slice: its angle to the air, Reynolds number and share of the speed of sound.
    pub fn slice(&self, tilt: f64, re: f64, mach: f64) -> (f64, f64) {
        let re = re.max(5e3) / 1e5; let a = tilt + self.bare; let m = mach.min(0.75);
        // Nothing here was measured much past a Reynolds number of 250,000, so the gains stop there. Fast air lifts more (Prandtl and Glauert).
        let slope = self.slope * re.powf(self.small).clamp(0.4, 1.0) / (1.0 - m * m).sqrt(); let top = (self.top + self.grow * re.min(2.5).log10()).max(0.3); let rub = (self.rub * re.powf(-self.fade)).max(0.0075);
        let k = ((a.abs() - top / slope) / self.soft).clamp(0.0, 1.0); let k = k * k * (3.0 - 2.0 * k); let lift = (slope * a).clamp(-top, top);
        (lift * (1.0 - k) + 1.05 * (2.0 * tilt).sin() * k, (rub + self.bend * (lift - self.best).powi(2)) * (1.0 - k) + (rub + 1.9 * tilt.sin().powi(2)) * k)
    }
}
impl Prop {
    /// A propeller of one make, known only by its label.
    pub fn typical(d: f64, pitch: f64, blades: f64, make: Make) -> Prop { Prop::guess(d, pitch, blades, make, |_| true) }
    /// What the app asks for. Small ones, slow flyers and thin electrics were measured at 4 to 5, 8 to 11 and 8 to 21 inches, so in between it goes smoothly from one sort to the next.
    /// No wide one over 11 inches was measured, and big drones' blades are slim, so those go as thin electric.
    pub fn label(d: f64, pitch: f64, blades: f64, wide: bool) -> Prop {
        let inch = d / 0.0254; let share = |from: f64, to: f64| ((inch / from).ln() / (to / from).ln()).clamp(0.0, 1.0); let of = |m| Prop::typical(d, pitch, blades, m);
        let big = if wide { of(Make::Slow).toward(&of(Make::Electric), share(11.0, 14.0)) } else { of(Make::Electric) }; of(Make::Small).toward(&big, share(5.0, 8.0))
    }
    /// Part of the way from this blade to that one: 0 is all this, 1 is all that.
    fn toward(&self, o: &Prop, k: f64) -> Prop {
        let m = |a: f64, b: f64| a + (b - a) * k; let (f, g) = (&self.foil, &o.foil); Prop { at: self.at.iter().zip(&o.at).map(|(a, b)| [a[0], m(a[1], b[1]), m(a[2], b[2])]).collect(), foil: Foil { bare: m(f.bare, g.bare), slope: m(f.slope, g.slope), small: m(f.small, g.small), top: m(f.top, g.top), grow: m(f.grow, g.grow), rub: m(f.rub, g.rub), fade: m(f.fade, g.fade), best: m(f.best, g.best), bend: m(f.bend, g.bend), soft: m(f.soft, g.soft) }, ..*self }
    }
    /// The same, leaning only on the measured propellers it's shown. That's how to find how well it does on one it hasn't seen.
    pub fn guess(d: f64, pitch: f64, blades: f64, make: Make, shown: impl Fn(usize) -> bool) -> Prop {
        // Near ones count most. One with the very same label counts for nearly everything.
        let (mut own, mut all) = ([0.0; 3], 1.0); let deep = pitch / d;
        for (i, (m, r)) in RUN.iter().enumerate() { if *m != make || !shown(i) { continue; } let near = (-0.5 * ((d / 0.0254 / r[0]).ln() / 0.12).powi(2) - 0.5 * ((deep - r[1] / r[0]) / 0.08).powi(2)).exp(); let w = near / (1.02 - near); all += w; for k in 0..3 { own[k] += w * r[2 + k]; } }
        Prop::trimmed(d, pitch, blades, make, own.map(|x| x / all))
    }
    /// One whose own twist, width and drag are known.
    pub fn trimmed(d: f64, pitch: f64, blades: f64, make: Make, own: [f64; 3]) -> Prop {
        let k = match make { Make::Electric => &ELECTRIC, Make::Slow => &SLOW, Make::Sport => &SPORT, Make::Small => &SMALL }; let lean = k.lean * ((pitch / d).clamp(0.3, 1.0) - 0.6) + own[0]; let foil = Foil { rub: k.rub * own[2].exp(), ..Foil::of(make) };
        Prop { d, blades, foil, at: (0..18).map(|i| { let x = 0.15 + 0.05 * i as f64; [x, k.chord[i] * own[1].exp(), (pitch / (PI * d * x)).atan() + (k.off[i] + lean + k.wash * (x - 0.75)).to_radians()] }).collect() }
    }
    /// Thrust and torque at `n` turns a second, moving forward at `v`.
    pub fn run(&self, n: f64, v: f64, rho: f64) -> Spin {
        let r = self.d / 2.0; let w = 2.0 * PI * n; let ns = 34; let (mut t, mut q) = (0.0, 0.0); let x0 = self.at[0][0]; let k = self.foil;
        let look = |x: f64| { let i = self.at.iter().rposition(|p| p[0] <= x + 1e-12).unwrap_or(0).min(self.at.len() - 2); let (p, q) = (self.at[i], self.at[i + 1]); let k = ((x - p[0]) / (q[0] - p[0])).clamp(0.0, 1.0); (p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k) };
        for i in 0..ns {
            let x = x0 + (1.0 - x0) * (i as f64 + 0.5) / ns as f64; let dr = r * (1.0 - x0) / ns as f64; let y = x * r; let (c, beta) = look(x); let c = c * r; let sig = self.blades * c / (2.0 * PI * y); let vt = w * y;
            let foil = |phi: f64, u: f64| k.slice(beta - phi, rho * u * c / 1.81e-5, u / 340.3);
            // Inflow angle where blade force and air momentum agree, found by halving.
            let miss = |phi: f64| { let (s, co) = phi.sin_cos(); let f = { let k = |e: f64| (2.0 / PI) * (-e).exp().min(1.0).acos(); let a = s.abs().max(1e-6); (k(self.blades / 2.0 * (1.0 - x) / (x * a)) * k(self.blades / 2.0 * (x - x0 * 0.7) / (x0 * 0.7 * a))).max(1e-4) }; let (cl, cd) = foil(phi, vt.hypot(v)); let (cn, ch) = (cl * co - cd * s, cl * s + cd * co);
                (sig * cn / (4.0 * f * s * s.abs().max(1e-9)), sig * ch / (4.0 * f * s * co), cn, ch, s, co) };
            let res = |phi: f64| { let (k, kp, _, _, s, co) = miss(phi); s * (1.0 - k) * vt - co * (1.0 + kp) * v }; // zero when the two agree
            let (mut lo, mut hi) = (1e-5, PI / 2.0 - 1e-4); let (mut fl, fh) = (res(lo), res(hi)); if v > 0.0 && fl * fh > 0.0 { lo = -PI / 4.0; hi = -1e-5; fl = res(lo); }
            for _ in 0..34 { let m = 0.5 * (lo + hi); let f = res(m); if f * fl <= 0.0 { hi = m } else { lo = m; fl = f } }
            let phi = 0.5 * (lo + hi); let (_, kp, cn, ch, _, co) = miss(phi); let u = vt / co / (1.0 + kp).max(0.2); let qd = 0.5 * rho * u * u * self.blades * c * dr; t += qd * cn; q += qd * ch * y;
        }
        let s = rho * n * n * self.d.powi(4); let ct = t / s; let cq = q / (s * self.d); Spin { ct, cq, cp: 2.0 * PI * cq, thrust: t, torque: q }
    }
    /// Thrust and torque numbers against advance ratio, ready for the motion solver.
    pub fn table(&self, n: f64, j0: f64, dj: f64, count: usize, rho: f64) -> (Vec<f64>, Vec<f64>) { let (mut a, mut b) = (vec![], vec![]); let z = self.run(n, 0.0, rho); for i in 0..count { let j = j0 + dj * i as f64; let s = if j >= 0.0 { self.run(n, j * n * self.d, rho) } else { Spin { ct: z.ct * (1.0 - 0.6 * j), cq: z.cq * (1.0 - 0.15 * j), ..z } }; a.push(s.ct); b.push(s.cq.max(1e-4)); } (a, b) }
}

/// A small jet engine as a heat cycle: squeeze, burn, take back enough to drive the squeezing, blow the rest out of the back.
#[derive(Clone, Copy, Debug)]
pub struct Turbine { pub ratio: f64, pub hot: f64, pub flow: f64, pub squeeze: f64, pub drive: f64, pub burn: f64 }
#[derive(Clone, Copy, Debug, Default)]
pub struct Blow { pub thrust: f64, pub fuel: f64, pub exhaust: f64, pub egt: f64 }
impl Turbine {
    /// `v` airspeed, `t0`/`p0` outside air, `share` of full rpm.
    pub fn run(&self, share: f64, v: f64, t0: f64, p0: f64) -> Blow {
        let s = share.clamp(0.0, 1.0); if s < 0.2 { return Blow::default(); } let (cpc, gc, cph, gh, r) = (1005.0, 1.4, 1150.0, 1.333, 287.0);
        let ratio = 1.0 + (self.ratio - 1.0) * s.powi(2); let flow = self.flow * s.powf(1.15) * (p0 / 101325.0) * (288.15 / t0).sqrt(); let hot = 750.0 + (self.hot - 750.0) * s.powi(3);
        let (tt2, pt2) = (t0 + v * v / (2.0 * cpc), p0 * (1.0 + v * v / (2.0 * cpc * t0)).powf(gc / (gc - 1.0)) * 0.98); let tt3 = tt2 * (1.0 + (ratio.powf((gc - 1.0) / gc) - 1.0) / self.squeeze); let pt3 = pt2 * ratio;
        let f = ((cph * hot - cpc * tt3) / (self.burn * 43.1e6 - cph * hot)).max(0.0); let pt4 = pt3 * 0.94; let tt5 = hot - cpc * (tt3 - tt2) / (0.98 * (1.0 + f) * cph); let ideal = hot - (hot - tt5) / self.drive; let pt5 = pt4 * (ideal / hot).max(0.05).powf(gh / (gh - 1.0));
        let pr = (pt5 / p0).max(1.0); let crit = ((gh + 1.0) / 2.0).powf(gh / (gh - 1.0)); let (ve, push) = if pr < crit { ((2.0 * 0.96 * cph * tt5 * (1.0 - pr.powf(-(gh - 1.0) / gh))).max(0.0).sqrt(), 0.0) } else { let te = tt5 * 2.0 / (gh + 1.0); let ve = (gh * r * te).sqrt(); let pe = pt5 / crit; let rho = pe / (r * te); (ve, (pe - p0) * flow * (1.0 + f) / (rho * ve)) };
        Blow { thrust: flow * ((1.0 + f) * ve - v) + push, fuel: flow * f, exhaust: ve, egt: tt5 - 273.15 }
    }
}
