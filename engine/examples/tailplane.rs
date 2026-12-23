// Does a tail in the wing's own plane settle as the strips get finer? The best any pair can do is 1 / (pi A).
use engine::{aero::*, math::*};
fn wing(x: f64, z: f64, half: f64, chord: f64, ns: usize) -> Vec<Patch> { [1.0, -1.0].iter().map(|s| Patch { lead: [v3(x, 0.0, z), v3(x, s * half, z)], chord: [chord; 2], twist: [0.0; 2], ns, nc: 4, flap: 0.0, channel: -1, mirror: 1.0, tip: true }).collect() }
fn main() { for z in [0.0, 0.001, 0.02, 0.1, 0.5] { for (a, b) in [(8, 5), (14, 8), (14, 9), (14, 13), (24, 16), (31, 19), (40, 25)] { let mut p = wing(0.0, 0.0, 4.0, 1.0, a); p.extend(wing(-4.0, z, 1.5, 0.6, b)); let s = Lattice::new(&p, 2).unwrap().summary(V3::ZERO); print!("  {:.4} {:+.3}", s.2, s.1); } println!("   z {z}"); } println!("bound {:.4}", 1.0 / (std::f64::consts::PI * 8.0)); }
