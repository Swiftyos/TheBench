//! What a distance sensor or a heat camera gets back from what's in front of it. Rays find the surfaces (`motion.rs`). This works out how much light, sound or radio comes back, from what each surface is made of, how squarely it's hit, and what's lost on the way.
//!
//! Laser: a matt surface sends back its reflectance times the cosine of the angle, over the distance squared (the lidar equation for a target bigger than the beam). Clear things let the beam through and a mirror sends it on, so neither is seen unless it's faced squarely.
//! Sonar: a burst in a cone. Every bit of surface sends some back, and the first echo loud enough is what's read. Air soaks up sound as in ISO 9613-1.
//! Radar: the share sent back at a boundary is Fresnel's, from the permittivity and conductivity in ITU-R P.2040.
//! Heat: a surface glows by its emissivity and mirrors its surroundings by what's left (Kirchhoff).
//!
//! A number nobody has published is NaN. Nothing is put in its place: the answer comes back as "not known".
use crate::{math::*, motion::*};

/// What a surface is, to a sensor. `laser`: share of near infrared sent back, 0 to 1. `clear`: share let straight through. `echo`: share of 40 kHz sound sent back. `eps` and `sigma`: permittivity and conductivity, S/m, at the radar's own frequency; `sigma` of 1e6 or more is a metal. `glow`: emissivity in long-wave infrared. `temp`: kelvin. `rough`: 0 for a mirror, 1 for matt.
#[derive(Clone, Copy, Debug)]
pub struct Skin { pub laser: f64, pub clear: f64, pub echo: f64, pub eps: f64, pub sigma: f64, pub glow: f64, pub temp: f64, pub rough: f64 }
/// What came back: how far off it reads, the solid it was (-1 ground, -2 nothing), and how strong it was against the least it can hear. `lost`: something was there and wasn't seen. `unsure`: something was there and nobody has published what it does. `past`: the first solid that went unseen, or -2.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Back { pub d: f64, pub hit: i32, pub strong: f64, pub lost: bool, pub unsure: bool, pub past: i32 }
const NOTHING: Back = Back { d: f64::INFINITY, hit: -2, strong: 0.0, lost: false, unsure: false, past: -2 };

/// Which way the surface faces where a ray met it.
pub fn facing(s: &Sim, x: V3, hit: i32) -> V3 {
    if hit < 0 { return if s.field.is_some() { s.ground_at(x.x, x.y).1 } else { V3::Z }; }
    let o = &s.solids[hit as usize]; let (p, r) = if o.body >= 0 { let b = &s.bodies[o.body as usize]; (b.world(o.p), b.r * o.r) } else { (o.p, o.r) }; let l = r.inv(x - p);
    let n = match o.form { Form::Ball(_) => l.unit(), Form::Box(h) => { let g: [f64; 3] = std::array::from_fn(|k| l.at(k).abs() - h.at(k)); let k = if g[0] >= g[1] && g[0] >= g[2] { 0 } else if g[1] >= g[2] { 1 } else { 2 }; V3::axis(k) * l.at(k).signum() }, Form::Rod(rad, half) => { if l.z.abs() - half > (l.x * l.x + l.y * l.y).sqrt() - rad { V3::Z * l.z.signum() } else { v3(l.x, l.y, 0.0).unit() } } }; r * n
}
fn skin<'a>(l: &'a [Skin], hit: i32) -> &'a Skin { &l[(hit + 1) as usize] } // the ground's is first

