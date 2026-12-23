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
    // Real propellers, blades measured and run in the wind tunnel by UIUC. The first two helped set the blade constants (examples/fit_props.rs); the last three were never shown to it.
    let deg = |b: &[f64; 18], c: &[f64; 18]| (0..18).map(|i| [0.15 + 0.05 * i as f64, c[i], b[i].to_radians()]).collect::<Vec<_>>(); let uiuc = "UIUC wind tunnel, Brandt and Selig 2011"; let inch = 0.0254; let rho = 1.225;
    let slow = Prop { d: 10.0 * inch, blades: 2.0, camber: 0.061, foil: BLADE, at: deg(&[21.11, 23.90, 24.65, 24.11, 22.78, 21.01, 19.0, 17.06, 15.33, 13.82, 12.51, 11.36, 10.27, 9.32, 8.36, 7.27, 6.15, 5.04], &WIDE) };
    let thin = Prop { d: 10.0 * inch, blades: 2.0, camber: 0.037, foil: BLADE, at: deg(&[32.76, 37.19, 33.54, 29.25, 25.64, 22.54, 20.27, 18.46, 17.05, 15.97, 14.87, 14.09, 13.39, 12.84, 12.25, 11.37, 10.19, 8.99], &SLIM) };
    let s = slow.run(5960.0 / 60.0, 0.0, rho); known("propeller", "10x4.7 standing still, thrust number", s.ct, 0.1278, 0.12, uiuc); known("propeller", "10x4.7 standing still, power number", s.cp, 0.0520, 0.1, uiuc);
    let n = 6020.0 / 60.0; let m = slow.run(n, 0.458 * n * 0.254, rho); known("propeller", "10x4.7 flying at J 0.458, thrust number", m.ct, 0.0519, 0.12, uiuc); known("propeller", "10x4.7 flying at J 0.458, power number", m.cp, 0.0366, 0.12, uiuc);
    let s = thin.run(5869.0 / 60.0, 0.0, rho); known("propeller", "10x5E standing still, thrust number", s.ct, 0.0977, 0.12, uiuc); known("propeller", "10x5E standing still, power number", s.cp, 0.0373, 0.15, uiuc);
    for p in [&slow, &thin] { let s = p.run(100.0, 0.0, rho); let fom = s.thrust.powf(1.5) / (2.0f64 * rho * PI * 0.127 * 0.127).sqrt() / (s.torque * 200.0 * PI); assert!(fom > 0.4 && fom < 0.8, "no propeller beats the ideal disc: {fom}"); }
    let g = Prop::typical(8.0 * inch, 4.0 * inch, 2.0, false).run(5938.0 / 60.0, 0.0, rho); known("propeller", "8x4E from its label alone, thrust number", g.ct, 0.0955, 0.18, uiuc); known("propeller", "8x4E from its label alone, power number", g.cp, 0.0400, 0.18, uiuc);
    let g = Prop::typical(11.0 * inch, 5.0 * inch, 2.0, false).run(6000.0 / 60.0, 0.0, rho); known("propeller", "11x5 from its label alone, thrust number", g.ct, 0.1022, 0.25, uiuc);
    let g = Prop::typical(8.0 * inch, 3.8 * inch, 2.0, true).run(5946.0 / 60.0, 0.0, rho); known("propeller", "8x3.8 from its label alone, thrust number", g.ct, 0.1077, 0.15, uiuc);
}
#[test] fn turbine_makes_its_thrust() {
    // JetCat P100-RX-BL page: 100 N, 0.23 kg/s, pressure ratio 2.9, exhaust 480 to 720 C at 1565 km/h, 390 ml/min of kerosene (0.8 kg/l) flat out
    let t = Turbine { ratio: 2.9, hot: 1080.0, flow: 0.23, squeeze: 0.74, drive: 0.8, burn: 0.95 }; let b = t.run(1.0, 0.0, 288.15, 101325.0); println!("{b:?}");
    known("turbine", "thrust of a 100 N class engine, N", b.thrust, 100.0, 0.05, "JetCat P100-RX-BL page"); known("turbine", "fuel flow flat out, g/s", b.fuel * 1e3, 5.2, 0.12, "JetCat P100-RX-BL page"); known("turbine", "exhaust speed flat out, m/s", b.exhaust, 1565.0 / 3.6, 0.03, "JetCat P100-RX-BL page"); assert!(b.egt > 480.0 && b.egt < 720.0);
    let fast = t.run(1.0, 60.0, 288.15, 101325.0); assert!(fast.thrust < b.thrust && t.run(0.35, 0.0, 288.15, 101325.0).thrust < 12.0);
}

#[test] fn propellers_nobody_fitted_to() {
    // Every odd-numbered propeller in data/uiuc_apc.txt, guessed from its label, standing still. The limits are what the model manages today, rounded up. Tighten them when it gets better.
    let (mut d, mut p, mut wide, mut unseen) = (0.0, 0.0, false, false); let mut all = [vec![], vec![]];
    for l in include_str!("data/uiuc_apc.txt").lines() {
        let w: Vec<&str> = l.split_whitespace().collect(); let n: Vec<f64> = w.iter().skip(1).filter_map(|x| x.parse().ok()).collect();
        if w[0] == "P" { unseen = w[1].parse::<u32>().unwrap() % 2 == 1; wide = w[2] == "sf"; d = w[3].parse::<f64>().unwrap() * 0.0254; p = w[4].parse::<f64>().unwrap() * 0.0254; }
        if w[0] == "S" && unseen { let r = Prop::typical(d, p, 2.0, wide).run(n[0] / 60.0, 0.0, 1.225); all[0].push((r.ct / n[1] - 1.0).abs()); all[1].push((r.cp / n[2] - 1.0).abs()); }
    }
    for (e, mean, worst, what) in [(&all[0], 0.09, 0.24, "thrust"), (&all[1], 0.115, 0.37, "power")] {
        let (m, x) = (e.iter().sum::<f64>() / e.len() as f64, e.iter().cloned().fold(0.0, f64::max));
        assert!(e.len() == 36 && m < mean && x < worst, "{what}: {} runs, out by {m:.3} on average and {x:.3} at worst", e.len());
    }
}

#[test] fn a_tail_in_the_wings_own_plane() {
    // No pair of surfaces can beat an even spread of lift across the widest of them, however the strips fall.
    let pair = |x: f64, z: f64, half: f64, chord: f64, ns: usize| [1.0, -1.0].map(|s| Patch { lead: [v3(x, 0.0, z), v3(x, s * half, z)], chord: [chord; 2], twist: [0.0; 2], ns, nc: 4, flap: 0.0, channel: -1, mirror: 1.0, tip: true });
    let floor = 1.0 / (std::f64::consts::PI * 8.0); for z in [0.0, 0.001, 0.02, 0.1] { let all: Vec<_> = [(8, 5), (14, 8), (14, 9), (14, 13), (24, 16), (31, 19)].iter().map(|&(a, b)| { let mut p = pair(0.0, 0.0, 4.0, 1.0, a).to_vec(); p.extend(pair(-4.0, z, 1.5, 0.6, b)); Lattice::new(&p, 2).unwrap().summary(V3::ZERO) }).collect();
        for s in &all { assert!(s.2 > floor && s.2 < floor * 1.1, "drag factor {} at height {z}", s.2); assert!((s.1 + 0.698).abs() < 0.01, "balance point {} at height {z}", s.1); } }
}
