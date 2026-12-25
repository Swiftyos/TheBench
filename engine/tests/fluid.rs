mod common; use common::known; use engine::fluid::*;
fn shape(n: [usize; 3], f: impl Fn(f64, f64, f64) -> bool) -> Vec<bool> { let mut v = vec![false; n[0] * n[1] * n[2]]; for z in 0..n[2] { for y in 0..n[1] { for x in 0..n[0] { v[x + n[0] * (y + n[1] * z)] = f(x as f64 + 0.5, y as f64 + 0.5, z as f64 + 0.5); } } } v }
#[test] fn cylinder_sheds_vortices() {
    // A round bar at Reynolds 100, a flat slice one cell thick.
    let (d, u) = (14.0, 0.1f32); let n = [304, 210, 1]; let s = shape(n, |x, y, _| (x - 84.0).hypot(y - 105.4) < d / 2.0); let mut t = Tunnel::new(n[0], n[1], n[2], &s, u, u * d as f32 / 100.0, 0.0, Edge::Open, Edge::Wrap);
    let mut lift = vec![]; let (mut drag, mut k) = (0.0, 0.0); for i in 0..14000 { t.step(); let c = t.number(d); if i > 9000 { drag += c.x; k += 1.0; lift.push(c.y); } }
    let cross: Vec<usize> = (1..lift.len()).filter(|&i| lift[i - 1] < 0.0 && lift[i] >= 0.0).collect(); let period = (cross[cross.len() - 1] - cross[0]) as f64 / (cross.len() - 1) as f64;
    known("wind tunnel", "drag number of a round bar, Re 100", drag / k, 1.34, 0.03, "Williamson 1996; Park et al 1998 give 1.33"); known("wind tunnel", "how often its wake swings (Strouhal), Re 100", d / (period * u as f64), 0.1645, 0.02, "Williamson 1989: 0.164");
}
#[test] fn ball_in_slow_air() {
    let d = 12.0; let u = 0.08f32; let n = [100, 76, 76]; let s = shape(n, |x, y, z| ((x - 32.0).powi(2) + (y - 38.0).powi(2) + (z - 38.0).powi(2)).sqrt() < d / 2.0); let front: f64 = std::f64::consts::PI * d * d / 4.0;
    let mut t = Tunnel::new(n[0], n[1], n[2], &s, u, u * d as f32 / 100.0, 0.0, Edge::Open, Edge::Open); let (mut a, mut k) = (0.0, 0.0); let at = std::time::Instant::now(); for i in 0..4500 { t.step(); if i >= 4000 { a += t.number(front).x; k += 1.0; } }
    println!("  {:.0} million cells a second", 4500.0 * (n[0] * n[1] * n[2]) as f64 / at.elapsed().as_secs_f64() / 1e6);
    known("wind tunnel", "drag number of a ball, Re 100", a / k, 1.09, 0.07, "Clift, Grace and Weber 1978");
}
#[test] fn cube_in_fast_air() {
    let d = 12.0; let u = 0.08f32; let n = [96, 68, 68]; let s = shape(n, |x, y, z| (x - 30.0).abs() < d / 2.0 && (y - 34.0).abs() < d / 2.0 && (z - 34.0).abs() < d / 2.0);
    let mut t = Tunnel::new(n[0], n[1], n[2], &s, u, 1e-5, 0.12, Edge::Open, Edge::Open); let (mut a, mut k) = (0.0, 0.0); let (mut on, mut looks) = (0.0, 0.0);
    // The wake takes about 12,000 steps to settle, and the push on the front swings, so both are averaged after that.
    for i in 0..21000 { t.step(); if i >= 12000 { a += t.number(d * d).x; k += 1.0; if i % 250 == 0 { on += t.push(30 - 7, 34, 34); looks += 1.0; } } }
    known("wind tunnel", "drag number of a cube in fast air", a / k, 1.05, 0.2, "Hoerner 1965"); let on = on / looks; println!("  push of the wind where it stops {on:.3}"); assert!(on > 0.8, "wind stops on the front face: {on}");
}
/// Drag number of a shape in fast air, given in widths from its middle, x along the wind. The average over the last two thirds of 55 widths of wind.
fn fast(d: f64, half: f64, area: f64, floor: Edge, inside: impl Fn(f64, f64, f64) -> bool) -> f64 { let w = (d * 4.5) as usize / 2 * 2; let n = [(d * (half * 4.0 + 3.2)) as usize / 4 * 4, w, w]; let (cx, c) = ((d * (half + 1.6)).round(), w as f64 / 2.0); let s = shape(n, |x, y, z| inside((x - cx) / d, (y - c) / d, (z - c) / d)); let mut t = Tunnel::new(n[0], w, w, &s, 0.08, 1e-5, 0.12, Edge::Open, floor); let (mut a, mut k) = (0.0, 0.0); let all = (55.0 * d / 0.08) as usize; for i in 0..all { t.step(); if i > all / 3 { a += t.number(area * d * d).x; k += 1.0; } } a / k }
const ROUND: f64 = std::f64::consts::PI / 4.0;
#[test] fn sharp_edges_in_fast_air() {
    known("wind tunnel", "drag number of a cube corner first in fast air", fast(12.0, 1.0, 2f64.sqrt(), Edge::Open, |x, y, z| x.abs() + y.abs() < 0.5f64.sqrt() && z.abs() < 0.5), 0.8, 0.2, "Hoerner 1965");
    known("wind tunnel", "drag number of a rod end first, twice as long as wide", fast(12.0, 1.0, ROUND, Edge::Open, |x, y, z| x.abs() < 1.0 && y * y + z * z < 0.25), 0.85, 0.2, "Hoerner 1965");
}
#[test] fn a_streamlined_body_slips_through() {
    // Hoerner gives 0.05 to 0.1 for bodies three to five times as long as wide, rubbing included. With the air held still at the surface this read 0.6.
    let c = fast(18.0, 1.5, ROUND, Edge::Open, |x, y, z| (x / 1.5).powi(2) + 4.0 * (y * y + z * z) < 1.0); println!("  streamlined body {c:.3}"); assert!(c > 0.0 && c < 0.1, "a streamlined body, three times as long as wide: {c}");
}
#[test] fn a_road_is_a_mirror() {
    // Air can't cross the level half-way between a thing and its mirror image, so over a road each must read just what one of a pair does in open air. Thick air, so nothing swings.
    let d = 8.0; let go = |high: usize, floor: Edge, at: &[f64]| { let n = [72, 48, high]; let s = shape(n, |x, y, z| at.iter().any(|h| (x - 24.0).powi(2) + (y - 24.0).powi(2) + (z - h).powi(2) < d * d / 4.0)); let mut t = Tunnel::new(n[0], n[1], n[2], &s, 0.08, 0.08 * 8.0 / 40.0, 0.0, Edge::Open, floor); for _ in 0..6000 { t.step(); } (t.number(d * d * ROUND).x, t.wind(24, 24, if floor == Edge::Road { 0 } else { high / 2 }).x / 0.08) };
    let (road, pair) = (go(32, Edge::Road, &[8.0]), go(64, Edge::Open, &[24.0, 40.0])); println!("  over a road {road:.4?}, one of a pair {:.4} {:.4}", pair.0 / 2.0, pair.1); assert!((road.0 / (pair.0 / 2.0) - 1.0).abs() < 0.02 && (road.1 / pair.1 - 1.0).abs() < 0.02, "{road:?} {pair:?}");
    // In thin air too the wind along the road blows forwards. It once ran backwards there at most of the wind's speed.
    let n = [80, 54, 54]; let s = shape(n, |x, y, z| (x - 23.0).abs() < 6.0 && (y - 27.0).abs() < 6.0 && (z - 27.0).abs() < 6.0); let mut t = Tunnel::new(n[0], n[1], n[2], &s, 0.08, 1e-5, 0.12, Edge::Open, Edge::Road); for _ in 0..6000 { t.step(); } let least = (0..80).step_by(4).map(|x| t.wind(x, 27, 0).x / 0.08).fold(f64::MAX, f64::min); println!("  slowest wind along the road {least:.3}"); assert!(least > 0.7, "{least}");
}
#[test] fn standing_on_the_road_feels_no_weight_of_still_air() {
    // A flat block on the road. Counting the weight of the air on top, with none underneath, gave a push down of over 100.
    let n = [64, 40, 24]; let s = shape(n, |x, y, z| (x - 24.0).abs() < 6.0 && (y - 20.0).abs() < 6.0 && z < 4.0); let mut t = Tunnel::new(n[0], n[1], n[2], &s, 0.08, 1e-5, 0.12, Edge::Open, Edge::Road); let (mut a, mut k) = (engine::math::V3::ZERO, 0.0); for i in 0..4000 { t.step(); if i > 1500 { a += t.number(144.0); k += 1.0; } } let z = a.z / k; println!("  lift {z:.3}"); assert!(z.abs() < 1.5, "{z}");
}
#[test] fn a_tight_tunnel_holds() {
    // A small block with the tunnel's edges close round it, in thin air. The sums once broke here after about 5,000 steps.
    for thick in [2e-5f32, 1e-5, 1e-4] { let n = [20, 16, 16]; let s = shape(n, |x, y, z| (x - 7.5).abs() < 2.0 && (y - 8.5).abs() < 2.0 && (z - 8.5).abs() < 2.0); let mut t = Tunnel::new(n[0], n[1], n[2], &s, 0.08, thick, 0.12, Edge::Open, Edge::Open); for i in 0..12000 { t.step(); let c = t.number(9.0).norm(); assert!(c.is_finite() && (i < 1500 || c < 40.0), "{thick}: {c} at step {i}"); } }
}
#[test] fn odd_shapes_never_blow_up() {
    // Lumps, plates and single cells, in thick and thin air, at every sort of edge. The first tunnel broke down on one in four of these.
    let bad: Vec<String> = std::thread::scope(|q| { let hs: Vec<_> = (40..80u64).map(|seed| q.spawn(move || {
        let mut r = seed.wrapping_mul(0x9E3779B97F4A7C15) | 1; let mut go = || { r ^= r << 13; r ^= r >> 7; r ^= r << 17; (r >> 11) as f64 / (1u64 << 53) as f64 }; let flat = seed % 5 == 4; let n = if flat { [120, 70, 1] } else { [60, 36, 34] };
        let mut lumps = vec![]; for _ in 0..1 + (go() * 5.0) as usize { lumps.push([20.0 + go() * 14.0, n[1] as f64 * (0.3 + 0.4 * go()), n[2] as f64 * (if seed % 3 == 0 { 0.2 * go() } else { 0.3 + 0.4 * go() }), 0.5 + go() * 8.0, 0.5 + go() * 5.0, 0.5 + go() * 5.0, go()]); }
        let s = shape(n, |x, y, z| lumps.iter().any(|l| { let q = [(x - l[0]) / l[3], (y - l[1]) / l[4], if flat { 0.0 } else { (z - l[2]) / l[5] }]; if l[6] < 0.5 { q.iter().all(|v| v.abs() < 1.0) } else { q.iter().map(|v| v * v).sum::<f64>() < 1.0 } }));
        let thick = 10f64.powf(-5.5 + 4.2 * go()) as f32; let eddy = if seed % 2 == 0 { 0.12 } else { 0.0 }; let u = [0.04f32, 0.08, 0.1][(go() * 3.0) as usize % 3]; let (sides, floor) = if flat { (Edge::Open, Edge::Wrap) } else if seed % 3 == 0 { (Edge::Open, Edge::Road) } else if seed % 7 == 1 { (Edge::Wrap, Edge::Open) } else { (Edge::Open, Edge::Open) };
        let front = (0..n[1] * n[2]).filter(|k| (0..n[0]).any(|x| s[x + n[0] * k])).count().max(1) as f64; let mut t = Tunnel::new(n[0], n[1], n[2], &s, u, thick, eddy, sides, floor); for i in 0..3500 { t.step(); let c = t.number(front).norm(); if !c.is_finite() || (i > 1500 && c > 40.0) { return Some(format!("{seed}: {c} at step {i}")); } } None })).collect(); hs.into_iter().filter_map(|h| h.join().unwrap()).collect() });
    assert!(bad.is_empty(), "{bad:?}");
}