/// `far` is how far it sees a surface that sends back `of` of the light, faced squarely, in the dark. `lamp`: the brightness, klx, at which daylight sent back by a white surface is as much noise as its own (0 if the sun doesn't bother it). `fog`: light lost, per metre. `klx`: how bright it is.
#[derive(Clone, Copy)]
pub struct Laser { pub far: f64, pub of: f64, pub lamp: f64, pub fog: f64, pub klx: f64 }
pub fn laser(s: &Sim, l: &[Skin], o: V3, d: V3, skip: i32, c: &Laser) -> Back {
    let (mut from, mut went, mut left, mut lost, mut unsure, mut past) = (o, 0.0, 1.0f64, false, false, -2);
    for _ in 0..6 {
        let (t, hit) = s.ray(from, d, c.far * 1.6 - went, skip); if hit == -2 { break; }
        went += t; let x = from + d * t; let k = skin(l, hit); let cos = facing(s, x, hit).dot(d).abs();
        if k.laser.is_nan() { return Back { d: went, hit, strong: f64::NAN, lost, unsure: true, past }; }
        // Off a mirror nearly all of it goes on its way. What little spreads is by how rough it is. The figure makers print for a shiny thing is for square on, which here is within a degree.
        let shine = if cos > 0.9998 { 1.0 - k.rough } else { 0.0 }; let back = k.laser * (k.rough * cos + shine); let noise = if c.lamp > 0.0 { (1.0 + k.laser * c.klx / c.lamp).sqrt() } else { 1.0 };
        let strong = back * left * left * (-2.0 * c.fog * went).exp() * (c.far / went.max(0.02)).powi(2) / c.of / noise;
        if strong >= 1.0 { return Back { d: went, hit, strong, lost, unsure, past }; }
        if !lost { past = hit; } lost = true; if k.clear <= 0.0 { return Back { d: f64::INFINITY, hit, strong, lost: true, unsure, past }; }
        left *= k.clear; from = x + d * 1e-4; went += 1e-4; unsure |= k.clear.is_nan();
    }
    Back { lost, unsure, past, ..NOTHING }
}

/// Speed of sound in air at a temperature, K.
pub fn sound(t: f64) -> f64 { 331.45 * (t / 273.15).sqrt() }
/// Sound soaked up by still air at one atmosphere, dB for each metre: ISO 9613-1. `wet` is the relative humidity, 0 to 1.
pub fn soaked(f: f64, t: f64, wet: f64) -> f64 {
    let r = t / 293.15; let h = 100.0 * wet * 10f64.powf(-6.8346 * (273.16 / t).powf(1.261) + 4.6151); // share of the air that's water, %
    let (o, n) = (24.0 + 4.04e4 * h * (0.02 + h) / (0.391 + h), r.powf(-0.5) * (9.0 + 280.0 * h * (-4.17 * (r.powf(-1.0 / 3.0) - 1.0)).exp()));
    8.686 * f * f * (1.84e-11 * r.sqrt() + r.powf(-2.5) * (0.01275 * (-2239.1 / t).exp() / (o + f * f / o) + 0.1068 * (-3352.0 / t).exp() / (n + f * f / n)))
}
/// `far`: how far it hears a big hard flat wall, faced squarely. `half`: half the angle of its cone, radians. `thinks`: the speed of sound its program takes, m/s. `dirs`: rays spread evenly over the cone.
pub struct Sonar { pub far: f64, pub half: f64, pub hz: f64, pub temp: f64, pub wet: f64, pub thinks: f64 }
pub fn sonar(s: &Sim, l: &[Skin], o: V3, dirs: &[V3], skip: i32, c: &Sonar) -> Back {
    let c0 = sound(c.temp); let wave = c0 / c.hz; let (a, step) = (soaked(c.hz, c.temp, c.wet) / 8.686 * 2.0, wave / 4.0); let n = (c.far * 1.6 / step) as usize + 2; let mut bins = vec![(0.0f64, -2i32); n]; let (mut lost, mut unsure) = (false, f64::INFINITY);
    // A flat wall mirrors the burst, so it sounds like a second one twice as far off. A surface rougher than a sixteenth of a wave also scatters.
    for d in dirs { let (t, hit) = s.ray(o, *d, c.far * 1.6, skip); if hit == -2 { continue; } let k = skin(l, hit); if k.echo.is_nan() { unsure = unsure.min(t); continue; }
        let cos = facing(s, o + *d * t, hit).dot(*d).abs().min(1.0); let off = cos.acos(); let lobe = c.half * 0.5; let e = k.echo * ((1.0 - k.rough) * (-(off / lobe).powi(2)).exp() + k.rough * cos * cos * 0.25) / dirs.len() as f64;
        let i = (t / step) as usize; if i < n { if e > bins[i].0 / 8.0 { bins[i].1 = hit; } bins[i].0 += e; } lost = true; }
    let burst = 4.0 * wave; let full = { let m = 4000; (0..m).map(|i| { let cos = 1.0 - (i as f64 + 0.5) / m as f64 * (1.0 - c.half.cos()); if c.far / cos > c.far + burst { return 0.0; } let off = cos.acos(); (-(off / (c.half * 0.5)).powi(2)).exp() }).sum::<f64>() / m as f64 }; let least = full / (c.far * c.far) * (-a * c.far).exp();
    // The burst is eight waves long, so everything within it adds up.
    let wide = (burst / step).ceil() as usize; let mut sum = 0.0; for i in 0..n { sum += bins[i].0; if i >= wide { sum -= bins[i - wide].0; } if bins[i].0 == 0.0 { continue; } let first = i as f64 * step + step * 0.5; if unsure < first { return Back { d: unsure, hit: -2, strong: f64::NAN, lost: false, unsure: true, past: -2 }; } let strong = sum / first.max(0.02).powi(2) * (-a * first).exp() / least; if strong >= 1.0 { return Back { d: first * c.thinks / c0, hit: bins[i].1, strong, lost: false, unsure: false, past: -2 }; } }
    if unsure.is_finite() { return Back { d: unsure, hit: -2, strong: f64::NAN, lost, unsure: true, past: -2 }; } Back { lost, ..NOTHING }
}

