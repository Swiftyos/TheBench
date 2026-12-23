mod common;
use common::known;
use engine::{math::*, solid::*};

#[test] fn brick_is_sound() {
    let b = Brick::new(0.3); let mut worst: f64 = 0.0;
    for d in 0..3 { for i in 0..24 { worst = worst.max((0..8).map(|n| b.k[i][n * 3 + d]).sum::<f64>().abs()); } } for i in 0..24 { for j in 0..24 { worst = worst.max((b.k[i][j] - b.k[j][i]).abs()); } }
    known("solid", "force from moving a cube without bending it", worst, 0.0, 1e-12, "rigid motion costs nothing");
}
#[test] fn stretched_bar() {
    let br = Brick::new(0.3); let mut b = Block::new(20, 4, 4, 0.005); let e = 2e9; b.hold(V3::ZERO, v3(0.0, 1.0, 1.0), [true, false, false]); b.hold(V3::ZERO, V3::ZERO, [true; 3]); b.hold(v3(0.0, 0.02, 0.0), v3(0.0, 0.02, 0.0), [true, false, true]);
    // even pull on the end face: corner nodes carry a quarter, edges a half
    b.press(v3(0.1, 0.0, 0.0), v3(0.1, 0.02, 0.02), v3(400.0, 0.0, 0.0)); let a = b.bend(e, 0.3, 1e-9, None, &br).unwrap(); let tip = b.node(20, 2, 2);
    known("solid", "stretch of a pulled bar, um", a.move_[tip * 3] * 1e6, 400.0 * 0.1 / (e * 4e-4) * 1e6, 1e-6, "F L / A E"); known("solid", "stress in a pulled bar, MPa", a.stress[tip] / 1e6, 1.0, 1e-6, "F / A");
}
fn cant(nx: usize, ny: usize, nz: usize, h: f64) -> (f64, f64, usize) {
    let br = Brick::new(0.0); let e = 2e9; let mut b = Block::new(nx, ny, nz, h); let l = nx as f64 * h; b.hold(V3::ZERO, v3(0.0, 1.0, 1.0), [true; 3]); b.press(v3(l, 0.0, 0.0), v3(l, 1.0, 1.0), v3(0.0, 0.0, -10.0)); let a = b.bend(e, 0.0, 1e-8, None, &br).unwrap();
    let (w, t) = (ny as f64 * h, nz as f64 * h); let i = w * t.powi(3) / 12.0; let want = 10.0 * l.powi(3) / (3.0 * e * i) + 10.0 * l / (e / 2.0 * w * t * 5.0 / 6.0); let mid = nx / 2;
    (-a.move_[b.node(nx, ny / 2, nz / 2) * 3 + 2] / want, a.stress[b.node(mid, ny / 2, nz)] / (10.0 * (l - mid as f64 * h) * t / 2.0 / i), a.rounds)
}
#[test] fn bending() {
    let (d, s, n) = cant(40, 4, 4, 0.0025); known("solid", "tip sag of a bar, 4 cubes thick, against theory", d, 1.0, 0.01, "Timoshenko beam"); known("solid", "surface stress of that bar, against theory", s, 1.0, 0.02, "M c / I"); println!("rounds {n}");
    let (d, _, _) = cant(40, 2, 1, 0.0025); known("solid", "tip sag of a strip only 1 cube thick", d, 1.0, 0.02, "Timoshenko beam");
}
#[test] fn hole_in_a_plate() {
    let br = Brick::new(0.3); let (n, h) = (80usize, 0.001); let r: f64 = 8.0; let mut b = Block::new(n, n, 2, h); let c = n as f64 / 2.0;
    for j in 0..n { for i in 0..n { let mut f = 0.0; for a in 0..8 { for d in 0..8 { let (x, y) = (i as f64 + (a as f64 + 0.5) / 8.0 - c, j as f64 + (d as f64 + 0.5) / 8.0 - c); if x * x + y * y > r * r { f += 1.0 / 64.0; } } } for k in 0..2 { let q = b.cell(i, j, k); b.fill[q] = if f < 0.05 { 0.0 } else { f }; } } }
    b.hold(V3::ZERO, v3(0.0, 1.0, 1.0), [true, false, false]); b.hold(V3::ZERO, V3::ZERO, [true; 3]); b.hold(v3(0.0, n as f64 * h, 0.0), v3(0.0, n as f64 * h, 0.0), [true, false, true]);
    let l = n as f64 * h; b.press(v3(l, 0.0, 0.0), v3(l, 1.0, 1.0), v3(1000.0, 0.0, 0.0)); let t = std::time::Instant::now(); let a = b.bend(2e9, 0.3, 1e-6, None, &br).unwrap(); println!("{} cubes, {} rounds, {:?}", n * n * 2, a.rounds, t.elapsed());
    let peak = (0..=n).filter(|&j| (j as f64 - c).abs() >= r && (j as f64 - c).abs() < r + 3.0).map(|j| a.stress[b.node(n / 2, j, 1)]).fold(0.0, f64::max) / (1000.0 / (l * 2.0 * h));
    let k = 2.0 * r / n as f64; known("solid", "stress peak beside a hole, times the average", peak, (3.0 - 3.14 * k + 3.667 * k * k - 1.527 * k * k * k) / (1.0 - k), 0.08, "Peterson, finite width");
}
#[test] fn bracket_solves_quickly() {
    let br = Brick::new(0.35); let mut b = Block::new(48, 24, 48, 0.001); for k in 0..48 { for j in 0..24 { for i in 0..48 { if i > 5 && k > 5 { let c = b.cell(i, j, k); b.fill[c] = 0.0; } } } }
    b.hold(V3::ZERO, v3(0.0, 1.0, 1.0), [true; 3]); b.press(v3(0.048, 0.0, 0.0), v3(0.048, 1.0, 0.006), v3(0.0, 0.0, -20.0)); let t = std::time::Instant::now(); let a = b.bend(2.2e9, 0.35, 1e-6, None, &br).unwrap(); println!("bracket: {} cubes, {} rounds, {:?}", b.fill.iter().filter(|f| **f > 0.0).count(), a.rounds, t.elapsed()); assert!(a.rounds < 60, "{}", a.rounds);
}
#[test] fn lightening_beats_a_plain_bar() {
    // The classic short cantilever: half the material, far stiffer than a bar of half the height would be.
    let br = Brick::new(0.3); let mut b = Block::new(32, 4, 20, 0.002); let l = 0.064; b.hold(V3::ZERO, v3(0.0, 1.0, 1.0), [true; 3]); b.press(v3(l, 0.0, 0.018), v3(l, 1.0, 0.022), v3(0.0, 0.0, -10.0)); let held = vec![false; b.fill.len()];
    let full: f64 = { let a = b.bend(1.0, 0.3, 1e-5, None, &br).unwrap(); a.energy.iter().sum() }; let t = std::time::Instant::now(); let d = b.lighten(0.4, &held, 40, &br, |_, _| true).unwrap(); println!("lighten: {:?}", t.elapsed());
    let kept = d.iter().sum::<f64>() / d.len() as f64; known("solid", "material left after lightening, fraction", kept, 0.4, 0.02, "what was asked for");
    for i in 0..d.len() { b.fill[i] = if d[i] > 0.5 { 1.0 } else { 1e-6 }; } let lit = b.bend(1.0, 0.3, 1e-4, None, &br).unwrap(); let softer = lit.energy.iter().zip(&b.fill).map(|(e, f)| e * f).sum::<f64>() / full; println!("softer by {softer:.2}"); assert!(softer < 3.0, "40% of the material should keep over a third of the stiffness, got 1/{softer:.2}");
}
#[test] fn heat_through_a_wall() {
    let mut w = Warm::new(1, 1, 20, 0.001, 10.0); w.k.iter_mut().for_each(|k| *k = 0.2); w.watts[0] = 1e-3; // sides are open too, so make them not matter
    let t = w.settle(); let sides: f64 = t.iter().map(|x| x * 4.0 * 1e-6 / (0.1 + 0.0005 / 0.2)).sum::<f64>() + (t[0] + t[19]) * 1e-6 / (0.1 + 0.0005 / 0.2);
    known("heat", "heat leaving equals heat made, mW", sides * 1e3, 1.0, 1e-5, "energy is conserved");
    // A fin: hot at one end, cooled along its length and a little at its tip.
    let (n, h, k, s) = (30usize, 0.001, 20.0, 40.0); let mut f = Warm::new(n, 1, 1, h, s); f.k.iter_mut().for_each(|x| *x = k); f.watts[0] = 0.05; let t = f.settle(); let m = (4.0f64 * s / (k * h)).sqrt();
    known("heat", "tip of a cooling fin, share of root temperature", t[n - 1] / t[0], (m * 0.75 * h).cosh() / (m * (n as f64 - 0.25) * h).cosh(), 0.01, "cosh fin with a cooled tip");
}
#[test] fn box_with_a_warm_board() {
    // 100 mm aluminium cube, nearly one temperature: dT = P / (h A)
    let mut w = Warm::new(20, 20, 20, 0.005, 8.0); w.k.iter_mut().for_each(|k| *k = 200.0); let c = w.cell(10, 10, 10); w.watts[c] = 5.0; let t = w.settle(); let mean = t.iter().sum::<f64>() / t.len() as f64;
    known("heat", "warming of a metal block making 5 W, degrees", mean, 5.0 / (8.0 * 0.06), 0.02, "P / h A");
}
