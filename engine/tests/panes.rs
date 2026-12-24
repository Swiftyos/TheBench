//! Panels held to each other, against sums done by hand.
mod common;
use common::known;
use engine::{math::*, panes::*};

fn close(what: &str, got: f64, want: f64, off: f64) { known("panes", what, got, want, off, "by hand"); }
const E: f64 = 6e9; const NU: f64 = 0.3; const RHO: f64 = 600.0;
fn pane(at: V3, u: V3, v: V3, w: f64, h: f64, t: f64) -> Pane { Pane { at, u, v, w, h, t, e: E, nu: NU, rho: RHO, line: vec![] } }
const FAST: [f64; 6] = [1e10, 1e10, 1e10, 1e6, 1e6, 1e6];
/// Pushed over a patch 12 mm across.
const R: f64 = 0.006; fn spot(on: usize, at: V3) -> Spot { Spot { on, at, r: R } }
fn on(p: usize, at: V3, f: V3) -> (Spot, V3, V3) { (spot(p, at), f, V3::ZERO) }
/// How far `b` moves, as somebody standing on `a` sees it.
fn far(t: &Told, a: (usize, V3), b: (usize, V3)) -> V3 { let (p, q) = (t.moved[a.0], t.moved[b.0]); q.0 - p.0 - p.1.cross(b.1 - a.1) }
/// The same joint at so many places in a row. `x` lies across the row.
fn row(a: usize, b: usize, from: V3, to: V3, n: usize, x: V3, z: V3, k: [f64; 6]) -> Vec<Link> { (0..n).map(|i| Link { a, b, at: from + (to - from) * ((i as f64 + 0.5) / n as f64), x, z, r: (to - from).norm() / n as f64 / 2.0, k }).collect() }

