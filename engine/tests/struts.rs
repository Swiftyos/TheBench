mod common;
use common::known;
use engine::{frame::Case, math::*, struts::*};
const HOLD: [bool; 6] = [true, true, true, false, false, false]; const LOOSE: [bool; 6] = [false; 6];
fn ply() -> Stuff { Stuff { e: 9e9, g: 0.6e9, rho: 600.0, ok: 12e6 } }
fn ask(at: Vec<V3>, held: Vec<[bool; 6]>, f: Vec<(usize, V3)>) -> Ask { Ask { at, held, cases: vec![Case { loads: f.into_iter().map(|(i, f)| (i, f, V3::ZERO)).collect(), felt: V3::ZERO }], own: vec![], still: vec![], cut: Cut::Pin, lo: 1e-9, hi: 1.0, sold: vec![], stuff: Stuff { ok: 1.0, ..ply() }, price: Price { kg: 1.0, ..Default::default() }, steady: 1.5, room: Room::default(), ground: None, web: 0.0, effort: 1.0, start: None } }

/// A push at some distance from a wall, along it: two bars at 45 degrees, weighing 2 F L / stress.
#[test] fn off_a_wall() {
    let n = 8; let mut at: Vec<V3> = (0..=n).map(|i| v3(0.0, i as f64 / n as f64 * 2.0 - 1.0, 0.0)).collect(); let mut held = vec![HOLD; n + 1]; at.push(v3(1.0, 0.0, 0.0)); held.push(LOOSE);
    let mut a = ask(at, held, vec![(n + 1, v3(0.0, -1.0, 0.0))]); a.web = 0.25; a.room.edge = vec![[0.0, -1.0], [1.0, -1.0], [1.0, 1.0], [0.0, 1.0]]; known("struts", "lightest bracket off a wall, F L / stress", a.lightest(), 2.0, 2e-3, "Michell 1904: two bars at 45 degrees");
}
/// A load halfway between two supports that only push up: the half wheel, pi F a / stress. A web of straight struts can come close to it from above and never beat it.
#[test] fn half_wheel() {
    let at = vec![v3(-1.0, 0.0, 0.0), v3(1.0, 0.0, 0.0), v3(0.0, 0.0, 0.0)]; let mut a = ask(at, vec![[false, true, true, false, false, false], [false, true, true, false, false, false], [true, false, true, false, false, false]], vec![(2, v3(0.0, -1.0, 0.0))]); a.web = 0.125; a.room.edge = vec![[-1.0, 0.0], [1.0, 0.0], [1.0, 1.0], [-1.0, 1.0]];
    let got = a.lightest(); assert!(got >= std::f64::consts::PI * 0.999, "lighter than the lightest there can be: {got}"); known("struts", "lightest bridge over a gap, F a / stress", got, std::f64::consts::PI, 2.5e-2, "Michell 1904: the half wheel");
}
/// One strip with a push on its end: it only bends, so its width comes from a sum on paper.
#[test] fn one_strip() {
    let (l, f, t) = (0.2, 60.0, 0.006); let mut a = ask(vec![V3::ZERO, v3(l, 0.0, 0.0)], vec![[true; 6], LOOSE], vec![(1, v3(0.0, -f, 0.0))]); a.cut = Cut::Sheet(t); a.lo = 0.004; a.hi = 0.12; a.stuff = ply();
    let m = a.best().unwrap(); assert_eq!(m.struts.len(), 1); let w = m.struts[0].w; let s = 6.0 * f * l / (t * w * w); known("struts", "width of a strip that's only just strong enough, stress in it", (s * s + 3.0 * (1.5 * f / (w * t)).powi(2)).sqrt() / 1e6, 12.0, 2e-3, "6 F L / t w2, with shear");
    a.still = vec![(1, V3::Y, 0.0005)]; let m = a.best().unwrap(); let w = m.struts[0].w; let i = t * w.powi(3) / 12.0; known("struts", "how far a strip bends when it's cut to bend half a millimetre, mm", (f * l.powi(3) / (3.0 * 9e9 * i) + f * l / (0.6e9 * t * w * 5.0 / 6.0)) * 1e3, 0.5, 2e-3, "F L3 / 3EI, with shear");
}
/// The ten-bar truss everybody tests on: stress and movement both limited. The lightest known is 5060.85 lb.
#[test] fn ten_bars() {
    let (lb, inch) = (4.4482216, 0.0254); let kg = 0.45359237; let l = 360.0 * inch; let psi = lb / (inch * inch); let p = |x: f64, y: f64| v3(x * l, y * l, 0.0); // 1 and 2 at the end, 3 and 4 in the middle, 5 and 6 on the wall
    let at = vec![p(2.0, 1.0), p(2.0, 0.0), p(1.0, 1.0), p(1.0, 0.0), p(0.0, 1.0), p(0.0, 0.0)]; let f = -100e3 * lb; let mut a = ask(at, vec![LOOSE, LOOSE, LOOSE, LOOSE, HOLD, HOLD], vec![(1, v3(0.0, f, 0.0)), (3, v3(0.0, f, 0.0))]); a.stuff = Stuff { e: 1e7 * psi, g: 4e6 * psi, rho: 0.1 * kg / inch.powi(3), ok: 25e3 * psi };
    a.lo = 0.1 * inch * inch; a.hi = 40.0 * inch * inch; a.still = (0..4).flat_map(|i| [(i, V3::Y, 2.0 * inch), (i, V3::X, 2.0 * inch)]).collect();
    let bars = [(2, 4), (0, 2), (3, 5), (1, 3), (2, 3), (0, 1), (3, 4), (2, 5), (1, 2), (0, 3)]; let got = a.sized(&bars).unwrap(); known("struts", "the ten-bar truss, lb", got.kg / kg, 5060.85, 3e-3, "Haftka and Gurdal 1992 and many since");
}
/// A shelf bracket from ply: two screws in the wall, a load at the front. It has to come out lighter than the plain board, hold, and stay out of the way of what it's told to.
#[test] fn bracket() {
    let mut a = ask(vec![v3(0.0, 0.0, 0.0), v3(0.0, 0.15, 0.0), v3(0.2, 0.15, 0.0)], vec![[true; 6], [true; 6], LOOSE], vec![(2, v3(0.0, -150.0, 0.0))]); a.cut = Cut::Sheet(0.012); a.lo = 0.012; a.hi = 0.08; a.stuff = ply(); a.web = 0.04; a.room.edge = vec![[0.0, 0.0], [0.2, 0.0], [0.2, 0.15], [0.0, 0.15]]; a.price = Price { kg: 1.0, each: 0.002, joint: 0.002, ..Default::default() };
    let m = a.best().unwrap(); println!("{m:?}"); assert!(m.used.iter().all(|u| *u <= 1.003), "{:?}", m.used); assert!(m.kg < 0.4 * 0.2 * 0.15 * 0.012 * 600.0, "{}", m.kg);
    a.room.out = vec![vec![[0.05, 0.05], [0.12, 0.05], [0.12, 0.12], [0.05, 0.12]]]; a.room.gap = 0.003; let n = a.best().unwrap(); println!("{n:?}"); for s in &n.struts { let (p, q) = (n.at[s.a], n.at[s.b]); assert!(a.room.wide([p.x, p.y], [q.x, q.y]) >= s.w - 1e-4, "a strut runs through what it had to stay clear of"); } assert!(n.kg >= m.kg * 0.999);
}
/// A stand with a load on top that also pushes sideways, on ground that only pushes back: it has to spread its feet far enough by itself.
#[test] fn stand() {
    let mut a = ask(vec![v3(0.0, 0.4, 0.0)], vec![LOOSE], vec![]); let load = |x: f64| Case { loads: vec![(0, v3(x, -80.0, 0.0), V3::ZERO)], felt: V3::ZERO }; a.cases = vec![load(20.0), load(-20.0)]; a.cut = Cut::Sheet(0.018); a.lo = 0.018; a.hi = 0.07; a.stuff = ply(); a.web = 0.1; a.ground = Some(Ground { y: 0.0, from: -0.4, to: 0.4, grip: 0.3 }); a.room.edge = vec![[-0.4, 0.0], [0.4, 0.0], [0.4, 0.4], [-0.4, 0.4]]; a.price = Price { kg: 1.0, each: 0.02, joint: 0.01, ..Default::default() };
    let m = a.best().unwrap(); println!("{m:?}"); let x: Vec<f64> = m.at.iter().skip(1).filter(|p| p.y.abs() < 1e-9).map(|p| p.x).collect(); let (l, r) = (x.iter().fold(0.0f64, |a, b| a.min(*b)), x.iter().fold(0.0f64, |a, b| a.max(*b))); known("struts", "how far a stand spreads its feet so a sideways push can't tip it, m", r.min(-l), 0.1, 1e-4, "push times height over weight"); assert!(m.used.iter().all(|u| *u <= 1.003), "{:?}", m.used);
}
/// Only sizes a shop sells.
#[test] fn from_the_shop() {
    let mut a = ask(vec![v3(0.0, 0.0, 0.0), v3(0.0, 0.3, 0.0), v3(0.4, 0.3, 0.0)], vec![[true; 6], [true; 6], LOOSE], vec![(2, v3(0.0, -300.0, 0.0))]); a.cut = Cut::Sheet(0.018); a.lo = 0.018; a.hi = 0.094; a.sold = vec![0.018, 0.028, 0.044, 0.069, 0.094]; a.stuff = ply(); a.price = Price { kg: 1.0, each: 0.02, sort: 0.02, ..Default::default() };
    let m = a.best().unwrap(); println!("{m:?}"); assert!(m.struts.iter().all(|s| a.sold.contains(&s.w))); assert!(m.used.iter().all(|u| *u <= 1.003)); a.sold = vec![]; let free = a.best().unwrap(); assert!(free.kg <= m.kg * 1.001);
}

