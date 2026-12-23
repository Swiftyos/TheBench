//! Chunky parts, cut into little cubes: strength, heat, and shaving away material that does no work.
//!
//! Eight-corner bricks with extra bending shapes (Wilson), so even one cube through the thickness bends properly.
//! Solved by conjugate gradients with a multigrid helper, without ever writing the big matrix down.
use crate::{math::*, sym::eigen};

/// Stiffness of a unit cube for E = 1, plus what is needed to recover stress.
pub struct Brick { pub k: [[f64; 24]; 24], b: [[[f64; 24]; 6]; 8], d: [[f64; 6]; 6] }
const CORNER: [[f64; 3]; 8] = [[-1.0, -1.0, -1.0], [1.0, -1.0, -1.0], [-1.0, 1.0, -1.0], [1.0, 1.0, -1.0], [-1.0, -1.0, 1.0], [1.0, -1.0, 1.0], [-1.0, 1.0, 1.0], [1.0, 1.0, 1.0]];
impl Brick {
    pub fn new(nu: f64) -> Brick {
        let l = nu / ((1.0 + nu) * (1.0 - 2.0 * nu)); let m = 0.5 / (1.0 + nu); let mut d = [[0.0; 6]; 6];
        for i in 0..3 { for j in 0..3 { d[i][j] = l + if i == j { 2.0 * m } else { 0.0 }; } d[i + 3][i + 3] = m; }
        // Strain from the gradient of a shape function, for each of its three directions.
        let put = |g: [f64; 3], b: &mut [[f64; 33]; 6], c: usize| { b[0][c] = g[0]; b[1][c + 1] = g[1]; b[2][c + 2] = g[2]; b[3][c + 1] = g[2]; b[3][c + 2] = g[1]; b[4][c] = g[2]; b[4][c + 2] = g[0]; b[5][c] = g[1]; b[5][c + 1] = g[0]; };
        let at = |x: [f64; 3]| { let mut b = [[0.0; 33]; 6]; for (n, c) in CORNER.iter().enumerate() { let f = |i: usize| 1.0 + c[i] * x[i]; put([c[0] * f(1) * f(2) / 4.0, c[1] * f(0) * f(2) / 4.0, c[2] * f(0) * f(1) / 4.0], &mut b, n * 3); } for i in 0..3 { let mut g = [0.0; 3]; g[i] = -4.0 * x[i]; put(g, &mut b, 24 + i * 3); } b };
        let q = 1.0 / 3f64.sqrt(); let mut full = [[0.0; 33]; 33];
        for c in &CORNER { let b = at([c[0] * q, c[1] * q, c[2] * q]); let mut db = [[0.0; 33]; 6]; for i in 0..6 { for j in 0..33 { db[i][j] = (0..6).map(|k| d[i][k] * b[k][j]).sum(); } } for i in 0..33 { for j in 0..33 { full[i][j] += (0..6).map(|k| b[k][i] * db[k][j]).sum::<f64>() / 8.0; } } }
        // The nine inner shapes answer to nobody outside, so solve them out.
        let mut a = [[0.0; 33]; 9]; for i in 0..9 { a[i] = full[24 + i]; }
        for i in 0..9 { let p = a[i][24 + i]; for j in 0..33 { a[i][j] /= p; } for r in 0..9 { if r != i { let f = a[r][24 + i]; if f != 0.0 { for j in 0..33 { a[r][j] -= f * a[i][j]; } } } } }
        let mut k = [[0.0; 24]; 24]; for i in 0..24 { for j in 0..24 { k[i][j] = full[i][j] - (0..9).map(|r| full[i][24 + r] * a[r][j]).sum::<f64>(); } }
        let mut b = [[[0.0; 24]; 6]; 8]; for (n, c) in CORNER.iter().enumerate() { let f = at(*c); for i in 0..6 { for j in 0..24 { b[n][i][j] = f[i][j] - (0..9).map(|r| f[i][24 + r] * a[r][j]).sum::<f64>(); } } }
        Brick { k, b, d }
    }
}

