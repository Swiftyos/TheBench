//! Sticks sawn from what shops sell, against sums by hand and a ruler.
mod common;
use common::known;
use engine::{math::*, sticks::*};
extern "C" { fn clock() -> u64; }
/// Seconds of work this process has done: a busy computer doesn't change it.
fn worked() -> f64 { unsafe { clock() as f64 / 1e6 } }

const HOUR: f64 = 15.0;
/// Pine as shops sell it: wide, thick, long, $.
const PINE: [[f64; 4]; 21] = [[6.0, 6.0, 2400.0, 2.5], [9.0, 9.0, 2400.0, 3.0], [12.0, 12.0, 2400.0, 3.6], [18.0, 18.0, 2400.0, 4.5], [25.0, 25.0, 2400.0, 6.0], [34.0, 34.0, 2400.0, 7.5], [44.0, 44.0, 2400.0, 10.0], [18.0, 6.0, 2400.0, 3.2], [25.0, 6.0, 2400.0, 3.6], [36.0, 6.0, 2400.0, 8.91], [25.0, 12.0, 2400.0, 4.5], [36.0, 12.0, 2400.0, 5.5], [44.0, 12.0, 2400.0, 6.0], [25.0, 18.0, 2400.0, 5.0], [36.0, 18.0, 2400.0, 6.0], [44.0, 18.0, 2400.0, 6.5], [44.0, 25.0, 2400.0, 7.5], [69.0, 18.0, 2400.0, 7.5], [95.0, 20.0, 1800.0, 3.71], [63.0, 38.0, 2400.0, 5.47], [89.0, 38.0, 2400.0, 8.34]];
fn pine() -> Stuff { Stuff { e: 9.7e9, g: 0.6e9, soft: 0.23e9, rho: 460.0, ok: 5.74e6, long: 4.76e6, shear: 1.0 / 6.0, knots: 0.6 } }
/// What a screw does between two bits of pine: across, N sideways and out, and how long it is.
fn screws(a: f64, b: f64) -> Vec<Fix> {
    let mut l = vec![]; for (id, (d, side, out, long)) in [(4.0, 425.0, 139.0, vec![16.0, 20.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0, 60.0, 70.0]), (3.5, 335.0, 107.0, vec![12.0, 16.0, 20.0, 25.0, 30.0, 35.0, 40.0, 50.0]), (3.0, 255.0, 78.0, vec![12.0, 16.0, 20.0, 25.0, 30.0, 35.0, 40.0])].into_iter().enumerate() {
        let Some(x) = long.iter().rev().find(|x| **x <= a + b - 1.0 && **x - a >= 4.0 * d) else { continue }; if a < 1.5 * d { continue; } let k = 460f64.powf(1.5) * d / 23.0 * 1000.0; let bite = ((x - a) / (4.5 * d)).min(1.0); l.push(Fix { shear: side * bite, pull: out * bite, ks: k, kp: k, end: 7e-3 * d, side: 3e-3 * d, apart: 4e-3 * d, cost: 2.6 * HOUR / 60.0 + 0.03 * (0.6 + x / 100.0), long: 0.83, id: id * 1000 + *x as usize }); } l
}
fn shop() -> (Vec<Sold>, Vec<Vec<Vec<Fix>>>) {
    let mut thick: Vec<f64> = PINE.iter().flat_map(|s| [s[0], s[1]]).collect(); thick.sort_by(f64::total_cmp); thick.dedup(); let k = |t: f64| thick.iter().position(|x| *x == t).unwrap();
    (PINE.iter().map(|[w, t, l, p]| Sold { w: w / 1e3, t: t / 1e3, long: l / 1e3, price: *p, cut: (3.0 + w / (550.0 * (18.0 / t).min(1.0))) * HOUR / 60.0, kind: [k(*w), k(*t)], wall: 0.0 }).collect(), thick.iter().map(|a| thick.iter().map(|b| screws(*a, *b)).collect()).collect())
}
fn disc(r: f64, out: V3) -> Vec<V3> { let (u, v) = (out.side(), out.cross(out.side())); (0..24).map(|i| { let a = i as f64 * std::f64::consts::TAU / 24.0; u * (r * a.cos()) + v * (r * a.sin()) }).collect() }
/// Somewhere it can't be, as a box.
fn block(lo: V3, hi: V3) -> Keep { let c = |i: usize| v3(if i & 1 == 0 { lo.x } else { hi.x }, if i & 2 == 0 { lo.y } else { hi.y }, if i & 4 == 0 { lo.z } else { hi.z }); let mut skin = vec![]; for [a, b, d, e] in [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]] { skin.push([c(a), c(b), c(d)]); skin.push([c(a), c(d), c(e)]); } Keep::new(skin) }
/// The 26 ways out of the middle of a cube: its faces, edges and corners.
fn ways() -> Vec<V3> { let mut l = vec![]; for x in -1..=1 { for y in -1..=1 { for z in -1..=1 { let v = v3(x as f64, y as f64, z as f64); if v.norm() > 0.5 { l.push(v.unit()); } } } } l }
/// A stand for an axle 294 mm up and 100 mm wide, with a slot 60 mm wide down its middle where nothing may be. The axle is pushed 13 N any way, and a hand leans on the top with 50 N any way that isn't up.
fn stand(seed: u64, slot: (V3, V3), roam: f64) -> Ask {
    let (sold, fix) = shop(); let thick = fix.len(); let mut holds = vec![]; for y in [1.0, -1.0] { let out = v3(0.0, -y, 0.0); let cost = { let mut c = vec![f64::INFINITY; thick]; for s in &sold { for (k, t) in [(s.kind[0], s.w), (s.kind[1], s.t)] { if t > 0.0049 && t < 0.02001 { c[k] = 1.1 * HOUR / 60.0; } } } c }; holds.push(Hold { at: v3(0.0, 0.03 * y, 0.294), kind: Kind::Pad(vec![Pad { at: v3(0.0, 0.03 * y, 0.294), out, line: disc(0.019, out), deep: [0.005, 0.02], sits: Sits::Behind, holes: vec![(V3::ZERO, 0.0083)], past: 0.0, room: vec![], cost }]) }); }
    for (x, y) in [(1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)] { let r = |s: f64, lo: f64| if s > 0.0 { [lo, roam] } else { [-roam, -lo] }; holds.push(Hold { at: v3(x * 0.15, y * 0.1, 0.0), kind: Kind::Foot { x: r(x, 0.05), y: r(y, 0.03), mu: 0.4, r: 0.005 } }); }
    holds.push(Hold { at: v3(0.0, 0.04, 0.313), kind: Kind::Hand }); let mut moments = vec![]; for v in ways() { moments.push(Moment { on: vec![(0, v * 6.5, V3::ZERO), (1, v * 6.5, V3::ZERO)], spin: V3::ZERO, long: false, always: false }); } for v in ways() { if v.z < 0.1 { moments.push(Moment { on: vec![(6, v * 50.0, V3::ZERO)], spin: V3::ZERO, long: false, always: false }); } } moments.push(Moment { on: vec![], spin: V3::ZERO, long: true, always: true });
    Ask { stuff: pine(), sold, fix, holds, moments, still: vec![(0, 2, 0.003), (1, 3, 0.003)], keep: vec![block(slot.0, slot.1)], lo: v3(-0.5, -0.5, 0.0), hi: v3(0.5, 0.5, 0.45), mirror: Some((1, 0.0)), gram: 0.0, kerf: 0.0015, seed, starts: 12, steps: 3000, rounds: 4 }
}
const DOWN: (V3, V3) = (V3 { x: -0.25, y: -0.03, z: 0.0 }, V3 { x: 0.25, y: 0.03, z: 0.8 });
fn share(p: &Proof, by: By) -> f64 { p.uses.iter().find(|u| u.by == by).map_or(0.0, |u| u.share) }
fn free(sticks: Vec<Stick>, joints: Vec<Screwed>, on: Vec<(usize, usize)>, feet: Vec<V3>) -> Made { let bought = sticks.iter().map(|s| (s.sold, vec![s.long])).collect(); Made { sticks, joints, on, feet, price: 0.0, kg: 0.0, bought, proof: Proof::default(), looks: 0, solves: 0 } }
fn hand(at: V3) -> Hold { Hold { at, kind: Kind::Hand } }
fn push(on: &[(usize, V3)]) -> Moment { Moment { on: on.iter().map(|(h, f)| (*h, *f, V3::ZERO)).collect(), spin: V3::ZERO, long: false, always: false } }
fn bare(holds: Vec<Hold>, moments: Vec<Moment>, still: Vec<(usize, usize, f64)>) -> Ask { let (sold, fix) = shop(); Ask { stuff: pine(), sold, fix, holds, moments, still, keep: vec![], lo: v3(-2.0, -2.0, -2.0), hi: v3(2.0, 2.0, 2.0), mirror: None, gram: 0.0, kerf: 0.0015, seed: 1, starts: 12, steps: 3000, rounds: 1 } }
/// Along x with its wide side upright.
const EDGE: M3 = M3(V3::X, V3::Z, V3 { x: 0.0, y: -1.0, z: 0.0 });

