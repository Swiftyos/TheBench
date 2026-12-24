//! Antennas made of wire. The wire is cut into short pieces, each piece's current is a straight line between its ends, and every piece is held to the
//! rule that no voltage builds up along a conductor. That is the method of moments (Harrington 1968), here with overlapping triangles tested against
//! themselves and the thin-wire kernel, so it plays the part NEC2 does. Metres, hertz, volts, ohms. The ground, if there is one, is the plane z = 0.
use crate::{cx::*, math::*};
use std::f64::consts::PI;

pub const C0: f64 = 299_792_458.0; pub const MU0: f64 = 1.256_637_062_12e-6; pub const EPS0: f64 = 8.854_187_812_8e-12;
/// The resistance of empty space to a wave.
pub const ETA: f64 = 376.730_313_668;
/// `sigma` is how well it conducts, S/m, or 0 for a perfect one.
#[derive(Clone, Copy, Debug)] pub struct Wire { pub a: V3, pub b: V3, pub r: f64, pub sigma: f64 }
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Ground { None, Perfect, /** How much it holds a field, and S/m. */ Soil(f64, f64) }
/// A place on a wire: which one, and how far along from 0 to 1.
#[derive(Clone, Copy, Debug)] pub struct Spot { pub wire: usize, pub at: f64 }
/// Something soldered in: ohms, henries, farads (0 leaves the capacitor out), in a row or side by side.
#[derive(Clone, Copy, Debug)] pub struct Load { pub spot: Spot, pub r: f64, pub l: f64, pub c: f64, pub side: bool }
impl Load { fn ohms(&self, w: f64) -> Cx {
    if self.side { let mut y = Cx::ZERO; if self.r > 0.0 { y += cx(1.0 / self.r, 0.0); } if self.l > 0.0 { y += cx(0.0, -1.0 / (w * self.l)); } if self.c > 0.0 { y += cx(0.0, w * self.c); } if y.sq() < 1e-24 { cx(1e12, 0.0) } else { y.inv() } }
    else { cx(self.r, w * self.l - if self.c > 0.0 { 1.0 / (w * self.c) } else { 0.0 }) }
} }
#[derive(Clone, Copy)] struct Seg { a: V3, t: V3, h: f64, r: f64, sigma: f64 }
impl Seg { fn mid(&self) -> V3 { self.a + self.t * (self.h * 0.5) } fn at(&self, u: f64) -> V3 { self.a + self.t * u } }
/// One end of a piece, 0 or 1, and which way the current runs there.
type Tip = (usize, usize, f64);
pub struct Net { segs: Vec<Seg>, bases: Vec<Vec<Tip>>, feeds: Vec<Tip>, loads: Vec<(Tip, Load)>, pub ground: Ground, /** Which wire each piece came from. */ pub from: Vec<usize> }
/// What the current does once it's switched on.
pub struct Lit { pub hz: f64, /** Volts and amps at each feed. */ pub ports: Vec<(Cx, Cx)>, /** Current at both ends of every piece. */ pub amps: Vec<[Cx; 2]>, /** Watts put in, lost in the wire, and lost in what's soldered in. */ pub put: f64, pub wire: f64, pub load: f64 }

const G2: [(f64, f64); 2] = [(0.211_324_865_405_187, 0.5), (0.788_675_134_594_813, 0.5)];
const G4: [(f64, f64); 4] = [(0.069_431_844_202_974, 0.173_927_422_568_727), (0.330_009_478_207_572, 0.326_072_577_431_273), (0.669_990_521_792_428, 0.326_072_577_431_273), (0.930_568_155_797_026, 0.173_927_422_568_727)];
const G8: [(f64, f64); 8] = [(0.019_855_071_751_232, 0.050_614_268_145_188), (0.101_666_761_293_187, 0.111_190_517_226_687), (0.237_233_795_041_836, 0.156_853_322_938_944), (0.408_282_678_752_175, 0.181_341_891_689_181), (0.591_717_321_247_825, 0.181_341_891_689_181), (0.762_766_204_958_164, 0.156_853_322_938_944), (0.898_333_238_706_813, 0.111_190_517_226_687), (0.980_144_928_248_768, 0.050_614_268_145_188)];

