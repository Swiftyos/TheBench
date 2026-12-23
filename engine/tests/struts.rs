mod common;
use common::known;
use engine::{frame::Case, math::*, struts::*};
const HOLD: [bool; 6] = [true, true, true, false, false, false]; const LOOSE: [bool; 6] = [false; 6];
fn ply() -> Stuff { Stuff { e: 9e9, g: 0.6e9, rho: 600.0, ok: 12e6 } }
fn ask(at: Vec<V3>, held: Vec<[bool; 6]>, f: Vec<(usize, V3)>) -> Ask { Ask { at, held, cases: vec![Case { loads: f.into_iter().map(|(i, f)| (i, f, V3::ZERO)).collect(), felt: V3::ZERO }], still: vec![], cut: Cut::Pin, lo: 1e-9, hi: 1.0, sold: vec![], stuff: Stuff { ok: 1.0, ..ply() }, price: Price { kg: 1.0, ..Default::default() }, steady: 1.5, room: Room::default(), ground: None, web: 0.0 } }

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
