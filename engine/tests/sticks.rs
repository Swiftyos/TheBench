//! Sticks sawn from what shops sell, against sums by hand and a ruler.
mod common;
use common::known;
use engine::{math::*, sticks::*};
extern "C" { fn clock() -> u64; }
/// Seconds of work this process has done: a busy computer doesn't change it.
fn worked() -> f64 { unsafe { clock() as f64 / 1e6 } }

const HOUR: f64 = 15.0; /** A hole that goes right through. */ const THROUGH: f64 = f64::INFINITY;
/// Pine as shops sell it: wide, thick, long, $.
const PINE: [[f64; 4]; 21] = [[6.0, 6.0, 2400.0, 2.5], [9.0, 9.0, 2400.0, 3.0], [12.0, 12.0, 2400.0, 3.6], [18.0, 18.0, 2400.0, 4.5], [25.0, 25.0, 2400.0, 6.0], [34.0, 34.0, 2400.0, 7.5], [44.0, 44.0, 2400.0, 10.0], [18.0, 6.0, 2400.0, 3.2], [25.0, 6.0, 2400.0, 3.6], [36.0, 6.0, 2400.0, 8.91], [25.0, 12.0, 2400.0, 4.5], [36.0, 12.0, 2400.0, 5.5], [44.0, 12.0, 2400.0, 6.0], [25.0, 18.0, 2400.0, 5.0], [36.0, 18.0, 2400.0, 6.0], [44.0, 18.0, 2400.0, 6.5], [44.0, 25.0, 2400.0, 7.5], [69.0, 18.0, 2400.0, 7.5], [95.0, 20.0, 1800.0, 3.71], [63.0, 38.0, 2400.0, 5.47], [89.0, 38.0, 2400.0, 8.34]];
fn pine() -> Stuff { Stuff { e: 9.7e9, g: 0.6e9, soft: 0.23e9, rho: 460.0, ok: 5.74e6, long: 4.76e6, shear: 1.0 / 6.0, pulled: 7.2 / 14.0, knots: 0.6, creeps: 1.6 } }
/// What a screw does between two bits of pine: across, N sideways and out, and how long it is.
fn screws(a: f64, b: f64) -> Vec<Fix> {
    let mut l = vec![]; for (id, (d, side, out, long)) in [(4.0, 425.0, 139.0, vec![16.0, 20.0, 25.0, 30.0, 35.0, 40.0, 45.0, 50.0, 60.0, 70.0]), (3.5, 335.0, 107.0, vec![12.0, 16.0, 20.0, 25.0, 30.0, 35.0, 40.0, 50.0]), (3.0, 255.0, 78.0, vec![12.0, 16.0, 20.0, 25.0, 30.0, 35.0, 40.0])].into_iter().enumerate() {
        let Some(x) = long.iter().rev().find(|x| **x <= a + b - 1.0 && **x - a >= 4.0 * d) else { continue }; if a < 1.5 * d { continue; } let k = 460f64.powf(1.5) * d / 23.0 * 1000.0; let bite = ((x - a) / (4.5 * d)).min(1.0); l.push(Fix { shear: side * bite, pull: out * bite, ks: k, kp: k, end: 7e-3 * d, side: 3e-3 * d, apart: 4e-3 * d, cost: 2.6 * HOUR / 60.0 + 0.03 * (0.6 + x / 100.0), long: 0.83, head: [0.0; 2], nut: [0.0; 2], reach: [0.09, 0.0], id: id * 1000 + *x as usize }); } l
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
    let (sold, fix) = shop(); let thick = fix.len(); let mut holds = vec![]; for y in [1.0, -1.0] { let out = v3(0.0, -y, 0.0); let cost = { let mut c = vec![f64::INFINITY; thick]; for s in &sold { for (k, t) in [(s.kind[0], s.w), (s.kind[1], s.t)] { if t > 0.0049 && t < 0.02001 { c[k] = 1.1 * HOUR / 60.0; } } } c }; holds.push(Hold { at: v3(0.0, 0.03 * y, 0.294), kind: Kind::Pad(vec![Pad { at: v3(0.0, 0.03 * y, 0.294), out, line: disc(0.019, out), deep: [0.005, 0.02], sits: Sits::Behind, holes: vec![(V3::ZERO, 0.0083, THROUGH)], past: 0.0, room: vec![], cost }]) }); }
    for (x, y) in [(1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)] { let r = |s: f64, lo: f64| if s > 0.0 { [lo, roam] } else { [-roam, -lo] }; holds.push(Hold { at: v3(x * 0.15, y * 0.1, 0.0), kind: Kind::Foot { x: r(x, 0.05), y: r(y, 0.03), mu: 0.4, r: 0.005 } }); }
    holds.push(Hold { at: v3(0.0, 0.04, 0.313), kind: Kind::Hand }); let mut moments = vec![]; for v in ways() { moments.push(Moment { on: vec![(0, v * 6.5, V3::ZERO), (1, v * 6.5, V3::ZERO)], spin: V3::ZERO, long: false, always: false, hand: false }); } for v in ways() { if v.z < 0.1 { moments.push(Moment { on: vec![(6, v * 50.0, V3::ZERO)], spin: V3::ZERO, long: false, always: false, hand: true }); } } moments.push(Moment { on: vec![], spin: V3::ZERO, long: true, always: true, hand: false });
    Ask { stuff: pine(), sold, fix, holds, moments, still: vec![(0, 2, 0.003), (1, 3, 0.003)], keep: vec![block(slot.0, slot.1)], lo: v3(-0.5, -0.5, 0.0), hi: v3(0.5, 0.5, 0.45), mirror: Some((1, 0.0)), gram: 0.0, kerf: 0.0015, seed, starts: 12, steps: 3000, rounds: 4 }
}
const DOWN: (V3, V3) = (V3 { x: -0.25, y: -0.03, z: 0.0 }, V3 { x: 0.25, y: 0.03, z: 0.8 });
fn share(p: &Proof, by: By) -> f64 { p.uses.iter().find(|u| u.by == by).map_or(0.0, |u| u.share) }
fn free(sticks: Vec<Stick>, joints: Vec<Screwed>, on: Vec<(usize, usize)>, feet: Vec<V3>) -> Made { let bought = sticks.iter().map(|s| (s.sold, vec![s.long])).collect(); Made { sticks, joints, on, feet, price: 0.0, kg: 0.0, bought, proof: Proof::default(), looks: 0, solves: 0 } }
fn hand(at: V3) -> Hold { Hold { at, kind: Kind::Hand } }
fn push(on: &[(usize, V3)]) -> Moment { Moment { on: on.iter().map(|(h, f)| (*h, *f, V3::ZERO)).collect(), spin: V3::ZERO, long: false, always: false, hand: false } }
fn bare(holds: Vec<Hold>, moments: Vec<Moment>, still: Vec<(usize, usize, f64)>) -> Ask { let (sold, fix) = shop(); Ask { stuff: pine(), sold, fix, holds, moments, still, keep: vec![], lo: v3(-2.0, -2.0, -2.0), hi: v3(2.0, 2.0, 2.0), mirror: None, gram: 0.0, kerf: 0.0015, seed: 1, starts: 12, steps: 3000, rounds: 1 } }
/// Along x with its wide side upright.
const EDGE: M3 = M3(V3::X, V3::Z, V3 { x: 0.0, y: -1.0, z: 0.0 });

