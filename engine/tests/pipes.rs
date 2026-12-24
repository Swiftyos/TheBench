//! Pipe networks against textbook loops, sums that come out exact, and nets where something is cut off.
use engine::{abi::{oops_at, oops_len, out}, pipes::*};
mod common; use common::known;

const FT: f64 = 0.3048; const CFS: f64 = 0.028316846592; const G: f64 = 9.80665;
fn tank(level: f64) -> Spot { Spot { z: 0.0, level: Some(level), draw: 0.0 } }
fn spot(draw: f64) -> Spot { Spot { z: 0.0, level: None, draw } }
fn at(z: f64) -> Spot { Spot { z, level: None, draw: 0.0 } }
fn join(a: usize, b: usize, kind: Kind) -> Join { Join { a, b, kind, one_way: false } }
fn law(a: usize, b: usize, k: f64) -> Join { join(a, b, Kind::Law { k, n: 2.0 }) }
fn pipe(a: usize, b: usize, mm: f64, long: f64, rough: f64) -> Join { join(a, b, Kind::Pipe { d: mm / 1000.0, long, rough: rough / 1000.0, k: 0.0 }) }
fn water(spots: Vec<Spot>, joins: Vec<Join>) -> Net { Net { spots, joins, nu: 1.0034e-6, g: G } }
fn run(net: &Net) -> Flows { let f = net.solve().unwrap(); let most = f.flow.iter().fold(0.0f64, |a, q| a.max(q.abs())); assert!(f.spill <= 1e-9 * most + 1e-15, "spills {}", f.spill); assert!(f.gap < 1e-9 * (1.0 + f.head.iter().fold(0.0f64, |a, h| a.max(h.abs()))), "gap {}", f.gap); f }

