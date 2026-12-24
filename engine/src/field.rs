//! Shapes as distances on a grid of points: below zero inside, above zero outside. From these come skins, lattices and lightened parts,
//! a quick solver that says how hard every bit is working, and a watertight mesh at the end.
use crate::{math::*, mesh::Mesh};
mod cubes;
pub mod feel;
pub mod grow;
mod lattice;
mod press;
mod skin;
pub use {cubes::*, lattice::*, press::*, skin::*};

/// How far each point of a grid is from the surface. Lengths are in whatever the shape was drawn in.
#[derive(Clone)]
pub struct Field { pub n: [usize; 3], pub h: f64, pub lo: V3, pub v: Vec<f32> }
type P3 = [f32; 3];
#[inline(always)] fn sub(a: P3, b: P3) -> P3 { [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
#[inline(always)] fn dot(a: P3, b: P3) -> f32 { a[0] * b[0] + a[1] * b[1] + a[2] * b[2] }
#[inline(always)] fn cross(a: P3, b: P3) -> P3 { [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] }
#[inline(always)] fn go(a: P3, d: P3, t: f32) -> P3 { [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t] }
/// The way from the nearest spot on a triangle to a point (Ericson, Real-Time Collision Detection, 5.1.5).
#[inline(always)] fn off(p: P3, t: &[P3; 3]) -> P3 {
    let [a, b, c] = *t; let (ab, ac, ap) = (sub(b, a), sub(c, a), sub(p, a)); let (d1, d2) = (dot(ab, ap), dot(ac, ap)); if d1 <= 0.0 && d2 <= 0.0 { return ap; }
    let bp = sub(p, b); let (d3, d4) = (dot(ab, bp), dot(ac, bp)); if d3 >= 0.0 && d4 <= d3 { return bp; }
    let vc = d1 * d4 - d3 * d2; if vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0 && d1 > d3 { return go(ap, ab, -d1 / (d1 - d3)); }
    let cp = sub(p, c); let (d5, d6) = (dot(ab, cp), dot(ac, cp)); if d6 >= 0.0 && d5 <= d6 { return cp; }
    let vb = d5 * d2 - d1 * d6; if vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0 && d2 > d6 { return go(ap, ac, -d2 / (d2 - d6)); }
    let va = d3 * d6 - d5 * d4; let (u, v) = (d4 - d3, d5 - d6); if va <= 0.0 && u >= 0.0 && v >= 0.0 && u + v > 0.0 { return go(bp, sub(c, b), -u / (u + v)); }
    let n = cross(ab, ac); let s = dot(n, n); if s <= 0.0 { return [1e18; 3]; } let k = dot(ap, n) / s; n.map(|v| v * k)
}
/// Squared distance from a point to a triangle.
#[inline(always)] fn reach(p: P3, t: &[P3; 3]) -> f32 { let q = off(p, t); dot(q, q) }
/// Where the surface crosses each upright line of a grid, sorted, with +1 going in and -1 coming out. A hair off centre, so no line runs down an edge.
struct Lines { from: Vec<u32>, hits: Vec<(f32, i32)> }
fn lines(m: &Mesh, nx: usize, ny: usize, h: f64, lo: V3) -> Lines {
    let (ex, ey) = (h * 1.234e-5, h * 2.718e-5); let mut all: Vec<(u32, f32, i32)> = vec![];
    for t in &m.t { let (a, b, c) = (m.v[t[0] as usize], m.v[t[1] as usize], m.v[t[2] as usize]); let d = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y); if d == 0.0 { continue; } let s = if d > 0.0 { -1 } else { 1 };
        let span = |p: f64, q: f64, r: f64, o: f64, n: usize| { let f = |v: f64| (v - o) / h; (f(p.min(q).min(r)).ceil().max(0.0) as usize, (f(p.max(q).max(r)).floor() + 1.0).clamp(0.0, n as f64) as usize) }; let (x0, x1) = span(a.x, b.x, c.x, lo.x + ex, nx); let (y0, y1) = span(a.y, b.y, c.y, lo.y + ey, ny);
        for iy in y0..y1 { let y = lo.y + iy as f64 * h + ey; for ix in x0..x1 { let x = lo.x + ix as f64 * h + ex; let u = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / d; let v = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / d; if u >= 0.0 && v >= 0.0 && u + v <= 1.0 { all.push(((ix + nx * iy) as u32, ((a.z + (b.z - a.z) * u + (c.z - a.z) * v - lo.z) / h) as f32, s)); } } } }
    let mut from = vec![0u32; nx * ny + 1]; for a in &all { from[a.0 as usize + 1] += 1; } for i in 0..nx * ny { from[i + 1] += from[i]; } let mut at = from.clone(); let mut hits = vec![(0.0, 0); all.len()]; for (c, z, s) in all { hits[at[c as usize] as usize] = (z, s); at[c as usize] += 1; }
    for i in 0..nx * ny { hits[from[i] as usize..from[i + 1] as usize].sort_unstable_by(|a, b| a.0.total_cmp(&b.0)); } Lines { from, hits }
}
/// How much of each cube is really there: exact up each line, `sub` by `sub` lines to a cube.
pub fn share(m: &Mesh, n: [usize; 3], h: f64, lo: V3, sub: usize) -> Vec<f32> {
    let k = 1.0 / sub as f64; let l = lines(m, n[0] * sub, n[1] * sub, h * k, lo + v3(h * k * 0.5, h * k * 0.5, 0.0)); let mut out = vec![0.0f32; n[0] * n[1] * n[2]]; let (each, k) = ((k * k) as f32, k as f32);
    for y in 0..n[1] * sub { for x in 0..n[0] * sub { let c = x + n[0] * sub * y; let q = x / sub + n[0] * (y / sub); let (mut w, mut at) = (0, 0.0f32); for (z, s) in &l.hits[l.from[c] as usize..l.from[c + 1] as usize] { let z = (z * k).clamp(0.0, n[2] as f32); if w > 0 { let (a, b) = (at as usize, (z as usize).min(n[2] - 1)); for i in a..=b { let t = z.min(i as f32 + 1.0) - at.max(i as f32); if t > 0.0 { out[q + n[0] * n[1] * i] += t * each; } } } w += s; at = z; } } }
    for v in &mut out { if *v > 0.999 { *v = 1.0; } } out
}

