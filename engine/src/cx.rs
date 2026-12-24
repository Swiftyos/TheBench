//! Numbers with two halves, for anything that swings: how much, and how far behind.
use std::ops::*;
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Cx { pub re: f64, pub im: f64 }
pub const fn cx(re: f64, im: f64) -> Cx { Cx { re, im } }
impl Cx {
    pub const ZERO: Cx = cx(0.0, 0.0); pub const ONE: Cx = cx(1.0, 0.0); pub const J: Cx = cx(0.0, 1.0);
    #[inline] pub fn turn(a: f64) -> Cx { let (s, c) = a.sin_cos(); cx(c, s) }
    #[inline] pub fn conj(self) -> Cx { cx(self.re, -self.im) }
    /// Its size, squared.
    #[inline] pub fn sq(self) -> f64 { self.re * self.re + self.im * self.im }
    #[inline] pub fn abs(self) -> f64 { self.re.hypot(self.im) }
    #[inline] pub fn inv(self) -> Cx { let k = 1.0 / self.sq(); cx(self.re * k, -self.im * k) }
    pub fn sqrt(self) -> Cx { let r = self.abs(); let a = ((r + self.re) * 0.5).max(0.0).sqrt(); let b = ((r - self.re) * 0.5).max(0.0).sqrt(); cx(a, if self.im < 0.0 { -b } else { b }) }
}
impl Add for Cx { type Output = Cx; #[inline] fn add(self, o: Cx) -> Cx { cx(self.re + o.re, self.im + o.im) } }
impl Sub for Cx { type Output = Cx; #[inline] fn sub(self, o: Cx) -> Cx { cx(self.re - o.re, self.im - o.im) } }
impl Neg for Cx { type Output = Cx; #[inline] fn neg(self) -> Cx { cx(-self.re, -self.im) } }
impl Mul for Cx { type Output = Cx; #[inline] fn mul(self, o: Cx) -> Cx { cx(self.re * o.re - self.im * o.im, self.re * o.im + self.im * o.re) } }
impl Mul<f64> for Cx { type Output = Cx; #[inline] fn mul(self, k: f64) -> Cx { cx(self.re * k, self.im * k) } }
impl Div for Cx { type Output = Cx; #[inline] fn div(self, o: Cx) -> Cx { self * o.inv() } }
impl AddAssign for Cx { #[inline] fn add_assign(&mut self, o: Cx) { self.re += o.re; self.im += o.im; } }
impl SubAssign for Cx { #[inline] fn sub_assign(&mut self, o: Cx) { self.re -= o.re; self.im -= o.im; } }

/// Solves a full table of sums for several right-hand sides at once. `a` is n by n, row after row, and is used up. False if there's no answer.
pub fn solve(a: &mut [Cx], b: &mut [Vec<Cx>], n: usize) -> bool {
    for c in 0..n {
        let p = (c..n).max_by(|&x, &y| a[x * n + c].sq().total_cmp(&a[y * n + c].sq())).unwrap(); if a[p * n + c].sq() < 1e-60 { return false; }
        if p != c { for k in 0..n { a.swap(p * n + k, c * n + k); } for v in b.iter_mut() { v.swap(p, c); } }
        let d = a[c * n + c].inv(); let (top, low) = a.split_at_mut((c + 1) * n); let row = &top[c * n + c + 1..];
        for (i, r) in low.chunks_exact_mut(n).enumerate() { let f = r[c] * d; if f.re == 0.0 && f.im == 0.0 { continue; } for (x, y) in r[c + 1..].iter_mut().zip(row) { x.re -= f.re * y.re - f.im * y.im; x.im -= f.re * y.im + f.im * y.re; } for v in b.iter_mut() { let t = v[c]; v[c + 1 + i] -= f * t; } }
    }
    for v in b.iter_mut() { for c in (0..n).rev() { let mut s = v[c]; for k in c + 1..n { s -= a[c * n + k] * v[k]; } v[c] = s / a[c * n + c]; } }
    true
}
