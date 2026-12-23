//! Strength, stiffness, buckling and vibration of anything made of long members: arms, legs, spars, rails, shelves, tubes.
use crate::{math::*, sym::*};

#[derive(Clone, Copy, Debug)]
pub struct Section { pub a: f64, pub iy: f64, pub iz: f64, pub j: f64, /** Twist over this is the shear at its worst spot. */ pub wt: f64, pub cy: f64, pub cz: f64, pub ks: f64, pub e: f64, pub g: f64, pub rho: f64 }
impl Section {
    /// Solid rectangle, `b` across local y and `h` along local z.
    pub fn bar(b: f64, h: f64, e: f64, g: f64, rho: f64) -> Section { let (s, l) = (b.min(h), b.max(h)); let j = l * s.powi(3) * (1.0 / 3.0 - 0.21 * s / l * (1.0 - (s / l).powi(4) / 12.0)); let r = s / l; /* The middle of the wide face works hardest (Roark, table 10.7). */ let wt = l * s * s / (3.0 * (1.0 + 0.6095 * r + 0.8865 * r * r - 1.8023 * r.powi(3) + 0.91 * r.powi(4))); Section { a: b * h, iy: b * h.powi(3) / 12.0, iz: h * b.powi(3) / 12.0, j, wt, cy: b / 2.0, cz: h / 2.0, ks: 5.0 / 6.0, e, g, rho } }
    /// Round tube, or a rod when `wall` reaches the middle.
    pub fn tube(d: f64, wall: f64, e: f64, g: f64, rho: f64) -> Section { let di = (d - 2.0 * wall).max(0.0); let pi = std::f64::consts::PI; let i = pi * (d.powi(4) - di.powi(4)) / 64.0; Section { a: pi * (d * d - di * di) / 4.0, iy: i, iz: i, j: 2.0 * i, wt: 4.0 * i / d, cy: d / 2.0, cz: d / 2.0, ks: if di > 0.0 { 0.5 } else { 0.9 }, e, g, rho } }
    /// Rectangular tube.
    pub fn boxed(b: f64, h: f64, t: f64, e: f64, g: f64, rho: f64) -> Section { let (bi, hi) = (b - 2.0 * t, h - 2.0 * t); let (bm, hm) = (b - t, h - t); Section { a: b * h - bi * hi, iy: (b * h.powi(3) - bi * hi.powi(3)) / 12.0, iz: (h * b.powi(3) - hi * bi.powi(3)) / 12.0, j: 2.0 * t * (bm * hm).powi(2) / (bm + hm), wt: 2.0 * bm * hm * t, cy: b / 2.0, cz: h / 2.0, ks: 0.44, e, g, rho } }
}
#[derive(Clone, Debug)]
pub struct Member { pub a: usize, pub b: usize, pub sec: Section, pub up: V3 }
#[derive(Clone, Default)]
pub struct Frame { pub nodes: Vec<V3>, pub members: Vec<Member>, pub fixed: Vec<[bool; 6]>, pub lumps: Vec<(usize, f64, f64)> }
/// One set of loads: forces and moments on nodes, plus an acceleration felt by all mass.
#[derive(Clone, Default)]
pub struct Case { pub loads: Vec<(usize, V3, V3)>, pub felt: V3 }
#[derive(Clone, Debug, Default)]
pub struct Answer { pub move_: Vec<[f64; 6]>, pub stress: Vec<f64>, pub axial: Vec<f64>, pub reaction: Vec<(usize, V3, V3)> }

