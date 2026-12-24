//! Wind the way it really blows out of doors: slower near the ground, and full of swirls of every size that drift past. Two propellers a metre apart meet different air, so a gust can tip a machine as well as push it.
//!
//! How fast the wind is at each height, and how much it wanders, follow EN 1991-1-4 (4.3 to 4.7). The swirls have von Karman's spectrum, built from waves going every way (Kraichnan 1970; Mann 1998), and drift along with the wind without changing much on the way (Taylor 1938).
use crate::math::*;

/// How many waves the swirls are made of, and the shortest one, metres. Anything smaller averages out across a propeller.
const WAVES: usize = 72; const SHORT: f64 = 0.5;
/// Up and down against along, near the ground: MIL-F-8785C gives 0.177^0.4.
pub const UPS: f64 = 0.5;
/// Sudden gusts come once in each stretch this long, seconds.
const EACH: f64 = 9.0;

#[derive(Clone, Copy)]
struct Wave { k: V3, flat: f64, a: V3, b: V3, own: f64 }
#[derive(Clone)]
pub struct Gale { waves: Vec<Wave>, /** Height at which the ground's roughness stops the wind, m. */ pub rough: f64, /** How far the air has drifted. */ drift: V3, t: f64, seed: u64, speed: f64, dir: V3 }

/// Average size of the swirls ten metres up, metres: EN 1991-1-4 (B.1).
pub fn size(rough: f64) -> f64 { 300.0 * (10.0f64 / 200.0).powf(0.67 + 0.05 * rough.ln()) }

impl Gale {
    pub fn new(rough: f64, seed: u64) -> Gale {
        let mut rng = Rng::new(seed ^ 0x6a1e);
        // Von Karman's curve and the standard's (B.2) differ a little. At 0.73 of the length they agree for every swirl that passes in under ten seconds or so, and those are the ones that upset a machine.
        let l = 0.73 * size(rough) * 1.339; let (lo, hi) = (0.08 / l, std::f64::consts::TAU / SHORT); let step = (hi / lo).ln() / WAVES as f64;
        let turn = rng.uni(); let mut waves = Vec::with_capacity(WAVES);
        for i in 0..WAVES {
            let k = lo * ((i as f64 + rng.uni()) * step).exp(); let x = (l * k).powi(2);
            // Spread evenly over every direction, so no two neighbours go the same way.
            let z = 1.0 - 2.0 * ((i as f64 * 0.618_033_988_7 + turn) % 1.0); let q = std::f64::consts::TAU * ((i as f64 * 0.754_877_666_2 + rng.uni() * 0.2) % 1.0); let s = (1.0 - z * z).sqrt();
            let d = v3(s * q.cos(), s * q.sin(), z); let e = x * x / (1.0 + x).powf(17.0 / 6.0) * l * k * step; // energy in this band
            // The air moves across each wave, never along it, so it doesn't pile up anywhere.
            let u = d.side(); let w = d.cross(u); let c = std::f64::consts::TAU * rng.uni(); let m = e.sqrt();
            waves.push(Wave { k: d * k, flat: k * s, a: (u * c.cos() + w * c.sin()) * m, b: (w * c.cos() - u * c.sin()) * m * if rng.uni() < 0.5 { -1.0 } else { 1.0 }, own: rng.normal() * 0.3 * k });
        }
        // Each way it blows has exactly the wander it should: as much across the wind as along it, and half as much up and down ten metres up.
        let sum = |f: &dyn Fn(&Wave) -> f64| waves.iter().map(f).sum::<f64>().max(1e-30) * 0.5;
        let n = v3(1.0 / sum(&|w| w.a.x * w.a.x + w.b.x * w.b.x).sqrt(), 1.0 / sum(&|w| w.a.y * w.a.y + w.b.y * w.b.y).sqrt(), UPS / sum(&|w| (w.a.z * w.a.z + w.b.z * w.b.z) * hush(w.flat, 10.0).powi(2)).sqrt());
        for w in &mut waves { w.a = v3(w.a.x * n.x, w.a.y * n.y, w.a.z * n.z); w.b = v3(w.b.x * n.x, w.b.y * n.y, w.b.z * n.z); }
        Gale { waves, rough, drift: V3::ZERO, t: 0.0, seed, speed: 0.0, dir: V3::X }
    }
    /// How much of the wind ten metres up there is at height `h`: EN 1991-1-4 (4.4), smoothed so that it comes to nothing at the ground.
    pub fn share(&self, h: f64) -> f64 { (h.max(0.0) / self.rough).ln_1p() / (10.0 / self.rough).ln_1p() }
    pub fn step(&mut self, wind: V3, dt: f64) { self.drift += wind * dt; self.t += dt; self.speed = v3(wind.x, wind.y, 0.0).norm(); if self.speed > 0.1 { self.dir = v3(wind.x, wind.y, 0.0) * (1.0 / self.speed); } }
    /// The air at `x`, which is `h` above the ground. `wind` is the average ten metres up, `wander` how much it varies about that (one standard deviation), `jolt` the size of the sudden gusts. All m/s.
    pub fn at(&self, x: V3, h: f64, wind: V3, wander: f64, jolt: f64) -> V3 {
        let mut out = wind * self.share(h); let low = ((h.max(0.0) / self.rough).ln_1p() / (1.0 / self.rough).ln_1p()).min(1.0);
        if wander > 0.0 {
            let y = x - self.drift; let mut u = V3::ZERO;
            for w in &self.waves { let (s, c) = (w.k.dot(y) + w.own * wander * self.t).sin_cos(); let mut v = w.a * c + w.b * s; v.z *= hush(w.flat, h); u += v; }
            out += u * (wander * low);
        }
        if jolt > 0.0 { out += self.front(x) * (jolt * low); }
        out
    }
    /// A sudden gust: it comes on in about a second, holds, and dies away, with the "1 - cosine" shape of MIL-F-8785C. Its front travels with the wind, so it meets one side of a machine first.
    fn front(&self, x: V3) -> V3 {
        let when = self.t - x.dot(self.dir) / self.speed.max(3.0); let n = (when / EACH).floor(); let mut r = Rng::new(self.seed ^ ((n as i64 as u64).wrapping_mul(0x9E37_79B9))); r.next();
        let (up, hold, down) = (0.3 + 1.0 * r.uni(), 0.4 + 1.6 * r.uni(), 0.8 + 1.7 * r.uni()); let from = r.uni() * (EACH - up - hold - down); let t = when - n * EACH - from;
        let ramp = |x: f64| 0.5 * (1.0 - (std::f64::consts::PI * x.clamp(0.0, 1.0)).cos()); let k = ramp(t / up) * (1.0 - ramp((t - up - hold) / down)); if k <= 0.0 { return V3::ZERO; }
        let (s, c) = ((r.uni() - 0.5) * 1.8).sin_cos(); let side = V3::Z.cross(self.dir); (self.dir * c + side * s + V3::Z * ((r.uni() - 0.5) * 0.6)) * (k * (0.6 + 0.4 * r.uni()))
    }
}
/// The ground stops air going up or down close to it, big swirls more than small ones (Hunt and Graham 1978).
fn hush(flat: f64, h: f64) -> f64 { 1.0 - (-flat * h.max(0.0)).exp() }