#[test] fn one_stick_bends_like_the_book() {
    // 40 N in the middle of 600 mm of 44 x 18, on edge.
    let (l, p, w, t) = (0.6, 40.0, 0.044, 0.018); let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let holds = vec![hand(v3(-l / 2.0, 0.0, 0.0)), hand(v3(l / 2.0, 0.0, 0.0)), hand(V3::ZERO)]; let q = push(&[(0, v3(0.0, 0.0, p / 2.0)), (1, v3(0.0, 0.0, p / 2.0)), (2, v3(0.0, 0.0, -p))]); let a = bare(holds.clone(), vec![q.clone()], vec![(2, 0, 0.001)]); let m = free(vec![Stick { at: V3::ZERO, turn: EDGE, long: l, sold }], vec![], vec![(0, 0); 3], vec![]); let r = a.prove(&m).unwrap();
    let st = pine(); let ok = st.ok * 0.6; let slide = |a: f64| 1.5 * (p / 2.0) / a / (ok / 6.0); let bend = p * l / 4.0 / (t * w * w / 6.0) / ok; let i = t * w.powi(3) / 12.0; known("sticks", "one stick on two ends, share of its strength", share(&r, By::Strength), bend.hypot(slide(w * t)), 1e-6, "M / Z with M = P L / 4, and 1.5 V / A");
    known("sticks", "the same, sag, mm", r.moved[0] * 1e3, (p * l.powi(3) / (48.0 * st.e * i) + p * l / (4.0 * st.g * w * t * 5.0 / 6.0)) * 1e3, 1e-6, "P L3 / 48 EI + P L / 4 GA");
    // Left there for years, dry wood ends up 1.6 times as far down (Eurocode 5, table 3.2).
    let mut old = a.clone(); old.moments[0].long = true; known("sticks", "the same after years, sag, mm", old.prove(&m).unwrap().moved[0] * 1e3, 1.6 * (p * l.powi(3) / (48.0 * st.e * i) + p * l / (4.0 * st.g * w * t * 5.0 / 6.0)) * 1e3, 1e-6, "1 + 0.6");
    // An 8 mm hole through its middle, from side to side. What's left above and below it carries everything.
    let d = 0.008; let mut h = holds.clone(); h[2] = Hold { at: V3::ZERO, kind: Kind::Pad(vec![Pad { at: v3(0.0, -t / 2.0, 0.0), out: v3(0.0, -1.0, 0.0), line: disc(0.012, v3(0.0, -1.0, 0.0)), deep: [0.005, 0.03], sits: Sits::Face, holes: vec![(V3::ZERO, d, THROUGH)], past: 0.0, room: vec![], cost: vec![0.0; a.fix.len()] }]) }; let b = Ask { holds: h, ..bare(vec![], vec![q.clone()], vec![]) }; let r = b.prove(&m).unwrap(); assert!(r.faults.is_empty(), "{:?}", r.faults);
    known("sticks", "with an 8 mm hole in the middle", share(&r, By::Strength), (p * l / 4.0 / (t * (w.powi(3) - d.powi(3)) / (6.0 * w)) / ok).hypot(slide((w - d) * t)), 1e-6, "Z = t (w3 - d3) / 6 w");
    // Thin steel, short and as long as it's sold. The bits beside a hole are some ten thousand million times stiffer than the whole of it is, and it still has to come out right.
    let thin = PINE.iter().position(|s| s[0] == 36.0 && s[1] == 6.0).unwrap(); let (w6, t6) = (0.036f64, 0.006); let steel = Stuff { e: 210e9, g: 80.8e9, soft: 210e9, rho: 7850.0, ok: 138e6, long: 138e6, shear: 0.577, pulled: 1.0, knots: 1.0, creeps: 1.0 };
    for l in [0.6f64, 2.3] { let mut b = Ask { stuff: steel, holds: b.holds.clone(), still: vec![(2, 0, 0.001)], ..bare(vec![], vec![q.clone()], vec![]) }; b.holds[0].at.x = -l / 2.0; b.holds[1].at.x = l / 2.0; if let Kind::Pad(p) = &mut b.holds[2].kind { p[0].at = v3(0.0, -t6 / 2.0, 0.0); p[0].holes[0].1 = 0.004; } let r = b.prove(&free(vec![Stick { at: V3::ZERO, turn: EDGE, long: l, sold: thin }], vec![], vec![(0, 0); 3], vec![])).unwrap(); assert!(r.faults.is_empty(), "{:?}", r.faults);
        known("sticks", &format!("{l} m of thin steel with a 4 mm hole, sag, mm"), r.moved[0] * 1e3, (p * l.powi(3) / (48.0 * steel.e * t6 * w6.powi(3) / 12.0) + p * l / (4.0 * steel.g * w6 * t6 * 5.0 / 6.0)) * 1e3, 1e-3, "P L3 / 48 EI + P L / 4 GA"); }
    // Pulled from end to end, wood stands about half of what it does bent: 7.2 against 14 MPa for C14 (EN 338). Squeezed it stands more than that.
    let f = 300.0; for (way, may) in [(1.0, 7.2 / 14.0), (-1.0, 1.0)] { let a = bare(holds.clone(), vec![push(&[(0, v3(-f * way, 0.0, 0.0)), (1, v3(f * way, 0.0, 0.0))])], vec![]); let r = a.prove(&m).unwrap(); known("sticks", if way > 0.0 { "pulled end to end, share of its strength" } else { "squeezed end to end, share of its strength" }, share(&r, By::Strength), f / (w * t) / (ok * may), 1e-6, "F / A, against f_t,0 or f_m (EN 338, C14)"); }
    // Pulled and pushed down in the middle at once: the two shares add up, and the shear goes with them by squares.
    let a = bare(holds.clone(), vec![push(&[(0, v3(-f, 0.0, p / 2.0)), (1, v3(f, 0.0, p / 2.0)), (2, v3(0.0, 0.0, -p))])], vec![]); known("sticks", "pulled and bent at once, share of its strength", share(&a.prove(&m).unwrap(), By::Strength), (f / (w * t) / (ok * 7.2 / 14.0) + bend).hypot(slide(w * t)), 1e-6, "Eurocode 5, 6.2.3 (6.17)");
    // Squeezed from end to end, a stick bows out the thin way.
    let squeeze = 30.0; let a = bare(holds, vec![push(&[(0, v3(squeeze, 0.0, 0.0)), (1, v3(-squeeze, 0.0, 0.0))])], vec![]); let r = a.prove(&m).unwrap(); let i = w * t.powi(3) / 12.0; let euler = std::f64::consts::PI.powi(2) * st.e * i / (l * l); known("sticks", "squeezed end to end, how near bowing", share(&r, By::Bows), BOWS * squeeze / (euler / (1.0 + euler / (st.g * w * t * 5.0 / 6.0))), 1e-3, "Euler with shear (Engesser), 2.5 times over");
}
/// Two bits of 44 x 18 lying across each other, the second on top, with screws at these spots.
fn cross(at: &[P], f: impl Fn(&Fix) -> (V3, V3)) -> (Ask, Made, Fix) {
    let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let t = 0.018; let mut a = bare(vec![hand(v3(0.0, 0.0, -t / 2.0)), hand(v3(0.0, 0.0, t / 2.0))], vec![], vec![]); let k = a.sold[sold].kind[1]; let x = a.fix[k][k][1]; let (g, m) = f(&x); a.moments = vec![Moment { on: vec![(0, -g, -m), (1, g, m)], spin: V3::ZERO, long: false, always: false, hand: false }];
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
    let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let t = 0.018; let nut = Block { at: v3(0.0, 0.0, -0.005), way: [V3::X, V3::Y, V3::Z], half: [0.008, 0.008, 0.0049] }; let mut a = bare(vec![], vec![push(&[(0, V3::Z), (1, -V3::Z)])], vec![]); let cost = vec![0.0; a.fix.len()]; a.holds = vec![Hold { at: V3::ZERO, kind: Kind::Pad(vec![Pad { at: V3::ZERO, out: V3::Z, line: disc(0.01, V3::Z), deep: [0.005, 0.03], sits: Sits::Face, holes: vec![(V3::ZERO, 0.008, THROUGH)], past: 0.02, room: vec![(nut, true)], cost }]) }, hand(v3(0.05, 0.0, 0.0))];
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
#[test] fn pulled_up_off_its_feet_it_never_passes() {
    // 400 N straight up on 9.7 kg, which weighs 95 N. Wherever its weight is, even a ten-thousandth of a millimetre inside the line of its feet, that takes it off the floor. The search once found such a place, and it passed.
    let (x, y) = (0.197, 0.056); let feet = [v3(x, y, 0.0), v3(x, -y, 0.0), v3(-x, y, 0.0), v3(-x, -y, 0.0)]; let r = v3(0.0, 0.0, 400.0); let mut least = f64::INFINITY;
    for i in 0..12 { let hair = 10f64.powi(-i); for (cx, cy) in [(x * (1.0 - hair), 0.0), (-x * (1.0 - hair), -0.000366), (0.0, y * (1.0 - hair)), (x * (1.0 - hair), y * (1.0 - hair))] { for at in [V3::ZERO, v3(0.0, 0.0, 0.2), v3(0.05, -0.02, 0.2)] {
        let s = Floor::new(Heft { kg: 9.7, at: v3(cx, cy, 0.166), j: M3::I }, &feet, 0.4).steady(r, at.cross(r)); assert!(s.lifted()); least = least.min(1.25 * s.stays / s.tips.max(1e-3)); /* as the check has it */ } } }
    // At best its weight is right under the pull. Then it takes 1.25 times the pull over the weight, but no more than the floor can hold: 1.25.
    assert!(least > 1.2, "one passes at {least}");
}
/// A post of 89 x 38, 300 mm tall, on the four corners of its end, with a hand on one wide side of it, so high up.
fn post(high: f64, f: V3, hand_: bool) -> (Ask, Made, f64) {
    let sold = PINE.iter().position(|s| s[0] == 89.0 && s[1] == 38.0).unwrap(); let (x, y) = (0.0445, 0.019); let feet = [v3(x, y, 0.0), v3(x, -y, 0.0), v3(-x, y, 0.0), v3(-x, -y, 0.0)]; let holds = feet.iter().map(|p| Hold { at: *p, kind: Kind::Foot { x: [p.x, p.x], y: [p.y, p.y], mu: 0.4, r: 0.005 } }).chain([hand(v3(0.0, y, high))]).collect();
    (bare(holds, vec![Moment { hand: hand_, ..push(&[(4, f)]) }], vec![]), free(vec![Stick { at: v3(0.0, 0.0, 0.15), turn: M3(V3::Z, V3::X, V3::Y), long: 0.3, sold }], vec![], vec![(0, 0); 5], feet.to_vec()), 0.3 * 0.089 * 0.038 * 460.0 * 9.81)
}
#[test] fn it_goes_over_wherever_somebody_leans_on_it() {
    // Leaned on right above the two feet on one side, 100 N down and 35 N along. Those two feet take all of that and rub up to 40 N, so it doesn't slide, whatever the rest of it weighs. Only its own weight keeps it from going over the front.
    let (side, down, high, x) = (35.0, 100.0, 0.1324, 0.0445); let (a, m, w) = post(high, v3(side, 0.0, -down), true); let r = a.prove(&m).unwrap(); known("sticks", "leaned on over two of its feet, how near going over", share(&r, By::Tips), 1.25 * (side * high - down * x) / (w * x), 1e-6, "1.25 (S h - D a) / W a"); assert!(share(&r, By::Tips) > 1.0);
}
#[test] fn whoever_picks_it_up_may() {
    // Picked up by hand with twice what it weighs, it's in the air, and nothing is wrong with that. When whatever it's for pulls it up like that, it's off the floor, and its own weight is what's missing.
    let (a, m, w) = post(0.15, V3::Z * 20.0, true); assert!(w < 10.0); let r = a.prove(&m).unwrap(); assert!(r.faults.is_empty() && r.uses.iter().all(|u| u.share <= 1.0), "{:?}", r.uses);
    let (a, m, _) = post(0.15, V3::Z * 20.0, false); let r = a.prove(&m).unwrap(); let u = r.uses.iter().find(|u| u.by == By::Tips).unwrap(); assert!(u.share > 1.0 && u.what == 1, "{u:?}");
    // Not that far, but with less than a quarter in hand.
    let (a, m, _) = post(0.15, V3::Z * (w / 1.1), false); let r = a.prove(&m).unwrap(); let u = r.uses.iter().find(|u| u.by == By::Tips).unwrap(); println!("pulled up with 91% of its weight: {u:?}"); assert!(u.share > 1.0 && u.what == 1, "{u:?}");
}
#[test] fn heads_and_nuts_need_room_too() {
    // Two bits of 44 x 18 across each other with two bolts. Their heads stand 5 mm out below, 12 mm wide, and their nuts 8 mm out on top.
    let two = [[-0.0106, -0.0106], [0.0106, 0.0106]]; let (mut a, m, x) = cross(&two, |_| (v3(0.0, 0.0, 60.0), V3::ZERO)); for f in a.fix.iter_mut().flatten().flatten() { f.head = [0.006, 0.005]; f.nut = [0.006, 0.008]; f.reach = [0.03, 0.02]; } let t = 0.018; let says = |a: &Ask, m: &Made| { let f = a.prove(m).unwrap().faults; println!("   {f:?}"); f }; assert!(says(&a, &m).is_empty());
    // Something 4 mm under them, then 6 mm.
    for (gap, hits) in [(0.004, true), (0.006, false)] { let mut a = a.clone(); a.keep = vec![block(v3(-0.05, -0.05, -t - gap - 0.01), v3(0.05, 0.05, -t - gap))]; assert_eq!(says(&a, &m).iter().any(|f| f.contains("head or nut is where")), hits, "{gap}"); }
    // The same with the floor.
    for (gap, hits) in [(0.004, true), (0.006, false)] { let mut a = a.clone(); a.lo.z = -t - gap; assert_eq!(says(&a, &m).iter().any(|f| f.contains("under the floor")), hits, "{gap}"); }
    // A third stick on top of the first, beside the second and as thick, with another across both of those. The nuts are under that one, and its own screws come down on those of the third.
    let sold = m.sticks[0].sold; let mut w = m.clone(); w.sticks.push(Stick { at: v3(0.06, 0.0, t / 2.0), turn: M3(V3::Y, -V3::X, V3::Z), long: 0.2, sold }); w.sticks.push(Stick { at: v3(0.03, 0.0, 1.5 * t), turn: M3(V3::X, V3::Y, V3::Z), long: 0.2, sold }); w.bought = w.sticks.iter().map(|s| (s.sold, vec![s.long])).collect();
    w.joints.push(Screwed { a: 0, b: 2, into: V3::Z, at: two.iter().map(|p| v3(0.06 + p[0], p[1], 0.0)).collect(), fix: x.id }); w.joints.push(Screwed { a: 3, b: 2, into: -V3::Z, at: two.iter().map(|p| v3(0.06 + p[0], p[1], t)).collect(), fix: x.id }); let f = says(&a, &w); assert!(f.iter().any(|f| f.contains("runs into the next stick")) && f.iter().any(|f| f.contains("run into each other")), "{f:?}");
}
#[test] fn a_screw_nobody_can_reach_is_a_fault() {
    // Three bits of 44 x 18 in a pile. The screws from the middle one down start under the top one, and those from the middle one up start under the bottom one: whichever goes first, the other can't be got at.
    let (mut a, mut m, x) = cross(&[[-0.0106, -0.0106], [0.0106, 0.0106]], |_| (v3(0.0, 0.0, 60.0), V3::ZERO)); a.moments.clear(); let t = 0.018; let sold = m.sticks[0].sold; m.sticks.push(Stick { at: v3(0.0, 0.0, -1.5 * t), turn: M3(V3::Y, -V3::X, V3::Z), long: 0.2, sold }); m.bought = m.sticks.iter().map(|s| (s.sold, vec![s.long])).collect(); let other = vec![v3(-0.0106, 0.0106, -t), v3(0.0106, -0.0106, -t)];
    let with = |a_: usize, b: usize, into: V3| { let mut w = m.clone(); w.joints.push(Screwed { a: a_, b, into, at: other.clone(), fix: x.id }); a.prove(&w).unwrap().faults }; let f = with(0, 2, -V3::Z); println!("{f:?}"); assert!(f.iter().any(|f| f.contains("can't be got at")));
    // Turned round, with their heads on the outside, they can.
    let f = with(2, 0, V3::Z); assert!(!f.iter().any(|f| f.contains("can't be got at")), "{f:?}");
}
#[test] fn one_screw_a_corner_folds() {
    // Two legs that lean on each other and cross at the top, 300 mm up, with a hand on the top.
    let sold = PINE.iter().position(|s| s[0] == 44.0 && s[1] == 18.0).unwrap(); let (x, z) = (0.15, 0.3); let lean = v3(x, 0.0, z).unit(); let holds: Vec<Hold> = [(x, 0.009), (-x, -0.009)].iter().map(|(x, y)| Hold { at: v3(*x, *y, 0.0), kind: Kind::Foot { x: [-0.3, 0.3], y: [-0.1, 0.1], mu: 0.4, r: 0.005 } }).chain([hand(v3(0.0, 0.0, z))]).collect(); let a = bare(holds, vec![push(&[(2, v3(0.0, 0.0, -50.0))])], vec![(2, 0, 0.003)]); let k = a.sold[sold].kind[1];
    let leg = |s: f64| { let d = v3(-lean.x * s, 0.0, lean.z); Stick { at: v3(x * s, 0.009 * s, 0.0) + d * 0.185, turn: M3(d, V3::Y.cross(d), V3::Y), long: 0.37, sold } }; let made = |n: usize| { let at = [v3(0.0, 0.0, z - 0.012), v3(0.0, 0.0, z + 0.012)][..n].to_vec(); free(vec![leg(1.0), leg(-1.0)], vec![Screwed { a: 1, b: 0, into: V3::Y, at, fix: a.fix[k][k][1].id }], vec![(0, 0), (1, 0), (0, 0)], vec![v3(x, 0.009, 0.0), v3(-x, -0.009, 0.0)]) };
    let one = a.prove(&made(1)).unwrap(); println!("one screw: moves {:.0} mm, {:?}", one.moved[0] * 1e3, one.faults); assert!(one.faults.iter().any(|f| f.contains("one screw"))); assert!(share(&one, By::Sag) > 10.0, "it should fold"); let two = a.prove(&made(2)).unwrap(); println!("two screws: moves {:.2} mm, {:?}", two.moved[0] * 1e3, two.faults); assert!(!two.faults.iter().any(|f| f.contains("one screw"))); assert!(share(&two, By::Sag) < share(&one, By::Sag) / 20.0);
    // Screwed joints creep twice as much as wood does, so with those in it, it's 1 + 2 x 0.6.
    let mut old = a.clone(); old.moments[0].long = true; known("sticks", "two legs and two screws after years, sag, mm", old.prove(&made(2)).unwrap().moved[0] * 1e3, 2.2 * two.moved[0] * 1e3, 1e-6, "Eurocode 5, 2.3.2.2");
}
/// Everything about a finished stand that somebody could check with a ruler and a price list.
fn check(a: &Ask, m: &Made, slot: (V3, V3)) {
    let b = boxes(a, m); let wall = Block { at: (slot.0 + slot.1) * 0.5, way: [V3::X, V3::Y, V3::Z], half: [(slot.1.x - slot.0.x) / 2.0, (slot.1.y - slot.0.y) / 2.0, (slot.1.z - slot.0.z) / 2.0] };
    for (i, p) in b.iter().enumerate() { assert!(p.bites(&wall) < 3e-4, "stick {i} is in the slot"); assert!((p.half[0] * 2000.0 - (p.half[0] * 2000.0).round()).abs() < 1e-6, "stick {i} isn't a whole number of mm"); for q in &b[..i] { assert!(p.bites(q) < 3e-4, "two sticks share the same space"); } let low = (0..8).map(|c| (0..3).fold(p.at, |s, k| s + p.way[k] * (p.half[k] * if c >> k & 1 == 1 { 1.0 } else { -1.0 })).z).fold(f64::INFINITY, f64::min); assert!(low > -1e-6, "stick {i} is under the floor"); }
    // Every piece comes out of a whole length, with a saw cut between two.
    let mut pieces: Vec<(usize, i64)> = m.sticks.iter().map(|s| (s.sold, (s.long * 1e4).round() as i64)).collect(); for (k, l) in &m.bought { assert!(l.iter().sum::<f64>() + (l.len() - 1) as f64 * a.kerf <= a.sold[*k].long + 1e-9); for x in l { let i = pieces.iter().position(|p| *p == (*k, (x * 1e4).round() as i64)).expect("a piece that's bought but not used"); pieces.remove(i); } } assert!(pieces.is_empty(), "a piece nobody bought");
    let paid: f64 = m.bought.iter().map(|(k, l)| a.sold[*k].price + l.iter().filter(|x| **x < a.sold[*k].long - 1e-9).count() as f64 * a.sold[*k].cut).sum::<f64>() + m.joints.iter().map(|j| j.at.len() as f64 * fix(a, m, j).cost).sum::<f64>() + 2.0 * 1.1 * HOUR / 60.0; known("sticks", "what a stand comes to, $", m.price, paid, 1e-9, "added up from its list");
    // Room for its screws, and two or more at every lap.
    for j in &m.joints { let f = fix(a, m, j); assert!(j.at.len() >= 2, "one screw"); for (i, p) in j.at.iter().enumerate() { for k in [j.a, j.b] { let q = &b[k]; let d = *p - q.at; assert!(q.half[0] - d.dot(q.way[0]).abs() > f.end - 1.5e-4, "a screw is {:.1} mm from an end, not {:.1}", (q.half[0] - d.dot(q.way[0]).abs()) * 1e3, f.end * 1e3); for w in 1..3 { if q.way[w].dot(j.into).abs() < 0.5 { assert!(q.half[w] - d.dot(q.way[w]).abs() > f.side - 1.5e-4, "a screw is too near a side"); } } } for r in &j.at[..i] { assert!((*p - *r).norm() > f.apart - 1.5e-4, "two screws are too near each other"); } } }
    for (h, (i, _)) in a.holds.iter().zip(&m.on) { if let Kind::Pad(_) = h.kind { let q = &b[*i]; let d = h.at - q.at; assert!(d.dot(q.way[0]).abs() < q.half[0] - 0.018 && (1..3).all(|w| q.way[w].y.abs() > 0.5 || d.dot(q.way[w]).abs() < q.half[w] - 0.0185), "there isn't enough stick round the axle"); } }
    assert!(m.proof.faults.is_empty()); for u in &m.proof.uses { assert!(u.share <= 1.0, "{u:?}"); } reached(m, &b); touched(a, m, &b);
}
fn boxes(a: &Ask, m: &Made) -> Vec<Block> { m.sticks.iter().map(|s| Block { at: s.at, way: [s.turn.0, s.turn.1, s.turn.2], half: [s.long / 2.0, a.sold[s.sold].w / 2.0, a.sold[s.sold].t / 2.0] }).collect() }
/// How far a spot is from a block, m.
fn off(b: &Block, p: V3) -> f64 { let d = p - b.at; (0..3).map(|k| (b.way[k].dot(d).abs() - b.half[k]).max(0.0).powi(2)).sum::<f64>().sqrt() }
/// Its joints are listed in an order that somebody can put them together in: when a screw's turn comes, nothing that already hangs together with its two sticks is in the way of 90 mm of screwdriver.
fn reached(m: &Made, b: &[Block]) {
    let mut with: Vec<usize> = (0..b.len()).collect(); for (n, j) in m.joints.iter().enumerate() { let (x, y) = (with[j.a], with[j.b]); for w in &mut with { if *w == x { *w = y; } } let t: f64 = (0..3).map(|k| 2.0 * b[j.a].half[k] * b[j.a].way[k].dot(j.into).abs()).sum(); for p in &j.at { for i in (0..b.len()).filter(|&i| with[i] == y && i != j.a && i != j.b) { assert!((1..=90).all(|mm| off(&b[i], *p - j.into * (t + mm as f64 * 1e-3)) > 0.0), "nobody gets at a screw of joint {}: stick {i} is in the way", n + 1); } } }
}
/// Whoever pushes by hand pushes the stick that's right there.
fn touched(a: &Ask, m: &Made, b: &[Block]) { for (h, (i, _)) in a.holds.iter().zip(&m.on) { if let Kind::Hand = h.kind { let least = b.iter().map(|b| off(b, h.at)).fold(f64::INFINITY, f64::min); assert!(off(&b[*i], h.at) < least + 1e-6, "a hand is {:.0} mm from the stick it's said to push, and {:.0} mm from another", off(&b[*i], h.at) * 1e3, least * 1e3); } } }
fn fix(a: &Ask, m: &Made, j: &Screwed) -> Fix { let k = |i: usize| { let s = &m.sticks[i]; a.sold[s.sold].kind[(s.turn.2.dot(j.into).abs() > 0.9) as usize] }; *a.fix[k(j.a)][k(j.b)].iter().find(|f| f.id == j.fix).unwrap() }
#[test] fn a_stand_costs_the_same_wherever_the_search_starts() {
    let mut prices = vec![]; for seed in 1..=4 { let a = stand(seed, DOWN, 0.4); let t = worked(); let m = a.best().unwrap(); println!("seed {seed}: ${:.2}, {} sticks, {} joints, {:.0} g, {:.2} s of work, {} plans", m.price, m.sticks.len(), m.joints.len(), m.kg * 1e3, worked() - t, m.looks); for (k, l) in &m.bought { println!("   {:.0} x {:.0}: {:?} mm", PINE[*k][0], PINE[*k][1], l.iter().map(|x| (x * 1e3).round()).collect::<Vec<_>>()); } for u in &m.proof.uses { println!("   {:?} {:.3}", u.by, u.share); } check(&a, &m, DOWN); for (i, s) in m.sticks.iter().enumerate() { for k in 0..3 { let x = s.turn.0.at(k).abs(); assert!(x < 1e-6 || x > 0.059, "stick {i} is nearly straight, but not quite"); } } assert!(m.looks < 400_000, "it looked at far more plans than it should have to"); prices.push(m.price); }
    let least = prices.iter().fold(f64::INFINITY, |a, b| a.min(*b)); for p in &prices { assert!(*p < least * 1.01, "{prices:?}"); }
}
/// On three feet the first round often ends far past what its screws may carry, or far past going over. That's no reason to say that it can't be done.
#[test] fn a_bad_start_is_not_a_no() {
    let mut no = vec![]; for seed in 1..=4 { let mut a = Ask { still: vec![(0, 2, 0.003)], ..stand(seed, DOWN, 0.4) }; a.holds.remove(3); if let Kind::Foot { y, .. } = &mut a.holds[2].kind { *y = [-0.02, 0.02]; } for m in &mut a.moments { for o in &mut m.on { if o.0 > 3 { o.0 -= 1; } } } let t = worked(); let r = a.best(); println!("three feet, seed {seed}: {:?}, {:.2} s", r.as_ref().map(|m| (m.price, m.sticks.len())), worked() - t); match r { Ok(m) => check(&a, &m, DOWN), Err(e) => no.push((seed, e)) } }
    assert!(no.is_empty(), "{no:?}");
}
/// Pins in one flat plane, held by whatever lies behind it, with nothing to stand on and nothing in the way. The first is held against each of the others in turn.
fn pins(at: &[P], seed: u64) -> Ask {
    let (sold, fix) = shop(); let mut cost = vec![f64::INFINITY; fix.len()]; for s in &sold { for (k, t) in [(s.kind[0], s.w), (s.kind[1], s.t)] { if t > 0.0049 && t < 0.03001 { cost[k] = 0.5; } } } let out = v3(0.0, -1.0, 0.0);
    let holds: Vec<Hold> = at.iter().map(|p| { let at = v3(p[0], 0.0, p[1]); Hold { at, kind: Kind::Pad(vec![Pad { at, out, line: disc(0.012, out), deep: [0.005, 0.03], sits: Sits::Behind, holes: vec![(V3::ZERO, 0.006, THROUGH)], past: 0.02, room: vec![], cost: cost.clone() }]) } }).collect();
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
#[test] fn two_holes_need_wood_between_them() {
    // Each hole is 6 mm wide and needs wood 12 mm round its middle, so the next hole's middle is 15 mm away at least. Any nearer, one stick can't hold both, and there's no room for two.
    let near = |mm: f64| Ask { rounds: 1, starts: 4, ..pins(&[[0.0, 0.0], [mm * 1e-3, 0.0], [0.22, 0.0]], 1) }; let fine = near(15.1).best().unwrap(); assert_eq!(fine.sticks.len(), 1); assert!(fine.proof.faults.is_empty());
    for mm in [0.0, 1.0, 5.0, 12.0, 14.5] { let a = near(mm); assert!(matches!(a.best(), Err(Stuck::Blocked)), "{mm} mm apart: {:?}", a.best().map(|m| m.sticks.len())); }
    // Nor does the proof let it by.
    let bad = near(12.0).prove(&fine).unwrap(); assert!(bad.faults.iter().any(|f| f.contains("holes")), "{:?}", bad.faults);
    // A hole drilled into the end of it only goes as deep as it's drilled. The first pin is 20 mm in: 10 mm deep is well short of it, and 25 mm runs into it.
    let tip = |deep: f64| { let mut a = near(15.1); let s = &fine.sticks[0]; let out = if s.turn.0.x > 0.0 { s.turn.0 * -1.0 } else { s.turn.0 }; let at = s.at + out * (s.long / 2.0); a.holds.push(Hold { at, kind: Kind::Pad(vec![Pad { at, out, line: disc(0.004, out), deep: [0.0, 100.0], sits: Sits::Face, holes: vec![(V3::ZERO, 0.003, deep)], past: 0.0, room: vec![], cost: vec![0.0; a.fix.len()] }]) }); let mut m = fine.clone(); m.on.push((0, 0)); a.prove(&m).unwrap().faults };
    assert_eq!(tip(0.010), Vec::<String>::new()); assert!(tip(0.025).iter().any(|f| f.contains("holes")), "{:?}", tip(0.025));
}
#[test] fn a_hand_pushes_the_stick_that_is_right_there() {
    // Hands all over the plane of the three pins. Where the middle of a stick is says nothing: a long one's end can be right under a hand that's nearer to the middle of another.
    for seed in 1..=4 { let mut a = pins(&[[0.0, 0.0], [0.22, 0.0], [0.0, 0.18]], seed); for i in 0..120 { a.holds.push(hand(v3(-0.05 + 0.03 * (i % 12) as f64, 0.0, -0.05 + 0.03 * (i / 12) as f64))); } let m = a.best().unwrap(); touched(&a, &m, &boxes(&a, &m)); }
}
#[test] fn a_place_that_only_takes_thin_wood_gets_a_thin_stick() {
    // The axle now sits in wood no thicker than 18 mm. What gives most wood for the money is all thicker than that, but for one wide board that costs as much as a whole stand. A strip of 18 mm does it, though it's poor value by itself.
    let mut a = stand(1, DOWN, 0.4); let kind = |t: f64| PINE.iter().zip(shop().0).find_map(|(p, s)| if p[0] == t { Some(s.kind[0]) } else if p[1] == t { Some(s.kind[1]) } else { None }).unwrap(); let thick = kind(18.0); a.sold.retain(|s| s.t > 0.0181); a.sold.push(Sold { w: 0.044, t: 0.018, long: 2.4, price: 9.0, cut: 0.8, kind: [kind(44.0), thick], wall: 0.0 }); a.sold.push(Sold { w: 0.4, t: 0.018, long: 1.2, price: 30.0, cut: 1.2, kind: [kind(95.0), thick], wall: 0.0 });
    for h in &mut a.holds[..2] { if let Kind::Pad(p) = &mut h.kind { p[0].deep[1] = 0.018; for (i, c) in p[0].cost.iter_mut().enumerate() { if i != thick { *c = f64::INFINITY; } } } }
    let t = worked(); let m = a.best().unwrap(); println!("${:.2}, {:.2} s of work: {:?}", m.price, worked() - t, m.bought.iter().map(|(k, l)| (a.sold[*k].w * 1e3, a.sold[*k].t * 1e3, l.iter().map(|x| (x * 1e3).round()).collect::<Vec<_>>())).collect::<Vec<_>>()); assert!(m.bought.iter().all(|(k, _)| a.sold[*k].w < 0.3), "it bought the board"); assert!(m.on[..2].iter().all(|(i, _)| a.sold[m.sticks[*i].sold].t == 0.018) && m.proof.faults.is_empty() && m.proof.uses.iter().all(|u| u.share <= 1.0));
}
#[test] fn the_same_question_gives_the_same_sticks() { let a = Ask { starts: 6, ..stand(3, DOWN, 0.4) }; let (m, n) = (a.best(), a.best()); assert_eq!(format!("{m:?}"), format!("{n:?}")); }
#[test] fn a_hairs_breadth_changes_nothing() {
    // The proof has a lot that may touch or not, and cuts each stick into pieces. Shift every stick by a millionth of a hair, and everything it says stays the same. Many lengths here are round numbers, so a push is often halfway between two cuts, and a spot right on an edge.
    let open = (v3(-0.4, -0.03, 0.045), v3(0.4, 0.03, 0.8)); let mut all: Vec<(String, Ask)> = (1..=3).flat_map(|s| [(format!("stand {s}"), Ask { rounds: 1, ..stand(s, DOWN, 0.4) }), (format!("open stand {s}"), Ask { rounds: 1, ..stand(s, open, 0.4) })]).collect(); all.push(("three pins".into(), pins(&[[0.0, 0.0], [0.22, 0.0], [0.0, 0.18]], 1)));
    let mut k = 7u64; let mut off: Vec<String> = vec![]; for (name, a) in &all { let m = a.best().unwrap(); let p = a.prove(&m).unwrap(); let mut worst = (0.0f64, String::new()); for h in [1e-14, 1e-12, 1e-10, 1e-12, 1e-12, 1e-12] { let mut w = m.clone(); for s in &mut w.sticks { for i in 0..3 { k = k.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); s.at += V3::axis(i) * (((k >> 40) as f64 / (1u64 << 24) as f64 - 0.5) * 2.0 * h); } }
        let q = a.prove(&w).unwrap(); for u in &p.uses { let v = share(&q, u.by); let d = (v - u.share).abs() / (1.0 + u.share); if d > worst.0 { worst = (d, format!("{name}: {:?} {} and then {v}, {h} m off", u.by, u.share)); } } } println!("{name}: {} sticks, off by {:.1e} at most", m.sticks.len(), worst.0); if worst.0 > 1e-6 { off.push(worst.1); } }
    assert!(off.is_empty(), "{off:#?}");
}
#[test] fn it_says_why_there_is_nothing() {
    // Only thin strips: none is wide enough to go round the axle.
    let mut a = Ask { starts: 2, rounds: 1, ..stand(1, DOWN, 0.4) }; a.sold.retain(|s| s.w < 0.03); assert!(matches!(a.best(), Err(Stuck::Bare(_))), "{:?}", a.best().err());
    // Feet that may only go 55 mm out: a hand tips it over, whatever it's made of, and that's the reason it gives.
    let mut a = stand(1, DOWN, 0.055); for h in &mut a.holds { if let Kind::Foot { x, .. } = &mut h.kind { *x = if x[0] > 0.0 { [0.02, 0.055] } else { [-0.055, -0.02] }; } } let t = worked(); let r = a.best(); println!("feet close together: {:?}, {:.2} s", r.as_ref().err(), worked() - t); assert!(matches!(r, Err(Stuck::Weak(Use { by: By::Tips, .. }))));
    // Two feet are always on one line, so nearly any push tips it over. It needn't look for long to know that.
    let mut a = stand(1, DOWN, 0.4); a.holds.drain(4..6); for m in &mut a.moments { for o in &mut m.on { if o.0 > 3 { o.0 -= 2; } } } let t = worked(); let r = a.best(); println!("two feet: {:?}, {:.2} s", r.as_ref().err(), worked() - t); assert!(matches!(r, Err(Stuck::Weak(Use { by: By::Tips, .. }))));
    // More places than it can keep track of: it says so, and doesn't fall over.
    let far: Vec<P> = (0..40).map(|i| [0.009 * i as f64, 0.0]).collect(); let mut a = pins(&far, 1); a.rounds = 1; a.starts = 1; a.steps = 50; assert!(matches!(a.best(), Err(Stuck::Asked(_))), "{:?}", a.best().err());
}
/// How often the search gets to the best there is, for whoever changes it: SEEDS=20 cargo test --release --test sticks -- --ignored --nocapture
#[test] #[ignore] fn how_often() { let n: u64 = std::env::var("SEEDS").map_or(8, |s| s.parse().unwrap()); for (name, slot) in [("a slot down to the floor", DOWN), ("a longer slot, with the floor free", (v3(-0.4, -0.03, 0.045), v3(0.4, 0.03, 0.8)))] { let t = worked(); let mut l: Vec<f64> = (1..=n).map(|s| stand(s, slot, 0.4).best().map_or(f64::INFINITY, |m| m.price)).collect(); l.sort_by(f64::total_cmp); println!("{name}: {:.2} s each; {}", (worked() - t) / n as f64, l.iter().map(|x| format!("{x:.2}")).collect::<Vec<_>>().join(" ")); } }
