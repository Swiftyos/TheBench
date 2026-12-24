//! What sensors get back, held to their makers' own tables and to published sums.
mod common;
use common::known;
use engine::{math::*, motion::*, senses::*};
const MATT: Skin = Skin { laser: 0.88, clear: 0.0, echo: 1.0, eps: 5.24, sigma: 0.0462, glow: 0.95, temp: 293.15, rough: 1.0 };
const FLAT: Skin = Skin { rough: 0.0, ..MATT };
/// A big wall this far ahead, with nothing under it.
fn wall(d: f64) -> Sim { let mut s = Sim::new(); s.env.ground = false; s.solids.push(Solid { body: -1, form: Form::Box(v3(0.05, 50.0, 50.0)), p: v3(d + 0.05, 0.0, 0.0), r: M3::I, mu: 0.8, bounce: 0.0, belt: V3::ZERO, tag: 0.0, on: true }); s }
/// The furthest off something is still seen.
fn furthest(top: f64, sees: impl Fn(f64) -> bool) -> f64 { let (mut a, mut b) = (0.05, top); for _ in 0..40 { let m = 0.5 * (a + b); if sees(m) { a = m } else { b = m } } a }
fn cone(half: f64, n: usize) -> Vec<V3> { (0..n).map(|i| { let c = 1.0 - (i as f64 + 0.5) / n as f64 * (1.0 - half.cos()); let s = (1.0 - c * c).sqrt(); let a = i as f64 * 2.399963; v3(c, s * a.cos(), s * a.sin()) }).collect() }