type K12 = [[f64; 12]; 12];
fn axes(m: &Member, nodes: &[V3]) -> (M3, f64) {
    let d = nodes[m.b] - nodes[m.a]; let l = d.norm(); let x = d * (1.0 / l);
    let z = m.up - x * m.up.dot(x); let z = if z.norm() > 1e-6 { z.unit() } else { x.side() }; (M3(x, z.cross(x), z), l)
}
fn stiff(s: &Section, l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let mut set = |i: usize, j: usize, x: f64| { k[i][j] = x; k[j][i] = x; };
    let ea = s.e * s.a / l; let gj = s.g * s.j / l;
    set(0, 0, ea); set(6, 6, ea); set(0, 6, -ea); set(3, 3, gj); set(9, 9, gj); set(3, 9, -gj);
    for (i, v, t, w, u, f) in [(s.iz, 1, 5, 7, 11, 1.0), (s.iy, 2, 4, 8, 10, -1.0)] {
        let p = if s.ks > 0.0 { 12.0 * s.e * i / (s.g * s.a * s.ks * l * l) } else { 0.0 }; let q = s.e * i / (1.0 + p);
        let (a, b, c, d) = (12.0 * q / l.powi(3), f * 6.0 * q / (l * l), (4.0 + p) * q / l, (2.0 - p) * q / l);
        set(v, v, a); set(v, t, b); set(v, w, -a); set(v, u, b); set(t, t, c); set(t, w, -b); set(t, u, d); set(w, w, a); set(w, u, -b); set(u, u, c);
    }
    k
}
fn mass(s: &Section, l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let mut set = |i: usize, j: usize, x: f64| { k[i][j] = x; k[j][i] = x; };
    let m = s.rho * s.a * l; let p = s.rho * (s.iy + s.iz) * l;
    set(0, 0, m / 3.0); set(6, 6, m / 3.0); set(0, 6, m / 6.0); set(3, 3, p / 3.0); set(9, 9, p / 3.0); set(3, 9, p / 6.0);
    let c = m / 420.0;
    for (v, t, w, u, f) in [(1, 5, 7, 11, 1.0), (2, 4, 8, 10, -1.0)] { set(v, v, 156.0 * c); set(v, t, f * 22.0 * l * c); set(v, w, 54.0 * c); set(v, u, f * -13.0 * l * c); set(t, t, 4.0 * l * l * c); set(t, w, f * 13.0 * l * c); set(t, u, -3.0 * l * l * c); set(w, w, 156.0 * c); set(w, u, f * -22.0 * l * c); set(u, u, 4.0 * l * l * c); }
    k
}
/// Extra stiffness from pulling on a member. Pushing on it takes the same amount away, which is what buckling is.
fn string(n: f64, l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let mut set = |i: usize, j: usize, x: f64| { k[i][j] = x; k[j][i] = x; }; let c = n / l;
    for (v, t, w, u, f) in [(1, 5, 7, 11, 1.0), (2, 4, 8, 10, -1.0)] { set(v, v, 1.2 * c); set(v, t, f * 0.1 * l * c); set(v, w, -1.2 * c); set(v, u, f * 0.1 * l * c); set(t, t, 2.0 * l * l / 15.0 * c); set(t, w, f * -0.1 * l * c); set(t, u, -l * l / 30.0 * c); set(w, w, 1.2 * c); set(w, u, f * -0.1 * l * c); set(u, u, 2.0 * l * l / 15.0 * c); }
    k
}
fn turned(k: &K12, r: M3) -> K12 {
    let t = [[r.0.x, r.0.y, r.0.z], [r.1.x, r.1.y, r.1.z], [r.2.x, r.2.y, r.2.z]]; let mut a = [[0.0; 12]; 12]; let mut o = [[0.0; 12]; 12];
    for i in 0..12 { for b in 0..4 { for j in 0..3 { a[i][b * 3 + j] = (0..3).map(|m| k[i][b * 3 + m] * t[m][j]).sum(); } } }
    for b in 0..4 { for i in 0..3 { for j in 0..12 { o[b * 3 + i][j] = (0..3).map(|m| t[m][i] * a[b * 3 + m][j]).sum(); } } }
    o
}

pub struct Solved { eq: Vec<i32>, start: Vec<usize>, k: Sky, raw: Sky }
impl Frame {
    pub fn node(&mut self, p: V3) -> usize { self.nodes.push(p); self.fixed.push([false; 6]); self.nodes.len() - 1 }
    pub fn member(&mut self, a: usize, b: usize, sec: Section, up: V3) { self.members.push(Member { a, b, sec, up }); }
    /// Splits a straight member into `n` pieces and returns all its nodes, ends included.
    pub fn run(&mut self, a: usize, b: usize, sec: Section, up: V3, n: usize) -> Vec<usize> { let (pa, pb) = (self.nodes[a], self.nodes[b]); let mut out = vec![a]; for i in 1..n { let p = pa + (pb - pa) * (i as f64 / n as f64); let k = self.node(p); out.push(k); } out.push(b); for w in out.windows(2) { self.member(w[0], w[1], sec, up); } out }

