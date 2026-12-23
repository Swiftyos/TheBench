mod common;
use common::known;
use engine::{frame::*, math::*};
const PI: f64 = std::f64::consts::PI;
const ALL: [bool; 6] = [true; 6];
fn al() -> (f64, f64, f64) { (69e9, 26e9, 2700.0) }
fn slim(b: f64, h: f64) -> Section { let (e, g, r) = al(); Section { ks: 0.0, ..Section::bar(b, h, e, g, r) } }
fn beam(sec: Section, l: f64, n: usize) -> (Frame, Vec<usize>) { let mut f = Frame::default(); let (a, b) = (f.node(V3::ZERO), f.node(v3(l, 0.0, 0.0))); let ids = f.run(a, b, sec, V3::Z, n); (f, ids) }

#[test] fn cantilever() {
    let s = slim(0.02, 0.01); let (mut f, n) = beam(s, 0.5, 5); f.fixed[n[0]] = ALL; let k = f.solve().unwrap();
    let a = f.load(&k, &Case { loads: vec![(n[5], v3(0.0, 0.0, -20.0), V3::ZERO)], felt: V3::ZERO });
    known("frame", "tip sag of a cantilever, mm", -a.move_[n[5]][2] * 1e3, 20.0 * 0.125 / (3.0 * s.e * s.iy) * 1e3, 1e-6, "P L3 / 3EI");
    known("frame", "stress at the root of a cantilever, MPa", a.stress[0] / 1e6, ((20.0 * 0.5 * 0.005 / s.iy).powi(2) + 3.0 * (1.5f64 * 20.0 / s.a).powi(2)).sqrt() / 1e6, 1e-6, "M c / I with shear");
    let a = f.load(&k, &Case { loads: vec![(n[5], V3::ZERO, v3(3.0, 0.0, 0.0))], felt: V3::ZERO });
    known("frame", "twist of a bar, degrees", a.move_[n[5]][3].to_degrees(), (3.0 * 0.5 / (s.g * s.j)).to_degrees(), 1e-6, "T L / G J");
}
#[test] fn shelf_under_its_own_weight() {
    let s = slim(0.3, 0.018); let l = 1.0; let (mut f, n) = beam(s, l, 8); f.fixed[n[0]] = [true, true, true, true, false, false]; f.fixed[n[8]] = [false, true, true, false, false, false]; let k = f.solve().unwrap();
    let a = f.load(&k, &Case { loads: vec![], felt: v3(0.0, 0.0, -9.80665) }); let w = s.rho * s.a * 9.80665;
    known("frame", "sag of a shelf under an even load, mm", -a.move_[n[4]][2] * 1e3, 5.0 * w * l.powi(4) / (384.0 * s.e * s.iy) * 1e3, 1e-6, "5 w L4 / 384EI");
    known("frame", "stress in the middle of that shelf, MPa", a.stress[3] / 1e6, w * l * l / 8.0 * 0.009 / s.iy / 1e6, 1e-3, "w L2 / 8");
    let up: f64 = a.reaction.iter().map(|r| r.1.z).sum(); known("frame", "both ends together carry the weight, N", up, w * l, 1e-9, "forces balance");
}
#[test] fn deep_beam_shears() {
    let (e, g, r) = al(); let s = Section::bar(0.02, 0.1, e, g, r); let (mut f, n) = beam(s, 0.2, 4); f.fixed[n[0]] = ALL; let k = f.solve().unwrap(); let a = f.load(&k, &Case { loads: vec![(n[4], v3(0.0, 0.0, -1000.0), V3::ZERO)], felt: V3::ZERO });
    known("frame", "tip sag of a stubby beam, um", -a.move_[n[4]][2] * 1e6, (1000.0 * 0.008 / (3.0 * e * s.iy) + 1000.0 * 0.2 / (g * s.a * s.ks)) * 1e6, 1e-6, "Timoshenko beam");
}
#[test] fn portal_sways() {
    let s = slim(0.03, 0.03); let (h, l) = (1.0, 1.0); let mut f = Frame::default(); let p: Vec<usize> = [v3(0.0, 0.0, 0.0), v3(0.0, 0.0, h), v3(l, 0.0, h), v3(l, 0.0, 0.0)].iter().map(|&x| f.node(x)).collect();
    for i in 0..3 { f.member(p[i], p[i + 1], s, V3::Y); } f.fixed[p[0]] = ALL; f.fixed[p[3]] = ALL; let k = f.solve().unwrap(); let a = f.load(&k, &Case { loads: vec![(p[1], v3(50.0, 0.0, 0.0), V3::ZERO), (p[2], v3(50.0, 0.0, 0.0), V3::ZERO)], felt: V3::ZERO });
    // Slope deflection, both feet fixed, equal members: d = P h3 (3k+2) / (12EI (6k+1)), k = beam/column stiffness
    known("frame", "sideways sway of a fixed portal frame, mm", a.move_[p[1]][0] * 1e3, 100.0 * h.powi(3) * 5.0 / (12.0 * s.e * s.iy * 7.0) * 1e3, 0.002, "slope deflection");
}
#[test] fn beams_ring() {
    let s = slim(0.02, 0.01); let l = 0.4; let c = (s.e * s.iy / (s.rho * s.a)).sqrt() / (2.0 * PI * l * l);
    let (mut f, n) = beam(s, l, 10); f.fixed[n[0]] = ALL; let m = f.ring(4); let flat: Vec<f64> = m.iter().map(|x| x.0).collect();
    known("vibration", "first note of a cantilever, Hz", flat[0], 3.51602 * c, 1e-3, "Blevins 3.516"); known("vibration", "same bar on its other edge, Hz", flat[1], 3.51602 * c * 2.0, 1e-3, "Blevins 3.516");
    known("vibration", "second note of a cantilever, Hz", flat[2], 22.0345 * c, 2e-3, "Blevins 22.03");
    f.lumps.push((n[10], 0.3, 0.0)); let mb = s.rho * s.a * l;
    known("vibration", "drone arm with a motor on the end, Hz", f.ring(1)[0].0, (3.0 * s.e * s.iy / ((0.3 + 0.2427 * mb) * l.powi(3))).sqrt() / (2.0 * PI), 2e-3, "Rayleigh, 0.2427 of the beam");
    let (f, _) = beam(s, l, 12); known("vibration", "first note of a free bar in the air, Hz", f.ring(1)[0].0, 22.3733 * c, 2e-3, "Blevins 22.37");
}
#[test] fn columns_buckle() {
    let s = slim(0.02, 0.01); let l = 0.8; let run = |pin: bool| { let (mut f, n) = beam(s, l, 8); if pin { f.fixed[n[0]] = [true, true, true, true, false, false]; f.fixed[n[8]] = [false, true, true, false, false, false]; } else { f.fixed[n[0]] = ALL; } let k = f.solve().unwrap(); let a = f.load(&k, &Case { loads: vec![(n[8], v3(-1.0, 0.0, 0.0), V3::ZERO)], felt: V3::ZERO }); f.buckle(&k, &a).unwrap().0 };
    let i = s.iy.min(s.iz); known("buckling", "pinned column gives way at, N", run(true), PI * PI * s.e * i / (l * l), 1e-3, "Euler"); known("buckling", "flagpole column gives way at, N", run(false), PI * PI * s.e * i / (4.0 * l * l), 1e-3, "Euler");
}
#[test] fn loose_things_are_caught() { let (f, _) = beam(slim(0.02, 0.01), 0.5, 2); assert!(f.solve().is_err()); }
/// Twisting alone. Stress in the answer is counted the von Mises way, so shear comes out as itself times the square root of three.
#[test] fn twisting() {
    let (e, g, r) = al(); let shear = |sec: Section| { let (mut f, ids) = beam(Section { ks: 0.0, ..sec }, 0.3, 3); f.fixed[ids[0]] = [true; 6]; let s = f.solve().unwrap(); let a = f.load(&s, &Case { loads: vec![(ids[3], V3::ZERO, v3(5.0, 0.0, 0.0))], felt: V3::ZERO }); (a.stress[1] / 3f64.sqrt() / 1e6, a.move_[ids[3]][3]) };
    let book = "Timoshenko and Goodier, table for bars of rectangular section"; for (b, h, k, j) in [(0.01, 0.01, 0.208, 0.1406), (0.01, 0.02, 0.246, 0.229), (0.04, 0.01, 0.282, 0.281), (0.1, 0.01, 0.312, 0.312)] { let (l, s): (f64, f64) = (f64::max(b, h), f64::min(b, h)); let (t, w) = shear(Section::bar(b, h, e, g, r)); known("frame", &format!("twisting a {} by {} mm bar, MPa", (l * 1e3).round(), (s * 1e3).round()), t, 5.0 / (k * l * s * s) / 1e6, 0.01, book); known("frame", &format!("how far a {} by {} mm bar twists, radians", (l * 1e3).round(), (s * 1e3).round()), w, 5.0 * 0.3 / (g * j * l * s.powi(3)), 0.01, book); }
    let (t, _) = shear(Section::boxed(0.03, 0.02, 0.0015, e, g, r)); known("frame", "twisting a 30 by 20 mm box, 1.5 mm wall, MPa", t, 5.0 / (2.0 * 0.0285 * 0.0185 * 0.0015) / 1e6, 0.001, "Bredt's formula for thin closed tubes");
    let (t, _) = shear(Section::tube(0.02, 0.01, e, g, r)); known("frame", "twisting a 20 mm rod, MPa", t, 16.0 * 5.0 / (std::f64::consts::PI * 0.02f64.powi(3)) / 1e6, 0.001, "16 T / (pi d cubed)");
}
