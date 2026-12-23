//! A wind tunnel made of small cubes of air (lattice Boltzmann, D3Q19, single relaxation with a Smagorinsky eddy model).
//! Good for blunt and sharp-edged shapes. It does not see thin wings well: those go to `aero`.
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
const W: [f32; 19] = [1.0 / 3.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 18.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0, 1.0 / 36.0];
const fn back(i: usize) -> usize { if i == 0 { 0 } else if i % 2 == 1 { i + 1 } else { i - 1 } }

/// What the edges of the tunnel do.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Edge { /** Open air moving with the wind. */ Open, /** Wraps round, for flat slices. */ Wrap, /** A road moving with the wind. */ Road }

/// Nineteen numbers per cell, stored hop by hop. Each block starts a little further along so they do not fight over the same bit of cache.
struct Air { v: Vec<f32>, s: usize, o: usize }
impl Air {
    fn new(n: usize, o: usize, fill: &[f32; 19]) -> Air { let s = n + 4096 - n % 4096 + 108; let mut v = vec![0.0; 19 * s + o]; for i in 0..19 { v[o + i * s..o + i * s + n].fill(fill[i]); } Air { v, s, o } }
    #[inline(always)] fn get(&self, i: usize, c: usize) -> f32 { self.v[self.o + i * self.s + c] }
    #[inline(always)] fn set(&mut self, i: usize, c: usize, x: f32) { self.v[self.o + i * self.s + c] = x }
    fn hop(&mut self, i: usize) -> &mut [f32] { &mut self.v[self.o + i * self.s..self.o + (i + 1) * self.s] }
}
pub struct Tunnel { pub nx: usize, pub ny: usize, pub nz: usize, sx: usize, sxy: usize, f: Air, g: Air, pub solid: Vec<bool>, links: Vec<(u32, u32, u8)>, cells: Vec<u32>, pub speed: f32, pub thick: f32, pub eddy: f32, pub sides: Edge, pub floor: Edge, pub steps: usize, /** Force on the shape this step, tunnel units. */ pub force: V3 }
impl Tunnel {
    /// `solid[x + nx * (y + ny * z)]` marks the shape. Wind blows along +x at `speed` cells a step; `thick` is the air's viscosity in the same units.
    pub fn new(nx: usize, ny: usize, nz: usize, solid: &[bool], speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge) -> Tunnel {
        let nx = nx.next_multiple_of(4); let (sx, sxy) = (nx + 2, (nx + 2) * (ny + 2)); let n = sxy * (nz + 2); let given = solid.len() / (ny * nz);
        let rest = still(speed); let mut t = Tunnel { nx, ny, nz, sx, sxy, f: Air::new(n, 0, &rest), g: Air::new(n, 52, &rest), solid: vec![false; n], links: vec![], cells: vec![], speed, thick, eddy, sides, floor, steps: 0, force: V3::ZERO };
        for z in 0..nz { for y in 0..ny { for x in 0..given.min(nx) { if solid[x + given * (y + ny * z)] { let c = t.at(x, y, z); t.solid[c] = true; t.cells.push(c as u32); } } } }
        // Air next to the shape bounces off it: each such hop writes the bounced air into the solid cell it would have come from.
        for z in 0..nz { for y in 0..ny { for x in 0..nx { let c = t.at(x, y, z); if t.solid[c] { continue; } for i in 1..19 { let from = t.hop(x, y, z, i); if t.solid[from] { t.links.push((c as u32, from as u32, i as u8)); } } } } }
        t
    }
    #[inline] fn at(&self, x: usize, y: usize, z: usize) -> usize { x + 1 + self.sx * (y + 1) + self.sxy * (z + 1) }
    /// The cell that hop `i` comes from, wrapping where the tunnel wraps.
    fn hop(&self, x: usize, y: usize, z: usize, i: usize) -> usize { let h = HOP[i]; let mut p = [x as i32 - h[0], y as i32 - h[1], z as i32 - h[2]]; if self.sides == Edge::Wrap { p[1] = p[1].rem_euclid(self.ny as i32); } if self.floor == Edge::Wrap { p[2] = p[2].rem_euclid(self.nz as i32); } ((p[0] + 1) as usize) + self.sx * ((p[1] + 1) as usize) + self.sxy * ((p[2] + 1) as usize) }
    fn edges(&mut self) {
        let (sx, sxy, nx, ny, nz) = (self.sx, self.sxy, self.nx, self.ny, self.nz); let rest = still(self.speed); let (sides, floor) = (self.sides, self.floor); let u = self.speed;
        for i in 0..19 {
            let f = self.f.hop(i); let r = rest[i];
            for z in 0..nz + 2 { for y in 0..ny + 2 { let c = sx * y + sxy * z; f[c] = r; f[c + nx + 1] = f[c + nx]; } }
            for z in 0..nz + 2 { let (a, b) = (sxy * z, sx * (ny + 1) + sxy * z); if sides == Edge::Wrap { for x in 0..sx { f[a + x] = f[b - sx + x]; f[b + x] = f[a + sx + x]; } } else { f[a..a + sx].fill(r); f[b..b + sx].fill(r); } }
            let top = sxy * (nz + 1); if floor == Edge::Wrap { for c in 0..sxy { f[c] = f[top - sxy + c]; f[top + c] = f[sxy + c]; } } else { f[..sxy].fill(r); f[top..top + sxy].fill(r); }
        }
        if floor == Edge::Road { // the ground slides along with the wind, as it does under a moving car
            for i in 1..19 { let h = HOP[i]; if h[2] != 1 { continue; } let b = back(i); let push = 6.0 * W[i] * u * h[0] as f32; for y in 0..ny { for x in 0..nx { let c = self.at(x, y, 0); let to = (c as i32 - h[0] - h[1] * sx as i32 - sxy as i32) as usize; let v = self.f.get(b, c); self.f.set(i, to, v + push); } } }
        }
    }
    pub fn step(&mut self) {
        let mut fo = [0f64; 3]; for &(c, from, i) in &self.links { let i = i as usize; let b = back(i); let v = self.f.get(b, c as usize); self.f.set(i, from as usize, v); let h = HOP[b]; let v = 2.0 * (v as f64 + W[i] as f64); for k in 0..3 { fo[k] += v * h[k] as f64; } } self.force = V3 { x: fo[0], y: fo[1], z: fo[2] };
        self.edges();
        let (sx, sxy, nx, ny, nz) = (self.sx as isize, self.sxy as isize, self.nx, self.ny, self.nz); let tau0 = L::all(3.0 * self.thick + 0.5); let c18 = L::all(18.0 * std::f32::consts::SQRT_2 * self.eddy * self.eddy); let (one, half) = (L::all(1.0), L::all(0.5));
        let off: [isize; 19] = std::array::from_fn(|i| -(HOP[i][0] as isize) - HOP[i][1] as isize * sx - HOP[i][2] as isize * sxy);
        let (fp, gp) = (self.f.v.as_ptr(), self.g.v.as_mut_ptr()); let f: [*const f32; 19] = std::array::from_fn(|i| unsafe { fp.add(self.f.o + i * self.f.s) }); let g: [*mut f32; 19] = std::array::from_fn(|i| unsafe { gp.add(self.g.o + i * self.g.s) });
        let (k0, k1, k2) = (L::all(1.0 / 3.0), L::all(1.0 / 18.0), L::all(1.0 / 36.0)); let (c3, c45, c15, two) = (L::all(3.0), L::all(4.5), L::all(1.5), L::all(2.0));
        for z in 0..nz { for y in 0..ny {
            let row = 1 + sx as usize * (y + 1) + sxy as usize * (z + 1); let mut x = 0;
            while x < nx {
                // Safe: every row has a spare cell at both ends and spare rows all round, and nx is a multiple of four.
                let q: [L; 19] = std::array::from_fn(|i| unsafe { L::get(f[i].offset((row + x) as isize + off[i])) });
                // Stored as the difference from still air, which keeps small forces from drowning in rounding. Opposite hops are worked out in pairs.
                let (s1, m1, s3, m3, s5, m5) = (q[1] + q[2], q[1] - q[2], q[3] + q[4], q[3] - q[4], q[5] + q[6], q[5] - q[6]); let (s7, m7, s9, m9, sb, mb) = (q[7] + q[8], q[7] - q[8], q[9] + q[10], q[9] - q[10], q[11] + q[12], q[11] - q[12]); let (sd, md, sf, mf, sh, mh) = (q[13] + q[14], q[13] - q[14], q[15] + q[16], q[15] - q[16], q[17] + q[18], q[17] - q[18]);
                let dr = q[0] + s1 + s3 + s5 + s7 + s9 + sb + sd + sf + sh; let rho = one + dr; let inv = one / rho;
                let ux = (m1 + m7 + m9 + mb + md) * inv; let uy = (m3 + m7 - m9 + mf + mh) * inv; let uz = (m5 + mb - md + mf - mh) * inv; let base = dr - rho * (c15 * (ux * ux + uy * uy + uz * uz));
                // Even and odd halves of the balanced state for each pair.
                let even = |w: L, cu: L| w * (base + rho * (c45 * cu * cu)); let odd = |w: L, cu: L| w * (rho * (c3 * cu));
                let (xpy, xmy, xpz, xmz, ypz, ymz) = (ux + uy, ux - uy, ux + uz, ux - uz, uy + uz, uy - uz);
                let e = [even(k1, ux), even(k1, uy), even(k1, uz), even(k2, xpy), even(k2, xmy), even(k2, xpz), even(k2, xmz), even(k2, ypz), even(k2, ymz)]; let o = [odd(k1, ux), odd(k1, uy), odd(k1, uz), odd(k2, xpy), odd(k2, xmy), odd(k2, xpz), odd(k2, xmz), odd(k2, ypz), odd(k2, ymz)];
                let n = [s1 - two * e[0], s3 - two * e[1], s5 - two * e[2], s7 - two * e[3], s9 - two * e[4], sb - two * e[5], sd - two * e[6], sf - two * e[7], sh - two * e[8]];
                let (xy, xz, yz) = (n[3] - n[4], n[5] - n[6], n[7] - n[8]); let (a, b, c) = (n[3] + n[4], n[5] + n[6], n[7] + n[8]); let (xx, yy, zz) = (n[0] + a + b, n[1] + a + c, n[2] + b + c);
                let mag = (xx * xx + yy * yy + zz * zz + two * (xy * xy + xz * xz + yz * yz)).root(); let tau = half * (tau0 + (tau0 * tau0 + c18 * mag * inv).root()); let om = one / tau; let keep = one - om;
                unsafe {
                    let at = row + x; (q[0] * keep + om * (k0 * base)).put(g[0].add(at));
                    macro_rules! pair { ($($k:tt)*) => { $( { let i = 1 + 2 * $k; let (p, m) = (om * e[$k], om * o[$k]); (q[i] * keep + p + m).put(g[i].add(at)); (q[i + 1] * keep + p - m).put(g[i + 1].add(at)); } )* } }
                    pair!(0 1 2 3 4 5 6 7 8);
                }
                x += 4;
            }
        } }
        for &c in &self.cells { for i in 0..19 { self.g.set(i, c as usize, 0.0); } }
        std::mem::swap(&mut self.f, &mut self.g); self.steps += 1;
    }
    /// Wind at a cell, in tunnel units.
    pub fn wind(&self, x: usize, y: usize, z: usize) -> V3 { let c = self.at(x, y, z); if self.solid[c] { return V3::ZERO; } let (mut r, mut u) = (1.0f64, V3::ZERO); for i in 0..19 { let v = self.f.get(i, c) as f64; r += v; u += V3 { x: HOP[i][0] as f64, y: HOP[i][1] as f64, z: HOP[i][2] as f64 } * v; } u * (1.0 / r) }
    /// Pressure at a cell as a share of the wind's own pressure (1 where it stops dead, below 0 where it sucks).
    pub fn push(&self, x: usize, y: usize, z: usize) -> f64 { let c = self.at(x, y, z); if self.solid[c] { return 0.0; } let r: f64 = (0..19).map(|i| self.f.get(i, c) as f64).sum(); r / 3.0 / (0.5 * (self.speed as f64).powi(2)) }
    /// Pressure of the air right against the shape.
    pub fn skin(&self) -> Vec<(usize, usize, usize, f64)> { let mut seen = std::collections::HashSet::new(); let mut o = vec![]; for &(c, _, _) in &self.links { if !seen.insert(c) { continue; } let c = c as usize; let (x, y, z) = (c % self.sx - 1, c % self.sxy / self.sx - 1, c / self.sxy - 1); o.push((x, y, z, self.push(x, y, z))); } o }
    /// Force turned into a drag number for this frontal area in cells.
    pub fn number(&self, area: f64) -> V3 { self.force * (1.0 / (0.5 * (self.speed as f64).powi(2) * area)) }
}
/// Air in balance, moving along x.
fn still(u: f32) -> [f32; 19] { std::array::from_fn(|i| { let cu = HOP[i][0] as f32 * u; W[i] * (3.0 * cu + 4.5 * cu * cu - 1.5 * u * u) }) }