struct Level { nx: usize, ny: usize, nz: usize, e: Vec<f64>, live: Vec<u32>, fixed: Vec<bool>, diag: Vec<f64>, big: f64, x: Vec<f64>, r: Vec<f64>, t: Vec<f64> }
impl Level {
    fn node(&self, i: usize, j: usize, k: usize) -> usize { (k * (self.ny + 1) + j) * (self.nx + 1) + i }
    fn nodes(&self) -> usize { (self.nx + 1) * (self.ny + 1) * (self.nz + 1) }
    fn corners(&self) -> [usize; 8] { let (a, b) = (self.nx + 1, (self.nx + 1) * (self.ny + 1)); [0, 1, a, a + 1, b, b + 1, a + b, a + b + 1] }
    fn first(&self, c: usize) -> usize { let (i, j, k) = (c % self.nx, c / self.nx % self.ny, c / self.nx / self.ny); self.node(i, j, k) }
    fn mul(&self, br: &Brick, x: &[f64], y: &mut [f64]) {
        y.iter_mut().for_each(|v| *v = 0.0); let cs = self.corners();
        for &c in &self.live {
            let c = c as usize; let n = self.first(c); let e = self.e[c]; let mut u = [0.0; 24];
            for (a, o) in cs.iter().enumerate() { let p = (n + o) * 3; u[a * 3] = x[p]; u[a * 3 + 1] = x[p + 1]; u[a * 3 + 2] = x[p + 2]; }
            let mut f = [0.0; 24]; for (j, uj) in u.iter().enumerate() { let w = uj * e; let col = &br.k[j]; for i in 0..24 { f[i] += col[i] * w; } }
            for (a, o) in cs.iter().enumerate() { let p = (n + o) * 3; y[p] += f[a * 3]; y[p + 1] += f[a * 3 + 1]; y[p + 2] += f[a * 3 + 2]; }
        }
        for (i, f) in self.fixed.iter().enumerate() { if *f { y[i] = 0.0; } }
    }
    fn prepare(&mut self, br: &Brick) {
        self.live = (0..self.e.len()).filter(|&c| self.e[c] > 0.0).map(|c| c as u32).collect(); let n = self.nodes() * 3; self.diag = vec![0.0; n]; let cs = self.corners();
        for &c in &self.live { let p = self.first(c as usize); for (a, o) in cs.iter().enumerate() { for d in 0..3 { self.diag[(p + o) * 3 + d] += br.k[a * 3 + d][a * 3 + d] * self.e[c as usize]; } } }
        for i in 0..n { if self.fixed[i] || self.diag[i] == 0.0 { self.diag[i] = 0.0; self.fixed[i] = true; } else { self.diag[i] = 1.0 / self.diag[i]; } }
        self.x = vec![0.0; n]; self.r = vec![0.0; n]; self.t = vec![0.0; n];
        // Loudest wobble of this grid, which sets how hard the smoother may push.
        let mut rng = Rng::new(5); let mut v: Vec<f64> = (0..n).map(|i| if self.fixed[i] { 0.0 } else { rng.uni() - 0.5 }).collect(); let mut w = vec![0.0; n]; self.big = 1.0;
        for _ in 0..12 { self.mul(br, &v, &mut w); let mut s = 0.0f64; for i in 0..n { w[i] *= self.diag[i]; s = s.max(w[i].abs()); } self.big = s / v.iter().fold(0.0f64, |m, a| m.max(a.abs())).max(1e-300); std::mem::swap(&mut v, &mut w); let k = 1.0 / s.max(1e-300); v.iter_mut().for_each(|a| *a *= k); }
        self.big = (self.big * 1.1).max(1.0);
    }
}
/// A block of cubes. `fill` is how much of each cube is really there.
pub struct Block { pub nx: usize, pub ny: usize, pub nz: usize, pub h: f64, pub fill: Vec<f64>, pub fixed: Vec<bool>, pub force: Vec<f64> }
pub struct Bent { pub move_: Vec<f64>, pub stress: Vec<f64>, pub rounds: usize, pub left: f64, pub energy: Vec<f64> }
impl Block {
    pub fn new(nx: usize, ny: usize, nz: usize, h: f64) -> Block { let n = (nx + 1) * (ny + 1) * (nz + 1) * 3; Block { nx, ny, nz, h, fill: vec![1.0; nx * ny * nz], fixed: vec![false; n], force: vec![0.0; n] } }
    pub fn cell(&self, i: usize, j: usize, k: usize) -> usize { (k * self.ny + j) * self.nx + i }
    pub fn node(&self, i: usize, j: usize, k: usize) -> usize { (k * (self.ny + 1) + j) * (self.nx + 1) + i }
    fn near(&self, lo: V3, hi: V3) -> Vec<(usize, f64)> {
        // Nodes in a region that belong to something solid, weighted by how much of it they carry.
        let mut out = vec![]; let e = self.h * 1e-3;
        for k in 0..=self.nz { for j in 0..=self.ny { for i in 0..=self.nx { let p = v3(i as f64, j as f64, k as f64) * self.h; if p.x < lo.x - e || p.y < lo.y - e || p.z < lo.z - e || p.x > hi.x + e || p.y > hi.y + e || p.z > hi.z + e { continue; }
            let mut w = 0.0; for c in 0..8 { let (a, b, d) = (i as i64 - (c & 1), j as i64 - (c >> 1 & 1), k as i64 - (c >> 2 & 1)); if a >= 0 && b >= 0 && d >= 0 && (a as usize) < self.nx && (b as usize) < self.ny && (d as usize) < self.nz { w += self.fill[self.cell(a as usize, b as usize, d as usize)]; } } if w > 0.0 { out.push((self.node(i, j, k), w)); } } } }
        out
    }
    pub fn hold(&mut self, lo: V3, hi: V3, dirs: [bool; 3]) -> usize { let n = self.near(lo, hi); for (i, _) in &n { for d in 0..3 { if dirs[d] { self.fixed[i * 3 + d] = true; } } } n.len() }
    pub fn press(&mut self, lo: V3, hi: V3, f: V3) -> usize { let n = self.near(lo, hi); let t: f64 = n.iter().map(|x| x.1).sum(); for (i, w) in &n { for d in 0..3 { self.force[i * 3 + d] += f.at(d) * w / t; } } n.len() }
    pub fn felt(&mut self, rho: f64, a: V3) { let m = rho * self.h.powi(3) / 8.0; for c in 0..self.fill.len() { if self.fill[c] > 0.0 { let (i, j, k) = (c % self.nx, c / self.nx % self.ny, c / self.nx / self.ny); for q in 0..8 { let n = self.node(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2 & 1)); for d in 0..3 { self.force[n * 3 + d] += a.at(d) * m * self.fill[c]; } } } } }

    /// How it bends and where it hurts. `e` in Pa. `start` is a first guess from a similar problem.
    pub fn bend(&self, e: f64, nu: f64, tol: f64, start: Option<&[f64]>, br: &Brick) -> Result<Bent, String> { let _ = nu;
        let mut ls = vec![Level { nx: self.nx, ny: self.ny, nz: self.nz, e: self.fill.iter().map(|f| f * e * self.h).collect(), live: vec![], fixed: self.fixed.clone(), diag: vec![], big: 1.0, x: vec![], r: vec![], t: vec![] }];
        while ls.last().unwrap().nodes() > 220 && ls.len() < 7 {
            let f = ls.last().unwrap(); let (nx, ny, nz) = (f.nx.div_ceil(2), f.ny.div_ceil(2), f.nz.div_ceil(2)); if (nx, ny, nz) == (f.nx, f.ny, f.nz) { break; }
            let mut c = Level { nx, ny, nz, e: vec![0.0; nx * ny * nz], live: vec![], fixed: vec![], diag: vec![], big: 1.0, x: vec![], r: vec![], t: vec![] };
            for k in 0..f.nz { for j in 0..f.ny { for i in 0..f.nx { c.e[(k / 2 * ny + j / 2) * nx + i / 2] += f.e[(k * f.ny + j) * f.nx + i] / 4.0; } } } // an eighth of the volume, twice the edge
            c.fixed = vec![false; c.nodes() * 3]; for k in 0..=nz { for j in 0..=ny { for i in 0..=nx { let (a, b) = (c.node(i, j, k), f.node((i * 2).min(f.nx), (j * 2).min(f.ny), (k * 2).min(f.nz))); for d in 0..3 { c.fixed[a * 3 + d] = self_fixed(f, b, d); } } } }
            ls.push(c);
        }
        for l in &mut ls { l.prepare(br); }
        let last = ls.last().unwrap(); let n = last.nodes() * 3; let mut small = vec![0.0; n * n]; // smallest grid, solved outright
        { let cs = last.corners(); for &c in &last.live { let p = last.first(c as usize); for a in 0..24 { for b in 0..24 { small[((p + cs[a / 3]) * 3 + a % 3) * n + (p + cs[b / 3]) * 3 + b % 3] += br.k[a][b] * last.e[c as usize]; } } } }
        let top = (0..n).map(|i| small[i * n + i]).fold(0.0, f64::max); for i in 0..n { if last.fixed[i] { for j in 0..n { small[i * n + j] = 0.0; small[j * n + i] = 0.0; } small[i * n + i] = 1.0; } else { small[i * n + i] += top * 1e-9; } }
        for i in 0..n { for j in 0..=i { let mut x = small[i * n + j]; for k in 0..j { x -= small[i * n + k] * small[j * n + k]; } small[i * n + j] = if i == j { x.max(top * 1e-14).sqrt() } else { x / small[j * n + j] }; } }

        let n = ls[0].nodes() * 3; let free = |i: usize, v: f64| if ls[0].fixed[i] { 0.0 } else { v }; let b: Vec<f64> = (0..n).map(|i| free(i, self.force[i])).collect(); let mut x: Vec<f64> = match start { Some(s) if s.len() == n => (0..n).map(|i| free(i, s[i])).collect(), _ => vec![0.0; n] };
        let size = b.iter().map(|v| v * v).sum::<f64>().sqrt(); if size == 0.0 { return Err("nothing is pushing on it".into()); }
        if !self.fixed.iter().any(|f| *f) { return Err("nothing is holding it".into()); }
        let mut w = vec![0.0; n]; ls[0].mul(br, &x, &mut w); let mut r: Vec<f64> = (0..n).map(|i| b[i] - w[i]).collect(); let mut p = vec![0.0; n]; let (mut rz, mut rounds, mut left) = (1.0, 0, 1.0);
        for it in 0..2000 {
            left = r.iter().map(|v| v * v).sum::<f64>().sqrt() / size; rounds = it; if left < tol { break; }
            ls[0].r.copy_from_slice(&r); cycle(&mut ls, br, &small); let z = &ls[0].x;
            let new: f64 = r.iter().zip(z).map(|(a, b)| a * b).sum(); let k = if it == 0 { 0.0 } else { new / rz }; rz = new; for i in 0..n { p[i] = z[i] + k * p[i]; }
            ls[0].mul(br, &p, &mut w); let a = rz / p.iter().zip(&w).map(|(a, b)| a * b).sum::<f64>(); if !a.is_finite() { break; } for i in 0..n { x[i] += a * p[i]; r[i] -= a * w[i]; }
        }
        if left > 1e-2 { return Err("part of it hangs by next to nothing, or isn't joined to where it is held".into()); }
        let mut out = Bent { move_: x, stress: vec![0.0; n / 3], rounds, left, energy: vec![0.0; self.fill.len()] }; self.hurt(e, br, &mut out); Ok(out)
    }
    /// Stress at the nodes, averaged over the cubes that meet there, and how hard each cube is working.
    fn hurt(&self, e: f64, br: &Brick, o: &mut Bent) {
        let n = o.stress.len(); let mut s = vec![[0.0; 6]; n]; let mut c = vec![0.0; n];
        for cell in 0..self.fill.len() { let f = self.fill[cell]; if f <= 0.0 { continue; } let (i, j, k) = (cell % self.nx, cell / self.nx % self.ny, cell / self.nx / self.ny); let ids: Vec<usize> = (0..8).map(|q| self.node(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2 & 1))).collect();
            let mut u = [0.0; 24]; for a in 0..8 { for d in 0..3 { u[a * 3 + d] = o.move_[ids[a] * 3 + d]; } }
            o.energy[cell] = (0..24).map(|a| u[a] * (0..24).map(|b| br.k[a][b] * u[b]).sum::<f64>()).sum::<f64>() * e * self.h;
            for a in 0..8 { let mut g = [0.0; 6]; for r in 0..6 { g[r] = (0..24).map(|q| br.b[a][r][q] * u[q]).sum::<f64>() / self.h; } for r in 0..6 { s[ids[a]][r] += f * e * (0..6).map(|q| br.d[r][q] * g[q]).sum::<f64>(); } c[ids[a]] += f; } }
        for i in 0..n { if c[i] > 0.0 { let t = s[i].map(|v| v / c[i]); o.stress[i] = (0.5 * ((t[0] - t[1]).powi(2) + (t[1] - t[2]).powi(2) + (t[2] - t[0]).powi(2)) + 3.0 * (t[3] * t[3] + t[4] * t[4] + t[5] * t[5])).sqrt(); } }
    }
    /// Keeps the `keep` fraction of material that does the most work. `held` marks cubes that must stay. Calls `tell` each round.
    pub fn lighten(&mut self, keep: f64, held: &[bool], rounds: usize, br: &Brick, mut tell: impl FnMut(usize, f64) -> bool) -> Result<Vec<f64>, String> {
        let there: Vec<bool> = self.fill.iter().map(|f| *f > 0.0).collect(); let n = there.iter().filter(|t| **t).count() as f64; let mut d: Vec<f64> = there.iter().map(|t| if *t { keep } else { 0.0 }).collect(); for (x, h) in d.iter_mut().zip(held) { if *h { *x = 1.0; } }
        let mut guess: Option<Vec<f64>> = None; let r = 1.6f64; let near: Vec<(i64, i64, i64, f64)> = (-2..=2i64).flat_map(|a| (-2..=2i64).flat_map(move |b| (-2..=2i64).map(move |c| (a, b, c, r - ((a * a + b * b + c * c) as f64).sqrt())))).filter(|x| x.3 > 0.0).collect();
        for it in 0..rounds {
            for i in 0..d.len() { self.fill[i] = if there[i] { d[i].powi(3).max(1e-3) } else { 0.0 }; }
            let a = self.bend(1.0, 0.33, if it < 5 { 1e-2 } else { 3e-3 }, guess.as_deref(), br)?; let work: f64 = a.energy.iter().zip(&self.fill).map(|(e, f)| e * f).sum();
            let gain: Vec<f64> = (0..d.len()).map(|i| if there[i] { 3.0 * d[i].powi(2) * a.energy[i] } else { 0.0 }).collect();
            let even: Vec<f64> = (0..d.len()).map(|c| { if !there[c] { return 0.0; } let (i, j, k) = ((c % self.nx) as i64, (c / self.nx % self.ny) as i64, (c / self.nx / self.ny) as i64); let (mut s, mut w) = (0.0, 0.0); for &(a, b, e, q) in &near { let (x, y, z) = (i + a, j + b, k + e); if x >= 0 && y >= 0 && z >= 0 && (x as usize) < self.nx && (y as usize) < self.ny && (z as usize) < self.nz { let o = self.cell(x as usize, y as usize, z as usize); if there[o] { s += q * d[o] * gain[o]; w += q; } } } s / (w * d[c].max(1e-3)) }).collect();
            let (mut lo, mut hi) = (0.0, even.iter().fold(0.0f64, |m, v| m.max(*v)) * 1e3 + 1e-300); let mut next = d.clone();
            for _ in 0..60 { let m = 0.5 * (lo + hi); let mut t = 0.0; for i in 0..d.len() { if !there[i] { continue; } next[i] = if held[i] { 1.0 } else { (d[i] * (even[i] / m).sqrt()).clamp((d[i] - 0.2).max(0.0), (d[i] + 0.2).min(1.0)) }; t += next[i]; } if t > keep * n { lo = m } else { hi = m } }
            let moved = d.iter().zip(&next).fold(0.0f64, |m, (a, b)| m.max((a - b).abs())); d = next; guess = Some(a.move_); if !tell(it, work) || moved < 0.01 { break; }
        }
        for i in 0..d.len() { self.fill[i] = if there[i] { 1.0 } else { 0.0 }; } Ok(d)
    }
}
fn self_fixed(l: &Level, n: usize, d: usize) -> bool { l.fixed[n * 3 + d] }
/// One multigrid round on residual `ls[0].r`, answer in `ls[0].x`. Same smoothing down and up, so it stays symmetric.
fn cycle(ls: &mut [Level], br: &Brick, small: &[f64]) {
    if ls.len() == 1 {
        let l = &mut ls[0]; let n = l.x.len(); let mut x = l.r.clone(); for i in 0..n { if l.fixed[i] { x[i] = 0.0; } }
        for i in 0..n { let mut t = x[i]; for k in 0..i { t -= small[i * n + k] * x[k]; } x[i] = t / small[i * n + i]; } for i in (0..n).rev() { let mut t = x[i]; for k in i + 1..n { t -= small[k * n + i] * x[k]; } x[i] = t / small[i * n + i]; }
        l.x = x; return;
    }
    let (a, rest) = ls.split_at_mut(1); let l = &mut a[0]; let n = l.x.len(); let steps = [0.55, 1.6]; // two unequal pushes damp more than two equal ones
    let mut x = std::mem::take(&mut l.x); let mut t = std::mem::take(&mut l.t);
    for i in 0..n { x[i] = steps[0] / l.big * 1.6 * l.diag[i] * l.r[i]; }
    l.mul(br, &x, &mut t); for i in 0..n { x[i] += steps[1] / l.big * l.diag[i] * (l.r[i] - t[i]); }
    l.mul(br, &x, &mut t); for i in 0..n { t[i] = if l.fixed[i] { 0.0 } else { l.r[i] - t[i] }; }
    let c = &mut rest[0]; c.r.iter_mut().for_each(|v| *v = 0.0);
    let share = |i: usize| if i % 2 == 0 { [(i / 2, 1.0), (0, 0.0)] } else { [(i / 2, 0.5), (i / 2 + 1, 0.5)] };
    for k in 0..=l.nz { for j in 0..=l.ny { for i in 0..=l.nx { let f = l.node(i, j, k) * 3; if t[f] == 0.0 && t[f + 1] == 0.0 && t[f + 2] == 0.0 { continue; } for (kk, wk) in share(k) { if wk == 0.0 { continue; } for (jj, wj) in share(j) { if wj == 0.0 { continue; } for (ii, wi) in share(i) { if wi == 0.0 { continue; } let g = c.node(ii, jj, kk) * 3; let w = wi * wj * wk; for d in 0..3 { c.r[g + d] += w * t[f + d]; } } } } } } }
    for i in 0..c.r.len() { if c.fixed[i] { c.r[i] = 0.0; } }
    cycle(rest, br, small); let c = &rest[0];
    for k in 0..=l.nz { for j in 0..=l.ny { for i in 0..=l.nx { let f = l.node(i, j, k) * 3; let mut s = [0.0; 3]; for (kk, wk) in share(k) { if wk == 0.0 { continue; } for (jj, wj) in share(j) { if wj == 0.0 { continue; } for (ii, wi) in share(i) { if wi == 0.0 { continue; } let g = c.node(ii, jj, kk) * 3; let w = wi * wj * wk; for d in 0..3 { s[d] += w * c.x[g + d]; } } } } for d in 0..3 { if !l.fixed[f + d] { x[f + d] += s[d]; } } } } }
    l.mul(br, &x, &mut t); for i in 0..n { x[i] += steps[1] / l.big * l.diag[i] * (l.r[i] - t[i]); }
    l.mul(br, &x, &mut t); for i in 0..n { x[i] += steps[0] / l.big * 1.6 * l.diag[i] * (l.r[i] - t[i]); }
    l.x = x; l.t = t;
}