/// Ohms a metre inside a round wire, once the current has crowded to its skin. The ratio of Bessel functions is a chain of fractions.
pub fn skin(hz: f64, r: f64, sigma: f64) -> Cx {
    if sigma <= 0.0 { return Cx::ZERO; } let k = cx(0.0, 2.0 * PI * hz * MU0 * sigma).sqrt(); let z = k * r; let n = 30 + (z.abs() * 1.5) as usize; let mut f = Cx::ZERO;
    for m in (1..=n).rev() { f = (cx(2.0 * m as f64, 0.0) / z + f).inv(); } k * f.inv() * (1.0 / (2.0 * PI * r * sigma))
}
/// How much of a wave comes back off the soil, upright and flat, for the cosine of the angle from straight up.
fn bounce(eps: Cx, c: f64) -> (Cx, Cx) { let s = (eps - cx(1.0 - c * c, 0.0)).sqrt(); let e = eps * c; ((e - s) / (e + s), (cx(c, 0.0) - s) / (cx(c, 0.0) + s)) }
fn soil(g: Ground, hz: f64) -> Cx { match g { Ground::Soil(e, s) => cx(e, -s / (2.0 * PI * hz * EPS0)), _ => cx(1.0, 0.0) } }

/// The four sums over a pair of pieces: whole, and weighted along one, the other and both.
fn pair(p: &Seg, q: &Seg, k: f64) -> [Cx; 4] {
    let r2 = 0.5 * (p.r * p.r + q.r * q.r); let far = (p.mid() - q.mid()).norm(); let big = p.h.max(q.h); let mut o = [Cx::ZERO; 4]; let scale = p.h * q.h / (4.0 * PI);
    if far > 2.6 * big {
        let mut add = |g: &[(f64, f64)]| for &(u, wu) in g { let x = p.at(u * p.h); for &(v, wv) in g { let d = x - q.at(v * q.h); let r = (d.dot(d) + r2).sqrt(); let g = Cx::turn(-k * r) * (wu * wv * scale / r); o[0] += g; o[1] += g * v; o[2] += g * u; o[3] += g * (u * v); } };
        if far > 9.0 * big { add(&G2) } else { add(&G4) } return o;
    }
    // Close together: the steep part, one over the distance, is done exactly along the source and the gentle rest by points.
    for &(u, wu) in &G8 {
        let d = p.at(u * p.h) - q.a; let s = d.dot(q.t); let rho2 = (d.dot(d) - s * s).max(0.0) + r2; let rho = rho2.sqrt(); let (r0, r1) = ((s * s + rho2).sqrt(), ((q.h - s) * (q.h - s) + rho2).sqrt());
        let whole = ((q.h - s) / rho).asinh() + (s / rho).asinh(); let lean = (r1 - r0 + s * whole) / q.h; let (mut a, mut b) = (cx(whole, 0.0), cx(lean, 0.0));
        for &(v, wv) in &G4 { let x = v * q.h - s; let r = (x * x + rho2).sqrt(); let g = (Cx::turn(-k * r) - Cx::ONE) * (wv * q.h / r); a += g; b += g * v; }
        let w = wu * p.h / (4.0 * PI); o[0] += a * w; o[1] += b * w; o[2] += a * (w * u); o[3] += b * (w * u);
    }
    o
}

