//! Shapes as distances on a grid of points: below zero inside, above zero outside. From these come skins, lattices and lightened parts,
//! a quick solver that says how hard every bit is working, and a watertight mesh at the end.
use crate::{math::*, mesh::Mesh};
use std::sync::OnceLock;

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

// ---- lattices ----
#[derive(Clone, Copy, PartialEq, Debug)] pub enum Kind { Gyroid, Primitive, Honeycomb, Cubic, Centred, Octet }
pub const KINDS: [Kind; 6] = [Kind::Gyroid, Kind::Primitive, Kind::Honeycomb, Kind::Cubic, Kind::Centred, Kind::Octet];
/// The formula behind a wavy wall, and which way it climbs. One cell is one unit long.
pub fn wave(kind: Kind, p: V3) -> (f64, V3) { let k = std::f64::consts::TAU; let ((sx, cx), (sy, cy), (sz, cz)) = ((p.x * k).sin_cos(), (p.y * k).sin_cos(), (p.z * k).sin_cos()); if kind == Kind::Gyroid { (sx * cy + sy * cz + sz * cx, v3(cx * cy - sz * sx, cy * cz - sx * sy, cz * cx - sy * sz) * k) } else { (cx + cy + cz, v3(-sx, -sy, -sz) * k) } }
/// True distance to a wavy wall: walk to the wall, slide along it until straight below where we started.
pub fn foot(kind: Kind, p: V3) -> f64 { walk(kind, p, p) }
fn walk(kind: Kind, p: V3, from: V3) -> f64 { let mut q = from; let s = wave(kind, p).0; if wave(kind, q).1.norm() < 1e-3 { q = q + v3(3e-3, 2e-3, 1e-3); } for _ in 0..24 { let (f, g) = wave(kind, q); let l = g.dot(g).max(0.05); q = q - g * (f / l).clamp(-0.02, 0.02); let t = p - q; q = q + (t - g * (t.dot(g) / l)) * 0.6; } for _ in 0..3 { let (f, g) = wave(kind, q); q = q - g * (f / g.dot(g).max(0.05)); } (if wave(kind, q).0.abs() < 0.01 { (p - q).norm() } else { 9.0 }) * if s < 0.0 { -1.0 } else { 1.0 } } // 9 if it never got there
const FINE: usize = 40;
/// One cell of true distances, worked out once and read many times.
fn table(kind: Kind) -> &'static [f32] { static T: [OnceLock<Vec<f32>>; 2] = [OnceLock::new(), OnceLock::new()]; T[(kind == Kind::Primitive) as usize].get_or_init(|| { let f = |i: usize| i as f64 / FINE as f64; let mut v = Vec::with_capacity((FINE + 1).pow(3)); for k in 0..=FINE { for j in 0..=FINE { for i in 0..=FINE { v.push(if i == FINE { v[v.len() - FINE] } else { foot(kind, v3(f(i), f(j), f(k))) as f32 }); } } }
    // Halfway between two walls there is no telling which way to walk, and a few points wander off. They read much farther than their neighbours, so ask those again, starting a little to every side.
    let n = FINE + 1; let step = 1.0 / FINE as f32; for _ in 0..4 { let mut same = true; for q in 0..v.len() { let at = [q % n, q / n % n, q / n / n]; let far = [1, n, n * n].iter().zip(at).any(|(s, i)| (i > 0 && v[q].abs() > v[q - s].abs() + step * 1.05) || (i + 1 < n && v[q].abs() > v[q + s].abs() + step * 1.05)); if far { let p = v3(f(at[0]), f(at[1]), f(at[2])); for d in [V3::X, V3::Y, V3::Z] { for k in [-0.03, 0.03] { let w = walk(kind, p, p + d * k) as f32; if w.abs() < v[q].abs() - 1e-4 { v[q] = w; same = false; } } } } } if same { break; } } v }) }
/// Distance to a line between two points.
fn rod(p: P3, a: P3, b: P3) -> f32 { let (ab, ap) = (sub(b, a), sub(p, a)); let q = go(ap, ab, -(dot(ab, ap) / dot(ab, ab)).clamp(0.0, 1.0)); dot(q, q).sqrt() }
/// Distance from a point to the middle of the nearest wall or strut. `cell` in each direction, the third one being up. The room between walls falls into separate tunnels (`Kind::sides` of them).
/// With `side` 1, 2 or 3 it is how far inside that tunnel a point is, below zero outside it. That runs smoothly through the wall, so a tunnel can be drawn well on a grid coarser than the wall is thick.
pub fn lattice(kind: Kind, cell: P3, side: usize) -> impl Fn(P3) -> f32 {
    let t = if matches!(kind, Kind::Gyroid | Kind::Primitive) { table(kind) } else { &[] }; let half = [cell[0] / 2.0, cell[1] / 2.0, cell[2] / 2.0];
    move |p| { let wrap = |a: usize| { let q = p[a] / cell[a]; q - q.floor() };
        match kind {
            Kind::Gyroid | Kind::Primitive => { let c = |a: usize| { let q = wrap(a) * FINE as f32; let i = (q as usize).min(FINE - 1); (i, q - i as f32) }; let ((i, x), (j, y), (k, z)) = (c(0), c(1), c(2)); let s = FINE + 1; let o = (k * s + j) * s + i; let l = |o: usize| t[o] + (t[o + 1] - t[o]) * x; let m = |o: usize| { let a = l(o); a + (l(o + s) - a) * y }; let a = m(o); let d = (a + (m(o + s * s) - a) * z) * cell[0]; match side { 0 => d.abs(), 1 => d, _ => -d } }
            // Walls halfway between the middles of six-sided cells, `cell` across the flats.
            Kind::Honeycomb => { let (c, r) = (cell[0], cell[0] * 1.732_050_8); let (w, o) = if side == 0 { (c, 0.0) } else { (c * 3.0, c * side as f32) }; let near = |x: f32, y: f32| { let (a, b) = (x - (x / w).round() * w, y - (y / r).round() * r); (a, b) }; let ((a, b), (d, e)) = (near(p[0] - o, p[1]), near(p[0] - o - w * 0.5, p[1] - r * 0.5)); let (x, y) = if a * a + b * b < d * d + e * e { (a.abs(), b.abs()) } else { (d.abs(), e.abs()) }; c * 0.5 - x.max(x * 0.5 + y * 0.866_025_4) }
            // Struts look the same in all eight corners of a cell, so fold into one.
            _ => { let q = [0, 1, 2].map(|a| { let v = wrap(a) * cell[a]; v.min(cell[a] - v) }); let [x, y, z] = half; let o = [0.0; 3]; match kind { Kind::Cubic => rod(q, o, [x, 0.0, 0.0]).min(rod(q, o, [0.0, y, 0.0])).min(rod(q, o, [0.0, 0.0, z])), Kind::Centred => rod(q, o, half), _ => { let f = [[x, y, 0.0], [x, 0.0, z], [0.0, y, z]]; let mut d = f32::MAX; for i in 0..3 { d = d.min(rod(q, o, f[i])).min(rod(q, f[i], f[(i + 1) % 3])); } d } } }
        } }
}

impl Field {
    /// Walls or struts, as solid, everywhere this shape is or nearly is; or, with `side`, one of the tunnels between them. `by` gives the thickness from place to place, times `wall`. `up` is the axis the cells stand along, `tall` times as high as they are wide.
    pub fn filled(&self, kind: Kind, cell: f32, tall: f32, up: usize, wall: f32, by: Option<&Field>, side: usize) -> Field {
        let l = lattice(kind, [cell, cell, cell * tall], side); let near = (self.h * 3.0) as f32; let mid = [0, 1, 2].map(|a| ((self.n[a] - 1) as f64 * self.h * 0.5) as f32); let h = self.h as f32; let mut out = self.like(1e9); let [nx, ny, nz] = self.n;
        for k in 0..nz { for j in 0..ny { for i in 0..nx { let q = (k * ny + j) * nx + i; if self.v[q] > near { out.v[q] = near; continue; } let p = [i as f32 * h - mid[0], j as f32 * h - mid[1], k as f32 * h - mid[2]]; let p = match up { 0 => [p[1], p[2], p[0]], 1 => [p[2], p[0], p[1]], _ => p }; let half = 0.5 * wall * by.map_or(1.0, |b| b.v[q]); out.v[q] = if side == 0 { l(p) - half } else { half - l(p) }; } } } out
    }
    /// What has to be cut out of `part` to leave only this shape. Lumps that nothing joins to `pads` go too, shut-in spaces smaller than `tiny` points are left solid, and the cut runs a little past the outside so it leaves no film.
    pub fn hollow(&self, part: &Field, pads: &Field, tiny: usize) -> Field {
        let mut s = self.clone(); for (a, b) in s.v.iter_mut().zip(&part.v) { *a = a.max(*b); } let was: Vec<bool> = s.v.iter().map(|v| *v < 0.0).collect(); s.tidy(|i| pads.v[i] < 0.0, tiny); let past = (self.h * 1.5) as f32; let mut out = self.like(0.0);
        for (i, o) in out.v.iter_mut().enumerate() { *o = (if (s.v[i] < 0.0) != was[i] { -s.v[i] } else { -self.v[i] }).max(part.v[i] - past); } out
    }
    pub fn like(&self, v: f32) -> Field { Field::new(self.n, self.h, self.lo, v) }
}

