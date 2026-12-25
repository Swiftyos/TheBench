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
    let (mut f, n) = beam(s, l, 10); f.fixed[n[0]] = ALL; let m = f.ring(4).unwrap(); let flat: Vec<f64> = m.iter().map(|x| x.hz).collect();
    known("vibration", "first note of a cantilever, Hz", flat[0], 3.51602 * c, 1e-3, "Blevins 3.516"); known("vibration", "same bar on its other edge, Hz", flat[1], 3.51602 * c * 2.0, 1e-3, "Blevins 3.516");
    known("vibration", "second note of a cantilever, Hz", flat[2], 22.0345 * c, 2e-3, "Blevins 22.03");
    f.lumps.push((n[10], 0.3, 0.0)); let mb = s.rho * s.a * l;
    known("vibration", "drone arm with a motor on the end, Hz", f.ring(1).unwrap()[0].hz, (3.0 * s.e * s.iy / ((0.3 + 0.2427 * mb) * l.powi(3))).sqrt() / (2.0 * PI), 2e-3, "Rayleigh, 0.2427 of the beam");
    let (f, _) = beam(s, l, 12); known("vibration", "first note of a free bar in the air, Hz", f.ring(1).unwrap()[0].hz, 22.3733 * c, 2e-3, "Blevins 22.37");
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
    let (t, _) = shear(Section::boxed(0.03, 0.02, 0.0015, e, g, r)); known("frame", "twisting a 30 by 20 mm box, 1.5 mm wall, MPa", t, 5.0 / 1405.2765e-9 / 1e6, 1e-4, "worked out over the section; Bredt's formula for thin tubes gives only the middle of the wall, 11 % less");
    let (t, _) = shear(Section::tube(0.02, 0.01, e, g, r)); known("frame", "twisting a 20 mm rod, MPa", t, 16.0 * 5.0 / (std::f64::consts::PI * 0.02f64.powi(3)) / 1e6, 0.001, "16 T / (pi d cubed)");
}

