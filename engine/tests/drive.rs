//! Belts, screws, cords, pins, counting motors and the force on every joint, against sums done on paper.
mod common; use common::known; use engine::{math::*, motion::*};
const BY_HAND: &str = "Sum on paper";
fn slide(s: &mut Sim, parent: i32, axis: V3, at: V3, kg: f64) -> usize { s.add(Body::new(parent, Kind::Slide, axis, at, kg, V3::ZERO, M3::diag(1e-4, 1e-4, 1e-4))) }
fn wheel(s: &mut Sim, parent: i32, axis: V3, at: V3, kg: f64, spin: f64) -> usize { s.add(Body::new(parent, Kind::Hinge, axis, at, kg, V3::ZERO, M3::diag(spin, spin, spin))) }
fn still() -> Sim { let mut s = Sim::new(); s.env.ground = false; s }
fn drive(of: Vec<(usize, f64)>, k: f64, c: f64, slack: f64, max: f64, tooth: f64) -> Drive { Drive { of, at: 0.0, k, c, slack, max, tooth, force: 0.0, slips: 0.0 } }
fn cord(at: Vec<(i32, V3)>, len: f64, k: f64, c: f64) -> Cord { Cord { at, len, k, c, both: false, pin: None, on: true, pull: 0.0, long: 0.0 } }
fn run(s: &mut Sim, dt: f64, secs: f64) { for _ in 0..(secs / dt).round() as usize { s.step(dt); } }