// ---- back to triangles ----
/// Corner patterns that would leave a surface pinched: two corners touching across a face or right through the cube.
pub fn pinched(b: u8) -> bool { let s = |i: usize| b >> i & 1 == 1; let face = |a: usize, u: usize, v: usize| s(a) == s(a | u | v) && s(a | u) == s(a | v) && s(a) != s(a | u); [(1, 2, 4), (1, 4, 2), (2, 4, 1)].iter().any(|&(u, v, w)| face(0, u, v) || face(w, u, v)) || (0..4).any(|i| { let m = 1u8 << i | 1 << (7 - i); b == m || b == !m }) }
impl Field {
    /// A closed skin of triangles round everything below zero, facing out. Points where two bits only touch are opened up (`fill` false) or filled in (`fill` true), so nothing pinches.
    /// `rounds` of smoothing even the triangles out, and each time put them back on the true surface, so nothing shrinks.
    pub fn mesh(&self, fill: bool, rounds: usize) -> Mesh {
        let [nx, ny, nz] = self.n; let (sy, sz) = (nx, nx * ny); let cs = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1]; let mut v: Vec<f32> = self.v.iter().map(|v| v / self.h as f32).collect(); let tiny = 0.02f32; for x in &mut v { if x.abs() < tiny { *x = if *x < 0.0 { -tiny } else { tiny }; } }
        for k in 0..nz { for j in 0..ny { for i in 0..nx { if i == 0 || j == 0 || k == 0 || i + 1 == nx || j + 1 == ny || k + 1 == nz { let q = k * sz + j * sy + i; v[q] = v[q].max(0.3); } } } }
        let bits = |v: &[f32], q: usize| -> u8 { let mut b = 0; for (i, c) in cs.iter().enumerate() { if v[q + c] < 0.0 { b |= 1 << i; } } b }; let bad: Vec<bool> = (0..=255u8).map(pinched).collect();
        // Which cells the surface runs through, putting right any that pinch.
        let mut live: Vec<u32> = vec![]; let mut todo: Vec<u32> = vec![]; for k in 0..nz - 1 { for j in 0..ny - 1 { let o = k * sz + j * sy; let (a, b, c, d) = (&v[o..o + nx], &v[o + sy..o + sy + nx], &v[o + sz..o + sz + nx], &v[o + sz + sy..o + sz + sy + nx]); let col = |i: usize| (a[i] < 0.0) as u8 | ((b[i] < 0.0) as u8) << 2 | ((c[i] < 0.0) as u8) << 4 | ((d[i] < 0.0) as u8) << 6; let mut p = col(0); for i in 0..nx - 1 { let n = col(i + 1); let m = p | n << 1; p = n; if m != 0 && m != 255 && bad[m as usize] { todo.push((o + i) as u32); } } } }
        // First the way asked for. The rim of the grid has to stay empty, so whatever is still pinched there is opened up instead. Each pass only ever flips one way, so both come to an end.
        for fill in if fill { vec![true, false] } else { vec![false] } { let mut left = vec![]; while let Some(q) = todo.pop() { let q = q as usize; let b = bits(&v, q); if !bad[b as usize] { continue; }
            let rim = |p: usize| { let (x, y, z) = (p % nx, p / nx % ny, p / nx / ny); x == 0 || y == 0 || z == 0 || x + 1 == nx || y + 1 == ny || z + 1 == nz }; let k = |i: usize| v[q + cs[i]].abs() + if bad[(b ^ 1 << i) as usize] { 10.0 } else { 0.0 }; let Some(i) = (0..8).filter(|&i| (b >> i & 1 == 1) != fill && !(fill && rim(q + cs[i]))).min_by(|&a, &c| k(a).total_cmp(&k(c))) else { left.push(q as u32); continue; };
            let p = q + cs[i]; v[p] = if fill { -tiny } else { tiny }; for c in cs { if p >= c { let q = p - c; if q % nx + 1 < nx && q / nx % ny + 1 < ny && q / nx / ny + 1 < nz && bad[bits(&v, q) as usize] { todo.push(q as u32); } } } } todo = left; }
        // One point to a cell, in the middle of the places where its edges cross the surface.
        let mut id = vec![u32::MAX; nx * ny * nz]; let mut at: Vec<P3> = vec![]; const EDGE: [(usize, usize, usize); 12] = [(0, 1, 0), (2, 3, 0), (4, 5, 0), (6, 7, 0), (0, 2, 1), (1, 3, 1), (4, 6, 1), (5, 7, 1), (0, 4, 2), (1, 5, 2), (2, 6, 2), (3, 7, 2)]; let corner = |i: usize| [(i & 1) as f32, (i >> 1 & 1) as f32, (i >> 2 & 1) as f32];
        for k in 0..nz - 1 { for j in 0..ny - 1 { for i in 0..nx - 1 { let q = k * sz + j * sy + i; let b = bits(&v, q); if b == 0 || b == 255 { continue; } let (mut s, mut n) = ([0.0f32; 3], 0.0f32); for (a, c, ax) in EDGE { if (b >> a ^ b >> c) & 1 == 1 { let (u, w) = (v[q + cs[a]], v[q + cs[c]]); let mut p = corner(a); p[ax] += u / (u - w); s = go(s, p, 1.0); n += 1.0; } } id[q] = at.len() as u32; live.push(q as u32); at.push([s[0] / n, s[1] / n, s[2] / n]); } } }
        let mut quads: Vec<[u32; 4]> = Vec::with_capacity(at.len() * 2); for k in 0..nz - 1 { for j in 0..ny - 1 { for i in 0..nx - 1 { let q = k * sz + j * sy + i; let a = v[q] < 0.0; for (s, t, u) in [(1, sy, sz), (sy, sz, 1), (sz, 1, sy)] { if (v[q + s] < 0.0) != a { let r = [id[q - t - u], id[q - u], id[q], id[q - t]]; quads.push(if a { r } else { [r[0], r[3], r[2], r[1]] }); } } } } }
        // Pull each point towards its neighbours, then straight back onto the surface, never leaving its own cell.
        for _ in 0..rounds { let mut sum = vec![[0.0f32; 4]; at.len()]; let place = |q: u32, p: P3| { let q = q as usize; [(q % nx) as f32 + p[0], (q / nx % ny) as f32 + p[1], (q / nx / ny) as f32 + p[2]] }; for r in &quads { for i in 0..4 { let (a, b) = (r[i] as usize, r[(i + 1) % 4] as usize); let p = place(live[b], at[b]); for c in 0..3 { sum[a][c] += p[c]; } sum[a][3] += 1.0; let p = place(live[a], at[a]); for c in 0..3 { sum[b][c] += p[c]; } sum[b][3] += 1.0; } }
            for (n, s) in sum.iter().enumerate() { let q = live[n] as usize; let o = place(live[n], [0.0; 3]); let mut p = [0, 1, 2].map(|c| (at[n][c] * 0.4 + (s[c] / s[3] - o[c]) * 0.6).clamp(0.03, 0.97)); for _ in 0..2 { let [x, y, z] = p; let e = cs.map(|c| v[q + c]); let l = |a: f32, b: f32, t: f32| a + (b - a) * t; let (a, b, c, d) = (l(e[0], e[1], x), l(e[2], e[3], x), l(e[4], e[5], x), l(e[6], e[7], x)); let f = l(l(a, b, y), l(c, d, y), z); let g = [l(l(e[1] - e[0], e[3] - e[2], y), l(e[5] - e[4], e[7] - e[6], y), z), l(b - a, d - c, z), l(c, d, y) - l(a, b, y)]; let w = f / dot(g, g).max(0.05); p = [0, 1, 2].map(|c| (p[c] - g[c] * w.clamp(-0.5, 0.5)).clamp(0.03, 0.97)); } at[n] = p; } }
        // Flat triangles cut across the inside of a curve. Their middles say by how much, so move the points out by three quarters of that and the volume comes out right.
        let place = |n: u32| { let q = live[n as usize] as usize; let p = at[n as usize]; [(q % nx) as f32 + p[0], (q / nx % ny) as f32 + p[1], (q / nx / ny) as f32 + p[2]] }; let mut sum = vec![[0.0f32; 4]; at.len()]; for r in &quads { let p = r.map(place); let m = [0, 1, 2].map(|c| (p[0][c] + p[1][c] + p[2][c] + p[3][c]) * 0.25); let n = cross(sub(p[2], p[0]), sub(p[3], p[1])); let q = [0, 1, 2].map(|c| (m[c] as usize).min(self.n[c] - 2)); let [x, y, z] = [0, 1, 2].map(|c| m[c] - q[c] as f32); let o = q[2] * sz + q[1] * sy + q[0]; let l = |o: usize| { let a = v[o] + (v[o + 1] - v[o]) * x; let b = v[o + sy] + (v[o + sy + 1] - v[o + sy]) * x; a + (b - a) * y }; let f = { let a = l(o); a + (l(o + sz) - a) * z }; let w = f.clamp(-0.3, 0.3); for i in r { let s = &mut sum[*i as usize]; for c in 0..3 { s[c] += n[c]; } s[3] += w; } }
        let mut count = vec![0u8; at.len()]; for r in &quads { for i in r { count[*i as usize] += 1; } } for (n, s) in sum.iter().enumerate() { let l = dot([s[0], s[1], s[2]], [s[0], s[1], s[2]]).sqrt(); if l > 0.0 { let k = -0.67 * s[3] / count[n] as f32 / l; at[n] = [0, 1, 2].map(|c| (at[n][c] + s[c] * k).clamp(0.02, 0.98)); } }
        let h = self.h; let out: Vec<V3> = live.iter().zip(&at).map(|(q, p)| { let q = *q as usize; self.lo + v3((q % nx) as f64 + p[0] as f64, (q / nx % ny) as f64 + p[1] as f64, (q / nx / ny) as f64 + p[2] as f64) * h }).collect();
        // Split each patch along its shorter middle line.
        let mut t = Vec::with_capacity(quads.len() * 2); for [a, b, c, d] in quads { let l = |p: u32, q: u32| { let e = out[p as usize] - out[q as usize]; e.dot(e) }; if l(a, c) <= l(b, d) { t.push([a, b, c]); t.push([a, c, d]); } else { t.push([a, b, d]); t.push([b, c, d]); } } Mesh { v: out, t }
    }
}

/// Splits a closed skin into its separate pieces and keeps the ones that hold more than `tiny`. A piece facing inwards is a loose lump inside a hollow, so it goes too.
pub fn sift(m: Mesh, tiny: f64) -> Mesh {
    let mut up: Vec<u32> = (0..m.v.len() as u32).collect(); fn top(up: &mut [u32], mut i: u32) -> u32 { while up[i as usize] != i { let n = up[up[i as usize] as usize]; up[i as usize] = n; i = n; } i } for t in &m.t { let a = top(&mut up, t[0]); for i in &t[1..] { let b = top(&mut up, *i); up[b as usize] = a; } }
    let mut size = vec![0.0f64; m.v.len()]; for t in &m.t { let [a, b, c] = t.map(|i| m.v[i as usize]); size[top(&mut up, t[0]) as usize] += a.dot(b.cross(c)) / 6.0; } let mut id = vec![u32::MAX; m.v.len()]; let (mut v, mut out) = (vec![], vec![]);
    for t in &m.t { if size[top(&mut up, t[0]) as usize] <= tiny { continue; } out.push(t.map(|i| { let i = i as usize; if id[i] == u32::MAX { id[i] = v.len() as u32; v.push(m.v[i]); } id[i] })); } Mesh { v, t: out }
}

