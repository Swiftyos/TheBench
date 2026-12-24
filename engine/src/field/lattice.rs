//! Lattices: wavy walls and struts that fill a shape, and how stiff and how hard-worked each kind is.
use super::*;
use std::sync::OnceLock;

#[derive(Clone, Copy, PartialEq, Debug)] pub enum Kind { Gyroid, Primitive, Honeycomb, Cubic, Centred, Octet }
pub const KINDS: [Kind; 6] = [Kind::Gyroid, Kind::Primitive, Kind::Honeycomb, Kind::Cubic, Kind::Centred, Kind::Octet];
/// The formula behind a wavy wall, and which way it climbs. One cell is one unit long.
pub fn wave(kind: Kind, p: V3) -> (f64, V3) { let k = std::f64::consts::TAU; let ((sx, cx), (sy, cy), (sz, cz)) = ((p.x * k).sin_cos(), (p.y * k).sin_cos(), (p.z * k).sin_cos()); if kind == Kind::Gyroid { (sx * cy + sy * cz + sz * cx, v3(cx * cy - sz * sx, cy * cz - sx * sy, cz * cx - sy * sz) * k) } else { (cx + cy + cz, v3(-sx, -sy, -sz) * k) } }
/// True distance to a wavy wall: walk to the wall, slide along it until straight below where we started.
pub fn foot(kind: Kind, p: V3) -> f64 { walk(kind, p, p) }
pub(super) fn walk(kind: Kind, p: V3, from: V3) -> f64 { let mut q = from; let s = wave(kind, p).0; if wave(kind, q).1.norm() < 1e-3 { q = q + v3(3e-3, 2e-3, 1e-3); } for _ in 0..24 { let (f, g) = wave(kind, q); let l = g.dot(g).max(0.05); q = q - g * (f / l).clamp(-0.02, 0.02); let t = p - q; q = q + (t - g * (t.dot(g) / l)) * 0.6; } for _ in 0..3 { let (f, g) = wave(kind, q); q = q - g * (f / g.dot(g).max(0.05)); } (if wave(kind, q).0.abs() < 0.01 { (p - q).norm() } else { 9.0 }) * if s < 0.0 { -1.0 } else { 1.0 } } // 9 if it never got there
pub(super) const FINE: usize = 40;
/// One cell of true distances, worked out once and read many times.
pub(super) fn table(kind: Kind) -> &'static [f32] { static T: [OnceLock<Vec<f32>>; 2] = [OnceLock::new(), OnceLock::new()]; T[(kind == Kind::Primitive) as usize].get_or_init(|| { let f = |i: usize| i as f64 / FINE as f64; let mut v = Vec::with_capacity((FINE + 1).pow(3)); for k in 0..=FINE { for j in 0..=FINE { for i in 0..=FINE { v.push(if i == FINE { v[v.len() - FINE] } else { foot(kind, v3(f(i), f(j), f(k))) as f32 }); } } }
    // Halfway between two walls there is no telling which way to walk, and a few points wander off. They read much farther than their neighbours, so ask those again, starting a little to every side.
    let n = FINE + 1; let step = 1.0 / FINE as f32; for _ in 0..4 { let mut same = true; for q in 0..v.len() { let at = [q % n, q / n % n, q / n / n]; let far = [1, n, n * n].iter().zip(at).any(|(s, i)| (i > 0 && v[q].abs() > v[q - s].abs() + step * 1.05) || (i + 1 < n && v[q].abs() > v[q + s].abs() + step * 1.05)); if far { let p = v3(f(at[0]), f(at[1]), f(at[2])); for d in [V3::X, V3::Y, V3::Z] { for k in [-0.03, 0.03] { let w = walk(kind, p, p + d * k) as f32; if w.abs() < v[q].abs() - 1e-4 { v[q] = w; same = false; } } } } } if same { break; } } v }) }
/// Distance to a line between two points.
pub(super) fn rod(p: P3, a: P3, b: P3) -> f32 { let (ab, ap) = (sub(b, a), sub(p, a)); let q = go(ap, ab, -(dot(ab, ap) / dot(ab, ab)).clamp(0.0, 1.0)); dot(q, q).sqrt() }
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