// ---- what it got wrong once ----
fn one(loads: Vec<(usize, V3, V3)>) -> Case { Case { loads, felt: V3::ZERO } }
/// Thin poplar ply, as a small laser cuts it. A flat part cut from it, with nothing said yet about what it's for.
fn thin(t: f64) -> Ask { let mut a = ask(vec![], vec![], vec![]); a.cut = Cut::Sheet(t); a.stuff = Stuff { e: 4.6e9, g: 1.8e9, rho: 450.0, ok: 10.7e6 }; a.lo = 0.005; a.hi = 0.06; a.steady = 2.0; a.web = 0.04; a.price = Price { kg: 1.0, each: 2e-4, joint: 2e-4, ..Default::default() }; a }
fn square(x: f64, y: f64, w: f64, h: f64) -> Vec<P> { vec![[x, y], [x + w, y], [x + w, y + h], [x, y + h]] }
/// Everything about an answer, looked at again with the full frame in three dimensions and every strut in eight: how hard it works, how many times the load it stands.
fn again(a: &Ask, m: &Made) -> (f64, f64) {
    let Cut::Sheet(t) = a.cut else { panic!() }; let mut f = engine::frame::Frame::default(); for (p, h) in m.at.iter().zip(&m.held) { f.nodes.push(*p); f.fixed.push(*h); } for s in &m.struts { f.run(s.a, s.b, engine::frame::Section::bar(t, s.w, a.stuff.e, a.stuff.g, a.stuff.rho), V3::Z.cross(m.at[s.b] - m.at[s.a]), 8); }
    let s = f.solve().unwrap(); a.cases.iter().fold((0.0, f64::INFINITY), |(hard, times): (f64, f64), c| { let r = f.load(&s, c); (r.stress.iter().fold(hard, |x, y| x.max(*y)), f.buckle(&s, &r).map_or(times, |b| times.min(b.0))) })
}
fn sound(a: &Ask, m: &Made) {
    assert!(m.used.iter().all(|u| *u <= 1.004), "{:?}", m.used); let (hard, times) = again(a, m); assert!(hard <= a.stuff.ok * 1.004, "worked at {hard}, may be {}", a.stuff.ok); assert!(times >= a.steady * 0.97, "buckles at {times} times, asked for {}", a.steady);
    let mut to: Vec<usize> = (0..m.at.len()).collect(); loop { let was = to.clone(); for s in &m.struts { let l = to[s.a].min(to[s.b]); to[s.a] = l; to[s.b] = l; } if to == was { break; } } assert!(to.iter().all(|x| *x == 0), "it's in more than one piece");
    for s in &m.struts { let (p, q) = ([m.at[s.a].x, m.at[s.a].y], [m.at[s.b].x, m.at[s.b].y]); assert!(a.room.wide(p, q) >= s.w - 2e-4, "a strut runs through what it had to stay clear of"); if !a.room.edge.is_empty() { for i in 1..40 { let t = i as f64 / 40.0; let p = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; assert!(within(p, &a.room.edge) || (0..a.room.edge.len()).any(|i| apart(p, p, a.room.edge[i], a.room.edge[(i + 1) % a.room.edge.len()]) < 2e-4), "a strut leaves the room at {p:?}"); } } }
}
/// What somebody would draw for a bracket that has to go round a corner: three strips that meet there, all as wide as it takes. Its weight, by the full frame.
fn by_hand(a: &Ask, corner: f64) -> f64 {
    let kg = |w: f64| { let mut b = a.clone(); b.at.push(v3(corner, corner, 0.0)); b.held.push(LOOSE); let s = |x, y| Strut { a: x, b: y, w }; let m = Made { at: b.at.clone(), held: b.held.clone(), struts: vec![s(0, 3), s(1, 3), s(3, 2)], cost: 0.0, kg: 0.0, used: [0.0; 4], tries: 0 }; let (hard, times) = again(&b, &m); let Cut::Sheet(t) = a.cut else { panic!() }; (hard <= a.stuff.ok && times >= a.steady, m.struts.iter().map(|s| (m.at[s.a] - m.at[s.b]).norm() * w * t * a.stuff.rho).sum::<f64>()) };
    let (mut lo, mut hi) = (a.lo, 0.08); assert!(kg(hi).0); for _ in 0..30 { let w = 0.5 * (lo + hi); if kg(w).0 { hi = w } else { lo = w } } kg(hi).1
}
/// It used to give up with "every set of struts it tried gave way", because it only looked at how all of it bows out sideways once it had settled on the widths.
#[test] fn thin_sheet_that_bows() {
    let z = V3::ZERO; for (what, t, flat, web) in [("free", 0.002, false, 0.04), ("free", 0.003, false, 0.06), ("kept flat", 0.002, true, 0.04), ("kept flat", 0.002, true, 0.06)] {
        let mut a = thin(t); a.web = web; a.at = vec![v3(0.01, 0.197, 0.0), v3(0.07, 0.197, 0.0), v3(0.195, 0.07, 0.0)]; a.held = vec![[true; 6], [true; 6], if flat { [false, false, true, true, true, false] } else { LOOSE }]; a.cases = vec![one(vec![(2, v3(0.0, -18.0, 0.0), z)])]; a.room.edge = vec![[0.0, 0.0], [0.2, 0.0], [0.2, 0.08], [0.08, 0.08], [0.08, 0.2], [0.0, 0.2]];
        let m = a.best().unwrap_or_else(|e| panic!("L bracket, {t} m thick, tip {what}: {e}")); println!("L bracket, {} mm, tip {what}: {:.1} g, used {:.2?}, {} struts, {} tries", t * 1e3, m.kg * 1e3, m.used, m.struts.len(), m.tries); sound(&a, &m); let by = by_hand(&a, 0.0795); println!("  drawn by hand: {:.1} g", by * 1e3); assert!(m.kg < by, "{} against {by}", m.kg);
    }
    // One side of a stand that a hand leans on.
    let stand = |t: f64| { let mut a = thin(t); a.lo = 0.01; a.steady = 2.5; a.web = 0.095; a.at = vec![v3(0.19, 0.27, 0.0), v3(0.01, 0.01, 0.0), v3(0.37, 0.01, 0.0)]; a.held = vec![[false, false, true, true, true, false], [true, true, true, true, true, false], [false, true, true, true, true, false]]; a.still = vec![(0, V3::X, 0.0015)]; a.room.edge = square(0.0, 0.0, 0.38, 0.305); let push = |x: f64, y: f64| one(vec![(0, v3(x, y, 0.0), z)]); a.cases = vec![push(5.0, -10.0), push(-5.0, -10.0), push(0.0, -50.0), push(30.0, -50.0), push(-30.0, -50.0)]; a };
    for t in [0.003, 0.006] { let a = stand(t); let m = a.best().unwrap_or_else(|e| panic!("side of a stand, {t} m: {e}")); println!("side of a stand, {} mm: {:.1} g, used {:.2?}, {} struts", t * 1e3, m.kg * 1e3, m.used, m.struts.len()); sound(&a, &m); assert!(m.kg < 0.05, "{}", m.kg); }
    // What really can't be done says which limit stops it.
    let mut a = stand(0.001); a.hi = 0.03; let e = a.best().unwrap_err(); println!("{e}"); assert!(e.contains("straight") || e.contains("buckle"), "{e}");
}
/// With a square to stay clear of in its middle, a bracket used to come out as one wide strip along the top: a joint pushed into the square had no way of telling which way was out.
#[test] fn round_what_is_in_the_way() {
    let mut a = thin(0.012); a.at = vec![v3(0.0, 0.0, 0.0), v3(0.0, 0.15, 0.0), v3(0.2, 0.15, 0.0)]; a.held = vec![[true; 6], [true; 6], LOOSE]; a.cases = vec![one(vec![(2, v3(0.0, -150.0, 0.0), V3::ZERO)])]; a.lo = 0.012; a.hi = 0.08; a.stuff = ply(); a.steady = 1.5; a.price = Price { kg: 1.0, each: 0.002, joint: 0.002, ..Default::default() }; a.room.edge = square(0.0, 0.0, 0.2, 0.15); a.room.gap = 0.003; let plain = a.best().unwrap();
    for (what, o) in [("a small square in the middle", square(0.07, 0.06, 0.04, 0.04)), ("a square in the middle", square(0.05, 0.05, 0.07, 0.07)), ("a big one", square(0.03, 0.03, 0.11, 0.09)), ("one under the top", square(0.05, 0.09, 0.08, 0.05)), ("one in the corner", square(0.1, 0.0, 0.1, 0.08))] { for web in [0.03, 0.04] { a.web = web; a.room.out = vec![o.clone()]; let m = a.best().unwrap_or_else(|e| panic!("{what}: {e}")); println!("{what}, web {web}: {:.1} g against {:.1} with nothing there, {} struts, widest {:.1} mm", m.kg * 1e3, plain.kg * 1e3, m.struts.len(), m.struts.iter().map(|s| s.w * 1e3).fold(0.0, f64::max)); sound(&a, &m); assert!(m.struts.len() >= 3 && m.cost < 1.5 * plain.cost && m.struts.iter().all(|s| s.w < 0.03), "{m:?}"); } }
}
/// Two pushes that would cancel are two moments, and each has to be carried by itself.
#[test] fn pushes_that_cancel() {
    let mut a = thin(0.004); a.at = vec![v3(0.0, 0.0, 0.0), v3(0.0, 0.08, 0.0), v3(0.15, 0.04, 0.0)]; a.held = vec![[true; 6], [true; 6], [false, false, true, true, true, false]]; let up = one(vec![(2, v3(0.0, 120.0, 0.0), V3::ZERO)]); let down = one(vec![(2, v3(0.0, -120.0, 0.0), V3::ZERO)]); a.cases = vec![up.clone()]; let single = a.best().unwrap(); a.cases = vec![up, down]; let both = a.best().unwrap(); println!("one push {:.2} g, it and its opposite {:.2} g, used {:.2?}", single.kg * 1e3, both.kg * 1e3, both.used); sound(&a, &both);
    // Added up they'd be nothing, and the narrowest strips would do. Each is as hard on it as the other: a mirror picture.
    let bare = { let mut b = a.clone(); b.cases = vec![one(vec![(2, v3(0.0, 1.0, 0.0), V3::ZERO)])]; b.best().unwrap() }; assert!(both.kg > 1.2 * bare.kg && both.kg > 0.9 * single.kg && (both.used[0] > 0.9 || both.used[2] > 0.9), "{both:?}"); for k in 0..2 { let mut b = a.clone(); b.cases = vec![a.cases[k].clone()]; let (hard, times) = again(&b, &both); println!("  by itself, push {k}: works at {:.2}, stands {times:.2}", hard / a.stuff.ok); assert!(hard > 0.7 * a.stuff.ok || times < 1.3 * a.steady); }
}
/// Every place it's asked to reach is on it, even one that nothing pushes, and a twist with no push gets an answer too.
#[test] fn in_one_piece() {
    let mut a = thin(0.003); a.at = vec![v3(0.0, 0.0, 0.0), v3(0.0, 0.08, 0.0), v3(0.15, 0.04, 0.0), v3(0.07, 0.12, 0.0)]; a.held = vec![[true; 6], [true; 6], LOOSE, LOOSE]; a.cases = vec![one(vec![(2, V3::ZERO, v3(0.0, 0.0, 0.8))])]; let m = a.best().unwrap(); println!("a twist, and a place nothing pushes: {:.1} g, used {:.2?}", m.kg * 1e3, m.used); sound(&a, &m); assert!(m.struts.iter().any(|s| s.a == 3 || s.b == 3));
    // Out of the plane as well: what pushes up at one end bends the whole.
    a.cases = vec![one(vec![(2, v3(0.0, -4.0, 1.5), v3(0.1, 0.05, 0.2))]), one(vec![(3, v3(3.0, 0.0, -1.0), V3::ZERO)])]; let m = a.best().unwrap(); println!("pushed in its plane and out of it: {:.1} g, used {:.2?}", m.kg * 1e3, m.used); sound(&a, &m); let (hard, _) = again(&a, &m); known("struts", "stress with pushes in the plane and out of it, share of the limit", m.used[0], hard / a.stuff.ok, 1e-3, "the full frame in three dimensions");
}
/// Random questions, always the same ones. What it says of its own answers has to be what the full frame says.
#[test] fn the_full_frame_agrees() {
    let mut r = Rng::new(11); let mut done = 0; for q in 0..14 { let n = 3 + q % 3; let mut a = thin([0.003, 0.004, 0.006][q % 3]); a.web = 0.05; while a.at.len() < n { let p = v3(0.24 * r.uni(), 0.16 * r.uni(), 0.0); if a.at.iter().all(|x: &V3| (*x - p).norm() > 0.05) { a.at.push(p); } }
        // Nothing holds it but what it takes to stop it floating off: what pushes on it adds up to nothing by itself.
        let far = (1..n).max_by(|&i, &j| { let d = |i: usize| (a.at[i] - a.at[0]).norm(); d(i).total_cmp(&d(j)) }).unwrap(); let d = a.at[far] - a.at[0]; a.held = (0..n).map(|i| { let mut h = [false, false, true, false, false, false]; if i == 0 { h[0] = true; h[1] = true; } if i == far { h[if d.x.abs() > d.y.abs() { 1 } else { 0 }] = true; } h }).collect();
        a.cases = (0..2 + q % 2).map(|_| { let mut l: Vec<(usize, V3, V3)> = (1..n).map(|i| (i, v3(30.0 * (r.uni() - 0.5), 30.0 * (r.uni() - 0.5), 0.0), v3(0.0, 0.0, 0.4 * (r.uni() - 0.5)))).collect(); let f = l.iter().fold(V3::ZERO, |s, x| s + x.1); let m = l.iter().fold(V3::ZERO, |s, x| s + x.2 + (a.at[x.0] - a.at[0]).cross(x.1)); l.push((0, f * -1.0, m * -1.0)); one(l) }).collect();
        match a.best() { Ok(m) => { sound(&a, &m); let (hard, times) = again(&a, &m); println!("question {q}: {} struts, {:.1} g, works at {:.3} (full frame {:.3}), stands {:.2} (full frame {:.2})", m.struts.len(), m.kg * 1e3, m.used[0], hard / a.stuff.ok, a.steady / m.used[2].max(1e-9), times); assert!((m.used[0] - hard / a.stuff.ok).abs() < 2e-3); assert!(m.used[2] < 1e-6 || (a.steady / m.used[2] / times - 1.0).abs() < 0.02); done += 1; } Err(e) => println!("question {q}: {e}") } }
    assert!(done >= 12, "only {done} of 14");
}
/// A part that's free in space carries its own weight and swing: a strip spinning about its middle pulls itself hardest there, and one that's knocked at its end bends most a third of the way along.
#[test] fn its_own_swing() {
    let (l, w) = (0.4, 0.02); let mut a = thin(0.003); a.lo = w; a.hi = w * 1.0001; a.web = 0.0; a.at = vec![V3::ZERO, v3(l, 0.0, 0.0)]; a.held = vec![[true, true, true, true, false, false], [false, true, true, false, false, false]]; a.cases = vec![one(vec![])]; a.own = vec![Own { spin: v3(0.0, 0.0, 60.0), free: true, ..Default::default() }]; a.steady = 1.0;
    let m = a.best().unwrap(); known("struts", "pull in the middle of a spinning strip, Pa", m.used[0] * a.stuff.ok, 450.0 * 60f64.powi(2) * l * l / 8.0, 1e-3, "density x spin2 x length2 / 8");
    let f = 6.0; a.cases = vec![one(vec![(1, v3(0.0, f, 0.0), V3::ZERO)])]; a.own = vec![Own { free: true, ..Default::default() }]; let m = a.best().unwrap(); let s = m.used[0] * a.stuff.ok * 0.003 * w * w / 6.0; known("struts", "bending of a loose strip knocked at its end, Nm", s, 4.0 * f * l / 27.0, 2e-2, "4 F L / 27, a third of the way along");
    // The same moment described from outside: what it feels at its middle, and how fast it's being sped up.
    let kg = 450.0 * 0.003 * w * l; a.own = vec![Own { g: v3(0.0, -f / kg, 0.0), up: v3(0.0, 0.0, 6.0 * f / (kg * l)), about: v3(l / 2.0, 0.0, 0.0), ..Default::default() }]; let n = a.best().unwrap(); known("struts", "the same knock, told from outside", n.used[0], m.used[0], 2e-3, "it's the same moment");
}
/// Finer steps never make it dearer by more than a hair, and it settles: the best web comes down on the known answer, and the real part stops changing.
#[test] fn finer_steps_settle() {
    let mut w = ask(vec![v3(-1.0, 0.0, 0.0), v3(1.0, 0.0, 0.0), v3(0.0, 0.0, 0.0)], vec![[false, true, true, false, false, false], [false, true, true, false, false, false], [true, false, true, false, false, false]], vec![(2, v3(0.0, -1.0, 0.0))]); w.room.edge = vec![[-1.0, 0.0], [1.0, 0.0], [1.0, 1.0], [-1.0, 1.0]]; let mut was = f64::INFINITY; for s in [0.5, 0.25, 0.125] { w.web = s; let got = w.lightest(); println!("half wheel, steps of {s}: {got:.4}"); assert!(got <= was * 1.0001 && got >= std::f64::consts::PI * 0.999); was = got; }
    let mut a = thin(0.003); a.at = vec![v3(0.0, 0.0, 0.0), v3(0.0, 0.1, 0.0), v3(0.22, 0.05, 0.0)]; a.held = vec![[true; 6], [true; 6], [false, false, true, true, true, false]]; a.cases = vec![one(vec![(2, v3(0.0, -25.0, 0.0), V3::ZERO)])]; a.room.edge = square(0.0, 0.0, 0.22, 0.1); let cost: Vec<f64> = [0.1, 0.07, 0.05, 0.035, 0.025].iter().map(|s| { a.web = *s; let m = a.best().unwrap(); sound(&a, &m); println!("arm, steps of {} mm: cost {:.3}, {:.2} g, {} struts", s * 1e3, m.cost * 1e3, m.kg * 1e3, m.struts.len()); m.cost }).collect(); for p in cost.windows(2) { assert!(p[1] <= p[0] * 1.03, "{cost:?}"); } assert!((cost[4] / cost[3] - 1.0).abs() < 0.05, "{cost:?}");
}

