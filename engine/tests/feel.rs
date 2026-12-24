mod common;
use common::known;
use engine::{field::feel::*, math::*, mesh::{block, drum, Mesh}};
const RHO: f64 = 1270.0; const E: f64 = 1.81e9; const NU: f64 = 0.38;
fn plastic() -> Stuff { Stuff { e: E, nu: NU, rho: RHO, ok: 14e6, long: 14e6, across: 1.0, up: V3::ZERO } }
fn square(a: f64, b: f64) -> Vec<[f64; 2]> { vec![[-a, -b], [a, -b], [a, b], [-a, b]] }
fn round(r: f64) -> Vec<[f64; 2]> { (0..24).map(|i| { let a = i as f64 / 24.0 * std::f64::consts::TAU; [r * a.cos(), r * a.sin()] }).collect() }
/// A bar along x, `t` square, with a pad on each end.
fn bar(l: f64, t: f64, h: f64, deep: f64) -> (Mesh, [Pad; 2], f64) { (block(v3(0.0, -t / 2.0, -t / 2.0), v3(l, t / 2.0, t / 2.0)), [(0.0, -V3::X), (l, V3::X)].map(|(x, out)| Pad { at: v3(x, 0.0, 0.0), out, up: V3::Z, line: square(t / 2.0, t / 2.0), deep, foot: None, firm: false }), h) }
fn on(a: (V3, V3), b: (V3, V3)) -> Case { Case { on: vec![(0, a.0, a.1), (1, b.0, b.1)], ..Default::default() } }