#[test] fn laser_against_the_makers_tables() {
    // VL53L5CX, 8 by 8, middle zones. Its grey card says 17% and sends back 13% at the laser's own colour, which is a footnote to the table.
    let far = |of: f64, klx: f64| furthest(9.0, |d| laser(&wall(d), &[MATT, Skin { laser: of, ..MATT }], V3::ZERO, V3::X, -1, &Laser { far: 3.5, of: 0.88, lamp: 0.0436, fog: 0.0, klx }).strong >= 1.0);
    known("senses", "small laser sensor, grey card in the dark, m", far(0.13, 0.0), 1.3, 0.05, "ST DS13754 table 20");
    known("senses", "small laser sensor, white card at 5 klx, m", far(0.88, 5.0), 1.1, 0.05, "ST DS13754 table 20");
    let grey = far(0.13, 5.0); assert!(grey > 0.6 && grey < 0.8, "grey at 5 klx: {grey}, where the maker says 0.6 at least and 0.8 usually");
    // VL53L1X, whose sheet gives its cards by eye only.
    let one = furthest(9.0, |d| laser(&wall(d), &[MATT, Skin { laser: 0.17, ..MATT }], V3::ZERO, V3::X, -1, &Laser { far: 3.6, of: 0.88, lamp: 0.0, fog: 0.0, klx: 0.0 }).strong >= 1.0); known("senses", "4 m laser sensor, grey card in the dark, m", one, 1.7, 0.1, "ST DS12385 table 17");
}
#[test] fn laser_leans_and_glass() {
    let c = Laser { far: 10.0, of: 0.5, lamp: 0.0, fog: 0.0, klx: 0.0 }; let l = [MATT, Skin { laser: 0.5, ..MATT }]; let s = wall(2.5); let at = |deg: f64| { let a = f64::to_radians(deg); laser(&s, &l, V3::ZERO, v3(a.cos(), a.sin(), 0.0), -1, &c) };
    known("senses", "light back off a matt wall at 60 degrees, against square on", at(60.0).strong / at(0.0).strong * (at(60.0).d / at(0.0).d).powi(2), 0.5, 0.001, "Lambert's cosine law");
    let mut two = wall(3.0); two.solids.push(Solid { p: v3(6.05, 0.0, 0.0), ..two.solids[0].clone() }); let glass = Skin { laser: 0.08, clear: 0.84, rough: 0.0, ..MATT }; let slant = v3(1.0, 0.2, 0.0).unit(); let b = laser(&two, &[MATT, glass, MATT], V3::ZERO, slant, -1, &c); assert_eq!(b.hit, 1); assert!(b.lost && b.past == 0, "it went through a window and didn't notice");
    assert!(laser(&two, &[MATT, Skin { laser: f64::NAN, ..MATT }, MATT], V3::ZERO, V3::X, -1, &c).unsure);
    let mist = Laser { fog: 0.1, ..c }; assert!(laser(&wall(9.5), &l, V3::ZERO, V3::X, -1, &c).strong >= 1.0 && laser(&wall(9.5), &l, V3::ZERO, V3::X, -1, &mist).lost);
}
#[test] fn sound_in_air() {
    known("senses", "speed of sound at 20 C, m/s", sound(293.15), 343.2, 0.002, "ISO 9613-1, annex A");
    // The absorption's own peak and floor, from the two formulas in ISO 9613-1: at 1 kHz, 20 C and 70% it's 4.98 dB for each kilometre, and 9.02 at 2 kHz (table 1 of the standard).
    known("senses", "sound soaked up at 1 kHz, 20 C, 70% damp, dB/km", soaked(1000.0, 293.15, 0.7) * 1000.0, 4.98, 0.03, "ISO 9613-1, table 1"); known("senses", "and at 2 kHz, dB/km", soaked(2000.0, 293.15, 0.7) * 1000.0, 9.02, 0.03, "ISO 9613-1, table 1");
    let u = soaked(40000.0, 293.15, 0.5); assert!(u > 1.0 && u < 1.6, "{u} dB a metre at 40 kHz");
}
#[test] fn sonar_reads_walls_and_misses_slants() {
    let c = Sonar { far: 4.0, half: 15f64.to_radians(), hz: 40000.0, temp: 293.15, wet: 0.5, thinks: 343.2 }; let rays = cone(c.half, 600); let see = |d: f64, k: Skin| sonar(&wall(d), &[FLAT, k], V3::ZERO, &rays, -1, &c);
    known("senses", "sonar's furthest hard flat wall, m", furthest(6.0, |d| see(d, FLAT).d.is_finite()), 4.0, 0.03, "HC-SR04 sheet: 4 m"); known("senses", "sonar's reading of a wall 2 m off, m", see(2.0, FLAT).d, 2.0, 0.01, "geometry");
    let cold = Sonar { temp: 263.15, ..Sonar { far: 4.0, half: c.half, hz: 40000.0, temp: 0.0, wet: 0.5, thinks: 343.2 } }; known("senses", "the same wall at -10 C, if its program thinks it's 20, m", sonar(&wall(2.0), &[FLAT, FLAT], V3::ZERO, &rays, -1, &cold).d, 2.0 * (293.15f64 / 263.15).sqrt(), 0.01, "speed goes as the root of the temperature");
    let turned = |deg: f64| { let mut s = wall(2.0); s.solids[0].r = M3::turn(V3::Z, f64::to_radians(deg)); s.solids[0].p = v3(2.05, 0.0, 0.0); sonar(&s, &[FLAT, FLAT], V3::ZERO, &rays, -1, &c) }; assert!(turned(5.0).d.is_finite()); assert!(turned(45.0).lost && !turned(45.0).d.is_finite(), "a smooth wall at 45 degrees sends the sound away");
    let foam = Skin { echo: 0.05, ..FLAT }; assert!(furthest(6.0, |d| see(d, foam).d.is_finite()) < 2.0); assert!(see(1.0, Skin { echo: f64::NAN, ..FLAT }).unsure);
}
#[test] fn radio_off_a_boundary() {
    // Square on, with nothing lost, it's ((1 - n) / (1 + n)) squared, and glass of 6.31 gives 0.1854.
    known("senses", "radio back off thick glass, square on", bounced(6.31, 0.0, 24.0, 1.0), ((1.0 - 6.31f64.sqrt()) / (1.0 + 6.31f64.sqrt())).powi(2), 1e-6, "Fresnel, ITU-R P.2040 (31)");
    let n = 2.58f64.sqrt(); let b = n.atan(); let te = bounced(2.58, 0.0, 24.0, b.cos()) * 2.0; let t2 = (b.sin() / n).asin(); known("senses", "at Brewster's angle only one way of shaking comes back", te, ((b.cos() - n * t2.cos()) / (b.cos() + n * t2.cos())).powi(2), 1e-6, "Fresnel"); assert_eq!(bounced(1.0, 1e7, 24.0, 1.0), 1.0);
    let c = Radar { far: 50.0, of: bounced(5.24, 0.55, 24.0, 1.0), ghz: 24.0 }; let far = |k: Skin| furthest(400.0, |d| radar(&wall(d), &[MATT, k], V3::ZERO, V3::X, -1, &c).strong >= 1.0); assert!(far(Skin { sigma: 1e7, ..MATT }) > far(Skin { eps: 1.99, sigma: 0.14, ..MATT }));
}
#[test] fn heat_and_shine() {
    let see = |k: Skin| heat(&wall(2.0), &[MATT, k], V3::ZERO, V3::X, -1, 100.0, 293.15, false);
    known("senses", "a matt black thing at 60 C, K", see(Skin { glow: 1.0, temp: 333.15, ..MATT }), 333.15, 1e-6, "Stefan-Boltzmann");
    // Polished aluminium at 60 C mirrors a room at 20: (0.05 x 333.15^4 + 0.95 x 293.15^4)^(1/4) by hand.
    known("senses", "polished aluminium at 60 C in a room at 20, K", see(Skin { glow: 0.05, temp: 333.15, ..FLAT }), (0.05 * 333.15f64.powi(4) + 0.95 * 293.15f64.powi(4)).powf(0.25), 1e-6, "Kirchhoff"); assert!(see(Skin { glow: f64::NAN, ..MATT }).is_nan());
    // Level grass, 0.983, sees only sky: (0.983 x 293.15^4 + 0.017 x 277.06^4)^(1/4) by hand, and nothing standing on it shows up in it.
    let mut lawn = wall(5.0); lawn.env.ground = true; let grass = Skin { glow: 0.983, ..MATT }; let down = v3(1.0, 0.0, -0.4).unit(); let t = heat(&lawn, &[grass, Skin { temp: 350.0, ..MATT }], v3(0.0, 0.0, 1.0), down, -1, 100.0, 293.15, false); known("senses", "level grass under a clear sky at 20 C, K", t, (0.983 * 293.15f64.powi(4) + 0.017 * (0.0552 * 293.15f64.powf(1.5)).powi(4)).powf(0.25), 1e-6, "Kirchhoff");
    known("senses", "a clear sky over air at 20 C, K", sky(293.15), 0.0552 * 293.15f64.powf(1.5), 1e-9, "Swinbank 1963");
}
