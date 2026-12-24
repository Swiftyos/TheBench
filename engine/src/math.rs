//! Small vector maths. SI units everywhere, z is up.
use std::{cmp::Ordering, ops::*};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct V3 { pub x: f64, pub y: f64, pub z: f64 }
pub const fn v3(x: f64, y: f64, z: f64) -> V3 { V3 { x, y, z } }
impl V3 {
    pub const ZERO: V3 = v3(0.0, 0.0, 0.0);
    pub const X: V3 = v3(1.0, 0.0, 0.0);
    pub const Y: V3 = v3(0.0, 1.0, 0.0);
    pub const Z: V3 = v3(0.0, 0.0, 1.0);
    #[inline] pub fn dot(self, o: V3) -> f64 { self.x * o.x + self.y * o.y + self.z * o.z }
    #[inline] pub fn cross(self, o: V3) -> V3 { v3(self.y * o.z - self.z * o.y, self.z * o.x - self.x * o.z, self.x * o.y - self.y * o.x) }
    #[inline] pub fn norm(self) -> f64 { self.dot(self).sqrt() }
    pub fn unit(self) -> V3 { let n = self.norm(); if n > 1e-12 { self * (1.0 / n) } else { V3::ZERO } }
    pub fn abs(self) -> V3 { v3(self.x.abs(), self.y.abs(), self.z.abs()) }
    pub fn at(self, i: usize) -> f64 { match i { 0 => self.x, 1 => self.y, _ => self.z } }
    pub fn axis(i: usize) -> V3 { match i { 0 => V3::X, 1 => V3::Y, _ => V3::Z } }
    pub fn from(s: &[f64]) -> V3 { v3(s[0], s[1], s[2]) }
    /// Any unit vector square to this one.
    pub fn side(self) -> V3 { let a = if self.x.abs() < 0.7 { V3::X } else { V3::Y }; self.cross(a).unit() }
}
impl Add for V3 { type Output = V3; #[inline] fn add(self, o: V3) -> V3 { v3(self.x + o.x, self.y + o.y, self.z + o.z) } }
impl Sub for V3 { type Output = V3; #[inline] fn sub(self, o: V3) -> V3 { v3(self.x - o.x, self.y - o.y, self.z - o.z) } }
impl Neg for V3 { type Output = V3; #[inline] fn neg(self) -> V3 { v3(-self.x, -self.y, -self.z) } }
impl Mul<f64> for V3 { type Output = V3; #[inline] fn mul(self, k: f64) -> V3 { v3(self.x * k, self.y * k, self.z * k) } }
impl AddAssign for V3 { #[inline] fn add_assign(&mut self, o: V3) { *self = *self + o } }
impl SubAssign for V3 { #[inline] fn sub_assign(&mut self, o: V3) { *self = *self - o } }

/// Rows of a 3x3 matrix.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct M3(pub V3, pub V3, pub V3);
impl Default for M3 { fn default() -> Self { M3::I } }
impl M3 {
    pub const I: M3 = M3(V3::X, V3::Y, V3::Z);
    pub const ZERO: M3 = M3(V3::ZERO, V3::ZERO, V3::ZERO);
    pub fn diag(x: f64, y: f64, z: f64) -> M3 { M3(v3(x, 0.0, 0.0), v3(0.0, y, 0.0), v3(0.0, 0.0, z)) }
    pub fn from(s: &[f64]) -> M3 { M3(V3::from(&s[0..]), V3::from(&s[3..]), V3::from(&s[6..])) }
    #[inline] pub fn t(self) -> M3 { M3(v3(self.0.x, self.1.x, self.2.x), v3(self.0.y, self.1.y, self.2.y), v3(self.0.z, self.1.z, self.2.z)) }
    #[inline] pub fn col(self, i: usize) -> V3 { v3(self.0.at(i), self.1.at(i), self.2.at(i)) }
    /// Transpose times vector: world to body.
    #[inline] pub fn inv(self, v: V3) -> V3 { self.0 * v.x + self.1 * v.y + self.2 * v.z }
    /// Rotation by angle `a` about unit axis `u`.
    pub fn turn(u: V3, a: f64) -> M3 {
        let (s, c) = a.sin_cos(); let k = 1.0 - c;
        M3(v3(c + u.x * u.x * k, u.x * u.y * k - u.z * s, u.x * u.z * k + u.y * s),
           v3(u.y * u.x * k + u.z * s, c + u.y * u.y * k, u.y * u.z * k - u.x * s),
           v3(u.z * u.x * k - u.y * s, u.z * u.y * k + u.x * s, c + u.z * u.z * k))
    }
}
impl Mul<V3> for M3 { type Output = V3; #[inline] fn mul(self, v: V3) -> V3 { v3(self.0.dot(v), self.1.dot(v), self.2.dot(v)) } }
impl Mul<M3> for M3 { type Output = M3; #[inline] fn mul(self, o: M3) -> M3 { let t = o.t(); M3(v3(self.0.dot(t.0), self.0.dot(t.1), self.0.dot(t.2)), v3(self.1.dot(t.0), self.1.dot(t.1), self.1.dot(t.2)), v3(self.2.dot(t.0), self.2.dot(t.1), self.2.dot(t.2))) } }
impl Mul<f64> for M3 { type Output = M3; fn mul(self, k: f64) -> M3 { M3(self.0 * k, self.1 * k, self.2 * k) } }
impl Add for M3 { type Output = M3; fn add(self, o: M3) -> M3 { M3(self.0 + o.0, self.1 + o.1, self.2 + o.2) } }

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Quat { pub w: f64, pub x: f64, pub y: f64, pub z: f64 }
impl Quat {
    pub const I: Quat = Quat { w: 1.0, x: 0.0, y: 0.0, z: 0.0 };
    pub fn from(s: &[f64]) -> Quat { Quat { w: s[0], x: s[1], y: s[2], z: s[3] }.unit() }
    pub fn unit(self) -> Quat { let n = (self.w * self.w + self.x * self.x + self.y * self.y + self.z * self.z).sqrt(); if n < 1e-12 { Quat::I } else { Quat { w: self.w / n, x: self.x / n, y: self.y / n, z: self.z / n } } }
    pub fn mul(self, o: Quat) -> Quat {
        Quat { w: self.w * o.w - self.x * o.x - self.y * o.y - self.z * o.z, x: self.w * o.x + self.x * o.w + self.y * o.z - self.z * o.y,
               y: self.w * o.y - self.x * o.z + self.y * o.w + self.z * o.x, z: self.w * o.z + self.x * o.y - self.y * o.x + self.z * o.w }
    }
    pub fn mat(self) -> M3 {
        let Quat { w, x, y, z } = self;
        M3(v3(1.0 - 2.0 * (y * y + z * z), 2.0 * (x * y - w * z), 2.0 * (x * z + w * y)),
           v3(2.0 * (x * y + w * z), 1.0 - 2.0 * (x * x + z * z), 2.0 * (y * z - w * x)),
           v3(2.0 * (x * z - w * y), 2.0 * (y * z + w * x), 1.0 - 2.0 * (x * x + y * y)))
    }
    /// Turn by world-frame spin `w` for `dt`.
    pub fn spun(self, w: V3, dt: f64) -> Quat {
        let a = w.norm() * dt;
        let u = if a > 1e-9 { w.unit() * (a * 0.5).sin() } else { w * (dt * 0.5) };
        Quat { w: (a * 0.5).cos(), x: u.x, y: u.y, z: u.z }.mul(self).unit()
    }
    pub fn of(m: M3) -> Quat {
        let t = m.0.x + m.1.y + m.2.z;
        let q = if t > 0.0 { let s = (t + 1.0).sqrt() * 2.0; Quat { w: 0.25 * s, x: (m.2.y - m.1.z) / s, y: (m.0.z - m.2.x) / s, z: (m.1.x - m.0.y) / s } }
        else if m.0.x > m.1.y && m.0.x > m.2.z { let s = (1.0 + m.0.x - m.1.y - m.2.z).sqrt() * 2.0; Quat { w: (m.2.y - m.1.z) / s, x: 0.25 * s, y: (m.0.y + m.1.x) / s, z: (m.0.z + m.2.x) / s } }
        else if m.1.y > m.2.z { let s = (1.0 + m.1.y - m.0.x - m.2.z).sqrt() * 2.0; Quat { w: (m.0.z - m.2.x) / s, x: (m.0.y + m.1.x) / s, y: 0.25 * s, z: (m.1.z + m.2.y) / s } }
        else { let s = (1.0 + m.2.z - m.0.x - m.1.y).sqrt() * 2.0; Quat { w: (m.1.x - m.0.y) / s, x: (m.0.z + m.2.x) / s, y: (m.1.z + m.2.y) / s, z: 0.25 * s } };
        q.unit()
    }
}

/// Repeatable random numbers.
#[derive(Clone)]
pub struct Rng(pub u64);
impl Rng {
    pub fn new(seed: u64) -> Rng { Rng(seed.wrapping_mul(0x9E3779B97F4A7C15) ^ 0xD1B54A32D192ED03) }
    pub fn next(&mut self) -> u64 { self.0 = self.0.wrapping_add(0x9E3779B97F4A7C15); let mut z = self.0; z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9); z = (z ^ (z >> 27)).wrapping_mul(0x94D049BB133111EB); z ^ (z >> 31) }
    pub fn uni(&mut self) -> f64 { (self.next() >> 11) as f64 / (1u64 << 53) as f64 }
    pub fn normal(&mut self) -> f64 { let (u, v) = (self.uni().max(1e-300), self.uni()); (-2.0 * u.ln()).sqrt() * (std::f64::consts::TAU * v).cos() }
}

/// Puts a list in order, and alike ones stay as they were. The standard sort gives the same answer, but it's copied out whole for every list it's used on, 7 kB a time, and everybody's browser has to fetch that. This one is there once.
pub fn order<T>(l: &mut [T], mut by: impl FnMut(&T, &T) -> Ordering) {
    let mut p = { let l = &*l; ranks(l.len(), &mut |a, b| by(&l[a as usize], &l[b as usize])) };
    // Follow each ring of places round, swapping as it goes.
    for i in 0..p.len() { let mut k = i; while p[k] as usize != i { let j = p[k] as usize; l.swap(k, j); p[k] = k as u32; k = j; } p[k] = k as u32; }
}
/// Which one goes where: short runs by hand, then merged two by two.
fn ranks(n: usize, by: &mut dyn FnMut(u32, u32) -> Ordering) -> Vec<u32> {
    let mut a: Vec<u32> = (0..n as u32).collect();
    for s in (0..n).step_by(8) { for i in s + 1..(s + 8).min(n) { let (x, mut j) = (a[i], i); while j > s && by(x, a[j - 1]).is_lt() { a[j] = a[j - 1]; j -= 1; } a[j] = x; } }
    let (mut b, mut w) = (a.clone(), 8);
    while w < n {
        for s in (0..n).step_by(2 * w) { let (m, e) = ((s + w).min(n), (s + 2 * w).min(n)); if m == e || !by(a[m], a[m - 1]).is_lt() { b[s..e].copy_from_slice(&a[s..e]); continue; } let (mut i, mut j) = (s, m); for x in &mut b[s..e] { *x = if i < m && (j == e || !by(a[j], a[i]).is_lt()) { i += 1; a[i - 1] } else { j += 1; a[j - 1] }; } }
        std::mem::swap(&mut a, &mut b); w *= 2;
    }
    a
}
#[cfg(test)] mod tests {
    use super::*;
    /// Against the standard one, on lists full of ties, from none to a thousand long.
    #[test] fn puts_lists_in_the_same_order_as_the_standard_sort() {
        let mut seed = 7u64; let mut any = |n: u64| { seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; seed % n };
        for n in (0..70).chain([127, 128, 129, 1000]) { for ties in [1, 3, 10, 1 << 40] { let l: Vec<(u64, usize)> = (0..n).map(|i| (any(ties), i)).collect(); let (mut a, mut b) = (l.clone(), l); a.sort_by_key(|x| x.0); order(&mut b, |x, y| x.0.cmp(&y.0)); assert_eq!(a, b); } }
    }
}
