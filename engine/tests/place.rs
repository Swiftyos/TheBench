//! Loose things in the smallest box, against boxes whose answer is known and against a slow check that shares nothing with the search.
mod common;
use common::known;
use engine::{math::*, place::*};
const ANY: A3 = [f64::INFINITY; 3];
struct Dice(u64); impl Dice { fn u(&mut self) -> f64 { self.0 ^= self.0 << 13; self.0 ^= self.0 >> 7; self.0 ^= self.0 << 17; (self.0 >> 11) as f64 / (1u64 << 53) as f64 } fn of(&mut self, lo: f64, hi: f64) -> f64 { lo + (hi - lo) * self.u() } fn k(&mut self, n: usize) -> usize { (self.u() * n as f64) as usize % n } }
fn dice(s: u64) -> Dice { let mut d = Dice(s.wrapping_mul(0x9E37_79B9) | 1); for _ in 0..8 { d.u(); } d }
fn plain(s: A3) -> Thing { Thing { span: Span { lo: [0.0; 3], hi: s }, windows: vec![], rooms: vec![], turn: Turn::Any } }
fn ask(things: Vec<Thing>, wall: f64, gap: f64) -> Ask { Ask { things, near: vec![], wall, gap, seed: 1, most: ANY } }
fn skin(d: A3) -> f64 { 2.0 * (d[0] * d[1] + d[1] * d[2] + d[2] * d[0]) }
/// A box sawn into pieces, `gap` lost at every cut.
fn sawn(d: &mut Dice, a: A3, n: usize, gap: f64) -> Vec<A3> { let mut l = vec![a]; while l.len() < n { let i = (0..l.len()).max_by(|a, b| skin(l[*a]).total_cmp(&skin(l[*b]))).unwrap(); let b = l.swap_remove(i); let k = (0..3).max_by(|x, y| b[*x].total_cmp(&b[*y])).unwrap(); let t = (b[k] - gap) * d.of(0.3, 0.7); let (mut p, mut q) = (b, b); p[k] = t; q[k] = b[k] - gap - t; l.push(p); l.push(q); } l }