/// Where heat goes. Each cube has a conductivity (0 is the open air outside) and may make heat.
pub struct Warm { pub nx: usize, pub ny: usize, pub nz: usize, pub h: f64, pub k: Vec<f64>, pub watts: Vec<f64>, pub skin: f64, pub sink: Vec<f64> }
impl Warm {
    pub fn new(nx: usize, ny: usize, nz: usize, h: f64, skin: f64) -> Warm { let n = nx * ny * nz; Warm { nx, ny, nz, h, k: vec![0.0; n], watts: vec![0.0; n], skin, sink: vec![0.0; n] } }
    pub fn cell(&self, i: usize, j: usize, k: usize) -> usize { (k * self.ny + j) * self.nx + i }
    fn faces(&self, c: usize) -> [Option<usize>; 6] { let (i, j, k) = (c % self.nx, c / self.nx % self.ny, c / self.nx / self.ny); let p = self.nx * self.ny; [if i > 0 { Some(c - 1) } else { None }, if i + 1 < self.nx { Some(c + 1) } else { None }, if j > 0 { Some(c - self.nx) } else { None }, if j + 1 < self.ny { Some(c + self.nx) } else { None }, if k > 0 { Some(c - p) } else { None }, if k + 1 < self.nz { Some(c + p) } else { None }] }
    /// Degrees above the air around it, once everything has settled. `sink` is watts per degree carried off by moving air.
    pub fn settle(&self) -> Vec<f64> {
        let n = self.k.len(); let live: Vec<usize> = (0..n).filter(|&c| self.k[c] > 0.0).collect(); let mut link = vec![[0.0; 6]; n]; let mut diag = vec![0.0; n];
        for &c in &live { diag[c] = self.sink[c]; for (f, o) in self.faces(c).iter().enumerate() { match o { Some(o) if self.k[*o] > 0.0 => { let g = 2.0 * self.h * self.k[c] * self.k[*o] / (self.k[c] + self.k[*o]); link[c][f] = g; diag[c] += g; } _ => diag[c] += self.h * self.h / (1.0 / self.skin + self.h / (2.0 * self.k[c])) } } }
        let mul = |x: &[f64], y: &mut [f64]| for &c in &live { let mut s = diag[c] * x[c]; for (f, o) in self.faces(c).iter().enumerate() { if link[c][f] != 0.0 { s -= link[c][f] * x[o.unwrap()]; } } y[c] = s; };
        let (mut x, mut r, mut p, mut w) = (vec![0.0; n], self.watts.clone(), vec![0.0; n], vec![0.0; n]); for c in 0..n { if self.k[c] <= 0.0 { r[c] = 0.0; } } let size = r.iter().map(|v| v * v).sum::<f64>().sqrt().max(1e-300); let mut rz = 1.0;
        for it in 0..6000 { if r.iter().map(|v| v * v).sum::<f64>().sqrt() < size * 1e-7 { break; } let new: f64 = live.iter().map(|&c| r[c] * r[c] / diag[c]).sum(); let k = if it == 0 { 0.0 } else { new / rz }; rz = new; for &c in &live { p[c] = r[c] / diag[c] + k * p[c]; } mul(&p, &mut w); let a = rz / live.iter().map(|&c| p[c] * w[c]).sum::<f64>(); for &c in &live { x[c] += a * p[c]; r[c] -= a * w[c]; } }
        x
    }
}
/// Main stresses of a stress tensor, for tests.
pub fn principal(s: [f64; 6]) -> Vec<f64> { eigen(&[s[0], s[5], s[4], s[5], s[1], s[3], s[4], s[3], s[2]], 3).0 }
