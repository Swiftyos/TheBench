//! A thin wall is as strong whichever way it faces. The cubes lie in memory layer after layer, so a look that steps past the edge of one layer lands on the far side of the part. That made thin walls from front to back look thick, and one pushed in a small spot was said to work at as little as 38% of what it did.
use engine::{field::feel::*, field::*, math::*, mesh::block};
mod common;
use common::known;

/// Every way a wall can lie: which axis is its length, its width and its thickness.
const WAYS: [[usize; 3]; 6] = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const ALL: V3 = V3 { x: 1.0, y: 1.0, z: 1.0 };

fn same(what: &str, got: [f64; 6]) {
    let off = got.iter().map(|g| (g / got[0] - 1.0).abs()).fold(0.0, f64::max);
    println!("{what}: {got:?}");
    known("field", what, 1.0 + off, 1.0, 2e-3, "Turning a part round changes nothing");
}

/// A wall of cubes in a box that it fills.
fn wall(way: [usize; 3], size: [usize; 3], h: f64, nu: f64) -> (Press, [V3; 3]) {
    let mut n = [0; 3];
    for (a, s) in way.into_iter().zip(size) {
        n[a] = s;
    }
    let mut p = Press::new(n, h, 2e9, nu, &vec![1.0; n[0] * n[1] * n[2]]);
    let a = way.map(V3::axis);
    p.hold(V3::ZERO, ALL - a[0], [true; 3], V3::ZERO);
    (p, a)
}

#[test]
fn bent_at_its_end() {
    // 40 mm out, 12 mm wide, 2 mm thick, 2 N at its end. Nothing's squeezed out sideways (Poisson 0), so the sum by hand is exact.
    let h = 0.5e-3;
    let all = WAYS.map(|w| {
        let (mut p, [x, _, z]) = wall(w, [80, 24, 4], h, 0.0);
        let end = x * (80.0 * h);
        p.push(end, end + ALL - x, z * 2.0);
        p.solve(1e-8, 400);
        p.hurt(1.0, 4e-3).worst[0]
    });
    same("a thin wall bent at its end, lying six ways", all);
    known("field", "stress where that wall is held", all[1], 6.0 * 2.0 * 0.04 / (0.012 * 0.002 * 0.002), 0.01, "6 F L / (b t2)");
}

#[test]
fn pushed_in_one_spot() {
    // The hard-worked place is far too small for the count of the hardest half per cent to see it, so only the look round each point does.
    for (t, spread) in [(2, 2e-3), (4, 4e-3), (8, 4e-3)] {
        let h = 0.5e-3;
        let all = WAYS.map(|w| {
            let (mut p, [x, y, z]) = wall(w, [80, 60, t], h, 0.3);
            let end = x * (80.0 * h);
            p.hold(end, end + ALL - x, [true; 3], V3::ZERO);
            let mid = end * 0.5 + y * (30.0 * h);
            p.push(mid - (x + y) * h, mid + (x + y) * h, z * 5.0);
            p.solve(1e-7, 400);
            p.hurt(1.0, spread).worst[0]
        });
        same(&format!("a wall {t} cubes thick pushed in one spot, lying six ways"), all);
    }
}

#[test]
fn felt_the_same() {
    // The same for the solver that nothing holds. A 40 x 30 mm wall is held at both ends and pushed in the middle.
    for t in [1.5e-3, 3e-3] {
        let all = WAYS.map(|w| {
            let [x, y, z] = w.map(V3::axis);
            let (l, b) = (0.04, 0.03);
            let square = |a: f64, b: f64| vec![[-a, -b], [a, -b], [a, b], [-a, b]];
            let pad = |at: V3, out: V3, up: V3, line: Vec<[f64; 2]>| Pad { at, out, up, line, deep: 0.0, foot: None, firm: false };
            let m = block(V3::ZERO, x * l + y * b + z * t);
            let mid = y * (b / 2.0) + z * (t / 2.0);
            let pads = [pad(mid, -x, y, square(b / 2.0, b / 2.0)), pad(mid + x * l, x, y, square(b / 2.0, b / 2.0)), pad(x * (l / 2.0) + y * (b / 2.0) + z * t, z, x, square(2e-3, 2e-3))];
            let stuff = Stuff { e: 2e9, nu: 0.3, rho: 1200.0, ok: 14e6, long: 14e6, across: 1.0, up: V3::ZERO, grain: None };
            let mut f = Feel::new(&m, 0.5e-3, stuff, &pads, None, 2e-3).unwrap();
            let push = -z * 10.0;
            let case = Case { on: vec![(0, -push * 0.5, V3::ZERO), (1, -push * 0.5, V3::ZERO), (2, push, V3::ZERO)], ..Default::default() };
            f.worst(&[case]).unwrap()[0].stress
        });
        same(&format!("a {} mm wall by the solver that nothing holds, lying six ways", t * 1e3), all);
        // Three points, so it bends by F L / 4 in the middle, spread over the 4 mm it's pushed on.
        assert!(all[0] > 0.5 * 6.0 * 10.0 * 0.04 / 4.0 / (0.03 * t * t), "{:.3e}", all[0]);
    }
}