/// Slow and honest: a net of points all through each thing, carried to where it ended up, and then into every other thing's own directions. None of them may be inside it, or in the room it keeps, or in front of its windows.
fn honest(a: &Ask, p: &Put) -> Result<usize, String> {
    let net = |s: &Span| -> Vec<V3> { let c = |k: usize| -> Vec<f64> { let (lo, hi) = (s.lo[k].max(-400.0) + 1e-4, s.hi[k].min(400.0) - 1e-4); let n = ((hi - lo) / 2.5).ceil().max(1.0) as usize; (0..=n).map(|i| lo + (hi - lo) * i as f64 / n as f64).collect() }; let (x, y, z) = (c(0), c(1), c(2)); x.iter().flat_map(|x| y.iter().flat_map(|y| z.iter().map(|z| v3(*x, *y, *z)).collect::<Vec<_>>()).collect::<Vec<_>>()).collect() };
    let inside = |s: &Span, q: V3, g: f64| (0..3).all(|k| q.at(k) > s.lo[k] - g + 2e-4 && q.at(k) < s.hi[k] + g - 2e-4); let mut n = 0;
    for (i, t) in a.things.iter().enumerate() {
        let r = p.turn[i]; let d = r.0.cross(r.1).dot(r.2); if (d - 1.0).abs() > 1e-12 { return Err(format!("{i} is inside out")); } match t.turn { Turn::Fixed => if r != M3::I { return Err(format!("{i} was turned")); }, Turn::Flat => if r.2 != V3::Z { return Err(format!("{i} was tipped over")); }, _ => {} }
        for q in net(&t.span) { let w = p.at[i] + r * q; n += 1; for k in 0..3 { if w.at(k) < a.wall + a.gap - 1e-3 || w.at(k) > p.size[k] - a.wall - a.gap + 1e-3 { return Err(format!("{i} is in the wall")); } }
            for (j, u) in a.things.iter().enumerate() { if i == j { continue; } let own = p.turn[j].inv(w - p.at[j]); if inside(&u.span, own, 0.0) { return Err(format!("{i} is in {j}")); } for m in &u.rooms { if inside(&m.span, own, 0.0) { return Err(format!("{i} is in the room {j} keeps")); } }
                for m in &u.windows { let o = V3::from(&m.out); let d = own - V3::from(&m.at); let along = d.dot(o); let side = d - o * along; if along > 2e-4 && side.x.abs().max(side.y.abs()).max(side.z.abs()) < m.half - 2e-4 { return Err(format!("{i} is in front of {j}'s window")); } } } }
        for m in &t.windows { let (at, o) = (p.at[i] + r * V3::from(&m.at), r * V3::from(&m.out)); let far = (0..3).map(|k| if o.at(k) > 0.5 { p.size[k] - at.at(k) } else if o.at(k) < -0.5 { at.at(k) } else { 0.0 }).sum::<f64>(); if far > m.reach + 1e-3 { return Err(format!("{i}'s window is {far:.2} behind the outside")); } }
        for m in &t.rooms { if !m.share { for q in net(&m.span) { let w = p.at[i] + r * q; for (j, u) in a.things.iter().enumerate() { if i != j { let own = p.turn[j].inv(w - p.at[j]); if u.rooms.iter().any(|m| !m.share && inside(&m.span, own, 0.0)) { return Err(format!("two plugs, of {i} and {j}, want the same room")); } } } } } }
        for (j, u) in a.things.iter().enumerate().skip(i + 1) { let all = |t: &Thing, i: usize| { let l: Vec<V3> = (0..8).map(|c| p.at[i] + p.turn[i] * v3(if c & 1 == 0 { t.span.lo[0] } else { t.span.hi[0] }, if c & 2 == 0 { t.span.lo[1] } else { t.span.hi[1] }, if c & 4 == 0 { t.span.lo[2] } else { t.span.hi[2] })).collect(); (l.iter().fold(v3(1e9, 1e9, 1e9), |a, b| v3(a.x.min(b.x), a.y.min(b.y), a.z.min(b.z))), l.iter().fold(v3(-1e9, -1e9, -1e9), |a, b| v3(a.x.max(b.x), a.y.max(b.y), a.z.max(b.z)))) }; let (x, y) = (all(t, i), all(u, j)); let g = (0..3).map(|k| (x.0.at(k) - y.1.at(k)).max(y.0.at(k) - x.1.at(k))).fold(f64::MIN, f64::max); if g < a.gap - 1e-3 { return Err(format!("{i} and {j} are only {g:.3} apart")); } }
    } Ok(n)
}
fn same(a: &Put, b: &Put) -> bool { a.at == b.at && a.turn == b.turn && a.size == b.size }

