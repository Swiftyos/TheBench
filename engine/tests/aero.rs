mod common;
use common::known;
use engine::{aero::*, math::*};
const PI: f64 = std::f64::consts::PI;
fn wing(ar: f64, taper: f64, sweep: f64, ns: usize, nc: usize) -> Vec<Patch> { let b: f64 = 2.0; let c = 2.0 * b / (ar * (1.0 + taper)); [1.0, -1.0].iter().map(|s| Patch { lead: [V3::ZERO, v3(-(b / 2.0) * sweep.tan() - (c * taper - c) * -0.25 * 1.0, s * b / 2.0, 0.0)], chord: [c, c * taper], twist: [0.0; 2], ns, nc, flap: 0.0, channel: -1, mirror: 1.0, tip: true }).collect() }

#[test] fn wings_lift() {
    // Warren 12: aspect 2.83, front edge swept 53.54 degrees, chords 1.5 and 0.5. Moment about the nose, on the average chord.
    let h = 2f64.sqrt(); let ps: Vec<Patch> = [1.0, -1.0].iter().map(|s| Patch { lead: [V3::ZERO, v3(-1.91421, s * h, 0.0)], chord: [1.5, 0.5], twist: [0.0; 2], ns: 14, nc: 8, flap: 0.0, channel: -1, mirror: 1.0, tip: true }).collect();
    let l = Lattice::new(&ps, 2).unwrap(); let (cla, np, _) = l.summary(V3::ZERO); let src = "Mason, Applied Computational Aerodynamics, fig 6-33";
    known("wings", "lift slope of the Warren 12 check wing, per rad", cla, 2.743, 0.02, src); known("wings", "nose-down slope of that wing, per rad", np * cla, -3.10, 0.03, src);
    let l = Lattice::new(&wing(6.576, 1.0, 0.0, 16, 6), 2).unwrap(); known("wings", "lift slope of a straight wing, aspect 6.58, per rad", l.summary(V3::ZERO).0, 4.36, 0.015, "converged flat plate, arXiv 2610.20629");
    let l = Lattice::new(&wing(0.2, 1.0, 0.0, 10, 20), 2).unwrap(); known("wings", "lift slope of a very slender wing, per rad", l.summary(V3::ZERO).0, PI * 0.1, 0.03, "slender wing theory, pi A / 2");
}
#[test] fn oval_wing_wastes_least() {
    // An elliptical wing makes the least drag for its lift: k = 1 / (pi A). Built from eight tapered pieces a side.
    let (b, c0, n) = (2.0, 0.25, 10); let mut ps = vec![]; let ch = |y: f64| c0 * (1.0 - (2.0 * y / b).powi(2)).max(0.0).sqrt(); let at = |i: usize| b / 2.0 * (PI / 2.0 * i as f64 / n as f64).sin() * 0.9999;
    for s in [1.0, -1.0] { for i in 0..n { let (y0, y1) = (at(i), at(i + 1)); ps.push(Patch { lead: [v3(ch(y0) * 0.25, s * y0, 0.0), v3(ch(y1) * 0.25, s * y1, 0.0)], chord: [ch(y0), ch(y1).max(1e-4)], twist: [0.0; 2], ns: 2, nc: 3, flap: 0.0, channel: -1, mirror: 1.0, tip: i == n - 1 }); } }
    let l = Lattice::new(&ps, ps.len()).unwrap(); let (cla, _, k) = l.summary(V3::ZERO); let ar = b * b / l.area; known("wings", "wing efficiency of an oval wing", 1.0 / (PI * ar * k), 1.0, 0.02, "Prandtl: the oval wing is best"); known("wings", "lift slope of an oval wing, aspect 10, per rad", cla, 2.0 * PI * ar / (ar + 2.0), 0.03, "Prandtl lifting line");
}
#[test] fn tail_steadies_the_plane() {
    let mut ps = wing(6.0, 1.0, 0.0, 10, 4); let about = v3(-0.1, 0.0, 0.0); let (_, np0, _) = Lattice::new(&ps, 2).unwrap().summary(about);
    for s in [1.0, -1.0] { ps.push(Patch { lead: [v3(-1.2, 0.0, 0.05), v3(-1.2, s * 0.35, 0.05)], chord: [0.18, 0.18], twist: [0.0; 2], ns: 6, nc: 3, flap: 0.4, channel: 0, mirror: 1.0, tip: true }); }
    let l = Lattice::new(&ps, 2).unwrap(); let (_, np1, _) = l.summary(about); assert!(np1 < np0 - 0.05, "a tail moves the balance point back: {np0} to {np1}");
    let (a, b) = (l.fly(0.0, 0.0, V3::ZERO, &[0.0], about), l.fly(0.0, 0.0, V3::ZERO, &[0.1], about)); assert!(b.f.z > a.f.z && b.m.y > a.m.y, "elevator down lifts the tail and drops the nose");
    let roll = l.fly(0.0, 0.0, v3(0.3, 0.0, 0.0), &[0.0], about); assert!(roll.m.x < 0.0, "wings resist rolling");
}
#[test] fn propellers_push() {
    // Known by their labels, and run in the wind tunnel by UIUC. The blade constants were fitted with these among 36 (examples/fit_props.py). The test below hides each one from its own guess.
    let uiuc = "UIUC wind tunnel, Brandt and Selig 2011"; let inch = 0.0254; let rho = 1.225; let of = |d: f64, p: f64, m: Make| Prop::typical(d * inch, p * inch, 2.0, m);
    for (name, p, rpm, j, ct, cp) in [("10x4.7 slow flyer standing still", of(10.0, 4.7, Make::Slow), 5960.0, 0.0, 0.1278, 0.0520), ("10x4.7 slow flyer flying at J 0.458", of(10.0, 4.7, Make::Slow), 6020.0, 0.458, 0.0519, 0.0366), ("8x3.8 slow flyer standing still", of(8.0, 3.8, Make::Slow), 5946.0, 0.0, 0.1077, 0.0460),
        ("10x5 electric standing still", of(10.0, 5.0, Make::Electric), 5869.0, 0.0, 0.0977, 0.0373), ("10x5 electric flying at J 0.401", of(10.0, 5.0, Make::Electric), 5000.0, 0.401, 0.0451, 0.0291), ("8x4 electric standing still", of(8.0, 4.0, Make::Electric), 5938.0, 0.0, 0.0955, 0.0400), ("18x8 electric standing still", of(18.0, 8.0, Make::Electric), 4446.667, 0.0, 0.091241, 0.026248), ("21x13 electric standing still", of(21.0, 13.0, Make::Electric), 2460.0, 0.0, 0.108242, 0.036183), ("5.1x2.8 small standing still", of(5.118, 2.756, Make::Small), 6936.667, 0.0, 0.106771, 0.046841), ("11x5 sport standing still", of(11.0, 5.0, Make::Sport), 6000.0, 0.0, 0.1022, 0.0387)] {
        let n: f64 = rpm / 60.0; let s = p.run(n, j * n * p.d, rho); known("propeller", &format!("{name}, thrust number"), s.ct, ct, 0.08, uiuc); known("propeller", &format!("{name}, power number"), s.cp, cp, 0.08, uiuc);
        if j == 0.0 { let fom = s.ct.powf(1.5) * (2.0 / PI).sqrt() / s.cp; assert!(fom > 0.4 && fom < 0.8, "no propeller beats the ideal disc: {fom}"); }
    }
}
#[test] fn turbine_makes_its_thrust() {
    // JetCat P100-RX-BL page: 100 N, 0.23 kg/s, pressure ratio 2.9, exhaust 480 to 720 C at 1565 km/h, 390 ml/min of kerosene (0.8 kg/l) flat out
    let t = Turbine { ratio: 2.9, hot: 1080.0, flow: 0.23, squeeze: 0.74, drive: 0.8, burn: 0.95 }; let b = t.run(1.0, 0.0, 288.15, 101325.0); println!("{b:?}");
    known("turbine", "thrust of a 100 N class engine, N", b.thrust, 100.0, 0.05, "JetCat P100-RX-BL page"); known("turbine", "fuel flow flat out, g/s", b.fuel * 1e3, 5.2, 0.12, "JetCat P100-RX-BL page"); known("turbine", "exhaust speed flat out, m/s", b.exhaust, 1565.0 / 3.6, 0.03, "JetCat P100-RX-BL page"); assert!(b.egt > 480.0 && b.egt < 720.0);
    let fast = t.run(1.0, 60.0, 288.15, 101325.0); assert!(fast.thrust < b.thrust && t.run(0.35, 0.0, 288.15, 101325.0).thrust < 12.0);
}

