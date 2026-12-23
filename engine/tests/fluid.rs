mod common; use common::known; use engine::fluid::*;
fn shape(n: [usize; 3], f: impl Fn(f64, f64, f64) -> bool) -> Vec<bool> { let mut v = vec![false; n[0] * n[1] * n[2]]; for z in 0..n[2] { for y in 0..n[1] { for x in 0..n[0] { v[x + n[0] * (y + n[1] * z)] = f(x as f64 + 0.5, y as f64 + 0.5, z as f64 + 0.5); } } } v }
#[test] fn cylinder_sheds_vortices() {
    // A round bar at Reynolds 100, a flat slice one cell thick.
    let (d, u) = (14.0, 0.1f32); let n = [304, 210, 1]; let s = shape(n, |x, y, _| (x - 84.0).hypot(y - 105.4) < d / 2.0); let mut t = Tunnel::new(n[0], n[1], n[2], &s, u, u * d as f32 / 100.0, 0.0, Edge::Open, Edge::Wrap);
    let mut lift = vec![]; let (mut drag, mut k) = (0.0, 0.0); for i in 0..14000 { t.step(); let c = t.number(d); if i > 9000 { drag += c.x; k += 1.0; lift.push(c.y); } }
    let cross: Vec<usize> = (1..lift.len()).filter(|&i| lift[i - 1] < 0.0 && lift[i] >= 0.0).collect(); let period = (cross[cross.len() - 1] - cross[0]) as f64 / (cross.len() - 1) as f64;
    known("wind tunnel", "drag number of a round bar, Re 100", drag / k, 1.35, 0.16, "Williamson 1996; Park et al 1998 give 1.33"); known("wind tunnel", "how often its wake swings (Strouhal), Re 100", d / (period * u as f64), 0.165, 0.06, "Williamson 1989: 0.164");
}
#[test] fn ball_in_slow_air() {
    let d = 12.0; let u = 0.08f32; let n = [100, 76, 76]; let s = shape(n, |x, y, z| ((x - 32.0).powi(2) + (y - 38.0).powi(2) + (z - 38.0).powi(2)).sqrt() < d / 2.0); let front: f64 = std::f64::consts::PI * d * d / 4.0;
    let mut t = Tunnel::new(n[0], n[1], n[2], &s, u, u * d as f32 / 100.0, 0.0, Edge::Open, Edge::Open); let (mut a, mut k) = (0.0, 0.0); let at = std::time::Instant::now(); for i in 0..2000 { t.step(); if i >= 1700 { a += t.number(front).x; k += 1.0; } }
    println!("  {:.0} million cells a second", 2000.0 * (n[0] * n[1] * n[2]) as f64 / at.elapsed().as_secs_f64() / 1e6);
    known("wind tunnel", "drag number of a ball, Re 100", a / k, 1.09, 0.17, "Clift, Grace and Weber 1978");
}
#[test] fn cube_in_fast_air() {
    let d = 12.0; let u = 0.08f32; let n = [96, 68, 68]; let s = shape(n, |x, y, z| (x - 30.0).abs() < d / 2.0 && (y - 34.0).abs() < d / 2.0 && (z - 34.0).abs() < d / 2.0);
    let mut t = Tunnel::new(n[0], n[1], n[2], &s, u, 1e-5, 0.12, Edge::Open, Edge::Open); let (mut a, mut k) = (0.0, 0.0); for i in 0..3000 { t.step(); if i >= 1200 { a += t.number(d * d).x; k += 1.0; } }
    known("wind tunnel", "drag number of a cube in fast air", a / k, 1.05, 0.2, "Hoerner 1965"); assert!(t.push(30 - 7, 34, 34) > 0.8, "wind stops on the front face: {}", t.push(30 - 7, 34, 34));
}