#[test] fn by_hand() {
    // Two bricks: laid with their biggest faces together. Eight cubes make one twice as big.
    let p = ask(vec![plain([10.0, 20.0, 30.0]); 2], 0.0, 0.0).best().unwrap(); known("place", "two 10 x 20 x 30 bricks, the box's skin", skin(p.size), 3200.0, 1e-9, "20 x 20 x 30: 2 (400 + 600 + 600)");
    let p = ask(vec![plain([10.0; 3]); 8], 0.0, 0.0).best().unwrap(); known("place", "eight 10 mm cubes, the box's skin", skin(p.size), 2400.0, 1e-9, "a 20 mm cube");
    let p = ask(vec![plain([10.0, 20.0, 30.0]); 2], 2.0, 1.0).best().unwrap(); known("place", "the same two bricks with a 2 mm wall and 1 mm gaps", skin(p.size), 2.0 * (27.0 * 26.0 + 26.0 * 36.0 + 36.0 * 27.0), 1e-9, "27 x 26 x 36");
    // Two flat things that must both be seen from above can't be stacked.
    let see = |s: A3| Thing { windows: vec![Window { at: [s[0] / 2.0, s[1] / 2.0, s[2]], out: [0.0, 0.0, 1.0], reach: 3.0, half: 5.0 }], turn: Turn::Flat, ..plain(s) }; let p = ask(vec![see([40.0, 40.0, 10.0]); 2], 2.0, 1.0).best().unwrap(); known("place", "two 40 x 40 x 10 screens side by side", skin(p.size), 2.0 * (87.0 * 46.0 + 46.0 * 16.0 + 87.0 * 16.0), 1e-9, "87 x 46 x 16, both facing up");
    // A plug that needs 12 mm beside it pushes its neighbour that far off, unless it can go where there's room anyway.
    let mut a = plain([20.0, 20.0, 20.0]); a.rooms = vec![Room { span: Span { lo: [20.0, 0.0, 0.0], hi: [32.0, 20.0, 20.0] }, share: false }]; let p = ask(vec![a], 0.0, 0.0).best().unwrap(); known("place", "a 20 mm cube with 12 mm for its plug", skin(p.size), 2.0 * (32.0 * 20.0 * 2.0 + 400.0), 1e-9, "32 x 20 x 20");
}
/// Boxes sawn out of a known box go back into one near its size. Smaller sometimes: there can be a better way than the one they came from.
#[test] fn sawn_up() {
    for n in 3..=9 { let (mut worst, mut mean) = (0.0f64, 0.0); for s in 0..12 { let mut d = dice(100 * n as u64 + s); let a = [d.of(60.0, 120.0), d.of(40.0, 80.0), d.of(25.0, 50.0)]; let q = ask(sawn(&mut d, a, n, 1.0).into_iter().map(plain).collect(), 2.0, 1.0); let p = q.best().unwrap(); honest(&q, &p).unwrap(); let r = skin(p.size) / skin(a.map(|x| x + 6.0)); worst = worst.max(r); mean += r / 12.0; }
        known("place", &format!("a box sawn into {n} and put back: its skin against the first one's, mean of 12"), mean, 1.0, 0.04, "the box they were sawn from"); println!("  {n} pieces, the worst of 12: {worst:.3}"); assert!(worst < 1.13, "{n} pieces: {worst}"); }
}
/// Twenty sets of 3 to 9 with windows, plugs, wires and things that may not be turned, each looked at the slow way. Twice, for the same places.
#[test] fn twenty_sets() {
    let (mut ok, mut points) = (0, 0); for s in 0..20u64 { let mut d = dice(9000 + s); let n = 3 + s as usize % 7;
        let things = (0..n).map(|i| { let z = [d.of(8.0, 60.0), d.of(8.0, 45.0), d.of(4.0, 20.0)]; let mut t = plain(z);
            if i < 3 { let out: A3 = [[0.0, 0.0, 1.0], [-1.0, 0.0, 0.0], [0.0, 1.0, 0.0]][i]; let at = std::array::from_fn(|k| if out[k] > 0.5 { z[k] } else if out[k] < -0.5 { 0.0 } else { z[k] / 2.0 }); t.windows.push(Window { at, out, reach: 4.0, half: 3.0 }); if i == 0 { t.turn = Turn::Flat; } if i == 1 { t.rooms.push(Room { span: Span { lo: [-20.0, z[1] / 2.0 - 5.0, z[2] / 2.0 - 5.0], hi: [0.0, z[1] / 2.0 + 5.0, z[2] / 2.0 + 5.0] }, share: false }); } }
            else if d.u() < 0.6 { t.rooms.push(Room { span: Span { lo: [z[0], 2.0, 0.0], hi: [z[0] + 10.0, 2.0 + 5.0f64.min(z[1] - 2.0), z[2]] }, share: false }); } if i == 3 { t.turn = Turn::Fixed; } if i == 4 { t.rooms.push(Room { span: Span { lo: [1.0, 1.0, f64::NEG_INFINITY], hi: [5.0, 5.0, 0.0] }, share: true }); } t }).collect::<Vec<_>>();
        let near = (1..n).map(|i| { let j = d.k(i); let m = |k: usize| std::array::from_fn(|q| things[k].span.hi[q] / 2.0); Near { a: i, b: j, weight: if i == 2 { -0.3 } else { 1.0 }, from: m(i), to: m(j), most: f64::INFINITY, least: 0.0 } }).collect(); let q = Ask { near, seed: s, ..ask(things, 2.0, 1.0) };
        let p = q.best().unwrap_or_else(|e| panic!("set {s} of {n}: {e:?}")); points += honest(&q, &p).unwrap_or_else(|e| panic!("set {s} of {n}: {e}")); assert!(same(&p, &q.best().unwrap()), "set {s} went somewhere else the second time"); ok += 1; }
    println!("  {ok} sets of 20 right, {points} points looked at"); assert_eq!(ok, 20);
}
/// What must be together is, what must be apart is, and a limit on the outside is kept.
#[test] fn together_and_apart() {
    let l: Vec<Thing> = [[50.0, 40.0, 10.0], [45.0, 40.0, 12.0], [30.0, 30.0, 6.0], [20.0, 12.0, 8.0], [15.0, 10.0, 8.0]].map(plain).to_vec(); let w = |a, b, most, least| Near { a, b, weight: 0.0, from: [0.0; 3], to: [0.0; 3], most, least }; let q = Ask { near: vec![w(3, 4, 1.0, 0.0), w(2, 0, f64::INFINITY, 15.0)], ..ask(l, 2.0, 1.0) }; let p = q.best().unwrap(); honest(&q, &p).unwrap(); assert!(q.check(&p).is_none());
    let side = |i: usize| { let (a, b) = (p.at[i], p.at[i] + p.turn[i] * V3::from(&q.things[i].span.hi)); (v3(a.x.min(b.x), a.y.min(b.y), a.z.min(b.z)), v3(a.x.max(b.x), a.y.max(b.y), a.z.max(b.z))) }; let apart = |i, j| { let (a, b) = (side(i), side(j)); (0..3).map(|k| (a.0.at(k) - b.1.at(k)).max(b.0.at(k) - a.1.at(k))).fold(f64::MIN, f64::max) }; assert!(apart(3, 4) <= 1.0 + 1e-6, "{}", apart(3, 4)); assert!(apart(2, 0) >= 15.0 - 1e-6, "{}", apart(2, 0));
    // The free answer is thicker than 24. Asked to be no thicker, it spreads out instead.
    let l: Vec<Thing> = [[50.0, 40.0, 10.0], [45.0, 40.0, 12.0], [30.0, 30.0, 6.0]].map(|s| Thing { turn: Turn::Flat, ..plain(s) }).to_vec(); let free = ask(l.clone(), 2.0, 1.0).best().unwrap(); let q = Ask { most: [f64::INFINITY, f64::INFINITY, 24.0], ..ask(l, 2.0, 1.0) }; let p = q.best().unwrap(); println!("  free {:?}, no thicker than 24 {:?}", free.size, p.size); assert!(free.size[2] > 24.0 && p.size[2] <= 24.0 + 1e-6); honest(&q, &p).unwrap();
}
/// A box cut into cells, with one thing in each and the room it keeps inside its own cell, or on out through the wall. Its windows look out of the sides that are at the outside, and may be no deeper than they are here. So there's always at least one answer: this one.
fn sown(s: u64, n: usize, tight: bool) -> (Ask, A3) {
    let mut d = dice(s); let (wall, gap, inf) = (3.0, 0.5, f64::INFINITY); let whole = [d.of(50.0, 130.0), d.of(35.0, 90.0), d.of(14.0, 45.0)]; let mut cells = vec![Span { lo: [0.0; 3], hi: whole }]; let bulk = |s: &Span| (0..3).map(|k| s.hi[k] - s.lo[k]).product::<f64>();
    while cells.len() < n { let i = (0..cells.len()).max_by(|a, b| bulk(&cells[*a]).total_cmp(&bulk(&cells[*b]))).unwrap(); let c = cells.swap_remove(i); let k = (0..3).max_by(|x, y| (c.hi[*x] - c.lo[*x]).total_cmp(&(c.hi[*y] - c.lo[*y]))).unwrap(); let t = c.lo[k] + (c.hi[k] - c.lo[k]) * d.of(0.3, 0.7); let (mut p, mut q) = (c, c); p.hi[k] = t; q.lo[k] = t; cells.push(p); cells.push(q); }
    let things = cells.iter().map(|c| {
        let mut a = Span { lo: [0.0; 3], hi: [0.0; 3] }; for k in 0..3 { let spare = (c.hi[k] - c.lo[k] - 3.0 - 2.0 * gap).max(0.0) * if d.k(2) == 0 { 0.0 } else { d.of(0.0, 0.5) }; let left = spare * d.u(); a.lo[k] = c.lo[k] + gap + left; a.hi[k] = c.hi[k] - gap - (spare - left); }
        let at = |k: usize, up: bool| if up { c.hi[k] >= whole[k] - 1e-9 } else { c.lo[k] <= 1e-9 }; let mut t = Thing { turn: [Turn::Any, Turn::Flat, Turn::Flat, Turn::Fixed][d.k(4)], ..plain(std::array::from_fn(|k| a.hi[k] - a.lo[k])) };
        for _ in 0..d.k(4) { let mut r = Span { lo: [0.0; 3], hi: [0.0; 3] }; for k in 0..3 { let (x, y) = (d.of(c.lo[k], c.hi[k]), d.of(c.lo[k], c.hi[k])); r.lo[k] = x.min(y) - a.lo[k]; r.hi[k] = x.max(y) - a.lo[k]; } let k = d.k(3); if d.k(2) == 0 { let up = d.k(2) == 0; if at(k, up) { if up { r.hi[k] = inf; } else { r.lo[k] = -inf; } } } t.rooms.push(Room { span: r, share: d.k(2) == 0 }); }
        for _ in 0..d.k(3) { let (k, up) = (d.k(3), d.k(2) == 0); if !at(k, up) { continue; } let half = d.of(0.5, 3.0); let mut p = [0.0; 3]; let mut ok = true; for j in 0..3 { let h = t.span.hi[j]; if j == k { p[j] = if up { h - d.of(0.0, 2.0).min(h) } else { d.of(0.0, 2.0).min(h) }; } else { let (lo, hi) = ((c.lo[j] - a.lo[j] + half).max(0.0), (c.hi[j] - a.lo[j] - half).min(h)); if hi <= lo { ok = false; break; } p[j] = d.of(lo, hi); } } if !ok { continue; }
            t.windows.push(Window { at: p, out: std::array::from_fn(|j| if j != k { 0.0 } else if up { 1.0 } else { -1.0 }), reach: if up { whole[k] - a.lo[k] - p[k] } else { a.lo[k] + p[k] } + wall + if tight { 1e-6 } else { d.of(0.0, 4.0) }, half }); }
        t }).collect(); let size = whole.map(|x| x + 2.0 * wall); (Ask { seed: s, most: if tight { size.map(|x| x + 1e-6) } else { ANY }, ..ask(things, wall, gap) }, size)
}
/// What's known to fit never gets a no: with all the room there is, and in a box that's not a hair bigger than it has to be.
#[test] fn known_to_fit() {
    // A 50 x 38 board on 5 mm legs with a button, a lamp, a plug and four screws, and a flat battery on a 3 mm sticker. They can always stand side by side, but one over the other is only 1.2 mm short of fitting, and that's where it used to get stuck.
    let post = |x: f64, y: f64| [Room { span: Span { lo: [x - 3.8, y - 3.8, f64::NEG_INFINITY], hi: [x + 3.8, y + 3.8, 0.0] }, share: true }, Room { span: Span { lo: [x - 3.8, y - 3.8, 1.6], hi: [x + 3.8, y + 3.8, f64::INFINITY] }, share: true }]; let room = |lo: A3, hi: A3, share: bool| Room { span: Span { lo, hi }, share }; let up = |x: f64, y: f64, w: f64| room([x - w, y - w, 9.0], [x + w, y + w, f64::INFINITY], true); let see = |x: f64, y: f64, reach: f64| Window { at: [x, y, 9.0], out: [0.0, 0.0, 1.0], reach, half: 2.4 };
    let board = Thing { span: Span { lo: [0.0, 0.0, -5.0], hi: [50.0, 38.0, 9.0] }, windows: vec![see(25.0, 26.0, 13.0), see(13.0, 11.0, 25.0)], rooms: [(4.0, 4.0), (46.0, 4.0), (4.0, 34.0), (46.0, 34.0)].into_iter().flat_map(|(x, y)| post(x, y)).chain([room([50.0, 13.0, 0.5], [61.0, 25.0, 8.5], false), up(25.0, 26.0, 3.5), up(13.0, 11.0, 2.5)]).collect(), turn: Turn::Flat };
    let cell = Thing { windows: vec![Window { at: [18.0, 14.5, 0.0], out: [0.0, 0.0, -1.0], reach: 6.55, half: 0.5 }], rooms: vec![room([36.0, 10.5, 0.0], [44.0, 18.5, 4.75], false), room([0.0, 0.0, 4.75], [36.0, 29.0, 7.75], false), room([-3.0, -3.0, 0.0], [39.0, 32.0, 4.75], false), room([0.0, 0.0, -3.0], [36.0, 29.0, 0.0], false)], ..plain([36.0, 29.0, 4.75]) };
    for seed in 1..=12 { let q = Ask { seed, ..ask(vec![board.clone(), cell.clone()], 3.0, 0.5) }; let p = q.best().unwrap_or_else(|e| panic!("a board and a battery, seed {seed}: {e:?}")); honest(&q, &p).unwrap(); assert!(q.check(&p).is_none() && skin(p.size) < 16000.0, "{:?}", p.size); }
    let mut n = 0; for (tight, k, s) in (2..=8).flat_map(|k| (0..8).map(move |s| (false, k, s))).chain((2..=4).flat_map(|k| (0..16).map(move |s| (true, k, s)))).chain([(false, 6, 31), (false, 8, 22), (false, 8, 31), (false, 8, 53), (true, 3, 23), (true, 3, 59), (true, 4, 35), (true, 4, 57)]) { let (q, size) = sown(1000 * k as u64 + s, k, tight); let p = q.best().unwrap_or_else(|e| panic!("{k} things, set {s}, {}: {e:?}", if tight { "not a hair to spare" } else { "no limit" })); honest(&q, &p).unwrap_or_else(|e| panic!("{k} things, set {s}: {e}")); assert!(q.check(&p).is_none()); assert!(skin(p.size) < 1.13 * skin(size), "{k} things, set {s}: {:?} against {size:?}", p.size); n += 1; }
    println!("  {n} sets that are known to fit, and not one no");
}
/// When it can't be done it says what's in the way.
#[test] fn says_no() {
    let mut a = plain([40.0, 30.0, 18.0]); a.windows = vec![Window { at: [20.0, 15.0, 4.5], out: [0.0, 0.0, 1.0], reach: 10.0, half: 5.0 }]; assert_eq!(ask(vec![a, plain([10.0; 3])], 2.0, 1.0).best().unwrap_err(), Bad::Deep(0, 0, 16.5));
    match (Ask { most: [30.0, 30.0, 30.0], ..ask(vec![plain([28.0, 28.0, 20.0]); 2], 2.0, 1.0) }).best().unwrap_err() { Bad::Big(_, d) => assert!(d > 30.0), Bad::Clash(..) => {}, b => panic!("{b:?}") }
    assert_eq!(ask(vec![], 2.0, 1.0).best().unwrap_err(), Bad::Empty); assert_eq!(ask(vec![plain([10.0, 0.0, 5.0])], 2.0, 1.0).best().unwrap_err(), Bad::Empty);
}
#[test] fn rooms_stay_inside() {
    // A 20 x 20 x 5 mm board with a microphone 2 mm in from its edge and flush with its top, and felt all round that from 6 mm further back. The walls are 2 mm and the gaps 1.
    let mic = Window { at: [2.0, 10.0, 5.0], out: [0.0, 0.0, 1.0], reach: 4.0, half: 1.0 }; let board = |lo: A3, hi: A3| Thing { span: Span { lo: [0.0; 3], hi: [20.0, 20.0, 5.0] }, windows: vec![mic], rooms: vec![Room { span: Span { lo, hi }, share: false }], turn: Turn::Flat };
    let size = |t: Thing| { let a = ask(vec![t], 2.0, 1.0); let p = a.best().unwrap(); assert!(a.check(&p).is_none()); let mut s = [p.size[0], p.size[1]]; s.sort_by(f64::total_cmp); (s[0], s[1], p.size[2]) };
    // The felt goes from -4 to 8 across and 0.4 mm past the microphone: 4 + 20 + 1 between the walls one way and 1 + 20 + 1 the other. Its top goes into the hole, so the height stays 1 + 5 + 1.
    let (x, y, z) = size(board([-4.0, 4.0, -1.0], [8.0, 16.0, 5.4])); known("placing", "felt round a microphone: the short side", x, 26.0, 1e-6, "added up by hand"); known("placing", "the long side", y, 29.0, 1e-6, "added up by hand"); known("placing", "the height", z, 11.0, 1e-6, "added up by hand");
    // Fingers in front of it are outside the box, however wide they are.
    let (x, y, z) = size(board([-30.0, -30.0, 5.0], [30.0, 40.0, 60.0])); known("placing", "fingers in front of it: the short side", x, 26.0, 1e-6, "added up by hand"); known("placing", "the long side", y, 26.0, 1e-6, "added up by hand"); known("placing", "the height", z, 11.0, 1e-6, "added up by hand");
    // And the fresh look sees it when somebody puts the board where its felt is in the wall.
    let a = ask(vec![board([-4.0, 4.0, -1.0], [8.0, 16.0, 5.4])], 2.0, 1.0); let bad = Put { at: vec![v3(3.0, 3.0, 3.0)], turn: vec![M3::I], size: [26.0, 26.0, 11.0], wire: 0.0, tries: 0 }; assert_eq!(a.check(&bad), Some(Bad::Clash(0, 0, 3.0)), "the felt is 3 mm into the wall");
}
