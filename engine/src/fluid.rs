//! A wind tunnel made of small cubes of air (lattice Boltzmann, D3Q19, two relaxation rates with a Smagorinsky eddy model).
//! The second rate keeps the walls half-way between cells however thin the air is (Ginzburg 2008). Air doesn't squash in slow wind, so the sums leave that out (He and Luo 1997).
//! The edges of the tunnel move as open air would round a thing with this much drag, lift and bulk, so they needn't be far away.
//! In fast wind the slow air next to a surface is far thinner than a cell. There the air slides along smooth surfaces and breaks away at sharp corners. It feels no rubbing where it slides, so that has to be added.
//! Good for blunt, sharp-edged and streamlined shapes. It does not see thin wings well: those go to `aero`. It can't tell when a round shape's wake will narrow on its own (the drag crisis).
use crate::math::V3;

/// Four numbers worked on at once.
#[cfg(target_arch = "wasm32")]
mod lanes {
    use core::arch::wasm32::*; use std::ops::*;
    #[derive(Clone, Copy)] pub struct L(v128);
    impl L { #[inline(always)] pub fn all(x: f32) -> L { L(f32x4_splat(x)) } #[inline(always)] pub unsafe fn get(p: *const f32) -> L { L(v128_load(p as *const v128)) } #[inline(always)] pub unsafe fn put(self, p: *mut f32) { v128_store(p as *mut v128, self.0) } #[inline(always)] pub fn root(self) -> L { L(f32x4_sqrt(self.0)) } }
    impl Add for L { type Output = L; #[inline(always)] fn add(self, o: L) -> L { L(f32x4_add(self.0, o.0)) } } impl Sub for L { type Output = L; #[inline(always)] fn sub(self, o: L) -> L { L(f32x4_sub(self.0, o.0)) } }
    impl Mul for L { type Output = L; #[inline(always)] fn mul(self, o: L) -> L { L(f32x4_mul(self.0, o.0)) } } impl Div for L { type Output = L; #[inline(always)] fn div(self, o: L) -> L { L(f32x4_div(self.0, o.0)) } }
}
#[cfg(target_arch = "aarch64")]
mod lanes {
    use core::arch::aarch64::*; use std::ops::*;
    #[derive(Clone, Copy)] pub struct L(float32x4_t);
    impl L { #[inline(always)] pub fn all(x: f32) -> L { unsafe { L(vdupq_n_f32(x)) } } #[inline(always)] pub unsafe fn get(p: *const f32) -> L { L(vld1q_f32(p)) } #[inline(always)] pub unsafe fn put(self, p: *mut f32) { vst1q_f32(p, self.0) } #[inline(always)] pub fn root(self) -> L { unsafe { L(vsqrtq_f32(self.0)) } } }
    impl Add for L { type Output = L; #[inline(always)] fn add(self, o: L) -> L { unsafe { L(vaddq_f32(self.0, o.0)) } } } impl Sub for L { type Output = L; #[inline(always)] fn sub(self, o: L) -> L { unsafe { L(vsubq_f32(self.0, o.0)) } } }
    impl Mul for L { type Output = L; #[inline(always)] fn mul(self, o: L) -> L { unsafe { L(vmulq_f32(self.0, o.0)) } } } impl Div for L { type Output = L; #[inline(always)] fn div(self, o: L) -> L { unsafe { L(vdivq_f32(self.0, o.0)) } } }
}
#[cfg(not(any(target_arch = "wasm32", target_arch = "aarch64")))]
mod lanes {
    use std::ops::*;
    #[derive(Clone, Copy)] pub struct L([f32; 4]);
    impl L { #[inline(always)] pub fn all(x: f32) -> L { L([x; 4]) } #[inline(always)] pub unsafe fn get(p: *const f32) -> L { L([*p, *p.add(1), *p.add(2), *p.add(3)]) } #[inline(always)] pub unsafe fn put(self, p: *mut f32) { for i in 0..4 { *p.add(i) = self.0[i]; } } #[inline(always)] pub fn root(self) -> L { L(self.0.map(f32::sqrt)) } }
    macro_rules! op { ($t:ident, $f:ident, $o:tt) => { impl $t for L { type Output = L; #[inline(always)] fn $f(self, b: L) -> L { let (a, b) = (self.0, b.0); L([a[0] $o b[0], a[1] $o b[1], a[2] $o b[2], a[3] $o b[3]]) } } } }
    op!(Add, add, +); op!(Sub, sub, -); op!(Mul, mul, *); op!(Div, div, /);
}
use lanes::L;

/// The nineteen ways air can hop: stay, six faces, twelve edges. Opposites sit next to each other.
pub const HOP: [[i32; 3]; 19] = [[0, 0, 0], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [1, 1, 0], [-1, -1, 0], [1, -1, 0], [-1, 1, 0], [1, 0, 1], [-1, 0, -1], [1, 0, -1], [-1, 0, 1], [0, 1, 1], [0, -1, -1], [0, 1, -1], [0, -1, 1]];
pub const W: [f32; 19] = [1.0 / 3.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0];
const fn back(i: usize) -> usize { if i == 0 { 0 } else if i % 2 == 1 { i + 1 } else { i - 1 } }
/// The same hop seen in a level mirror.
pub fn mirror(i: usize) -> usize { let h = HOP[i]; HOP.iter().position(|o| *o == [h[0], h[1], -h[2]]).unwrap_or(0) }

/// How much of its pressure the air keeps at each step in the last four cells of a row, where it leaves.
/// Held harder than this, the edge pushes back on the wake: at 0.9 a round bar's drag drops by 1.4%.
pub const EASED: [f32; 4] = [1.0, 1.0, 1.0, 0.997];

/// What the edges of the tunnel do.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Edge { /** Open air moving with the wind. */ Open, /** Wraps round, for flat slices. */ Wrap, /** A road moving with the wind. */ Road }

/// The open air round the tunnel, and what the shape does to it. From far off a thing looks like a spring of air, as strong as its drag, and a pair of opposite springs that push the wind round its bulk. If it lifts it leaves swirls too.
#[derive(Clone)] pub struct Around { speed: f32, sides: Edge, floor: Edge, /** How deep a slice of something that goes on for ever is. */ deep: f64, /** Its cells, its middle, how wide it is to the wind and how long. */ bulk: f64, mid: V3, wide: f64, long: f64, /** The push on it, evened out over the last few widths of wind. */ slow: V3 }
/// The parts of `Around` that another version of these sums needs.
pub struct Numbers { pub deep: f64, pub bulk: f64, pub mid: V3, pub wide: f64, pub slow: V3 }
impl Around {
    pub fn new(n: [usize; 3], solid: &[bool], speed: f32, sides: Edge, floor: Edge) -> Around {
        let deep = if floor == Edge::Wrap { n[2] } else if sides == Edge::Wrap { n[1] } else { 1 } as f64; let mut a = Around { speed, sides, floor, deep, bulk: 0.0, mid: V3::ZERO, wide: 0.0, long: 0.0, slow: V3::ZERO };
        let (mut first, mut last, mut front) = (usize::MAX, 0, 0); for z in 0..n[2] { for y in 0..n[1] { let mut any = false; for x in 0..n[0] { if solid[x + n[0] * (y + n[1] * z)] { any = true; a.bulk += 1.0; a.mid += V3 { x: x as f64, y: y as f64, z: z as f64 }; first = first.min(x); last = last.max(x); } } if any { front += 1; } } }
        if a.bulk > 0.0 { a.mid = a.mid * (1.0 / a.bulk); a.long = (last + 1 - first) as f64; a.wide = if a.flat() { front as f64 / deep } else { (front as f64).sqrt() }; a.slow.x = 0.5 * (speed as f64).powi(2) * front as f64; } a
    }
    /// Its own numbers, for the graphics version in `chip.rs`.
    pub fn numbers(&self) -> Numbers { Numbers { deep: self.deep, bulk: self.bulk, mid: self.mid, wide: self.wide, slow: self.slow } }
    fn flat(&self) -> bool { self.sides == Edge::Wrap || self.floor == Edge::Wrap }
    /// How freely air slides along it, 0 to 1: fully once the slow air at its far end (Blasius, 5 √(νx/u)) is thinner than a cell, and not at all from two cells.
    pub fn slides(&self, thick: f32) -> f32 { (2.0 - 5.0 * (thick as f64 * self.long / self.speed as f64).sqrt()).clamp(0.0, 1.0) as f32 }
    /// Takes in the push at this step. True when it's time to work out the edges afresh.
    pub fn feel(&mut self, force: V3, step: usize) -> bool { if self.bulk == 0.0 { return false; } self.slow += (force - self.slow) * (self.speed as f64 / self.wide / 5.0).min(1.0); step % 16 == 0 }
    /// What blows in from a cell outside.
    pub fn blows(&self, at: [i32; 3]) -> [f32; 19] { let u = self.speed as f64; let d = self.far(V3 { x: at[0] as f64, y: at[1] as f64, z: at[2] as f64 }); let d = d * (0.5 * u / d.norm().max(0.5 * u)); air(-3.0 * u * d.x, V3 { x: u + d.x, y: d.y, z: d.z }) }
    /// How much the shape changes the wind out at `p`.
    fn far(&self, p: V3) -> V3 {
        let (u, pi) = (self.speed as f64, std::f64::consts::PI); let mut o = V3::ZERO; if self.bulk == 0.0 || (self.sides == Edge::Wrap && self.floor == Edge::Wrap) { return o; }
        if self.flat() { // across the slice there's x and one other way, `h`
            let up = self.floor == Edge::Wrap; let mut one = |mid: V3, lift: f64| { let d = p - mid; let (x, h) = (d.x, if up { d.y } else { d.z }); let r2 = (x * x + h * h).max(1.0); let (m, twice, spin) = (self.slow.x / self.deep / u / (2.0 * pi), u * 2.0 * self.bulk / self.deep / (2.0 * pi), lift / self.deep / u / (2.0 * pi)); let a = m * x / r2 - twice * (x * x - h * h) / (r2 * r2) + spin * h / r2; let b = m * h / r2 - twice * 2.0 * x * h / (r2 * r2) - spin * x / r2; o += if up { V3 { x: a, y: b, z: 0.0 } } else { V3 { x: a, y: 0.0, z: b } }; };
            one(self.mid, if up { self.slow.y } else { self.slow.z }); if self.floor == Edge::Road { one(V3 { z: -1.0 - self.mid.z, ..self.mid }, -self.slow.z); } return o;
        }
        // Over a road there's a second one below it, upside down.
        for under in [false, true] { if under && self.floor != Edge::Road { break; }
            let mid = if under { V3 { z: -1.0 - self.mid.z, ..self.mid } } else { self.mid }; let f = if under { V3 { z: -self.slow.z, ..self.slow } } else { self.slow }; let d = p - mid; let r = d.norm().max(1.0); let r3 = r * r * r;
            let twice = u * 1.5 * self.bulk / (4.0 * pi); o += d * (f.x / u / (4.0 * pi) / r3 - 3.0 * twice * d.x / (r3 * r * r)); o.x += twice / r3;
            let s = (d.y * d.y + d.z * d.z).max(1.0); let g = (1.0 + d.x / r) / s; let k = -2.0 * (1.0 + d.x / r) / (s * s) - d.x / (r3 * s); let l = (f.y * d.y + f.z * d.z) / u / (4.0 * pi); o += V3 { x: l / r3, y: l * d.y * k + f.y / u / (4.0 * pi) * g, z: l * d.z * k + f.z / u / (4.0 * pi) * g }; }
        o
    }
}
/// Which way the surface faces beside each of these cells, smoothed over the steps between cells. Nought at a sharp corner, where it turns more than 46° within two cells or so: air can't follow it round, so it breaks away. Seen this way every edge of a box or a rod comes out sharper than that, and hardly a step on a smooth nose twelve cells wide does.
pub fn faces(n: [usize; 3], solid: &[bool], sides: Edge, floor: Edge, spots: &[[i32; 3]]) -> Vec<[f32; 3]> {
    let wrap = |mut p: [i32; 3]| { if sides == Edge::Wrap { p[1] = p[1].rem_euclid(n[1] as i32); } if floor == Edge::Wrap { p[2] = p[2].rem_euclid(n[2] as i32); } p }; let near = |far: i32| (0..343i32).map(|k| [k % 7 - 3, k / 7 % 7 - 3, k / 49 - 3]).filter(move |d| d[0] * d[0] + d[1] * d[1] + d[2] * d[2] <= far);
    let all: Vec<[f32; 3]> = spots.iter().map(|c| { let mut a = V3::ZERO; for d in near(12) { let p = wrap([c[0] + d[0], c[1] + d[1], c[2] + d[2]]); if d == [0; 3] || (0..3).any(|k| p[k] < 0 || p[k] >= n[k] as i32) || !solid[p[0] as usize + n[0] * (p[1] as usize + n[1] * p[2] as usize)] { continue; } a -= V3 { x: d[0] as f64, y: d[1] as f64, z: d[2] as f64 } * (1.0 / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) as f64); } let l = a.norm(); if l < 1e-6 { [0.0; 3] } else { [(a.x / l) as f32, (a.y / l) as f32, (a.z / l) as f32] } }).collect();
    let find: std::collections::HashMap<[i32; 3], usize> = spots.iter().enumerate().map(|(k, c)| (*c, k)).collect();
    spots.iter().zip(&all).map(|(c, a)| if near(6).all(|d| find.get(&wrap([c[0] + d[0], c[1] + d[1], c[2] + d[2]])).is_none_or(|o| { let b = all[*o]; a[0] * b[0] + a[1] * b[1] + a[2] * b[2] >= 0.7 })) { *a } else { [0.0; 3] }).collect()
}
/// How fast air slides along the surface beside a cell: the wind there, less the part that runs into the surface.
#[inline] pub fn slid(face: [f32; 3], slip: f32, v: impl Fn(usize) -> f32) -> [f32; 3] { if slip <= 0.0 || face == [0.0; 3] { return [0.0; 3]; } let mut u = [0f32; 3]; for (j, h) in HOP.iter().enumerate().skip(1) { let v = v(j); for a in 0..3 { u[a] += v * h[a] as f32; } } let out = u[0] * face[0] + u[1] * face[1] + u[2] * face[2]; std::array::from_fn(|a| slip * (u[a] - out * face[a])) }
/// What a sliding surface adds to the air that bounces off along hop `i`.
#[inline] pub fn shove(i: usize, slide: [f32; 3]) -> f32 { let h = HOP[i]; 6.0 * W[i] * (slide[0] * h[0] as f32 + slide[1] * h[1] as f32 + slide[2] * h[2] as f32) }
/// Adds the push on the shape from one bounce. The push of still air is left out: it's the same all round, and something standing on the road or against a side has none underneath.
#[inline] pub fn bump(fo: &mut [f64; 3], i: usize, v: f32, push: f32) { let h = HOP[i]; let v = 2.0 * v as f64 + push as f64; for a in 0..3 { fo[a] -= v * h[a] as f64; } }

/// Nineteen numbers per cell, stored hop by hop. Each block starts a little further along so they do not fight over the same bit of cache.
struct Air { v: Vec<f32>, s: usize, o: usize }
impl Air {
    fn new(n: usize, o: usize, fill: &[f32; 19]) -> Air { let s = n + 4096 - n % 4096 + 108; let mut v = vec![0.0; 19 * s + o]; for i in 0..19 { v[o + i * s..o + i * s + n].fill(fill[i]); } Air { v, s, o } }
    #[inline(always)] fn get(&self, i: usize, c: usize) -> f32 { self.v[self.o + i * self.s + c] }
    #[inline(always)] fn set(&mut self, i: usize, c: usize, x: f32) { self.v[self.o + i * self.s + c] = x }
    fn hop(&mut self, i: usize) -> &mut [f32] { &mut self.v[self.o + i * self.s..self.o + (i + 1) * self.s] }
}
pub struct Tunnel { pub nx: usize, pub ny: usize, pub nz: usize, sx: usize, sxy: usize, f: Air, g: Air, pub solid: Vec<bool>, links: Vec<(u32, u32, u8)>, cells: Vec<u32>, pub speed: f32, pub thick: f32, pub eddy: f32, pub sides: Edge, pub floor: Edge, pub steps: usize, /** Force on the shape this step, tunnel units. */ pub force: V3, around: Around, /** Which way the surface faces beside each cell that touches it, in the order of `links`. */ faces: Vec<[f32; 3]>, slip: f32, /** Cells round the outside, and what blows in from each. */ rim: Vec<(u32, [f32; 19])> }
impl Tunnel {
    /// `solid[x + nx * (y + ny * z)]` marks the shape. Wind blows along +x at `speed` cells a step; `thick` is the air's viscosity in the same units.
    pub fn new(nx: usize, ny: usize, nz: usize, solid: &[bool], speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge) -> Tunnel {
        let nx = nx.next_multiple_of(4); let (sx, sxy) = (nx + 2, (nx + 2) * (ny + 2)); let n = sxy * (nz + 2); let given = solid.len() / (ny * nz); let mut full = vec![false; nx * ny * nz]; for z in 0..nz { for y in 0..ny { for x in 0..given.min(nx) { full[x + nx * (y + ny * z)] = solid[x + given * (y + ny * z)]; } } }
        let rest = still(speed); let mut t = Tunnel { nx, ny, nz, sx, sxy, f: Air::new(n, 0, &rest), g: Air::new(n, 52, &rest), solid: vec![false; n], links: vec![], cells: vec![], speed, thick, eddy, sides, floor, steps: 0, force: V3::ZERO, around: Around::new([nx, ny, nz], &full, speed, sides, floor), faces: vec![], slip: 0.0, rim: vec![] };
        for z in 0..nz { for y in 0..ny { for x in 0..given.min(nx) { if solid[x + given * (y + ny * z)] { let c = t.at(x, y, z); t.solid[c] = true; t.cells.push(c as u32); } } } }
        // Air next to the shape bounces off it: each such hop writes the bounced air into the solid cell it would have come from.
        for z in 0..nz { for y in 0..ny { for x in 0..nx { let c = t.at(x, y, z); if t.solid[c] { continue; } for i in 1..19 { let from = t.hop(x, y, z, i); if t.solid[from] { t.links.push((c as u32, from as u32, i as u8)); } } } } }
        let mut spots: Vec<u32> = t.links.iter().map(|l| l.0).collect(); spots.dedup(); t.faces = faces([nx, ny, nz], &full, sides, floor, &spots.iter().map(|c| t.place(*c as usize)).collect::<Vec<_>>()); t.slip = t.around.slides(thick);
        for z in 0..nz + 2 { for y in 0..ny + 2 { for x in 0..nx + 1 { if x == 0 || (sides != Edge::Wrap && (y == 0 || y == ny + 1)) || (floor != Edge::Wrap && (z == 0 || z == nz + 1)) { t.rim.push(((x + t.sx * y + t.sxy * z) as u32, rest)); } } } }
        t.blow(); t
    }
    /// How the tunnel was laid out: the links, which way the surface faces beside each linked cell in turn, the solid cells, and the ones round the outside. For checking `chip.rs` against.
    pub fn laid(&self) -> (&[(u32, u32, u8)], &[[f32; 3]], &[u32], Vec<u32>) { (&self.links, &self.faces, &self.cells, self.rim.iter().map(|r| r.0).collect()) }
    /// Where a cell is, counted from the first one inside.
    fn place(&self, c: usize) -> [i32; 3] { [(c % self.sx) as i32 - 1, (c % self.sxy / self.sx) as i32 - 1, (c / self.sxy) as i32 - 1] }
    /// Works out afresh what blows in round the outside.
    fn blow(&mut self) { let mut rim = std::mem::take(&mut self.rim); for (c, f) in &mut rim { *f = self.around.blows(self.place(*c as usize)); } self.rim = rim; }
    #[inline] fn at(&self, x: usize, y: usize, z: usize) -> usize { x + 1 + self.sx * (y + 1) + self.sxy * (z + 1) }
    /// The cell that hop `i` comes from, wrapping where the tunnel wraps.
    fn hop(&self, x: usize, y: usize, z: usize, i: usize) -> usize { let h = HOP[i]; let mut p = [x as i32 - h[0], y as i32 - h[1], z as i32 - h[2]]; if self.sides == Edge::Wrap { p[1] = p[1].rem_euclid(self.ny as i32); } if self.floor == Edge::Wrap { p[2] = p[2].rem_euclid(self.nz as i32); } ((p[0] + 1) as usize) + self.sx * ((p[1] + 1) as usize) + self.sxy * ((p[2] + 1) as usize) }
    fn edges(&mut self) {
        let (sx, sxy, nx, ny, nz) = (self.sx, self.sxy, self.nx, self.ny, self.nz); let (sides, floor) = (self.sides, self.floor);
        for i in 0..19 {
            let rim = std::mem::take(&mut self.rim); let f = self.f.hop(i); for (c, v) in &rim { f[*c as usize] = v[i]; }
            for z in 0..nz + 2 { for y in 0..ny + 2 { let c = sx * y + sxy * z; f[c + nx + 1] = f[c + nx]; } }
            if sides == Edge::Wrap { for z in 0..nz + 2 { let (a, b) = (sxy * z, sx * (ny + 1) + sxy * z); for x in 0..sx { f[a + x] = f[b - sx + x]; f[b + x] = f[a + sx + x]; } } }
            if floor == Edge::Wrap { let top = sxy * (nz + 1); for c in 0..sxy { f[c] = f[top - sxy + c]; f[top + c] = f[sxy + c]; } }
            self.rim = rim;
        }
        // The ground slides along with the wind, as it does under a moving car, so it can't slow the air. It only turns it back up, like a mirror.
        if floor == Edge::Road { for i in 0..19 { if HOP[i][2] == 1 { for c in 0..sxy { let v = self.f.get(mirror(i), sxy + c); self.f.set(i, c, v); } } } }
    }
    pub fn step(&mut self) {
        let (mut last, mut k, mut slide) = (u32::MAX, 0, [0f32; 3]); let mut fo = [0f64; 3];
        for &(c, from, i) in &self.links { let c_ = c as usize; if c != last { last = c; slide = slid(self.faces[k], self.slip, |j| self.f.get(j, c_)); k += 1; } let i = i as usize; let v = self.f.get(back(i), c_); let push = shove(i, slide); self.f.set(i, from as usize, v + push); bump(&mut fo, i, v, push); }
        self.force = V3 { x: fo[0], y: fo[1], z: fo[2] }; if self.around.feel(self.force, self.steps) { self.blow(); }
        self.edges();
        let (sx, sxy, nx, ny, nz) = (self.sx as isize, self.sxy as isize, self.nx, self.ny, self.nz); let tau0 = L::all(3.0 * self.thick + 0.5); let eddy = stirred(self.thick, self.speed, self.eddy); let c18 = L::all(18.0 * std::f32::consts::SQRT_2 * eddy * eddy); let sure = resolved(self.thick, self.speed); let (share, rough) = (L::all(sure), L::all(1.0 - sure)); let (one, half, magic) = (L::all(1.0), L::all(0.5), L::all(3.0 / 16.0));
        let off: [isize; 19] = std::array::from_fn(|i| -(HOP[i][0] as isize) - HOP[i][1] as isize * sx - HOP[i][2] as isize * sxy);
        let (fp, gp) = (self.f.v.as_ptr(), self.g.v.as_mut_ptr()); let f: [*const f32; 19] = std::array::from_fn(|i| unsafe { fp.add(self.f.o + i * self.f.s) }); let g: [*mut f32; 19] = std::array::from_fn(|i| unsafe { gp.add(self.g.o + i * self.g.s) });
        let (k0, k1, k2) = (L::all(1.0 / 3.0), L::all(1.0 / 18.0), L::all(1.0 / 36.0)); let (c3, c45, c15, two) = (L::all(3.0), L::all(4.5), L::all(1.5), L::all(2.0));
        let eased = unsafe { L::get(EASED.as_ptr()) };
        for z in 0..nz { for y in 0..ny {
            let row = 1 + sx as usize * (y + 1) + sxy as usize * (z + 1); let mut x = 0;
            while x < nx {
                // Safe: every row has a spare cell at both ends and spare rows all round, and nx is a multiple of four.
                let q: [L; 19] = std::array::from_fn(|i| unsafe { L::get(f[i].offset((row + x) as isize + off[i])) });
                // Stored as the difference from still air, which keeps small forces from drowning in rounding. Opposite hops are worked out in pairs.
                let (s1, m1, s3, m3, s5, m5) = (q[1] + q[2], q[1] - q[2], q[3] + q[4], q[3] - q[4], q[5] + q[6], q[5] - q[6]); let (s7, m7, s9, m9, sb, mb) = (q[7] + q[8], q[7] - q[8], q[9] + q[10], q[9] - q[10], q[11] + q[12], q[11] - q[12]); let (sd, md, sf, mf, sh, mh) = (q[13] + q[14], q[13] - q[14], q[15] + q[16], q[15] - q[16], q[17] + q[18], q[17] - q[18]);
                // Where the wind leaves, its pressure is eased back to that of open air. With nothing to hold it, it drifts, a thing standing on the road takes that for lift, and the edges answer the lift.
                let dr = q[0] + s1 + s3 + s5 + s7 + s9 + sb + sd + sf + sh;
                let ux = m1 + m7 + m9 + mb + md; let uy = m3 + m7 - m9 + mf + mh; let uz = m5 + mb - md + mf - mh; let dr = if x + 4 == nx { dr * eased } else { dr }; let base = dr - c15 * (ux * ux + uy * uy + uz * uz);
                // Even and odd halves of the balanced state for each pair.
                let even = |w: L, cu: L| w * (base + c45 * cu * cu); let odd = |w: L, cu: L| w * (c3 * cu);
                let (xpy, xmy, xpz, xmz, ypz, ymz) = (ux + uy, ux - uy, ux + uz, ux - uz, uy + uz, uy - uz);
                let e = [even(k1, ux), even(k1, uy), even(k1, uz), even(k2, xpy), even(k2, xmy), even(k2, xpz), even(k2, xmz), even(k2, ypz), even(k2, ymz)]; let o = [odd(k1, ux), odd(k1, uy), odd(k1, uz), odd(k2, xpy), odd(k2, xmy), odd(k2, xpz), odd(k2, xmz), odd(k2, ypz), odd(k2, ymz)];
                let n = [s1 - two * e[0], s3 - two * e[1], s5 - two * e[2], s7 - two * e[3], s9 - two * e[4], sb - two * e[5], sd - two * e[6], sf - two * e[7], sh - two * e[8]];
                let (xy, xz, yz) = (n[3] - n[4], n[5] - n[6], n[7] - n[8]); let (a, b, c) = (n[3] + n[4], n[5] + n[6], n[7] + n[8]); let (xx, yy, zz) = (n[0] + a + b, n[1] + a + c, n[2] + b + c);
                // Ripples that carry no stress are dropped, which keeps thin air steady round odd shapes (Latt and Chopard 2006).
                // Air this slow hardly squeezes, so any squeezing is dropped as well. Left in, it bounced back almost whole at each step, and in a tight tunnel it grew until the sums broke.
                let third = (xx + yy + zz) * k0; let (xx, yy, zz) = (xx - third, yy - third, zz - third); let quart = half * half; let (axy, axz, ayz) = (two * xy, two * xz, two * yz); let (pxy, pxz, pyz) = (xx + yy, xx + zz, yy + zz); let m = [half * xx, half * yy, half * zz, quart * (pxy + axy), quart * (pxy - axy), quart * (pxz + axz), quart * (pxz - axz), quart * (pyz + ayz), quart * (pyz - ayz)];
                let mag = (xx * xx + yy * yy + zz * zz + two * (xy * xy + xz * xz + yz * yz)).root(); let tau = half * (tau0 + (tau0 * tau0 + c18 * mag).root()); let om = one / tau; let keep = one - om; let on = share * (one / (half + magic / (tau - half))) + rough;
                unsafe {
                    let at = row + x; (k0 * base).put(g[0].add(at));
                    macro_rules! pair { ($($k:tt)*) => { $( { let i = 1 + 2 * $k; let d = q[i] - q[i + 1]; let a = e[$k] + half * keep * m[$k]; let b = half * d - half * on * (d - two * o[$k]); (a + b).put(g[i].add(at)); (a - b).put(g[i + 1].add(at)); } )* } }
                    pair!(0 1 2 3 4 5 6 7 8);
                }
                x += 4;
            }
        } }
        for &c in &self.cells { for i in 0..19 { self.g.set(i, c as usize, 0.0); } }
        std::mem::swap(&mut self.f, &mut self.g); self.steps += 1;
    }
    /// Wind at a cell, in tunnel units.
    pub fn wind(&self, x: usize, y: usize, z: usize) -> V3 { let c = self.at(x, y, z); if self.solid[c] { return V3::ZERO; } let mut u = V3::ZERO; for i in 0..19 { let v = self.f.get(i, c) as f64; u += V3 { x: HOP[i][0] as f64, y: HOP[i][1] as f64, z: HOP[i][2] as f64 } * v; } u }
    /// Pressure at a cell as a share of the wind's own pressure (1 where it stops dead, below 0 where it sucks).
    pub fn push(&self, x: usize, y: usize, z: usize) -> f64 { let c = self.at(x, y, z); if self.solid[c] { return 0.0; } let r: f64 = (0..19).map(|i| self.f.get(i, c) as f64).sum(); r / 3.0 / (0.5 * (self.speed as f64).powi(2)) }
    /// Pressure of the air right against the shape.
    pub fn skin(&self) -> Vec<(usize, usize, usize, f64)> { let mut seen = std::collections::HashSet::new(); let mut o = vec![]; for &(c, _, _) in &self.links { if !seen.insert(c) { continue; } let c = c as usize; let (x, y, z) = (c % self.sx - 1, c % self.sxy / self.sx - 1, c / self.sxy - 1); o.push((x, y, z, self.push(x, y, z))); } o }
    /// Force turned into a drag number for this frontal area in cells.
    pub fn number(&self, area: f64) -> V3 { self.force * (1.0 / (0.5 * (self.speed as f64).powi(2) * area)) }
}
/// How far the grid can follow the air's own stickiness, 0 to 1. The second rate that puts walls in the right place is steady only where it can.
pub fn resolved(thick: f32, speed: f32) -> f32 { let mut t = thick / speed / 0.085; if t > 4.0 { return 1.0; } for _ in 0..4 { t *= t; } t / (t + 1.0) }
/// How strongly swirls too small for the grid stir the air. They always count where the grid can't follow the stickiness, or the air would shake itself to bits.
pub fn stirred(thick: f32, speed: f32, eddy: f32) -> f32 { eddy.max(0.12 * (1.0 - resolved(thick, speed))) }
/// Air in balance: moving along x, and moving any way with a little more or less pressed into it.
pub fn still(u: f32) -> [f32; 19] { air(0.0, V3 { x: u as f64, y: 0.0, z: 0.0 }) }
fn air(more: f64, u: V3) -> [f32; 19] { let v = u.dot(u); std::array::from_fn(|i| { let cu = HOP[i][0] as f64 * u.x + HOP[i][1] as f64 * u.y + HOP[i][2] as f64 * u.z; (W[i] as f64 * (more + 3.0 * cu + 4.5 * cu * cu - 1.5 * v)) as f32 }) }
