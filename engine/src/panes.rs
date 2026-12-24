//! Flat panels held to each other, edge on face or any other way: what every joint between them carries, how far the whole thing gives, and whether it's one thing at all.
//! Each panel stretches and bends on a grid of its own (four-corner membrane, twelve-freedom thin plate). A joint is a spring between a spot on one and a spot on another, as stiff as its screws are. Every panel is solved once for each of its spots, and what's left is a small set of sums between the joints.
//! Nothing holds it down. Its own mass takes whatever the pushes leave over, as it would in the air, or it stands on feet that push up, never down, and rub. Metres, newtons, pascals, kilograms.
use crate::{math::*, sym::{eigen, Sky}}; use std::{cell::RefCell, rc::Rc};

/// One panel: a corner of its middle plane, the two ways along it, how big and thick, and what it's made of. `line` is where there's stuff: outlines and holes, in its own directions. Left empty, it's the whole oblong.
#[derive(Clone, Debug, Default)] pub struct Pane { pub at: V3, pub u: V3, pub v: V3, pub w: f64, pub h: f64, pub t: f64, pub e: f64, pub nu: f64, pub rho: f64, pub line: Vec<Vec<[f64; 2]>> }
/// Something stuck fast to a panel, there or a little way off it, over a patch this far across from its middle to its rim. A push on a single point would dent it further the finer you look, for ever.
#[derive(Clone, Copy, Debug)] pub struct Spot { pub on: usize, pub at: V3, pub r: f64 }
/// A joint. `z` goes from the first into the second, the way a screw does, and `x` lies across it. `k` is how stiff it is: sliding along x and y, coming apart along z, and turning about each. Nought is no hold at all that way. `r` is how far it reaches each way along y, where the edge of the one meets the other.
#[derive(Clone, Copy, Debug)] pub struct Link { pub a: usize, pub b: usize, pub at: V3, pub x: V3, pub z: V3, pub r: f64, pub k: [f64; 6] }
/// One frozen moment: pushes and twists on spots, how it spins, and what it weighs (only a thing on feet cares).
#[derive(Clone, Debug, Default)] pub struct Case { pub on: Vec<(Spot, V3, V3)>, pub g: V3, pub spin: V3 }
/// What keeps it upright while all of it leans: the feet that press on the floor, or one place that's fixed for good. Nobody, if nobody asks when it would lean over.
#[derive(Clone, Copy, Debug, Default)] pub enum Base { #[default] Nobody, Feet, One(Spot) }
#[derive(Clone, Debug, Default)] pub struct Panes { pub panes: Vec<Pane>, pub links: Vec<Link>, /** Where it stands on the floor, and how well it grips there. */ pub feet: Vec<(Spot, f64)>, /** Where somebody wants to know how far it moves. */ pub spots: Vec<Spot>, /** About how big an oblong of the grid is. Nought takes every panel as one stiff thing: quick, right about what the joints carry if they give more than the panels do, and silent about how hard the panels work. */ pub cell: f64, pub base: Base, pub cases: Vec<Case> }
/// What one moment does.
#[derive(Clone, Debug, Default)] pub struct Told { /** What each joint passes from its second panel to its first, along its own x, y and z and about them. Above nought along z, it's being pulled apart. */ pub links: Vec<[f64; 6]>, /** What the floor pushes back with. */ pub feet: Vec<V3>, /** On feet: the twist the floor can't stop, next to how hard it presses times how wide the feet stand. Above nought, it tips over. */ pub tips: f64, /** How many times bigger the pushes could get before all of it leans over sideways. Infinite if nothing squashes it, or nobody asked. */ pub leans: f64, /** How far each spot moves and turns. Only the differences between them mean anything. */ pub moved: Vec<(V3, V3)>, /** The hardest pull in each panel, away from sharp corners and holes. */ pub work: Vec<f64> }

const G2: [f64; 2] = [-0.577350269189625764509, 0.577350269189625764509]; const G3: [(f64, f64); 3] = [(-0.774596669241483377036, 5.0 / 9.0), (0.0, 8.0 / 9.0), (0.774596669241483377036, 5.0 / 9.0)]; const C: [(f64, f64); 4] = [(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)];
/// What the corners of an `a` by `b` oblong make of a spot in it: each corner's share, and how that grows along x and y; then the same for its height, from each corner's height and two tilts (dw/dy and -dw/dx).
fn here(s: f64, n: f64, a: f64, b: f64) -> ([[f64; 4]; 3], [[f64; 12]; 3]) {
    let (mut f, mut w, x, y) = ([[0.0; 4]; 3], [[0.0; 12]; 3], 2.0 / a, 2.0 / b);
    for (i, (cx, cy)) in C.iter().enumerate() {
        let (p, q, c) = (s * cx, n * cy, i * 3); f[0][i] = (1.0 + p) * (1.0 + q) / 4.0; f[1][i] = cx * (1.0 + q) / 4.0 * x; f[2][i] = cy * (1.0 + p) / 4.0 * y;
        let e = 2.0 + p + q - s * s - n * n; w[0][c] = (1.0 + p) * (1.0 + q) * e / 8.0; w[1][c] = (1.0 + q) * (cx * e + (1.0 + p) * (cx - 2.0 * s)) / 8.0 * x; w[2][c] = (1.0 + p) * (cy * e + (1.0 + q) * (cy - 2.0 * n)) / 8.0 * y;
        let h = b * cy / 16.0; w[0][c + 1] = h * (1.0 + p) * (q - 1.0) * (1.0 + q).powi(2); w[1][c + 1] = h * cx * (q - 1.0) * (1.0 + q).powi(2) * x; w[2][c + 1] = h * cy * (1.0 + p) * (1.0 + q) * (3.0 * q - 1.0) * y;
        let h = -a * cx / 16.0; w[0][c + 2] = h * (1.0 + q) * (p - 1.0) * (1.0 + p).powi(2); w[1][c + 2] = h * cx * (1.0 + q) * (1.0 + p) * (3.0 * p - 1.0) * x; w[2][c + 2] = h * cy * (p - 1.0) * (1.0 + p).powi(2) * y;
    } (f, w)
}
/// Stretch along x and y, and shear, from the corners' moves.
fn stretch(s: f64, n: f64, a: f64, b: f64) -> [[f64; 8]; 3] { let (f, _) = here(s, n, a, b); let mut o = [[0.0; 8]; 3]; for i in 0..4 { o[0][i * 2] = f[1][i]; o[1][i * 2 + 1] = f[2][i]; o[2][i * 2] = f[2][i]; o[2][i * 2 + 1] = f[1][i]; } o }
/// How it curves: -w,xx  -w,yy  -2w,xy.
fn curve(s: f64, n: f64, a: f64, b: f64) -> [[f64; 12]; 3] {
    let (mut o, x, y) = ([[0.0; 12]; 3], 2.0 / a, 2.0 / b);
    for (i, (cx, cy)) in C.iter().enumerate() { let (p, q, c) = (s * cx, n * cy, i * 3);
        o[0][c] = 0.75 * p * (1.0 + q) * x * x; o[1][c] = 0.75 * q * (1.0 + p) * y * y; o[2][c] = -cx * cy * (4.0 - 3.0 * p * p - 3.0 * q * q) / 4.0 * x * y;
        o[1][c + 1] = -b * cy * (1.0 + p) * (3.0 * q + 1.0) / 8.0 * y * y; o[2][c + 1] = -b * cx * (1.0 + q) * (3.0 * q - 1.0) / 8.0 * x * y; o[0][c + 2] = a * cx * (1.0 + q) * (3.0 * p + 1.0) / 8.0 * x * x; o[2][c + 2] = a * cy * (1.0 + p) * (3.0 * p - 1.0) / 8.0 * x * y; } o
}
fn add<const N: usize>(k: &mut [[f64; N]; N], b: &[[f64; N]; 3], d: [[f64; 3]; 3], w: f64) { for p in 0..3 { for q in 0..3 { let c = d[p][q] * w; if c != 0.0 { for i in 0..N { for j in 0..N { k[i][j] += b[p][i] * c * b[q][j]; } } } } } }
fn plane(nu: f64) -> [[f64; 3]; 3] { let c = 1.0 / (1.0 - nu * nu); [[c, c * nu, 0.0], [c * nu, c, 0.0], [0.0, 0.0, 0.5 / (1.0 + nu)]] }

