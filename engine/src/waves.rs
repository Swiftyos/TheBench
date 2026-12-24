//! Antennas printed on a board, and anything else with plastic or odd-shaped metal in it. Space is cut into little boxes, a short burst goes in at the feed,
//! and the field in every box is stepped forward in time until it has all left or turned to heat (Yee 1966; Taflove and Hagness). The edges soak up what
//! reaches them (Roden and Gedney 2000), and the field on a box round the antenna says what goes out far away. It plays the part openEMS does. Metres, seconds, hertz.
use crate::{cx::*, math::*, wires::{C0, EPS0, ETA, MU0}};
use std::f64::consts::PI;

/// Plastic, glass fibre, wax: how much it holds a field, and the share of it lost at the middle frequency.
#[derive(Clone, Copy, Debug)] pub struct Slab { pub lo: V3, pub hi: V3, pub eps: f64, pub tan: f64 }
/// Metal with no thickness worth counting: a box, which may be flat or a line, or a flat shape at one height.
#[derive(Clone, Debug)] pub enum Metal { Box(V3, V3), Flat(Vec<[f64; 2]>, f64) }
/// Where it's fed: a small box across the gap, which way the gap goes, and the ohms of the radio.
#[derive(Clone, Copy, Debug)] pub struct Port { pub lo: V3, pub hi: V3, pub axis: usize, pub ohms: f64 }
#[derive(Clone, Debug)] pub struct Job { pub slabs: Vec<Slab>, pub metal: Vec<Metal>, pub port: Port, /** The band the burst covers, and the one frequency its pattern is wanted at. */ pub from: f64, pub to: f64, pub at: f64, /** Metres of the smallest box beside a metal edge, and boxes to a wave elsewhere. */ pub fine: f64, pub coarse: f64, /** Air left round it, as a share of the longest wave. */ pub air: f64, /** S/m of the metal. */ pub sigma: f64 }
const P: usize = 8;