/// Two loops whose flows come out as thirds.
#[test] fn two_loops_that_come_out_exact() {
    let f = run(&water(vec![tank(100.0), spot(0.0), spot(0.0), spot(10.0)], vec![law(0, 1, 1.0), law(0, 2, 5.0), law(1, 2, 1.0), law(1, 3, 5.0), law(2, 3, 1.0)]));
    for (k, (name, want)) in [("1 to 2", 20.0 / 3.0), ("1 to 3", 10.0 / 3.0), ("2 to 3", 10.0 / 3.0), ("2 to 4", 10.0 / 3.0), ("3 to 4", 20.0 / 3.0)].into_iter().enumerate() { known("pipes", &format!("two loops, pipe {name}"), f.flow[k], want, 1e-9, "Wikipedia, Hardy Cross method, worked example (exact)"); }
}
/// Head lost is K' Q² in feet, Q in cubic feet a second. 1.5 goes in at A, 1.0 comes out at C and 0.5 at E.
#[test] fn a_college_handout() {
    let f = run(&water(vec![tank(500.0), spot(0.0), spot(1.0), spot(0.0), spot(0.5)], vec![law(0, 1, 306.0), law(1, 3, 7.7), law(4, 3, 5.7), law(0, 4, 368.0), law(1, 2, 140.0), law(3, 2, 97.0)]));
    for (k, (name, want)) in [("AB", 0.78), ("BD", 0.33), ("ED", 0.22), ("AE", 0.72), ("BC", 0.45), ("DC", 0.55)].into_iter().enumerate() { known("pipes", &format!("two loops, cfs in {name}"), f.flow[k], want, 0.02, "Baran, SUNY Polytechnic CTC 450, Hardy-Cross (two figures)"); }
}
const TEN: [(usize, usize, f64, f64); 10] = [(0, 1, 300.0, 250.0), (1, 2, 200.0, 100.0), (2, 3, 200.0, 125.0), (3, 4, 200.0, 125.0), (4, 0, 200.0, 100.0), (3, 5, 150.0, 100.0), (5, 6, 250.0, 125.0), (6, 4, 150.0, 100.0), (2, 7, 150.0, 100.0), (7, 5, 250.0, 125.0)];
/// Ten pipes in three loops: 80 l/s in at A, 40 out at D, 20 at G and 20 at H. The book goes round its loops three times and stops. Three rounds by hand give its printed flows, and going on until they settle gives ours.
#[test] fn ten_pipes_in_three_loops() {
    let spots = || vec![tank(100.0), spot(0.0), spot(0.0), spot(0.04), spot(0.0), spot(0.0), spot(0.02), spot(0.02)]; let k = [159.7828, 535.9666, 669.9582, 669.9582, 535.9666, 2430.5356, 207.7883, 2430.5356, 2430.5356, 207.7883f64]; let of = "Maurer, Hydraulics and Water Resources, example 4.7";
    let round = |n: usize| { let loops: [&[(usize, f64)]; 3] = [&[(0, 1.0), (1, 1.0), (2, 1.0), (3, 1.0), (4, 1.0)], &[(3, -1.0), (5, 1.0), (6, 1.0), (7, 1.0)], &[(2, -1.0), (8, 1.0), (9, 1.0), (5, -1.0)]]; let mut q = [0.04, 0.04, 0.02, -0.02, -0.04, 0.0, 0.0, -0.02, 0.02, 0.0f64]; for _ in 0..n { let was = q; for l in loops { let (mut a, mut b) = (0.0, 0.0); for &(i, s) in l { a += s * k[i] * was[i] * was[i].abs(); b += 2.0 * k[i] * was[i].abs(); } for &(i, s) in l { q[i] -= s * a / b; } } } q };
    let (three, settled) = (round(3), round(200)); let f = run(&water(spots(), TEN.iter().zip(k).map(|(&(a, b, ..), k)| law(a, b, k)).collect()));
    for (i, want) in [38.3, 38.3, 23.2, -25.8, -41.7, 9.0, 4.1, -15.9, 15.1, -4.9f64].into_iter().enumerate() { known("by hand", &format!("three rounds of Hardy Cross, pipe {}, l/s", i + 1), three[i] * 1000.0, want, 0.051 / want.abs(), of); known("pipes", &format!("the same loops once they settle, pipe {}, l/s", i + 1), f.flow[i] * 1000.0, settled[i] * 1000.0, 1e-9, "Hardy Cross by hand, 200 rounds"); }
    let f = run(&water(spots(), TEN.iter().map(|&(a, b, d, l)| pipe(a, b, d, l, 0.25)).collect()));
    for (i, want) in [38.2, 38.2, 23.0, -25.8, -41.8, 8.8, 4.0, -16.0, 15.2, -4.8f64].into_iter().enumerate() { known("pipes", &format!("three loops, Colebrook's friction, pipe {}, l/s", i + 1), f.flow[i] * 1000.0, want, 0.26 / want.abs(), "Maurer, example 4.7, within the 0.2 l/s of 80 that three rounds leave"); }
}
/// Three lakes and a town where their pipes meet.
#[test] fn three_reservoirs() {
    let f = run(&Net { nu: 1.306e-6, ..water(vec![tank(100.0), tank(85.0), tank(60.0), spot(0.06)], vec![pipe(0, 3, 300.0, 2000.0, 0.5), pipe(1, 3, 250.0, 1500.0, 0.5), pipe(3, 2, 250.0, 3000.0, 0.5)]) });
    for (k, (name, want)) in [("out of the high one", 0.1023), ("out of the middle one", 0.0200), ("into the low one", 0.0622)].into_iter().enumerate() { known("pipes", &format!("three lakes, m³/s {name}"), f.flow[k], want, 0.01, "Larock, Jeppson and Watters, Hydraulics of Pipeline Systems, example 2.7"); }
}
#[test] fn two_pipes_side_by_side() {
    let f = run(&Net { nu: 0.294e-6, ..water(vec![tank(100.0), spot(0.5)], vec![pipe(0, 1, 200.0, 400.0, 0.025), pipe(0, 1, 300.0, 600.0, 0.025)]) }); // Water at 100 °C.
    known("pipes", "side by side, m³/s in the 0.2 m one", f.flow[0], 0.15, 0.03, "Maurer, Hydraulics and Water Resources, example 4.6 (two figures)"); known("pipes", "side by side, m³/s in the 0.3 m one", f.flow[1], 0.35, 0.03, "Maurer, Hydraulics and Water Resources, example 4.6 (two figures)"); known("pipes", "side by side, m lost", 100.0 - f.head[1], 30.0, 0.02, "Maurer, Hydraulics and Water Resources, example 4.6");
}
/// Where the pump's curve meets what the pipe asks: 82.5 − 0.201 Q² against 30 + 0.160 Q², in feet and cubic feet a second.
#[test] fn a_pump_meets_its_pipe() {
    let f = run(&water(vec![tank(0.0), spot(0.0), tank(30.0)], vec![join(0, 1, Kind::Pump { h0: 82.5, r: 0.201, n: 2.0 }), law(1, 2, 0.160)]));
    known("pipes", "pump and pipe, ft³/s", f.flow[0], 12.051, 1e-3, "Maurer, Hydraulics and Water Resources, example 7.3"); known("pipes", "pump and pipe, ft of head", f.head[1], 53.285, 1e-3, "Maurer, Hydraulics and Water Resources, example 7.3"); known("pipes", "pump and pipe, exact", f.flow[0], (52.5f64 / 0.361).sqrt(), 1e-9, "exact: 82.5 − 30 over 0.201 + 0.160, square root");
}
/// The example everybody who learns EPANET runs first, at its first moment: a lake, a pump, a tank and twelve pipes in four loops. Hazen and Williams's friction, C 100.
#[test] fn the_example_epanet_comes_with() {
    let hw = |a, b, long: f64, inch: f64| join(a, b, Kind::Law { k: 4.727 * 100f64.powf(-1.852) * (inch / 12.0).powf(-4.871) * long, n: 1.852 }); let gpm = 1.0 / 448.831; let d = |x: f64| spot(x * gpm);
    // 9 the lake, 10, 11, 12, 13, 21, 22, 23, 31, 32, and 2 the tank.
    let spots = vec![tank(800.0), d(0.0), d(150.0), d(150.0), d(100.0), d(150.0), d(200.0), d(150.0), d(100.0), d(100.0), tank(970.0)]; let one = Kind::Pump { h0: 4.0 / 3.0 * 250.0, r: 250.0 / 3.0 / (1500.0 * gpm).powi(2), n: 2.0 };
    let f = run(&water(spots, vec![join(0, 1, one), hw(1, 2, 10530.0, 18.0), hw(2, 3, 5280.0, 14.0), hw(3, 4, 5280.0, 10.0), hw(5, 6, 5280.0, 10.0), hw(6, 7, 5280.0, 12.0), hw(8, 9, 5280.0, 6.0), hw(10, 3, 200.0, 18.0), hw(2, 5, 5280.0, 10.0), hw(3, 6, 5280.0, 12.0), hw(4, 7, 5280.0, 8.0), hw(5, 8, 5280.0, 8.0), hw(6, 9, 5280.0, 6.0)]));
    let of = "EPANET's own answer for its Net1.inp at 0:00, as printed at dhi.github.io/mikeio1d"; let ls = CFS * 1000.0;
    for (k, (name, want)) in [("9, the pump", 117.737534), ("10", 117.737534), ("11", 77.866478), ("12", 8.159774), ("21", 12.060229), ("22", 7.612776), ("31", 2.574746), ("110, into the tank", 48.338314), ("111", 30.407526), ("112", 11.904859), ("113", 1.850754), ("121", 8.883767), ("122", 3.734274)].into_iter().enumerate() { known("pipes", &format!("EPANET's first example, l/s in {name}"), if k == 7 { -f.flow[k] } else { f.flow[k] } * ls, want, 2e-3, of); }
    for (k, want) in [(1, 306.125), (2, 300.298187), (3, 295.677277)] { known("pipes", &format!("EPANET's first example, m of head at {}", k + 9), f.head[k] * FT, want, 1e-4, of); }
}
#[test] fn exact_in_a_row_side_by_side_and_round_a_cube() {
    let row = run(&water(vec![tank(9.0), at(0.0), at(0.0), tank(0.0)], vec![law(0, 1, 2.0), law(1, 2, 3.0), law(2, 3, 4.0)])); known("pipes", "in a row", row.flow[0], 1.0, 1e-9, "exact: losses add up, √(9 / (2 + 3 + 4))");
    let side = run(&water(vec![tank(4.0), tank(0.0)], vec![law(0, 1, 1.0), law(0, 1, 4.0), law(0, 1, 16.0)])); for (k, want) in [2.0, 1.0, 0.5].into_iter().enumerate() { known("pipes", &format!("side by side, pipe {}", k + 1), side.flow[k], want, 1e-9, "exact: each loses the same, √(4 / k)"); }
    let same = run(&water(vec![tank(5.0), spot(0.012)], (0..4).map(|_| pipe(0, 1, 50.0, 40.0, 0.05)).collect())); for q in &same.flow { known("pipes", "four alike, each a quarter", *q, 0.003, 1e-9, "exact"); }
    // Twelve thin pipes along the edges of a cube, slow enough that each loses as much as it carries: corner to corner they're worth five sixths of one.
    let (d, long, nu) = (0.01, 1.0, 1e-4); let mut j = vec![]; for a in 0..8usize { for bit in [1, 2, 4] { if a & bit == 0 { j.push(pipe(a, a | bit, d * 1000.0, long, 0.0)); } } }
    let mut s = vec![at(0.0); 8]; s[0] = tank(0.5); s[7] = tank(0.0); let f = run(&Net { nu, ..water(s, j) }); let through: f64 = f.flow.iter().take(3).sum(); let one = std::f64::consts::PI * G * d.powi(4) / (128.0 * nu * long); known("pipes", "a cube of slow pipes, corner to corner", 0.5 / through * one, 5.0 / 6.0, 1e-9, "exact: the cube of twelve equal resistors, 5/6");
}
/// Colebrook's equation solved by halving the gap, outside the engine, and how fast its answer changes found by nudging. In layers it's 64/Re, and from 2,300 to 4,000 a straight line joins the two.
#[test] fn friction_by_itself() {
    let of = "Colebrook's equation, solved by halving"; for (re, rel, want, slope) in [(5e3, 0.0, 0.037392727578, -0.0107546619), (1e5, 1e-4, 0.0185138660775, -0.00346021794), (1e5, 0.01, 0.0385035435273, -5.88579694e-4), (2e6, 1e-3, 0.0197916084211, -1.53948424e-4), (1e8, 1e-6, 0.00643255651969, -4.63582436e-4), (1000.0, 0.01, 0.064, -0.064), (3000.0, 0.002, 0.0336174858402, 0.0248202809)] {
        let (f, s) = rub(re, rel); known("pipes", &format!("friction at Re {re}, roughness {rel}"), f, want, 1e-8, of); known("pipes", &format!("how it changes at Re {re}, roughness {rel}"), s, slope, 1e-6, "the same, nudged"); }
    for edge in [2300.0f64, 4000.0] { let (a, b) = (rub(edge * (1.0 - 1e-12), 0.001).0, rub(edge * (1.0 + 1e-12), 0.001).0); assert!((a - b).abs() < 1e-10, "it jumps at {edge}: {a} and {b}"); }
}
/// Pipes with bends and taps in them, and the kind of dripper that keeps its flow, against sums done outside the engine.
#[test] fn fittings_and_steady_drippers() {
    let one = |d: f64, long: f64, rough: f64, k: f64, up: f64| run(&water(vec![tank(up), tank(0.0)], vec![join(0, 1, Kind::Pipe { d, long, rough, k })])).flow[0];
    known("pipes", "30 m of 25 mm with 12 in fittings, 3 m of head, m³/s", one(0.025, 30.0, 5e-5, 12.0, 3.0), 5.552102383734513e-4, 1e-8, "Colebrook and Darcy, solved by halving"); known("pipes", "a slow one with 500 in fittings, 10 mm of head, m³/s", one(0.02, 1.0, 0.0, 500.0, 0.01), 6.171914153799797e-6, 1e-8, "64/Re and Darcy, solved by halving");
    let drip = |up: f64| run(&water(vec![tank(up)], vec![Join { a: 0, b: 0, one_way: false, kind: Kind::Drip { c: 2.0, x: 0.0, least: 5.0 } }])).flow[0]; for (up, want) in [(10.0, 2.01), (5.0, 2.0), (3.0, 2.0 * 0.6f64.sqrt())] { known("pipes", &format!("one that keeps its flow of 2 once it has 5 m, with {up} m"), drip(up), want, 1e-9, "exact: 1% more for each 10 m past what it needs, and the root of its share below that"); }
}
/// Nets that go round in circles if every wrong valve is turned at once, and if only the first one is.
#[test] fn valves_that_go_round_in_circles() {
    let way = |a, b, kind| Join { a, b, kind, one_way: true }; let pump = |h0, r, n| Kind::Pump { h0, r, n }; let of = "Colebrook and Darcy, solved by halving";
    // A pump lifts from a tank 13.3 m up to one 15.7 m up, past a dripper too high to drip, and a pump with nothing to pump.
    let f = run(&water(vec![tank(13.3), tank(15.7), tank(2.0), at(4.5), at(-2.5), at(4.7), at(9.9)], vec![way(3, 1, Kind::Pipe { d: 0.0093, long: 12.0, rough: 1e-5, k: 6.8 }), way(4, 3, pump(18.0, 2e8, 2.35)), way(4, 5, Kind::Pipe { d: 0.168, long: 12.0, rough: 1e-5, k: 9.7 }), way(5, 1, Kind::Drip { c: 8.8e-6, x: 0.4, least: 5.0 }), way(0, 4, Kind::Pipe { d: 0.0085, long: 70.0, rough: 1e-5, k: 5.7 }), way(6, 5, Kind::Pipe { d: 0.19, long: 740.0, rough: 1e-5, k: 3.7 }), way(6, 2, pump(28.2, 1.3e7, 1.8))]));
    for k in [0, 1, 4] { known("pipes", &format!("a pump between two tanks, l/min in join {k}"), f.flow[k] * 6e4, 3.312500275191872, 1e-8, of); } for k in [2, 3, 5, 6] { assert_eq!(f.flow[k], 0.0, "join {k}"); } assert_eq!(f.state[3], State::Dry);
    // Two pumps with nothing to pump, off one tank. Nothing flows.
    let f = water(vec![tank(7.1), at(13.4), at(8.2), at(0.35), at(10.2)], vec![way(0, 4, Kind::Pipe { d: 0.007, long: 1.2, rough: 1e-5, k: 7.0 }), way(3, 1, Kind::Drip { c: 1.8e-7, x: 0.8, least: 5.0 }), way(1, 2, pump(17.7, 8.9e8, 2.5)), way(3, 4, pump(43.4, 4.5e6, 2.4)), way(0, 2, Kind::Pipe { d: 0.074, long: 39.0, rough: 1e-5, k: 0.8 }), way(3, 2, Kind::Law { k: 29000.0, n: 1.9 }), way(1, 4, Kind::Law { k: 326000.0, n: 1.26 })]).solve().unwrap(); assert!(f.flow.iter().all(|q| *q == 0.0), "{:?}", f.flow);
}
/// It takes few turns, because each one uses how steeply every pipe's loss climbs. A slope that's wrong still gets there, but slowly.
#[test] fn settles_in_a_few_turns() {
    let grid = |rough: f64| { let w = 12usize; let mut j = vec![]; for y in 0..w { for x in 0..w { let i = y * w + x; if x > 0 { j.push(join(i - 1, i, Kind::Pipe { d: 0.02 + 0.002 * ((i * 7) % 11) as f64, long: 10.0, rough, k: (i % 5) as f64 })); } if y > 0 { j.push(pipe(i - w, i, 20.0 + 2.0 * ((i * 5) % 13) as f64, 10.0, 0.05)); } } } let mut s = vec![spot(2e-5); w * w]; s[0] = tank(40.0); s[w * w - 1] = tank(30.0); run(&water(s, j)).turns }; let (a, b) = (grid(5e-5), grid(0.0)); println!("{a} and {b} turns"); assert!(a <= 9 && b <= 9, "{a} and {b} turns");
}
#[test] fn sends_back_what_cannot_be() {
    let two = |s: Spot, k: Kind| water(vec![tank(1.0), s], vec![join(0, 1, k)]).solve(); let p = |d, long, rough, k| Kind::Pipe { d, long, rough, k }; assert!(two(at(0.0), p(0.02, 1.0, 0.0, 0.0)).is_ok());
    for k in [p(0.0, 1.0, 0.0, 0.0), p(0.02, 0.0, 0.0, 0.0), p(0.02, 1.0, -1e-6, 0.0), p(0.02, 1.0, 0.02, 0.0), p(0.02, 1.0, 0.0, -1.0), p(f64::NAN, 1.0, 0.0, 0.0), p(f64::INFINITY, 1.0, 0.0, 0.0), Kind::Law { k: 0.0, n: 2.0 }, Kind::Law { k: 1.0, n: 0.9 }, Kind::Pump { h0: 0.0, r: 1.0, n: 2.0 }, Kind::Pump { h0: 5.0, r: 1.0, n: 0.9 }, Kind::Drip { c: 0.0, x: 0.5, least: 0.0 }, Kind::Drip { c: 1.0, x: 1.05, least: 0.0 }, Kind::Drip { c: 1.0, x: -0.1, least: 5.0 }, Kind::Drip { c: 1.0, x: 0.0, least: 0.0 }] { let e = two(at(0.0), k).unwrap_err(); assert!(e.contains("join 0 has a size that can't be"), "{k:?}: {e}"); }
    for s in [Spot { z: f64::NAN, level: None, draw: 0.0 }, Spot { z: 0.0, level: None, draw: f64::INFINITY }, Spot { z: 0.0, level: Some(f64::NAN), draw: 0.0 }] { assert!(two(s, p(0.02, 1.0, 0.0, 0.0)).unwrap_err().contains("place 1 has a number that isn't one")); } for (nu, g) in [(0.0, G), (1e-6, 0.0)] { assert!(Net { nu, g, ..water(vec![tank(1.0), at(0.0)], vec![]) }.solve().unwrap_err().contains("how thick")); }
    assert!(water(vec![tank(1.0), at(0.0)], vec![pipe(1, 1, 20.0, 1.0, 0.0)]).solve().unwrap_err().contains("back to itself"));
}
/// The same net put in as a list of numbers, the way the page does it, has to come back the same.
#[test] fn the_list_the_page_sends() {
    let (s, j) = (vec![Spot { z: 1.0, level: Some(9.0), draw: 0.0 }, Spot { z: 0.5, level: None, draw: 1e-4 }, at(0.2), spot(2e-4)], vec![Join { one_way: true, ..join(0, 1, Kind::Pipe { d: 0.02, long: 11.0, rough: 1e-5, k: 2.5 }) }, join(1, 2, Kind::Law { k: 3e6, n: 1.9 }), join(1, 3, Kind::Pump { h0: 5.0, r: 4e7, n: 2.1 }), Join { a: 2, b: 0, one_way: true, kind: Kind::Drip { c: 2e-5, x: 0.0, least: 9.0 } }, join(2, 3, Kind::Shut), Join { one_way: true, ..join(1, 0, Kind::Pipe { d: 0.02, long: 9.0, rough: 1e-5, k: 0.0 }) }, join(2, 1, Kind::Pipe { d: 0.01, long: 9.0, rough: 1e-5, k: 0.0 })]); let want = run(&water(s.clone(), j.clone()));
    let mut t = vec![1.0034e-6, G, 4.0, 7.0]; for s in &s { t.extend([s.z, s.level.is_some() as u8 as f64, s.level.unwrap_or(s.draw)]); } for j in &j { let (kind, v) = match j.kind { Kind::Pipe { d, long, rough, k } => (0.0, [d, long, rough, k]), Kind::Law { k, n } => (1.0, [k, n, 0.0, 0.0]), Kind::Pump { h0, r, n } => (2.0, [h0, r, n, 0.0]), Kind::Drip { c, x, least } => (3.0, [c, x, least, 0.0]), Kind::Shut => (4.0, [0.0; 4]) }; t.extend([kind, j.a as f64, j.b as f64, j.one_way as u8 as f64]); t.extend(v); }
    let go = |t: &[f64]| { let n = pipes_run(t.as_ptr(), t.len()); if n == 0 { Err(unsafe { String::from_utf8_lossy(std::slice::from_raw_parts(oops_at(), oops_len())).into_owned() }) } else { Ok(unsafe { std::slice::from_raw_parts(out(), n) }.to_vec()) } }; let o = go(&t).unwrap(); assert_eq!(o.len(), 3 + 2 * 4 + 2 * 7); assert_eq!(&o[..3], &[want.turns as f64, want.spill, want.gap]);
    for k in 0..4 { assert_eq!(o[3 + 2 * k], want.head[k]); assert_eq!(o[4 + 2 * k], want.fed[k] as u8 as f64); } for k in 0..7 { assert_eq!(o[11 + 2 * k], want.flow[k]); assert_eq!(o[12 + 2 * k], want.state[k] as u8 as f64); } assert_eq!(want.state, [State::Runs, State::Runs, State::Runs, State::Runs, State::Off, State::Held, State::Runs]); assert!(want.flow[6] < 0.0 && want.flow[3] < 2e-5);
    assert!(go(&t[..t.len() - 1]).unwrap_err().contains("cut short")); assert!(go(&t[..3]).unwrap_err().contains("cut short")); for (at, much) in [(2, 20001.0), (3, 40001.0)] { let mut t = t.clone(); t[at] = much; assert!(go(&t).unwrap_err().contains("more pipes than it takes")); }
}
#[test] fn says_what_is_cut_off() {
    // A shut valve, with a garden behind it that wants water.
    let f = run(&water(vec![tank(20.0), at(0.0), at(0.0), spot(1e-4)], vec![pipe(0, 1, 20.0, 10.0, 0.0), join(1, 2, Kind::Shut), pipe(2, 3, 20.0, 10.0, 0.0)])); assert_eq!(f.fed, [true, true, false, false]); assert_eq!(f.state, [State::Runs, State::Off, State::Cut]); assert_eq!(f.flow, [0.0; 3]);
    // A one-way valve holds back a tank that's higher, and lets a lower one through once it's turned round.
    let two = |a, b| run(&water(vec![tank(5.0), at(0.0), tank(8.0)], vec![Join { one_way: true, ..pipe(a, b, 25.0, 10.0, 0.0) }, pipe(1, 2, 25.0, 10.0, 0.0)])); let shut = two(0, 1); assert_eq!(shut.state[0], State::Held); assert_eq!(shut.flow[0], 0.0); assert!(shut.flow[1].abs() < 1e-12); assert!((shut.head[1] - 8.0).abs() < 1e-9); let open = two(1, 0); assert_eq!(open.state[0], State::Runs); assert!(open.flow[0] > 1e-4);
    // A pump that makes 6 m can't fill a tank 10 m up, and what's past it only sees that tank.
    let lift = |up: f64| run(&water(vec![tank(0.0), at(0.0), tank(up)], vec![join(0, 1, Kind::Pump { h0: 6.0, r: 6.0 / 1e-6, n: 2.0 }), pipe(1, 2, 25.0, 12.0, 0.0)])); let no = lift(10.0); assert_eq!(no.state[0], State::Beaten); assert!(no.flow.iter().all(|q| q.abs() < 1e-12)); let yes = lift(4.0); assert_eq!(yes.state[0], State::Runs); assert!(yes.flow[0] > 3e-4 && yes.flow[0] < 6e-4);
    // Fed only through a valve that points away from it: cut off, not sucked dry.
    let away = run(&water(vec![tank(5.0), at(0.0), at(0.0)], vec![Join { one_way: true, ..pipe(1, 0, 25.0, 10.0, 0.0) }, pipe(1, 2, 25.0, 10.0, 0.0)])); assert!(away.flow.iter().all(|q| q.abs() < 1e-12));
    assert!(water(vec![at(0.0), spot(1.0)], vec![pipe(0, 1, 20.0, 1.0, 0.0)]).solve().unwrap_err().contains("nothing feeds it")); assert!(water(vec![tank(1.0), at(0.0)], vec![pipe(0, 7, 20.0, 1.0, 0.0)]).solve().unwrap_err().contains("isn't there")); assert!(water(vec![tank(1.0), at(0.0)], vec![pipe(0, 1, -20.0, 1.0, 0.0)]).solve().unwrap_err().contains("can't be"));
}
#[test] fn drippers_and_nozzles() {
    let drip = |a, c, x, least| Join { a, b: 0, one_way: false, kind: Kind::Drip { c, x, least } }; let lph = 1.0 / 3.6e6;
    // Straight off a tank, 10 m up: c × 10^x.
    let f = run(&water(vec![tank(10.0)], vec![drip(0, 2.0 * lph, 0.5, 0.0), drip(0, 2.0 * lph, 0.0, 5.0)])); known("pipes", "a dripper 10 m down, l/h", f.flow[0] / lph, 2.0 * 10f64.sqrt(), 1e-9, "exact: flow is c × √head"); known("pipes", "one that keeps its flow, l/h", f.flow[1] / lph, 2.0, 0.01, "exact, less the 1% it gains for each 10 m");
    // Up a slope, those above the water get none.
    let mut s = vec![tank(3.0)]; let mut j = vec![]; for k in 0..10 { s.push(at(k as f64 * 0.5)); j.push(pipe(k, k + 1, 13.0, 2.0, 0.0)); } for k in 1..=10 { j.push(drip(k, 2.0 * lph, 0.5, 0.0)); } let f = run(&water(s, j)); for k in 1..=10 { let wet = f.flow[9 + k] > 0.0; assert_eq!(wet, k <= 6, "dripper {k}"); assert_eq!(f.state[9 + k], if wet { State::Runs } else { State::Dry }); }
}
/// A big net of made-up pipes: what goes in has to come out at every place, and every loop has to add up.
#[test] fn thousands_of_pipes_add_up() {
    let mut seed = 7u64; let mut dice = || { seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); (seed >> 33) as f64 / (1u64 << 31) as f64 }; let (w, h) = (40usize, 40usize); let mut s = vec![]; let mut j = vec![];
    for y in 0..h { for x in 0..w { s.push(Spot { z: 5.0 * dice(), level: None, draw: if dice() < 0.3 { 2e-4 * dice() } else { 0.0 } }); let i = y * w + x; if x > 0 { j.push(Join { one_way: dice() < 0.1, ..pipe(i - 1, i, 20.0 + 180.0 * dice(), 5.0 + 95.0 * dice(), 0.05) }); } if y > 0 { j.push(pipe(i - w, i, 20.0 + 180.0 * dice(), 5.0 + 95.0 * dice(), 0.05)); } if dice() < 0.2 { j.push(Join { a: i, b: 0, one_way: false, kind: Kind::Drip { c: 1e-5 * dice() + 1e-7, x: 0.5, least: 0.0 } }); } } }
    s[0] = tank(40.0); s[w * h - 1] = tank(35.0); s[w - 1] = tank(3.0); let net = water(s, j); let t = std::time::Instant::now(); let f = run(&net); println!("{} joins: {} turns, {:.1} ms, spill {:.1e} m³/s, gap {:.1e} m, {} held back", net.joins.len(), f.turns, t.elapsed().as_secs_f64() * 1000.0, f.spill, f.gap, f.state.iter().filter(|s| **s == State::Held).count());
}
/// Hundreds of small nets of every kind of part, thrown together anyhow. Each has to settle, add up, and have every valve on the right side of open.
#[test] fn anything_joined_anyhow_settles() {
    let mut seed = 11u64; let mut dice = || { seed = seed.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407); (seed >> 33) as f64 / (1u64 << 31) as f64 }; let (mut held, mut beaten, mut cut, mut dry, mut most) = (0, 0, 0, 0, 0);
    let nets = if std::env::var("MANY").is_ok() { 200_000 } else { 2_000 }; for go in 0..nets {
        let n = 2 + (dice() * 11.0) as usize; let s: Vec<Spot> = (0..n).map(|i| Spot { z: 20.0 * dice() - 5.0, level: (i == 0 || dice() < 0.15).then(|| 40.0 * dice()), draw: if dice() < 0.3 { 10f64.powf(-6.0 + 3.0 * dice()) } else { 0.0 } }).collect(); let some = |x: f64| ((x * n as f64) as usize).min(n - 1);
        let j: Vec<Join> = (0..n + (dice() * n as f64) as usize).map(|_| { let a = some(dice()); let b = (a + 1 + some(dice()).min(n - 2)) % n; let kind = match (dice() * 12.0) as usize { 0 => Kind::Pump { h0: 5.0 + 45.0 * dice(), r: 10f64.powf(3.0 + 6.0 * dice()), n: 1.0 + 1.5 * dice() }, 1 | 2 => Kind::Drip { c: 10f64.powf(-7.0 + 3.0 * dice()), x: if dice() < 0.3 { 0.0 } else { 0.3 + 0.7 * dice() }, least: 5.0 }, 3 => Kind::Law { k: 10f64.powf(2.0 + 8.0 * dice()), n: 1.0 + dice() }, 4 => Kind::Shut, _ => Kind::Pipe { d: 10f64.powf(-2.3 + 1.6 * dice()), long: 10f64.powf(3.0 * dice()), rough: 1e-5, k: 10.0 * dice() } }; Join { a, b, kind, one_way: dice() < 0.2 } }).collect();
        let net = water(s, j); let f = net.solve().unwrap_or_else(|e| panic!("net {go}: {e}\n{net:?}")); let big = f.flow.iter().fold(1e-9f64, |a, q| a.max(q.abs())); let tall = f.head.iter().fold(1.0f64, |a, h| a.max(h.abs())); most = most.max(f.turns); if tall > 1000.0 { continue; } // Asked for far more than its pipes could ever pass. It settles, which is all that matters.
        assert!(f.spill <= 1e-5 * big + 1e-9, "net {go} spills {:.1e} of {big:.1e}\n{net:?}", f.spill); assert!(f.gap <= 1e-6 * tall + 1e-3, "net {go} has a gap of {:.1e}\n{net:?}", f.gap);
        for (k, j) in net.joins.iter().enumerate() { let q = f.flow[k]; if j.one_way || matches!(j.kind, Kind::Pump { .. } | Kind::Drip { .. }) { assert!(q >= -1e-8 * big, "net {go}, join {k} runs backwards: {q}"); } match f.state[k] { State::Held => { held += 1; assert!(!f.fed[j.b] || f.head[j.a] - f.head[j.b] < 1e-6 * tall, "net {go}, valve {k} is shut and shouldn't be: {:.1e}", f.head[j.a] - f.head[j.b]); } State::Beaten => { beaten += 1; if let Kind::Pump { h0, .. } = j.kind { assert!(f.head[j.a] + h0 - f.head[j.b] < 1e-6 * tall, "net {go}, pump {k} has given up and shouldn't have: {:.1e}", f.head[j.a] + h0 - f.head[j.b]); } } State::Dry => { dry += 1; let push = f.head[j.a] - net.spots[j.a].z; let c = if let Kind::Drip { c, x, .. } = j.kind { c * push.max(0.0).powf(if x > 0.0 { x } else { 0.5 }) } else { 0.0 }; assert!(c < 1e-6 * big + 1e-8, "net {go}, dripper {k} is called dry with {push:.1e} m behind it, worth {c:.1e} m³/s"); } State::Cut => { cut += 1; assert!(!f.fed[j.a] && q == 0.0); } _ => {} } }
    }
    println!("{nets} nets: {held} valves held, {beaten} pumps beaten, {dry} drippers dry, {cut} joins cut off, at most {most} turns"); assert!(held > 20 && beaten > 20 && cut > 20 && dry > 20);
}