/// Where something is stuck to a panel: which of its numbers, and what each has to do with the moves along x, y and z and the turns about them.
struct Grip(Vec<(usize, [f64; 6])>);
impl Grip {
    fn give(&self, f: V3, m: V3, to: &mut [f64]) { for (i, b) in &self.0 { to[*i] += f.x * b[0] + f.y * b[1] + f.z * b[2] + m.x * b[3] + m.y * b[4] + m.z * b[5]; } }
    fn moved(&self, x: &[f64]) -> (V3, V3) { let mut o = [0.0; 6]; for (i, b) in &self.0 { for (o, b) in o.iter_mut().zip(b) { *o += x[*i] * b; } } (V3::from(&o), V3::from(&o[3..])) }
}
fn inverse(i: M3) -> Option<M3> { let c = M3(i.1.cross(i.2), i.2.cross(i.0), i.0.cross(i.1)); let det = i.0.dot(c.0); if det.abs() > 0.0 { Some(c.t() * (1.0 / det)) } else { None } }
/// How hard it is to turn a weight that sits at `at` and pulls at `p`, both from the middle.
fn heft(m: f64, at: V3, p: V3) -> M3 { let d = at.dot(p); M3(v3(d - p.x * at.x, -p.x * at.y, -p.x * at.z), v3(-p.y * at.x, d - p.y * at.y, -p.y * at.z), v3(-p.z * at.x, -p.z * at.y, d - p.z * at.z)) * m }
/// One panel's grid. Its moves in its own plane come first, two for each corner, and then how it bends, three for each.
struct Net { nx: usize, ny: usize, a: f64, b: f64, share: Vec<f64>, /** Nothing, if it's stiff. */ k: Option<Sky>, /** What each corner weighs, and where that weight has its middle, so that its pull and its swing both come out exactly. */ mass: Vec<f64>, heavy: Vec<V3>, at: Vec<V3>, n: V3 }
impl Net {
    fn node(&self, i: usize, j: usize) -> usize { if self.nx >= self.ny { i * (self.ny + 1) + j } else { j * (self.nx + 1) + i } }
    fn round(&self, i: usize, j: usize) -> [usize; 4] { [self.node(i, j), self.node(i + 1, j), self.node(i + 1, j + 1), self.node(i, j + 1)] }
    fn ids(&self, i: usize, j: usize) -> [usize; 20] { let r = self.round(i, j); let n = 2 * self.mass.len(); std::array::from_fn(|k| if k < 8 { r[k / 2] * 2 + k % 2 } else { n + r[(k - 8) / 3] * 3 + (k - 8) % 3 }) }
    fn new(p: &Pane, cell: f64) -> Result<Net, String> {
        if !(p.w > 0.0 && p.h > 0.0 && p.t > 0.0 && p.e > 0.0 && cell >= 0.0) || (p.u.dot(p.v)).abs() > 1e-6 { return Err("One of the panels has no size, or isn't square.".into()); }
        let stiff = cell == 0.0; let count = |l: f64| if stiff { if p.line.is_empty() { 1 } else { 12 } } else { ((l / cell).round() as usize).clamp(2, 80) }; let (nx, ny) = (count(p.w), count(p.h)); let (a, b) = (p.w / nx as f64, p.h / ny as f64); let all = (nx + 1) * (ny + 1);
        let mut g = Net { nx, ny, a, b, share: vec![1.0; nx * ny], k: None, mass: vec![0.0; all], heavy: vec![V3::ZERO; all], at: vec![V3::ZERO; all], n: p.u.cross(p.v) };
        // How much of each oblong has stuff in it: five by five looks, inside one line and outside the next.
        if !p.line.is_empty() { for i in 0..nx { for j in 0..ny { let mut hit = 0; for k in 0..25 { let (x, y) = ((i as f64 + (k % 5) as f64 / 5.0 + 0.1) * a, (j as f64 + (k / 5) as f64 / 5.0 + 0.1) * b); let mut inn = false; for l in &p.line { for q in 0..l.len() { let (s, e) = (l[q], l[(q + 1) % l.len()]); if (s[1] > y) != (e[1] > y) && x < (e[0] - s[0]) * (y - s[1]) / (e[1] - s[1]) + s[0] { inn = !inn; } } } if inn { hit += 1; } } g.share[i * ny + j] = hit as f64 / 25.0; } } }
        for i in 0..=nx { for j in 0..=ny { let n = g.node(i, j); g.at[n] = p.at + p.u * (i as f64 * a) + p.v * (j as f64 * b); } }
        let mut start: Vec<usize> = (0..all * 5).collect(); for i in 0..nx { for j in 0..ny { let id = g.ids(i, j); for l in [&id[..8], &id[8..]] { let m = *l.iter().min().unwrap(); for &i in l { start[i] = start[i].min(m); } } let m = p.rho * p.t * a * b * g.share[i * ny + j] / 4.0; for (n, (cx, cy)) in g.round(i, j).into_iter().zip(C) { g.mass[n] += m; g.heavy[n] += (p.at + p.u * ((i as f64 + 0.5 + cx / 6.0) * a) + p.v * ((j as f64 + 0.5 + cy / 6.0) * b)) * m; } } }
        for n in 0..all { g.heavy[n] = if g.mass[n] > 0.0 { g.heavy[n] * (1.0 / g.mass[n]) } else { g.at[n] }; }
        if stiff { return Ok(g); }
        let d = plane(p.nu); let (mut dn, mut ds) = (d, d); dn[2][2] = 0.0; for r in 0..2 { for c in 0..2 { ds[r][c] = 0.0; } } let (mut m, mut q) = ([[0.0; 8]; 8], [[0.0; 12]; 12]); let w = p.e * p.t * a * b / 4.0;
        for s in G2 { for n in G2 { add(&mut m, &stretch(s, n, a, b), dn, w); } } add(&mut m, &stretch(0.0, 0.0, a, b), ds, w * 4.0); let w = p.e * p.t.powi(3) / 12.0 * a * b / 4.0; for (s, ws) in G3 { for (n, wn) in G3 { add(&mut q, &curve(s, n, a, b), d, w * ws * wn); } }
        // An oblong with a piece missing is weaker than its share of stuff: the square of the share is close. An empty one keeps a thousandth, so that nothing hangs loose in the sums.
        let mut k = Sky::new(start); for i in 0..nx { for j in 0..ny { let f = g.share[i * ny + j].powi(2).max(1e-3); let id = g.ids(i, j); for r in 0..8 { for c in 0..=r { k.add(id[r], id[c], if id[r] == id[c] || r != c { f * m[r][c] } else { 0.0 }); } } for r in 0..12 { for c in 0..=r { k.add(id[8 + r], id[8 + c], f * q[r][c]); } } } }
        // It's pinned at three of its corners, just enough that it can't drift. All that's on it adds up to nothing in the end, so the pins carry nothing and it doesn't matter where they are.
        let n = 2 * all; let (o, x, y) = (g.node(0, 0), g.node(nx, 0), g.node(0, ny)); let (flat, bend) = (p.e * p.t, p.e * p.t.powi(3) / (a * b)); for (i, s) in [(o * 2, flat), (o * 2 + 1, flat), (x * 2 + 1, flat), (n + o * 3, bend), (n + x * 3, bend), (n + y * 3, bend)] { k.add(i, i, s); }
        k.factor().map_err(|_| "One of the panels falls to bits.".to_string())?; g.k = Some(k); Ok(g)
    }
    /// How its corners move under these pushes on them, held at three of them.
    fn gives(&self, x: &mut [f64]) { match &self.k { Some(k) => k.solve(x), None => x.fill(0.0) } }
    /// The nearest spot of it that's really there: where, and how that moves and turns.
    fn touch(&self, p: &Pane, at: V3) -> (V3, [usize; 20], [[f64; 20]; 6]) {
        let q = at - p.at; let (x, y) = (q.dot(p.u), q.dot(p.v)); let out = |v: f64, k: usize, l: f64| (k as f64 * l - v).max(v - (k + 1) as f64 * l).max(0.0); let (i, j) = (((x / self.a).floor().max(0.0) as usize).min(self.nx - 1), ((y / self.b).floor().max(0.0) as usize).min(self.ny - 1)); let mut best = (0.0, i, j);
        if self.share[i * self.ny + j] < 0.3 { best.0 = f64::MAX; for i in 0..self.nx { for j in 0..self.ny { if self.share[i * self.ny + j] < 0.3 { continue; } let d = out(x, i, self.a).hypot(out(y, j, self.b)); if d < best.0 - 1e-12 { best = (d, i, j); } } } }
        let (_, i, j) = best; let (cx, cy) = (x.clamp(i as f64 * self.a, (i + 1) as f64 * self.a), y.clamp(j as f64 * self.b, (j + 1) as f64 * self.b)); let (f, w) = here((cx / self.a - i as f64) * 2.0 - 1.0, (cy / self.b - j as f64) * 2.0 - 1.0, self.a, self.b);
        let mut by = [[0.0; 20]; 6]; let mut put = |k: usize, m: V3, t: V3| for d in 0..3 { by[d][k] = m.at(d); by[3 + d][k] = t.at(d); }; for c in 0..4 { put(c * 2, p.u * f[0][c], self.n * (-0.5 * f[2][c])); put(c * 2 + 1, p.v * f[0][c], self.n * (0.5 * f[1][c])); for d in 0..3 { let k = c * 3 + d; put(8 + k, self.n * w[0][k], p.u * w[2][k] - p.v * w[1][k]); } }
        (p.at + p.u * cx + p.v * cy, self.ids(i, j), by)
    }
    /// How a stiff thing moves that's stuck on over a patch: as near as it can to how all of the patch does. A push on it is shared out the same way.
    fn grip(&self, p: &Pane, s: &Spot) -> Grip { self.stuck(p, s.at, (0..if s.r > 0.0 { 8 } else { 0 }).map(|k| { let a = (k as f64 + 0.5) * std::f64::consts::FRAC_PI_4; (p.u * a.cos() + p.v * a.sin()) * (s.r * 0.75) })) }
    /// The same along a line.
    fn along(&self, p: &Pane, l: &Link) -> Grip { let y = l.z.cross(l.x); self.stuck(p, l.at, [-0.8, -0.4, 0.4, 0.8].into_iter().filter(|_| l.r > 0.0).map(|k| y * (l.r * k))) }
    fn stuck(&self, p: &Pane, here: V3, more: impl Iterator<Item = V3>) -> Grip {
        let mut l = vec![self.touch(p, here)]; for d in more { l.push(self.touch(p, here + d)); } let n = l.len() as f64; let mid = l.iter().fold(V3::ZERO, |a, q| a + q.0) * (1.0 / n); let thin = p.t * p.t / 4.0; // through its thickness it can pass on a twist as well
        let j = l.iter().fold(M3::diag(n * thin, n * thin, n * thin), |a, q| a + heft(1.0, q.0 - mid, q.0 - mid)); let j = inverse(j).unwrap_or(M3::I); let mut all: Vec<(usize, [f64; 6])> = vec![]; for (at, ix, by) in &l { let r = *at - mid; for k in 0..20 { let (d, t) = (v3(by[0][k], by[1][k], by[2][k]), v3(by[3][k], by[4][k], by[5][k])); let t = j * (r.cross(d) + t * thin); let d = d * (1.0 / n) - t.cross(mid - here); all.push((ix[k], [d.x, d.y, d.z, t.x, t.y, t.z])); } }
        all.sort_by_key(|q| q.0); let mut o: Vec<(usize, [f64; 6])> = vec![]; for (i, b) in all { match o.last_mut() { Some(q) if q.0 == i => for (a, b) in q.1.iter_mut().zip(b) { *a += b; }, _ => o.push((i, b)) } } Grip(o)
    }
    /// Puts a push on every corner of the grid.
    fn load(&self, p: &Pane, i: usize, f: V3, to: &mut [f64]) { to[i * 2] += f.dot(p.u); to[i * 2 + 1] += f.dot(p.v); to[2 * self.mass.len() + i * 3] += f.dot(self.n); }
    /// Moves and turns the whole panel as one stiff thing, about `mid`.
    fn shift(&self, p: &Pane, mid: V3, m: V3, t: V3, x: &mut [f64]) { let n = 2 * self.mass.len(); for (i, at) in self.at.iter().enumerate() { let d = m + t.cross(*at - mid); x[i * 2] += d.dot(p.u); x[i * 2 + 1] += d.dot(p.v); x[n + i * 3] += d.dot(self.n); x[n + i * 3 + 1] += t.dot(p.u); x[n + i * 3 + 2] += t.dot(p.v); } }
    fn goes(&self, p: &Pane, i: usize, x: &[f64]) -> V3 { p.u * x[i * 2] + p.v * x[i * 2 + 1] + self.n * x[2 * self.mass.len() + i * 3] }
    /// The hardest pull in the middle of any oblong, on either face.
    fn work(&self, p: &Pane, x: &[f64]) -> f64 {
        if self.k.is_none() { return 0.0; } let (s, c, d) = (stretch(0.0, 0.0, self.a, self.b), curve(0.0, 0.0, self.a, self.b), plane(p.nu)); let mut most = 0.0f64; for i in 0..self.nx { for j in 0..self.ny { if self.share[i * self.ny + j] < 0.5 { continue; } let id = self.ids(i, j); let e: [f64; 3] = std::array::from_fn(|r| (0..8).map(|k| s[r][k] * x[id[k]]).sum()); let b: [f64; 3] = std::array::from_fn(|r| (0..12).map(|k| c[r][k] * x[id[8 + k]]).sum::<f64>() * p.t / 2.0);
            for side in [1.0, -1.0] { let v: [f64; 3] = std::array::from_fn(|r| (0..3).map(|k| d[r][k] * (e[k] + side * b[k])).sum::<f64>() * p.e); most = most.max((v[0] * v[0] + v[1] * v[1] - v[0] * v[1] + 3.0 * v[2] * v[2]).sqrt()); } } } most
    }
}