fn inside(p: &[[f64; 2]], x: f64, y: f64) -> bool { let mut on = false; let n = p.len(); for i in 0..n { let (a, b) = (p[i], p[(i + 1) % n]); if (a[1] > y) != (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] { on = !on; } } on }
impl Metal {
    fn has(&self, p: V3, tol: f64) -> bool { match self { Metal::Box(a, b) => (0..3).all(|i| p.at(i) > a.at(i) - tol && p.at(i) < b.at(i) + tol), Metal::Flat(l, z) => (p.z - z).abs() < tol && inside(l, p.x, p.y) } }
    fn size(&self) -> (V3, V3) { match self { Metal::Box(a, b) => (*a, *b), Metal::Flat(l, z) => { let f = |i: usize, g: fn(f64, f64) -> f64, s: f64| l.iter().fold(s, |m, p| g(m, p[i])); (v3(f(0, f64::min, 1e9), f(1, f64::min, 1e9), *z), v3(f(0, f64::max, -1e9), f(1, f64::max, -1e9), *z)) } } }
}
/// Where the walls of the little boxes go along one direction. The field round a metal edge reaches further than the metal, so the edge is put a third of the way into a box, which gives a coarse grid the right size.
fn walls(j: &Job, a: usize) -> Result<Vec<f64>, String> {
    let tiny = j.fine * 1e-3; let any = |p: V3| j.metal.iter().any(|m| m.has(p, tiny)); let mut want: Vec<(f64, u8, f64)> = vec![]; let mut zones: Vec<(f64, f64, f64)> = vec![]; let b = (a + 1) % 3; let c = (a + 2) % 3; let put = |v: [f64; 3]| v3(v[0], v[1], v[2]);
    let edge = |at: f64, out: f64, wide: f64, spots: &[V3]| -> Vec<(f64, u8, f64)> { let t = j.fine.min(wide * 0.6); let step = |k: f64| V3::axis(a) * (k * out); if spots.iter().all(|s| any(*s + step(t * 0.5))) { return vec![]; } vec![(at - out * t / 3.0, 3, t), (at + out * t * 2.0 / 3.0, 1, t)] };
    for m in &j.metal { let (lo, hi) = m.size(); let flat = (hi.z - lo.z).abs() < tiny; let long = hi.at(a) - lo.at(a); match m {
        Metal::Box(..) if a < 2 && flat && long > tiny => { let along = |x: f64| -> Vec<V3> { (0..5).map(|i| { let mut v = [0.0; 3]; v[a] = x; v[b] = lo.at(b) + (hi.at(b) - lo.at(b)) * (i as f64 + 0.5) / 5.0; v[c] = lo.at(c) + (hi.at(c) - lo.at(c)) * (i as f64 + 0.5) / 5.0; put(v) }).collect() }; want.extend(edge(lo.at(a), -1.0, long, &along(lo.at(a)))); want.extend(edge(hi.at(a), 1.0, long, &along(hi.at(a)))); }
        Metal::Flat(l, z) if a < 2 => { let o = 1 - a; let mut slope = false; for i in 0..l.len() { let (p, q) = (l[i], l[(i + 1) % l.len()]); if (p[o] - q[o]).abs() < tiny { continue; } if (p[a] - q[a]).abs() > tiny { slope = true; continue; } let side = |s: f64| { let mut v = [0.0; 2]; v[a] = p[a] + s * j.fine * 0.05; v[o] = (p[o] + q[o]) * 0.5; inside(l, v[0], v[1]) }; let spots: Vec<V3> = (0..5).map(|i| { let mut v = [0.0, 0.0, *z]; v[a] = p[a]; v[o] = p[o] + (q[o] - p[o]) * (i as f64 + 0.5) / 5.0; put(v) }).collect(); want.extend(edge(p[a], if side(-1.0) { 1.0 } else { -1.0 }, j.fine * 2.0, &spots)); } if slope { zones.push((lo.at(a), hi.at(a), j.fine)); } }
        _ => { want.push((lo.at(a), 4, j.fine)); if long > tiny { want.push((hi.at(a), 4, j.fine)); } }
    } }
    for s in &j.slabs { let (lo, hi) = (s.lo.at(a), s.hi.at(a)); let size = if a == 2 { (hi - lo) / if j.fine < 0.45 * (hi - lo) { 3.0 } else { 2.0 } } else { j.fine * 4.0 }; want.push((lo, 4 - (a < 2) as u8 * 2, size)); want.push((hi, 4 - (a < 2) as u8 * 2, size)); if a == 2 { zones.push((lo, hi, size)); } }
    let (pl, ph) = (j.port.lo.at(a), j.port.hi.at(a)); if ph - pl < tiny { want.push((pl, 4, j.fine)); } else if a == j.port.axis && a == 2 { want.push((pl, 4, j.fine)); want.push((ph, 4, j.fine)); }
    let (lo, hi) = want.iter().fold((1e9, -1e9), |m: (f64, f64), w| (m.0.min(w.0), m.1.max(w.0))); let air = j.air * C0 / j.from; let cap = C0 / j.to / j.coarse;
    want.sort_by(|p, q| p.0.total_cmp(&q.0)); let mut l: Vec<(f64, u8, f64)> = vec![]; for w in want { match l.last_mut() { Some(o) if w.0 - o.0 < 0.45 * w.2.min(o.2).min(j.fine) => { if w.1 > o.1 { *o = w; } else if w.1 == 1 && o.1 == 1 { o.0 = (o.0 + w.0) * 0.5; } } _ => l.push(w) } }
    l.insert(0, (lo - air, 1, cap)); l.push((hi + air, 1, cap)); let at: Vec<f64> = l.iter().map(|w| w.0).collect(); let own: Vec<f64> = (0..l.len()).map(|i| { let mut s = l[i].2; if i > 0 { s = s.min(at[i] - at[i - 1]); } if i + 1 < l.len() { s = s.min(at[i + 1] - at[i]); } s.max(j.fine * 0.2) }).collect();
    let size = |x: f64| { let mut s = cap; for t in &j.slabs { if x > t.lo.at(a) && x < t.hi.at(a) { s = s.min(cap / t.eps.sqrt()); } } for (p, o) in at.iter().zip(&own) { s = s.min(o + 0.35 * (x - p).abs()); } for (p, q, o) in &zones { s = s.min(o + 0.35 * (p - x).max(x - q).max(0.0)); } s };
    let mut out = vec![at[0]]; for w in at.windows(2) { let n = 64; let d = (w[1] - w[0]) / n as f64; let mut sum = vec![0.0]; for i in 0..n { sum.push(sum[i] + d / size(w[0] + (i as f64 + 0.5) * d)); } let all = sum[n]; let k = ((all - 0.15).ceil().max(1.0)) as usize; let mut i = 0; for q in 1..k { let to = all * q as f64 / k as f64; while sum[i + 1] < to { i += 1; } out.push(w[0] + d * (i as f64 + (to - sum[i]) / (sum[i + 1] - sum[i]))); } out.push(w[1]); }
    let (f, b) = (out[1] - out[0], out[out.len() - 1] - out[out.len() - 2]); for _ in 0..P { out.insert(0, out[0] - f); let e = out[out.len() - 1]; out.push(e + b); } if out.len() > 900 { return Err("It's too fine for its size. Use bigger boxes.".into()); } Ok(out)
}
/// One side of the box the field is caught on: which way it faces, and running sums of two E and two H for each patch.
struct Face { a: usize, at: usize, out: f64, b: [usize; 2], c: [usize; 2], sum: Vec<[f64; 8]> }
/// The field just over and just under a sheet of metal: Hx and Hy, each with two halves.
struct Skin { k: usize, sum: Vec<[f64; 8]>, on: Vec<bool> }
pub struct Waves { pub x: [Vec<f64>; 3], pub n: [usize; 3], pub dt: f64, pub step: usize, pub share: f64, e: [Vec<f32>; 3], h: [Vec<f32>; 3], ca: [Vec<f32>; 3], cb: [Vec<f32>; 3], /** One over the gaps between walls, and between the middles of boxes. */ rh: [Vec<f32>; 3], re: [Vec<f32>; 3], pe: [[Vec<f32>; 2]; 3], ph: [[Vec<f32>; 2]; 3], soak: Vec<(usize, usize, bool, Vec<f32>)>, port: Vec<(usize, f32)>, cols: f64, gap: Vec<(usize, f64)>, ohms: f64, axis: usize, mid: f64, wide: f64, late: f64, top: f64, v: Vec<[f64; 2]>, faces: Vec<Face>, skins: Vec<Skin>, skip: usize, pub at: f64, sigma: f64, over: usize }
#[inline] fn gap(l: &[f64], i: usize) -> f64 { l[i + 1] - l[i] }
impl Waves {
    pub fn new(j: &Job) -> Result<Waves, String> {
        if j.metal.is_empty() { return Err("There's no metal in it.".into()); } if !(j.to > j.from && j.from > 0.0 && j.fine > 0.0) { return Err("The band or the size of the boxes makes no sense.".into()); }
        let x = [walls(j, 0)?, walls(j, 1)?, walls(j, 2)?]; let n = [x[0].len(), x[1].len(), x[2].len()]; let all = n[0] * n[1] * n[2]; if all > 9_000_000 { return Err(format!("That takes {:.0} million boxes, which is more than this can hold. Use bigger ones.", all as f64 / 1e6)); }
        let least = |a: usize| (0..n[a] - 1).map(|i| gap(&x[a], i)).fold(1e9, f64::min); let dt = 0.98 / (C0 * (0..3).map(|a| least(a).powi(-2)).sum::<f64>().sqrt()); let w0 = 2.0 * PI * j.at; let tol = j.fine * 1e-3; let st = [1, n[0], n[0] * n[1]];
        let mid = |a: usize, i: usize| (x[a][i] + x[a][i + 1]) * 0.5; let round = |a: usize, i: usize| if i == 0 { gap(&x[a], 0) } else if i == n[a] - 1 { gap(&x[a], i - 1) } else { (x[a][i + 1] - x[a][i - 1]) * 0.5 };
        // What fills each box: the last slab that covers it.
        let m = [n[0] - 1, n[1] - 1, n[2] - 1]; let mut fill = vec![0u8; m[0] * m[1] * m[2]]; for (q, s) in j.slabs.iter().enumerate() { let r = |a: usize| { let l: Vec<usize> = (0..m[a]).filter(|&i| mid(a, i) > s.lo.at(a) && mid(a, i) < s.hi.at(a)).collect(); l }; let (rx, ry, rz) = (r(0), r(1), r(2)); for &k in &rz { for &jy in &ry { for &i in &rx { fill[i + m[0] * (jy + m[1] * k)] = q as u8 + 1; } } } }
        let stuff: Vec<(f64, f64)> = std::iter::once((1.0, 0.0)).chain(j.slabs.iter().map(|s| (s.eps, w0 * EPS0 * s.eps * s.tan))).collect();
        let zero = || vec![0f32; all]; let (mut ca, mut cb) = ([zero(), zero(), zero()], [zero(), zero(), zero()]);
        // Each edge takes the average of the four boxes round it, by how much of each it touches.
        for c in 0..3 { let (a, b) = ((c + 1) % 3, (c + 2) % 3); let mut i = [0usize; 3]; for k in 0..n[2] { i[2] = k; for y in 0..n[1] { i[1] = y; for q in 0..n[0] { i[0] = q; if i[c] >= m[c] { continue; } let (mut e, mut s, mut t) = (0.0, 0.0, 0.0);
            for u in 0..2 { for v in 0..2 { let (iu, iv) = (i[a] + u, i[b] + v); if iu == 0 || iv == 0 || iu > m[a] || iv > m[b] { continue; } let mut o = i; o[a] = iu - 1; o[b] = iv - 1; let w = gap(&x[a], iu - 1) * gap(&x[b], iv - 1); let f = stuff[fill[o[0] + m[0] * (o[1] + m[1] * o[2])] as usize]; e += w * f.0; s += w * f.1; t += w; } }
            let (e, s) = (e / t * EPS0, s / t); let g = s * dt / (2.0 * e); let at = q + n[0] * (y + n[1] * k); ca[c][at] = ((1.0 - g) / (1.0 + g)) as f32; cb[c][at] = (dt / e / (1.0 + g)) as f32; } } } }
        // An edge is metal if both its ends and its middle are, so a gap stays open however the walls fall.
        let mut shut = vec![false; all]; for p in &j.metal { let (lo, hi) = p.size(); let r = |a: usize| -> Vec<usize> { (0..n[a]).filter(|&i| x[a][i] > lo.at(a) - tol && x[a][i] < hi.at(a) + tol).collect() }; let (rx, ry, rz) = (r(0), r(1), r(2)); for &k in &rz { for &y in &ry { for &i in &rx { if p.has(v3(x[0][i], x[1][y], x[2][k]), tol) { shut[i + n[0] * (y + n[1] * k)] = true; } } } } }
        for at in 0..all { if !shut[at] { continue; } let o = [at % n[0], at / st[1] % n[1], at / st[2]]; for c in 0..3 { if o[c] < m[c] && shut[at + st[c]] { let mut v = v3(x[0][o[0]], x[1][o[1]], x[2][o[2]]); v += V3::axis(c) * (gap(&x[c], o[c]) * 0.5); if j.metal.iter().any(|q| q.has(v, tol)) { ca[c][at] = 0.0; cb[c][at] = 0.0; } } } }
        // The feed is a battery with the radio's own ohms, spread over every edge that crosses the gap.
        let pt = &j.port; let c = pt.axis; let close = |a: usize, v: f64| (0..n[a]).min_by(|&p, &q| (x[a][p] - v).abs().total_cmp(&(x[a][q] - v).abs())).unwrap(); let over = |a: usize| -> Vec<usize> { let l: Vec<usize> = (0..n[a]).filter(|&i| x[a][i] > pt.lo.at(a) - tol && x[a][i] < pt.hi.at(a) + tol).collect(); if l.is_empty() { vec![close(a, (pt.lo.at(a) + pt.hi.at(a)) * 0.5)] } else { l } };
        let (a, b) = ((c + 1) % 3, (c + 2) % 3); let (la, lb) = (over(a), over(b));
        // Its two ends go out from the middle of the gap until they touch metal.
        let (ia, ib) = (la[la.len() / 2], lb[lb.len() / 2]); let metal = |g: usize| shut[ia * st[a] + ib * st[b] + g * st[c]]; let (lo, hi) = (pt.lo.at(c), pt.hi.at(c)); let slack = j.fine * 2.0; let half = (lo + hi) * 0.5; let g0 = (0..n[c]).rev().find(|&g| x[c][g] < half && x[c][g] > lo - slack && metal(g)).unwrap_or(close(c, lo)); let g1 = (0..n[c]).find(|&g| x[c][g] > half && x[c][g] < hi + slack && metal(g)).unwrap_or(close(c, hi)).max(g0 + 1);
        let long = x[c][g1] - x[c][g0]; let area: f64 = la.iter().map(|&i| round(a, i)).sum::<f64>() * lb.iter().map(|&i| round(b, i)).sum::<f64>(); let sig = long / (pt.ohms * area); let (mut port, mut gaps) = (vec![], vec![]); let cols = (la.len() * lb.len()) as f64;
        for &i in &la { for &k in &lb { for g in g0..g1 { let at = i * st[a] + k * st[b] + g * st[c]; let e = if cb[c][at] > 0.0 { let s = dt / cb[c][at] as f64; let r = ca[c][at] as f64; (s * (1.0 + r) * 0.5, s * (1.0 - r) / dt) } else { return Err("The feed is shorted by metal.".into()); }; let t = (e.1 + sig) * dt / (2.0 * e.0); ca[c][at] = ((1.0 - t) / (1.0 + t)) as f32; cb[c][at] = (dt / e.0 / (1.0 + t)) as f32; port.push((at, sig as f32 * -(1.0 / long) as f32)); gaps.push((at, gap(&x[c], g))); } } }
        // The soaking layers.
        let (mut pe, mut ph): ([[Vec<f32>; 2]; 3], [[Vec<f32>; 2]; 3]) = Default::default(); for a in 0..3 { let l = &x[a]; let e = n[a] - 1; let (lo, hi) = (l[P], l[e - P]); let (d0, d1) = (lo - l[0], l[e] - hi); let f = |v: f64| { let (d, t) = if v < lo { ((lo - v) / d0, d0) } else if v > hi { ((v - hi) / d1, d1) } else { return (0f32, 0f32); }; let s = 0.8 * 4.0 / (ETA * t / P as f64) * d.powi(3); let al = 2.0 * PI * j.from * EPS0 * 0.6 * (1.0 - d); let b = (-(s + al) * dt / EPS0).exp(); (b as f32, (if s > 0.0 { s / (s + al) * (b - 1.0) } else { 0.0 }) as f32) };
            let (p, q): (Vec<f32>, Vec<f32>) = l.iter().map(|&v| f(v)).unzip(); pe[a] = [p, q]; let (p, q): (Vec<f32>, Vec<f32>) = (0..e).map(|i| f(mid(a, i))).unzip(); ph[a] = [p, q]; }
        let mut soak = vec![]; for c in 0..3 { for a in 0..3 { if a != c { for end in [false, true] { let mut z = n; z[a] = P + 1; soak.push((c, a, end, vec![0f32; 2 * z[0] * z[1] * z[2]])); } } } }
        let rh = std::array::from_fn(|a: usize| (0..n[a]).map(|i| if i < m[a] { (1.0 / gap(&x[a], i)) as f32 } else { 0.0 }).collect()); let re = std::array::from_fn(|a: usize| (0..n[a]).map(|i| (1.0 / round(a, i)) as f32).collect());
        let (lo, hi) = (P + 2, [n[0] - P - 3, n[1] - P - 3, n[2] - P - 3]); let faces = (0..3).flat_map(|a| { let (b, c) = ((a + 1) % 3, (a + 2) % 3); [(lo, -1.0), (hi[a], 1.0)].map(|(at, out)| Face { a, at, out, b: [lo, hi[b]], c: [lo, hi[c]], sum: vec![[0.0; 8]; (hi[b] - lo) * (hi[c] - lo)] }) }).collect();
        let mut flats: Vec<f64> = j.metal.iter().filter_map(|p| { let (a, b) = p.size(); if (b.z - a.z).abs() < tol { Some(a.z) } else { None } }).collect(); flats.sort_by(f64::total_cmp); flats.dedup_by(|a, b| (*a - *b).abs() < tol);
        let skins = flats.iter().map(|&z| { let k = close(2, z); let mut on = vec![false; m[0] * m[1]]; for y in 0..m[1] { for i in 0..m[0] { let p = v3(mid(0, i), mid(1, y), z); let at = i + n[0] * (y + n[1] * k); on[i + m[0] * y] = j.metal.iter().any(|q| q.has(p, tol)) && cb[0][at] == 0.0 && cb[0][at + n[0]] == 0.0 && cb[1][at] == 0.0 && cb[1][at + 1] == 0.0; } } Skin { k, sum: vec![[0.0; 8]; m[0] * m[1]], on } }).collect();
        let mid_f = (j.from + j.to) * 0.5; let wide = 0.483 / ((j.to - j.from) * 0.5); let skip = ((1.0 / (j.to * 1.4 * 9.0 * dt)) as usize).max(1);
        Ok(Waves { n, dt, step: 0, share: 1.0, e: [zero(), zero(), zero()], h: [zero(), zero(), zero()], ca, cb, rh, re, pe, ph, soak, port, cols, gap: gaps, ohms: pt.ohms, axis: c, mid: mid_f, wide, late: 3.4 * wide, top: 0.0, v: vec![], faces, skins, skip, at: j.at, sigma: j.sigma, over: 0, x })
    }
    fn push(&self, t: f64) -> f64 { let u = (t - self.late) / self.wide; (-u * u).exp() * (2.0 * PI * self.mid * (t - self.late)).sin() }
    /// The layers at the edges, for one half of a step.
    fn soaked(&mut self, up: bool) {
        let n = self.n; let st = [1, n[0], n[0] * n[1]]; let k = (self.dt / MU0) as f32;
        for (c, a, end, all) in self.soak.iter_mut() { let (c, a) = (*c, *a); let half = all.len() / 2; let psi = if up { &mut all[..half] } else { &mut all[half..] }; let s = 3 - c - a; let sign = if a == (c + 1) % 3 { 1f32 } else { -1.0 }; let [bs, cs] = if up { &self.pe[a] } else { &self.ph[a] }; let gaps = if up { &self.re[a] } else { &self.rh[a] };
            let (to, from) = if up { (&mut self.e[c], &self.h[s]) } else { (&mut self.h[c], &self.e[s]) }; let cb = &self.cb[c]; let first = if *end { n[a] - 1 - P } else { if up { 1 } else { 0 } }; let last = if *end { n[a] - 1 } else { P + up as usize }; let base = if *end { n[a] - 1 - P } else { 0 };
            let r = |b: usize| if b == a { (first, last) } else { (if up && b != c { 1 } else { 0 }, n[b] - 1) }; let (rx, ry, rz) = (r(0), r(1), r(2)); let mut z = n; z[a] = P + 1; let sa = st[a];
            // Along x the layer is only eight boxes deep, so each row is one short sum of a fixed size.
            if a == 0 { let b: [f32; P] = std::array::from_fn(|i| bs[first + i]); let r: [f32; P] = std::array::from_fn(|i| cs[first + i] * gaps[first + i]); let (lift, off) = (if up { 0 } else { sa }, if up { sa } else { 0 }); let mut rows = psi.chunks_exact_mut(P);
                for kz in rz.0..rz.1 { for ky in ry.0..ry.1 { let at = first + n[0] * (ky + n[1] * kz); let p: &mut [f32; P] = rows.next().unwrap().try_into().unwrap(); let t: &mut [f32; P] = (&mut to[at..at + P]).try_into().unwrap(); let g: &[f32; P] = from[at + lift..at + lift + P].try_into().unwrap(); let h: &[f32; P] = from[at - off..at - off + P].try_into().unwrap();
                    for i in 0..P { p[i] = b[i] * p[i] + r[i] * (g[i] - h[i]); } if up { let cb: &[f32; P] = cb[at..at + P].try_into().unwrap(); for i in 0..P { t[i] += cb[i] * sign * p[i]; } } else { let ks = -k * sign; for i in 0..P { t[i] += ks * p[i]; } } } } continue; }
            for kz in rz.0..rz.1 { for ky in ry.0..ry.1 { let row = n[0] * (ky + n[1] * kz); let own = |i: usize| { let mut o = [i, ky, kz]; o[a] -= base; o[0] + z[0] * (o[1] + z[1] * o[2]) }; let p0 = own(rx.0); let len = rx.1 - rx.0; let p = &mut psi[p0..p0 + len]; let at = row + rx.0; let t = &mut to[at..at + len];
                let (g, h) = if up { (&from[at..at + len], &from[at - sa..at - sa + len]) } else { (&from[at + sa..at + sa + len], &from[at..at + len]) }; let (p, t, g, h, cb) = (&mut p[..len], &mut t[..len], &g[..len], &h[..len], &cb[at..at + len]);
                // The same sum either way round. Lists cut to one length let it be done four or more at a time.
                let q = if a == 1 { ky } else { kz }; let (b, c) = (bs[q], cs[q] * gaps[q]); for i in 0..len { p[i] = b * p[i] + c * (g[i] - h[i]); }
                if up { for i in 0..len { t[i] += cb[i] * sign * p[i]; } } else { let ks = -k * sign; for i in 0..len { t[i] += ks * p[i]; } }
            } } }
    }
    fn tick(&mut self) {
        let n = self.n; let st = [1, n[0], n[0] * n[1]]; let k = (self.dt / MU0) as f32; let w = n[0] - 1; let (mut ra, mut rb) = (vec![0f32; w], vec![0f32; w]);
        for c in 0..3 { let (a, b) = ((c + 1) % 3, (c + 2) % 3); let (sa, sb) = (st[a], st[b]); let h = &mut self.h[c]; let (p, q) = (&self.e[b], &self.e[a]); if a == 0 { for i in 0..w { ra[i] = self.rh[0][i] * k; } } if b == 0 { for i in 0..w { rb[i] = self.rh[0][i] * k; } }
            for z in 0..n[2] - 1 { if a == 2 { ra.fill(self.rh[2][z] * k); } if b == 2 { rb.fill(self.rh[2][z] * k); } for y in 0..n[1] - 1 { if a == 1 { ra.fill(self.rh[1][y] * k); } if b == 1 { rb.fill(self.rh[1][y] * k); } let at = n[0] * (y + n[1] * z);
                let (h, p0, p1, q0, q1, ra, rb) = (&mut h[at..at + w], &p[at..at + w], &p[at + sa..at + sa + w], &q[at..at + w], &q[at + sb..at + sb + w], &ra[..w], &rb[..w]); for i in 0..w { h[i] -= (p1[i] - p0[i]) * ra[i] - (q1[i] - q0[i]) * rb[i]; } } } }
        self.soaked(false); let was = self.volts();
        for c in 0..3 { let (a, b) = ((c + 1) % 3, (c + 2) % 3); let (sa, sb) = (st[a], st[b]); let e = &mut self.e[c]; let (p, q) = (&self.h[b], &self.h[a]); let x0 = if c == 0 { 0 } else { 1 }; let w = n[0] - 1 - x0; if a == 0 { ra[..w].copy_from_slice(&self.re[0][x0..x0 + w]); } if b == 0 { rb[..w].copy_from_slice(&self.re[0][x0..x0 + w]); }
            for z in if c == 2 { 0 } else { 1 }..n[2] - 1 { if a == 2 { ra.fill(self.re[2][z]); } if b == 2 { rb.fill(self.re[2][z]); } for y in if c == 1 { 0 } else { 1 }..n[1] - 1 { if a == 1 { ra.fill(self.re[1][y]); } if b == 1 { rb.fill(self.re[1][y]); } let at = x0 + n[0] * (y + n[1] * z);
                let (e, ca, cb, p0, p1, q0, q1, ra, rb) = (&mut e[at..at + w], &self.ca[c][at..at + w], &self.cb[c][at..at + w], &p[at - sa..at - sa + w], &p[at..at + w], &q[at - sb..at - sb + w], &q[at..at + w], &ra[..w], &rb[..w]); for i in 0..w { e[i] = ca[i] * e[i] + cb[i] * ((p1[i] - p0[i]) * ra[i] - (q1[i] - q0[i]) * rb[i]); } } } }
        self.soaked(true); let s = self.push((self.step as f64 + 0.5) * self.dt); let c = self.axis; for &(at, g) in &self.port { self.e[c][at] += self.cb[c][at] * g * s as f32; }
        let v = 0.5 * (was + self.volts()); self.v.push([v, (s - v) / self.ohms]); self.step += 1; if self.step % self.skip == 0 { self.catch(); }
    }
    /// Volts across the gap, averaged over its width.
    fn volts(&self) -> f64 { self.gap.iter().map(|&(at, d)| -(self.e[self.axis][at] as f64) * d).sum::<f64>() / self.cols }
    fn catch(&mut self) {
        let n = self.n; let st = [1, n[0], n[0] * n[1]]; let w = 2.0 * PI * self.at; let d = self.dt * self.skip as f64; let (pe, ph) = (Cx::turn(-w * self.step as f64 * self.dt) * d, Cx::turn(-w * (self.step as f64 - 0.5) * self.dt) * d); let (e, h) = (&self.e, &self.h);
        for f in self.faces.iter_mut() { let a = f.a; let (b, c) = ((a + 1) % 3, (a + 2) % 3); let (sa, sb, sc) = (st[a], st[b], st[c]); let l = &self.x[a]; let near = ((l[f.at] - l[f.at - 1]) / (l[f.at + 1] - l[f.at - 1])) as f32; let mut i = 0; let base = f.at * sa;
            for q in f.c[0]..f.c[1] { for p in f.b[0]..f.b[1] { let o = base + p * sb + q * sc; let eb = 0.5 * (e[b][o] + e[b][o + sc]); let ec = 0.5 * (e[c][o] + e[c][o + sb]); let hb = 0.5 * ((h[b][o] + h[b][o + sb]) * near + (h[b][o - sa] + h[b][o + sb - sa]) * (1.0 - near)); let hc = 0.5 * ((h[c][o] + h[c][o + sc]) * near + (h[c][o - sa] + h[c][o + sc - sa]) * (1.0 - near));
                let s = &mut f.sum[i]; i += 1; for (k, (v, t)) in [(eb, pe), (ec, pe), (hb, ph), (hc, ph)].into_iter().enumerate() { s[2 * k] += v as f64 * t.re; s[2 * k + 1] += v as f64 * t.im; } } } }
        for s in self.skins.iter_mut() { let m = n[0] - 1; for (i, t) in s.sum.iter_mut().enumerate() { if !s.on[i] { continue; } let o = i % m + n[0] * (i / m) + s.k * st[2]; let f = |o: usize| (0.5 * (h[0][o] + h[0][o + 1]), 0.5 * (h[1][o] + h[1][o + n[0]])); let (u, d) = (f(o), f(o - st[2])); for (k, v) in [u.0, u.1, d.0, d.1].into_iter().enumerate() { t[2 * k] += v as f64 * ph.re; t[2 * k + 1] += v as f64 * ph.im; } } }
    }
    /// Runs on for some steps. True once the burst has died away.
    pub fn run(&mut self, steps: usize) -> bool {
        for _ in 0..steps { self.tick(); if self.step % 50 == 0 { let s: f64 = self.e.iter().map(|e| e.iter().map(|v| v * v).sum::<f32>() as f64).sum(); if !s.is_finite() { self.share = f64::NAN; return true; } self.top = self.top.max(s); self.share = s / self.top.max(1e-300); if self.step as f64 * self.dt > self.late * 2.0 && self.share < 1e-4 { self.over += 1; if self.over >= 2 { return true; } } else { self.over = 0; } } } false
    }
    /// Volts and amps at the feed at one frequency.
    pub fn port(&self, hz: f64) -> (Cx, Cx) { let turn = Cx::turn(-2.0 * PI * hz * self.dt); let mut p = Cx::turn(-PI * hz * self.dt) * self.dt; let (mut v, mut i) = (Cx::ZERO, Cx::ZERO); for t in &self.v { v += p * t[0]; i += p * t[1]; p = p * turn; } (v, i) }
    /// Watts taken in at the frequency its pattern is for.
    pub fn put(&self) -> f64 { let (v, i) = self.port(self.at); 0.5 * (v * i.conj()).re }
    /// The field far away in one direction, times the distance, as `Net::far` gives it.
    pub fn far(&self, th: f64, ph: f64) -> [Cx; 2] {
        let k = 2.0 * PI * self.at / C0; let ((st, ct), (sp, cp)) = (th.sin_cos(), ph.sin_cos()); let r = [st * cp, st * sp, ct]; let (mut n, mut l) = ([Cx::ZERO; 3], [Cx::ZERO; 3]); let turn = |a: usize, v: f64| Cx::turn(k * r[a] * v); let c0 = |i: usize, s: &[f64; 8]| cx(s[2 * i], s[2 * i + 1]);
        for f in &self.faces { let a = f.a; let (b, c) = ((a + 1) % 3, (a + 2) % 3); let pb: Vec<Cx> = (f.b[0]..f.b[1]).map(|i| turn(b, (self.x[b][i] + self.x[b][i + 1]) * 0.5) * gap(&self.x[b], i)).collect(); let wide = pb.len(); let mut sum = [Cx::ZERO; 4]; for (q, row) in f.sum.chunks_exact(wide).enumerate() { let mut t = [Cx::ZERO; 4]; for (s, p) in row.iter().zip(&pb) { for (i, t) in t.iter_mut().enumerate() { *t += c0(i, s) * *p; } } let i = f.c[0] + q; let g = turn(c, (self.x[c][i] + self.x[c][i + 1]) * 0.5) * gap(&self.x[c], i); for i in 0..4 { sum[i] += t[i] * g; } }
            let g = turn(a, self.x[a][f.at]) * f.out; /* Facing along a: n × H is (-Hc, Hb) and -n × E is (Ec, -Eb). */ n[b] -= sum[3] * g; n[c] += sum[2] * g; l[b] += sum[1] * g; l[c] -= sum[0] * g; }
        let up = |v: &[Cx; 3]| v[0] * (ct * cp) + v[1] * (ct * sp) - v[2] * st; let side = |v: &[Cx; 3]| v[1] * cp - v[0] * sp; let q = cx(0.0, k / (4.0 * PI)); [-(q * (side(&l) + up(&n) * ETA)), q * (up(&l) - side(&n) * ETA)]
    }
    /// Watts turned to heat in the metal, worked out from the current on its skin.
    pub fn warm(&self) -> f64 { if self.sigma <= 0.0 { return 0.0; } let r = (PI * self.at * MU0 / self.sigma).sqrt(); let m = self.n[0] - 1; self.skins.iter().map(|s| s.sum.iter().enumerate().filter(|(i, _)| s.on[*i]).map(|(i, t)| 0.5 * r * t.iter().map(|v| v * v).sum::<f64>() * gap(&self.x[0], i % m) * gap(&self.x[1], i / m)).sum::<f64>()).sum() }
    /// Sheets of metal, lowest first: how high, and amps a metre on each patch, or -1 where there's no metal.
    pub fn skins(&self) -> Vec<(f64, Vec<f64>)> { self.skins.iter().map(|s| (self.x[2][s.k], s.sum.iter().zip(&s.on).map(|(t, on)| if *on { ((t[0] - t[4]).powi(2) + (t[1] - t[5]).powi(2) + (t[2] - t[6]).powi(2) + (t[3] - t[7]).powi(2)).sqrt() } else { -1.0 }).collect())).collect() }
}
