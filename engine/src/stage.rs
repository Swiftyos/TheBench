//! A class E output stage: one transistor that only ever switches with nothing across it, so it wastes almost nothing.
//! Each half of a cycle is a set of straight-line sums, so where it settles can be written down instead of waited for.
use std::f64::consts::PI;
/// Ohms it works into, the feed coil, the capacitor across the transistor, the tank's coil and capacitor, the supply, hertz, the transistor's ohms when on, and ohms lost in the tank.
#[derive(Clone, Copy, Debug)]
pub struct Stage { pub r: f64, pub feed: f64, pub across: f64, pub coil: f64, pub cap: f64, pub volts: f64, pub hz: f64, pub on: f64, pub lossy: f64 }
/// Watts out, share of what's put in, highest volts on the transistor, volts across it as it turns on, and how fast they're changing then.
#[derive(Clone, Copy, Debug)]
pub struct Settled { pub p: f64, pub good: f64, pub peak: f64, pub slam: f64, pub slope: f64 }
/// Amps in the feed coil, volts on the transistor, amps in the tank, volts on its capacitor, and 1.
type M = [[f64; 5]; 5];
const ONE: M = { let mut m = [[0.0; 5]; 5]; let mut i = 0; while i < 5 { m[i][i] = 1.0; i += 1; } m };
const STEPS: usize = 64;
fn mul(a: &M, b: &M) -> M { let mut o = [[0.0; 5]; 5]; for i in 0..5 { for k in 0..5 { let v = a[i][k]; if v != 0.0 { for j in 0..5 { o[i][j] += v * b[k][j]; } } } } o }
impl Stage {
    /// What one step of half a cycle does, with the transistor letting through `g` amps a volt: the exact exponential.
    fn step(&self, g: f64) -> M {
        let r = self.r + self.lossy; let mut a = [[0.0; 5]; 5]; a[0][1] = -1.0 / self.feed; a[0][4] = self.volts / self.feed; a[1][0] = 1.0 / self.across; a[1][2] = -1.0 / self.across; a[1][1] = -g / self.across; a[2][1] = 1.0 / self.coil; a[2][3] = -1.0 / self.coil; a[2][2] = -r / self.coil; a[3][2] = 1.0 / self.cap;
        let h = 0.5 / self.hz / STEPS as f64; let big = a.iter().map(|l| l.iter().map(|v| v.abs() * h).sum()).fold(0.0, f64::max); let halves = (big.log2().ceil() + 5.0).clamp(0.0, 200.0) as i32; let k = h / 2f64.powi(halves); for v in a.iter_mut().flatten() { *v *= k; }
        let (mut e, mut t) = (ONE, ONE); for k in 1..9 { t = mul(&t, &a); for v in t.iter_mut().flatten() { *v /= k as f64; } for (x, y) in e.iter_mut().flatten().zip(t.iter().flatten()) { *x += y; } } for _ in 0..halves { e = mul(&e, &e); } e
    }
    /// One cycle after another until nothing changes.
    pub fn settled(&self) -> Settled {
        let (on, off) = (self.step(1.0 / self.on.max(1e-3)), self.step(1e-9)); let whole = |m: &M| { let mut o = *m; for _ in 0..STEPS.ilog2() { o = mul(&o, &o); } o }; let p = mul(&whole(&off), &whole(&on));
        // It starts a cycle just as it started the last one.
        let mut a = [[0.0; 5]; 4]; for i in 0..4 { for j in 0..4 { a[i][j] = (i == j) as u8 as f64 - p[i][j]; } a[i][4] = p[i][4]; }
        for k in 0..4 { let b = (k..4).max_by(|&x, &y| a[x][k].abs().total_cmp(&a[y][k].abs())).unwrap(); a.swap(k, b); let row = a[k]; for (i, l) in a.iter_mut().enumerate() { if i != k { let f = l[k] / row[k]; for j in k..5 { l[j] -= f * row[j]; } } } }
        let mut x = [a[0][4] / a[0][0], a[1][4] / a[1][1], a[2][4] / a[2][2], a[3][4] / a[3][3], 1.0]; let (slam, slope) = (x[1], (x[0] - x[2]) / self.across); let (mut out, mut put, mut peak) = (0.0, 0.0, 0.0f64);
        for m in [&on, &off] { for _ in 0..STEPS { let mut y = [0.0; 5]; for i in 0..5 { for j in 0..5 { y[i] += m[i][j] * x[j]; } } out += (x[2] * x[2] + x[2] * y[2] + y[2] * y[2]) / 3.0; put += (x[0] + y[0]) / 2.0; peak = peak.max(y[1]); x = y; } }
        let n = (2 * STEPS) as f64; let p = out * self.r / n; Settled { p, good: p / (put * self.volts / n).max(1e-12), peak, slam, slope }
    }
}
/// Parts for so many watts. Sokal's equations (2001) give a first guess, and the settled state corrects it until the transistor turns on with nothing across it and nothing changing. `q` is how sharply the tank rings, `feed` how many times the load the feed coil holds back, and `coil_q` how good the coil is, or 0 for perfect.
pub fn design(watts: f64, volts: f64, hz: f64, on: f64, q: f64, feed: f64, coil_q: f64) -> (Stage, Settled) {
    let w = 2.0 * PI * hz; let mut r = volts * volts / watts * 0.55; let mut s = Stage { r, feed: 0.0, across: 0.0, coil: 0.0, cap: 0.0, volts, hz, on, lossy: 0.0 };
    for _ in 0..3 {
        let coil = q * r / w; let c0 = 1.0 / (34.2219 * hz * r) * (0.99866 + 0.91424 / q - 1.03175 / (q * q)); let c2 = 1.0 / (w * r) * (1.0 / (q - 0.104823)) * (1.00121 + 1.01468 / (q - 1.7879));
        let at = |x: [f64; 2]| Stage { r, feed: feed * r / w, across: c0 * x[0].exp(), coil, cap: c2 * x[1].exp(), volts, hz, on, lossy: if coil_q > 0.0 { w * coil / coil_q } else { 0.0 } };
        let x = lowest(|x| { let s = at(x).settled(); (s.slam / volts).powi(2) + (s.slope / (volts * w)).powi(2) * 0.3 }, 0.05, 90, 1e-7); s = at(x); r *= s.settled().p / watts;
    } let was = s.r; s.r = r; s.feed *= r / was; let got = s.settled(); (s, got)
}
/// The lowest point of something bumpy in two directions, without needing its slope: Nelder and Mead's walking triangle, from nought.
fn lowest(mut f: impl FnMut([f64; 2]) -> f64, step: f64, most: usize, near: f64) -> [f64; 2] {
    let mut goes = 0; let mut at = |x: [f64; 2]| { goes += 1; let v = f(x); (x, if v.is_finite() { v } else { 1e12 }, goes) }; let mix = |a: [f64; 2], b: [f64; 2], k: f64| [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    let mut s = [at([0.0, 0.0]), at([step, 0.0]), at([0.0, step])]; let mut done = 3;
    while done < most { s.sort_by(|a, b| a.1.total_cmp(&b.1)); if (s[2].1 - s[0].1).abs() < near * (s[0].1.abs() + near) { break; }
        let mid = mix(s[0].0, s[1].0, 0.5); let r = at(mix(mid, s[2].0, -1.0)); done = r.2;
        if r.1 < s[0].1 { let e = at(mix(mid, s[2].0, -2.0)); done = e.2; s[2] = if e.1 < r.1 { e } else { r }; } else if r.1 < s[1].1 { s[2] = r; }
        else { let c = at(mix(mid, if r.1 < s[2].1 { r.0 } else { s[2].0 }, 0.5)); done = c.2; if c.1 < r.1.min(s[2].1) { s[2] = c; } else { for i in 1..3 { s[i] = at(mix(s[0].0, s[i].0, 0.5)); done = s[i].2; } } } }
    s.sort_by(|a, b| a.1.total_cmp(&b.1)); s[0].0
}