/// How near two wires come, and how much of their length runs along the same line.
fn apart(w: &Wire, o: &Wire) -> (f64, f64) {
    let to = |p: V3, a: V3, b: V3| { let d = b - a; (p - (a + d * ((p - a).dot(d) / d.dot(d)).clamp(0.0, 1.0))).norm() }; let mut gap = [to(w.a, o.a, o.b), to(w.b, o.a, o.b), to(o.a, w.a, w.b), to(o.b, w.a, w.b)].into_iter().fold(f64::INFINITY, f64::min);
    let (d, e, f) = (w.b - w.a, o.b - o.a, w.a - o.a); let (a, b, c, g, h) = (d.dot(d), d.dot(e), e.dot(e), d.dot(f), e.dot(f)); let det = a * c - b * b; if det > 1e-9 * a * c { let (u, v) = ((b * h - c * g) / det, (a * h - b * g) / det); if u > 0.0 && u < 1.0 && v > 0.0 && v < 1.0 { gap = gap.min((w.a + d * u - (o.a + e * v)).norm()); } }
    let t = d * (1.0 / a.sqrt()); let off = |p: V3| { let r = p - w.a; (r - t * r.dot(t)).norm() }; let same = if off(o.a).max(off(o.b)) < (w.r + o.r) * 0.999 { let (x, y) = ((o.a - w.a).dot(t), (o.b - w.a).dot(t)); (x.max(y).min(a.sqrt()) - x.min(y).max(0.0)).max(0.0) } else { 0.0 }; (gap, same)
}
impl Net {
    /// Cuts wires into pieces no longer than `long`. Wires that touch are joined, and so is one that ends part of the way along another.
    pub fn new(wires: &[Wire], feeds: &[Spot], loads: &[Load], ground: Ground, long: f64) -> Result<Net, String> {
        if wires.is_empty() { return Err("There's no wire.".into()); } if feeds.is_empty() { return Err("Nothing feeds it.".into()); }
        let near = 1e-6_f64.max(long * 1e-3); let floor = ground != Ground::None; let (mut segs, mut from, mut firsts) = (vec![], vec![], vec![]);
        for (i, w) in wires.iter().enumerate() {
            let d = w.b - w.a; let all = d.norm(); if !(all > near) || !(w.r > 0.0) { return Err(format!("Wire {} has no length or no thickness.", i + 1)); } if floor && (w.a.z < -near || w.b.z < -near) { return Err(format!("Wire {} goes under the ground.", i + 1)); } if floor && w.a.z < near && w.b.z < near { return Err(format!("Wire {} lies on the ground.", i + 1)); }
            let mut cuts = vec![0.0, 1.0]; for s in feeds.iter().chain(loads.iter().map(|l| &l.spot)) { if s.wire == i { cuts.push(s.at.clamp(0.0, 1.0)); } }
            for (j, o) in wires.iter().enumerate() { if i != j { for e in [o.a, o.b] { let u = (e - w.a).dot(d) / (all * all); if u > 0.0 && u < 1.0 && (w.a + d * u - e).norm() < near { cuts.push(u); } } } }
            // Where two cross they touch, so they're joined there. Any two that overlap without meeting can't be built.
            for (j, o) in wires.iter().enumerate() { if i == j { continue; } let (e, f) = (o.b - o.a, w.a - o.a); let (a, b, c, g, h) = (d.dot(d), d.dot(e), e.dot(e), d.dot(f), e.dot(f)); let det = a * c - b * b;
                if det > 1e-9 * a * c { let (u, v) = ((b * h - c * g) / det, (a * h - b * g) / det); if u > 0.0 && u < 1.0 && v > 0.0 && v < 1.0 && (w.a + d * u - (o.a + e * v)).norm() < near { cuts.push(u); continue; } }
                if j < i { let (gap, meet) = apart(w, o); let ends = [w.a, w.b].iter().any(|p| [o.a, o.b].iter().any(|q| (*p - *q).norm() < near)); if gap < (w.r + o.r) * 0.999 && gap >= near && !ends || meet > near.max(w.r + o.r) { return Err(format!("Wires {} and {} lie on top of each other.", j + 1, i + 1)); } } }
            cuts.sort_by(f64::total_cmp); cuts.dedup_by(|a, b| (*a - *b) * all < near); if let Some(l) = cuts.last_mut() { *l = 1.0; } let mut mine = vec![]; let only = cuts.len() == 2;
            for c in cuts.windows(2) { let part = (c[1] - c[0]) * all; let most = ((part / (2.5 * w.r)).floor() as usize).max(1); let n = ((part / long).ceil() as usize).clamp(1, most.max(if only { 2 } else { 1 })).max(if only { 2 } else { 1 }); let h = part / n as f64; for k in 0..n { mine.push((c[0] + k as f64 * h / all, segs.len())); segs.push(Seg { a: w.a + d * (c[0] + k as f64 * h / all), t: d * (1.0 / all), h, r: w.r, sigma: w.sigma }); from.push(i); } }
            firsts.push(mine);
        }
        // Where pieces meet, what flows in flows out.
        let mut spots: Vec<(V3, Vec<(usize, usize)>)> = vec![]; for (i, s) in segs.iter().enumerate() { for e in 0..2 { let p = s.at(e as f64 * s.h); match spots.iter_mut().find(|(q, _)| (*q - p).norm() < near * 2.0) { Some((_, l)) => l.push((i, e)), None => spots.push((p, vec![(i, e)])) } } }
        let mut bases = vec![]; let out = |&(s, e): &(usize, usize)| (s, e, if e == 0 { 1.0 } else { -1.0 });
        for (p, l) in &spots { if floor && p.z < near { for t in l { bases.push(vec![out(t)]); } } else { for t in &l[1..] { let i = out(&l[0]); bases.push(vec![(i.0, i.1, -i.2), out(t)]); } } }
        let find = |s: &Spot| -> Result<Tip, String> { let l = firsts.get(s.wire).ok_or("A feed or a part is on a wire that isn't there.")?; let u = s.at.clamp(0.0, 1.0); if u > 1.0 - 1e-9 { return Ok((l[l.len() - 1].1, 1, 1.0)); } let all = (wires[s.wire].b - wires[s.wire].a).norm(); Ok((l.iter().min_by(|a, b| (a.0 - u).abs().total_cmp(&(b.0 - u).abs())).filter(|a| (a.0 - u).abs() * all < near * 4.0).ok_or("A feed fell between two pieces.")?.1, 0, 1.0)) };
        let feeds = feeds.iter().map(|f| find(f)).collect::<Result<Vec<_>, _>>()?; let loads = loads.iter().map(|l| Ok((find(&l.spot)?, *l))).collect::<Result<Vec<_>, String>>()?;
        for t in feeds.iter().chain(loads.iter().map(|l| &l.0)) { if !bases.iter().any(|b: &Vec<Tip>| b.iter().any(|x| (x.0, x.1) == (t.0, t.1))) { return Err("A feed is at a loose end, where no current can flow.".into()); } }
        if bases.len() > 1400 { return Err(format!("That's {} pieces of wire, which is more than this can do. Use fewer or thicker wires.", segs.len())); }
        Ok(Net { segs, bases, feeds, loads, ground, from })
    }
    pub fn pieces(&self) -> usize { self.segs.len() }
    /// Both ends of a piece, and its radius.
    pub fn piece(&self, i: usize) -> (V3, V3, f64) { let s = &self.segs[i]; (s.a, s.at(s.h), s.r) }