/// Nothing holds these parts. On one cube size in a hundred or so, rounding used to make the outright solver send one off to nowhere. 100 N on an 80 x 40 x 32 mm block, 0.078 MPa, and 0.5 N m, on 40 sizes of cube. Most don't fit the block, so what they read at its ends is up to a third high.
#[test] fn any_size() {
    let (l, w, t) = (0.08, 0.04, 0.032); let m = block(V3::ZERO, v3(l, w, t)); let mut most = 0; for h in (0..40).map(|i| 1.9e-3 * 1.02f64.powi(i)) { for deep in [0.0, 0.004] {
        let p = [(0.0, -V3::X), (l, V3::X)].map(|(x, out)| Pad { at: v3(x, w / 2.0, t / 2.0), out, up: V3::Z, line: square(w / 2.0, t / 2.0), deep, foot: None, firm: false }); let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap();
        for (f_, m_) in [(V3::X * 100.0, V3::ZERO), (V3::ZERO, V3::Y * 0.5), (V3::ZERO, V3::X * 0.5)] { let was = f.rounds; let c = on((f_, m_), (-f_, -m_)); let s = f.worst(&[c]).unwrap()[0].stress / 1e6; most = most.max(f.rounds - was); assert!((0.07..0.12).contains(&s), "{h} {deep}: {s} MPa"); } } }
    println!("240 sums, {most} rounds at most"); assert!(most <= 8);
}
#[test] fn pulled() {
    let (l, t) = (0.1, 0.01); let (m, p, h) = bar(l, t, 1e-3, 0.0); let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap(); let c = on((-V3::X * 100.0, V3::ZERO), (V3::X * 100.0, V3::ZERO)); let w = f.worst(&[c.clone()]).unwrap()[0];
    println!("{w:?} kg {} cubes {} rounds {}", f.kg, f.cubes, f.rounds); known("feel", "a bar pulled at both ends, MPa", w.stress / 1e6, 1.0, 1e-2, "F / A"); known("feel", "its weight, g", f.kg * 1e3, 12.7, 1e-3, "volume x density");
    let (d, _) = f.far(&c, 0, 1, None).unwrap(); known("feel", "how far it stretches, um", d.x * 1e6, 100.0 * l / (E * t * t) * 1e6, 5e-3, "F L / E A");
}
#[test] fn bent() {
    let (l, t) = (0.1, 0.01); let (m, p, h) = bar(l, t, 1e-3, 2e-3); let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap(); let c = on((V3::ZERO, -V3::Y * 0.5), (V3::ZERO, V3::Y * 0.5)); let w = f.worst(&[c.clone()]).unwrap()[0];
    println!("{w:?} rounds {}", f.rounds); known("feel", "a bar bent by a twist at each end, MPa", w.stress / 1e6, 3.0, 1e-2, "6 M / b t2"); let (_, a) = f.far(&c, 0, 1, None).unwrap(); known("feel", "how far its ends turn, mrad", a.y * 1e3, 0.5 * (l - 4.0 / 3.0 * 2e-3) / (E * t.powi(4) / 12.0) * 1e3, 1e-2, "M L / E I");
}
#[test] fn twisted() {
    let (l, t) = (0.1, 0.01); let (m, p, h) = bar(l, t, 0.5e-3, 5e-3); let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap(); let c = on((V3::ZERO, -V3::X * 0.5), (V3::ZERO, V3::X * 0.5)); let w = f.worst(&[c.clone()]).unwrap()[0];
    println!("{w:?} rounds {}", f.rounds); known("feel", "a square bar twisted, MPa", w.stress / 1e6 / 3f64.sqrt(), 0.5 / (0.2082 * t.powi(3)) / 1e6, 3e-2, "Timoshenko: T / 0.208 a3"); let (_, a) = f.far(&c, 0, 1, None).unwrap(); let g = E / 2.0 / (1.0 + NU); known("feel", "how far one end turns, mrad", a.x * 1e3, 0.5 * (l - 4.0 / 3.0 * 5e-3) / (0.1406 * t.powi(4) * g) * 1e3, 1e-2, "Timoshenko: T L / 0.1406 a4 G");
}
/// A twist mustn't push, and must come out as big as it was asked for, however roughly the cubes fit the pad.
#[test] fn pure_twist() {
    let m = block(v3(0.0, 0.0, 0.0), v3(0.04, 0.03, 0.02)); let s = 0.3f64; for (line, name) in [(round(0.0037), "round"), (square(0.0061, 0.0023), "oblong"), (vec![[-0.004, -0.003], [0.005, -0.003], [0.0, 0.006]], "three-sided")] {
        let p = Pad { at: v3(0.0171, 0.0133, 0.02), out: V3::Z, up: v3(s.sin(), s.cos(), 0.0), line, deep: 0.0033, foot: None, firm: false }; let f = Feel::new(&m, 1.7e-3, plastic(), &[p], None, 2e-3).unwrap();
        for a in [V3::X, V3::Y, V3::Z] { let (n, t) = f.lands(0, V3::ZERO, a * 0.7); println!("{name} {n:?} {t:?}"); assert!(n.norm() < 1e-3 * 0.7 / 0.004, "{name}: a pure twist pushes {n:?}"); assert!((t - a * 0.7).norm() < 1e-3 * 0.7, "{name}: {t:?}"); let (n, t) = f.lands(0, a * 9.0, V3::ZERO); assert!((n - a * 9.0).norm() < 9e-3 && t.norm() < 1e-3 * 9.0 * 0.004, "{name}: {n:?} {t:?}"); }
        let c = Case { on: vec![(0, v3(3.0, -8.0, 5.0), v3(0.1, 0.3, -0.7))], spin: v3(20.0, -50.0, 90.0), ..Default::default() }; let (a, b) = f.over(&c); println!("left over {a:.1e} {b:.1e}"); assert!(a < 1e-3 && b < 1e-3, "{a} {b}");
    }
}
#[test] fn spinning() {
    let (l, w_) = (0.1, 300.0); for h in [1e-3, 2e-3] { let (m, p, _) = bar(l, 0.01, h, 2e-3); let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap(); let c = Case { on: vec![], spin: V3::Z * w_, ..Default::default() }; let w = f.worst(&[c]).unwrap()[0]; println!("{w:?} rounds {}", f.rounds); known("feel", "a bar spinning about its middle, kPa", w.stress / 1e3, RHO * w_ * w_ * l * l / 8.0 / 1e3, 1e-2, "rho w2 L2 / 8"); assert!((w.at.x - l / 2.0).abs() < 0.1 * l); }
}
/// Thrown about in the air by a big push on one end and a smaller one on the other: only its own mass pushes back.
#[test] fn thrown() {
    let (l, t) = (0.1, 0.01); let (m, p, h) = bar(l, t, 1e-3, 1e-3); let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap(); let kg = RHO * l * t * t; for (a, b) in [(20.0, 0.0), (20.0, 8.0), (20.0, -20.0)] {
        let w = f.worst(&[on((V3::Z * a, V3::ZERO), (V3::Z * b, V3::ZERO))]).unwrap()[0]; let up = (a + b) / kg; let spin = (b - a) * l / 2.0 / (kg * (l * l + t * t) / 12.0); let c = RHO * t.powi(4) / 12.0 * spin; // going up, turning, and what the turning takes in each slice
        let most = (0..=1000).map(|i| { let x = i as f64 / 1000.0 * l; let u = kg / l; (a * x - u * (up * x * x / 2.0 + spin * (x.powi(3) / 6.0 - l / 2.0 * x * x / 2.0)) + c * x).abs() }).fold(0.0, f64::max); println!("{w:?}"); known("feel", &format!("a bar thrown by {a} N and {b} N on its ends, MPa"), w.stress / 1e6, 6.0 * most / t.powi(3) / 1e6, 2e-2, "beam sum with its own mass");
    }
}
fn bracket() -> (Mesh, Vec<Pad>) { let l = [[0.0, 0.0], [0.05, 0.0], [0.05, 0.008], [0.008, 0.008], [0.008, 0.04], [0.0, 0.04]]; let w = 0.02; let mut v: Vec<V3> = l.iter().map(|p| v3(p[0], 0.0, p[1])).collect(); v.extend(l.iter().map(|p| v3(p[0], w, p[1]))); let n = 6u32; let mut t: Vec<[u32; 3]> = vec![]; for i in 0..n { let j = (i + 1) % n; t.push([i, j, n + j]); t.push([i, n + j, n + i]); } for q in [[0u32, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]] { t.push([q[0], q[2], q[1]]); t.push([n + q[0], n + q[1], n + q[2]]); }
    let mut m = Mesh { v, t }; if m.bulk().0 < 0.0 { for t in &mut m.t { t.swap(1, 2); } } (m, vec![Pad { at: v3(0.0, w / 2.0, 0.032), out: -V3::X, up: V3::Z, line: round(0.004), deep: 0.005, foot: None, firm: false }, Pad { at: v3(0.042, w / 2.0, 0.0), out: -V3::Z, up: V3::X, line: round(0.005), deep: 0.005, foot: None, firm: false }]) }