/// The share of a radio wave's power that comes back off a thick flat surface, met at an angle whose cosine is `cos`, averaged over both ways it can shake: ITU-R P.2040 (31a, 31b).
pub fn bounced(eps: f64, sigma: f64, ghz: f64, cos: f64) -> f64 {
    if sigma >= 1e6 { return 1.0; } let e = (eps, -17.98 * sigma / ghz); let sin2 = 1.0 - cos * cos; let root = |z: (f64, f64)| { let m = z.0.hypot(z.1); (((m + z.0) / 2.0).max(0.0).sqrt(), z.1.signum() * ((m - z.0) / 2.0).max(0.0).sqrt()) }; let q = root((e.0 - sin2, e.1));
    let share = |a: (f64, f64), b: (f64, f64)| ((a.0 - b.0).powi(2) + (a.1 - b.1).powi(2)) / ((a.0 + b.0).powi(2) + (a.1 + b.1).powi(2)); (share((cos, 0.0), q) + share((e.0 * cos, e.1 * cos), q)) / 2.0
}
/// `far`: how far it sees a surface that sends back `of` of the power, faced squarely.
#[derive(Clone, Copy)]
pub struct Radar { pub far: f64, pub of: f64, pub ghz: f64 }
pub fn radar(s: &Sim, l: &[Skin], o: V3, d: V3, skip: i32, c: &Radar) -> Back {
    let (t, hit) = s.ray(o, d, c.far * 1.6, skip); if hit == -2 { return NOTHING; } let k = skin(l, hit); let r = if k.sigma >= 1e6 { 1.0 } else { bounced(k.eps, k.sigma, c.ghz, 1.0) }; if r.is_nan() { return Back { d: t, hit, strong: f64::NAN, lost: false, unsure: true, past: -2 }; }
    let cos = facing(s, o + d * t, hit).dot(d).abs(); let strong = r * cos * cos * (c.far / t.max(0.05)).powi(2) / c.of; if strong >= 1.0 { Back { d: t, hit, strong, lost: false, unsure: false, past: -2 } } else { Back { d: f64::INFINITY, hit, strong, lost: true, unsure: false, past: hit } }
}

/// How warm a clear sky looks to a heat camera, K, when the air is at `t`: Swinbank 1963.
pub fn sky(t: f64) -> f64 { 0.0552 * t.powf(1.5) }
/// The temperature a heat camera set to an emissivity of 1 shows along a ray, K. NaN if nobody has published how what's there glows. Shiny things show what they mirror.
pub fn heat(s: &Sim, l: &[Skin], o: V3, d: V3, skip: i32, far: f64, air: f64, clouds: bool) -> f64 {
    let up = if clouds { air } else { sky(air) }; let (t, hit) = s.ray(o, d, far, skip); if hit == -2 { return if d.z > 0.0 { up } else { air }; } let k = skin(l, hit); if k.glow.is_nan() { return f64::NAN; }
    let x = o + d * t; let n = facing(s, x, hit); let m = d - n * (2.0 * d.dot(n)); let (_, h2) = s.ray(x + n * 1e-4, m, far, skip); /* A matt surface mirrors everything it faces at once: the sky by the share of the view a tilted plane has of it, (1 + cos tilt) / 2, and the rest at the warmth of the air. */ let seen = if k.rough >= 0.5 { let f = (1.0 + n.z) / 2.0; (f * up.powi(4) + (1.0 - f) * air.powi(4)).powf(0.25) } else if h2 == -2 { if m.z > 0.0 { up } else { air } } else { skin(l, h2).temp }; (k.glow * k.temp.powi(4) + (1.0 - k.glow) * seen.powi(4)).powf(0.25)
}