    fn number(&self) -> (Vec<i32>, Vec<usize>) {
        // Neighbours get nearby numbers, so the matrix stays thin.
        let n = self.nodes.len(); let mut near = vec![vec![]; n]; for m in &self.members { near[m.a].push(m.b); near[m.b].push(m.a); }
        let mut seen = vec![false; n]; let mut order = vec![]; let mut by: Vec<usize> = (0..n).collect(); by.sort_by_key(|&i| near[i].len());
        for s in by { if seen[s] { continue; } seen[s] = true; let mut at = order.len(); order.push(s); while at < order.len() { let i = order[at]; at += 1; let mut l = near[i].clone(); l.sort_by_key(|&j| near[j].len()); for j in l { if !seen[j] { seen[j] = true; order.push(j); } } } }
        order.reverse(); let mut eq = vec![-1; n * 6]; let mut c = 0; for &i in &order { for d in 0..6 { if !self.fixed[i][d] { eq[i * 6 + d] = c; c += 1; } } }
        let mut start: Vec<usize> = (0..c as usize).collect();
        let mut tie = |nodes: &[usize]| { let e: Vec<usize> = nodes.iter().flat_map(|&i| (0..6).map(move |d| i * 6 + d)).filter_map(|k| if eq[k] >= 0 { Some(eq[k] as usize) } else { None }).collect(); if let Some(&lo) = e.iter().min() { for i in e { start[i] = start[i].min(lo); } } };
        for m in &self.members { tie(&[m.a, m.b]); } for i in 0..n { tie(&[i]); }
        (eq, start)
    }
    fn gather(&self, eq: &[i32], start: &[usize], f: impl Fn(usize, &Member, f64) -> K12) -> Sky {
        let mut k = Sky::new(start.to_vec());
        for (i, m) in self.members.iter().enumerate() { let (r, l) = axes(m, &self.nodes); let g = turned(&f(i, m, l), r); let d: Vec<i32> = (0..12).map(|c| eq[if c < 6 { m.a * 6 + c } else { m.b * 6 + c - 6 }]).collect(); for a in 0..12 { for b in 0..=a { if d[a] >= 0 && d[b] >= 0 { k.add(d[a] as usize, d[b] as usize, g[a][b]); } } } }
        k
    }
    pub fn solve(&self) -> Result<Solved, String> {
        let (eq, start) = self.number(); let raw = self.gather(&eq, &start, |_, m, l| stiff(&m.sec, l)); let mut k = raw.clone();
        k.factor().map_err(|i| { let d = eq.iter().position(|&e| e == i as i32).unwrap_or(0); format!("nothing stops node {} from moving", d / 6) })?;
        Ok(Solved { eq, start, k, raw })
    }
    pub fn load(&self, s: &Solved, c: &Case) -> Answer {
        let mut f = vec![0.0; self.nodes.len() * 6];
        for (n, p, m) in &c.loads { for d in 0..3 { f[n * 6 + d] += p.at(d); f[n * 6 + 3 + d] += m.at(d); } }
        let mut ends = vec![[0.0; 12]; self.members.len()];
        if c.felt != V3::ZERO {
            for (i, m) in self.members.iter().enumerate() { let (r, l) = axes(m, &self.nodes); let w = r * c.felt * (m.sec.rho * m.sec.a); let e = &mut ends[i]; // evenly spread load, held at both ends
                for (b, s) in [(0, 1.0), (6, -1.0)] { e[b] = w.x * l / 2.0; e[b + 1] = w.y * l / 2.0; e[b + 2] = w.z * l / 2.0; e[b + 5] = s * w.y * l * l / 12.0; e[b + 4] = -s * w.z * l * l / 12.0; }
                for b in 0..4 { let g = r.inv(v3(e[b * 3], e[b * 3 + 1], e[b * 3 + 2])); let n = if b < 2 { m.a } else { m.b }; for d in 0..3 { f[n * 6 + (b % 2) * 3 + d] += g.at(d); } } }
            for &(n, m, _) in &self.lumps { for d in 0..3 { f[n * 6 + d] += m * c.felt.at(d); } }
        }
        let mut x = vec![0.0; s.k.n]; for (i, &e) in s.eq.iter().enumerate() { if e >= 0 { x[e as usize] = f[i]; } }
        s.k.solve(&mut x);
        let u: Vec<f64> = s.eq.iter().map(|&e| if e >= 0 { x[e as usize] } else { 0.0 }).collect();
        let mut a = Answer { move_: u.chunks(6).map(|c| [c[0], c[1], c[2], c[3], c[4], c[5]]).collect(), ..Default::default() }; let mut back = f.iter().map(|x| -x).collect::<Vec<_>>();
        for (i, m) in self.members.iter().enumerate() {
            let (r, l) = axes(m, &self.nodes); let k = stiff(&m.sec, l); let mut d = [0.0; 12];
            for b in 0..4 { let n = if b < 2 { m.a } else { m.b }; let g = r * V3::from(&u[n * 6 + (b % 2) * 3..]); for c in 0..3 { d[b * 3 + c] = g.at(c); } }
            let raw: Vec<f64> = (0..12).map(|a| (0..12).map(|b| k[a][b] * d[b]).sum::<f64>()).collect(); let q: Vec<f64> = (0..12).map(|a| raw[a] - ends[i][a]).collect();
            for b in 0..4 { let g = r.inv(v3(raw[b * 3], raw[b * 3 + 1], raw[b * 3 + 2])); let n = if b < 2 { m.a } else { m.b }; for d in 0..3 { back[n * 6 + (b % 2) * 3 + d] += g.at(d); } }
            let s = &m.sec; let at = |o: usize| { let (n, my, mz, t) = (q[o].abs(), q[o + 4].abs(), q[o + 5].abs(), q[o + 3].abs()); let bend = n / s.a + my * s.cz / s.iy + mz * s.cy / s.iz; let shear = t / s.wt + 1.5 * q[o + 1].hypot(q[o + 2]) / s.a; (bend * bend, 3.0 * shear * shear) };
            let ((b0, t0), (b1, t1)) = (at(0), at(6)); a.stress.push((b0 + t0).max(b1 + t1).sqrt()); a.axial.push((q[6] - q[0]) / 2.0);
        }
        for n in 0..self.nodes.len() { if self.fixed[n].iter().any(|x| *x) { a.reaction.push((n, V3::from(&back[n * 6..]), V3::from(&back[n * 6 + 3..]))); } }
        a
    }
    /// Natural frequencies in Hz with their shapes. Works for things that fly too: rigid motions are left out.
    pub fn ring(&self, want: usize) -> Vec<(f64, Vec<[f64; 6]>)> {
        let (eq, start) = self.number(); let k = self.gather(&eq, &start, |_, m, l| stiff(&m.sec, l)); let mut m = self.gather(&eq, &start, |_, m, l| mass(&m.sec, l));
        for &(n, kg, i) in &self.lumps { for d in 0..6 { let e = eq[n * 6 + d]; if e >= 0 { m.add(e as usize, e as usize, if d < 3 { kg } else { i }); } } }
        let free = !self.fixed.iter().any(|f| f.iter().any(|x| *x)); let n = k.n; let ones = vec![1.0; n]; let (tk, tm): (f64, f64) = { let a = k.mul(&ones); let b = m.mul(&ones); (a.iter().map(|x| x.abs()).sum(), b.iter().map(|x| x.abs()).sum()) };
        let shift = if free { (tk / tm).max(1.0) * 1e-3 + 100.0 } else { 0.0 }; let mut f = k.plus(&m, shift); if f.factor().is_err() { f = k.plus(&m, shift + 1000.0); if f.factor().is_err() { return vec![]; } let s = shift + 1000.0; return self.shapes(&eq, modes(n, want + 6, |x| f.solve(x), |x| k.plus(&m, s).mul(x), |x| m.mul(x)), s, want); }
        let ks = k.plus(&m, shift); let found = modes(n, if free { want + 6 } else { want }, |x| f.solve(x), |x| ks.mul(x), |x| m.mul(x));
        self.shapes(&eq, found, shift, want)
    }
    fn shapes(&self, eq: &[i32], found: Vec<(f64, Vec<f64>)>, shift: f64, want: usize) -> Vec<(f64, Vec<[f64; 6]>)> {
        let top = found.iter().map(|f| f.0 - shift).fold(0.0, f64::max);
        found.into_iter().map(|(w, x)| ((w - shift).max(0.0), x)).filter(|(w, _)| *w > top * 1e-6 && *w > 1.0).take(want).map(|(w, x)| { let big = x.iter().fold(0.0f64, |m, a| m.max(a.abs())).max(1e-300); (w.sqrt() / std::f64::consts::TAU, (0..self.nodes.len()).map(|n| { let mut o = [0.0; 6]; for d in 0..6 { let e = eq[n * 6 + d]; if e >= 0 { o[d] = x[e as usize] / big; } } o }).collect()) }).collect()
    }
    /// How many times over this load could grow before something buckles. None if nothing is being squashed.
    pub fn buckle(&self, s: &Solved, a: &Answer) -> Option<(f64, Vec<[f64; 6]>)> {
        if a.axial.iter().all(|n| *n > -1e-9) { return None; }
        let g = self.gather(&s.eq, &s.start, |i, _, l| string(-a.axial[i], l));
        let m = modes(s.k.n, 1, |x| s.k.solve(x), |x| s.raw.mul(x), |x| g.mul(x)); m.into_iter().next().map(|(l, x)| { let big = x.iter().fold(0.0f64, |m, a| m.max(a.abs())).max(1e-300); (l, (0..self.nodes.len()).map(|n| { let mut o = [0.0; 6]; for d in 0..6 { let e = s.eq[n * 6 + d]; if e >= 0 { o[d] = x[e as usize] / big; } } o }).collect()) })
    }
    pub fn weight(&self) -> f64 { self.members.iter().map(|m| m.sec.rho * m.sec.a * (self.nodes[m.a] - self.nodes[m.b]).norm()).sum::<f64>() + self.lumps.iter().map(|l| l.1).sum::<f64>() }
}