// ---- a quick solver ----
/// Four numbers side by side, so one instruction does four sums: `F` for quick work, `D` for the careful check.
#[cfg(target_arch = "aarch64")] mod four { use super::{Num, Wide}; use std::arch::aarch64::*; #[derive(Clone, Copy)] pub struct F(float32x4_t); #[derive(Clone, Copy)] pub struct D(float64x2_t, float64x2_t); impl Num for f32 { type W = F; } impl Num for f64 { type W = D; } impl super::To<f32> for f64 { #[inline(always)] fn to(w: D) -> F { F(unsafe { vcvt_high_f32_f64(vcvt_f32_f64(w.0), w.1) }) } }
    impl Wide<f32> for F { #[inline(always)] unsafe fn get(p: *const f32) -> F { F(vld1q_f32(p)) } #[inline(always)] unsafe fn put(self, p: *mut f32) { vst1q_f32(p, self.0) } #[inline(always)] unsafe fn load(p: *const f32) -> F { F(vld1q_f32(p)) } #[inline(always)] fn all(v: f64) -> F { F(unsafe { vdupq_n_f32(v as f32) }) } #[inline(always)] fn add(self, o: F) -> F { F(unsafe { vaddq_f32(self.0, o.0) }) } #[inline(always)] fn sub(self, o: F) -> F { F(unsafe { vsubq_f32(self.0, o.0) }) } #[inline(always)] fn mul(self, o: F) -> F { F(unsafe { vmulq_f32(self.0, o.0) }) } }
    impl Wide<f64> for D { #[inline(always)] unsafe fn get(p: *const f64) -> D { D(vld1q_f64(p), vld1q_f64(p.add(2))) } #[inline(always)] unsafe fn put(self, p: *mut f64) { vst1q_f64(p, self.0); vst1q_f64(p.add(2), self.1) } #[inline(always)] unsafe fn load(p: *const f32) -> D { let v = vld1q_f32(p); D(vcvt_f64_f32(vget_low_f32(v)), vcvt_high_f64_f32(v)) } #[inline(always)] fn all(v: f64) -> D { let v = unsafe { vdupq_n_f64(v) }; D(v, v) } #[inline(always)] fn add(self, o: D) -> D { unsafe { D(vaddq_f64(self.0, o.0), vaddq_f64(self.1, o.1)) } } #[inline(always)] fn sub(self, o: D) -> D { unsafe { D(vsubq_f64(self.0, o.0), vsubq_f64(self.1, o.1)) } } #[inline(always)] fn mul(self, o: D) -> D { unsafe { D(vmulq_f64(self.0, o.0), vmulq_f64(self.1, o.1)) } } } }
#[cfg(all(target_arch = "wasm32", target_feature = "simd128"))] mod four { use super::{Num, Wide}; use std::arch::wasm32::*; #[derive(Clone, Copy)] pub struct F(v128); #[derive(Clone, Copy)] pub struct D(v128, v128); impl Num for f32 { type W = F; } impl Num for f64 { type W = D; } impl super::To<f32> for f64 { #[inline(always)] fn to(w: D) -> F { F(i32x4_shuffle::<0, 1, 4, 5>(f32x4_demote_f64x2_zero(w.0), f32x4_demote_f64x2_zero(w.1))) } }
    impl Wide<f32> for F { #[inline(always)] unsafe fn get(p: *const f32) -> F { F(v128_load(p as *const v128)) } #[inline(always)] unsafe fn put(self, p: *mut f32) { v128_store(p as *mut v128, self.0) } #[inline(always)] unsafe fn load(p: *const f32) -> F { F(v128_load(p as *const v128)) } #[inline(always)] fn all(v: f64) -> F { F(f32x4_splat(v as f32)) } #[inline(always)] fn add(self, o: F) -> F { F(f32x4_add(self.0, o.0)) } #[inline(always)] fn sub(self, o: F) -> F { F(f32x4_sub(self.0, o.0)) } #[inline(always)] fn mul(self, o: F) -> F { F(f32x4_mul(self.0, o.0)) } }
    impl Wide<f64> for D { #[inline(always)] unsafe fn get(p: *const f64) -> D { D(v128_load(p as *const v128), v128_load(p.add(2) as *const v128)) } #[inline(always)] unsafe fn put(self, p: *mut f64) { v128_store(p as *mut v128, self.0); v128_store(p.add(2) as *mut v128, self.1) } #[inline(always)] unsafe fn load(p: *const f32) -> D { let v = v128_load(p as *const v128); D(f64x2_promote_low_f32x4(v), f64x2_promote_low_f32x4(i64x2_shuffle::<1, 1>(v, v))) } #[inline(always)] fn all(v: f64) -> D { let v = f64x2_splat(v); D(v, v) } #[inline(always)] fn add(self, o: D) -> D { D(f64x2_add(self.0, o.0), f64x2_add(self.1, o.1)) } #[inline(always)] fn sub(self, o: D) -> D { D(f64x2_sub(self.0, o.0), f64x2_sub(self.1, o.1)) } #[inline(always)] fn mul(self, o: D) -> D { D(f64x2_mul(self.0, o.0), f64x2_mul(self.1, o.1)) } } }
#[cfg(not(any(target_arch = "aarch64", all(target_arch = "wasm32", target_feature = "simd128"))))] mod four { use super::{Num, Wide}; impl Num for f32 { type W = [f32; 4]; } impl Num for f64 { type W = [f64; 4]; } impl super::To<f32> for f64 { fn to(w: [f64; 4]) -> [f32; 4] { w.map(|v| v as f32) } }
    macro_rules! plain { ($t:ty) => { impl Wide<$t> for [$t; 4] { #[inline(always)] unsafe fn get(p: *const $t) -> Self { *(p as *const Self) } #[inline(always)] unsafe fn put(self, p: *mut $t) { *(p as *mut Self) = self } #[inline(always)] unsafe fn load(p: *const f32) -> Self { (*(p as *const [f32; 4])).map(|v| v as $t) } #[inline(always)] fn all(v: f64) -> Self { [v as $t; 4] } #[inline(always)] fn add(self, o: Self) -> Self { [self[0] + o[0], self[1] + o[1], self[2] + o[2], self[3] + o[3]] } #[inline(always)] fn sub(self, o: Self) -> Self { [self[0] - o[0], self[1] - o[1], self[2] - o[2], self[3] - o[3]] } #[inline(always)] fn mul(self, o: Self) -> Self { [self[0] * o[0], self[1] * o[1], self[2] * o[2], self[3] * o[3]] } } } } plain!(f32); plain!(f64); }
pub trait Num: Copy + Default { type W: Wide<Self>; }
/// Reading in one kind of number and working in another.
pub trait To<O: Num>: Num { fn to(w: Self::W) -> O::W; } impl<T: Num> To<T> for T { #[inline(always)] fn to(w: T::W) -> T::W { w } }
pub trait Wide<T>: Copy { unsafe fn get(p: *const T) -> Self; unsafe fn put(self, p: *mut T); unsafe fn load(p: *const f32) -> Self; fn all(v: f64) -> Self; fn add(self, o: Self) -> Self; fn sub(self, o: Self) -> Self; fn mul(self, o: Self) -> Self; }

/// The same cube as solid.rs (eight corners plus Wilson's bending shapes), said in terms of the eight simple ways its corners can move together: 1, x, y, z, xy...
/// Said that way its 576 stiffnesses are only seven different numbers, and nearly all the rest are zero.
pub struct Cube { k: [f64; 7], diag: f64, /** For cubes that hold a sheet and not a block: stretch and sideways stretch in a sheet, shear, and the twisted shape. */ sheet: [f64; 3] }
impl Cube {
    pub fn new(nu: f64) -> Cube { let l = nu / ((1.0 + nu) * (1.0 - 2.0 * nu)); let m = 0.5 / (1.0 + nu); let c = 1.0 / (1.0 - nu * nu) / 48.0; let f = (l + 2.0 * m) / 144.0 + m / 72.0; Cube { k: [m / 8.0, l / 16.0, c, nu * c, m / 16.0, f, m / 48.0], sheet: [c * 3.0, nu * c * 3.0, m / 16.0], diag: (l + 2.0 * m) / 16.0 + m / 6.0 + 2.0 * c + f } }
    /// All 24 by 24 stiffnesses of one cube, x of every corner first, then y, then z.
    fn whole(&self, m: Option<&[f32; 8]>) -> [[f64; 24]; 24] { let mut g = Grid::new([1, 1, 1]); let q = g.at(0, 0, 0); g.e[q] = m.map_or(1.0, |m| m[0]); if let Some(m) = m { g.lie = (0..7).map(|i| { let mut v = vec![0.0; g.len]; v[q] = m[i + 1]; v }).collect(); } g.big = 1.0; g.ready(self); let cs = g.corners(); let mut o = [[0.0; 24]; 24]; let (mut x, mut y) = (vec![0.0f64; g.len * 3], vec![0.0f64; g.len * 3]); for j in 0..24 { let a = j / 8 * g.len + q + cs[j % 8]; x[a] = 1.0; g.mul(self, &x, &mut y); x[a] = 0.0; for i in 0..24 { o[i][j] = y[i / 8 * g.len + q + cs[i % 8]]; } } o }
    /// Corners to simple shapes, four cubes at once.
    #[inline(always)] unsafe fn read<T: To<O>, O: Num>(x: *const T, len: usize, cs: &[usize; 8]) -> [[O::W; 8]; 3] { let mut o = [[O::W::all(0.0); 8]; 3]; for (c, o) in o.iter_mut().enumerate() { let mut u = [T::W::all(0.0); 8]; let q = x.add(c * len); for i in 0..4 { let (a, b) = (T::W::get(q.add(cs[i * 2])), T::W::get(q.add(cs[i * 2 + 1]))); u[i * 2] = a.add(b); u[i * 2 + 1] = b.sub(a); } for s in [2, 4] { for q in 0..8 { if q & s == 0 { let (a, b) = (u[q], u[q | s]); u[q] = a.add(b); u[q | s] = b.sub(a); } } } *o = u.map(T::to); } o }
    /// Force from movement, both in simple shapes.
    #[inline(always)] fn push<T: Num>(k: &[T::W; 7], u: &[[T::W; 8]; 3]) -> [[T::W; 8]; 3] {
        let [x, y, z] = u; let mut f = [[T::W::all(0.0); 8]; 3]; let two = |a: T::W, b: T::W| (a.mul(k[2]).add(b.mul(k[3])), b.mul(k[2]).add(a.mul(k[3])));
        let s = x[1].add(y[2]).add(z[4]).mul(k[1]); f[0][1] = x[1].mul(k[0]).add(s); f[1][2] = y[2].mul(k[0]).add(s); f[2][4] = z[4].mul(k[0]).add(s); // stretch
        (f[1][3], f[2][5]) = two(y[3], z[5]); (f[0][3], f[2][6]) = two(x[3], z[6]); (f[0][5], f[1][6]) = two(x[5], y[6]); // bending
        let s = x[2].add(y[1]).mul(k[4]); (f[0][2], f[1][1]) = (s, s); let s = x[4].add(z[1]).mul(k[4]); (f[0][4], f[2][1]) = (s, s); let s = y[4].add(z[2]).mul(k[4]); (f[1][4], f[2][2]) = (s, s); // shear
        for c in 0..3 { f[c][7] = u[c][7].mul(k[5]); } let s = x[6].add(y[5]).add(z[3]); f[0][6] = x[6].add(s).mul(k[6]); f[1][5] = y[5].add(s).mul(k[6]); f[2][3] = z[3].add(s).mul(k[6]); f // twist
    }
    /// The same for a big cube with material in only part of it: `m` is how much there is, how far off centre it sits and how widely it is spread, along x, y and z, and how stiff the twisted shape is.
    /// Without that a thin wall inside a big cube looks far too stiff to bend, and the coarse grids are no help with thin parts.
    #[inline(always)] fn lean<T: Num>(k: &[T::W; 7], t: &[T::W; 3], m: &[T::W; 8], u: &[[T::W; 8]; 3]) -> [[T::W; 8]; 3] {
        let [x, y, z] = u; let mut f = [[T::W::all(0.0); 8]; 3]; let e = m[0]; let s = x[1].add(y[2]).add(z[4]).mul(k[1]); f[0][1] = x[1].mul(k[0]).add(s).mul(e); f[1][2] = y[2].mul(k[0]).add(s).mul(e); f[2][4] = z[4].mul(k[0]).add(s).mul(e);
        let (yz, xz, xy) = (y[4].add(z[2]), x[4].add(z[1]), x[2].add(y[1])); let (ryz, rxz, rxy) = (y[5].add(z[3]), x[6].add(z[3]), x[6].add(y[5])); let c = k[4].mul(e); let (mut gyz, mut gxz, mut gxy) = (yz.mul(c), xz.mul(c), xy.mul(c));
        let way = |n: [T::W; 3], r: [T::W; 3], a: T::W, b: T::W| { let hook = |v: [T::W; 3]| [v[0].mul(t[0]).add(v[1].mul(t[1])), v[1].mul(t[0]).add(v[0].mul(t[1])), v[2].mul(t[2])]; let (n, r) = (hook(n), hook(r)); ([0, 1, 2].map(|i| r[i].mul(a)), [0, 1, 2].map(|i| n[i].mul(a).add(r[i].mul(b)))) };
        let (n, r) = way([y[2], z[4], yz], [y[3], z[5], ryz], m[1], m[4]); f[1][2] = f[1][2].add(n[0]); f[2][4] = f[2][4].add(n[1]); gyz = gyz.add(n[2]); f[1][3] = r[0]; f[2][5] = r[1]; f[1][5] = r[2]; f[2][3] = r[2];
        let (n, r) = way([x[1], z[4], xz], [x[3], z[6], rxz], m[2], m[5]); f[0][1] = f[0][1].add(n[0]); f[2][4] = f[2][4].add(n[1]); gxz = gxz.add(n[2]); f[0][3] = r[0]; f[2][6] = r[1]; f[0][6] = r[2]; f[2][3] = f[2][3].add(r[2]);
        let (n, r) = way([x[1], y[2], xy], [x[5], y[6], rxy], m[3], m[6]); f[0][1] = f[0][1].add(n[0]); f[1][2] = f[1][2].add(n[1]); gxy = gxy.add(n[2]); f[0][5] = r[0]; f[1][6] = r[1]; f[0][6] = f[0][6].add(r[2]); f[1][5] = f[1][5].add(r[2]);
        (f[1][4], f[2][2]) = (gyz, gyz); (f[0][4], f[2][1]) = (gxz, gxz); (f[0][2], f[1][1]) = (gxy, gxy); for c in 0..3 { f[c][7] = u[c][7].mul(k[5]).mul(m[7]); } f
    }
}
/// One grid of the solver. Every row has empty room at its end, so four cubes at once never straddle two rows.
struct Grid { n: [usize; 3], sx: usize, sy: usize, len: usize, e: Vec<f32>, /** How the material lies in each cube, for `Cube::lean`. Empty on the finest grid, where it fills its cube evenly. */ lie: Vec<Vec<f32>>, tied: Vec<f32>, runs: Vec<u32>, rows: Vec<(u32, u32)>, inv: Vec<f32>, held: Vec<bool>, stuck: Vec<u32>, big: f32, x: Vec<f32>, r: Vec<f32>, t: Vec<f32>, d: Vec<f32> }
impl Grid {
    fn new(n: [usize; 3]) -> Grid { let sx = (n[0] + 5) / 4 * 4; let sy = sx * (n[1] + 1); let len = sy * (n[2] + 1) + 2 * (sx + sy) + 8; let z = || vec![0.0f32; len * 3]; Grid { n, sx, sy, len, e: vec![0.0; len], lie: vec![], tied: vec![], runs: vec![], rows: vec![], inv: vec![], held: vec![false; len * 3], stuck: vec![], big: 0.0, x: z(), r: z(), t: z(), d: vec![] } }
    #[inline] fn at(&self, i: usize, j: usize, k: usize) -> usize { self.sx + self.sy + 4 + k * self.sy + j * self.sx + i }
    fn corners(&self) -> [usize; 8] { let (a, b) = (self.sx, self.sy); [0, 1, a, a + 1, b, b + 1, a + b, a + b + 1] }
    fn spans(&self) -> impl Iterator<Item = std::ops::Range<usize>> + '_ { (0..3).flat_map(move |d| self.rows.iter().map(move |&(a, b)| d * self.len + a as usize..d * self.len + b as usize)) }
    /// Which cubes and points matter, and one over the stiffness each point feels on its own.
    fn ready(&mut self, cu: &Cube) {
        let cs = self.corners(); self.runs.clear(); self.rows.clear(); let mut sum = vec![0.0f32; self.len];
        for k in 0..self.n[2] { for j in 0..self.n[1] { let o = self.at(0, j, k); for p in (o..o + self.sx).step_by(4) { if self.e[p..p + 4].iter().any(|v| *v != 0.0) { self.runs.push(p as u32); for q in p..p + 4 { let v = self.e[q]; if v != 0.0 { for c in cs { sum[q + c] += v; } } } } } } }
        for k in 0..=self.n[2] { for j in 0..=self.n[1] { let o = self.at(0, j, k); let row = &sum[o..o + self.sx]; if let Some(a) = row.iter().position(|v| *v != 0.0) { let b = row.iter().rposition(|v| *v != 0.0).unwrap(); self.rows.push(((o + a / 4 * 4) as u32, (o + b / 4 * 4 + 4) as u32)); } } }
        let mut own: Vec<f32> = vec![]; if !self.lie.is_empty() { own = vec![0.0; self.len * 3]; let k = &cu.k; let (flat, both, side, twist) = ((k[0] + k[1] + 2.0 * k[4]) as f32, (cu.sheet[0] + cu.sheet[2]) as f32, 2.0 * (cu.sheet[0] + cu.sheet[2]) as f32, k[5] as f32); for &p in &self.runs { for q in p as usize..p as usize + 4 { let e = self.e[q]; if e == 0.0 { continue; } let m: [f32; 7] = std::array::from_fn(|i| self.lie[i][q]); for c in 0..3 { let (a, b) = ((c + 1) % 3, (c + 2) % 3); for (i, o) in cs.iter().enumerate() { let s = |d: usize| if i >> d & 1 == 1 { 1.0f32 } else { -1.0 }; own[c * self.len + q + o] += e * flat + (m[3 + a] + m[3 + b]) * both + (s(a) * m[a] + s(b) * m[b]) * side + m[6] * twist; } } } } }
        let mut inv = vec![0.0f32; self.len * 3]; self.stuck = vec![]; for c in 0..3 { for (i, s) in sum.iter().enumerate() { let q = c * self.len + i; if *s != 0.0 { if self.held[q] { self.stuck.push(q as u32); } else { inv[q] = 1.0 / (own.get(q).copied().unwrap_or(s * cu.diag as f32) + self.tied.get(q).copied().unwrap_or(0.0)); } } } } self.inv = inv;
        // The loudest wobble of this grid, found by trying. It sets how hard the smoother may push.
        if self.big == 0.0 { let mut rng = Rng::new(5); let mut v: Vec<f32> = self.inv.iter().map(|i| if *i == 0.0 { 0.0 } else { rng.uni() as f32 - 0.5 }).collect(); let mut w = vec![0.0f32; v.len()]; for _ in 0..if self.lie.is_empty() { 12 } else { 24 } { self.mul(cu, &v, &mut w); self.tug(&v, &mut w); let (mut a, mut b, mut top) = (0.0f64, 0.0f64, 1e-30f32); for s in self.spans() { for i in s { let g = self.inv[i]; if g != 0.0 { a += (w[i] * v[i]) as f64; b += (v[i] * v[i] / g) as f64; w[i] *= g; top = top.max(w[i].abs()); } } } self.big = (a / b.max(1e-300)) as f32 * 1.08; for (v, w) in v.iter_mut().zip(&w) { *v = w / top; } } }
    }
    /// Goes through the cubes four at a time: how their corners move in, said in simple shapes, and the forces `f` makes of that out, added up in `y`.
    #[inline(always)] fn each<X: To<T>, T: Num>(&self, x: &[X], y: &mut [T], f: impl Fn(usize, usize, &[[T::W; 8]; 3]) -> [[T::W; 8]; 3]) {
        for s in self.spans() { y[s].fill(T::default()); } let (len, cs) = (self.len, self.corners()); assert!(x.len() >= len * 3 && y.len() >= len * 3); let (x, y) = (x.as_ptr(), y.as_mut_ptr());
        for (n, &p) in self.runs.iter().enumerate() { let p = p as usize; debug_assert!(p + cs[7] + 4 <= len); unsafe { // in bounds: runs only holds places `at` gave out, and every grid has a spare row and layer after them
            let mut f = f(n, p, &Cube::read::<X, T>(x.add(p), len, &cs));
            for (c, f) in f.iter_mut().enumerate() { for s in [4, 2] { for q in 0..8 { if q & s == 0 { let (a, b) = (f[q], f[q | s]); f[q] = a.sub(b); f[q | s] = a.add(b); } } } let q = y.add(c * len + p); for i in 0..4 { let (a, b) = (f[i * 2], f[i * 2 + 1]); let o = q.add(cs[i * 2]); T::W::get(o).add(a.sub(b)).put(o); let o = o.add(1); T::W::get(o).add(a.add(b)).put(o); } }
        } }
        let y = unsafe { std::slice::from_raw_parts_mut(y, len * 3) }; for &i in &self.stuck { y[i as usize] = T::default(); }
    }
    /// Stiffness times movement, y = K x, without ever writing K down.
    fn mul<X: To<T>, T: Num>(&self, cu: &Cube, x: &[X], y: &mut [T]) {
        let (k, sheet) = (cu.k.map(T::W::all), cu.sheet.map(T::W::all)); let lie = &self.lie; assert!(self.e.len() >= self.len && lie.iter().all(|m| m.len() >= self.len)); let e = self.e.as_ptr();
        self.each(x, y, |_, p, u| unsafe { let e = T::W::load(e.add(p)); if lie.is_empty() { Cube::push::<T>(&k.map(|v| v.mul(e)), u) } else { let m: [T::W; 8] = std::array::from_fn(|i| if i == 0 { e } else { T::W::load(lie[i - 1].as_ptr().add(p)) }); Cube::lean::<T>(&k, &sheet, &m, u) } })
    }
    /// What the stress already in each cube (xx yy zz xy xz yz) does to anything that moves it sideways.
    fn sway(&self, s: &[[[f32; 4]; 6]], x: &[f64], y: &mut [f32]) {
        type W = <f32 as Num>::W; let (a, b) = (W::all(1.0 / 3.0), W::all(1.0 / 9.0)); self.each(x, y, |n, _, u| { let [xx, yy, zz, xy, xz, yz] = s[n].each_ref().map(|v| unsafe { W::load(v.as_ptr()) }); std::array::from_fn(|c| { let v = &u[c]; [W::all(0.0), xx.mul(v[1]).add(xy.mul(v[2])).add(xz.mul(v[4])), yy.mul(v[2]).add(xy.mul(v[1])).add(yz.mul(v[4])), xx.add(yy).mul(v[3]).add(xz.mul(v[6])).add(yz.mul(v[5])).mul(a),
            zz.mul(v[4]).add(xz.mul(v[1])).add(yz.mul(v[2])), xx.add(zz).mul(v[5]).add(xy.mul(v[6])).add(yz.mul(v[3])).mul(a), yy.add(zz).mul(v[6]).add(xy.mul(v[5])).add(xz.mul(v[3])).mul(a), xx.add(yy).add(zz).mul(v[7]).mul(b)] }) })
    }
    /// The pull of the springs that stand in for held points on the coarser grids.
    fn tug(&self, x: &[f32], y: &mut [f32]) { if !self.tied.is_empty() { for s in self.spans() { for ((y, x), k) in y[s.clone()].iter_mut().zip(&x[s.clone()]).zip(&self.tied[s]) { *y += x * k; } } } }
    /// Sums over a box reaching `r` points each way, the last one counting in part.
    fn blur(&self, mut v: Vec<f32>, r: f64) -> Vec<f32> { let mut o = vec![0.0f32; v.len()]; for s in [1, self.sx, self.sy] { o.copy_from_slice(&v); for k in 1..=r.ceil() as usize { let w = (r - (k - 1) as f64).min(1.0) as f32; let k = k * s; for (o, v) in o[k..].iter_mut().zip(&v) { *o += v * w; } for (o, v) in o.iter_mut().zip(&v[k..]) { *o += v * w; } } std::mem::swap(&mut v, &mut o); } v }
    /// Evens out whatever a coarser grid can't see, in `m` pushes of unequal size (Chebyshev). `fresh` starts from nothing.
    fn settle(&mut self, cu: &Cube, m: usize, fresh: bool) {
        let hi = self.big * if m > 2 { 1.15 } else { 1.0 }; let lo = hi / (1.8 * (m * m) as f32); let (mid, half) = ((hi + lo) * 0.5, (hi - lo) * 0.5); if self.d.is_empty() { self.d = vec![0.0; self.len * 3]; } let mut k = half / mid;
        for i in 0..m { if i > 0 || !fresh { self.feel(cu); } let (old, new) = if i == 0 { (0.0, 1.0 / mid) } else { let n = 1.0 / (2.0 * mid / half - k); let o = (n * k, 2.0 * n / half); k = n; o };
            let Grid { x, r, t, d: go, inv, rows, len, .. } = self; for d in 0..3 { for &(a, b) in rows.iter() { let s = d * *len + a as usize..d * *len + b as usize; let it = x[s.clone()].iter_mut().zip(&mut go[s.clone()]).zip(&inv[s.clone()]).zip(&r[s.clone()]).zip(&t[s]); if i == 0 && fresh { for ((((x, g), v), r), _) in it { *g = new * v * r; *x = *g; } } else { for ((((x, g), v), r), t) in it { *g = old * *g + new * v * (r - t); *x += *g; } } } } }
    }
    fn feel(&mut self, cu: &Cube) { let mut t = std::mem::take(&mut self.t); self.mul(cu, &self.x, &mut t); self.tug(&self.x, &mut t); self.t = t; }
    /// Hands what's left over down to a grid of double-size cubes, or brings that grid's answer back up.
    fn swap(&mut self, c: &mut Grid, up: bool) {
        if !up { for s in c.spans().collect::<Vec<_>>() { c.r[s].fill(0.0); } } let half = |i: usize| if i % 2 == 0 { [(i / 2, 1.0f32), (0, 0.0)] } else { [(i / 2, 0.5), (i / 2 + 1, 0.5)] }; let mut line = vec![0.0f32; c.sx + 4];
        for d in 0..3 { for n in 0..self.rows.len() { let o = self.at(0, 0, 0); let (a, b) = (self.rows[n].0 as usize - o, self.rows[n].1 as usize - o); let (k, j, i0) = (a / self.sy, a % self.sy / self.sx, a % self.sx / 2); let m = ((b - a).min(self.n[0] + 1 - i0 * 2)) / 2 + 1; let o = d * self.len + self.at(0, j, k) + i0 * 2; let line = &mut line[..m + 1];
            if up { line.fill(0.0); } else { let f = &self.t[o - 1..o + m * 2]; for (l, f) in line.iter_mut().zip(f.chunks_exact(2).zip(f[2..].chunks(2))) { *l = f.0[1] + 0.5 * (f.0[0] + f.1[0]); } }
            for (kk, wk) in half(k) { for (jj, wj) in half(j) { let w = wk * wj; if w == 0.0 { continue; } let q = d * c.len + c.at(i0, jj, kk); if up { for (l, v) in line.iter_mut().zip(&c.x[q..q + m]) { *l += w * v; } } else { for (v, l) in c.r[q..q + m].iter_mut().zip(line.iter()) { *v += w * l; } } } }
            if up { line[m] = 0.0; let x = &mut self.x[o..o + (b - a).min(m * 2)]; for (x, l) in x.chunks_exact_mut(2).zip(line.windows(2)) { x[0] += l[0]; x[1] += 0.5 * (l[0] + l[1]); } } } }
        if up { for &i in &self.stuck { self.x[i as usize] = 0.0; } } else { for &i in &c.stuck { c.r[i as usize] = 0.0; } }
    }
}
/// One grid solved outright: its stiffness split into a triangle (Cholesky), row by row from the first number that isn't zero.
#[derive(Default)] struct Sky { ids: Vec<u32>, from: Vec<u32>, at: Vec<usize>, v: Vec<f64> }
#[inline] fn along(a: &[f64], b: &[f64]) -> f64 { let mut t = [0.0f64; 4]; let (p, q) = (a.chunks_exact(4), b.chunks_exact(4)); let rest: f64 = p.remainder().iter().zip(q.remainder()).map(|(a, b)| a * b).sum(); for (a, b) in p.zip(q) { for i in 0..4 { t[i] += a[i] * b[i]; } } t.iter().sum::<f64>() + rest }
impl Sky {
    /// Nothing if it would take more than `most` sums.
    fn new(g: &Grid, cu: &Cube, most: u64) -> Option<Sky> {
        // Number the points in rings spreading out from one far end, so each only meets others numbered shortly before it.
        let cs = g.corners(); let step: Vec<isize> = (0..27isize).filter(|d| *d != 13).map(|d| d % 3 - 1 + (d / 3 % 3 - 1) * g.sx as isize + (d / 9 - 1) * g.sy as isize).collect(); let l = g.len; let live = |q: usize| g.inv[q] != 0.0 || g.inv[l + q] != 0.0 || g.inv[2 * l + q] != 0.0; let all: Vec<usize> = (0..l).filter(|&q| live(q)).collect(); if all.len() as u64 * 3 > most { return None; }
        let spread = |starts: &mut dyn Iterator<Item = usize>| { let mut seen = vec![false; l]; let mut o: Vec<usize> = Vec::with_capacity(all.len()); let mut at = 0; for s in starts { if !seen[s] { seen[s] = true; o.push(s); } while at < o.len() { let q = o[at]; at += 1; for d in &step { let p = (q as isize + d) as usize; if live(p) && !seen[p] { seen[p] = true; o.push(p); } } } } o };
        let far = spread(&mut all.iter().copied()).last().copied(); let far = spread(&mut far.into_iter().chain(all.iter().copied())).last().copied(); let order = spread(&mut far.into_iter().chain(all.iter().copied()));
        let mut id = vec![u32::MAX; l * 3]; let mut ids = vec![]; for q in order { for d in 0..3 { if g.inv[d * l + q] != 0.0 { id[d * l + q] = ids.len() as u32; ids.push((d * l + q) as u32); } } }
        let cubes: Vec<usize> = g.runs.iter().flat_map(|p| *p as usize..*p as usize + 4).filter(|q| g.e[*q] != 0.0).collect(); let mut from: Vec<u32> = (0..ids.len() as u32).collect(); let dofs = |q: usize| -> [u32; 24] { std::array::from_fn(|i| id[i / 8 * l + q + cs[i % 8]]) }; for &q in &cubes { let d = dofs(q); let low = *d.iter().min().unwrap(); for i in d { if i != u32::MAX { from[i as usize] = from[i as usize].min(low); } } }
        if from.iter().enumerate().map(|(i, f)| (i as u64 - *f as u64).pow(2) / 2).sum::<u64>() > most { return None; } // 64 bits: in the browser a usize has only 32, and this can be more than that
        let mut at = Vec::with_capacity(ids.len()); let mut n = 0usize; for (i, f) in from.iter().enumerate() { at.push(n.wrapping_sub(*f as usize)); n += i + 1 - *f as usize; } let mut v = vec![0.0f64; n];
        let one = cu.whole(None); for &q in &cubes { let d = dofs(q); let (e, own); let one = if g.lie.is_empty() { e = g.e[q] as f64; &one } else { e = 1.0; own = cu.whole(Some(&std::array::from_fn(|i| if i == 0 { g.e[q] } else { g.lie[i - 1][q] }))); &own }; for i in 0..24 { if d[i] == u32::MAX { continue; } for j in 0..24 { if d[j] <= d[i] { v[at[d[i] as usize].wrapping_add(d[j] as usize)] += e * one[i][j]; } } } }
        let mut top = 0.0f64; for i in 0..ids.len() { let q = at[i].wrapping_add(i); if let Some(k) = g.tied.get(ids[i] as usize) { v[q] += *k as f64; } top = top.max(v[q]); }
        for i in 0..ids.len() { let fi = from[i] as usize; let (done, row) = v.split_at_mut(at[i].wrapping_add(fi)); let row = &mut row[..i + 1 - fi]; for j in fi..i { let fj = from[j] as usize; let k = fi.max(fj); let t = along(&row[k - fi..j - fi], &done[at[j].wrapping_add(k)..at[j].wrapping_add(j)]); row[j - fi] = (row[j - fi] - t) / done[at[j].wrapping_add(j)]; } let t = along(&row[..i - fi], &row[..i - fi]); row[i - fi] = (row[i - fi] + top * 1e-7 - t).max(top * 1e-12).sqrt(); }
        Some(Sky { ids, from, at, v })
    }
    fn solve(&self, g: &mut Grid) {
        let n = self.ids.len(); let mut x: Vec<f64> = self.ids.iter().map(|&i| g.r[i as usize] as f64).collect(); let row = |i: usize| { let f = self.from[i] as usize; (f, &self.v[self.at[i].wrapping_add(f)..self.at[i].wrapping_add(i) + 1]) };
        for i in 0..n { let (f, r) = row(i); let (r, d) = r.split_at(i - f); x[i] = (x[i] - along(r, &x[f..i])) / d[0]; } for i in (0..n).rev() { let (f, r) = row(i); let (r, d) = r.split_at(i - f); let t = x[i] / d[0]; x[i] = t; for (x, l) in x[f..i].iter_mut().zip(r) { *x -= l * t; } } for (x, &i) in x.iter().zip(&self.ids) { g.x[i as usize] = *x as f32; }
    }
}
/// A block of cubes made ready to be solved again and again as the material in it changes. Metres, newtons, pascals. Good to about one part in a million.
pub struct Press { pub n: [usize; 3], pub h: f64, e: f64, nu: f64, cube: Cube, ls: Vec<Grid>, low: usize, small: Sky, x: Vec<f64>, b: Vec<f64>, size: f64, set: bool, /** How much of each cube there is, where that isn't how stiff it is: a part-empty print is soft for the room it takes up. */ share: Vec<f32>, /** The stress at every point, kept until something changes. */ seen: std::cell::OnceCell<Vec<[f32; 7]>> }
/// The hardest-worked material, for each way the layers could lie (across x, y or z), and the farthest anything moves. `at` is where, for each of the three.
#[derive(Clone, Copy, Debug, Default)] pub struct Hurt { pub worst: [f64; 3], pub peak: [f64; 3], pub far: f64, pub give: f64, pub at: [V3; 3], /** The layers would let go there before the material itself gives. Only `hurt_across` says. */ pub layers: bool }
impl Press {
    pub fn new(n: [usize; 3], h: f64, e: f64, nu: f64, fill: &[f32]) -> Press { let top = Grid::new(n); let len = top.len * 3; let mut p = Press { n, h, e, nu, cube: Cube::new(nu), ls: vec![top], low: 0, small: Sky::default(), x: vec![0.0; len], b: vec![0.0; len], size: 0.0, set: false, share: vec![], seen: Default::default() }; p.stuff(fill); p }
    /// Says how much of each cube is there, 0 to 1, when `stuff` was told how stiff they are.
    pub fn there(&mut self, share: &[f32]) { self.share = share.to_vec(); }
    /// How many cubes' worth of the part meet at each point. Less than one and it's only a sliver at the edge, whose stress means nothing.
    fn body(&self, s: &[[f32; 7]]) -> Vec<f32> {
        if self.share.is_empty() { return s.iter().map(|v| v[6]).collect(); } let g = &self.ls[0]; let cs = g.corners(); let [nx, ny, nz] = self.n; let mut o = vec![0.0f32; g.len];
        for k in 0..nz { for j in 0..ny { for i in 0..nx { let q = g.at(i, j, k); if g.e[q] > 0.0 { let v = self.share[(k * ny + j) * nx + i]; for c in cs { o[q + c] += v; } } } } } o
    }
    /// Takes new amounts of material, 0 to 1 for each cube.
    pub fn stuff(&mut self, fill: &[f32]) { let e = (self.e * self.h) as f32; let [nx, ny, nz] = self.n; let g = &mut self.ls[0]; for k in 0..nz { for j in 0..ny { let (o, q) = (g.at(0, j, k), (k * ny + j) * nx); for (e_, f) in g.e[o..o + nx].iter_mut().zip(&fill[q..q + nx]) { *e_ = f * e; } } } self.set = false; self.seen.take(); }
    /// Points in a box that belong to something solid, and how much of it they carry. A box that falls between points reaches half a cube further.
    fn near(&self, lo: V3, hi: V3) -> Vec<(usize, f64)> {
        let g = &self.ls[0]; let cs = g.corners(); let mut out = vec![]; for more in [1e-3, 0.5001, 1.0] { let r = |a: usize| (((lo.at(a) / self.h - more).ceil().max(0.0)) as i64, (hi.at(a) / self.h + more).floor().min(g.n[a] as f64) as i64); let ((x0, x1), (y0, y1), (z0, z1)) = (r(0), r(1), r(2)); for k in z0..=z1 { for j in y0..=y1 { for i in x0..=x1 { let q = g.at(i as usize, j as usize, k as usize); let w: f32 = cs.iter().map(|c| g.e[q - c]).sum(); if w > 0.0 { out.push((q, w as f64)); } } } } if !out.is_empty() { break; } } out
    }
    /// Holds everything solid in a box, or moves it `by` that much and holds it there.
    pub fn hold(&mut self, lo: V3, hi: V3, ways: [bool; 3], by: V3) -> usize { let n = self.near(lo, hi); let g = &mut self.ls[0]; for (q, _) in &n { for d in 0..3 { if ways[d] { g.held[d * g.len + q] = true; self.x[d * g.len + q] = by.at(d); } } } self.ls.truncate(1); self.set = false; self.seen.take(); n.len() }
    pub fn push(&mut self, lo: V3, hi: V3, f: V3) -> usize { let n = self.near(lo, hi); let len = self.ls[0].len; let t: f64 = n.iter().map(|x| x.1).sum(); for (q, w) in &n { for d in 0..3 { self.b[d * len + q] += f.at(d) * w / t; } } self.set = false; n.len() }
    /// Throws away cubes that no chain of touching faces joins to a held point. Gives back how many went.
    pub fn loose(&mut self) -> usize {
        let g = &mut self.ls[0]; let cs = g.corners(); let step = [1isize, -1, g.sx as isize, -(g.sx as isize), g.sy as isize, -(g.sy as isize)]; let mut seen = vec![false; g.len]; let mut todo = vec![]; for (i, h) in g.held.iter().enumerate() { if *h { let q = i % g.len; for c in cs { let o = q - c; if g.e[o] > 0.0 && !seen[o] { seen[o] = true; todo.push(o); } } } }
        while let Some(q) = todo.pop() { for s in step { let o = (q as isize + s) as usize; if g.e[o] > 0.0 && !seen[o] { seen[o] = true; todo.push(o); } } } let mut n = 0; for (e, s) in g.e.iter_mut().zip(&seen) { if *e > 0.0 && !s { *e = 0.0; n += 1; } } self.set = false; self.seen.take(); n
    }
    fn ready(&mut self) {
        if self.set { return; } self.set = true;
        while self.ls.len() < 9 { let f = self.ls.last().unwrap(); if f.n.iter().map(|v| v + 1).product::<usize>() <= 90 { break; } let mut c = Grid::new(f.n.map(|v| v.div_ceil(2))); if c.n == f.n { break; } c.tied = vec![0.0; c.len * 3]; self.ls.push(c); }
        // An eighth of the volume and twice the edge for the amount, then how far off centre and how widely spread.
        for l in 1..self.ls.len() { let (a, b) = self.ls.split_at_mut(l); let (f, c) = (&a[l - 1], &mut b[0]); c.e.fill(0.0); c.lie.resize(7, vec![]); for v in &mut c.lie { v.clear(); v.resize(c.len, 0.0); } for k in 0..f.n[2] { for j in 0..f.n[1] { let (o, q) = (f.at(0, j, k), c.at(0, j / 2, k / 2)); for i in 0..f.n[0] { let e = f.e[o + i] * 0.25; if e == 0.0 { continue; } let q = q + i / 2; c.e[q] += e; for (d, odd) in [i % 2, j % 2, k % 2].into_iter().enumerate() { let s = if odd == 1 { 0.5f32 } else { -0.5 }; let (a, b) = if f.lie.is_empty() { (0.0, e / 3.0) } else { (f.lie[d][o + i] * 0.25, f.lie[3 + d][o + i] * 0.25) }; c.lie[d][q] += s * e + 0.5 * a; c.lie[3 + d][q] += 0.25 * e + s * a + 0.25 * b; } } } } }
        for c in &mut self.ls[1..] { for q in 0..c.len { let e = c.e[q]; if e == 0.0 { continue; } let b: [f32; 3] = std::array::from_fn(|d| c.lie[3 + d][q]); let t: f32 = (0..3).map(|d| c.lie[d][q] * c.lie[d][q] / b[d]).sum(); if t > 0.998 * e { let k = (0.998 * e / t).sqrt(); for d in 0..3 { c.lie[d][q] *= k; } } c.lie[6][q] = 3.0 * (b[0] * b[1] + b[1] * b[2] + b[2] * b[0]) / e; } } // never let the three together outweigh what's there
        // A held point rarely lands on a point of the coarser grids. There it becomes a spring to the ground, as stiff as the cubes between it and whatever is free.
        for l in 0..self.ls.len() { self.ls[l].ready(&self.cube); let (a, b) = self.ls.split_at_mut(l + 1); let (g, Some(c)) = (&mut a[l], b.first_mut()) else { break }; if l == 0 { g.t.fill(0.0); let cs = g.corners(); let mut near: Vec<usize> = g.stuck.iter().flat_map(|q| cs.map(|c| *q as usize % g.len - c)).filter(|q| g.e[*q] != 0.0).collect(); near.sort_unstable(); near.dedup(); for q in near { for d in 0..3 { let o = d * g.len + q; let n = cs.iter().filter(|c| g.held[o + *c]).count(); if n > 0 && n < 8 { let k = g.e[q] * self.cube.diag as f32 * (8 - n) as f32 / 8.0 * 3.0; for c in cs { if g.held[o + c] { g.t[o + c] += k; } } } } } } else { g.t.copy_from_slice(&g.tied); }
            c.rows = vec![(0, c.len as u32)]; g.swap(c, false); c.tied.copy_from_slice(&c.r); }
        // The finest grid that can be solved outright for about the price of one round takes over from there down. Slender parts need it: cubes fatter than the part make it look far too stiff.
        let room = (self.live() as u64 * 600).max(3_000_000); self.low = self.ls.len() - 1; for l in 1..self.ls.len() { if let Some(s) = Sky::new(&self.ls[l], &self.cube, if l + 1 == self.ls.len() { u64::MAX } else { room }) { self.low = l; self.small = s; break; } }
        let g = &self.ls[0]; let mut s = 0.0; for i in 0..g.len * 3 { if g.inv[i] != 0.0 { s += self.b[i] * self.b[i]; } else if !g.held[i] { self.x[i] = 0.0; } } self.size = s.sqrt();
    }
    /// One round of the multigrid helper: what's left over in `ls[l].r`, the answer in `ls[l].x`.
    fn cycle(&mut self, l: usize) {
        if l == self.low { self.small.solve(&mut self.ls[l]); return; }
        let m = [2, 2, 6, 14][l.min(3)]; // on the small grids a cube is fatter than a thin wall, which then settles slowly; pushes cost next to nothing there
        let (a, b) = self.ls.split_at_mut(l + 1); let (g, c) = (&mut a[l], &mut b[0]); g.settle(&self.cube, m, true); g.feel(&self.cube); { let Grid { r, t, rows, len, .. } = g; for d in 0..3 { for &(a, b) in rows.iter() { let s = d * *len + a as usize..d * *len + b as usize; for (t, r) in t[s.clone()].iter_mut().zip(&r[s]) { *t = r - *t; } } } }
        g.swap(c, false); if l == 1 { self.dwell(2) } else { self.cycle(l + 1) } let (a, b) = self.ls.split_at_mut(l + 1); let g = &mut a[l]; g.swap(&mut b[0], true); g.settle(&self.cube, m, false);
    }
    /// The same for the third grid, which thin walls lean on most: it goes round up to eight times, each time straight towards what is still missing (conjugate gradients), until a tenth is left.
    fn dwell(&mut self, l: usize) {
        if l >= self.low { return self.cycle(l); } let mut r = self.ls[l].r.clone(); let n = r.len(); let (mut x, mut p, mut w) = (vec![0.0f32; n], vec![0.0f32; n], vec![0.0f32; n]); let (mut rz, mut a) = (1.0f32, 0.0f32); let spans: Vec<_> = self.ls[l].spans().collect();
        let dot = |a: &[f32], b: &[f32]| -> f32 { spans.iter().map(|s| a[s.clone()].iter().zip(&b[s.clone()]).map(|(a, b)| a * b).sum::<f32>()).sum() }; let first = dot(&r, &r);
        for it in 0..8 { self.cycle(l); let g = &mut self.ls[l]; let k = if it == 0 { 0.0 } else { -a * dot(&g.x, &w) / rz }; rz = dot(&r, &g.x); for s in &spans { for (p, z) in p[s.clone()].iter_mut().zip(&g.x[s.clone()]) { *p = z + k * *p; } } std::mem::swap(&mut g.x, &mut p); g.feel(&self.cube); std::mem::swap(&mut g.x, &mut p); w.copy_from_slice(&g.t); let pw = dot(&p, &w); if !(pw > 0.0 && rz > 0.0) { break; } a = rz / pw;
            for s in &spans { for (x, p) in x[s.clone()].iter_mut().zip(&p[s.clone()]) { *x += a * p; } for (r, w) in r[s.clone()].iter_mut().zip(&w[s.clone()]) { *r -= a * w; } } if dot(&r, &r) < 0.01 * first { break; } g.r.copy_from_slice(&r); }
        self.ls[l].x.copy_from_slice(&x);
    }
    /// Works out how far everything moves, starting from the last answer, until no more than a `tol` share of the strain energy is thought to be missing. Gives back the rounds it took and that share.
    /// Each round wins back a known bit of energy (Hestenes and Stiefel, 1952). How fast those bits shrink says how much is still to come, which is what stress and movement depend on.
    pub fn solve(&mut self, tol: f64, most: usize) -> (usize, f64) {
        self.seen.take();
        self.ready(); let n = self.x.len(); let spans: Vec<_> = self.ls[0].spans().collect(); let (mut p, mut w) = (vec![0.0f64; n], vec![0.0f32; n]); let mut wide = vec![0.0f64; n]; let (mut rz, mut left, mut was, mut since) = (1.0f64, 1.0f64, f64::INFINITY, 0); let mut won = vec![0.0f64]; let (mut whole, mut short) = (0.0f64, 1.0f64);
        let dot = |a: &[f32], b: &[f32]| -> f64 { spans.iter().map(|s| { let mut t = [0.0f32; 4]; for (a, b) in a[s.clone()].chunks_exact(4).zip(b[s.clone()].chunks_exact(4)) { for i in 0..4 { t[i] += a[i] * b[i]; } } t.iter().sum::<f32>() as f64 }).sum() };
        // Quick sums drift, so every so often what's left over is worked out afresh with careful ones.
        let (mut fresh, mut start, mut back) = (true, true, 0.0f64);
        loop { let it = won.len() - 1;
            if fresh { self.ls[0].mul(&self.cube, &self.x, &mut wide); let g = &mut self.ls[0]; let mut t = 0.0; for s in &spans { for i in s.clone() { wide[i] = if g.inv[i] != 0.0 { self.b[i] - wide[i] } else { 0.0 }; t += wide[i] * wide[i]; } } if self.size == 0.0 { self.size = t.sqrt(); } if t == 0.0 { return (0, 0.0); } let k = 1.0 / self.size; for s in &spans { for i in s.clone() { g.r[i] = (wide[i] * k) as f32; } } start = t.sqrt() * k > left * 2.0 || it == 0; left = t.sqrt() * k; since = 0; if left > was * 0.5 && left < 1e-5 { break; } was = left; }
            self.cycle(0); let new = dot(&self.ls[0].r, &self.ls[0].x); let k = if start { 0.0 } else { -back * dot(&w, &self.ls[0].x) / rz }; rz = new; start = false; { let z = &self.ls[0].x; for s in &spans { for (p, z) in p[s.clone()].iter_mut().zip(&z[s.clone()]) { *p = *z as f64 + k * *p; } } }
            self.ls[0].mul(&self.cube, &p, &mut w); let a = rz / spans.iter().map(|s| { let mut t = [0.0f64; 4]; for (a, b) in p[s.clone()].chunks_exact(4).zip(w[s.clone()].chunks_exact(4)) { for i in 0..4 { t[i] += a[i] * b[i] as f64; } } t.iter().sum::<f64>() }).sum::<f64>(); if !a.is_finite() { break; }
            let go = a * self.size; back = a; let g = &mut self.ls[0]; for s in &spans { for (x, p) in self.x[s.clone()].iter_mut().zip(&p[s.clone()]) { *x += go * p; } for (r, w) in g.r[s.clone()].iter_mut().zip(&w[s.clone()]) { *r -= a as f32 * w; } }
            won.push(won[it] + a * rz * self.size * self.size); let it = it + 1; since += 1; left = dot(&self.ls[0].r, &self.ls[0].r).sqrt();
            let d = (it / 3).max(1); if it >= 3 { let (new, old) = (won[it] - won[it - d], won[it - d] - won[it.saturating_sub(2 * d)]); let k = new / old; let more = if k < 0.95 { new * k / (1.0 - k) } else { new * 20.0 }; if more < tol * whole.max(won[it]) || it >= most { whole = self.energy(); short = more / whole.max(1e-300); if short < tol || it >= most { break; } } } else if it >= most { break; }
            fresh = since >= 40;
        }
        (won.len() - 1, short)
    }
    /// Energy stored in the bent material, twice over: force times movement.
    fn energy(&self) -> f64 { self.work().iter().zip(&self.ls[0].e).map(|(w, e)| (w * e) as f64).sum() }
    pub fn live(&self) -> usize { self.ls[0].e.iter().filter(|v| **v != 0.0).count() }
    /// How each point moves, in the same order as `solid::Block`.
    pub fn moves(&self) -> Vec<f64> { let g = &self.ls[0]; let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity((nx + 1) * (ny + 1) * (nz + 1) * 3); for k in 0..=nz { for j in 0..=ny { for i in 0..=nx { for c in 0..3 { let q = c * g.len + g.at(i, j, k); o.push(if g.inv.get(q).is_some_and(|v| *v != 0.0) || g.held[q] { self.x[q] } else { 0.0 }); } } } } o }
    /// What a held box has to push back with.
    pub fn pull(&mut self, lo: V3, hi: V3) -> V3 { let at = self.near(lo, hi); let g = &mut self.ls[0]; let stuck = std::mem::take(&mut g.stuck); let mut y = vec![0.0f64; self.x.len()]; g.mul(&self.cube, &self.x, &mut y); g.stuck = stuck; let s = |d: usize| at.iter().map(|(q, _)| y[d * g.len + q] - self.b[d * g.len + q]).sum::<f64>(); v3(s(0), s(1), s(2)) }
    /// How hard each cube would work for one unit of stiffness, indexed like the grid.
    fn work(&self) -> Vec<f32> { let g = &self.ls[0]; let cs = g.corners(); let k = self.cube.k.map(<f32 as Num>::W::all); let mut o = vec![0.0f32; g.len]; for &p in &g.runs { let p = p as usize; unsafe { let u = Cube::read::<f64, f32>(self.x.as_ptr().add(p), g.len, &cs); let f = Cube::push::<f32>(&k, &u); let mut s = <f32 as Num>::W::all(0.0); for c in 0..3 { for q in 1..8 { s = s.add(u[c][q].mul(f[c][q])); } } s.put(o.as_mut_ptr().add(p)); } } o }
    /// Stress in the material at every point, averaged over the cubes that meet there: xx yy zz xy xz yz, and how many cubes' worth of material that was.
    fn stress(&self) -> &[[f32; 7]] { self.seen.get_or_init(|| self.stresses()) }
    fn stresses(&self) -> Vec<[f32; 7]> {
        let g = &self.ls[0]; let cs = g.corners(); let mut o = vec![[0.0f32; 7]; g.len]; let nu = self.nu as f32; let r = nu / (1.0 - nu); let l = nu / ((1.0 + nu) * (1.0 - 2.0 * nu)) * self.e as f32; let m = 0.5 / (1.0 + nu) * self.e as f32; let scale = (1.0 / (4.0 * self.h)) as f32; let whole = (1.0 / (self.e * self.h)) as f32;
        for &p in &g.runs { let p = p as usize; let mut a = [[[0.0f32; 4]; 8]; 3]; unsafe { let u = Cube::read::<f64, f32>(self.x.as_ptr().add(p), g.len, &cs); for c in 0..3 { for q in 1..8 { u[c][q].put(a[c][q].as_mut_ptr()); } } }
            for w in 0..4 { let f = g.e[p + w] * whole; if f == 0.0 { continue; } let [x, y, z] = [0, 1, 2].map(|c| [0, 1, 2, 3, 4, 5, 6, 7].map(|q| a[c][q][w] * scale));
                for (i, c) in cs.iter().enumerate() { let s = |b: usize| if i >> b & 1 == 1 { 1.0f32 } else { -1.0 }; let (u, v, w_) = (s(0), s(1), s(2));
                    let e = [x[1] + x[3] * v + x[5] * w_ + x[7] * v * w_ - r * (y[3] + z[5]) * u, y[2] + y[3] * u + y[6] * w_ + y[7] * u * w_ - r * (x[3] + z[6]) * v, z[4] + z[5] * u + z[6] * v + z[7] * u * v - r * (x[5] + y[6]) * w_]; let t = l * (e[0] + e[1] + e[2]);
                    let k = [t + 2.0 * m * e[0], t + 2.0 * m * e[1], t + 2.0 * m * e[2], m * (x[2] + y[1] + (x[6] + y[5]) * w_ + (x[7] * u + y[7] * v) * w_), m * (x[4] + z[1] + (x[6] + z[3]) * v + (x[7] * u + z[7] * w_) * v), m * (y[4] + z[2] + (y[5] + z[3]) * u + (y[7] * v + z[7] * w_) * u)];
                    let n = &mut o[p + w + c]; for j in 0..6 { n[j] += f * k[j]; } n[6] += f; } } }
        for n in &mut o { if n[6] > 0.0 { let k = 1.0 / n[6]; for j in 0..6 { n[j] *= k; } } } o
    }
    /// One number for how close a point is to its limit. Layers hold on to each other with only `bond` of the strength they have along themselves, so pulling them apart or sliding them counts for more.
    fn felt(s: &[f32; 7], bond: f32) -> [f32; 3] {
        let [a, b, c, d, e, f, _] = *s; let mises = (0.5 * ((a - b) * (a - b) + (b - c) * (b - c) + (c - a) * (c - a)) + 3.0 * (d * d + e * e + f * f)).sqrt(); let k = 1.0 / bond; let part = |n: f32, t: f32| mises.max((n.max(0.0) * n.max(0.0) + 3.0 * t).sqrt() * k); if bond >= 1.0 { [mises; 3] } else { [part(a, d * d + e * e), part(b, d * d + f * f), part(c, e * e + f * f)] }
    }
    /// How hard the hardest-worked material is working. A sharp corner reads higher the finer you look, so the worst half per cent of points is left out, unless
    /// it covers more ground than a `spread`-wide box (metres): then the average over that box counts, so a thin neck can't hide.
    pub fn hurt(&self, bond: f64, spread: f64) -> Hurt {
        let g = &self.ls[0]; let s = self.stress(); let mut out = Hurt { far: self.far(), give: self.x.iter().zip(&self.b).map(|(x, b)| x * b).sum(), ..Default::default() }; let body = self.body(&s); let ids: Vec<usize> = (0..g.len).filter(|&i| body[i] >= 0.99).collect(); if ids.is_empty() { return out; } let r = ((spread / self.h - 1.0) * 0.5).max(0.0);
        let all: Vec<[f32; 3]> = ids.iter().map(|&i| Press::felt(&s[i], bond as f32)).collect(); let mut w = vec![0.0f32; g.len]; for &i in &ids { w[i] = body[i]; } let w = g.blur(w, r);
        for a in 0..if bond >= 1.0 { 1 } else { 3 } { (out.peak[a], out.worst[a], out.at[a]) = self.top(&ids, all.iter().map(|x| x[a]).collect(), &body, &w, r); }
        if bond >= 1.0 { out.worst = [out.worst[0]; 3]; out.peak = [out.peak[0]; 3]; out.at = [out.at[0]; 3]; } out
    }
    /// The very most of `all` (one number for each point in `ids`), the most that counts, and where that is.
    fn top(&self, ids: &[usize], all: Vec<f32>, body: &[f32], w: &[f32], r: f64) -> (f64, f64, V3) {
        let g = &self.ls[0]; let mut e = vec![0.0f32; g.len]; for (&i, x) in ids.iter().zip(&all) { e[i] = x * body[i]; } let e = g.blur(e, r); let (at, wide) = ids.iter().map(|&i| (i, e[i] / w[i])).fold((ids[0], 0.0f32), |m, x| if x.1 > m.1 { x } else { m });
        let mut v = all; let n = v.len(); let most = v.iter().copied().fold(0.0, f32::max); let k = ((n as f64 * 0.995) as usize).min(n - 1); let q = *v.select_nth_unstable_by(k, |a, b| a.total_cmp(b)).1; let p = at - g.at(0, 0, 0); (most as f64, q.max(wide) as f64, v3((p % g.sy % g.sx) as f64, (p % g.sy / g.sx) as f64, (p / g.sy) as f64) * self.h)
    }
    /// The same as `felt`, for layers that lie across any direction `n` (of length one).
    fn across(s: &[f32; 7], k: f32, n: [f32; 3]) -> f32 {
        let [a, b, c, d, e, f, _] = *s; let mises = (0.5 * ((a - b) * (a - b) + (b - c) * (b - c) + (c - a) * (c - a)) + 3.0 * (d * d + e * e + f * f)).sqrt(); if k <= 1.0 { return mises; }
        let t = [a * n[0] + d * n[1] + e * n[2], d * n[0] + b * n[1] + f * n[2], e * n[0] + f * n[1] + c * n[2]]; let p = t[0] * n[0] + t[1] * n[1] + t[2] * n[2]; let q = (t[0] * t[0] + t[1] * t[1] + t[2] * t[2] - p * p).max(0.0); mises.max((p.max(0.0) * p.max(0.0) + 3.0 * q).sqrt() * k)
    }
    /// `hurt` for a part whose layers lie across `n`, whichever way that points. All three of each are the same.
    pub fn hurt_across(&self, bond: f64, spread: f64, n: V3) -> Hurt {
        let g = &self.ls[0]; let s = self.stress(); let mut out = Hurt { far: self.far(), give: self.x.iter().zip(&self.b).map(|(x, b)| x * b).sum(), ..Default::default() }; let body = self.body(&s); let ids: Vec<usize> = (0..g.len).filter(|&i| body[i] >= 0.99).collect(); if ids.is_empty() { return out; }
        let (k, n) = ((1.0 / bond) as f32, [n.x as f32, n.y as f32, n.z as f32]); let r = ((spread / self.h - 1.0) * 0.5).max(0.0); let mut w = vec![0.0f32; g.len]; for &i in &ids { w[i] = body[i]; } let w = g.blur(w, r); let (most, worst, at) = self.top(&ids, ids.iter().map(|&i| Press::across(&s[i], k, n)).collect(), &body, &w, r); out.peak = [most; 3]; out.worst = [worst; 3]; out.at = [at; 3];
        let q = &s[g.at((at.x / self.h).round() as usize, (at.y / self.h).round() as usize, (at.z / self.h).round() as usize)]; out.layers = Press::across(q, k, n) > 1.02 * Press::across(q, 1.0, n); out
    }
    /// `points` for layers that lie across `n`.
    pub fn points_across(&self, bond: f64, n: V3) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let body = self.body(&s); let (m, k, n) = (self.n, (1.0 / bond) as f32, [n.x as f32, n.y as f32, n.z as f32]); let mut o = Vec::with_capacity((m[0] + 1) * (m[1] + 1) * (m[2] + 1)); for z in 0..=m[2] { for y in 0..=m[1] { for x in 0..=m[0] { let q = g.at(x, y, z); o.push(if body[q] >= 0.99 { Press::across(&s[q], k, n) } else { 0.0 }); } } } o }
    /// How hard the material at every point is working, as `hurt` counts it, with the layers lying across axis `up`. In the same order as `solid::Block`. Nothing where there's no more than a sliver.
    pub fn points(&self, bond: f64, up: usize) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let body = self.body(&s); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity((nx + 1) * (ny + 1) * (nz + 1)); for k in 0..=nz { for j in 0..=ny { for i in 0..=nx { let q = g.at(i, j, k); o.push(if body[q] >= 0.99 { Press::felt(&s[q], bond as f32)[up] } else { 0.0 }); } } } o }
    /// Plain von Mises stress at every point, in the same order as `solid::Block`.
    pub fn mises(&self) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity((nx + 1) * (ny + 1) * (nz + 1)); for k in 0..=nz { for j in 0..=ny { for i in 0..=nx { o.push(Press::felt(&s[g.at(i, j, k)], 1.0)[0]); } } } o }
    /// The farthest any solid point moves.
    pub fn far(&self) -> f64 { let g = &self.ls[0]; let l = g.len; g.rows.iter().flat_map(|&(a, b)| a as usize..b as usize).map(|i| self.x[i] * self.x[i] + self.x[l + i] * self.x[l + i] + self.x[2 * l + i] * self.x[2 * l + i]).fold(0.0, f64::max).sqrt() }
    /// Keeps the `keep` share of material that does the most work (density cubed for stiffness, as in solid.rs). `there` is how much of each cube there was to begin with, `stay` marks the ones that can't go. `from` is an earlier answer to carry on from.
    /// `deep` says how far under the surface each cube lies: those less than `thin` down follow the ones below them, so cuts run square to the outside and leave no skin thinner than that. Tells how stiff it is after each round.
    pub fn lighten(&mut self, there: &[f32], stay: &[u8], deep: &[f32], thin: f32, keep: f64, rounds: usize, from: Option<&[f32]>, mut tell: impl FnMut(usize, f64)) -> Result<Vec<f32>, String> {
        let g = &self.ls[0]; let [nx, ny, nz] = self.n; let mut live: Vec<(usize, usize, f32, bool)> = vec![]; for k in 0..nz { for j in 0..ny { for i in 0..nx { let c = (k * ny + j) * nx + i; if there[c] > 0.0 { live.push((c, g.at(i, j, k), there[c], stay[c] != 0)); } } } }
        let (all, fixed) = live.iter().fold((0.0f64, 0.0f64), |(a, b), l| (a + l.2 as f64, b + if l.3 { l.2 as f64 } else { 0.0 })); if all <= fixed { return Err("there is nothing it may take away".into()); } let start = ((keep * all - fixed) / (all - fixed)).max(0.02) as f32;
        // Who follows whom, the deepest first, and how much material each leader answers for.
        let mut place = vec![u32::MAX; there.len()]; for (i, l) in live.iter().enumerate() { place[l.0] = i as u32; } let mut follow: Vec<(f32, usize, [(usize, f32); 3])> = vec![]; for (i, l) in live.iter().enumerate() { if l.3 || deep[l.0] >= thin { continue; } let (x, y, z) = (l.0 % nx, l.0 / nx % ny, l.0 / nx / ny); let mut to = [(0usize, 0.0f32); 3]; for (t, (i, n, step)) in to.iter_mut().zip([(x, nx, 1), (y, ny, nx), (z, nz, nx * ny)]) { for o in [(i > 0).then(|| l.0 - step), (i + 1 < n).then(|| l.0 + step)].into_iter().flatten() { let w = deep[o] - deep[l.0]; if place[o] != u32::MAX && w > t.1 { *t = (place[o] as usize, w); } } } let s = to[0].1 + to[1].1 + to[2].1; if s > 0.0 { follow.push((deep[l.0], i, to.map(|(o, w)| (o, w / s)))); } }
        follow.sort_unstable_by(|a, b| b.0.total_cmp(&a.0)); let mut load: Vec<f32> = live.iter().map(|l| l.2).collect(); for (_, i, to) in follow.iter().rev() { let v = std::mem::take(&mut load[*i]); for (o, w) in to { load[*o] += v * w; } } let fixed: f64 = live.iter().zip(&load).map(|(l, w)| if l.3 { *w as f64 } else { 0.0 }).sum(); let want = (keep * all - fixed).max(0.02 * (all - fixed));
        let (len, sx, sy) = (g.len, g.sx as isize, g.sy as isize); let mut d = vec![0.0f32; len]; for l in &live { d[l.1] = if l.3 { 1.0 } else { from.map_or(start, |f| f[l.0].clamp(0.001, 1.0)) }; }
        let near: Vec<(isize, f32)> = (-1..=1isize).flat_map(|a| (-1..=1isize).flat_map(move |b| (-1..=1isize).map(move |c| (a + b * sx + c * sy, 1.6 - ((a * a + b * b + c * c) as f32).sqrt())))).filter(|x| x.1 > 0.0).collect(); let mut around = vec![0.0f32; live.len()]; for (l, w) in live.iter().zip(&mut around) { *w = near.iter().map(|(o, w)| if d[(l.1 as isize + o) as usize] > 0.0 { *w } else { 0.0 }).sum(); }
        let k = (self.e * self.h) as f32; let mut gain = vec![0.0f32; len]; let mut pull = vec![0.0f32; live.len()]; let lead = |d: &mut [f32]| for (_, i, to) in &follow { d[live[*i].1] = to.iter().map(|(o, w)| d[live[*o].1] * w).sum(); }; lead(&mut d);
        for it in 0..rounds {
            let g = &mut self.ls[0]; for l in &live { let x = d[l.1]; g.e[l.1] = k * l.2 * (x * x * x).max(1e-3); } self.set = false; let (_, left) = self.solve(1e-3, 60); if left > 0.3 { return Err("a piece of it is floating loose".into()); }
            let w = self.work(); let mut stiff = 0.0f64; for l in &live { let x = d[l.1]; stiff += (l.2 * (x * x * x).max(1e-3) * w[l.1]) as f64; gain[l.1] = x * 3.0 * x * x * w[l.1]; } tell(it, stiff * self.e * self.h);
            for ((l, w), p) in live.iter().zip(&around).zip(&mut pull) { let s: f32 = near.iter().map(|(o, w)| w * gain[(l.1 as isize + o) as usize]).sum(); *p = s / (w * d[l.1].max(1e-3)) * l.2; }
            for (_, i, to) in follow.iter().rev() { let v = std::mem::take(&mut pull[*i]); for (o, w) in to { pull[*o] += v * w; } } for ((l, p), w) in live.iter().zip(&mut pull).zip(&load) { *p = if *w > 0.0 { (*p / w).sqrt() * d[l.1] } else { 0.0 }; }
            let top = pull.iter().copied().fold(0.0f32, f32::max).max(1e-30); let (mut lo, mut hi) = (0.0f32, 1e6 / top); let step = if it < rounds * 2 / 3 { 0.2f32 } else { 0.1 }; let next = |x: f32, p: f32, m: f32| (p * m).clamp((x - step).max(0.001), (x + step).min(1.0));
            for _ in 0..44 { let m = 0.5 * (lo + hi); let s: f64 = live.iter().zip(&pull).zip(&load).map(|((l, p), w)| if l.3 || *w == 0.0 { 0.0 } else { (w * next(d[l.1], *p, m)) as f64 }).sum(); if s < want { lo = m } else { hi = m } }
            let mut moved = 0.0f32; for ((l, p), w) in live.iter().zip(&pull).zip(&load) { if !l.3 && *w > 0.0 { let x = next(d[l.1], *p, hi); moved = moved.max((x - d[l.1]).abs()); d[l.1] = x; } } lead(&mut d); if moved < 0.02 { break; }
        }
        let mut out = vec![f32::NAN; there.len()]; for l in &live { out[l.0] = d[l.1]; } Ok(out)
    }
    /// How many times this load it could take before it buckles (infinite if nothing in it is being squashed), where it would bow out most, and the steps it took to find out.
    /// Pulling on something makes it stiffer against moving sideways and squashing makes it softer. It buckles when some shape has no stiffness left: K x = s G x, with G from the stress that `solve` found.
    /// Each step takes the best mix of where it is, what's still wrong with that sent through the multigrid helper, and the step before (LOBPCG, Knyazev 2001). So the answer comes down from above, and stops when a step gains less than a `tol` share, or less strictly if it's far above the `need` that matters.
    pub fn bow(&mut self, need: f64, tol: f64, most: usize) -> (f64, V3, usize) {
        self.ready(); let spans: Vec<_> = self.ls[0].spans().collect(); let nu = self.nu; let (l, m, k) = ((nu / ((1.0 + nu) * (1.0 - 2.0 * nu))) as f32, (0.5 / (1.0 + nu)) as f32, (-1.0 / (64.0 * self.h)) as f32);
        let s: Vec<[[f32; 4]; 6]> = { let g = &self.ls[0]; let cs = g.corners(); g.runs.iter().map(|&p| { let p = p as usize; let mut u = [[[0.0f32; 4]; 8]; 3]; unsafe { let r = Cube::read::<f64, f32>(self.x.as_ptr().add(p), g.len, &cs); for c in 0..3 { for q in 0..8 { r[c][q].put(u[c][q].as_mut_ptr()); } } } let [x, y, z] = &u; let mut o = [[0.0f32; 4]; 6]; for w in 0..4 { let e = g.e[p + w] * k; let t = l * (x[1][w] + y[2][w] + z[4][w]); let s = [t + 2.0 * m * x[1][w], t + 2.0 * m * y[2][w], t + 2.0 * m * z[4][w], m * (x[2][w] + y[1][w]), m * (x[4][w] + z[1][w]), m * (y[4][w] + z[2][w])]; for i in 0..6 { o[i][w] = e * s[i]; } } o }).collect() };
        // One direction: where every point goes, and what K and G make of that. Kept without the empty room.
        struct Way { x: Vec<f64>, k: Vec<f32>, g: Vec<f32> } let n: usize = spans.iter().map(|s| s.len()).sum(); let mut wide = vec![0.0f64; self.x.len()]; let mut out = vec![0.0f32; self.x.len()]; let keep = |v: &[f32]| { let mut o = Vec::with_capacity(n); for s in &spans { o.extend_from_slice(&v[s.clone()]); } o };
        let mut look = |p: &Press| { let g = &p.ls[0]; for s in &spans { for (w, x) in wide[s.clone()].iter_mut().zip(&g.x[s.clone()]) { *w = *x as f64; } } g.mul(&p.cube, &wide, &mut out); let k = keep(&out); g.sway(&s, &wide, &mut out); Way { x: keep(&g.x).iter().map(|v| *v as f64).collect(), k, g: keep(&out) } };
        fn dot(a: &[f64], b: &[f32]) -> f64 { let mut t = [0.0f64; 4]; let (p, q) = (a.chunks_exact(4), b.chunks_exact(4)); for (a, b) in p.zip(q) { for i in 0..4 { t[i] += a[i] * b[i] as f64; } } t.iter().sum() } // spans are always whole fours
        impl Way { fn add(&mut self, a: f64, o: &Way, b: f64) { for (x, y) in self.x.iter_mut().zip(&o.x) { *x = a * *x + b * y; } let (a, b) = (a as f32, b as f32); for (x, y) in self.k.iter_mut().zip(&o.k) { *x = a * *x + b * y; } for (x, y) in self.g.iter_mut().zip(&o.g) { *x = a * *x + b * y; } }
            fn unit(&mut self) -> bool { let s = dot(&self.x, &self.k).sqrt(); if !(s > 0.0 && s.is_finite()) { return false; } let k = 1.0 / s; for x in &mut self.x { *x *= k; } for x in self.k.iter_mut().chain(&mut self.g) { *x *= k as f32; } true } fn part(&mut self, o: &Way) { let c = dot(&self.x, &o.k); self.add(1.0, o, -c); } }
        { let g = &mut self.ls[0]; let mut rng = Rng::new(7); for s in &spans { for i in s.clone() { let v = rng.uni() as f32 - 0.5; g.r[i] = if g.inv[i] != 0.0 { v } else { 0.0 }; } } } self.cycle(0); let mut a = look(self); if !a.unit() { return (f64::INFINITY, V3::ZERO, 0); } let mut last: Option<Way> = None; let mut top = dot(&a.x, &a.g); let (mut calm, mut it) = (0, 0);
        while it < most && (calm < 2 || it < 6) { it += 1; // a small soft spot takes a few steps to show itself
            { let g = &mut self.ls[0]; let mut q = 0; let mut big = 0.0f32; for s in &spans { for i in s.clone() { let v = a.g[q] - top as f32 * a.k[q]; g.r[i] = v; big = big.max(v.abs()); q += 1; } } if big == 0.0 { break; } let k = 1.0 / big; for s in &spans { for v in &mut g.r[s.clone()] { *v *= k; } } } self.cycle(0); let mut w = look(self);
            w.part(&a); if let Some(p) = &mut last { p.part(&a); if !p.unit() { last = None; } } if let Some(p) = &last { w.part(p); w.part(&a); } if !w.unit() { break; }
            let mut all = vec![&a, &w]; all.extend(&last); let n = all.len(); let mut m = vec![0.0; n * n]; for i in 0..n { for j in 0..=i { let v = dot(&all[i].x, &all[j].g); m[i * n + j] = v; m[j * n + i] = v; } } let (val, vec) = crate::sym::eigen(&m, n); let c = |i: usize| vec[i * n + n - 1];
            let mut p = w; p.add(c(1), last.as_ref().unwrap_or(&a), if last.is_some() { c(2) } else { 0.0 }); a.add(c(0), &p, 1.0); last = Some(p); let new = val[n - 1]; calm = if new - top < tol * new.abs().max(1.0 / need) { calm + 1 } else { 0 }; top = new;
        }
        let g = &self.ls[0]; let (mut at, mut far) = (0, 0.0f64); let mut q = 0; let n = a.x.len() / 3; for &(p, e) in &g.rows { for i in p as usize..e as usize { let d = (0..3).map(|c| a.x[c * n + q].powi(2)).sum::<f64>(); if d > far { far = d; at = i; } q += 1; } }
        let q = at.max(g.at(0, 0, 0)) - g.at(0, 0, 0); (if top > 1e-9 { 1.0 / top } else { f64::INFINITY }, v3((q % g.sy % g.sx) as f64, (q % g.sy / g.sx) as f64, (q / g.sy) as f64) * self.h, it)
    }
    /// How hard each cube is being squashed, averaged over a box reaching `reach` cubes each way.
    pub fn squeeze(&self, reach: f64) -> Vec<f32> {
        let g = &self.ls[0]; let s = self.stress(); let cs = g.corners(); let least = |s: &[f32; 7]| { let [a, b, c, d, e, f, _] = *s; let m = (a + b + c) / 3.0; let (x, y, z) = (a - m, b - m, c - m); let q = d * d + e * e + f * f; let p = ((x * x + y * y + z * z + 2.0 * q) / 6.0).sqrt(); if p < 1e-9 { return m; } let r = (x * (y * z - f * f) - d * (d * z - f * e) + e * (d * f - y * e)) / (2.0 * p * p * p); m + 2.0 * p * (r.clamp(-1.0, 1.0).acos() / 3.0 + 2.094_395_1).cos() }; // smallest of the three main stresses
        let v: Vec<f32> = s.iter().map(|s| if s[6] > 0.0 { (-least(s)).max(0.0) } else { 0.0 }).collect(); let mut a = vec![0.0f32; g.len]; for &p in &g.runs { for q in p as usize..p as usize + 4 { if g.e[q] > 0.0 { a[q] = g.e[q] * cs.iter().map(|c| v[q + c]).sum::<f32>() * 0.125; } } } let (a, b) = (g.blur(a, reach), g.blur(g.e.clone(), reach)); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity(nx * ny * nz); for k in 0..nz { for j in 0..ny { for i in 0..nx { let q = g.at(i, j, k); o.push(if g.e[q] > 0.0 { a[q] / b[q] } else { 0.0 }); } } } o
    }
    /// How hard the material in each cube is working, as `hurt` counts it, with the layers lying across axis `up`. The worst of its corners.
    pub fn felt_by(&self, bond: f64, up: usize) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let cs = g.corners(); let f: Vec<f32> = s.iter().map(|s| if s[6] > 0.0 { Press::felt(s, bond as f32)[up] } else { 0.0 }).collect(); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity(nx * ny * nz); for k in 0..nz { for j in 0..ny { for i in 0..nx { let q = g.at(i, j, k); o.push(if g.e[q] > 0.0 { cs.iter().map(|c| f[q + c]).fold(0.0, f32::max) } else { 0.0 }); } } } o }
}
/// A flat wall squashed along itself bows out at `BOW` E (thickness / width)^2: 4 pi^2 / 12 (1 - nu^2) with nu 0.3 and edges free to turn (Timoshenko and Gere, Theory of Elastic Stability, 9.2).
pub const BOW: f32 = 3.62;
/// How stiff and how highly stressed a lattice is for its share of solid: E = c share^n, and its hardest-worked spot against the average in its walls. Fitted with this solver, see tests/field.rs.
#[derive(Clone, Copy, Debug)] pub struct Law { pub c: f32, pub n: f32, pub peak: f32 }
impl Kind {
    pub fn law(self) -> Law { match self { Kind::Gyroid => Law { c: 0.56, n: 1.38, peak: 3.7 }, Kind::Primitive => Law { c: 0.70, n: 1.7, peak: 5.0 }, Kind::Honeycomb => Law { c: 0.70, n: 1.3, peak: 2.5 }, Kind::Cubic => Law { c: 0.66, n: 1.21, peak: 3.1 }, Kind::Centred => Law { c: 0.75, n: 2.15, peak: 7.0 }, Kind::Octet => Law { c: 0.65, n: 1.61, peak: 5.0 } } }
    /// How many separate tunnels the room between the walls falls into, so that no two that touch are the same one.
    pub fn sides(self) -> usize { match self { Kind::Gyroid | Kind::Primitive => 2, Kind::Honeycomb => 3, _ => 1 } }
    /// Share of solid for walls (or struts) `t` cells thick, each cell being `tall` times as high as it is wide.
    pub fn share(self, t: f32, tall: f32) -> f32 { let p = std::f32::consts::PI; let r = t / 2.0; let s = match self { Kind::Gyroid => { let t = t.min(0.4); 3.0915 * t - 4.1888 * t * t * t } Kind::Primitive => { let t = t.min(0.4); 2.3451 * t - 2.0944 * t * t * t } Kind::Honeycomb => 1.0 - (1.0 - t).max(0.0).powi(2), Kind::Cubic => 3.0 * p * r * r - 11.314 * r * r * r, Kind::Centred => (p * r * r * 4.0 * (2.0 + tall * tall).sqrt() / tall) * (1.0 - (1.4 + 0.4 / (tall * tall.sqrt())) * r), Kind::Octet => 12.0 * 2f32.sqrt() * p * r * r * (1.0 - 2.898 * r) }; s.clamp(0.0, 1.0) }
}
/// What a wall-sizing job is given for every cube: how deep it lies, how far it is from a pad, how much of it there is, and (for a hollow part) how wide the flat face it backs is.
pub struct Job<'a> { pub deep: &'a [f32], pub pad: &'a [f32], pub there: &'a [f32], pub wide: Option<&'a [f32]>, pub h: f32, pub kind: Option<Kind>, pub cell: f32, pub tall: f32, pub wall: [f32; 2], pub skin: [f32; 2], pub limit: f32, pub bond: f64, pub up: usize, /** How many times harder a flat wall could be squashed before it bows. */ pub spare: f32 }
impl Press {
    /// Thickens walls and skin wherever they work harder than `limit` and leaves them at their thinnest elsewhere, going round until it settles. Lengths are in the shape's own units. Gives back wall and skin for every cube.
    pub fn walls(&mut self, j: &Job, rounds: usize) -> Result<(Vec<f32>, Vec<f32>), String> {
        let n = j.deep.len(); let law = j.kind.map(|k| k.law()); let mut wall = vec![j.wall[0]; n]; let mut skin = vec![j.skin[0]; n]; let ramp = |d: f32| (0.5 - d / j.h).clamp(0.0, 1.0);
        for it in 0..rounds {
            let mut solid = vec![0.0f32; n]; let mut core = vec![0.0f32; n]; let mut fill = vec![0.0f32; n]; for c in 0..n { if j.there[c] <= 0.0 { continue; } let a = (if j.skin[1] > 0.0 { ramp(j.deep[c] - skin[c]) } else { 0.0 }).max(ramp(j.pad[c])); solid[c] = a; if let (Some(k), Some(l)) = (j.kind, law) { core[c] = k.share(wall[c] / j.cell, j.tall); fill[c] = j.there[c] * (a + (1.0 - a) * l.c * core[c].powf(l.n)); } else { fill[c] = j.there[c] * a; } if fill[c] < 0.004 { fill[c] = 0.0; } }
            self.stuff(&fill); self.loose(); let (_, left) = self.solve(1e-3, 80); if left > 0.3 { return Err("a piece of it is floating loose".into()); } if it + 1 == rounds { break; }
            let felt = self.felt_by(j.bond, j.up); let g = &self.ls[0]; let [nx, ny, nz] = self.n; let grid = |v: &dyn Fn(usize) -> f32| { let mut o = vec![0.0f32; g.len]; for k in 0..nz { for y in 0..ny { for x in 0..nx { o[g.at(x, y, k)] = v((k * ny + y) * nx + x); } } } o };
            // Each spot looks about for the hardest-worked material near it, so a wall is as thick all through as its worst face needs.
            let smooth = |want: &dyn Fn(usize) -> f32, sure: &dyn Fn(usize) -> f32, reach: f64| { let a = g.blur(grid(&|c| want(c).powi(6) * sure(c)), reach); let b = g.blur(grid(sure), reach); let mut o = vec![0.0f32; n]; for k in 0..nz { for y in 0..ny { for x in 0..nx { let q = g.at(x, y, k); o[(k * ny + y) * nx + x] = if b[q] > 0.0 { (a[q] / b[q]).powf(1.0 / 6.0) } else { 0.0 }; } } } o };
            if j.skin[1] > j.skin[0] { let r = ((j.skin[1] / j.h) as f64).clamp(1.0, 4.0); let next = smooth(&|c| skin[c] * felt[c] / j.limit, &|c| if solid[c] > 0.3 && ramp(j.pad[c]) < 0.5 { solid[c] } else { 0.0 }, r); for c in 0..n { let t = next[c].clamp(j.skin[0], j.skin[1]); skin[c] = skin[c] * 0.3 + t * 0.7; }
                if let Some(b) = j.wide { let s = self.squeeze((5.0 / j.h as f64).clamp(1.0, 8.0)); for c in 0..n { skin[c] = skin[c].max((b[c] * (j.spare * s[c] / (BOW * self.e as f32)).sqrt()).min(j.skin[1])); } } }
            if let Some(l) = law { let r = ((j.cell / j.h) as f64 * 0.35).clamp(1.0, 5.0); let next = smooth(&|c| { let s = core[c].max(0.02); let hard = l.peak * l.c * s.powf(l.n - 1.0) * felt[c]; wall[c] * (hard / j.limit) }, &|c| if j.there[c] > 0.3 && solid[c] < 0.7 { 1.0 - solid[c] } else { 0.0 }, r); for c in 0..n { let t = next[c].clamp(j.wall[0], j.wall[1]); wall[c] = wall[c] * 0.3 + t * 0.7; } }
        }
        for c in 0..n { if j.there[c] <= 0.0 { wall[c] = f32::NAN; skin[c] = f32::NAN; } } Ok((wall, skin))
    }
}