/// Asked again with a little less allowed, it starts from its last answer: the same struts, a bit wider, for a fraction of the work. If they can't do, it looks at everything afresh.
#[test] fn from_the_last_answer() {
    let f = 50.0; let mut a = ask(vec![v3(0.0, 0.0, 0.0), v3(0.35, 0.0, 0.0), v3(0.175, 0.285, 0.0)], vec![[true, true, true, true, false, false], [false, true, true, false, false, false], [false, false, true, false, false, false]], vec![(2, v3(0.7 * f, -0.72 * f, 0.0))]);
    a.cut = Cut::Sheet(0.006); a.lo = 0.005; a.hi = 0.06; a.stuff = Stuff { e: 3e9, g: 1.15e9, rho: 450.0, ok: 7e6 }; a.steady = 2.0; a.web = 0.05; let one = a.best().unwrap(); let n = a.at.len();
    let mut b = a.clone(); b.stuff.ok *= 0.85; b.start = Some((one.at[n..].iter().map(|p| [p.x, p.y]).collect(), one.struts.clone())); let two = b.best().unwrap(); b.start = None; let afresh = b.best().unwrap();
    println!("cost {:.5}, then {:.5} in {} tries, and afresh {:.5} in {}", one.cost, two.cost, two.tries, afresh.cost, afresh.tries); assert!(two.tries * 5 < afresh.tries, "{} tries, and {} afresh", two.tries, afresh.tries); assert!(two.cost >= one.cost && two.cost < 1.05 * afresh.cost); assert!(two.used.iter().all(|u| *u < 1.003), "{:?}", two.used);
    // Struts that leave a place out, or that name one that isn't there, are no start at all.
    for bad in [vec![Strut { a: 0, b: 1, w: 0.02 }], vec![Strut { a: 0, b: 99, w: 0.02 }]] { b.start = Some((vec![], bad)); assert_eq!(b.best().unwrap().cost, afresh.cost); }
}
/// Thin stuff, a push at the end of a bent room, and more and more kept in hand against bowing out. If there's an answer at one limit there has to be one at the limits before it, though every start misses by a few percent when it takes big steps. And the last answer has to lead to the next one.
#[test] fn a_near_miss_is_looked_at_again() {
    let mut a = ask(vec![v3(0.0, 0.0, 0.0), v3(0.188, 0.0, 0.0)], vec![[true, true, true, true, false, false], [false, true, true, false, false, false]], vec![]); let (x, y) = (10.6, 14.5); a.cases = vec![Case { loads: vec![(1, v3(x, y, 0.0), V3::ZERO), (0, v3(-x, -y, 0.0), v3(0.0, 0.0, -0.188 * y))], felt: V3::ZERO }];
    a.cut = Cut::Sheet(0.002); a.lo = 0.005; a.hi = 0.06; a.stuff = Stuff { e: 8.75e9, g: 3.365e9, rho: 680.0, ok: 12.58e6 }; a.web = 0.027; a.price = Price { kg: 1070.0, m: 0.125, each: 0.004, joint: 0.004, sort: 0.0 }; a.room.edge = vec![[0.1917, -0.0084], [0.2188, 0.0287], [0.0577, 0.1464], [-0.042, 0.0099], [0.0198, -0.0352], [0.0907, 0.0618], [0.0925, 0.0628], [0.0946, 0.0624]];
    let mut l: Vec<f64> = vec![]; for s in [1.6, 1.8, 2.0, 2.1, 2.2, 2.3, 2.4] { a.steady = s; let m = a.best().unwrap_or_else(|e| panic!("at {s} times: {e}")); println!("{s} times: {:.2} g, {} tries", m.kg * 1e3, m.tries); assert!(m.used.iter().all(|u| *u < 1.003), "{:?}", m.used); l.push(m.cost); }
    // Each answer would do for every limit before it. So this shows how far off the best it can be: up to a third here.
    let off = (0..l.len()).map(|i| l[i] / l[i..].iter().fold(f64::INFINITY, |a, b| a.min(*b))).fold(1.0, f64::max); println!("at worst {off:.3} times as dear as another answer that would do"); assert!(off < 1.4, "{off}");
    a.steady = 2.2; let one = a.best().unwrap(); a.start = Some((one.at[2..].iter().map(|p| [p.x, p.y]).collect(), one.struts.clone())); a.steady = 2.38; a.stuff.ok *= 0.77; let two = a.best().unwrap(); println!("from {:.2} g to {:.2} g in {} tries, {} the first time", one.kg * 1e3, two.kg * 1e3, two.tries, one.tries); assert!(two.tries < one.tries / 4, "{} tries, {} the first time", two.tries, one.tries); assert!(two.used.iter().all(|u| *u < 1.003), "{:?}", two.used);
}
/// Whoever asks goes by how many tries it took and not by a clock, so that the same question always gets the same answer. So a try has to take about as long in a big question as in a small one. It didn't once: with 25 places in a room with 72 corners each one took five times as long, and a plate for a long rail kept somebody waiting for half a minute.
#[test] fn a_try_takes_as_long_whatever_the_size() {
    let per = |a: &Ask| { let mut l = (f64::INFINITY, 0, 0); for _ in 0..3 { let t = std::time::Instant::now(); let m = a.best().unwrap(); let us = t.elapsed().as_secs_f64() * 1e6 / m.tries as f64; if us < l.0 { l = (us, m.tries, m.struts.len()); } } l };
    let mut small = ask(vec![V3::ZERO, v3(0.0, 0.08, 0.0), v3(0.15, 0.03, 0.0)], vec![[true; 6], HOLD, LOOSE], vec![(2, v3(0.0, -60.0, 0.0))]); small.cut = Cut::Sheet(0.006); small.lo = 0.006; small.hi = 0.05; small.stuff = ply(); small.web = 0.03; small.price = Price { kg: 20.0, m: 0.1, each: 0.004, joint: 0.004, sort: 0.0 }; small.room.edge = vec![[-0.02, -0.02], [0.17, -0.02], [0.17, 0.1], [-0.02, 0.1]];
    // A plate 430 by 180 mm with round corners and a hole in it: a rail along the top on a dozen screws, three things with four screws each below, and six ways it gets pushed.
    let mut at: Vec<V3> = (0..12).map(|i| v3(-0.19 + 0.033 * i as f64, 0.05, 0.0)).collect(); for (x, y) in [(-0.15, -0.04), (0.0, -0.05), (0.15, -0.04)] { for (a, b) in [(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)] { at.push(v3(x + 0.015 * a, y + 0.012 * b, 0.0)); } } let n = at.len(); let mut held = vec![LOOSE; n]; held[12] = [true; 6]; held[20] = HOLD;
    let round = |x: f64, y: f64, r: f64, from: f64, to: f64, n: usize| (0..n).map(move |i| { let t = (from + (to - from) * i as f64 / (n - 1) as f64).to_radians(); [x + r * t.cos(), y + r * t.sin()] }); let mut big = ask(at, held, vec![]); big.cases = (0..6).map(|k| Case { loads: (0..n).map(|i| { let t = (i * 7 + k * 5) as f64; (i, v3(3.0 * t.sin(), 3.0 * (1.7 * t).cos(), 0.0), V3::ZERO) }).collect(), felt: V3::ZERO }).collect();
    (big.cut, big.lo, big.hi, big.stuff, big.web, big.price, big.effort) = (Cut::Sheet(0.012), 0.005, 0.06, ply(), 0.058, small.price, 0.1); big.room.edge = [(0.195, 0.07, 0.0), (-0.195, 0.07, 90.0), (-0.195, -0.07, 180.0), (0.195, -0.07, 270.0)].into_iter().flat_map(|(x, y, a)| round(x, y, 0.02, a, a + 90.0, 18)).collect(); big.room.out = vec![round(0.075, 0.0, 0.02, 0.0, 353.0, 53).collect()];
    let (s, b) = (per(&small), per(&big)); println!("{:.1} millionths of a second a try with {} struts ({} tries), {:.1} with {} ({} tries)", s.0, s.2, s.1, b.0, b.2, b.1); assert!(b.2 >= 23, "{} struts", b.2); assert!(b.0 < 4.0 * s.0, "{:.1} and {:.1}", b.0, s.0);
}