impl Field {
    pub fn new(n: [usize; 3], h: f64, lo: V3, v: f32) -> Field { Field { n, h, lo, v: vec![v; n[0] * n[1] * n[2]] } }
    /// A grid with room for a shape and `pad` more points all round it. Its flat sides fall between points, not on them.
    pub fn room(m: &Mesh, h: f64, pad: usize) -> Field { let (a, b) = m.size(); let n = |a: f64, b: f64| ((b - a) / h - 1e-6).ceil().max(1.0) as usize + pad * 2; let n = [n(a.x, b.x), n(a.y, b.y), n(a.z, b.z)]; let lo = |a: f64, b: f64, n: usize| (a + b) * 0.5 - (n - 1) as f64 * h * 0.5; Field::new(n, h, v3(lo(a.x, b.x, n[0]), lo(a.y, b.y, n[1]), lo(a.z, b.z, n[2])), 1e9) }
    #[inline] pub fn ix(&self, i: usize, j: usize, k: usize) -> usize { (k * self.n[1] + j) * self.n[0] + i }
    pub fn point(&self, i: usize, j: usize, k: usize) -> V3 { self.lo + v3(i as f64, j as f64, k as f64) * self.h }
    /// Signed distance from a closed mesh, to the triangles themselves, for `band` steps either side; `deep` carries it on through the inside.
    pub fn of(m: &Mesh, n: [usize; 3], h: f64, lo: V3, band: f32, deep: bool) -> Field { Field::near(m, n, h, lo, band, deep).0 }
    /// The same, with the triangle each point is nearest to (MAX where none is near).
    pub fn near(m: &Mesh, n: [usize; 3], h: f64, lo: V3, band: f32, deep: bool) -> (Field, Vec<u32>) {
        let g = |p: V3| -> P3 { let q = (p - lo) * (1.0 / h); [q.x as f32, q.y as f32, q.z as f32] }; let tri: Vec<[P3; 3]> = m.t.iter().map(|t| [g(m.v[t[0] as usize]), g(m.v[t[1] as usize]), g(m.v[t[2] as usize])]).collect(); let len = n[0] * n[1] * n[2]; let far = band; let band = far.min(1.5); let (mut d, mut who) = (vec![far * far; len], vec![u32::MAX; len]);
        for (id, t) in tri.iter().enumerate() { let [a, b, c] = *t; let nn = cross(sub(b, a), sub(c, a)); let ln = dot(nn, nn).sqrt(); let r = |i: usize| ((a[i].min(b[i]).min(c[i]) - band).ceil().max(0.0) as usize, (a[i].max(b[i]).max(c[i]) + band).floor().min(n[i] as f32 - 1.0)); let ((x0, x1), (y0, y1), (z0, z1)) = (r(0), r(1), r(2)); if x1 < 0.0 || y1 < 0.0 || z1 < 0.0 { continue; }
            for k in z0..=z1 as usize { for j in y0..=y1 as usize { let (mut i0, mut i1) = (x0 as f32, x1); if ln > 0.0 { let s = nn[1] * (j as f32 - a[1]) + nn[2] * (k as f32 - a[2]) - nn[0] * a[0]; let w = band * ln; if nn[0].abs() > 1e-5 * ln { let (u, v) = ((-w - s) / nn[0], (w - s) / nn[0]); i0 = i0.max(u.min(v).ceil()); i1 = i1.min(u.max(v).floor()); } else if s.abs() > w { continue; } } // only points near its plane
                if i1 < i0 { continue; } let o = (k * n[1] + j) * n[0]; for i in i0 as usize..=i1 as usize { let e = reach([i as f32, j as f32, k as f32], t); if e < d[o + i] { d[o + i] = e; who[o + i] = id as u32; } } } } }
        // Inside or outside: count surfaces crossed on the way up.
        let l = lines(m, n[0], n[1], h, lo); let mut inside = vec![false; len]; for c in 0..n[0] * n[1] { let (mut w, mut q) = (0, l.from[c] as usize); let end = l.from[c + 1] as usize; if q == end { continue; } for k in 0..n[2] { while q < end && l.hits[q].0 <= k as f32 { w += l.hits[q].1; q += 1; } inside[c + n[0] * n[1] * k] = w > 0; } }
        for v in &mut d { *v = v.sqrt(); }
        // Farther out each point asks its neighbours which triangle they found nearest, sweeping from all eight corners.
        if deep { for (i, v) in d.iter_mut().enumerate() { if inside[i] && who[i] == u32::MAX { *v = 1e9; } } } if deep || far > band { for way in 0..8 { let (fx, fy, fz) = (way & 1 == 0, way & 2 == 0, way & 4 == 0); let step = |f: bool, s: usize| if f { -(s as isize) } else { s as isize }; let near = [(0, fx, 1), (1, fy, n[0]), (2, fz, n[0] * n[1])].map(|(a, f, s)| (a, f, step(f, s))); let pick = |f: bool, i: usize, n: usize| if f { i } else { n - 1 - i };
            for kk in 0..n[2] { let k = pick(fz, kk, n[2]); for jj in 0..n[1] { let j = pick(fy, jj, n[1]); let o = (k * n[1] + j) * n[0]; for ii in 0..n[0] { let i = pick(fx, ii, n[0]); let q = o + i; if d[q] <= band { continue; } for (a, f, s) in near { let c = [i, j, k][a]; if if f { c == 0 } else { c + 1 == n[a] } { continue; } let o = (q as isize + s) as usize; let w = who[o]; if w == u32::MAX || w == who[q] || d[o] >= d[q] + 1.0 { continue; } let e = reach([i as f32, j as f32, k as f32], &tri[w as usize]).sqrt(); if e < d[q] { d[q] = e; who[q] = w; } } } } } } }
        // The nearest triangle doesn't always get passed along, so look round the spot each point was sent to, where the grid was measured exactly.
        if deep || far > band { for k in 0..n[2] { for j in 0..n[1] { for i in 0..n[0] { let q = (k * n[1] + j) * n[0] + i; if d[q] <= band || who[q] == u32::MAX { continue; } let p = [i as f32, j as f32, k as f32]; for _ in 0..2 { let mine = who[q]; let c = sub(p, off(p, &tri[mine as usize])); let c = [0, 1, 2].map(|a| (c[a].max(0.0) as usize).min(n[a] - 2)); let o = (c[2] * n[1] + c[1]) * n[0] + c[0]; for s in [0, 1, n[0], n[0] + 1] { for s in [s, s + n[0] * n[1]] { let w = who[o + s]; if w == u32::MAX || w == who[q] { continue; } let e = reach(p, &tri[w as usize]).sqrt(); if e < d[q] { d[q] = e; who[q] = w; } } } if who[q] == mine { break; } } } } } }
        let h32 = h as f32; for (v, i) in d.iter_mut().zip(&inside) { *v *= if *i { -h32 } else { h32 }; } (Field { n, h, lo, v: d }, who)
    }
    /// The same field read off at the points of another grid, along smooth curves (cubic B-splines), so no stairs show.
    pub fn onto(&self, n: [usize; 3], h: f64, lo: V3) -> Field {
        let mut v = self.v.clone(); let mut size = self.n; for a in 0..3 { let from = size[a]; let (s, o) = (h / self.h, (lo.at(a) - self.lo.at(a)) / self.h); let w: Vec<([usize; 4], [f32; 4])> = (0..n[a]).map(|i| { let x = i as f64 * s + o; let f = x.floor(); let t = (x - f) as f32; let c = |k: i64| (f as i64 + k).clamp(0, from as i64 - 1) as usize; let u = 1.0 - t; ([c(-1), c(0), c(1), c(2)], [u * u * u / 6.0, (4.0 - 6.0 * t * t + 3.0 * t * t * t) / 6.0, (4.0 - 6.0 * u * u + 3.0 * u * u * u) / 6.0, t * t * t / 6.0]) }).collect();
            let inner: usize = size[..a].iter().product(); let outer: usize = size[a + 1..].iter().product(); let mut out = vec![0.0f32; inner * n[a] * outer];
            for q in 0..outer { let src = &v[q * inner * from..(q + 1) * inner * from]; for (i, (c, w)) in w.iter().enumerate() { let dst = &mut out[(q * n[a] + i) * inner..(q * n[a] + i + 1) * inner]; let r = c.map(|c| &src[c * inner..(c + 1) * inner]); for (p, d) in dst.iter_mut().enumerate() { *d = r[0][p] * w[0] + r[1][p] * w[1] + r[2][p] * w[2] + r[3][p] * w[3]; } } } v = out; size[a] = n[a]; }
        Field { n, h, lo, v }
    }
    /// Reads the field off between its points, at the middles of some cubes.
    pub fn sample(&self, n: [usize; 3], h: f64, lo: V3) -> Vec<f32> { let c = |a: usize| -> Vec<(usize, f32)> { (0..n[a]).map(|i| { let x = ((lo.at(a) + (i as f64 + 0.5) * h - self.lo.at(a)) / self.h).clamp(0.0, self.n[a] as f64 - 1.001); (x as usize, x.fract() as f32) }).collect() }; let (cx, cy, cz) = (c(0), c(1), c(2)); let (sy, sz) = (self.n[0], self.n[0] * self.n[1]); let mut o = Vec::with_capacity(n[0] * n[1] * n[2]); for &(k, z) in &cz { for &(j, y) in &cy { let q = k * sz + j * sy; for &(i, x) in &cx { let l = |o: usize| self.v[o] + (self.v[o + 1] - self.v[o]) * x; let m = |o: usize| { let a = l(o); a + (l(o + sy) - a) * y }; let a = m(q + i); o.push(a + (m(q + i + sz) - a) * z); } } } o }
    /// Numbers given for a block of cubes, read off smoothly at the points of this grid. Cubes marked empty (nan) first take the average of their neighbours.
    pub fn spread(&self, n: [usize; 3], h: f64, lo: V3, v: &[f32]) -> Field { let mut f = Field { n, h, lo: lo + v3(h, h, h) * 0.5, v: v.to_vec() }; for _ in 0..4 { let old = f.v.clone(); for k in 0..n[2] { for j in 0..n[1] { for i in 0..n[0] { let q = f.ix(i, j, k); if !old[q].is_nan() { continue; } let (mut s, mut c) = (0.0, 0.0); for d in 0..27usize { let (a, b, e) = (i + d % 3, j + d / 3 % 3, k + d / 9); if a == 0 || b == 0 || e == 0 || a > n[0] || b > n[1] || e > n[2] { continue; } let w = old[f.ix(a - 1, b - 1, e - 1)]; if !w.is_nan() { s += w; c += 1.0; } } if c > 0.0 { f.v[q] = s / c; } } } } } let (mut s, mut c) = (0.0f64, 0.0); for x in &f.v { if !x.is_nan() { s += *x as f64; c += 1.0; } } let mean = (s / f64::max(c, 1.0)) as f32; for x in &mut f.v { if x.is_nan() { *x = mean; } } f.onto(self.n, self.h, self.lo) }
    /// Carries the values found `deep` under a surface straight out to it and a little beyond, so a cut made along them meets the outside squarely and leaves no knife edge (Adalsteinsson and Sethian, 1999: each point takes after its deeper neighbours).
    fn square(&mut self, part: &Field, deep: f32) { let [nx, ny, nz] = self.n; let past = (self.h * 3.0) as f32; let mut shell: Vec<(f32, u32)> = part.v.iter().enumerate().filter(|(_, d)| **d > -deep && **d < past).map(|(i, d)| (*d, i as u32)).collect(); shell.sort_unstable_by(|a, b| a.0.total_cmp(&b.0));
        for (d, q) in shell { let q = q as usize; let (mut s, mut w) = (0.0f32, 0.0f32); for (i, n, step) in [(q % nx, nx, 1), (q / nx % ny, ny, nx), (q / nx / ny, nz, nx * ny)] { let mut best = (0.0f32, q); if i > 0 && d - part.v[q - step] > best.0 { best = (d - part.v[q - step], q - step); } if i + 1 < n && d - part.v[q + step] > best.0 { best = (d - part.v[q + step], q + step); } s += best.0 * self.v[best.1]; w += best.0; } if w > 0.0 { self.v[q] = s / w; } } }
    /// Turns a field of densities into the shape where they are highest: just enough of `part`, with the pads, to make up the `keep` share of its volume. Cuts run square to the outside for the last `deep` of the way.
    pub fn level(&mut self, part: &Field, pads: &Field, keep: f64, deep: f32) { if deep > 0.0 { self.square(part, deep); } let mut inside: Vec<f32> = vec![]; let mut whole = 0usize; for i in 0..self.v.len() { if part.v[i] < 0.0 { whole += 1; if pads.v[i] >= 0.0 { inside.push(self.v[i]); } } } if inside.is_empty() { return; } let want = (keep * whole as f64) as i64 - (whole - inside.len()) as i64; let n = inside.len(); let at = n - (want.clamp(1, n as i64) as usize); let cut = *inside.select_nth_unstable_by(at, |a, b| a.total_cmp(b)).1;
        let h = self.h as f32; for v in &mut self.v { *v = ((cut - *v) * 4.0).clamp(-1.0, 1.0) * h; } self.v = Field::of(&self.mesh(true, 3), self.n, self.h, self.lo, 2.5, false).v; }
    /// Half the thickness of the shape round each point: how deep the deepest spot within `reach` lies. A thin plate reads thin all through, a thick block reads thick up to its skin. Its middle falls between two points as often as not, hence the half step.
    pub fn thick(&self, reach: f64) -> Field { let k = (reach / self.h).round().max(1.0) as usize; let [nx, ny, nz] = self.n; let half = self.h as f32 * 0.5; let mut v: Vec<f32> = self.v.iter().map(|v| half - v).collect(); let top = |d: &mut [f32], s: &[f32]| for (d, s) in d.iter_mut().zip(s) { if *s > *d { *d = *s; } };
        for (n, step) in [(nx, 1), (ny, nx), (nz, nx * ny)] { let old = v.clone(); let lot = n * step; for (o, s) in v.chunks_exact_mut(lot).zip(old.chunks_exact(lot)) { for j in 1..=k.min(n - 1) { let j = j * step; top(&mut o[j..], &s[..lot - j]); top(&mut o[..lot - j], &s[j..]); } } } self.like(0.0).with(v) }
    fn with(mut self, v: Vec<f32>) -> Field { self.v = v; self }
    /// Leaves no thread or web of `part` less than about `2 r` thick and no crack narrower than that, or a step and a half of the grid if that's more, and everything else as it is. Wants true distances.
    pub fn firm(&self, part: &Field, r: f64) -> Field {
        let h = self.h as f32; let r = (r as f32 / h).max(0.8); let [nx, ny, nz] = self.n; let d: Vec<f32> = self.v.iter().zip(&part.v).map(|(a, b)| -a.max(*b) / h).collect(); let mut f = self.clone(); let k = (r + 1.5).ceil() as usize; let pad = 2 * k + 2;
        let at = |p: P3| { let i = p.map(|x| x as usize); let t = [0, 1, 2].map(|c| p[c] - i[c] as f32); let q = (i[2] * ny + i[1]) * nx + i[0]; let l = |o: usize| d[o] + (d[o + 1] - d[o]) * t[0]; let m = |o: usize| { let a = l(o); a + (l(o + nx) - a) * t[1] }; let a = m(q); a + (m(q + nx * ny) - a) * t[2] };
        for z in pad..nz.saturating_sub(pad) { for y in pad..ny.saturating_sub(pad) { for x in pad..nx.saturating_sub(pad) { let q = (z * ny + y) * nx + x; let own = d[q].abs(); if own >= r || part.v[q] >= 0.0 { continue; } let w = d[q].signum(); // 1 in the stuff, -1 in the gaps
            // Look straight across from the nearest side to the far one. Half the way across is how thick it is, as long as the far side faces the other way: if not, this is only the corner of something thicker.
            let g = [d[q + 1] - d[q - 1], d[q + nx] - d[q - nx], d[q + nx * ny] - d[q - nx * ny]]; let l = dot(g, g).sqrt(); let mut c = [x as f32, y as f32, z as f32]; if l > 1e-2 { let g = g.map(|v| v * w / l); let (mut half, mut far, mut last, mut thin) = (own, 0.5f32, [own; 3], false); while far <= 2.0 * r + 2.0 { let s = at(go(c, g, far)) * w; half = half.max((own + s + far) * 0.5); if half >= r { break; } if s < 0.0 && last[0] < 0.0 && last[1] - s > 0.7 { thin = true; if s < -1.0 { break; } } last = [s, last[0], last[1]]; far += 0.5; } if !thin || half >= r { continue; } c = go(c, g, half - own); }
            let lo = c.map(|v| (v - r - 1.5).ceil() as usize); for k in lo[2]..=(c[2] + r + 1.5) as usize { for j in lo[1]..=(c[1] + r + 1.5) as usize { for i in lo[0]..=(c[0] + r + 1.5) as usize { let e = sub([i as f32, j as f32, k as f32], c); let v = &mut f.v[(k * ny + j) * nx + i]; *v = v.min((dot(e, e).sqrt() - r) * h); } } }
        } } } f
    }
    /// Lets go of anything these pads would hold on to that's less than `2 r` thick, unless the part is that thin there itself. A ring round a hole that just grazes a wall would otherwise leave a film of it behind.
    pub fn trim(&mut self, part: &Field, r: f64) { let mut held = self.clone(); for (a, b) in held.v.iter_mut().zip(&part.v) { *a = a.max(*b); } let r = (r / self.h - 1e-6).ceil() * self.h; let (t, p) = (held.thick(r), part.thick(r)); for ((v, t), p) in self.v.iter_mut().zip(&t.v).zip(&p.v) { *v = v.max((0.7 * p.min(r as f32) - t) * 4.0); } }
    /// Steps to the 26 points round one, with how long each is in thirds of a step.
    fn around(&self) -> Vec<(isize, usize)> { (0..27isize).filter(|d| *d != 13).map(|d| { let (a, b, c) = (d % 3 - 1, d / 3 % 3 - 1, d / 9 - 1); ((c * self.n[1] as isize + b) * self.n[0] as isize + a, 2 + (a.abs() + b.abs() + c.abs()) as usize) }).collect() }
    /// Which points are inside both this and `part`. The rim of the grid never is, so there's always a neighbour to look at.
    fn live(&self, part: &Field) -> Vec<bool> { let [nx, ny, nz] = self.n; let mut o = vec![false; self.v.len()]; for k in 1..nz - 1 { for j in 1..ny - 1 { for i in 1..nx - 1 { let c = (k * ny + j) * nx + i; o[c] = self.v[c] < 0.0 && part.v[c] < 0.0; } } } o }
    /// Ties on any pad the rest has let go of, with a rod of radius `r` along the shortest way through the part, well under its surface where it can. A bolt hole that carries nothing would float off otherwise. Gives back how many it tied.
    pub fn tie(&mut self, part: &Field, pads: &Field, r: f64) -> usize {
        let len = self.v.len(); let around = self.around(); let beside = |c: usize| around.iter().map(move |(o, w)| ((c as isize + o) as usize, *w)); let (live, inside) = (self.live(part), part.live(part)); let r = (r / self.h) as f32; let deep = |c: usize| (-part.v[c] / part.h as f32).min(r);
        let mut lump = vec![0usize; len]; let mut lots = vec![(0usize, false)]; for c in 0..len { if lump[c] != 0 || !live[c] { continue; } let id = lots.len(); lump[c] = id; let mut todo = vec![c]; let (mut n, mut pad) = (0, false); while let Some(c) = todo.pop() { n += 1; pad |= pads.v[c] < 0.0; for (o, w) in beside(c) { if w == 3 && lump[o] == 0 && live[o] { lump[o] = id; todo.push(o); } } } lots.push((n, pad)); }
        let mut order: Vec<usize> = (1..lots.len()).collect(); order.sort_by_key(|i| std::cmp::Reverse(lots[*i].0)); let mut on = vec![false; lots.len()]; if let Some(i) = order.first() { on[*i] = true; } let mut n = 0;
        for i in order.into_iter().skip(1).filter(|i| lots[*i].1 && lots[*i].0 > 7) {
            let mut far = vec![usize::MAX; len]; let mut from = vec![usize::MAX; len]; let mut near = vec![(0..len).filter(|c| lump[*c] == i).collect::<Vec<_>>()]; for c in &near[0] { far[*c] = 0; } let mut d = 0; let mut end = None;
            'go: while d < near.len() { for c in std::mem::take(&mut near[d]) { if far[c] != d { continue; } if on[lump[c]] { end = Some(c); break 'go; } for (o, w) in beside(c) { if !inside[o] { continue; } let t = d + w * (2 + (6.0 * (1.0 - deep(o) / r)) as usize); if far[o] > t { far[o] = t; from[o] = c; while near.len() <= t { near.push(vec![]); } near[t].push(o); } } } d += 1; }
            let Some(mut c) = end else { continue }; let mut way = vec![c]; while from[c] != usize::MAX { c = from[c]; way.push(c); }
            // Pull it straight wherever that keeps it as deep, then draw it.
            let [nx, ny, _] = self.n; let at = |c: usize| [(c % nx) as f32, (c / nx % ny) as f32, (c / nx / ny) as f32]; let mut a = 0; while a + 1 < way.len() { let mut b = way.len() - 1; let p = at(way[a]); while b > a + 1 { let least = way[a..=b].iter().map(|c| deep(*c)).fold(r, f32::min) * 0.8; let q = sub(at(way[b]), p); let steps = (dot(q, q).sqrt() * 2.0) as usize; if (1..steps).all(|s| { let x = go(p, q, s as f32 / steps as f32).map(|v| v.round() as usize); deep((x[2] * ny + x[1]) * nx + x[0]) >= least }) { break; } b -= 1; }
                let q = at(way[b]); let lo = [0, 1, 2].map(|k| (p[k].min(q[k]) - r - 2.0).max(0.0) as usize); let hi = [0, 1, 2].map(|k| ((p[k].max(q[k]) + r + 2.0) as usize).min(self.n[k] - 1)); for z in lo[2]..=hi[2] { for y in lo[1]..=hi[1] { for x in lo[0]..=hi[0] { let v = &mut self.v[(z * ny + y) * nx + x]; *v = v.min((rod([x as f32, y as f32, z as f32], p, q) - r) * self.h as f32); } } } a = b; }
            on[i] = true; n += 1;
        } n
    }
    /// Takes off dead ends: whatever reaches out from one small place and touches nothing else, such as the stubs of a strut that came out broken. With no load on it, it can't be carrying anything (Saint-Venant: what goes on at its root fades out within its own width). `pads` are the places that are held, pushed or bolted. Gives back how many points went.
    pub fn prune(&mut self, part: &Field, pads: &Field) -> usize {
        let [nx, ny, nz] = self.n; let len = self.v.len(); const NEVER: u32 = u32::MAX; let around = self.around(); let beside = |c: usize| around.iter().map(move |(o, w)| ((c as isize + o) as usize, *w));
        // How far each point lies from the pads by way of the stuff itself, in thirds of a step. Everything else, and the rim of the grid, never gets a number.
        let mut far = vec![NEVER; len]; let mut lots: Vec<Vec<u32>> = vec![vec![]]; let live = self.live(part); for c in 0..len { if live[c] && pads.v[c] < 0.0 { far[c] = 0; lots[0].push(c as u32); } }
        let mut d = 0; while d < lots.len() { for c in std::mem::take(&mut lots[d]) { if far[c as usize] != d as u32 { continue; } for (o, w) in beside(c as usize) { if live[o] && far[o] > (d + w) as u32 { far[o] = (d + w) as u32; while lots.len() <= d + w { lots.push(vec![]); } lots[d + w].push(o as u32); } } } d += 1; }
        let mut all: Vec<u32> = (0..len as u32).filter(|c| (1..NEVER).contains(&far[*c as usize])).collect(); all.sort_unstable_by(|a, b| far[*b as usize].cmp(&far[*a as usize])); let big = all.len() / 5; let mut seen = vec![0u32; len]; let mut id = 1; let mut gone: Vec<usize> = vec![]; let clear = self.h as f32 * 0.5; let at = |c: usize| v3((c % nx) as f64, (c / nx % ny) as f64, (c / nx / ny) as f64);
        // Take everything farther than some distance, then a little less, and so on. A lump of it that meets the rest in one patch, and reaches well beyond the size of that patch, is a dead end. A strut has two. Once a lump is too big it stays too big (marked 1).
        for level in (1..=d.saturating_sub(1) as u32 / 3).rev().map(|l| l * 3) { let first = id; for &c in all.iter().take_while(|c| far[**c as usize] >= level) { let c = c as usize; if seen[c] == 1 || seen[c] > first || self.v[c] >= 0.0 { continue; } id += 1; seen[c] = id; let mut lot = vec![c]; let mut rim: Vec<usize> = vec![]; let mut huge = false; let mut i = 0; while i < lot.len() && !huge { let c = lot[i]; i += 1; for (o, _) in beside(c) { if far[o] == NEVER || self.v[o] >= 0.0 { continue; } if far[o] < level { rim.push(o); } else if seen[o] == 1 { huge = true; } else if seen[o] != id { seen[o] = id; lot.push(o); } } huge |= lot.len() > big; }
            if huge { for c in lot { seen[c] = 1; } continue; } if lot.len() < 8 || rim.is_empty() { continue; } rim.sort_unstable(); rim.dedup(); let mid = rim.iter().fold(V3::ZERO, |s, c| s + at(*c)) * (1.0 / rim.len() as f64); let size = rim.iter().map(|c| (at(*c) - mid).norm()).fold(0.0, f64::max) + 0.5; let reach = lot.iter().map(|c| (at(*c) - mid).norm()).fold(0.0, f64::max) + 0.5; if reach < 1.6 * size { continue; }
            let mut left: std::collections::BTreeSet<usize> = rim.iter().copied().collect(); let mut todo = vec![]; todo.extend(left.pop_first()); while let Some(c) = todo.pop() { for (o, _) in beside(c) { if left.remove(&o) { todo.push(o); } } } if left.is_empty() { for c in lot.iter().chain(&rim) { self.v[*c] = self.v[*c].max((far[*c] as f32 - level as f32 + 0.5) * self.h as f32 / 3.0); } gone.extend(lot); } } }
        // The shape carries on a little way past the outside of the part. That goes too, or it would hold a film in place.
        let n = gone.len(); for _ in 0..3 { let mut next = vec![]; for c in gone { for (o, _) in beside(c) { if self.v[o] < clear && !live[o] && (1..nx - 1).contains(&(o % nx)) && (1..ny - 1).contains(&(o / nx % ny)) && (1..nz - 1).contains(&(o / nx / ny)) && !beside(o).any(|(q, _)| live[q] && self.v[q] < 0.0) { if self.v[o] < 0.0 { next.push(o); } self.v[o] = clear; } } } gone = next; } n
    }
    /// Volume below zero, counting the points near the surface by how far in they are.
    pub fn volume(&self) -> f64 { let h = self.h as f32; self.v.iter().map(|v| (0.5 - v / h).clamp(0.0, 1.0) as f64).sum::<f64>() * self.h.powi(3) }
    /// Drops everything below zero that isn't joined to a place marked in `keep`, and bits of space smaller than `tiny` that are shut in. Gives back how many points changed.
    pub fn tidy(&mut self, keep: impl Fn(usize) -> bool, tiny: usize) -> usize {
        let [nx, ny, nz] = self.n; let step = [1isize, -1, nx as isize, -(nx as isize), (nx * ny) as isize, -((nx * ny) as isize)]; let edge = |q: usize| { let (i, j, k) = (q % nx, q / nx % ny, q / nx / ny); [i + 1 == nx, i == 0, j + 1 == ny, j == 0, k + 1 == nz, k == 0] }; let small = (self.h * 0.3) as f32; let mut n = 0; let mut seen = vec![false; self.v.len()]; let mut todo: Vec<usize> = (0..self.v.len()).filter(|&i| self.v[i] < 0.0 && keep(i)).collect(); if todo.is_empty() { return 0; } for i in &todo { seen[*i] = true; }
        while let Some(q) = todo.pop() { let e = edge(q); for (s, e) in step.iter().zip(e) { if e { continue; } let o = (q as isize + s) as usize; if !seen[o] && self.v[o] < 0.0 { seen[o] = true; todo.push(o); } } } for i in 0..seen.len() { if !seen[i] && self.v[i] < 0.0 { self.v[i] = small; n += 1; } }
        if tiny > 0 { for i in 0..seen.len() { if seen[i] || self.v[i] < 0.0 { continue; } seen[i] = true; let mut lot = vec![i]; let mut at = 0; let mut open = false; while at < lot.len() { let e = edge(lot[at]); open |= e.iter().any(|x| *x); for (s, e) in step.iter().zip(e) { if e { continue; } let o = (lot[at] as isize + s) as usize; if !seen[o] && self.v[o] >= 0.0 { seen[o] = true; lot.push(o); } } at += 1; } if !open && lot.len() < tiny { n += lot.len(); for q in lot { self.v[q] = -small; } } } } n
    }
}
/// The lower of two distances, with a fillet of about `k` where they meet.
#[inline(always)] pub fn soft(a: f32, b: f32, k: f32) -> f32 { let t = (k - (a - b).abs()).max(0.0); a.min(b) - if k > 0.0 { t * t / (4.0 * k) } else { 0.0 } }