/// Any moment is a sum of single answers. That has to come to the same as solving it in one go.
#[test] fn sums() {
    let (m, p) = bracket(); let mut f = Feel::new(&m, 1.5e-3, Stuff { across: 0.5, up: V3::Z, ..plastic() }, &p, None, 2e-3).unwrap(); let mut off = 0.0f64; for i in 0..6 { let s = |k: usize| ((i * 7 + k * 5) as f64 * 1.3).sin(); let v = |k: usize| v3(s(k), s(k + 1), s(k + 2)); let c = Case { on: vec![(0, v(0) * 30.0, v(3) * 0.4), (1, v(6) * 30.0, v(9) * 0.4)], spin: v(12) * 100.0, ..Default::default() }; let (a, b) = (f.worst(&[c.clone()]).unwrap()[0], f.direct(&c).unwrap()); println!("{a:?} {b:?}"); off = off.max((a.share / b.share - 1.0).abs()); } println!("off {off:.1e}"); assert!(off < 5e-3, "{off}");
}
/// At a sharp inside corner stress has no end to it. Averaged over 2 mm it has.
#[test] fn settles() {
    let (m, p) = bracket(); let c = on((v3(60.0, 0.0, 0.0), V3::ZERO), (v3(0.0, 0.0, 60.0), V3::ZERO)); let l: Vec<f64> = [2e-3, 1e-3, 0.5e-3].iter().map(|h| { let mut f = Feel::new(&m, *h, plastic(), &p, None, 2e-3).unwrap(); let w = f.worst(&[c.clone()]).unwrap()[0]; println!("{h} {w:?} {} cubes {} rounds", f.cubes, f.rounds); w.stress }).collect(); println!("{l:?}"); assert!((l[1] / l[2] - 1.0).abs() < 0.08, "{l:?}");
}
/// Turned any way in space, a bar is still the same bar.
#[test] fn askew() {
    let (l, t) = (0.1, 0.01); let (m, p, h) = bar(l, t, 1e-3, 2e-3); let r = M3::turn(v3(1.0, 2.0, -0.5).unit(), 0.9); let shift = v3(0.3, -0.2, 0.1); let m = Mesh { v: m.v.iter().map(|q| r * *q + shift).collect(), t: m.t }; let p = p.map(|q| Pad { at: r * q.at + shift, out: r * q.out, up: r * q.up, ..q });
    let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap(); let c = on((V3::ZERO, r * (-V3::Y * 0.5)), (V3::ZERO, r * (V3::Y * 0.5))); let w = f.worst(&[c.clone()]).unwrap()[0]; println!("{w:?}"); known("feel", "the same bar lying askew, bent, MPa", w.stress / 1e6, 3.0, 1e-2, "6 M / b t2");
    let d = drum(0.005, 0.1, 48); let d = Mesh { v: d.v.iter().map(|q| r * *q + shift).collect(), t: d.t }; let q = [(0.0, -V3::Z), (0.1, V3::Z)].map(|(z, out)| Pad { at: r * v3(0.0, 0.0, z) + shift, out: r * out, up: r * V3::X, line: round(0.005), deep: 0.005, foot: None, firm: false }); let mut f = Feel::new(&d, 0.8e-3, plastic(), &q, None, 2e-3).unwrap(); let c = on((V3::ZERO, r * (-V3::Z * 0.3)), (V3::ZERO, r * (V3::Z * 0.3))); let w = f.worst(&[c.clone()]).unwrap()[0]; println!("{w:?}"); let (_, a) = f.far(&c, 0, 1, None).unwrap(); let g = E / 2.0 / (1.0 + NU); known("feel", "a round bar lying askew, twisted, mrad", a.dot(r * V3::Z) * 1e3, 0.3 * (0.1 - 4.0 / 3.0 * 0.005) / (g * std::f64::consts::PI / 2.0 * 0.005f64.powi(4)) * 1e3, 3e-2, "T L / G J"); known("feel", "and the stress at its skin, MPa", w.stress / 1e6 / 3f64.sqrt(), 2.0 * 0.3 / (std::f64::consts::PI * 0.005f64.powi(3)) / 1e6, 5e-2, "2 T / pi r3");
}
/// A thin strip squashed end on bows out at pi2 E I / L2, whichever way it's thinnest.
#[test] fn bows() {
    let (l, w, t) = (0.12, 0.012, 0.003); for (h, tol) in [(1e-3, 2e-2), (0.75e-3, 2e-2)] { let m = block(v3(0.0, -w / 2.0, -t / 2.0), v3(l, w / 2.0, t / 2.0)); let p = [(0.0, -V3::X), (l, V3::X)].map(|(x, out)| Pad { at: v3(x, 0.0, 0.0), out, up: V3::Z, line: square(w / 2.0, t / 2.0), deep: 0.0, foot: None, firm: false }); let mut f = Feel::new(&m, h, plastic(), &p, None, 2e-3).unwrap(); let c = on((V3::X * 10.0, V3::ZERO), (-V3::X * 10.0, V3::ZERO)); let (n, at, it) = f.bow(&c, 1e-3, 40).unwrap(); println!("{n} {at:?} {it} steps, {} rounds", f.rounds); known("feel", "a strip squashed until it bows, N", n * 10.0, std::f64::consts::PI.powi(2) * E * w * t.powi(3) / 12.0 / (l * l), tol, "Euler"); assert!((at.x - l / 2.0).abs() < 0.1 * l, "{at:?}");
        for end in [0, 1] { let (n, at, it) = f.bow_on(&c, &Base::One(end), 1e-3, 40).unwrap(); println!("held at end {end} only: {n} {at:?} {it} steps"); known("feel", "a strip on end with a weight on its loose top, until it bows, N", n * 10.0, std::f64::consts::PI.powi(2) * E * w * t.powi(3) / 12.0 / (4.0 * l * l), tol, "Euler"); assert!((at.x - if end == 0 { l } else { 0.0 }).abs() < 0.1 * l, "the loose end goes farthest: {at:?}"); }
        let c = on((-V3::X * 10.0, V3::ZERO), (V3::X * 10.0, V3::ZERO)); let (n, _, _) = f.bow(&c, 1e-3, 40).unwrap(); assert!(n > 1e3, "pulled straight it never bows: {n}"); }
}
/// A table on four feet with a push over one corner: the floor's pushes add up to the load, none of them pulls, and it bends like a plank on its feet.
#[test] fn stands() {
    let (l, w, t) = (0.2, 0.02, 0.01); let m = block(v3(0.0, 0.0, 0.0), v3(l, w, t)); let foot = |x: f64, y: f64| Pad { at: v3(x, y, 0.0), out: -V3::Z, up: V3::X, line: round(0.004), deep: 0.002, foot: Some(0.4), firm: false }; let mut p: Vec<Pad> = [(0.01, 0.005), (0.19, 0.005), (0.01, 0.015), (0.19, 0.015)].map(|(x, y)| foot(x, y)).to_vec(); p.push(Pad { at: v3(l / 2.0, w / 2.0, t), out: V3::Z, up: V3::X, line: square(0.01, 0.001), deep: 0.0, foot: None, firm: false });
    let mut f = Feel::new(&m, 1e-3, plastic(), &p, None, 2e-3).unwrap(); let c = Case { on: vec![(4, -V3::Z * 100.0, V3::ZERO)], g: -V3::Z * 9.81, ..Default::default() }; let w_ = f.worst(&[c.clone()]).unwrap()[0]; println!("{w_:?}"); let q = f.kg * 9.81 / l; let span = 0.18; let most = 100.0 * span / 4.0 + q * (span * span / 8.0 - 0.01 * 0.01 / 2.0); known("feel", "a plank on four feet pushed in the middle, MPa", w_.stress / 1e6, 6.0 * most / (w * t * t) / 1e6, 4e-2, "F L / 4 and its own weight, over b h2 / 6");
}
/// A goalpost pushed sideways at its beam. With its feet screwed to something stiff each foot is held from turning; with nothing to tie them they turn as if on hinges, and it sways four times as far.
#[test] fn firm() {
    let (h, t, w, push) = (0.1f64, 0.005f64, 0.01f64, 5.0f64); let (a, b) = (0.05 - t / 2.0, 0.05 + t / 2.0); let line = [[-b, 0.0], [-a, 0.0], [-a, h - t / 2.0], [a, h - t / 2.0], [a, 0.0], [b, 0.0], [b, h + t / 2.0], [-b, h + t / 2.0]]; let mut v = vec![]; for y in [-w / 2.0, w / 2.0] { for p in line { v.push(v3(p[0], y, p[1])); } }
    let face = [[0u32, 1, 2], [0, 2, 7], [2, 3, 6], [2, 6, 7], [3, 4, 5], [3, 5, 6]]; let mut f: Vec<[u32; 3]> = face.iter().flat_map(|q| [*q, [q[0] + 8, q[2] + 8, q[1] + 8]]).collect(); for i in 0..8u32 { let j = (i + 1) % 8; f.push([i, j + 8, j]); f.push([i, i + 8, j + 8]); } let m = Mesh { v, t: f }; assert!(m.bulk().0 > 0.0);
    let i = w * t.powi(3) / 12.0; for (firm, want, name) in [(true, 5.0 / 84.0, "a goalpost with its feet screwed down"), (false, 0.25, "with its feet free to turn")] {
        let pads = [Pad { at: V3::ZERO, out: -V3::Z, up: V3::X, line: square(w / 2.0, b), deep: 0.0, foot: None, firm }, Pad { at: v3(0.0, 0.0, h + t / 2.0), out: V3::Z, up: V3::X, line: square(w / 2.0, 0.01), deep: t, foot: None, firm: false }]; let c = on((-V3::X * push, -V3::Y * push * h), (V3::X * push, -V3::Y * (push * t / 2.0)));
        let mut f = Feel::new(&m, 0.834e-3, plastic(), &pads, None, 2e-3).unwrap(); let d = f.far(&c, 0, 1, Some(v3(0.0, 0.0, h))).unwrap().0; println!("moves {d:?} rounds {}", f.rounds); let (o, q) = f.over(&c); assert!(o < 1e-9 && q < 1e-9); known("feel", &format!("{name}: how far it sways, mm"), d.x * 1e3, want * push * h.powi(3) / (E * i) * 1e3, 4e-2, "portal frame by slopes: P h3 (3k + 2) / 12 E I (6k + 1), and P h3 (2 + 1/k) / 12 E I on hinges");
    }
}
#[test] #[ignore] fn how_long() {
    let (m, p) = bracket(); for h in [2e-3, 1e-3, 0.5e-3] { let t = std::time::Instant::now(); let mut f = Feel::new(&m, h, Stuff { across: 0.5, up: V3::Z, ..plastic() }, &p, None, 2e-3).unwrap(); let a = t.elapsed(); let s = |i: usize, k: usize| ((i * 7 + k * 5) as f64 * 1.3).sin(); let cases: Vec<Case> = (0..1000).map(|i| { let v = |k: usize| v3(s(i, k), s(i, k + 1), s(i, k + 2)); Case { on: vec![(0, v(0) * 30.0, v(3) * 0.4), (1, v(6) * 30.0, v(9) * 0.4)], spin: v(12) * 100.0, ..Default::default() } }).collect();
        let t = std::time::Instant::now(); f.worst(&cases[..1]).unwrap(); let b = t.elapsed(); let t = std::time::Instant::now(); f.worst(&cases).unwrap(); let c = t.elapsed(); let t = std::time::Instant::now(); let w = f.bow(&cases[0], 1e-2, 30).unwrap(); println!("{h}: {} cubes, laid out {a:?}, 18 answers {b:?} ({} rounds), 1000 moments {c:?}, bow {:?} {w:?}", f.cubes, f.rounds, t.elapsed()); }
}