/// A full square of numbers that's the same both ways round, split so that it can be solved. Fails if any of it is `tiny` next to the biggest.
struct Whole { n: usize, a: Vec<f64> }
impl Whole {
    fn new(n: usize, mut a: Vec<f64>, tiny: f64) -> Option<Whole> { let big: Vec<f64> = (0..n).map(|i| a[i * n + i]).collect(); for i in 0..n { for j in 0..=i { let (p, q) = a.split_at_mut(i * n); let row = &mut q[..n]; if i == j { let s = row[i] - row[..i].iter().map(|v| v * v).sum::<f64>(); if !(s > tiny * big[i]) || !(big[i] > 0.0) { return None; } row[i] = s.sqrt(); } else { let o = &p[j * n..j * n + n]; row[j] = (row[j] - row[..j].iter().zip(&o[..j]).map(|(a, b)| a * b).sum::<f64>()) / o[j]; } } } Some(Whole { n, a }) }
    fn solve(&self, x: &mut [f64]) { let (n, a) = (self.n, &self.a); for i in 0..n { let t: f64 = (0..i).map(|k| a[i * n + k] * x[k]).sum(); x[i] = (x[i] - t) / a[i * n + i]; } for i in (0..n).rev() { let t = x[i] / a[i * n + i]; x[i] = t; for k in 0..i { x[k] -= a[i * n + k] * t; } } }
}
/// Solves a small set of sums that's the same both ways round, and leaves out whatever they say nothing about.
fn least(mut a: Vec<f64>, b: &[f64]) -> Vec<f64> { let n = b.len(); for i in 0..n { for j in 0..i { let v = 0.5 * (a[i * n + j] + a[j * n + i]); a[i * n + j] = v; a[j * n + i] = v; } } let (val, vec) = eigen(&a, n); let big = val.iter().fold(0.0f64, |m, v| m.max(v.abs())); let mut o = vec![0.0; n]; for k in 0..n { if val[k].abs() < 1e-9 * big { continue; } let t: f64 = (0..n).map(|i| vec[i * n + k] * b[i]).sum::<f64>() / val[k]; for i in 0..n { o[i] += t * vec[i * n + k]; } } o }