#[test] fn every_propeller_in_the_tunnel() {
    // Every run in data/uiuc_apc.txt: with that propeller's own trim, then guessed with it hidden. Limits are what it manages today, rounded up. Tighten them when it gets better.
    // Flying numbers get small, so they're held to no less than about a third of a usual one. fit_props.py leaves each out of the whole fit, which is a little harder still.
    let (mut id, mut d, mut p, mut blades, mut make) = (0, 0.0, 0.0, 2.0, Make::Slow); let mut all = vec![vec![]; 12];
    for l in include_str!("data/uiuc_apc.txt").lines() {
        let w: Vec<&str> = l.split_whitespace().collect(); let n: Vec<f64> = w[1..].iter().filter_map(|x| x.trim_start_matches('=').parse().ok()).collect();
        let rows: Vec<[f64; 4]> = match w[0] { "P" => { id = n[0] as usize - 1; (d, p, blades) = (n[1] * 0.0254, n[2] * 0.0254, n[4]); make = match w[2] { "sf" => Make::Slow, "sp" => Make::Sport, "s" => Make::Small, _ => Make::Electric }; continue }
            "S" => vec![[n[0], 0.0, n[1], n[2]]], "F" => n[1..].chunks(3).map(|c| [n[0], c[0], c[1], c[2]]).collect(), _ => continue };
        let r = RUN[id]; assert!(r.0 == make && (r.1[0] * 0.0254 - d).abs() < 1e-9); let own = Prop::trimmed(d, p, blades, make, [r.1[2], r.1[3], r.1[4]]);
        for (k, q) in [own, Prop::guess(d, p, blades, make, |i| i != id)].iter().enumerate() { for r in &rows { let s = q.run(r[0] / 60.0, r[1] * r[0] / 60.0 * d, 1.225); let at = k * 6 + if make == Make::Small { 4 } else { (w[0] == "F") as usize * 2 }; all[at].push(((s.ct - r[2]) / r[2].max(0.04)).abs()); all[at + 1].push(((s.cp - r[3]) / r[3].max(0.02)).abs()); } }
    }
    let mut bad = vec![];
    for (e, (mean, worst, what)) in all.iter().zip([(0.025, 0.11, "thrust still"), (0.031, 0.19, "power still"), (0.033, 0.11, "thrust flying"), (0.03, 0.12, "power flying"), (0.025, 0.105, "small, thrust"), (0.027, 0.12, "small, power"),
        (0.06, 0.2, "unseen, thrust still"), (0.08, 0.3, "unseen, power still"), (0.15, 0.6, "unseen, thrust flying"), (0.15, 0.6, "unseen, power flying"), (0.25, 0.6, "unseen, small, thrust"), (0.28, 0.7, "unseen, small, power")]) {
        let (m, x) = (e.iter().sum::<f64>() / e.len() as f64, e.iter().cloned().fold(0.0, f64::max)); println!("{what}: {m:.4} {x:.4} of {}", e.len()); if !(e.len() >= 40 && m < mean && x < worst) { bad.push(what); }
    }
    assert!(bad.is_empty(), "further out than it was: {bad:?}");
}
#[test] fn no_jump_between_makes() {
    // Going up a quarter of an inch at a time never changes the thrust or power number by more than a tenth. Where one make was measured, that's what the app gets.
    for wide in [true, false] { for deep in [0.4, 0.55, 0.7] { let mut was: Option<Spin> = None; let mut inch = 3.0; while inch < 24.0 { let d = inch * 0.0254; let s = Prop::label(d, d * deep, 2.0, wide).run(80.0 / (PI * d), 0.0, 1.225);
        if let Some(w) = was { assert!((s.ct / w.ct - 1.0).abs() < 0.08 && (s.cp / w.cp - 1.0).abs() < 0.1, "{wide} {deep} at {inch} inch: thrust {} after {}, power {} after {}", s.ct, w.ct, s.cp, w.cp); } was = Some(s); inch += 0.25; } } }
    for (inch, wide, m) in [(4.5, true, Make::Small), (9.0, true, Make::Slow), (10.0, false, Make::Electric), (18.0, true, Make::Electric)] { let d = inch * 0.0254; let (a, b) = (Prop::label(d, d * 0.5, 2.0, wide).run(80.0, 0.0, 1.225), Prop::typical(d, d * 0.5, 2.0, m).run(80.0, 0.0, 1.225)); assert!((a.ct - b.ct).abs() < 1e-12 && (a.cp - b.cp).abs() < 1e-12); }
}
#[test] fn propellers_past_what_was_measured() {
    // From a 2 inch whoop to a 30 inch lifter, crawling to nearly as fast as sound: always a sensible push, never better than the ideal disc, more push for more turns, and never a jump up as it flies faster. (Once it's dragged round like a windmill, stalling can go either way.)
    for make in [Make::Electric, Make::Slow, Make::Sport, Make::Small] { for d in [2.0, 3.0, 5.0, 8.0, 14.0, 20.0, 30.0] { for deep in [0.3, 0.5, 0.7, 1.0, 1.2] { for blades in [2.0, 3.0, 4.0] {
        let p = Prop::typical(d * 0.0254, d * deep * 0.0254, blades, make); let mut last = 0.0;
        for tip in [20.0, 60.0, 120.0, 200.0, 270.0] { let n = tip / (PI * p.d); let s = p.run(n, 0.0, 1.225); let fom = s.ct.powf(1.5) * (2.0 / PI).sqrt() / s.cp; assert!(s.thrust > last && fom > 0.05 && fom < 0.88, "{make:?} {d} inch, pitch {deep}, {blades} blades, tip {tip} m/s: thrust {} merit {fom}", s.thrust); last = s.thrust;
            let mut was = s.ct; for j in 1..=16 { let f = p.run(n, j as f64 * 0.1 * n * p.d, 1.225); assert!(f.ct.is_finite() && f.cp.is_finite() && (was < 0.0 || f.ct < was + 0.03), "{make:?} {d} inch, pitch {deep}, J {}: {} after {was}", j as f64 * 0.1, f.ct); was = f.ct; if f.ct > 0.0 { assert!(f.ct * j as f64 * 0.1 / f.cp < 0.95, "gives back more than it's given"); } } }
    } } } }
}

#[test] fn a_tail_in_the_wings_own_plane() {
    // No pair of surfaces can beat an even spread of lift across the widest of them, however the strips fall.
    let pair = |x: f64, z: f64, half: f64, chord: f64, ns: usize| [1.0, -1.0].map(|s| Patch { lead: [v3(x, 0.0, z), v3(x, s * half, z)], chord: [chord; 2], twist: [0.0; 2], ns, nc: 4, flap: 0.0, channel: -1, mirror: 1.0, tip: true });
    let floor = 1.0 / (std::f64::consts::PI * 8.0); for z in [0.0, 0.001, 0.02, 0.1] { let all: Vec<_> = [(8, 5), (14, 8), (14, 9), (14, 13), (24, 16), (31, 19)].iter().map(|&(a, b)| { let mut p = pair(0.0, 0.0, 4.0, 1.0, a).to_vec(); p.extend(pair(-4.0, z, 1.5, 0.6, b)); Lattice::new(&p, 2).unwrap().summary(V3::ZERO) }).collect();
        for s in &all { assert!(s.2 > floor && s.2 < floor * 1.1, "drag factor {} at height {z}", s.2); assert!((s.1 + 0.698).abs() < 0.01, "balance point {} at height {z}", s.1); } }
}
