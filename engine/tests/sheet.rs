mod common;
use common::known;
use engine::{frame::{Case, Frame, Section}, math::*, sheet::*};
const E: f64 = 70e9;
fn one(l: f64, w: f64, t: f64, nu: f64) -> Sheet { Sheet { x0: 0.0, x1: l, y0: -w / 2.0, y1: w / 2.0, z: 0.0, t, e: E, nu, rho: 2700.0, ok: 100e6, near: 50e6 } }
fn wall(on: usize, w: f64) -> Tie { Tie { a: on, b: on, x: 0.0, y: 0.0, wx: 0.0, wy: w } }
fn push(on: usize, x: f64, w: f64, f: [f64; 5]) -> Push { Push { on, x, y: 0.0, wx: 0.0, wy: w, f } }

#[test] fn strip_bends_like_a_beam() {
    let (l, w, t) = (0.3, 0.05, 0.003); let s = Sheets { h: 0.01, sheets: vec![one(l, w, t, 0.0)], held: vec![wall(0, w)], cases: vec![vec![push(0, l, w, [0.0, 0.0, 10.0, 0.0, 0.0])]], ..Default::default() }; let a = s.solve().unwrap(); let i = w * t.powi(3) / 12.0;
    known("sheet", "tip of a strip held at one end, mm", a.far[0] * 1e3, 10.0 * l.powi(3) / (3.0 * E * i) * 1e3, 0.002, "P L3 / 3EI");
    known("sheet", "stress near its root, MPa", a.worst[0].1 / 1e6, 10.0 * (l - SPOT * t / 2.0) * (t / 2.0) / i / 1e6, 0.02, "M c / I");
}
#[test] fn strip_stretches() {
    let (l, w, t) = (0.2, 0.05, 0.002); let s = Sheets { h: 0.01, sheets: vec![one(l, w, t, 0.0)], held: vec![wall(0, w)], cases: vec![vec![push(0, l, w, [1000.0, 0.0, 0.0, 0.0, 0.0])]], ..Default::default() }; let a = s.solve().unwrap(); known("sheet", "stress in a pulled strip, MPa", a.worst[0].1 / 1e6, 1000.0 / (w * t) / 1e6, 0.02, "P / A");
}
/// Held all round its edge, tilts and all, with the load spread evenly.
#[test] fn square_plate_under_an_even_load() {
    let (l, t, q) = (0.4f64, 0.003f64, 1000.0); let mut held = vec![]; let n = 32; for i in 0..=n { let x = l * i as f64 / n as f64; for (a, b) in [(x, -l / 2.0), (x, l / 2.0), (0.0, x - l / 2.0), (l, x - l / 2.0)] { held.push((a, b)); } }
    // Every corner of the grid along the edge is held still, tilts and all.
    let d = E * t.powi(3) / 12.0 / (1.0 - 0.09); let clamp = Sheets { h: l / n as f64, sheets: vec![one(l, l, t, 0.3)], held: held.iter().map(|&(x, y)| Tie { a: 0, b: 0, x, y, wx: 0.0, wy: 0.0 }).collect(), cases: vec![vec![Push { on: 0, x: l / 2.0, y: 0.0, wx: l, wy: l, f: [0.0, 0.0, q * l * l, 0.0, 0.0] }]], ..Default::default() }.solve().unwrap();
    known("sheet", "middle of a square plate with clamped edges, mm", clamp.far[0] * 1e3, 0.00126 * q * l.powi(4) / d * 1e3, 0.03, "Timoshenko, table 35");
}
/// Two strips held apart by blocks, against the same thing made of beams.
#[test] fn two_sheets_work_as_one() {
    let (l, w, t, gap) = (0.24, 0.04, 0.002, 0.04); let sheets = vec![Sheet { z: 0.0, ..one(l, w, t, 0.0) }, Sheet { z: gap, ..one(l, w, t, 0.0) }]; let at = [0.08, 0.16, 0.24]; let s = Sheets { h: 0.005, sheets, ties: at.iter().map(|&x| Tie { a: 0, b: 1, x, y: 0.0, wx: 0.0, wy: w }).collect(), held: vec![wall(0, w), wall(1, w)], cases: vec![vec![push(0, l, w, [0.0, 0.0, 50.0, 0.0, 0.0]), push(1, l, w, [0.0, 0.0, 50.0, 0.0, 0.0])]], ..Default::default() }; let a = s.solve().unwrap();
    let mut f = Frame::default(); let bar = Section { ks: 0.0, ..Section::bar(w, t, E, E / 2.0, 2700.0) }; let stiff = Section { ks: 0.0, ..Section::bar(w, 0.03, E * 1e3, E * 1e3, 1.0) }; let mut was = vec![]; for x in [0.0, 0.08, 0.16, 0.24] { let n = [f.node(v3(x, 0.0, 0.0)), f.node(v3(x, 0.0, gap))]; if was.is_empty() { for k in n { f.fixed[k] = [true; 6]; } } else { for k in 0..2 { f.run(was[k], n[k], bar, V3::Z, 4); } f.member(n[0], n[1], stiff, V3::X); } was = n.to_vec(); }
    let k = f.solve().unwrap(); let b = f.load(&k, &Case { loads: was.iter().map(|&n| (n, v3(0.0, 0.0, 50.0), V3::ZERO)).collect(), felt: V3::ZERO }); known("sheet", "tip of two strips joined by blocks, mm", a.far[0] * 1e3, b.move_[was[0]][2] * 1e3, 0.04, "the same thing as a frame of beams");
}
#[test] fn half_is_as_good_as_the_whole() {
    let sheets = vec![Sheet { x0: -0.2, x1: 0.2, y0: -0.15, y1: 0.15, z: 0.0, ..one(0.0, 0.0, 0.003, 0.3) }]; let c: Vec<Push> = [(0.15, 0.1), (0.15, -0.1), (-0.15, 0.1), (-0.15, -0.1)].iter().map(|&(x, y)| Push { on: 0, x, y, wx: 0.02, wy: 0.02, f: [0.0, 0.0, 25.0, 0.0, 0.0] }).chain([Push { on: 0, x: 0.0, y: 0.0, wx: 0.1, wy: 0.1, f: [0.0, 0.0, -100.0, 0.0, 0.0] }]).collect();
    let mut s = Sheets { h: 0.01, sheets, cases: vec![c], holes: vec![Hole { on: 0, x: 0.1, y: 0.05, r: 0.02 }, Hole { on: 0, x: 0.1, y: -0.05, r: 0.02 }, Hole { on: 0, x: -0.1, y: 0.0, r: 0.02 }], ..Default::default() }; let a = s.solve().unwrap(); s.mirror = true; let b = s.solve().unwrap(); known("sheet", "a flying plate worked out whole and by halves, bend in mm", b.far[0] * 1e3, a.far[0] * 1e3, 0.01, "the same plate"); known("sheet", "and its worst stress, MPa", b.worst[0].1 / 1e6, a.worst[0].1 / 1e6, 0.01, "the same plate");
}
/// A strip full of round holes in a triangle pattern, on a grid that can barely see them and on one that can.
#[test] fn holes_seen_roughly_and_finely() {
    let (l, w, p) = (0.36, 0.18, 0.036); let mut holes = vec![]; for i in 1..10 { for j in -2i32..=2 { let (x, y) = (i as f64 * p, (j as f64 + if i % 2 == 0 { 0.5 } else { 0.0 }) * p * 1.1547); if y.abs() + 0.012 < w / 2.0 { holes.push(Hole { on: 0, x, y, r: 0.012 }); } } }
    let go = |h: f64| Sheets { h, sheets: vec![one(l, w, 0.003, 0.3)], held: vec![wall(0, w)], cases: vec![vec![push(0, l, w, [0.0, 0.0, 10.0, 0.0, 0.0])]], holes: holes.clone(), ..Default::default() }.solve().unwrap(); let (a, b) = (go(0.012), go(0.003)); eprintln!("rough {} fine {} stress {} {}", a.far[0], b.far[0], a.worst[0].1, b.worst[0].1); assert!(a.far[0] > b.far[0] * 0.95 && a.far[0] < b.far[0] * 1.25, "rough {} fine {}", a.far[0], b.far[0]);
}
#[test] fn lightening_keeps_its_word() {
    let (l, w) = (0.4, 0.2); let mut holes = vec![]; for i in 0..9 { for j in 0..4 { holes.push(Hole { on: 0, x: 0.04 + i as f64 * 0.04, y: -0.06 + j as f64 * 0.04, r: 0.016 }); } } let n = holes.len();
    let mut s = Sheets { h: 0.01, sheets: vec![Sheet { ok: 120e6, near: 60e6, ..one(l, w, 0.004, 0.3) }], held: vec![wall(0, w)], cases: vec![vec![push(0, l, w, [0.0, 0.0, 60.0, 0.0, 0.0])]], holes, ..Default::default() }; let solid = s.sheets[0]; let (whole, got) = s.lighten(1.3, 0.004, 0.0005, 24).unwrap(); let full = (solid.x1 - solid.x0) * w * solid.t * solid.rho;
    eprintln!("kept {} of {n}, {:.3} of {:.3} kg, give {:.3}, worst {:.3}", s.holes.iter().filter(|h| h.r > 0.0).count(), s.weight(), full, got.give[0] / whole.give[0], got.worst[0].0); assert!(got.worst[0].0 <= 1.0 && got.give[0] <= whole.give[0] * 1.3 + 1e-12 && s.weight() < full * 0.93); let mean = |a: f64, b: f64| { let v: Vec<f64> = s.holes.iter().filter(|h| h.x > a && h.x < b).map(|h| h.r).collect(); v.iter().sum::<f64>() / v.len() as f64 }; assert!(mean(0.25, 0.4) > mean(0.0, 0.15), "bigger holes belong where less goes through");
}
/// Two plates with clamps between them, pulled up at the outer ones and down at the inner ones the way an arm does it. The grid mustn't matter much.
#[test] fn the_grid_hardly_matters() {
    let mut out = vec![]; for h in [0.012, 0.006, 0.003] { let sheets = [0.0, 0.05].map(|z| Sheet { x0: -0.18, x1: 0.18, y0: -0.14, y1: 0.14, z, ..one(0.0, 0.0, 0.003, 0.3) }).to_vec(); let (mut ties, mut c) = (vec![], vec![]); for (sx, sy) in [(1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)] { for (q, f) in [(0.05, -300.0), (0.09, 400.0)] { ties.push(Tie { a: 0, b: 1, x: sx * q, y: sy * q, wx: 0.028, wy: 0.028 }); for on in 0..2 { c.push(Push { on, x: sx * q, y: sy * q, wx: 0.028, wy: 0.028, f: [0.0, 0.0, f / 2.0, 0.0, 0.0] }); } } } c.push(Push { on: 1, x: 0.0, y: 0.0, wx: 0.1, wy: 0.06, f: [0.0, 0.0, -400.0, 0.0, 0.0] }); let a = Sheets { h, mirror: true, sheets, ties, cases: vec![c], ..Default::default() }.solve().unwrap(); eprintln!("grid {h}: give {:.4} J, bends {:.3} mm, {:.1} MPa", a.give[0], a.far[0] * 1e3, a.worst[0].1 / 1e6); out.push((a.give[0], a.worst[0].1)); }
    let f = out[2]; assert!((out[0].0 / f.0 - 1.0).abs() < 0.15 && (out[1].0 / f.0 - 1.0).abs() < 0.06, "{out:?}"); assert!((out[0].1 / f.1 - 1.0).abs() < 0.25 && (out[1].1 / f.1 - 1.0).abs() < 0.15, "{out:?}");
}