#[test] fn a_motor_pulls_a_carriage_along_by_its_belt() {
    // A motor's rotor and its pulley, 6.366 mm to the middle of the belt (20 teeth of 2 mm), and a 0.5 kg carriage.
    let r = 0.04 / std::f64::consts::TAU; let (j, m, t) = (6e-6, 0.5, 0.05); let mut s = still(); let w = wheel(&mut s, -1, V3::Y, V3::ZERO, 0.1, j); let c = slide(&mut s, -1, V3::X, V3::ZERO, m); let k = s.motor(w, 0, 0.0, 0.0, 1.0, 0.0); s.motors[k].target = t; s.drives.push(drive(vec![(c, 1.0), (w, -r)], 0.0, 0.0, 0.0, 0.0, 0.0));
    run(&mut s, 1e-4, 0.1); let a = (t / r) / (m + j / (r * r)); known("Motion", "Motor pulling a carriage by its belt", s.v[s.bodies[c].vi], a * 0.1, 1e-3, BY_HAND); known("Motion", "Belt pull while it speeds up", s.drives[0].force.abs(), m * a, 1e-3, BY_HAND); assert!((s.q[s.bodies[c].qi] - r * s.q[s.bodies[w].qi]).abs() < 1e-7);
}
#[test] fn a_stretchy_belt_rings_at_its_own_note() {
    let (m1, m2, k) = (0.4, 1.0, 2.0e5); let mut s = still(); let a = slide(&mut s, -1, V3::X, V3::ZERO, m1); let b = slide(&mut s, -1, V3::X, V3::ZERO, m2); s.drives.push(drive(vec![(a, 1.0), (b, -1.0)], k, 0.0, 0.0, 0.0, 0.0)); let q = s.bodies[a].qi; s.q[q] = 1e-4;
    let dt = 2e-6; let (mut t, mut was, mut ups) = (0.0, 1.0, vec![]); while ups.len() < 11 { s.step(dt); t += dt; let e = s.q[s.bodies[a].qi] - s.q[s.bodies[b].qi]; if was < 0.0 && e >= 0.0 { ups.push(t); } was = e; assert!(t < 0.1); }
    known("Motion", "Two weights on a stretchy belt, how fast they ring", 10.0 / (ups[10] - ups[0]), (k * (1.0 / m1 + 1.0 / m2)).sqrt() / std::f64::consts::TAU, 2e-3, BY_HAND);
}
#[test] fn slack_is_lost_when_it_turns_back() {
    // A screw with 0.2 mm of slack: pushed one way and then the other, the nut is late by just that.
    let lead = 0.008 / std::f64::consts::TAU; let mut s = still(); let w = wheel(&mut s, -1, V3::X, V3::ZERO, 0.1, 1e-5); let c = slide(&mut s, -1, V3::X, V3::ZERO, 0.3); /* Enough rubbing that the nut stops where it's put, and doesn't coast across the slack. */ s.bodies[c].friction = 20.0; let k = s.motor(w, 1, 50.0, 0.5, 5.0, 0.0); s.drives.push(drive(vec![(c, 1.0), (w, -lead)], 0.0, 0.0, 2e-4, 0.0, 0.0));
    s.motors[k].target = 20.0; run(&mut s, 5e-4, 1.0); let there = s.q[s.bodies[c].qi]; s.motors[k].target = 10.0; run(&mut s, 5e-4, 1.0); let back = s.q[s.bodies[c].qi];
    known("Motion", "What 0.2 mm of slack takes off a move back", 10.0 * lead - (there - back), 2e-4, 0.02, BY_HAND);
}
#[test] fn a_screw_holds_a_weight_with_the_turn_the_sum_says() {
    let lead = 0.008; let kg = 2.0; let need = kg * G * lead / std::f64::consts::TAU;
    let falls = |t: f64| { let mut s = still(); let w = wheel(&mut s, -1, V3::Z, V3::ZERO, 0.1, 1e-5); let c = slide(&mut s, -1, V3::Z, V3::ZERO, kg); let k = s.motor(w, 0, 0.0, 0.0, 1.0, 0.0); s.motors[k].target = t; s.drives.push(drive(vec![(c, 1.0), (w, -lead / std::f64::consts::TAU)], 0.0, 0.0, 0.0, 0.0, 0.0)); run(&mut s, 1e-3, 0.2); s.q[s.bodies[c].qi] };
    assert!(falls(need * 0.99) < 0.0 && falls(need * 1.01) > 0.0); assert!(falls(need).abs() < 1e-9);
}
#[test] fn a_belt_pulled_too_hard_jumps_whole_teeth() {
    let r = 0.04 / std::f64::consts::TAU; let go = |pull: f64| { let mut s = still(); let w = wheel(&mut s, -1, V3::Y, V3::ZERO, 0.1, 1e-5); let c = slide(&mut s, -1, V3::X, V3::ZERO, 0.5); let k = s.motor(w, 1, 200.0, 1.0, 50.0, 0.0); s.motors[k].target = 0.0; s.drives.push(drive(vec![(c, 1.0), (w, -r)], 1e5, 20.0, 0.0, 60.0, 0.002)); let n = s.motor(c, 0, 0.0, 0.0, 200.0, 0.0); /* Laid on slowly: dropped on all at once, a load pulls twice as hard. */ for i in 0..500 { s.motors[n].target = pull * i as f64 / 500.0; s.step(2e-4); } s.motors[n].target = 0.0; run(&mut s, 2e-4, 0.4); (s.q[s.bodies[c].qi], s.drives[0].slips) };
    let (x, n) = go(55.0); assert!(x.abs() < 1e-5 && n == 0.0, "{x} {n}"); let (x, n) = go(90.0); assert!(n >= 1.0); known("Motion", "A belt that jumped is out by whole teeth", x, n * 0.002, 1e-2, BY_HAND);
}
#[test] fn one_long_belt_moves_two_ways() {
    // The crossed-belt drive some plotters use: one motor alone moves the pen half as far each way.
    let r = 0.0063; let mut s = still(); let a = wheel(&mut s, -1, V3::Z, V3::ZERO, 0.1, 1e-5); let b = wheel(&mut s, -1, V3::Z, V3::ZERO, 0.1, 1e-5); let y = slide(&mut s, -1, V3::Y, V3::ZERO, 0.5); let x = slide(&mut s, y as i32, V3::X, V3::ZERO, 0.2); let ka = s.motor(a, 1, 60.0, 0.6, 9.0, 0.0); s.motor(b, 1, 60.0, 0.6, 9.0, 0.0);
    s.drives.push(drive(vec![(x, 1.0), (y, 1.0), (a, -r)], 0.0, 0.0, 0.0, 0.0, 0.0)); s.drives.push(drive(vec![(x, 1.0), (y, -1.0), (b, -r)], 0.0, 0.0, 0.0, 0.0, 0.0)); s.motors[ka].target = 10.0; run(&mut s, 5e-4, 2.0);
    known("Motion", "Crossed belts, one motor turning: sideways", s.q[s.bodies[x].qi], 5.0 * r, 1e-3, BY_HAND); known("Motion", "Crossed belts, one motor turning: forwards", s.q[s.bodies[y].qi], 5.0 * r, 1e-3, BY_HAND);
}
#[test] fn a_weight_on_a_cord_swings_in_time() {
    let l = 0.5; let a0: f64 = 1.0; let mut s = still(); let b = s.add(Body::new(-1, Kind::Free, V3::Z, v3(l * a0.sin(), 0.0, -l * a0.cos()), 0.1, V3::ZERO, M3::diag(1e-6, 1e-6, 1e-6))); s.cords.push(cord(vec![(-1, V3::ZERO), (b as i32, V3::ZERO)], l, 0.0, 0.0));
    let dt = 1e-4; let (mut t, mut was, mut ups) = (0.0, 1.0, vec![]); while ups.len() < 4 { s.step(dt); t += dt; let x = s.q[s.bodies[b].qi]; if was < 0.0 && x >= 0.0 { ups.push(t); } was = x; assert!(t < 9.0); }
    // The whole swing, by the arithmetic-geometric mean, exact for any angle.
    let (mut p, mut g) = (1.0, (a0 / 2.0).cos()); for _ in 0..8 { let q = (p + g) / 2.0; g = (p * g as f64).sqrt(); p = q; } known("Motion", "Weight on a cord, time for a swing from 57 degrees", (ups[3] - ups[0]) / 3.0, std::f64::consts::TAU * (l / G).sqrt() / p, 2e-3, "Exact sum by the arithmetic-geometric mean");
}
#[test] fn two_weights_over_a_pulley() {
    let (a, b) = (1.2, 0.8); let mut s = still(); let p = slide(&mut s, -1, V3::Z, v3(-0.1, 0.0, -0.5), a); let q = slide(&mut s, -1, V3::Z, v3(0.1, 0.0, -0.5), b); s.cords.push(cord(vec![(p as i32, V3::ZERO), (-1, v3(-0.1, 0.0, 0.0)), (-1, v3(0.1, 0.0, 0.0)), (q as i32, V3::ZERO)], 1.2, 0.0, 0.0)); run(&mut s, 1e-3, 0.3);
    let g = G * (a - b) / (a + b); known("Motion", "Two weights over a pulley, how fast they speed up", s.v[s.bodies[q].vi], g * 0.3, 2e-3, "Atwood, 1784"); known("Motion", "Pull in the cord between them", s.cords[0].pull, 2.0 * a * b * G / (a + b), 2e-3, "Atwood, 1784");
}
#[test] fn a_doubled_cord_halves_the_pull() {
    // The weight hangs in a loop: 1 kg balances 2.
    let hold = |kg: f64| { let mut s = still(); let w = slide(&mut s, -1, V3::Z, v3(0.0, 0.0, -0.5), 2.0); let p = slide(&mut s, -1, V3::Z, v3(0.2, 0.0, -0.3), kg); s.cords.push(cord(vec![(-1, V3::ZERO), (w as i32, V3::ZERO), (-1, V3::ZERO), (-1, v3(0.2, 0.0, 0.0)), (p as i32, V3::ZERO)], 1.5, 0.0, 0.0)); run(&mut s, 1e-3, 0.2); s.v[s.bodies[w].vi] }; assert!(hold(1.0).abs() < 1e-9, "{}", hold(1.0)); for kg in [0.8, 1.3] { known("Motion", &format!("{kg} kg lifting 2 kg by a doubled cord, speed after 0.2 s"), hold(kg), 0.2 * G * (kg - 1.0) / (1.0 + 2.0 * kg), 2e-3, BY_HAND); }
}
#[test] fn a_rubber_band_stretches_and_a_slack_one_does_nothing() {
    let mut s = still(); let w = slide(&mut s, -1, V3::Z, v3(0.0, 0.0, -0.3), 0.5); s.bodies[w].damping = 3.0; s.cords.push(cord(vec![(-1, V3::ZERO), (w as i32, V3::ZERO)], 0.2, 60.0, 0.0)); run(&mut s, 1e-3, 6.0); known("Motion", "How far a weight stretches a rubber band", -s.q[s.bodies[w].qi] + 0.3 - 0.2, 0.5 * G / 60.0, 1e-3, BY_HAND);
    let mut s = still(); let w = slide(&mut s, -1, V3::Z, V3::ZERO, 0.5); s.cords.push(cord(vec![(-1, V3::ZERO), (w as i32, V3::ZERO)], 0.2, 0.0, 0.0)); run(&mut s, 1e-4, 0.1); known("Motion", "A weight on a slack cord just falls", -s.q[s.bodies[w].qi], 0.5 * G * 0.01, 2e-3, BY_HAND); run(&mut s, 1e-4, 1.0); assert!((s.q[s.bodies[w].qi] + 0.2).abs() < 1e-4, "{}", s.q[s.bodies[w].qi]);
}
#[test] fn a_loop_slides_off_its_pin_at_the_angle_the_rubbing_says() {
    // The pin turns slowly under a steady pull. The loop goes when the pull is within 90 degrees less the angle of friction of the way the pin points.
    for mu in [0.1, 0.25, 0.5f64] { let mut s = still(); let a = wheel(&mut s, -1, V3::Y, V3::ZERO, 1.0, 1e-2); let w = slide(&mut s, -1, V3::Z, v3(0.0, 0.0, -0.5), 0.2); s.bodies[w].damping = 2.0; let m = s.motor(a, 1, 4e3, 40.0, 1e3, 0.0); s.cords.push(Cord { pin: Some((V3::X, mu)), ..cord(vec![(a as i32, V3::ZERO), (w as i32, V3::ZERO)], 0.5, 0.0, 0.0) });
        let mut t = 0.0; while s.cords[0].on && t < 6.0 { s.motors[m].target = t * 0.1; s.step(1e-3); t += 1e-3; } known("Motion", &format!("Loop slips off a pin, rubbing {mu}: how far the pin had tipped"), s.q[s.bodies[a].qi], mu.atan(), 6e-3, BY_HAND); }
}
#[test] fn a_pin_through_an_arm_holds_it_until_its_pulled() {
    // The arm wants to swing down and leans on a pin 300 mm out. The pin comes out along itself, against its own rubbing.
    let arm = |pull: f64| { let mut s = still(); let base = s.add(Body::new(-1, Kind::Fixed, V3::Z, V3::ZERO, 1.0, V3::ZERO, M3::I)); let a = s.add(Body::new(base as i32, Kind::Hinge, V3::Y, V3::ZERO, 0.5, V3::ZERO, M3::diag(0.01, 0.01, 0.01))); let p = s.add(Body::new(base as i32, Kind::Slide, V3::Y, v3(0.3, 0.0, 0.0), 0.02, V3::ZERO, M3::diag(1e-6, 1e-6, 1e-6)));
        s.probes.push(Probe { body: a, p: v3(0.3, 0.0, 0.007), r: 0.004, mu: 0.3, k: 0.0, c: 0.0, load: 0.0 }); s.solids.push(Solid { body: p as i32, form: Form::Rod(0.003, 0.03), p: V3::ZERO, r: M3::turn(V3::X, std::f64::consts::FRAC_PI_2), mu: 0.3, bounce: 0.0, belt: V3::ZERO, tag: 0.0, on: true }); s.meets.push((0, 0, 0)); let m = s.motor(a, 0, 0.0, 0.0, 99.0, 0.0); s.motors[m].target = 12.0; let h = s.motor(p, 0, 0.0, 0.0, 99.0, 0.0); s.motors[h].target = pull; run(&mut s, 5e-4, 0.5); (s.q[s.bodies[a].qi], s.q[s.bodies[p].qi], s.probes[0].load) };
    // 12 N·m at 300 mm is 40 N on the pin, and 0.3 of that to pull it.
    let (q, x, n) = arm(11.0); known("Motion", "What an arm leans on its pin with", n, 40.0, 2e-2, BY_HAND); assert!(q.abs() < 0.02 && x.abs() < 2e-3, "it held: {q} {x}"); let (q, x, _) = arm(13.5); assert!(x > 0.03 && q.abs() > 0.5, "it let go: {q} {x}");
}
#[test] fn what_a_hinge_has_to_carry() {
    // A rod let go from level: at first its hinge carries a quarter of its weight, and as it passes the bottom two and a half times it.
    let (m, l) = (2.0, 0.6); let mut s = still(); s.feel = true; let b = s.add(Body::new(-1, Kind::Hinge, V3::Y, V3::ZERO, m, v3(l / 2.0, 0.0, 0.0), M3::diag(1e-9, m * l * l / 12.0, m * l * l / 12.0))); let dt = 1e-4; s.step(dt); let at = |s: &Sim| s.felt.iter().find(|f| f.kind == 0 && f.body == b).unwrap().f;
    known("Motion", "Rod let go from level: what its hinge carries", at(&s).z, m * G / 4.0, 1e-3, "Meriam and Kraige, Dynamics, plane motion"); let mut most = 0.0f64; while s.q[s.bodies[b].qi] < std::f64::consts::FRAC_PI_2 { s.step(dt); most = most.max(at(&s).z); } known("Motion", "The same rod passing the bottom", most, 2.5 * m * G, 2e-3, "Meriam and Kraige, Dynamics, plane motion");
}
#[test] fn every_push_is_accounted_for() {
    // A box on the floor with an arm that's swinging, a cord to a weight and a motor: nothing is left over at the root, which nothing holds.
    let mut s = Sim::new(); s.feel = true; let b = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, 0.1), 3.0, V3::ZERO, M3::diag(0.02, 0.02, 0.02))); for (x, y) in [(-0.2, -0.1), (0.2, -0.1), (-0.2, 0.1), (0.2, 0.1)] { s.probes.push(Probe { body: b, p: v3(x, y, -0.09), r: 0.01, mu: 0.8, k: 0.0, c: 0.0, load: 0.0 }); }
    let a = s.add(Body::new(b as i32, Kind::Hinge, V3::Y, v3(0.0, 0.0, 0.2), 0.4, v3(0.15, 0.0, 0.0), M3::diag(1e-4, 3e-3, 3e-3))); let c = s.add(Body::new(a as i32, Kind::Slide, V3::X, v3(0.1, 0.0, 0.0), 0.1, V3::ZERO, M3::diag(1e-5, 1e-5, 1e-5))); s.bodies[c].lo = -0.05; s.bodies[c].hi = 0.1; let m = s.motor(a, 0, 0.0, 0.0, 9.0, 0.0); s.motors[m].target = 0.2; let w = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.3, 0.0, 0.1), 0.2, V3::ZERO, M3::diag(1e-5, 1e-5, 1e-5))); s.cords.push(cord(vec![(a as i32, v3(0.3, 0.0, 0.0)), (w as i32, V3::ZERO)], 0.2, 0.0, 0.0));
    let mut most = 0.0f64; let mut scale = 0.0f64; for _ in 0..1500 { s.step(5e-4); for f in s.felt.iter().filter(|f| f.kind == 0) { if f.body == b || f.body == w { most = most.max(f.f.norm()); } else { scale = scale.max(f.f.norm()); } } let up: f64 = s.felt.iter().filter(|f| f.kind == 2 && f.body == b).map(|f| f.f.z).sum(); assert!(up >= -1e-9); } /* A little is left over: the twist of whatever is spinning is taken from the middle of the step, and this reads the start. */ assert!(scale > 1.0 && most < 1e-4 * scale, "{most} of {scale}");
}
#[test] fn a_counting_motor_lags_holds_and_loses_steps() {
    // A common one: 1.8 degrees a step, which is 50 teeth. 0.4 N·m at most.
    let (n, t) = (50.0, 0.4f64); let go = |load: f64, until: f64| { let mut s = still(); let w = wheel(&mut s, -1, V3::Y, V3::ZERO, 0.3, 8e-6); let m = s.motor(w, 3, n, 2e-3, t, 0.0); let l = s.motor(w, 0, 0.0, 0.0, 9.0, 0.0); s.motors[l].target = -load; let dt = 1e-4; let mut k = 0.0; while k < 1.0 { s.motors[m].target = until * k; s.step(dt); k += dt; } run(&mut s, dt, 0.3); s.q[s.bodies[w].qi] };
    known("Motion", "How far a counting motor lags under half its most", -go(0.2, 0.0), 0.5f64.asin() / n, 5e-3, "Hughes and Drury, Electric Motors and Drives, stepping motors"); assert!((go(0.2, 6.0) - (6.0 - 0.5f64.asin() / n)).abs() < 1e-3, "keeps count under a load it can carry");
    let lost = go(0.42, 6.0); assert!(lost < 0.0, "and is dragged backwards by more than it can: {lost}");
    // Knocked, it rings at a note of its own.
    let mut s = still(); let w = wheel(&mut s, -1, V3::Y, V3::ZERO, 0.3, 8e-6); s.motor(w, 3, n, 0.0, t, 0.0); let q = s.bodies[w].qi; s.q[q] = 1e-3; let dt = 1e-6; let (mut c, mut was, mut ups) = (0.0, 1.0, vec![]); while ups.len() < 6 { s.step(dt); c += dt; let x = s.q[q]; if was < 0.0 && x >= 0.0 { ups.push(c); } was = x; assert!(c < 0.1); } known("Motion", "The note a counting motor rings at", 5.0 / (ups[5] - ups[0]), (n * t / 8e-6).sqrt() / std::f64::consts::TAU, 5e-3, "Hughes and Drury, Electric Motors and Drives, stepping motors");
}