/// How the joints answer each other. If every panel is stiff they don't, and each only has its own spring.
enum Soft { Whole(Whole), Each(Vec<f64>) }
impl Soft { fn solve(&self, x: &mut [f64]) { match self { Soft::Whole(w) => w.solve(x), Soft::Each(l) => for (x, d) in x.iter_mut().zip(l) { *x /= d; } } } }
/// Everything about it that doesn't depend on the pushes. `rows` are the ways joints hold, one at a time: which joint, which way, how stiff.
struct Fast<'a> { q: &'a Panes, nets: Vec<Net>, kg: f64, mid: V3, turn: M3, rows: Vec<(usize, usize)>, /** On each panel: the row, and how the panel answers it. */ had: Vec<Vec<Row>>, soft: Soft, /** How far each row opens for each way a panel can go as one stiff thing, and the joints' answer to that. */ rigid: Vec<f64>, back: Vec<f64>, held: Option<Whole>, long: f64, /** Where things are stuck on, once each. */ grips: RefCell<Vec<(Spot, Rc<Grip>)>>, /** How far each foot rises when another is pushed up, and which way up that was. */ lifts: RefCell<Option<(V3, Vec<Vec<f64>>)>>, /** What moves when one newton or one newton metre is put on any place that matters for leaning. */ taps: RefCell<Option<Rc<Taps>>> }
/// The places that are pushed or that hold it, and how each of them moves and turns when another gets one newton along x, y or z, or one newton metre about them.
struct Taps { spots: Vec<Spot>, by: Vec<Vec<[(V3, V3); 6]>> }
/// A post that bends gives way at this much of what straight lines from its foot to its head would say, π²/12. One that hinges gives way at all of it. So this comes off, and the answer is never too good.
const BENT: f64 = 0.822467033;
const TURN: f64 = 0.02; type Row = (usize, Vec<(usize, f64)>, Vec<f64>);
impl Panes {
    /// Works out every moment. Says so if the panels aren't all held to each other, whichever way they're pushed.
    pub fn solve(&self) -> Result<Vec<Told>, String> { Ok(self.all()?.1) }
    /// The same, with what it weighs.
    pub fn all(&self) -> Result<(f64, Vec<Told>), String> { let f = self.fast()?; Ok((f.kg, self.cases.iter().map(|c| f.told(c)).collect::<Result<_, _>>()?)) }
    pub fn kg(&self) -> Result<f64, String> { Ok(self.panes.iter().map(|p| Net::new(p, 0.0).map(|n| n.mass.iter().sum::<f64>())).collect::<Result<Vec<_>, _>>()?.iter().sum()) }
    fn fast(&self) -> Result<Fast<'_>, String> {
        let np = self.panes.len(); if np == 0 { return Err("There are no panels.".into()); } if self.links.iter().any(|l| l.a >= np || l.b >= np || l.a == l.b) || self.feet.iter().map(|f| &f.0).chain(&self.spots).chain(self.cases.iter().flat_map(|c| c.on.iter().map(|o| &o.0))).chain(if let Base::One(s) = &self.base { Some(s) } else { None }).any(|s| s.on >= np) { return Err("Something is joined to a panel that isn't there.".into()); }
        let nets = self.panes.iter().map(|p| Net::new(p, self.cell)).collect::<Result<Vec<_>, _>>()?; let each = || nets.iter().flat_map(|n| n.mass.iter().zip(&n.at).zip(&n.heavy)); let kg: f64 = each().map(|m| m.0.0).sum(); if !(kg > 0.0) { return Err("The panels weigh nothing.".into()); } let mid = each().fold(V3::ZERO, |s, ((m, _), p)| s + *p * *m) * (1.0 / kg);
        let turn = inverse(each().fold(M3::ZERO, |s, ((m, at), p)| s + heft(*m, *at - mid, *p - mid))).ok_or("The panels are all on one line.")?;
        let long = each().map(|((_, at), _)| (*at - mid).norm()).fold(1e-3, f64::max);
        let rows: Vec<(usize, usize)> = self.links.iter().enumerate().flat_map(|(i, l)| (0..6).filter(move |d| l.k[*d] > 0.0).map(move |d| (i, d))).collect(); let m = rows.len(); let mut had: Vec<Vec<Row>> = (0..np).map(|_| vec![]).collect(); let free = (np - 1) * 6; let mut rigid = vec![0.0; m * free];
        let mut soft = vec![0.0; m * m]; let grips: Vec<[Grip; 2]> = self.links.iter().map(|l| [l.a, l.b].map(|k| nets[k].along(&self.panes[k], l))).collect();
        for (r, &(i, d)) in rows.iter().enumerate() { let l = &self.links[i]; let y = l.z.cross(l.x); let ax = [l.x, y, l.z][d % 3]; let (k, o) = if d < 3 { (1.0, 0) } else { (TURN, 3) }; soft[r * m + r] = k * k / l.k[d]; // a turn counts as the slide it makes 20 mm out, so that all the numbers are of a size
            for (side, (p, s)) in [(l.a, -1.0), (l.b, 1.0)].into_iter().enumerate() { let by: Vec<(usize, f64)> = grips[i][side].0.iter().map(|(i, b)| (*i, s * k * (ax.x * b[o] + ax.y * b[o + 1] + ax.z * b[o + 2]))).collect(); let mut x = vec![0.0; nets[p].mass.len() * 5]; for (i, b) in &by { x[*i] += b; } nets[p].gives(&mut x); had[p].push((r, by, x)); if p > 0 { for c in 0..3 { let e = V3::axis(c); rigid[r * free + (p - 1) * 6 + c] = if o == 0 { s * ax.dot(e) } else { 0.0 }; rigid[r * free + (p - 1) * 6 + 3 + c] = if o == 0 { s * ax.dot(e.cross(l.at - mid)) / long } else { s * k * ax.dot(e) / long }; } } } }
        if self.cell > 0.0 { for h in &had { for (r, by, _) in h { for (c, _, x) in h { soft[r * m + c] += by.iter().map(|(i, b)| x[*i] * b).sum::<f64>(); } } } for r in 0..m { for c in 0..r { let v = 0.5 * (soft[r * m + c] + soft[c * m + r]); soft[r * m + c] = v; soft[c * m + r] = v; } } }
        let soft = if self.cell == 0.0 { Soft::Each((0..m).map(|r| soft[r * m + r]).collect()) } else { Soft::Whole(Whole::new(m, soft, 1e-12).ok_or("Two of the joints are in the same place.")?) }; let mut back = vec![0.0; m * free]; for c in 0..free { let mut x: Vec<f64> = (0..m).map(|r| rigid[r * free + c]).collect(); soft.solve(&mut x); for r in 0..m { back[r * free + c] = x[r]; } }
        let mut s = vec![0.0; free * free]; for r in 0..m { for i in 0..free { let v = rigid[r * free + i]; if v != 0.0 { for j in 0..free { s[i * free + j] += v * back[r * free + j]; } } } } let held = Whole::new(free, s, 1e-9); if held.is_none() { return Err("Its panels aren't all held to each other, so it would fold up or come apart.".into()); }
        Ok(Fast { q: self, nets, kg, mid, turn, rows, had, soft, rigid, back, held, long, grips: RefCell::new(vec![]), lifts: RefCell::new(None), taps: RefCell::new(None) })
    }
}
/// How it all stands after a push: every panel's numbers, and what the joints carry.
struct Shape { x: Vec<Vec<f64>>, links: Vec<[f64; 6]> }
impl Fast<'_> {
    fn grip(&self, s: &Spot) -> Rc<Grip> { let mut l = self.grips.borrow_mut(); if let Some(q) = l.iter().find(|q| q.0.on == s.on && q.0.at == s.at && q.0.r == s.r) { return q.1.clone(); } let g = Rc::new(self.nets[s.on].grip(&self.q.panes[s.on], s)); l.push((*s, g.clone())); g }
    /// Lets it float under these pushes. What they leave over speeds up its own mass.
    fn go(&self, on: &[(Spot, V3, V3)], g: V3, spin: V3) -> Shape {
        let (q, np, free, m) = (self.q, self.nets.len(), (self.nets.len() - 1) * 6, self.rows.len()); let mut f: Vec<Vec<f64>> = self.nets.iter().map(|n| vec![0.0; n.mass.len() * 5]).collect(); let mut sums = vec![(V3::ZERO, V3::ZERO); np];
        for (s, p, t) in on { self.grip(s).give(*p, *t, &mut f[s.on]); let o = &mut sums[s.on]; o.0 += *p; o.1 += *t + (s.at - self.mid).cross(*p); }
        let own = |r: V3| g + r * spin.dot(spin) - spin * spin.dot(r); let (mut p, mut t) = sums.iter().fold((V3::ZERO, V3::ZERO), |a, b| (a.0 + b.0, a.1 + b.1)); for n in &self.nets { for ((m, at), h) in n.mass.iter().zip(&n.at).zip(&n.heavy) { let v = own(*h - self.mid) * *m; p += v; t += (*at - self.mid).cross(v); } } let (a, w) = (p * (1.0 / self.kg), self.turn * t);
        for (k, n) in self.nets.iter().enumerate() { for (i, ((m, at), h)) in n.mass.iter().zip(&n.at).zip(&n.heavy).enumerate() { let r = *h - self.mid; let v = (own(r) - a - w.cross(r)) * *m; n.load(&q.panes[k], i, v, &mut f[k]); sums[k].0 += v; sums[k].1 += (*at - self.mid).cross(v); } }
        let mut y = vec![0.0; m]; for (k, n) in self.nets.iter().enumerate() { n.gives(&mut f[k]); if n.k.is_none() { continue; } for (r, by, _) in &self.had[k] { y[*r] += by.iter().map(|(i, b)| f[k][*i] * b).sum::<f64>(); } } self.soft.solve(&mut y);
        let mut z: Vec<f64> = (1..np).flat_map(|k| { let (p, t) = sums[k]; let t = t * (1.0 / self.long); [p.x, p.y, p.z, t.x, t.y, t.z] }).collect(); for r in 0..m { for c in 0..free { z[c] -= self.rigid[r * free + c] * y[r]; } } if let Some(h) = &self.held { h.solve(&mut z); } for r in 0..m { y[r] += (0..free).map(|c| self.back[r * free + c] * z[c]).sum::<f64>(); }
        for (k, n) in self.nets.iter().enumerate() { for (r, _, x) in self.had[k].iter().filter(|_| n.k.is_some()) { let c = y[*r]; if c != 0.0 { for (a, b) in f[k].iter_mut().zip(x) { *a -= c * b; } } } if k > 0 { let v = &z[(k - 1) * 6..]; n.shift(&q.panes[k], self.mid, V3::from(v), V3::from(&v[3..]) * (1.0 / self.long), &mut f[k]); } }
        // Whatever the whole thing drifted and turned by comes off again.
        let (mut p, mut t) = (V3::ZERO, V3::ZERO); for (k, n) in self.nets.iter().enumerate() { for (i, (m, h)) in n.mass.iter().zip(&n.heavy).enumerate() { let v = n.goes(&q.panes[k], i, &f[k]) * *m; p += v; t += (*h - self.mid).cross(v); } } let (p, t) = (p * (-1.0 / self.kg), self.turn * t * -1.0); for (k, n) in self.nets.iter().enumerate() { n.shift(&q.panes[k], self.mid, p, t, &mut f[k]); }
        let mut links = vec![[0.0; 6]; q.links.len()]; for (r, (i, d)) in self.rows.iter().enumerate() { links[*i][*d] = y[r] * if *d < 3 { 1.0 } else { TURN }; } Shape { x: f, links }
    }
    fn moved(&self, s: &Spot, x: &Shape) -> (V3, V3) { self.grip(s).moved(&x.x[s.on]) }
    fn told(&self, c: &Case) -> Result<Told, String> {
        let (feet, tips) = self.stand(c); let mut on = c.on.clone(); on.extend(self.q.feet.iter().zip(&feet).map(|(s, f)| (s.0, *f, V3::ZERO))); let x = self.go(&on, if feet.is_empty() { V3::ZERO } else { c.g }, c.spin);
        Ok(Told { moved: self.q.spots.iter().map(|s| self.moved(s, &x)).collect(), work: self.nets.iter().zip(&self.q.panes).zip(&x.x).map(|((n, p), x)| n.work(p, x)).collect(), links: x.links, leans: self.leans(c, &feet), feet, tips })
    }
    fn taps(&self) -> Rc<Taps> {
        if let Some(t) = &*self.taps.borrow() { return t.clone(); } let q = self.q; let mut spots: Vec<Spot> = match q.base { Base::One(s) => vec![s], _ => q.feet.iter().map(|f| f.0).collect() }; let held = spots.len(); for (s, f, _) in q.cases.iter().flat_map(|c| &c.on) { if *f != V3::ZERO && !spots.iter().any(|p| p.on == s.on && p.at == s.at) { spots.push(*s); } }
        // Nothing drifts: what one of these leaves over speeds up its own mass, and that comes off again as soon as they're put together so that they add up to nothing.
        let one = matches!(q.base, Base::One(_)); let mut by = vec![vec![[(V3::ZERO, V3::ZERO); 6]; spots.len()]; spots.len()]; for (j, s) in spots.iter().enumerate() { for k in 0..if one && j < held { 6 } else { 3 } { let (f, m) = if k < 3 { (V3::axis(k), V3::ZERO) } else { (V3::ZERO, V3::axis(k - 3)) }; let x = self.go(&[(*s, f, m)], V3::ZERO, V3::ZERO); for (i, p) in spots.iter().enumerate() { by[i][j][k] = self.moved(p, &x); } } }
        let t = Rc::new(Taps { spots, by }); *self.taps.borrow_mut() = Some(t.clone()); t
    }
    /// How many times bigger the pushes could get before all of it leans over sideways, joints and all. A push that squashes does work as the place it's on swings round what holds it up: half the push, times the square of how far that goes, over how far away it is. It gives way when the best way to lean gives back as much as it costs to bend the panels and the joints, and every way there is of pushing on the places that are pushed gets a say.
    /// `feet` is what the floor gives back. Panels that bow out by themselves aren't seen here: that's a matter for each panel's own cubes.
    fn leans(&self, c: &Case, feet: &[V3]) -> f64 {
        if matches!(self.q.base, Base::Nobody) { return f64::INFINITY; } let t = self.taps(); let one = matches!(self.q.base, Base::One(_)); let held = if one { 1 } else { self.q.feet.len() }; if held == 0 { return f64::INFINITY; }
        // It stands on the feet that press. If that's too few to stand on, something else has to keep it down, and then all of them count.
        let most = feet.iter().map(|f| f.norm()).fold(0.0, f64::max); let wide = |l: &[usize]| -> Option<(V3, M3)> { let mid = l.iter().fold(V3::ZERO, |a, i| a + t.spots[*i].at) * (1.0 / l.len() as f64); let d: Vec<V3> = l.iter().map(|i| t.spots[*i].at - mid).collect(); let far = d.iter().map(|v| v.norm()).fold(0.0, f64::max); if d.iter().flat_map(|a| d.iter().map(move |b| a.cross(*b).norm())).fold(0.0, f64::max) < 1e-2 * far * far { return None; } inverse(d.iter().fold(M3::ZERO, |s, v| s + heft(1.0, *v, *v))).map(|j| (mid, j)) };
        let (on, mid, j): (Vec<usize>, V3, M3) = if one { (vec![0], t.spots[0].at, M3::I) } else { let press: Vec<usize> = (0..held).filter(|i| feet[*i].norm() > 0.02 * most).collect(); if let Some((mid, j)) = wide(&press) { (press, mid, j) } else { let all: Vec<usize> = (0..held).collect(); match wide(&all) { Some((mid, j)) => (all, mid, j), None => return f64::INFINITY } } };
        // What each push does as its place swings round the middle of what holds it. One that pulls holds it up.
        let mut pushed: Vec<(usize, V3)> = vec![]; for (s, f, _) in &c.on { let Some(i) = t.spots.iter().position(|p| p.on == s.on && p.at == s.at) else { continue }; if on.contains(&i) { continue; } match pushed.iter_mut().find(|p| p.0 == i) { Some(p) => p.1 += *f, None => pushed.push((i, *f)) } } pushed.retain(|p| p.1 != V3::ZERO); let give: Vec<(V3, f64)> = pushed.iter().map(|(i, f)| { let r = t.spots[*i].at - mid; let l = r.norm().max(1e-6); (r * (1.0 / l), -f.dot(r) / (l * l)) }).collect(); if !give.iter().any(|g| g.1 > 0.0) { return f64::INFINITY; }
        // How far each of them goes for one newton on another, seen from what holds it.
        let n = pushed.len() * 3; let mut a = vec![0.0; n * n]; for (q, (from, _)) in pushed.iter().enumerate() { let arm = t.spots[*from].at - mid; for k in 0..3 { let f = V3::axis(k); let m = arm.cross(f); let back: Vec<(usize, V3)> = if one { vec![(0, -f)] } else { let w = j * m; on.iter().map(|i| (*i, (f * (1.0 / on.len() as f64) + w.cross(t.spots[*i].at - mid)) * -1.0)).collect() };
            let goes = |i: usize| { let mut o = t.by[i][*from][k]; for (h, f) in &back { for a in 0..3 { let b = t.by[i][*h][a]; o.0 += b.0 * f.at(a); o.1 += b.1 * f.at(a); } } if one { for a in 0..3 { let b = t.by[i][0][3 + a]; o.0 += b.0 * -m.at(a); o.1 += b.1 * -m.at(a); } } o };
            let (p, w) = if one { goes(0) } else { let l: Vec<(V3, V3)> = on.iter().map(|i| (t.spots[*i].at - mid, goes(*i).0)).collect(); (l.iter().fold(V3::ZERO, |s, x| s + x.1) * (1.0 / l.len() as f64), j * l.iter().fold(V3::ZERO, |s, x| s + x.0.cross(x.1))) }; for (r, (i, _)) in pushed.iter().enumerate() { let d = goes(*i).0 - p - w.cross(t.spots[*i].at - mid); for b in 0..3 { a[(r * 3 + b) * n + q * 3 + k] = d.at(b); } } } }
        for i in 0..n { for k in 0..i { let v = 0.5 * (a[i * n + k] + a[k * n + i]); a[i * n + k] = v; a[k * n + i] = v; } } let (val, vec) = eigen(&a, n); let half = |i: usize, k: usize| vec[i * n + k] * val[k].max(0.0).sqrt(); let mut s = vec![0.0; n * n];
        for (r, (way, k)) in give.iter().enumerate() { for x in 0..n { let l = v3(half(r * 3, x), half(r * 3 + 1, x), half(r * 3 + 2, x)); let l = (l - *way * way.dot(l)) * *k; for y in 0..n { s[y * n + x] += half(r * 3, y) * l.x + half(r * 3 + 1, y) * l.y + half(r * 3 + 2, y) * l.z; } } } let top = eigen(&s, n).0[n - 1]; if top > 1e-9 { BENT / top } else { f64::INFINITY }
    }
    /// What the floor pushes back with at each foot: up and never down, shared out the way the whole thing bends, and sideways only as far as it grips. The same rule as for a single part, in field/feel.rs.
    fn stand(&self, c: &Case) -> (Vec<V3>, f64) {
        let feet = &self.q.feet; let n0 = feet.len(); let mut out = vec![V3::ZERO; n0]; let up = c.g.unit() * -1.0; if n0 == 0 || up == V3::ZERO { return (out, 0.0); } let at: Vec<V3> = feet.iter().map(|f| f.0.at - self.mid).collect(); let (mut f, mut m) = (c.g * self.kg, V3::ZERO); for (s, p, t) in &c.on { f += *p; m += *t + (s.at - self.mid).cross(*p); }
        let press = -f.dot(up); if press <= 0.0 { return (out, 0.0); } let whole = m; let mid = at.iter().fold(V3::ZERO, |a, b| a + *b) * (1.0 / n0 as f64); let (x, y) = (up.side(), up.cross(up.side())); let level = mid.dot(up); let along = f + up * press; let m = m - (up * level).cross(along); let want = [press, -m.dot(x), -m.dot(y)]; // what's left has to be stopped by rubbing
        let rise = |s: &Shape, i: usize| self.moved(&feet[i].0, s).0.dot(up); let same = self.lifts.borrow().as_ref().filter(|l| l.0 == up).map(|l| l.1.clone()); let give = same.unwrap_or_else(|| { let l: Vec<Shape> = feet.iter().map(|s| self.go(&[(s.0, up, V3::ZERO)], V3::ZERO, V3::ZERO)).collect(); let g: Vec<Vec<f64>> = (0..n0).map(|i| l.iter().map(|l| rise(l, i)).collect()).collect(); *self.lifts.borrow_mut() = Some((up, g.clone())); g }); let push = self.go(&c.on, c.g, c.spin); let off: Vec<f64> = (0..n0).map(|i| rise(&push, i)).collect();
        let size = (0..n0).map(|i| give[i][i]).fold(0.0, f64::max).max(1e-300); let long = at.iter().map(|p| (*p - mid).norm()).fold(1e-6, f64::max); let row = |i: usize| { let t = at[i].cross(up); [1.0, t.dot(x) / long, t.dot(y) / long] }; let mut on: Vec<usize> = (0..n0).collect(); let mut n = vec![0.0; n0];
        for _ in 0..4 * n0 { let k = on.len(); let s = k + 3; let mut a = vec![0.0; s * s]; let mut b = vec![0.0; s]; for (p, &i) in on.iter().enumerate() { for (q, &j) in on.iter().enumerate() { a[p * s + q] = give[i][j] / size; } let r = row(i); for q in 0..3 { a[p * s + k + q] = r[q]; a[(k + q) * s + p] = r[q]; } b[p] = -off[i] / size; } b[k] = want[0]; b[k + 1] = want[1] / long; b[k + 2] = want[2] / long;
            let o = least(a, &b); n.fill(0.0); for (p, &i) in on.iter().enumerate() { n[i] = o[p]; } let worst = on.iter().copied().min_by(|a, b| n[*a].total_cmp(&n[*b])).unwrap(); if n[worst] < -1e-6 * press && on.len() > 1 { on.retain(|i| *i != worst); continue; }
            let gap = |i: usize| { let r = row(i); (off[i] + (0..n0).map(|j| give[i][j] * n[j]).sum::<f64>()) / size + (0..3).map(|q| r[q] * o[k + q]).sum::<f64>() }; let Some(back) = (0..n0).filter(|i| !on.contains(i) && gap(*i) < -1e-3 * press).min_by(|a, b| gap(*a).total_cmp(&gap(*b))) else { break }; on.push(back); on.sort_unstable(); } // a foot let go of too soon sinks into the floor, and is put back
        let n: Vec<f64> = n.iter().map(|v| v.max(0.0)).collect(); let sum: f64 = n.iter().sum::<f64>().max(1e-300); let c0 = at.iter().zip(&n).fold(V3::ZERO, |a, (p, n)| a + *p * (n / sum)); let turn: f64 = at.iter().zip(&n).map(|(p, n)| { let r = *p - c0; n * (r - up * r.dot(up)).dot(r) }).sum(); let spin = -(m - (c0 - up * c0.dot(up)).cross(along)).dot(up) / turn.max(1e-300);
        for (((o, (_, grip)), p), n) in out.iter_mut().zip(feet).zip(&at).zip(&n) { if *n > 0.0 { let mut t = along * (-n / sum) + up.cross(*p - c0) * (spin * n); let most = grip * n; if t.norm() > most { t = t * (most / t.norm()); } *o = up * *n + t; } }
        let left = at.iter().zip(&out).fold(whole, |s, (p, f)| s + p.cross(*f)) - (up * level).cross(at.iter().zip(&out).fold(f + up * press, |s, (_, f)| s + *f - up * f.dot(up))); let left = left - up * left.dot(up); (out, left.norm() / (press * long)) // what rubbing can't stop only slides, and that isn't tipping
    }
}