    /// Sums for every pair of piece ends: what current at one does to the other.
    fn table(&self, hz: f64) -> Vec<Cx> {
        let n = self.segs.len(); let w = 2.0 * PI * hz; let k = w / C0; let (jwm, jwe) = (cx(0.0, w * MU0), cx(0.0, -1.0 / (w * EPS0))); let mut z = vec![Cx::ZERO; 4 * n * n]; let eps = soil(self.ground, hz);
        for i in 0..n { let p = self.segs[i]; for j in i..n { let q = self.segs[j];
            let mut put = |o: [Cx; 4], along: Cx, charge: Cx| { let e = [[o[0] - o[1] - o[2] + o[3], o[2] * 0.0 + o[1] - o[3]], [o[2] - o[3], o[3]]]; let c = o[0] * (1.0 / (p.h * q.h));
                for a in 0..2 { for b in 0..2 { let v = jwm * along * e[a][b] + jwe * charge * c * (if a == b { 1.0 } else { -1.0 }); z[(2 * i + a) * 2 * n + 2 * j + b] += v; if i != j { z[(2 * j + b) * 2 * n + 2 * i + a] += v; } } } };
            put(pair(&p, &q, k), cx(p.t.dot(q.t), 0.0), Cx::ONE);
            if self.ground != Ground::None {
                // The ground answers like a mirror. Soil is a poor one, by as much as a wave bouncing half way between the two would lose.
                let m = Seg { a: v3(q.a.x, q.a.y, -q.a.z), t: v3(q.t.x, q.t.y, -q.t.z), ..q }; let (v, f) = if self.ground == Ground::Perfect { (Cx::ONE, -Cx::ONE) } else { let d = p.mid() - m.mid(); bounce(eps, (d.z / d.norm().max(1e-12)).clamp(0.0, 1.0)) };
                put(pair(&p, &m, k), f * (p.t.x * m.t.x + p.t.y * m.t.y) - v * (p.t.z * m.t.z), -v);
            } } }
        for (i, s) in self.segs.iter().enumerate() { if s.sigma > 0.0 { let r = skin(hz, s.r, s.sigma) * s.h; for a in 0..2 { for b in 0..2 { z[(2 * i + a) * 2 * n + 2 * i + b] += r * (if a == b { 1.0 / 3.0 } else { 1.0 / 6.0 }); } } } }
        for (t, l) in &self.loads { let i = 2 * t.0 + t.1; z[i * 2 * n + i] += l.ohms(w); }
        z
    }
    /// Switches it on with these volts at the feeds.
    pub fn light(&self, hz: f64, volts: &[Cx]) -> Result<Lit, String> {
        let (n, m) = (self.segs.len(), self.bases.len()); let z = self.table(hz); let mut a = vec![Cx::ZERO; m * m];
        for (i, p) in self.bases.iter().enumerate() { for (j, q) in self.bases.iter().enumerate() { let mut s = Cx::ZERO; for x in p { for y in q { s += z[(2 * x.0 + x.1) * 2 * n + 2 * y.0 + y.1] * (x.2 * y.2); } } a[i * m + j] = s; } }
        let on = |b: &Vec<Tip>, t: &Tip| b.iter().filter(|x| (x.0, x.1) == (t.0, t.1)).map(|x| x.2).sum::<f64>(); let mut b = vec![self.bases.iter().map(|b| self.feeds.iter().zip(volts).fold(Cx::ZERO, |s, (t, v)| s + *v * on(b, t))).collect::<Vec<_>>()];
        if !solve(&mut a, &mut b, m) { return Err("The sums for this wire have no answer.".into()); }
        let mut amps = vec![[Cx::ZERO; 2]; n]; for (b, i) in self.bases.iter().zip(&b[0]) { for t in b { amps[t.0][t.1] += *i * t.2; } }
        let ports: Vec<_> = self.feeds.iter().zip(volts).map(|(t, v)| (*v, amps[t.0][t.1])).collect(); let put = ports.iter().map(|(v, i)| 0.5 * (*v * i.conj()).re).sum(); let w = 2.0 * PI * hz;
        let wire = self.segs.iter().zip(&amps).map(|(s, i)| if s.sigma > 0.0 { 0.5 * skin(hz, s.r, s.sigma).re * s.h * (i[0].sq() + i[1].sq() + (i[0] * i[1].conj()).re) / 3.0 } else { 0.0 }).sum(); let load = self.loads.iter().map(|(t, l)| 0.5 * l.ohms(w).re * amps[t.0][t.1].sq()).sum();
        if !f64::is_finite(put) { return Err("The sums for this wire came to nothing sensible.".into()); }
        // Wires can't make power. When they seem to, the ground or another wire is nearer than these sums can deal with.
        if put < 0.0 || wire + load > put * 1.02 + 1e-300 { return Err("The sums for this wire don't add up: it gives out more than goes in. Lift it further off the ground, or move its wires apart.".into()); } Ok(Lit { hz, ports, amps, put, wire, load })
    }
    /// The field far away in one direction, times the distance: up-and-down (theta) and sideways (phi) volts. Angles from straight up, and round from x.
    pub fn far(&self, l: &Lit, th: f64, ph: f64) -> [Cx; 2] {
        let k = 2.0 * PI * l.hz / C0; let ((st, ct), (sp, cp)) = (th.sin_cos(), ph.sin_cos()); let r = v3(st * cp, st * sp, ct); let (et, ep) = (v3(ct * cp, ct * sp, -st), v3(-sp, cp, 0.0)); let floor = self.ground != Ground::None; if floor && ct < -1e-9 { return [Cx::ZERO; 2]; }
        let (v, f) = if self.ground == Ground::Perfect { (Cx::ONE, -Cx::ONE) } else { bounce(soil(self.ground, l.hz), ct.max(0.0)) }; let low = v3(r.x, r.y, -r.z); let mut o = [Cx::ZERO; 2];
        for (s, i) in self.segs.iter().zip(&l.amps) {
            let (mut n, mut m) = (Cx::ZERO, Cx::ZERO); for &(u, w) in &G2 { let p = s.at(u * s.h); let c = (i[0] * (1.0 - u) + i[1] * u) * (w * s.h); n += c * Cx::turn(k * r.dot(p)); if floor { m += c * Cx::turn(k * low.dot(p)); } }
            o[0] += n * et.dot(s.t); o[1] += n * ep.dot(s.t); if floor { let down = v3(ct * cp, ct * sp, st); o[0] -= m * v * down.dot(s.t); o[1] += m * f * ep.dot(s.t); }
        }
        let c = cx(0.0, -k * ETA / (4.0 * PI)); [o[0] * c, o[1] * c]
    }
    /// How strong the field is at a point nearby: volts a metre and amps a metre, averaged over a swing.
    pub fn near(&self, l: &Lit, at: V3) -> (f64, f64) {
        let w = 2.0 * PI * l.hz; let k = w / C0; let (mut e, mut h) = ([Cx::ZERO; 3], [Cx::ZERO; 3]);
        let mut add = |s: &Seg, i: [Cx; 2], sign: f64| { let slope = (i[1] - i[0]) * (1.0 / s.h); for &(u, wt) in &G4 {
            let d = at - s.at(u * s.h); let r = (d.dot(d) + s.r * s.r).sqrt(); let g = Cx::turn(-k * r) * (wt * s.h * sign / (4.0 * PI * r)); let c = (i[0] * (1.0 - u) + i[1] * u) * g; let steep = cx(-1.0 / r, -k) * (1.0 / r);
            let q = slope * g * steep * cx(0.0, 1.0 / (w * EPS0)) * -1.0; let j = c * cx(0.0, -w * MU0); let b = c * steep; let x = d.cross(s.t) * -1.0;
            for a in 0..3 { e[a] += j * s.t.at(a) + q * d.at(a); h[a] += b * -x.at(a); } } };
        for (s, i) in self.segs.iter().zip(&l.amps) { add(s, *i, 1.0); if self.ground != Ground::None { let m = Seg { a: v3(s.a.x, s.a.y, -s.a.z), t: v3(s.t.x, s.t.y, -s.t.z), ..*s }; add(&m, *i, -1.0); } }
        let size = |v: &[Cx; 3]| (0.5 * v.iter().map(|c| c.sq()).sum::<f64>()).sqrt(); (size(&e), size(&h))
    }
}
/// Adds up what goes out in every direction, in watts, and finds the strongest: watts for each unit of solid angle, and where.
pub fn total(far: impl Fn(f64, f64) -> [Cx; 2], half: bool, nt: usize, np: usize) -> (f64, f64, f64, f64) {
    let top = if half { PI * 0.5 } else { PI }; let (mut sum, mut best) = (0.0, (0.0, 0.0, 0.0)); let (dt, dp) = (top / nt as f64, 2.0 * PI / np as f64);
    for i in 0..=nt { let th = i as f64 * dt; let w = dt * if i == 0 || i == nt { 1.0 } else if i % 2 == 1 { 4.0 } else { 2.0 } / 3.0; for j in 0..np { let ph = j as f64 * dp; let e = far(th, ph); let u = (e[0].sq() + e[1].sq()) / (2.0 * ETA); sum += u * th.sin() * w * dp; if u > best.0 { best = (u, th, ph); } } } (sum, best.0, best.1, best.2)
}