#[test] fn one_stick_bends_like_the_book() {
    // 40 N in the middle of 600 mm of 44 x 18, on edge.
    let (l, p, w, t) = (0.6, 40.0, 0.044, 0.018); let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let holds = vec![hand(v3(-l / 2.0, 0.0, 0.0)), hand(v3(l / 2.0, 0.0, 0.0)), hand(V3::ZERO)]; let q = push(&[(0, v3(0.0, 0.0, p / 2.0)), (1, v3(0.0, 0.0, p / 2.0)), (2, v3(0.0, 0.0, -p))]); let a = bare(holds.clone(), vec![q.clone()], vec![(2, 0, 0.001)]); let m = free(vec![Stick { at: V3::ZERO, turn: EDGE, long: l, sold }], vec![], vec![(0, 0); 3], vec![]); let r = a.prove(&m).unwrap();
    let st = pine(); let ok = st.ok * 0.6; let slide = |a: f64| 1.5 * (p / 2.0) / a / (ok / 6.0); let bend = p * l / 4.0 / (t * w * w / 6.0) / ok; let i = t * w.powi(3) / 12.0; known("sticks", "one stick on two ends, share of its strength", share(&r, By::Strength), bend.hypot(slide(w * t)), 1e-6, "M / Z with M = P L / 4, and 1.5 V / A");
    known("sticks", "the same, sag, mm", r.moved[0] * 1e3, (p * l.powi(3) / (48.0 * st.e * i) + p * l / (4.0 * st.g * w * t * 5.0 / 6.0)) * 1e3, 1e-6, "P L3 / 48 EI + P L / 4 GA");
    // An 8 mm hole through its middle, from side to side. What's left above and below it carries everything.
    let d = 0.008; let mut h = holds.clone(); h[2] = Hold { at: V3::ZERO, kind: Kind::Pad(vec![Pad { at: v3(0.0, -t / 2.0, 0.0), out: v3(0.0, -1.0, 0.0), line: disc(0.012, v3(0.0, -1.0, 0.0)), deep: [0.005, 0.03], sits: Sits::Face, holes: vec![(V3::ZERO, d)], past: 0.0, room: vec![], cost: vec![0.0; a.fix.len()] }]) }; let b = Ask { holds: h, ..bare(vec![], vec![q.clone()], vec![]) }; let r = b.prove(&m).unwrap(); assert!(r.faults.is_empty(), "{:?}", r.faults);
    known("sticks", "with an 8 mm hole in the middle", share(&r, By::Strength), (p * l / 4.0 / (t * (w.powi(3) - d.powi(3)) / (6.0 * w)) / ok).hypot(slide((w - d) * t)), 1e-6, "Z = t (w3 - d3) / 6 w");
    // Thin steel, short and as long as it's sold. The bits beside a hole are some ten thousand million times stiffer than the whole of it is, and it still has to come out right.
    let thin = PINE.iter().position(|s| s[0] == 36.0 && s[1] == 6.0).unwrap(); let (w6, t6) = (0.036f64, 0.006); let steel = Stuff { e: 210e9, g: 80.8e9, soft: 210e9, rho: 7850.0, ok: 138e6, long: 138e6, shear: 0.577, knots: 1.0 };
    for l in [0.6f64, 2.3] { let mut b = Ask { stuff: steel, holds: b.holds.clone(), still: vec![(2, 0, 0.001)], ..bare(vec![], vec![q.clone()], vec![]) }; b.holds[0].at.x = -l / 2.0; b.holds[1].at.x = l / 2.0; if let Kind::Pad(p) = &mut b.holds[2].kind { p[0].at = v3(0.0, -t6 / 2.0, 0.0); p[0].holes[0].1 = 0.004; } let r = b.prove(&free(vec![Stick { at: V3::ZERO, turn: EDGE, long: l, sold: thin }], vec![], vec![(0, 0); 3], vec![])).unwrap(); assert!(r.faults.is_empty(), "{:?}", r.faults);
        known("sticks", &format!("{l} m of thin steel with a 4 mm hole, sag, mm"), r.moved[0] * 1e3, (p * l.powi(3) / (48.0 * steel.e * t6 * w6.powi(3) / 12.0) + p * l / (4.0 * steel.g * w6 * t6 * 5.0 / 6.0)) * 1e3, 1e-3, "P L3 / 48 EI + P L / 4 GA"); }
    // Squeezed from end to end, a stick bows out the thin way.
    let squeeze = 30.0; let a = bare(holds, vec![push(&[(0, v3(squeeze, 0.0, 0.0)), (1, v3(-squeeze, 0.0, 0.0))])], vec![]); let r = a.prove(&m).unwrap(); let i = w * t.powi(3) / 12.0; let euler = std::f64::consts::PI.powi(2) * st.e * i / (l * l); known("sticks", "squeezed end to end, how near bowing", share(&r, By::Bows), BOWS * squeeze / (euler / (1.0 + euler / (st.g * w * t * 5.0 / 6.0))), 1e-3, "Euler with shear (Engesser), 2.5 times over");
}
/// Two bits of 44 x 18 lying across each other, the second on top, with screws at these spots.
fn cross(at: &[P], f: impl Fn(&Fix) -> (V3, V3)) -> (Ask, Made, Fix) {
    let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let t = 0.018; let mut a = bare(vec![hand(v3(0.0, 0.0, -t / 2.0)), hand(v3(0.0, 0.0, t / 2.0))], vec![], vec![]); let k = a.sold[sold].kind[1]; let x = a.fix[k][k][1]; let (g, m) = f(&x); a.moments = vec![Moment { on: vec![(0, -g, -m), (1, g, m)], spin: V3::ZERO, long: false, always: false }];
    let sticks = vec![Stick { at: v3(0.0, 0.0, -t / 2.0), turn: M3(V3::X, V3::Y, V3::Z), long: 0.2, sold }, Stick { at: v3(0.0, 0.0, t / 2.0), turn: M3(V3::Y, -V3::X, V3::Z), long: 0.2, sold }]; let m = free(sticks, vec![Screwed { a: 0, b: 1, into: V3::Z, at: at.iter().map(|p| v3(p[0], p[1], 0.0)).collect(), fix: x.id }], vec![(0, 0), (1, 0)], vec![]); (a, m, x)
}
#[test] fn screws_share_a_push() {
    let (s, two) = (0.0106, [[-0.0106, -0.0106], [0.0106, 0.0106]]); let (mut a, m, x) = cross(&two, |_| (v3(0.0, 0.0, 60.0), V3::ZERO)); let r = a.prove(&m).unwrap(); assert!(r.faults.is_empty(), "{:?}", r.faults); known("sticks", "two screws pulled straight out", share(&r, By::Screws), 30.0 / x.pull, 1e-3, "half each");
    // For good, a screw carries less. So does the stick, by its own share.
    let bends = share(&r, By::Strength); a.moments[0].long = true; let r = a.prove(&m).unwrap(); known("sticks", "the same for days", share(&r, By::Screws), 30.0 / x.pull / x.long, 1e-3, "over the share that lasts"); known("sticks", "and how hard the sticks work", share(&r, By::Strength), bends * a.stuff.ok / a.stuff.long, 1e-9, "over the same for wood");
    let (a, m, x) = cross(&two, |_| (V3::ZERO, v3(0.0, 0.0, 3.0))); known("sticks", "two screws and a twist about them, sideways push on each", share(&a.prove(&m).unwrap(), By::Screws), 3.0 / (2.0 * s * 2f64.sqrt()) / x.shear, 0.03, "M / apart. They sit to one side of both sticks' middles, so they're pulled a little too");
    // Bent open about y, with a screw at each corner: pressed along one edge, pulled everywhere else. The same sum as for a cracked beam.
    let four = [[-s, -s], [s, s], [-s, s], [s, -s]]; let (a, m, x) = cross(&four, |_| (V3::ZERO, v3(0.0, 2.0, 0.0))); let st = pine(); let (w, e) = (0.044, 0.022); let bw = 2.0 * st.soft / 0.036 * w; let sum = |x0: f64, n: i32| [e - s, e + s].iter().map(|d| 2.0 * x.kp * (d - x0).max(0.0).powi(n)).sum::<f64>(); let (mut lo, mut hi) = (0.0, e + s); for _ in 0..60 { let c = (lo + hi) / 2.0; if bw * c * c / 2.0 < sum(c, 1) { lo = c } else { hi = c } }
    let k = bw * lo.powi(3) / 3.0 + sum(lo, 2); known("sticks", "four screws bent open, pull on the hardest", share(&a.prove(&m).unwrap(), By::Screws), x.kp * 2.0 * (e + s - lo) / k / x.pull, 0.08, "b k x2 / 2 = screws pulled");
}
/// A ball in flat bits, all its corners `r` from the middle.
fn ball(c: V3, r: f64, n: usize) -> Keep { let p = |i: usize, j: usize| { let (a, b) = (std::f64::consts::PI * i as f64 / n as f64, std::f64::consts::PI * j as f64 / n as f64); c + v3(a.sin() * b.cos(), a.sin() * b.sin(), a.cos()) * r }; let mut skin = vec![]; for i in 0..n { for j in 0..2 * n { let (a, b, d, e) = (p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)); if i > 0 { skin.push([a, b, e]); } if i + 1 < n { skin.push([b, d, e]); } } } Keep::new(skin) }
#[test] fn it_knows_what_a_stick_runs_into() {
    // A block runs into a ball just when its nearest point is nearer the middle than the ball goes. This one is 9,800 flat pieces, none of them more than a five hundredth of `r` further in.
    let (c, r) = (v3(0.1, -0.2, 0.3), 0.08); let k = ball(c, r, 50); let mut x = 7u64; let mut any = || { x ^= x << 13; x ^= x >> 7; x ^= x << 17; (x >> 11) as f64 / (1u64 << 53) as f64 * 2.0 - 1.0 }; let (mut into, mut clear) = (0, 0);
    for _ in 0..4000 { let d = v3(any(), any(), any()).unit(); let u = d.side(); let b = Block { at: c + v3(any(), any(), any()) * 0.12, way: [d, u, d.cross(u)], half: [0.02 + 0.08 * any().abs(), 0.005 + 0.02 * any().abs(), 0.003 + 0.01 * any().abs()] }; let q = c - b.at; let gap = (0..3).map(|i| (q.dot(b.way[i]).abs() - b.half[i]).max(0.0).powi(2)).sum::<f64>().sqrt(); if gap < 0.99 * r { assert!(k.hits(&b, 0.0), "it misses one {:.2} mm in", (r - gap) * 1e3); into += 1; } else if gap > r { assert!(!k.hits(&b, 0.0), "it sees one that's {:.2} mm clear", (gap - r) * 1e3); clear += 1; } }
    println!("{into} run into the ball, {clear} don't"); assert!(into > 500 && clear > 500);
}
#[test] fn a_ruler_would_find_these() {
    // One bit of 44 x 18, 200 mm long, held at its middle by a bolt through an 8 mm hole that wants 20 mm of stick past it and room for a nut behind.
    let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let t = 0.018; let nut = Block { at: v3(0.0, 0.0, -0.005), way: [V3::X, V3::Y, V3::Z], half: [0.008, 0.008, 0.0049] }; let mut a = bare(vec![], vec![push(&[(0, V3::Z), (1, -V3::Z)])], vec![]); let cost = vec![0.0; a.fix.len()]; a.holds = vec![Hold { at: V3::ZERO, kind: Kind::Pad(vec![Pad { at: V3::ZERO, out: V3::Z, line: disc(0.01, V3::Z), deep: [0.005, 0.03], sits: Sits::Face, holes: vec![(V3::ZERO, 0.008)], past: 0.02, room: vec![(nut, true)], cost }]) }, hand(v3(0.05, 0.0, 0.0))];
    let lies = |x: f64, y: f64, z: f64, long: f64| Stick { at: v3(x, y, z - t / 2.0), turn: M3(V3::X, V3::Y, V3::Z), long, sold }; let says = |l: Vec<Stick>| { let n = l.len(); let j = (1..n).map(|i| Screwed { a: 0, b: i, into: -V3::Z, at: vec![v3(-0.08, -0.008, -t), v3(-0.08, 0.008, -t)], fix: 0 }).collect(); a.prove(&free(l, j, vec![(0, 0), (0, 0)], vec![])).unwrap().faults };
    assert!(says(vec![lies(0.0, 0.0, 0.0, 0.2)]).is_empty()); let find = |what: &str, l: Vec<Stick>| { let f = says(l); println!("{what}: {f:?}"); f };
    assert!(find("a face 1 mm too low", vec![lies(0.0, 0.0, -0.001, 0.2)]).iter().any(|f| f.contains("needs its face"))); assert!(find("13 mm off to one side", vec![lies(0.0, 0.013, 0.0, 0.2)]).iter().any(|f| f.contains("enough stick round"))); assert!(find("15 mm past the hole, not 20", vec![lies(-0.085, 0.0, 0.0, 0.2)]).iter().any(|f| f.contains("enough stick round"))); assert!(find("20 mm past it", vec![lies(-0.08, 0.0, 0.0, 0.2)]).is_empty());
    // Another stick lying flat on its back, where the nut goes.
    let f = find("a stick over the nut", vec![lies(0.0, 0.0, 0.0, 0.2), Stick { at: v3(0.0, 0.0, -1.5 * t), turn: M3(V3::X, V3::Y, V3::Z), long: 0.2, sold }]); assert!(f.iter().any(|f| f.contains("a nut")));
    assert!(find("one that isn't for sale that long", vec![lies(0.0, 0.0, 0.0, 2.5)]).iter().any(|f| f.contains("longer than any")));
}
#[test] fn the_floor_only_pushes_up() {
    let st = pine(); let b = Block { at: v3(0.0, 0.0, 0.2), way: [V3::X, V3::Y, V3::Z], half: [0.05, 0.05, 0.2] }; let h = Heft::of([(b, st.rho)].into_iter()); let w = h.kg * 9.81; let feet = [v3(0.05, 0.05, 0.0), v3(0.05, -0.05, 0.0), v3(-0.05, 0.05, 0.0), v3(-0.05, -0.05, 0.0)]; let f = Floor::new(h, &feet, 0.4); let at = v3(0.0, 0.0, 0.4);
    let s = f.steady(v3(5.0, 0.0, 0.0), at.cross(v3(5.0, 0.0, 0.0))); known("sticks", "a block pushed at the top slides at, share of the push", s.slides, 0.4 * w / 5.0, 1e-9, "mu W / F"); known("sticks", "and goes over at", s.tips, w * 0.05 / (5.0 * 0.4), 1e-9, "W a / F h");
    let (mut on, mut share) = (vec![], vec![]); for v in ways() { for f0 in [0.5, 2.0, 5.0, 40.0] { let r = v * f0; let m = at.cross(r); let (felt, _) = f.back(r, m, V3::ZERO, &mut on, &mut share); let all = on.iter().fold(V3::ZERO, |a, p| a + *p); assert!(on.iter().all(|p| p.z >= 0.0), "a foot pulls"); assert!(on.iter().all(|p| p.x.hypot(p.y) <= 0.4 * p.z * 1.3 + 1e-9), "a foot grips too well"); assert!(all.x.hypot(all.y) <= 0.4 * all.z + 1e-9); let left = r + all + felt * h.kg; assert!(left.norm() < 1e-9, "the pushes don't add up to nothing: {left:?}"); } }
    // Pushed gently, all of it goes into the floor, and the floor pushes back under where the block leans.
    let r = v3(0.8, 0.0, 0.0); let (felt, _) = f.back(r, at.cross(r), V3::ZERO, &mut on, &mut share); assert!((felt - v3(0.0, 0.0, -9.81)).norm() < 1e-9); known("sticks", "where the floor pushes back, m", on.iter().zip(&feet).map(|(f, p)| f.z * p.x).sum::<f64>() / w, 0.8 * 0.4 / w, 1e-6, "F h / W");
}
#[test] fn one_screw_a_corner_folds() {
    // Two legs that lean on each other and cross at the top, 300 mm up, with a hand on the top.
    let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let (x, z) = (0.15, 0.3); let lean = v3(x, 0.0, z).unit(); let holds: Vec<Hold> = [(x, 0.009), (-x, -0.009)].iter().map(|(x, y)| Hold { at: v3(*x, *y, 0.0), kind: Kind::Foot { x: [-0.3, 0.3], y: [-0.1, 0.1], mu: 0.4, r: 0.005 } }).chain([hand(v3(0.0, 0.0, z))]).collect(); let a = bare(holds, vec![push(&[(2, v3(0.0, 0.0, -50.0))])], vec![(2, 0, 0.003)]); let k = a.sold[sold].kind[1];
    let leg = |s: f64| { let d = v3(-lean.x * s, 0.0, lean.z); Stick { at: v3(x * s, 0.009 * s, 0.0) + d * 0.185, turn: M3(d, V3::Y.cross(d), V3::Y), long: 0.37, sold } }; let made = |n: usize| { let at = [v3(0.0, 0.0, z - 0.012), v3(0.0, 0.0, z + 0.012)][..n].to_vec(); free(vec![leg(1.0), leg(-1.0)], vec![Screwed { a: 1, b: 0, into: V3::Y, at, fix: a.fix[k][k][1].id }], vec![(0, 0), (1, 0), (0, 0)], vec![v3(x, 0.009, 0.0), v3(-x, -0.009, 0.0)]) };
    let one = a.prove(&made(1)).unwrap(); println!("one screw: moves {:.0} mm, {:?}", one.moved[0] * 1e3, one.faults); assert!(one.faults.iter().any(|f| f.contains("one screw"))); assert!(share(&one, By::Sag) > 10.0, "it should fold"); let two = a.prove(&made(2)).unwrap(); println!("two screws: moves {:.2} mm, {:?}", two.moved[0] * 1e3, two.faults); assert!(!two.faults.iter().any(|f| f.contains("one screw"))); assert!(share(&two, By::Sag) < share(&one, By::Sag) / 20.0);
}
/// Everything about a finished stand that somebody could check with a ruler and a price list.
fn check(a: &Ask, m: &Made, slot: (V3, V3)) {
    let b: Vec<Block> = m.sticks.iter().map(|s| Block { at: s.at, way: [s.turn.0, s.turn.1, s.turn.2], half: [s.long / 2.0, a.sold[s.sold].w / 2.0, a.sold[s.sold].t / 2.0] }).collect(); let wall = Block { at: (slot.0 + slot.1) * 0.5, way: [V3::X, V3::Y, V3::Z], half: [(slot.1.x - slot.0.x) / 2.0, (slot.1.y - slot.0.y) / 2.0, (slot.1.z - slot.0.z) / 2.0] };
    for (i, p) in b.iter().enumerate() { assert!(p.bites(&wall) < 3e-4, "stick {i} is in the slot"); assert!((p.half[0] * 2000.0 - (p.half[0] * 2000.0).round()).abs() < 1e-6, "stick {i} isn't a whole number of mm"); for q in &b[..i] { assert!(p.bites(q) < 3e-4, "two sticks share the same space"); } let low = (0..8).map(|c| (0..3).fold(p.at, |s, k| s + p.way[k] * (p.half[k] * if c >> k & 1 == 1 { 1.0 } else { -1.0 })).z).fold(f64::INFINITY, f64::min); assert!(low > -1e-6, "stick {i} is under the floor"); for a in 0..3 { let x = p.way[0].at(a).abs(); assert!(x < 1e-6 || x > 0.059, "stick {i} is nearly straight, but not quite"); } }
    // Every piece comes out of a whole length, with a saw cut between two.
    let mut pieces: Vec<(usize, i64)> = m.sticks.iter().map(|s| (s.sold, (s.long * 1e4).round() as i64)).collect(); for (k, l) in &m.bought { assert!(l.iter().sum::<f64>() + (l.len() - 1) as f64 * a.kerf <= a.sold[*k].long + 1e-9); for x in l { let i = pieces.iter().position(|p| *p == (*k, (x * 1e4).round() as i64)).expect("a piece that's bought but not used"); pieces.remove(i); } } assert!(pieces.is_empty(), "a piece nobody bought");
    let paid: f64 = m.bought.iter().map(|(k, l)| a.sold[*k].price + l.iter().filter(|x| **x < a.sold[*k].long - 1e-9).count() as f64 * a.sold[*k].cut).sum::<f64>() + m.joints.iter().map(|j| j.at.len() as f64 * fix(a, m, j).cost).sum::<f64>() + 2.0 * 1.1 * HOUR / 60.0; known("sticks", "what a stand comes to, $", m.price, paid, 1e-9, "added up from its list");
    // Room for its screws, and two or more at every lap.
    for j in &m.joints { let f = fix(a, m, j); assert!(j.at.len() >= 2, "one screw"); for (i, p) in j.at.iter().enumerate() { for k in [j.a, j.b] { let q = &b[k]; let d = *p - q.at; assert!(q.half[0] - d.dot(q.way[0]).abs() > f.end - 1.5e-4, "a screw is {:.1} mm from an end, not {:.1}", (q.half[0] - d.dot(q.way[0]).abs()) * 1e3, f.end * 1e3); for w in 1..3 { if q.way[w].dot(j.into).abs() < 0.5 { assert!(q.half[w] - d.dot(q.way[w]).abs() > f.side - 1.5e-4, "a screw is too near a side"); } } } for r in &j.at[..i] { assert!((*p - *r).norm() > f.apart - 1.5e-4, "two screws are too near each other"); } } }
    for (h, (i, _)) in a.holds.iter().zip(&m.on) { if let Kind::Pad(_) = h.kind { let q = &b[*i]; let d = h.at - q.at; assert!(d.dot(q.way[0]).abs() < q.half[0] - 0.018 && (1..3).all(|w| q.way[w].y.abs() > 0.5 || d.dot(q.way[w]).abs() < q.half[w] - 0.0185), "there isn't enough stick round the axle"); } }
    assert!(m.proof.faults.is_empty()); for u in &m.proof.uses { assert!(u.share <= 1.0, "{u:?}"); }
}
fn fix(a: &Ask, m: &Made, j: &Screwed) -> Fix { let k = |i: usize| { let s = &m.sticks[i]; a.sold[s.sold].kind[(s.turn.2.dot(j.into).abs() > 0.9) as usize] }; *a.fix[k(j.a)][k(j.b)].iter().find(|f| f.id == j.fix).unwrap() }
#[test] fn a_stand_costs_the_same_wherever_the_search_starts() {
    let mut prices = vec![]; for seed in 1..=4 { let a = stand(seed, DOWN, 0.4); let t = worked(); let m = a.best().unwrap(); println!("seed {seed}: ${:.2}, {} sticks, {} joints, {:.0} g, {:.2} s of work, {} plans", m.price, m.sticks.len(), m.joints.len(), m.kg * 1e3, worked() - t, m.looks); for (k, l) in &m.bought { println!("   {:.0} x {:.0}: {:?} mm", PINE[*k][0], PINE[*k][1], l.iter().map(|x| (x * 1e3).round()).collect::<Vec<_>>()); } for u in &m.proof.uses { println!("   {:?} {:.3}", u.by, u.share); } check(&a, &m, DOWN); assert!(m.looks < 400_000, "it looked at far more plans than it should have to"); prices.push(m.price); }
    let least = prices.iter().fold(f64::INFINITY, |a, b| a.min(*b)); for p in &prices { assert!(*p < least * 1.01, "{prices:?}"); }
}
/// Pins in one flat plane, held by whatever lies behind it, with nothing to stand on and nothing in the way. The first is held against each of the others in turn.
fn pins(at: &[P], seed: u64) -> Ask {
    let (sold, fix) = shop(); let mut cost = vec![f64::INFINITY; fix.len()]; for s in &sold { for (k, t) in [(s.kind[0], s.w), (s.kind[1], s.t)] { if t > 0.0049 && t < 0.03001 { cost[k] = 0.5; } } } let out = v3(0.0, -1.0, 0.0);
    let holds: Vec<Hold> = at.iter().map(|p| { let at = v3(p[0], 0.0, p[1]); Hold { at, kind: Kind::Pad(vec![Pad { at, out, line: disc(0.012, out), deep: [0.005, 0.03], sits: Sits::Behind, holes: vec![(V3::ZERO, 0.006)], past: 0.02, room: vec![], cost: cost.clone() }]) } }).collect();
    let moments = (1..at.len()).flat_map(|i| [v3(0.0, 0.0, 20.0), v3(20.0, 0.0, 0.0), v3(0.0, 5.0, 0.0)].map(|f| push(&[(0, f), (i, -f)]))).collect(); Ask { sold, fix, holds, moments, lo: v3(-0.2, -0.2, -0.2), hi: v3(0.4, 0.2, 0.4), seed, rounds: 4, ..bare(vec![], vec![], vec![]) }
}
#[test] fn everything_may_lie_in_one_plane() {
    // Three places at the corners of a triangle, and only one line across the plane they're in. No stick reaches all three, and two that hold a pin lie side by side, where they can't cross: it takes one more behind them. Any two thicknesses a screw goes through are either too thick together for a pin, or two whole lengths to buy.
    let c = |w: f64, t: f64| (3.0 + w / (550.0 * (18.0f64 / t).min(1.0))) * HOUR / 60.0; let by_hand = 3.71 + 3.0 * c(95.0, 20.0) + 4.0 * (2.6 * HOUR / 60.0 + 0.03 * (0.6 + 35.0 / 100.0)) + 3.0 * 0.5;
    for seed in 1..=4 { let a = pins(&[[0.0, 0.0], [0.22, 0.0], [0.0, 0.18]], seed); let m = a.best().unwrap(); println!("seed {seed}: ${:.2}, {} sticks, {} joints, {:?}", m.price, m.sticks.len(), m.joints.len(), m.bought.iter().map(|(k, l)| (PINE[*k][0], PINE[*k][1], l.iter().map(|x| (x * 1e3).round()).collect::<Vec<_>>())).collect::<Vec<_>>());
        known("sticks", "three pins in one plane, $", m.price, by_hand, 1e-9, "three pieces of the cheapest board, four screws, three holes"); assert_eq!((m.sticks.len(), m.joints.len()), (3, 2)); assert!(m.joints.iter().all(|j| j.at.len() == 2) && m.proof.faults.is_empty() && m.proof.uses.iter().all(|u| u.share <= 1.0)); }
    // All on one line: one stick does it.
    let m = pins(&[[0.0, 0.0], [0.22, 0.0], [0.1, 0.0]], 1).best().unwrap(); known("sticks", "three pins on one line, $", m.price, 3.71 + c(95.0, 20.0) + 1.5, 1e-9, "one piece of the same board, three holes"); assert_eq!((m.sticks.len(), m.joints.len()), (1, 0));
}
#[test] fn a_place_that_only_takes_thin_wood_gets_a_thin_stick() {
    // The axle now sits in wood no thicker than 18 mm. What gives most wood for the money is all thicker than that, but for one wide board that costs as much as a whole stand. A strip of 18 mm does it, though it's poor value by itself.
    let mut a = stand(1, DOWN, 0.4); let kind = |t: f64| PINE.iter().zip(shop().0).find_map(|(p, s)| if p[0] == t { Some(s.kind[0]) } else if p[1] == t { Some(s.kind[1]) } else { None }).unwrap(); let thick = kind(18.0); a.sold.retain(|s| s.t > 0.0181); a.sold.push(Sold { w: 0.044, t: 0.018, long: 2.4, price: 9.0, cut: 0.8, kind: [kind(44.0), thick], wall: 0.0 }); a.sold.push(Sold { w: 0.4, t: 0.018, long: 1.2, price: 30.0, cut: 1.2, kind: [kind(95.0), thick], wall: 0.0 });
    for h in &mut a.holds[..2] { if let Kind::Pad(p) = &mut h.kind { p[0].deep[1] = 0.018; for (i, c) in p[0].cost.iter_mut().enumerate() { if i != thick { *c = f64::INFINITY; } } } }
    let t = worked(); let m = a.best().unwrap(); println!("${:.2}, {:.2} s of work: {:?}", m.price, worked() - t, m.bought.iter().map(|(k, l)| (a.sold[*k].w * 1e3, a.sold[*k].t * 1e3, l.iter().map(|x| (x * 1e3).round()).collect::<Vec<_>>())).collect::<Vec<_>>()); assert!(m.bought.iter().all(|(k, _)| a.sold[*k].w < 0.3), "it bought the board"); assert!(m.on[..2].iter().all(|(i, _)| a.sold[m.sticks[*i].sold].t == 0.018) && m.proof.faults.is_empty() && m.proof.uses.iter().all(|u| u.share <= 1.0));
}
#[test] fn the_same_question_gives_the_same_sticks() { let a = Ask { starts: 6, ..stand(3, DOWN, 0.4) }; let (m, n) = (a.best(), a.best()); assert_eq!(format!("{m:?}"), format!("{n:?}")); }
#[test] fn a_hairs_breadth_changes_nothing() {
    // The proof has a lot that may touch or not. Shift every stick by a millionth of a hair, and everything it says stays the same.
    let a = Ask { rounds: 1, ..stand(1, DOWN, 0.4) }; let m = a.best().unwrap(); let p = a.prove(&m).unwrap(); let mut k = 7u64; for h in [1e-14, 1e-12, 1e-10] { let mut w = m.clone(); for s in &mut w.sticks { for i in 0..3 { k = k.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); s.at += V3::axis(i) * (((k >> 40) as f64 / (1u64 << 24) as f64 - 0.5) * 2.0 * h); } } let q = a.prove(&w).unwrap(); for u in &p.uses { let v = share(&q, u.by); assert!((v - u.share).abs() < 1e-6 * (1.0 + u.share), "{:?} {} and then {v}, {h} m off", u.by, u.share); } }
}
#[test] fn it_says_why_there_is_nothing() {
    // Only thin strips: none is wide enough to go round the axle.
    let mut a = Ask { starts: 2, rounds: 1, ..stand(1, DOWN, 0.4) }; a.sold.retain(|s| s.w < 0.03); assert!(matches!(a.best(), Err(Stuck::Bare(_))), "{:?}", a.best().err());
    // Feet that may only go 55 mm out: a hand tips it over, whatever it's made of, and that's the reason it gives.
    let mut a = stand(1, DOWN, 0.055); for h in &mut a.holds { if let Kind::Foot { x, .. } = &mut h.kind { *x = if x[0] > 0.0 { [0.02, 0.055] } else { [-0.055, -0.02] }; } } let t = worked(); let r = a.best(); println!("feet close together: {:?}, {:.2} s", r.as_ref().err(), worked() - t); assert!(matches!(r, Err(Stuck::Weak(Use { by: By::Tips, .. }))));
    // More places than it can keep track of: it says so, and doesn't fall over.
    let far: Vec<P> = (0..40).map(|i| [0.009 * i as f64, 0.0]).collect(); let mut a = pins(&far, 1); a.rounds = 1; a.starts = 1; a.steps = 50; assert!(matches!(a.best(), Err(Stuck::Asked(_))), "{:?}", a.best().err());
}
/// How often the search gets to the best there is, for whoever changes it: SEEDS=20 cargo test --release --test sticks -- --ignored --nocapture
#[test] #[ignore] fn how_often() { let n: u64 = std::env::var("SEEDS").map_or(8, |s| s.parse().unwrap()); for (name, slot) in [("a slot down to the floor", DOWN), ("a longer slot, with the floor free", (v3(-0.4, -0.03, 0.045), v3(0.4, 0.03, 0.8)))] { let t = worked(); let mut l: Vec<f64> = (1..=n).map(|s| stand(s, slot, 0.4).best().map_or(f64::INFINITY, |m| m.price)).collect(); l.sort_by(f64::total_cmp); println!("{name}: {:.2} s each; {}", (worked() - t) / n as f64, l.iter().map(|x| format!("{x:.2}")).collect::<Vec<_>>().join(" ")); } }
