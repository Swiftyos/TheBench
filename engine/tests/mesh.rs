mod common; use common::known; use engine::{math::*, mesh::*}; use std::f64::consts::PI;
#[test] fn weighs_right() {
    let b = block(v3(1.0, 2.0, 3.0), v3(3.0, 3.0, 3.5)); let (v, c, i) = b.bulk(); known("shapes", "volume of a block", v, 1.0, 1e-9, "2 x 1 x 0.5"); assert!((c - v3(2.0, 2.5, 3.25)).norm() < 1e-9); known("shapes", "inertia of a block about x", i.0.x, 1.0 / 12.0 * (1.0 + 0.25), 1e-9, "m (b2 + c2) / 12"); assert!(i.0.y.abs() < 1e-9);
    let d = drum(0.5, 2.0, 200); let (v, c, i) = d.bulk(); known("shapes", "volume of a drum", v, PI * 0.25 * 2.0, 1e-3, "pi r2 h"); assert!((c.z - 1.0).abs() < 1e-9); known("shapes", "inertia of a drum about its axis", i.2.z, v * 0.125, 1e-3, "m r2 / 2");
}
#[test] fn cuts_into_cubes() { let d = drum(10.0, 20.0, 120); let c = d.cubes(0.5, [2, 2, 2, 2, 1, 3]); known("shapes", "volume of a drum cut into cubes", c.count() as f64 * 0.125, PI * 100.0 * 20.0, 0.01, "pi r2 h"); assert!(!c.on[0]); assert_eq!((c.nx, c.ny, c.nz), (44, 44, 44)); }
#[test] fn knows_what_needs_props() {
    // A table: a top 40 x 40 x 4 on one leg 8 x 8 x 30. Upright the top hangs in the air; upside down nothing does.
    let mut m = block(v3(0.0, 0.0, 30.0), v3(40.0, 40.0, 34.0)); let l = block(v3(16.0, 16.0, 0.0), v3(24.0, 24.0, 30.0)); let n = m.v.len() as u32; m.v.extend(l.v); m.t.extend(l.t.iter().map(|t| [t[0] + n, t[1] + n, t[2] + n]));
    let w = m.print(1.0, 8.0); known("making", "support under a one-legged table, cubic mm", w[0].prop, (1600.0 - 100.0) * 30.0, 0.02, "area in the air times height"); assert_eq!(w[1].prop, 0.0); let best = w.iter().min_by(|a, b| a.cost.total_cmp(&b.cost)).unwrap(); assert_eq!(best.up, 1, "{w:?}");
    // A bridge between two walls 6 apart needs nothing; 20 apart it does.
    for (gap, want) in [(6.0, false), (20.0, true)] { let mut m = block(v3(0.0, 0.0, 0.0), v3(4.0, 10.0, 10.0)); for b in [block(v3(4.0 + gap, 0.0, 0.0), v3(8.0 + gap, 10.0, 10.0)), block(v3(0.0, 0.0, 10.0), v3(8.0 + gap, 10.0, 12.0))] { let n = m.v.len() as u32; m.v.extend(b.v); m.t.extend(b.t.iter().map(|t| [t[0] + n, t[1] + n, t[2] + n])); } assert_eq!(m.print(1.0, 10.0)[0].prop > 0.0, want, "gap {gap}"); }
    let (t, _) = block(V3::ZERO, v3(30.0, 20.0, 1.2)).thinnest(12); known("making", "thinnest wall of a 1.2 mm plate, mm", t, 1.2, 1e-4, "measured");
}
