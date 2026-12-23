//! Shapes made of triangles: weight and balance, cutting into cubes, and whether a printer can make them.
use crate::math::*;

pub struct Mesh { pub v: Vec<V3>, pub t: Vec<[u32; 3]> }
/// A shape as cubes of side `h`; `on[x + nx * (y + ny * z)]`.
pub struct Cubes { pub nx: usize, pub ny: usize, pub nz: usize, pub h: f64, pub lo: V3, pub on: Vec<bool> }
#[derive(Clone, Copy, Debug, Default)]
pub struct Way { pub up: usize, pub tall: f64, pub foot: f64, pub prop: f64, pub hang: f64, pub cost: f64 }
/// The six ways up: which axis points at the sky.
pub fn ways() -> [M3; 6] { let r = |a: V3, d: f64| M3::turn(a, d); use std::f64::consts::{FRAC_PI_2 as Q, PI}; [M3::I, r(V3::X, PI), r(V3::X, Q), r(V3::X, -Q), r(V3::Y, Q), r(V3::Y, -Q)] }

impl Mesh {
    pub fn size(&self) -> (V3, V3) { let (mut a, mut b) = (v3(1e30, 1e30, 1e30), v3(-1e30, -1e30, -1e30)); for p in &self.v { a = v3(a.x.min(p.x), a.y.min(p.y), a.z.min(p.z)); b = v3(b.x.max(p.x), b.y.max(p.y), b.z.max(p.z)); } (a, b) }
    pub fn turned(&self, r: M3) -> Mesh { Mesh { v: self.v.iter().map(|p| r * *p).collect(), t: self.t.clone() } }
    pub fn area(&self) -> f64 { self.t.iter().map(|t| { let (a, b, c) = self.tri(t); (b - a).cross(c - a).norm() * 0.5 }).sum() }
    #[inline] fn tri(&self, t: &[u32; 3]) -> (V3, V3, V3) { (self.v[t[0] as usize], self.v[t[1] as usize], self.v[t[2] as usize]) }
    /// Volume, middle, and inertia about the middle for a density of one.
    pub fn bulk(&self) -> (f64, V3, M3) {
        let (mut vol, mut m, mut c) = (0.0, V3::ZERO, [[0.0f64; 3]; 3]); let o = self.v.first().copied().unwrap_or(V3::ZERO);
        for t in &self.t { let (a, b, d) = self.tri(t); let (a, b, d) = (a - o, b - o, d - o); let k = a.dot(b.cross(d)) / 6.0; vol += k; let s = a + b + d; m += s * (k / 4.0); for i in 0..3 { for j in 0..3 { c[i][j] += k / 20.0 * (a.at(i) * a.at(j) + b.at(i) * b.at(j) + d.at(i) * d.at(j) + s.at(i) * s.at(j)); } } }
        if vol.abs() < 1e-30 { return (0.0, o, M3::ZERO); }
        let g = m * (1.0 / vol); let mut k = [[0.0; 3]; 3]; for i in 0..3 { for j in 0..3 { k[i][j] = c[i][j] - vol * g.at(i) * g.at(j); } } let tr = k[0][0] + k[1][1] + k[2][2];
        (vol, g + o, M3(v3(tr - k[0][0], -k[0][1], -k[0][2]), v3(-k[1][0], tr - k[1][1], -k[1][2]), v3(-k[2][0], -k[2][1], tr - k[2][2])))
    }
    /// Cut into cubes by counting surfaces crossed on the way up each column. Overlapping pieces join up.
    pub fn cubes(&self, h: f64, pad: [usize; 6]) -> Cubes {
        let (lo, hi) = self.size(); let n = |a: f64, b: f64| (((b - a) / h) - 1e-6).ceil().max(1.0) as usize; let (ax, ay, az) = (n(lo.x, hi.x), n(lo.y, hi.y), n(lo.z, hi.z)); let (nx, ny, nz) = (ax + pad[0] + pad[1], ay + pad[2] + pad[3], az + pad[4] + pad[5]);
        // Sit the grid evenly over the shape.
        let mid = (lo + hi) * 0.5; let o = v3(mid.x - ax as f64 * h * 0.5 - pad[0] as f64 * h, mid.y - ay as f64 * h * 0.5 - pad[2] as f64 * h, mid.z - az as f64 * h * 0.5 - pad[4] as f64 * h);
        let mut cols: Vec<Vec<(f64, i32)>> = vec![vec![]; nx * ny]; let (ex, ey) = (h * 1.234e-5, h * 2.718e-5); // a hair off centre, so no column runs down an edge
        for t in &self.t {
            let (a, b, c) = self.tri(t); let d = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y); if d.abs() < 1e-18 * h.max(1.0) { continue; } let s = if d > 0.0 { 1 } else { -1 };
            let f = |v: f64, o: f64| (v - o) / h - 0.5; let x0 = f(a.x.min(b.x).min(c.x), o.x + ex).ceil().max(0.0) as usize; let x1 = f(a.x.max(b.x).max(c.x), o.x + ex).floor().min(nx as f64 - 1.0); let y0 = f(a.y.min(b.y).min(c.y), o.y + ey).ceil().max(0.0) as usize; let y1 = f(a.y.max(b.y).max(c.y), o.y + ey).floor().min(ny as f64 - 1.0); if x1 < 0.0 || y1 < 0.0 { continue; }
            for iy in y0..=y1 as usize { for ix in x0..=x1 as usize { let (x, y) = (o.x + (ix as f64 + 0.5) * h + ex, o.y + (iy as f64 + 0.5) * h + ey); let u = ((x - a.x) * (c.y - a.y) - (c.x - a.x) * (y - a.y)) / d; let v = ((b.x - a.x) * (y - a.y) - (x - a.x) * (b.y - a.y)) / d; if u < 0.0 || v < 0.0 || u + v > 1.0 { continue; } cols[ix + nx * iy].push((a.z + (b.z - a.z) * u + (c.z - a.z) * v, s)); } }
        }
        let mut on = vec![false; nx * ny * nz];
        for iy in 0..ny { for ix in 0..nx { let c = &mut cols[ix + nx * iy]; c.sort_by(|a, b| a.0.total_cmp(&b.0)); let (mut k, mut w) = (0, 0); for iz in 0..nz { let z = o.z + (iz as f64 + 0.5) * h; while k < c.len() && c[k].0 <= z { w -= c[k].1; k += 1; } on[ix + nx * (iy + ny * iz)] = w > 0; } } }
        Cubes { nx, ny, nz, h, lo: o, on }
    }
    /// How this shape prints each way up. `span` is the widest gap a printer can bridge.
    pub fn print(&self, h: f64, span: f64) -> Vec<Way> {
        ways().iter().enumerate().map(|(up, r)| { let c = self.turned(*r).cubes(h, [0; 6]); let (prop, hang) = c.props(span); let foot = (0..c.nx * c.ny).filter(|&i| c.on[i]).count() as f64 * h * h; let tall = c.nz as f64 * h; let vol = c.on.iter().filter(|x| **x).count() as f64 * h.powi(3); let slim = (tall * tall / foot.max(h * h)).sqrt();
            Way { up, tall, foot, prop, hang, cost: prop / vol.max(h.powi(3)) * 2.0 + slim * 0.12 + tall / (tall + 200.0) * 0.5 } }).collect()
    }
    /// Thinnest wall: rays shot straight in from the middle of the biggest faces. Returns thickness and where.
    pub fn thinnest(&self, tries: usize) -> (f64, V3) {
        let mut ix: Vec<usize> = (0..self.t.len()).collect(); let ar: Vec<f64> = self.t.iter().map(|t| { let (a, b, c) = self.tri(t); (b - a).cross(c - a).norm() }).collect(); ix.sort_by(|&a, &b| ar[b].total_cmp(&ar[a])); let mut best = (1e30, V3::ZERO);
        for &i in ix.iter().take(tries) { let (a, b, c) = self.tri(&self.t[i]); let n = (b - a).cross(c - a).unit(); if n.norm() < 0.5 { continue; } let o = (a + b + c) * (1.0 / 3.0) - n * 1e-6;
            let mut near = 1e30f64; for t in &self.t { let (p, q, r) = self.tri(t); let (e1, e2) = (q - p, r - p); let d = -n; let h = d.cross(e2); let det = e1.dot(h); if det.abs() < 1e-14 { continue; } let k = 1.0 / det; let s = o - p; let u = k * s.dot(h); if u < 0.0 || u > 1.0 { continue; } let q2 = s.cross(e1); let v = k * d.dot(q2); if v < 0.0 || u + v > 1.0 { continue; } let w = k * e2.dot(q2); if w > 1e-5 && w < near { near = w; } } if near < best.0 { best = (near, o); } }
        best
    }
}
impl Cubes {
    pub fn count(&self) -> usize { self.on.iter().filter(|x| **x).count() }
    /// Volume of support a printer has to add, and how much of the underside hangs in the air. Slopes of 45 degrees and short bridges need none.
    pub fn props(&self, span: f64) -> (f64, f64) {
        let (nx, ny) = (self.nx as i32, self.ny as i32); let at = |x: i32, y: i32, z: usize| x >= 0 && y >= 0 && x < nx && y < ny && self.on[(x + nx * (y + ny * z as i32)) as usize]; let reach = (span / self.h) as i32; let (mut prop, mut hang) = (0usize, 0usize);
        for z in 1..self.nz { let held: Vec<bool> = (0..nx * ny).map(|i| { let (x, y) = (i % nx, i / nx); at(x, y, z) && (-1..=1).any(|a| (-1..=1).any(|b| at(x + a, y + b, z - 1))) }).collect(); let ok = |x: i32, y: i32| x >= 0 && y >= 0 && x < nx && y < ny && held[(x + nx * y) as usize];
            for y in 0..ny { for x in 0..nx { if !at(x, y, z) || held[(x + nx * y) as usize] { continue; }
                let side = |dx: i32, dy: i32| (1..=reach).take_while(|k| at(x + dx * k, y + dy * k, z)).find(|k| ok(x + dx * k, y + dy * k)); let near = |a: Option<i32>, b: Option<i32>| matches!((a, b), (Some(p), Some(q)) if p + q <= reach); let (l, r, f, b) = (side(-1, 0), side(1, 0), side(0, -1), side(0, 1)); if near(l, r) || near(f, b) { continue; }
                hang += 1; let mut k = z as i32 - 1; while k >= 0 && !at(x, y, k as usize) { prop += 1; k -= 1; } } } }
        (prop as f64 * self.h.powi(3), hang as f64 * self.h * self.h)
    }
}
/// A block and a tube, for tests.
pub fn block(a: V3, b: V3) -> Mesh { let v = (0..8).map(|i| v3(if i & 1 == 0 { a.x } else { b.x }, if i & 2 == 0 { a.y } else { b.y }, if i & 4 == 0 { a.z } else { b.z })).collect(); Mesh { v, t: vec![[0, 2, 1], [1, 2, 3], [4, 5, 6], [5, 7, 6], [0, 1, 4], [1, 5, 4], [2, 6, 3], [3, 6, 7], [0, 4, 2], [2, 4, 6], [1, 3, 5], [3, 7, 5]] } }
pub fn drum(r: f64, h: f64, n: usize) -> Mesh { let mut v = vec![V3::ZERO, V3::Z * h]; for i in 0..n { let a = std::f64::consts::TAU * i as f64 / n as f64; v.push(v3(r * a.cos(), r * a.sin(), 0.0)); v.push(v3(r * a.cos(), r * a.sin(), h)); } let mut t = vec![]; for i in 0..n as u32 { let (a, b) = (2 + 2 * i, 2 + 2 * ((i + 1) % n as u32)); t.push([0, b, a]); t.push([1, a + 1, b + 1]); t.push([a, b, b + 1]); t.push([a, b + 1, a + 1]); } Mesh { v, t } }