/// A strip floating free, pushed down in the middle and up at both ends: P L³ / 48 E I.
#[test] fn three_point_bend() {
    let (l, w, t, p) = (0.4, 0.03, 0.006, 5.0); let ends = [v3(0.0, w / 2.0, 0.0), v3(l, w / 2.0, 0.0), v3(l / 2.0, w / 2.0, 0.0)];
    let q = Panes { panes: vec![pane(V3::ZERO, V3::X, V3::Y, l, w, t)], cell: 0.01, spots: ends.map(|at| spot(0, at)).to_vec(), cases: vec![Case { on: vec![on(0, ends[0], V3::Z * (p / 2.0)), on(0, ends[1], V3::Z * (p / 2.0)), on(0, ends[2], V3::Z * -p)], ..Default::default() }], ..Default::default() };
    let r = &q.solve().unwrap()[0]; let sag = (r.moved[0].0.z + r.moved[1].0.z) / 2.0 - r.moved[2].0.z; close("strip bent at three points, mm", sag * 1e3, p * l.powi(3) / (48.0 * E * w * t.powi(3) / 12.0) * 1e3, 0.02);
    // The stress in an oblong's middle, half a one from the push.
    close("and how hard it works, MPa", r.work[0] / 1e6, 6.0 * (p / 2.0 * (l / 2.0 - 0.005)) / (w * t * t) / 1e6, 0.04); close("and its weight, g", q.kg().unwrap() * 1e3, l * w * t * RHO * 1e3, 1e-9);
    // On its edge: the same sum the strong way.
    let q = Panes { panes: vec![pane(V3::ZERO, V3::X, V3::Z, l, w, t)], cell: 0.005, spots: vec![spot(0, v3(0.0, 0.0, w / 2.0)), spot(0, v3(l, 0.0, w / 2.0)), spot(0, v3(l / 2.0, 0.0, w / 2.0))], cases: vec![Case { on: vec![on(0, v3(0.0, 0.0, w / 2.0), V3::Z * (p / 2.0)), on(0, v3(l, 0.0, w / 2.0), V3::Z * (p / 2.0)), on(0, v3(l / 2.0, 0.0, w / 2.0), V3::Z * -p)], ..Default::default() }], ..Default::default() };
    let r = &q.solve().unwrap()[0]; let sag = (r.moved[0].0.z + r.moved[1].0.z) / 2.0 - r.moved[2].0.z; close("the same strip on its edge, um", sag * 1e6, (p * l.powi(3) / (48.0 * E * t * w.powi(3) / 12.0) + 1.2 * p * l / (4.0 * E / (2.0 * (1.0 + NU)) * w * t)) * 1e6, 0.06);
}
/// Two strips square to each other, held fast along the corner, and pushed apart at their ends: both arms bend, P (a³ + b³) / 3 E I between them along the push each one feels.
#[test] fn an_angle() {
    let (a, b, w, t, p) = (0.2, 0.15, 0.03, 0.005, 3.0); // one lies along x, the other stands up z at x = 0
    let q = Panes { panes: vec![pane(V3::ZERO, V3::X, V3::Y, a, w, t), pane(V3::ZERO, V3::Z, V3::Y, b, w, t)], links: row(0, 1, V3::ZERO, V3::Y * w, 6, V3::X, V3::Z, FAST), cell: 0.0075, spots: vec![spot(0, v3(a, w / 2.0, 0.0)), spot(1, v3(0.0, w / 2.0, b))],
        cases: vec![Case { on: vec![on(0, v3(a, w / 2.0, 0.0), V3::Z * p), (spot(1, v3(0.0, w / 2.0, b)), V3::Z * -p, V3::Y * (p * a))], ..Default::default() }], ..Default::default() };
    // The upright is bent by the same twist all the way up, so its end turns by p a b / E I and the lying one adds its own bend.
    let r = &q.solve().unwrap()[0]; let i = w * t.powi(3) / 12.0; let turn = p * a * b / (E * i); let tip = p * a.powi(3) / (3.0 * E * i); let d = far(r, (1, v3(0.0, w / 2.0, b)), (0, v3(a, w / 2.0, 0.0))); close("an angle's end, seen from the other one's, mm", d.z * 1e3, (tip + turn * a) * 1e3, 0.03);
    // What the corner passes on is only statics.
    let f = r.links.iter().map(|l| l[2]).sum::<f64>(); let m = r.links.iter().map(|l| l[4]).sum::<f64>(); close("the push the corner carries, N", f.abs(), p, 0.03); close("and the twist, N m", m.abs(), p * a, 0.03);
}
/// A closed square tube, glued along all four corners, twists by T L 4 b / (4 A² G t), Bredt's sum. Leave one corner open and it's hundreds of times softer.
#[test] fn a_tube() {
    let (b, l, t, twist) = (0.1, 0.6, 0.003, 2.0); let side = |at: V3, v: V3| pane(at, V3::X, v, l, b, t); let panes = vec![side(V3::ZERO, V3::Y), side(V3::Y * b, V3::Z), side(V3::Z * b, V3::Y), side(V3::ZERO, V3::Z)]; let mut links = vec![]; let far1 = V3::X * l;
    for (p, q, at, z) in [(0, 1, V3::Y * b, V3::Z), (2, 1, v3(0.0, b, b), -V3::Z), (0, 3, V3::ZERO, V3::Z), (2, 3, V3::Z * b, -V3::Z)] { links.extend(row(p, q, at, at + far1, 20, V3::Y, z, [1e10, 1e10, 1e10, 0.1, 1e6, 1e6])); }
    // Each end is twisted by four pushes along its sides, as shear would bring them.
    let ends = |x: f64, s: f64| -> Vec<(Spot, V3, V3)> { let f = twist / (2.0 * b) / 10.0 * s; /* four sides, each half a side out */ (0..10).flat_map(|i| { let k = (i as f64 + 0.5) / 10.0 * b; [on(0, v3(x, k, 0.0), V3::Y * f), on(1, v3(x, b, k), V3::Z * f), on(2, v3(x, k, b), V3::Y * -f), on(3, v3(x, 0.0, k), V3::Z * -f)] }).collect() };
    let mut all = ends(0.0, 1.0); all.extend(ends(l, -1.0)); let mark = |x: f64| spot(0, v3(x, b / 2.0, 0.0)); let mut q = Panes { panes, links, cell: 0.02, spots: vec![mark(l * 0.25), mark(l * 0.75)], cases: vec![Case { on: all, ..Default::default() }], ..Default::default() };
    let turn = |r: &Told| (r.moved[1].1.x - r.moved[0].1.x).abs(); let g = E / (2.0 * (1.0 + NU)); let shut = turn(&q.solve().unwrap()[0]); close("a shut tube's twist over half its length, mrad", shut * 1e3, twist * (l / 2.0) * 4.0 * b / t / (4.0 * b.powi(4) * g) * 1e3, 0.01);
    q.links.truncate(60); let open = turn(&q.solve().unwrap()[0]); println!("panes      with one corner open it twists {:.0} times as far", open / shut); assert!(open > 50.0 * shut);
}
/// Four stiff boards in a square, held only by corners that turn a little: pushed sideways at the top, it leans by F h² / 4 k. With a back in it, it hardly moves at all.
#[test] fn a_box_without_a_back() {
    let (b, d, t, f, k) = (0.3, 0.2, 0.018, 20.0, 50.0); let boards = vec![pane(V3::ZERO, V3::X, V3::Y, b, d, t), pane(V3::Z * b, V3::X, V3::Y, b, d, t), pane(V3::ZERO, V3::Y, V3::Z, d, b, t), pane(V3::X * b, V3::Y, V3::Z, d, b, t)]; let hold = [1e8, 1e8, 1e8, 0.0, k / 4.0, 0.0]; let mut links = vec![];
    for (p, q, at, z) in [(0, 2, V3::ZERO, V3::Z), (0, 3, V3::X * b, V3::Z), (1, 2, V3::Z * b, -V3::Z), (1, 3, v3(b, 0.0, b), -V3::Z)] { links.extend(row(p, q, at, at + V3::Y * d, 4, V3::X, z, hold)); }
    let top = v3(b / 2.0, d / 2.0, b); let foot = v3(b / 2.0, d / 2.0, 0.0); let mut q = Panes { panes: boards, links, cell: 0.03, spots: vec![spot(0, foot), spot(1, top)], cases: vec![Case { on: vec![on(1, top, V3::X * f), (spot(0, foot), V3::X * -f, V3::Y * (-f * b))], ..Default::default() }], ..Default::default() };
    let r = &q.solve().unwrap()[0]; let lean = far(r, (0, foot), (1, top)).x; close("a square of boards with no back leans, mm", lean * 1e3, f * b * b / (4.0 * k) * 1e3, 0.08);
    q.panes.push(pane(V3::Y * d, V3::X, V3::Z, b, b, 0.003)); for (p, at, w) in [(0, V3::Y * d, V3::X * b), (1, v3(0.0, d, b), V3::X * b), (2, V3::Y * d, V3::Z * b), (3, v3(b, d, 0.0), V3::Z * b)] { q.links.extend(row(4, p, at, at + w, 4, w.unit().cross(V3::Y), -V3::Y, hold)); }
    let r = &q.solve().unwrap()[0]; let stiff = far(r, (0, foot), (1, top)).x; println!("panes      with a back it leans {:.3} mm, {:.0} times less", stiff * 1e3, lean / stiff); assert!(stiff < lean / 20.0 && stiff > 0.0);
}
/// Two boards side by side that nothing joins aren't one thing, and nor are two on a hinge that turns freely.
#[test] fn loose_boards() {
    let boards = vec![pane(V3::ZERO, V3::X, V3::Z, 0.2, 0.2, 0.006), pane(V3::Y * 0.1, V3::X, V3::Z, 0.2, 0.2, 0.006)]; let mut q = Panes { panes: boards, cell: 0.02, cases: vec![Case { on: vec![on(0, v3(0.1, 0.0, 0.1), V3::Y), on(1, v3(0.1, 0.1, 0.1), -V3::Y)], ..Default::default() }], ..Default::default() };
    let e = q.solve().unwrap_err(); println!("panes      {e}"); assert!(e.contains("aren't all held")); q.panes.push(pane(V3::ZERO, V3::X, V3::Y, 0.2, 0.1, 0.006)); let hinge = [1e7, 1e7, 1e7, 0.0, 0.0, 0.0]; q.links = row(2, 0, V3::ZERO, V3::X * 0.2, 3, V3::Y, V3::Z, hinge); q.links.extend(row(2, 1, V3::Y * 0.1, v3(0.2, 0.1, 0.0), 3, V3::Y, V3::Z, hinge)); assert!(q.solve().is_err());
    // The least bit of stiffness in the corners makes it one thing, and a floppy one.
    for l in &mut q.links { l.k[4] = 0.5; } let r = q.solve().unwrap(); assert_eq!(r.len(), 1);
}
/// A table on three feet: what each one carries is only levers. Four feet take a quarter each, one that's lifted lets go, and sideways it's shared by how hard they press.
#[test] fn on_its_feet() {
    let w = 0.4; let t = 0.012; let top = |f: Vec<V3>| Panes { panes: vec![pane(V3::ZERO, V3::X, V3::Y, w, w, t)], cell: 0.04, feet: f.into_iter().map(|at| (spot(0, at), 0.4)).collect(), cases: vec![Case { on: vec![on(0, v3(0.3, 0.1, 0.0), V3::Z * -30.0)], g: V3::Z * -9.81, ..Default::default() }], ..Default::default() };
    let kg = w * w * t * RHO; let q = top(vec![V3::ZERO, V3::X * w, v3(0.2, 0.4, 0.0)]); let f = &q.solve().unwrap()[0].feet; let own = kg * 9.81; // about the line through the first two: 0.4 f3 = 30 0.1 + own 0.2
    let f3 = (30.0 * 0.1 + own * 0.2) / 0.4; let f2 = (30.0 * 0.3 + own * 0.2 - f3 * 0.2) / 0.4; close("a three-legged table's third leg, N", f[2].z, f3, 1e-6); close("and its second", f[1].z, f2, 1e-6); close("and its first", f[0].z, 30.0 + own - f2 - f3, 1e-6);
    let corners = vec![V3::ZERO, V3::X * w, v3(w, w, 0.0), V3::Y * w]; let mut q = top(corners.clone()); q.cases = vec![Case { on: vec![on(0, v3(0.2, 0.2, 0.0), v3(8.0, 0.0, -20.0))], g: V3::Z * -9.81, ..Default::default() }, Case { on: vec![on(0, v3(0.05, -0.01, 0.0), V3::Z * -200.0)], g: V3::Z * -9.81, ..Default::default() }, Case { on: vec![on(0, v3(-0.05, 0.2, 0.0), V3::Z * -200.0)], g: V3::Z * -9.81, ..Default::default() }]; let r = q.solve().unwrap();
    for i in 0..4 { close("a quarter each, N", r[0].feet[i].z, (20.0 + own) / 4.0, 1e-3); close("and a quarter of the shove, N", -r[0].feet[i].x, 2.0, 1e-3); } let (p, q) = (r[1].feet[2].z, r[1].feet[3].z); assert!(p.min(q) == 0.0, "one of the far feet should be off the floor: {:?}", r[1].feet); close("leaned on just outside one edge, the only far leg left", p.max(q), own / 2.0 - 200.0 * 0.01 / 0.4, 1e-3); // and then it's levers again
    println!("panes      left over by the floor: {:.6} standing, {:.6} on three legs, {:.3} leaned on outside its feet", r[0].tips, r[1].tips, r[2].tips); assert!(r[0].tips < 1e-9 && r[1].tips < 1e-9 && r[2].tips > 0.05);
}
/// Smaller oblongs give the same answer, and so does the same thing turned round in the room.
#[test] fn finer_and_turned() {
    let make = |cell: f64, m: M3| { let p = |at: V3, u: V3, v: V3, w: f64, h: f64| Pane { at: m * at, u: m * u, v: m * v, w, h, t: 0.009, e: E, nu: NU, rho: RHO, line: vec![] }; let k = [2e6, 2e6, 1e6, 5.0, 20.0, 5.0]; let mut links: Vec<Link> = row(0, 1, v3(0.0, 0.05, 0.0), v3(0.3, 0.05, 0.0), 3, V3::Y, V3::Z, k); links.extend(row(0, 2, v3(0.15, 0.05, 0.0), v3(0.15, 0.2, 0.0), 2, V3::X, V3::Z, k)); links.extend(row(1, 2, v3(0.15, 0.05, 0.0), v3(0.15, 0.05, 0.2), 2, V3::X, V3::Y, k)); for l in &mut links { l.at = m * l.at; l.x = m * l.x; l.z = m * l.z; }
        let tip = m * v3(0.05, 0.05, 0.24); let foot = m * v3(0.15, 0.1, 0.0); let f = m * v3(3.0, 20.0, -10.0); Panes { panes: vec![p(V3::ZERO, V3::X, V3::Y, 0.3, 0.2), p(V3::Y * 0.05, V3::X, V3::Z, 0.3, 0.25), p(v3(0.15, 0.05, 0.0), V3::Y, V3::Z, 0.15, 0.2)], links, cell, spots: vec![spot(0, foot), spot(1, tip)], cases: vec![Case { on: vec![(spot(1, tip), f, V3::ZERO), (spot(0, foot), -f, (tip - foot).cross(f) * -1.0)], ..Default::default() }], ..Default::default() } };
    let far1 = |q: &Panes| { let r = &q.solve().unwrap()[0]; (far(r, (0, q.spots[0].at), (1, q.spots[1].at)).norm() * 1e3, r.links.iter().map(|l| l[2]).fold(0.0, f64::max)) }; let l: Vec<(f64, f64)> = [0.05, 0.025, 0.0125].iter().map(|c| far1(&make(*c, M3::I))).collect(); println!("panes      in oblongs of 50, 25 and 12.5 mm: {l:.4?}"); assert!((l[1].0 / l[2].0 - 1.0).abs() < 0.05 && (l[1].1 / l[2].1 - 1.0).abs() < 0.05);
    let t = far1(&make(0.025, M3::turn(v3(1.0, 2.0, 0.5).unit(), 1.1))); close("turned round in the room, mm", t.0, l[1].0, 1e-6); close("and its hardest-pulled screw, N", t.1, l[1].1, 1e-4);
}
/// Everything on every panel adds up to nothing, whatever it's pushed by: the joints pass on just what the pushes and the panel's own mass leave over.
#[test] fn it_all_adds_up() {
    let k = [3e6, 1e6, 2e6, 4.0, 9.0, 2.0]; let panes = vec![pane(V3::ZERO, V3::X, V3::Y, 0.25, 0.12, 0.006), pane(V3::Y * 0.12, V3::X, V3::Z, 0.25, 0.18, 0.004)]; let links = row(0, 1, V3::Y * 0.12, v3(0.25, 0.12, 0.0), 3, V3::Y, V3::Z, k); let f = v3(4.0, -7.0, 5.0); let q = Panes { panes, links: links.clone(), cell: 0.02, cases: vec![Case { on: vec![on(1, v3(0.2, 0.12, 0.15), f)], spin: v3(3.0, 1.0, -4.0), ..Default::default() }], ..Default::default() };
    let r = &q.solve().unwrap()[0]; let kg = q.kg().unwrap(); let m0 = 0.25 * 0.12 * 0.006 * RHO; let passed = r.links.iter().zip(&links).fold(V3::ZERO, |s, (l, k)| s + k.x * l[0] + k.z.cross(k.x) * l[1] + k.z * l[2]);
    // The first panel is only pulled along by the joints: its share of f/m, plus how the two swing round their shared middle.
    let mid = (v3(0.125, 0.06, 0.0) * m0 + v3(0.125, 0.12, 0.09) * (kg - m0)) * (1.0 / kg); let c = v3(0.125, 0.06, 0.0) - mid; let w = v3(3.0, 1.0, -4.0); let plate = |m: f64, a: f64, b: f64, at: V3, z: bool| { let (ix, iy, iz) = if z { (b * b, a * a + b * b, a * a) } else { (b * b, a * a, a * a + b * b) }; let r = at - mid; let d = r.dot(r); M3(v3(m * ix / 12.0 + m * (d - r.x * r.x), -m * r.x * r.y, -m * r.x * r.z), v3(-m * r.x * r.y, m * iy / 12.0 + m * (d - r.y * r.y), -m * r.y * r.z), v3(-m * r.x * r.z, -m * r.y * r.z, m * iz / 12.0 + m * (d - r.z * r.z))) };
    let i = plate(m0, 0.25, 0.12, v3(0.125, 0.06, 0.0), false) + plate(kg - m0, 0.25, 0.18, v3(0.125, 0.12, 0.09), true); let t = (v3(0.2, 0.12, 0.15) - mid).cross(f) - w.cross(i * w); let det = i.0.dot(i.1.cross(i.2)); let up = M3(i.1.cross(i.2), i.2.cross(i.0), i.0.cross(i.1)).t() * (1.0 / det) * t; let a = f * (1.0 / kg) + up.cross(c) + w.cross(w.cross(c)); let want = a * m0;
    println!("panes      joints pass {passed:.4?}, the first panel needs {want:.4?}"); assert!((passed - want).norm() < 0.03 * want.norm());
}
/// With nought for the grid every panel is one stiff thing. That has to be what panels a million times stiffer do: the same pushes through every joint, the same moves, the same feet on the floor. And with real panels and real screws the joints carry nearly the same.
#[test] fn stiff_ones() {
    let (b, d, t) = (0.3, 0.2, 0.018); let hold = [2e6, 2e6, 1e6, 60.0, 80.0, 60.0]; let boards = |e: f64| vec![pane(V3::ZERO, V3::X, V3::Z, b, d, t), pane(V3::Y * 0.1, V3::X, V3::Z, b, d, t), pane(v3(0.05, 0.0, 0.1), V3::X, V3::Y, 0.12, 0.1, t), pane(v3(0.25, 0.0, 0.02), V3::Y, V3::Z, 0.1, 0.12, t)].into_iter().map(|p| Pane { e, ..p }).collect::<Vec<_>>(); let mut links = vec![];
    for (p, y, z) in [(0, 0.0, V3::Y), (1, 0.1, -V3::Y)] { links.extend(row(p, 2, v3(0.05, y, 0.1), v3(0.17, y, 0.1), 3, V3::Z, z, hold)); links.extend(row(p, 3, v3(0.25, y, 0.02), v3(0.25, y, 0.14), 2, V3::X, z, hold)); }
    let feet = [v3(0.01, 0.0, 0.0), v3(0.29, 0.0, 0.0), v3(0.01, 0.1, 0.0), v3(0.29, 0.1, 0.0)]; let at = [v3(0.1, 0.0, 0.18), v3(0.2, 0.1, 0.15)]; let g = V3::Z * -9.81; let cases = vec![Case { on: vec![on(0, at[0], v3(5.0, 3.0, -20.0)), on(1, at[1], v3(-4.0, 6.0, -10.0))], g, ..Default::default() }, Case { on: vec![on(0, at[0], v3(0.0, 2.0, -100.0))], g, ..Default::default() }, Case { on: vec![on(1, at[1], v3(0.0, -9.0, 4.0))], g, ..Default::default() }];
    let all = |e: f64, cell: f64| Panes { panes: boards(e), links: links.clone(), cell, feet: feet.iter().enumerate().map(|(i, p)| (spot(i / 2, *p), 0.4)).collect(), spots: vec![spot(0, at[0]), spot(1, at[1])], cases: cases.clone(), ..Default::default() }.solve().unwrap(); let (stiff, hard, real) = (all(E, 0.0), all(E * 1e6, 0.03), all(E, 0.03));
    let most = |l: &[Told]| l.iter().flat_map(|t| t.links.iter().flat_map(|l| l[..3].iter().map(|v| v.abs()))).fold(0.0, f64::max); let off = |a: &[Told], b: &[Told]| a.iter().zip(b).flat_map(|(a, b)| a.links.iter().zip(&b.links).flat_map(|(a, b)| (0..3).map(|k| (a[k] - b[k]).abs()).collect::<Vec<_>>())).fold(0.0, f64::max) / most(b);
    let feet = |a: &[Told], b: &[Told]| a.iter().zip(b).flat_map(|(a, b)| a.feet.iter().zip(&b.feet).map(|(a, b)| (*a - *b).norm())).fold(0.0, f64::max); let move_ = |l: &[Told], i: usize| far(&l[i], (0, at[0]), (1, at[1])).norm() * 1e6;
    println!("panes      stiff panels next to ones a million times stiffer: joints {:.2e} of the biggest, feet {:.2e} N, next to real ones {:.3}, biggest {:.3} and {:.3} N", off(&stiff, &hard), feet(&stiff, &hard), off(&stiff, &real), most(&stiff), most(&real)); assert!(off(&stiff, &hard) < 1e-3 && feet(&stiff, &hard) < 1e-2); for i in 0..3 { close("how far one end goes from the other, um", move_(&stiff, i), move_(&hard, i), 1e-3); } assert!(off(&stiff, &real) < 0.35 && stiff.iter().all(|t| t.work.iter().all(|w| *w == 0.0)));
}
/// When a whole frame leans over sideways, next to sums from the books. A post on a hinge with a spring gives way at k / L, one that bends at a quarter of Euler's push, and two posts under a stiff beam at a quarter of it each if their feet can turn.
#[test] fn it_leans() {
    let (w, h, t, p): (f64, f64, f64, f64) = (0.03, 0.3, 0.003, 4.0); let stiff = |b: Pane| Pane { e: E * 1e5, ..b }; let i = w * t.powi(3) / 12.0; let euler = std::f64::consts::PI.powi(2) * E * i / (4.0 * h * h);
    // One strip glued along its lower end to a stiff block that's held for good, with a weight on top. The book's sum for a strip leaves out what a plate gets from its own width, so nu is nought.
    let small = |on: usize, at: V3| Spot { on, at, r: 0.0 }; let post = |f: V3| Panes { panes: vec![Pane { nu: 0.0, ..pane(v3(-w / 2.0, 0.0, 0.0), V3::X, V3::Z, w, h, t) }, stiff(pane(v3(-w / 2.0, 0.0, -0.02), V3::X, V3::Z, w, 0.02, t))], links: row(1, 0, v3(-w / 2.0, 0.0, 0.0), v3(w / 2.0, 0.0, 0.0), 4, V3::Y, V3::Z, FAST), cell: 0.01, base: Base::One(small(1, V3::ZERO)), cases: vec![Case { on: vec![(small(0, V3::Z * h), f, V3::ZERO)], ..Default::default() }], ..Default::default() };
    close("a post with a weight on top, times its load", post(V3::Z * -p).solve().unwrap()[0].leans, euler / p, 0.02); assert!(post(V3::Z * p).solve().unwrap()[0].leans.is_infinite() && post(V3::Z * -p).solve().map(|r| r[0].leans).unwrap() > 0.0); let q = Panes { base: Base::Nobody, ..post(V3::Z * -p) }; assert!(q.solve().unwrap()[0].leans.is_infinite());
    // Two stiff boards square to each other, one lying, one standing on it, with only the joint's own spring to keep that upright: k / L, less what's taken off in case it bends.
    let k = 3.0; let lean = |k: f64| { let mut l = row(0, 1, v3(-w / 2.0, 0.0, 0.0), v3(w / 2.0, 0.0, 0.0), 1, V3::Y, V3::Z, FAST); l[0].k[4] = k; l[0].r = 0.0; Panes { panes: vec![stiff(pane(v3(-0.1, -0.1, 0.0), V3::X, V3::Y, 0.2, 0.2, 0.01)), stiff(pane(v3(-w / 2.0, 0.0, 0.0), V3::X, V3::Z, w, h, 0.01))], links: l, cell: 0.02, feet: [(-0.1, -0.1), (0.1, -0.1), (0.1, 0.1), (-0.1, 0.1)].iter().map(|(x, y)| (spot(0, v3(*x, *y, 0.0)), 0.4)).collect(), base: Base::Feet, cases: vec![Case { on: vec![(small(1, V3::Z * h), V3::Z * -p, V3::ZERO)], g: V3::Z * -9.81, ..Default::default() }], ..Default::default() } };
    close("a stiff post on a springy joint", lean(k).solve().unwrap()[0].leans, 0.822467 * k / (h * p), 0.02); close("and with one twice as stiff", lean(2.0 * k).solve().unwrap()[0].leans, 0.822467 * 2.0 * k / (h * p), 0.02);
    // Two posts on feet, one at each end of a stiff beam, glued to it all along. Each foot can turn, so each post goes like one that's held at the top and free at the foot.
    let d = 0.2; let frame = |f: V3| { let post = |x: f64| Pane { nu: 0.0, ..pane(v3(x, -w / 2.0, 0.0), V3::Y, V3::Z, w, h, t) }; let mut links = row(2, 0, v3(0.0, -w / 2.0, h), v3(0.0, w / 2.0, h), 4, V3::X, -V3::Z, FAST); links.extend(row(2, 1, v3(d, -w / 2.0, h), v3(d, w / 2.0, h), 4, V3::X, -V3::Z, FAST)); Panes { panes: vec![post(0.0), post(d), stiff(pane(v3(0.0, -w / 2.0, h), V3::X, V3::Y, d, w, t))], links, cell: 0.01, feet: [(0, 0.0, -1.0), (0, 0.0, 1.0), (1, d, -1.0), (1, d, 1.0)].iter().map(|(n, x, y)| (small(*n, v3(*x, y * w / 2.0, 0.0)), 0.4)).collect(), base: Base::Feet, cases: vec![Case { on: vec![(small(2, v3(d / 2.0, 0.0, h)), f, V3::ZERO)], g: V3::Z * -9.81, ..Default::default() }], ..Default::default() } };
    let r = frame(V3::Z * -2.0 * p).solve().unwrap(); close("two posts under a beam, times their load", r[0].leans, euler / p, 0.04);
}