// ---- what the page calls ----
use crate::abi::{give, list, oops};
struct Read<'a>(&'a [f64]);
impl Read<'_> { fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let n = self.n(); if n.is_finite() && n >= 0.0 { n as usize } else { usize::MAX } } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) } fn spot(&mut self) -> Spot { Spot { on: self.k(), at: self.v(), r: self.n() } } fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() } }
/// One long list in: the panels, the joints, the feet, the spots, how big an oblong is, what holds it up if somebody asks when it leans over (0 for nobody, 1 for its feet, 2 and a spot), and the moments. One back: the weight, then for every moment what each joint carries, what each foot feels, how far it is from standing, how many times its pushes it takes to lean over, how far each spot moves and turns, and how hard each panel works.
pub fn read(l: &[f64]) -> Result<Panes, String> {
    let mut r = Read(l); let panes = r.many(|r| Pane { at: r.v(), u: r.v(), v: r.v(), w: r.n(), h: r.n(), t: r.n(), e: r.n(), nu: r.n(), rho: r.n(), line: r.many(|r| r.many(|r| [r.n(), r.n()])) }); let links = r.many(|r| Link { a: r.k(), b: r.k(), at: r.v(), x: r.v(), z: r.v(), r: r.n(), k: std::array::from_fn(|_| r.n()) });
    let feet = r.many(|r| (r.spot(), r.n())); let spots = r.many(|r| r.spot()); let cell = r.n(); let base = match r.k() { 0 => Base::Nobody, 1 => Base::Feet, _ => Base::One(r.spot()) }; let cases = r.many(|r| Case { g: r.v(), spin: r.v(), on: r.many(|r| (r.spot(), r.v(), r.v())) }); let end = r.n(); if end != 1.0 || l.iter().any(|v| !v.is_finite()) { return Err("The list of panels, joints and pushes stops short.".into()); } Ok(Panes { panes, links, feet, spots, cell, base, cases })
}
#[no_mangle] pub extern "C" fn panes_solve(p: *const f64, n: usize) -> usize {
    match read(list(p, n)).and_then(|q| q.all()) { Err(e) => oops(e), Ok((kg, l)) => { let mut o = vec![kg]; for c in &l { for v in &c.links { o.extend(v); } for v in &c.feet { o.extend([v.x, v.y, v.z]); } o.extend([c.tips, c.leans]); for (m, t) in &c.moved { o.extend([m.x, m.y, m.z, t.x, t.y, t.z]); } o.extend(&c.work); } give(o) } }
}