/// Two ends held or not, and a member between them that's pushed or bent.
fn tubes() -> (Section, Section) { let (e, g, r) = al(); (Section::tube(0.025, 0.0015, e, g, r), Section::tube(0.006, 0.003, e, g, r)) }
#[test] fn a_pulled_neighbour_hides_nothing() {
    // A pole on its foot being squashed, and beside it a thin rod being pulled just as hard. The pole buckles where it would alone.
    let (post, rod) = tubes(); let l = 1.5; let mut f = Frame::default(); let (a, b, c, d) = (f.node(V3::ZERO), f.node(v3(0.0, 0.0, l)), f.node(v3(1.0, 0.0, 0.0)), f.node(v3(1.0, 0.0, l)));
    f.run(a, b, post, V3::X, 8); f.run(c, d, rod, V3::X, 8); f.fixed[a] = [true; 6]; f.fixed[c] = [true; 6]; let euler = PI * PI * post.e * post.iy / (4.0 * l * l);
    let s = f.solve().unwrap(); for pull in [0.0, 100.0, 1500.0, 20000.0] { let r = f.load(&s, &Case { loads: vec![(b, v3(0.0, 0.0, -1000.0), V3::ZERO), (d, v3(0.0, 0.0, pull), V3::ZERO)], felt: V3::ZERO }); let k = f.buckle(&s, &r).expect("it does buckle").0; known("buckling", &format!("pole beside a rod pulled with {pull} N gives way at, N"), k * 1000.0, euler, 0.003, "Euler"); }
    let r = f.load(&s, &Case { loads: vec![(b, v3(0.0, 0.0, 1000.0), V3::ZERO)], felt: V3::ZERO }); assert!(f.buckle(&s, &r).is_none(), "nothing is pushed");
}
#[test] fn deep_beams_roll_over() {
    // A steel ruler on edge, held at one end and loaded at the other through its middle.
    let (e, g) = (210e9, 81e9); let sec = Section::bar(0.002, 0.1, e, g, 0.0); let l = 1.0; let (mut f, ids) = beam(sec, l, 12); f.fixed[0] = [true; 6]; let s = f.solve().unwrap(); let end = *ids.last().unwrap();
    let want = 4.013 * (e * sec.iz * g * sec.j).sqrt() / (l * l) / (1.0 - sec.iz / sec.iy).sqrt() / (1.0 - g * sec.j / (e * sec.iy)).sqrt(); let r = f.load(&s, &Case { loads: vec![(end, v3(0.0, 0.0, -10.0), V3::ZERO)], felt: V3::ZERO }); known("buckling", "deep thin cantilever rolls over at, N", 10.0 * f.buckle(&s, &r).unwrap().0, want, 0.01, "Timoshenko and Gere, Theory of Elastic Stability, 6.3");
    // The same turned on its side, and loaded the other way: the axes of a section mustn't matter.
    let flat = Section::bar(0.1, 0.002, e, g, 0.0); let (mut f, ids) = beam(flat, l, 12); f.fixed[0] = [true; 6]; let s = f.solve().unwrap(); let r = f.load(&s, &Case { loads: vec![(*ids.last().unwrap(), v3(0.0, 10.0, 0.0), V3::ZERO)], felt: V3::ZERO }); known("buckling", "the same beam drawn on its side, N", 10.0 * f.buckle(&s, &r).unwrap().0, want, 0.01, "Timoshenko and Gere, Theory of Elastic Stability, 6.3");
    // Bent evenly between two forks that stop it rolling.
    let (mut f, ids) = beam(sec, l, 12); let end = *ids.last().unwrap(); f.fixed[0] = [true, true, true, true, false, false]; f.fixed[end] = [false, true, true, true, false, false]; let s = f.solve().unwrap(); let r = f.load(&s, &Case { loads: vec![(0, V3::ZERO, v3(0.0, 1.0, 0.0)), (end, V3::ZERO, v3(0.0, -1.0, 0.0))], felt: V3::ZERO });
    let want = PI * (e * sec.iz * g * sec.j).sqrt() / l / (1.0 - sec.iz / sec.iy).sqrt() / (1.0 - g * sec.j / (e * sec.iy)).sqrt(); known("buckling", "evenly bent beam in forks rolls over at, N m", f.buckle(&s, &r).unwrap().0, want, 0.01, "Timoshenko and Gere, Theory of Elastic Stability, 6.2");
    // Round and square ones have no easier way to fall.
    for sec in [Section::tube(0.01, 0.005, e, g, 0.0), Section::bar(0.01, 0.01, e, g, 0.0)] { let (mut f, ids) = beam(sec, l, 8); f.fixed[0] = [true; 6]; let s = f.solve().unwrap(); let r = f.load(&s, &Case { loads: vec![(*ids.last().unwrap(), v3(0.0, 3.0, -10.0), V3::ZERO)], felt: V3::ZERO }); assert!(f.buckle(&s, &r).is_none()); }
}
#[test] fn nonsense_is_refused() {
    let (e, g, r) = al(); let good = Section::tube(0.02, 0.002, e, g, r); for sec in [Section::tube(0.0, 0.001, e, g, r), Section::tube(0.02, 0.0, e, g, r), Section::tube(0.02, -0.001, e, g, r), Section::tube(0.02, 0.002, 0.0, g, r), Section::tube(f64::NAN, 0.002, e, g, r), Section::bar(0.0, 0.01, e, g, r)] { let (mut f, _) = beam(sec, 1.0, 2); f.fixed[0] = [true; 6]; assert!(f.solve().is_err()); assert!(f.ring(2).is_err()); }
    let mut f = Frame::default(); let (a, b) = (f.node(V3::ZERO), f.node(V3::ZERO)); f.member(a, b, good, V3::Z); f.fixed[a] = [true; 6]; assert!(f.solve().is_err(), "no length"); let full = Section::boxed(0.02, 0.03, 0.01, e, g, r); assert!((full.a - 0.0006).abs() < 1e-12, "walls that meet make it solid");
}
#[test] fn slow_things_still_ring() {
    let (e, g, r) = al(); for (d, l) in [(0.1, 50.0), (0.001, 3.0), (0.001, 1.0)] { let sec = Section::tube(d, d * 0.5, e, g, r); let (mut f, ids) = beam(sec, l, 12); f.fixed[0] = [true; 6]; let want = 3.51602 / (2.0 * PI) * (e * sec.iy / (r * sec.a)).sqrt() / (l * l); known("vibration", &format!("a rod {d} m thick and {l} m long, Hz"), f.ring(2).unwrap()[0].hz, want, 0.002, "Blevins 3.516");
        // A stiff stub on the same base mustn't hide it.
        let top = f.node(v3(0.0, 0.0, 0.05)); f.member(0, top, Section::tube(0.02, 0.01, e, g, r), V3::X); let k = f.ring(2).unwrap()[0].hz; assert!((k / want - 1.0).abs() < 0.002, "{k} for {want}"); let _ = ids; }
    // Floating: six ways to drift, none of them a note.
    let sec = Section::tube(0.02, 0.01, e, g, r); let (f, _) = beam(sec, 4.0, 16); let want = 22.3733 / (2.0 * PI) * (e * sec.iy / (r * sec.a)).sqrt() / 16.0; known("vibration", "a long rod floating free, Hz", f.ring(2).unwrap()[0].hz, want, 0.003, "Blevins 22.37");
}
#[test] fn stress_between_the_ends() {
    let (e, g, r) = al(); let sec = Section::tube(0.02, 0.002, e, g, r); let l = 2.0; let (mut f, ids) = beam(sec, l, 1); f.fixed[ids[0]] = [true, true, true, true, false, false]; f.fixed[ids[1]] = [false, true, true, false, false, false]; let s = f.solve().unwrap(); let a = f.load(&s, &Case { loads: vec![], felt: v3(0.0, 0.0, -9.81) });
    known("frame", "stress in the middle of a tube in one piece, MPa", a.stress[0] / 1e6, r * sec.a * 9.81 * l * l / 8.0 * 0.01 / sec.iy / 1e6, 0.001, "w L2 / 8");
    let (mut f, ids) = beam(Section::tube(0.02, 0.01, e, g, r), 1.0, 4); f.fixed[0] = [true; 6]; let s = f.solve().unwrap(); let p = 10.0 / 2f64.sqrt(); let load = |v: V3| f.load(&s, &Case { loads: vec![(*ids.last().unwrap(), v, V3::ZERO)], felt: V3::ZERO }).stress[0]; let (straight, slant) = (load(v3(0.0, 0.0, 10.0)), load(v3(0.0, p, p))); assert!((slant / straight - 1.0).abs() < 1e-9, "a round rod is as strong every way: {straight} {slant}");
}
// ---- places tied to each other by things that give ----
/// A tie that holds every way about as hard as one screw would: `k` sideways along x and z, a lot harder along y.
fn screw(a: usize, b: usize, at: V3, k: f64) -> Tie { Tie { a, b, at, turn: M3::I, k: [k, 100.0 * k, k, 0.0, 0.0, 0.0] } }
#[test] fn a_screwed_corner_gives() {
    // A stick held to a wall by two screws one above the other. It hangs down by its own bend, by both screws giving, and by the turn that makes: 2 k (s/2)^2 for each radian.
    let s = slim(0.018, 0.044); let (l, p, k, gap) = (0.3, 13.0, 1.5e6, 0.026); let (mut f, n) = beam(s, l, 6); let wall = f.node(v3(0.0, 0.05, 0.0)); f.fixed[wall] = ALL;
    let ties = [screw(wall, n[0], v3(0.0, 0.02, gap / 2.0), k), screw(wall, n[0], v3(0.0, 0.02, -gap / 2.0), k)]; f.fixed[n[0]] = [false, true, false, true, false, true];
    let c = Case { loads: vec![(n[6], v3(0.0, 0.0, -p), V3::ZERO)], felt: V3::ZERO }; let a = f.load(&f.solve_tied(&ties).unwrap(), &c);
    let turn = 2.0 * k * (gap / 2.0f64).powi(2); known("frame", "sag of a stick held by two screws, mm", -a.move_[n[6]][2] * 1e3, (p * l.powi(3) / (3.0 * s.e * s.iy) + p / (2.0 * k) + p * l * l / turn) * 1e3, 1e-6, "P L3 / 3EI + P / 2k + P L2 / (k s2 / 2)");
    known("frame", "sideways push on the upper screw, N", a.tied[0][0].abs(), p * l / gap, 1e-6, "P L / s"); known("frame", "what each screw holds up, N", -a.tied[0][2], p / 2.0, 1e-6, "forces balance");
    let r = a.reaction.iter().find(|r| r.0 == wall).unwrap(); known("frame", "what the wall gives back, N", r.1.z, p, 1e-9, "forces balance"); known("frame", "the twist the wall gives back, Nm", -r.2.y, p * l, 1e-6, "P L");
    // One screw lets it turn, so nothing holds it up. Screws a million times stiffer leave only its own bend.
    assert!(f.solve_tied(&ties[..1]).is_err(), "one screw is a pin, and the stick would swing down"); let stiff: Vec<Tie> = ties.iter().map(|t| Tie { k: t.k.map(|x| x * 1e6), ..*t }).collect(); let b = f.load(&f.solve_tied(&stiff).unwrap(), &c); known("frame", "the same with screws a million times stiffer, mm", -b.move_[n[6]][2] * 1e3, (p * l.powi(3) / (3.0 * s.e * s.iy) + (p / (2.0 * k) + p * l * l / turn) / 1e6) * 1e3, 1e-6, "only its own bend is left");
}
#[test] fn sticks_side_by_side_pull_each_other_over() {
    // A stick laid on another and pulled along: the pull runs `e` above the lower one's middle, so it bends as well as stretches.
    let s = slim(0.044, 0.018); let (l, p, k, e) = (0.25, 40.0, 1.5e6, 0.018); let (mut f, n) = beam(s, l, 5); f.fixed[n[0]] = ALL; let top = f.node(v3(l, 0.0, e)); let t = Tie { a: n[5], b: top, at: v3(l, 0.0, e / 2.0), turn: M3::I, k: [k, k, k, 500.0, 500.0, 500.0] };
    let a = f.load(&f.solve_tied(&[t]).unwrap(), &Case { loads: vec![(top, v3(p, 0.0, 0.0), V3::ZERO)], felt: V3::ZERO }); let ei = s.e * s.iy;
    known("frame", "a lapped stick lifts its neighbour's end, mm", -a.move_[n[5]][2] * 1e3, p * e * l * l / (2.0 * ei) * 1e3, 1e-6, "M L2 / 2EI, M = P e");
    known("frame", "and how far it's pulled along, mm", a.move_[top][0] * 1e3, (p * l / (s.e * s.a) + p / k + p * e * l / ei * e + (p * e / 2.0) / 500.0 * e / 2.0) * 1e3, 1e-6, "stretch, the screw's give, and both turns times their arms");
}
#[test] fn tied_things_ring_and_buckle() {
    // Two weights in a row on two springs.
    let (m, k) = (0.4, 9e3); let mut f = Frame::default(); let only = [false, true, true, true, true, true]; let wall = f.node(V3::ZERO); f.fixed[wall] = ALL; let ids: Vec<usize> = (1..3).map(|i| { let n = f.node(v3(i as f64 * 0.1, 0.0, 0.0)); f.fixed[n] = only; f.lumps.push((n, m, 0.0)); n }).collect();
    let on = |a: usize, b: usize, x: f64| Tie { a, b, at: v3(x, 0.0, 0.0), turn: M3::I, k: [k, 0.0, 0.0, 0.0, 0.0, 0.0] }; let r = f.ring_tied(&[on(wall, ids[0], 0.05), on(ids[0], ids[1], 0.15)], 2).unwrap(); let root = 5f64.sqrt();
    for (i, w) in [(3.0 - root) / 2.0, (3.0 + root) / 2.0].into_iter().enumerate() { known("vibration", &format!("two weights on two springs, note {}, Hz", i + 1), r[i].hz, (w * k / m).sqrt() / (2.0 * PI), 1e-6, "k/m (3 -+ root 5) / 2"); }
    // A pole on a springy foot. With c = EI tan(1) / L it gives way at EI / L2.
    let s = slim(0.02, 0.02); let l = 0.7; let (mut f, n) = beam(s, l, 10); let ground = f.node(V3::ZERO); f.fixed[ground] = ALL; f.fixed[n[0]] = [false, false, false, true, false, false]; let c = s.e * s.iy * 1f64.tan() / l; let foot = Tie { a: ground, b: n[0], at: V3::ZERO, turn: M3::I, k: [1e9, 1e9, 1e9, 0.0, c, c] };
    let q = f.solve_tied(&[foot]).unwrap(); let a = f.load(&q, &Case { loads: vec![(n[10], v3(-1.0, 0.0, 0.0), V3::ZERO)], felt: V3::ZERO }); known("buckling", "pole on a foot that gives, gives way at, N", f.buckle(&q, &a).unwrap().0, s.e * s.iy / (l * l), 1e-3, "Timoshenko and Gere: kL tan kL = cL / EI");
}
#[test] fn a_bad_tie_is_refused() { let (mut f, n) = beam(slim(0.02, 0.01), 0.5, 2); f.fixed[n[0]] = ALL; let t = screw(n[0], n[1], V3::ZERO, 1e6); for bad in [Tie { b: n[0], ..t }, Tie { b: 99, ..t }, Tie { k: [f64::NAN; 6], ..t }, Tie { k: [-1.0; 6], ..t }] { assert!(f.solve_tied(&[bad]).is_err()); } assert!(f.solve_tied(&[t]).is_ok()); }
/// When only its notes can't be worked out, the page still gets how strong it is, and a reason to show in place of the notes.
#[test] fn no_notes_is_not_no_answer() {
    use engine::abi::*; let ask = |rho: f64, want: f64| { let t = [vec![2.0], vec![0.0, 0.0, 0.0, 63.0, 0.0, 0.0], vec![0.4, 0.0, 0.0, 0.0, 0.0, 0.0], vec![1.0, 0.0, 1.0, 0.0, 0.02, 0.01, 0.0, 69e9, 26e9, rho, 0.0, 0.0, 1.0, 4.0], vec![1.0, 0.0, 0.0, 0.0, 1.0, 1.0, 0.0, 0.0, -5.0, 0.0, 0.0, 0.0], vec![want]].concat(); let n = frame_run(t.as_ptr(), t.len()); unsafe { (std::slice::from_raw_parts(out(), n).to_vec(), String::from_utf8_lossy(std::slice::from_raw_parts(oops_at(), oops_len())).into_owned()) } };
    // A bar that weighs nothing can bend and break, and has no notes.
    let (plain, _) = ask(0.0, 0.0); let (all, why) = ask(0.0, 3.0); println!("{why}"); assert!(plain.len() > 40); assert_eq!(plain[..plain.len() - 1], all[..all.len() - 1]); assert_eq!((plain[plain.len() - 1], all[all.len() - 1]), (0.0, -1.0)); assert!(why.contains("weighs nothing"), "{why}");
    let (well, _) = ask(2700.0, 3.0); assert_eq!(well[plain.len() - 1], 3.0); assert_eq!(well.len(), plain.len() + 3 * (1 + 5 * 6) + 6);
}
