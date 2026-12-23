mod common;
use common::known;
use engine::{math::*, motion::*};
const TAU: f64 = std::f64::consts::TAU;

fn block(s: &mut Sim, at: V3, half: V3, m: f64, mu: f64) -> usize {
    let i = s.add(Body::new(-1, Kind::Free, V3::Z, at, m, V3::ZERO, box_inertia(m, half)));
    let r = half.x.min(half.y).min(half.z) * 0.1; let (x, y, z) = (half.x - r, half.y - r, half.z - r); // rounded corners always know which face they rest on
    for k in 0..8 { let p = v3(if k & 1 == 0 { x } else { -x }, if k & 2 == 0 { y } else { -y }, if k & 4 == 0 { z } else { -z }); s.probes.push(Probe { body: i, p, r, mu, k: 0.0, c: 0.0, load: 0.0 }); }
    s.solids.push(Solid { body: i as i32, form: Form::Box(half), p: V3::ZERO, r: M3::I, mu, bounce: 0.0, belt: V3::ZERO, tag: 0.0, on: true });
    i
}
fn box_inertia(m: f64, h: V3) -> M3 { let k = m / 3.0; M3::diag(k * (h.y * h.y + h.z * h.z), k * (h.x * h.x + h.z * h.z), k * (h.x * h.x + h.y * h.y)) }
/// Gravity tilted by `a` stands in for a slope.
fn tilt(s: &mut Sim, a: f64) { let n = 41; let h = (0..n * n).map(|k| -((k % n) as f64 * 0.5 - 10.0) * a.tan()).collect(); s.field = Some(Field { x0: -10.0, y0: -10.0, dx: 0.5, nx: n, ny: n, h }); }

#[test] fn swinging_rod() {
    let mut s = Sim::new(); s.env.ground = false; let l = 0.8;
    s.add(Body::new(-1, Kind::Hinge, V3::Y, V3::ZERO, 0.5, v3(0.0, 0.0, -l / 2.0), M3::diag(0.5 * l * l / 12.0, 0.5 * l * l / 12.0, 1e-6)));
    s.q[0] = 0.05; let (mut last, mut t0, mut n, mut t1) = (s.q[0], 0.0, 0, 0.0);
    for i in 0..40000 { s.step(0.0005); if last > 0.0 && s.q[0] <= 0.0 { let t = i as f64 * 0.0005; if n == 0 { t0 = t; } else { t1 = t; } n += 1; } last = s.q[0]; }
    known("motion", "swing time of a hanging rod, s", (t1 - t0) / (n - 1) as f64, TAU * (2.0 * l / 3.0 / G).sqrt(), 0.002, "T = 2 pi sqrt(2L/3g)");
}
#[test] fn double_pendulum_keeps_its_energy() {
    let mut s = Sim::new(); s.env.ground = false; let i = M3::diag(0.004, 0.004, 0.0002);
    s.add(Body::new(-1, Kind::Hinge, V3::Y, V3::ZERO, 1.0, v3(0.0, 0.0, -0.2), i));
    s.add(Body::new(0, Kind::Hinge, v3(0.3, 1.0, 0.0), v3(0.0, 0.0, -0.4), 0.7, v3(0.02, 0.0, -0.2), i));
    s.q[0] = 1.2; s.q[1] = -0.8; s.pose(); let e0 = s.energy(); let mut worst: f64 = 0.0;
    for _ in 0..50000 { s.step(0.0001); s.pose(); worst = worst.max((s.energy() - e0).abs()); }
    known("motion", "energy drift of a wild double pendulum after 5 s, J", worst, 0.0, 0.03, "energy is conserved");
}
#[test] fn floating_robot_keeps_its_momentum() {
    let mut s = Sim::new(); s.env.ground = false; s.env.g = 0.0;
    s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.3, -0.2, 1.0), 2.0, v3(0.01, 0.02, -0.03), M3::diag(0.02, 0.03, 0.04)));
    let a = s.add(Body::new(0, Kind::Hinge, V3::Y, v3(0.1, 0.0, 0.05), 0.6, v3(0.0, 0.0, -0.15), M3::diag(0.003, 0.003, 0.0004)));
    s.add(Body::new(a as i32, Kind::Hinge, v3(1.0, 0.4, 0.0), v3(0.0, 0.0, -0.3), 0.4, v3(0.0, 0.05, -0.1), M3::diag(0.002, 0.002, 0.0003)));
    s.add(Body::new(0, Kind::Slide, v3(0.0, 1.0, 0.2), v3(-0.1, 0.0, 0.0), 0.3, v3(0.0, 0.02, 0.0), M3::diag(0.001, 0.001, 0.001)));
    s.v.copy_from_slice(&[0.2, -0.1, 0.3, 1.0, -2.0, 0.5, 3.0, -2.0, 0.2]);
    let m = s.motor(1, 0, 0.0, 0.0, 5.0, 0.0);
    s.pose(); let (p0, l0) = s.momentum();
    for i in 0..20000 { s.motors[m].target = 0.3 * (i as f64 * 0.001).sin(); s.step(0.0001); } s.pose(); let (p1, l1) = s.momentum();
    known("motion", "momentum change of a tumbling robot, % of start", (p1 - p0).norm() / p0.norm() * 100.0, 0.0, 0.3, "momentum is conserved");
    known("motion", "spin change of a tumbling robot, % of start", (l1 - l0).norm() / l0.norm() * 100.0, 0.0, 0.6, "angular momentum is conserved");
}
#[test] fn block_on_a_slope() {
    let mu: f64 = 0.5; let run = |deg: f64| { let mut s = Sim::new(); s.env.mu = 0.8; let a = deg.to_radians(); tilt(&mut s, a); let i = block(&mut s, V3::ZERO, v3(0.1, 0.1, 0.05), 1.0, mu); let r = M3::turn(V3::Y, a); let q = Quat::of(r); s.q[3] = q.w; s.q[4] = q.x; s.q[5] = q.y; s.q[6] = q.z; let up = r * V3::Z * 0.0505; s.q[0] = up.x; s.q[2] = up.z; for _ in 0..200 { s.step(0.002); } s.pose(); let v0 = s.bodies[i].vp.norm(); for _ in 0..200 { s.step(0.002); } s.pose(); (s.bodies[i].vp.norm() - v0) / 0.4 };
    let hold = mu.atan().to_degrees();
    known("motion", "block just under the slip angle stays put, m/s2", run(hold - 1.5), 0.0, 0.01, "slips at atan(mu)");
    let a = 35f64.to_radians(); known("motion", "block sliding down 35 degrees, m/s2", run(35.0), G * (a.sin() - mu * a.cos()), 0.02, "a = g(sin a - mu cos a)");
}
#[test] fn wheel_rolling_downhill() {
    let mut s = Sim::new(); let a = 8f64.to_radians(); tilt(&mut s, a); let (m, r) = (0.4, 0.05); let i = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, r / a.cos()), m, V3::ZERO, M3::diag(m * r * r / 4.0, m * r * r / 2.0, m * r * r / 4.0)));
    s.wheels.push(Wheel { body: i, p: V3::ZERO, axis: V3::Y, r, hw: 0.01, mu: 0.8, grip: 0.0, crr: 0.0, k: 0.0, c: 0.0, load: 0.0 });
    for _ in 0..100 { s.step(0.001); } s.pose(); let v0 = s.bodies[i].vp.norm(); for _ in 0..500 { s.step(0.001); } s.pose();
    known("motion", "disc rolling down 8 degrees, m/s2", (s.bodies[i].vp.norm() - v0) / 0.5, G * a.sin() / 1.5, 0.01, "a = g sin a / 1.5");
}
#[test] fn motor_cannot_beat_its_stall_torque() {
    let lift = |m: f64| { let mut s = Sim::new(); s.env.ground = false; s.add(Body::new(-1, Kind::Hinge, V3::Y, V3::ZERO, m, v3(0.2, 0.0, 0.0), M3::diag(1e-4, 1e-4, 1e-4))); s.motor(0, 1, 60.0, 0.6, 1.0, 6.0); for _ in 0..3000 { s.step(0.001); } s.q[0].to_degrees() };
    let most = 1.0 / (G * 0.2);
    known("motion", "arm holds 95% of its limit, sag in degrees", lift(most * 0.95), 0.95f64.to_degrees() / 60.0, 0.03, "sag = torque / stiffness");
    known("motion", "arm asked for 105% of its limit drops to, degrees", lift(most * 1.05), (1.0f64 / 1.05).acos().to_degrees(), 0.03, "stall torque = m g L cos a");
}
#[test] fn floats_at_the_right_depth() {
    let mut s = Sim::new(); s.env.ground = false; s.env.water = 0.0; let i = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, 0.05), 3.0, V3::ZERO, box_inertia(3.0, v3(0.15, 0.1, 0.05))));
    for x in 0..6 { for y in 0..4 { s.hulls.push(Hull { body: i, p: v3(-0.125 + 0.05 * x as f64, -0.075 + 0.05 * y as f64, 0.0), vol: 0.05 * 0.05 * 0.1, size: 0.1, cda: v3(1e-4, 1e-4, 2.5e-2) }); } }
    for _ in 0..8000 { s.step(0.001); } s.pose();
    known("motion", "how deep a 3 kg box floats, mm", (0.05 - s.bodies[i].p.z) * 1000.0, 3.0 / (1000.0 * 0.3 * 0.2) * 1000.0, 0.02, "Archimedes");
}
#[test] fn rotor_settles_where_motor_and_blades_agree() {
    let mut s = Sim::new(); s.env.ground = false; s.add(Body::new(-1, Kind::Fixed, V3::Z, V3::ZERO, 1.0, V3::ZERO, M3::I)); s.packs.push(Pack { chem: 0, cells: 4.0, ah: 1e6, ohm: 0.0, soc: 0.5, volts: 15.08, amps: 0.0, extra: 0.0 });
    let (ke, ohm, i0, d, ct, cq) = (60.0 / (TAU * 900.0), 0.1, 0.5, 0.254, 0.11, 0.008);
    s.rotors.push(Rotor { body: 0, p: V3::ZERO, axis: V3::Z, dir: 1.0, d, j0: 0.0, dj: 1.0, ct: vec![ct, ct], cq: vec![cq, cq], inertia: 4e-5, ke, ohm, i0, imax: 60.0, lag: 0.0, hub: 0.0, pack: 0, throttle: 0.6, coll: 1.0, tilt: [0.0; 2], flap: [0.0; 2], omega: 0.0, thrust: 0.0, torque: 0.0, amps: 0.0, wash: 0.0 });
    for _ in 0..3000 { s.step(0.001); }
    // ke((V - ke w)/R - i0) = cq rho D^5 (w/2pi)^2
    let (a, b, c) = (cq * 1.225 * d.powi(5) / (TAU * TAU), ke * ke / ohm, ke * (i0 - 0.6 * 15.08 / ohm)); let w = (-b + (b * b - 4.0 * a * c).sqrt()) / (2.0 * a);
    known("motion", "propeller speed at 60% throttle, rad/s", s.rotors[0].omega, w, 0.005, "motor torque = blade drag");
    known("motion", "propeller thrust at 60% throttle, N", s.rotors[0].thrust, ct * 1.225 * (w / TAU).powi(2) * d.powi(4), 0.01, "T = Ct rho n2 D4");
}
#[test] fn a_rotor_left_to_coast_is_slowed_by_its_friction_alone() {
    // Drela's motor: shaft torque = (i - i0) / Kv. Throttle shut, the controller passes nothing, so i = 0 and what's left is one i0 of friction.
    const DRELA: &str = "Drela, First-Order DC Electric Motor Model, MIT 2007, eq. 1 with no current";
    let (ke, i0, j, d, body) = (60.0 / (TAU * 900.0), 0.5, 4e-5, 0.254, 0.02);
    let coast = |w0: f64, cq: f64| { let mut s = Sim::new(); s.env.ground = false; s.env.g = 0.0; s.add(Body::new(-1, Kind::Hinge, V3::Z, V3::ZERO, 1.0, V3::ZERO, M3::diag(body, body, body))); s.packs.push(Pack { chem: 0, cells: 4.0, ah: 1e6, ohm: 0.0, soc: 0.5, volts: 15.08, amps: 0.0, extra: 0.0 });
        s.rotors.push(Rotor { body: 0, p: V3::ZERO, axis: V3::Z, dir: 1.0, d, j0: 0.0, dj: 1.0, ct: vec![0.0, 0.0], cq: vec![cq, cq], inertia: j, ke, ohm: 0.1, i0, imax: 60.0, lag: 0.0, hub: 0.0, pack: 0, throttle: 0.0, coll: 1.0, tilt: [0.0; 2], flap: [0.0; 2], omega: w0, thrust: 0.0, torque: 0.0, amps: 0.0, wash: 0.0 }); s };
    let after = |s: &mut Sim, t: f64| { for _ in 0..(t / 0.001).round() as usize { s.step(0.001); } s.rotors[0].omega };
    // Nothing on the shaft: it slows in a straight line, stops when its spin is used up, and stays stopped. The same whichever way it was turning.
    for (w0, way) in [(1200.0, "forwards"), (-1200.0, "backwards")] {
        let mut s = coast(w0, 0.0); let w = after(&mut s, 3.0); known("motion", &format!("bare motor 3 s after its throttle shuts, turning {way}, rad/s"), w, w0 - w0.signum() * ke * i0 * 3.0 / j, 0.001, DRELA); assert_eq!(s.rotors[0].amps, 0.0, "a motor nobody is driving takes no current");
        let mut t = 3.0; while s.rotors[0].omega != 0.0 && t < 30.0 { s.step(0.001); t += 0.001; } known("motion", &format!("time a bare motor takes to stop, turning {way}, s"), t, j * 1200.0 / (ke * i0), 0.001, DRELA);
        assert_eq!(after(&mut s, 1.0), 0.0, "friction stops it and never turns it back"); s.pose(); known("motion", &format!("spin a stopped motor leaves in its mount, turning {way}, rad/s"), s.bodies[0].w.z, j * w0 / body, 0.002, "angular momentum is conserved");
    }
    // With blades on, J dw/dt = -(a + c w2), where a = ke i0 and c = Cq rho D5 / 4 pi2.
    let (cq, w0, t) = (0.008, 800.0, 0.5); let (a, c) = (ke * i0, cq * 1.225 * d.powi(5) / (TAU * TAU)); let mut s = coast(w0, cq); let w = after(&mut s, t);
    known("motion", "propeller half a second after its throttle shuts, rad/s", w, (a / c).sqrt() * ((w0 * (c / a).sqrt()).atan() - t * (a * c).sqrt() / j).tan(), 0.005, "J dw/dt = -(ke i0 + c w2), solved by hand");
}
#[test] fn a_helicopter_rocks_under_its_rotor() {
    // Flapping blades on a springy hub: p'' + p'/lag + (K/I) p = 0 once the body is knocked.
    let (i, k, lag, p0) = (0.0015, 4.0, 0.026, 0.5); let mut s = Sim::new(); s.env.ground = false; s.env.g = 0.0; s.add(Body::new(-1, Kind::Free, V3::Z, V3::ZERO, 0.7, V3::ZERO, M3::diag(i, i * 4.0, i * 4.0)));
    s.rotors.push(Rotor { body: 0, p: V3::ZERO, axis: V3::Z, dir: 1.0, d: 0.7, j0: 0.0, dj: 1.0, ct: vec![0.0, 0.0], cq: vec![0.0, 0.0], inertia: 3e-3, ke: 0.02, ohm: 0.1, i0: 0.0, imax: 40.0, lag, hub: k, pack: 0, throttle: 0.0, coll: 0.0, tilt: [0.0; 2], flap: [0.0; 2], omega: 260.0, thrust: 0.0, torque: 0.0, amps: 0.0, wash: 0.0 });
    let vi = s.bodies[0].vi; s.v[vi + 3] = p0; let (z, w) = (0.5 / lag, (k / i - (0.5 / lag) * (0.5 / lag)).sqrt()); let (mut t, mut zero, mut deep) = (0.0, 0.0, 0.0f64); let mut was = p0;
    for _ in 0..1500 { s.step(0.0001); s.pose(); t += 0.0001; let p = s.bodies[0].w.x; if zero == 0.0 && p <= 0.0 { zero = t - 0.0001 * p / (p - was); } deep = deep.min(p); was = p; }
    let cross = (std::f64::consts::PI - (w / z).atan()) / w; // where cos(wt) + z/w sin(wt) first reaches zero
    known("motion", "a knocked helicopter first stops rolling after, ms", zero * 1000.0, cross * 1000.0, 0.01, "Mettler, rotor and body coupled through the hub");
    known("motion", "and rolls back this hard, share of the knock", -deep / p0, (-z * std::f64::consts::PI / w).exp(), 0.02, "Mettler, rotor and body coupled through the hub");
}
#[test] fn stacks_stay_stacked() {
    let mut s = Sim::new(); let n = 5; for i in 0..n { block(&mut s, v3(0.0, 0.0, 0.051 + 0.1005 * i as f64), v3(0.05, 0.05, 0.05), 0.3, 0.6); }
    for _ in 0..3000 { s.step(0.002); } s.pose(); let top = &s.bodies[n - 1];
    known("motion", "height of the top block in a stack of five, mm", top.p.z * 1000.0, 450.0, 0.01, "nothing sinks or topples");
    known("motion", "drift of the top block after 6 s, mm", v3(top.p.x, top.p.y, 0.0).norm() * 1000.0, 0.0, 3.0, "nothing sinks or topples");
}
#[test] fn ball_bounces() {
    let mut s = Sim::new(); let i = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, 1.02), 0.05, V3::ZERO, M3::diag(8e-6, 8e-6, 8e-6))); s.env.ground = false;
    s.probes.push(Probe { body: i, p: V3::ZERO, r: 0.02, mu: 0.5, k: 0.0, c: 0.0, load: 0.0 }); s.solids.push(Solid { body: -1, form: Form::Box(v3(1.0, 1.0, 0.1)), p: v3(0.0, 0.0, -0.1), r: M3::I, mu: 0.5, bounce: 0.8, belt: V3::ZERO, tag: 0.0, on: true });
    let (mut top, mut hit) = (0.0f64, false); for _ in 0..1600 { s.step(0.0005); if s.v[2] > 0.0 { hit = true; } if hit { top = top.max(s.q[2] - 0.02); } }
    known("motion", "second bounce height with 0.8 bounce, m", top, 0.64, 0.03, "h = e2 h0");
}
#[test] fn conveyor_carries_a_box() {
    let mut s = Sim::new(); s.env.ground = false; s.solids.push(Solid { body: -1, form: Form::Box(v3(1.0, 0.1, 0.02)), p: v3(0.0, 0.0, -0.02), r: M3::I, mu: 0.6, bounce: 0.0, belt: v3(0.15, 0.0, 0.0), tag: 0.0, on: true });
    let i = block(&mut s, v3(-0.8, 0.0, 0.021), v3(0.02, 0.02, 0.02), 0.05, 0.6); for _ in 0..2000 { s.step(0.002); } s.pose();
    known("motion", "speed of a box on a moving belt, m/s", s.bodies[i].vp.x, 0.15, 0.01, "friction brings it to belt speed");
}
#[test] fn two_motors_on_one_joint_add_up() {
    let mut s = Sim::new(); s.env.ground = false; s.add(Body::new(-1, Kind::Hinge, V3::Y, V3::ZERO, 1.0, v3(0.2, 0.0, 0.0), M3::diag(1e-4, 1e-4, 1e-4))); s.motor(0, 1, 60.0, 0.6, 5.0, 60.0); let p = s.motor(0, 0, 0.0, 0.0, 5.0, 60.0); s.motors[p].target = -1.0; for _ in 0..3000 { s.step(0.001); }
    known("motion", "arm held by a servo and a spring together, sag in degrees", s.q[0].to_degrees(), ((G * 0.2 - 1.0) / 60.0f64).to_degrees(), 0.03, "sag = (weight - push) / stiffness");
}
#[test] fn turntable_carries_a_block() {
    let mut s = Sim::new(); s.env.ground = false; let t = s.add(Body::new(-1, Kind::Hinge, V3::Z, V3::ZERO, 1.0, V3::ZERO, M3::diag(0.01, 0.01, 0.02)));
    s.solids.push(Solid { body: t as i32, form: Form::Box(v3(0.2, 0.2, 0.01)), p: v3(0.0, 0.0, -0.01), r: M3::I, mu: 0.6, bounce: 0.0, belt: V3::ZERO, tag: 0.0, on: true });
    let i = block(&mut s, v3(0.1, 0.0, 0.021), v3(0.02, 0.02, 0.02), 0.05, 0.6); let m = s.motor(t, 1, 40.0, 2.0, 5.0, 10.0);
    for k in 0..2000 { s.motors[m].target = (k as f64 * 0.002 / 3.0).min(1.0); s.step(0.002); } s.pose(); let p = s.bodies[i].p;
    known("motion", "block on a turntable turned by 1 rad, rad", p.y.atan2(p.x), 1.0, 0.02, "friction carries it round");
}

#[test] fn tumbling_keeps_its_energy() {
    // A loose lopsided block keeps its energy and its spin for ever, however fast it goes.
    let mut worst = [0.0f64; 2]; for w in [20.0, 150.0, 600.0] { for way in [v3(0.01, 1.0, 0.01), v3(0.6, 0.6, 0.5)] { let mut s = Sim::new(); s.env.ground = false; s.env.g = 0.0; s.add(Body::new(-1, Kind::Free, V3::Z, V3::ZERO, 0.2, V3::ZERO, M3::diag(1e-4, 2e-4, 2.8e-4))); for k in 0..3 { s.v[3 + k] = way.at(k) * w; } s.pose(); let (e0, l0) = (s.energy(), s.momentum().1.norm()); for _ in 0..10000 { s.step(0.001); } s.pose(); worst[0] = worst[0].max((s.energy() / e0 - 1.0).abs()); worst[1] = worst[1].max((s.momentum().1.norm() / l0 - 1.0).abs()); } }
    known("motion", "energy a tumbling block gains in 10 s, %", worst[0] * 100.0, 0.0, 0.01, "energy is conserved"); known("motion", "spin a tumbling block gains in 10 s, %", worst[1] * 100.0, 0.0, 0.01, "angular momentum is conserved");
    // A fast wheel in two rings, which twist each other.
    let mut s = Sim::new(); s.env.ground = false; s.env.g = 0.0; let ring = M3::diag(1e-5, 1e-5, 1e-5); s.add(Body::new(-1, Kind::Hinge, V3::Z, V3::ZERO, 0.01, V3::ZERO, ring)); s.add(Body::new(0, Kind::Hinge, V3::Y, V3::ZERO, 0.01, V3::ZERO, ring)); s.add(Body::new(1, Kind::Hinge, V3::X, V3::ZERO, 0.1, V3::ZERO, M3::diag(2e-4, 1e-4, 1e-4))); s.v[2] = 600.0; s.v[0] = 1.0; s.pose(); let e0 = s.energy(); let mut far = 0.0f64; for _ in 0..5000 { s.step(0.001); s.pose(); far = far.max((s.energy() / e0 - 1.0).abs()); }
    known("motion", "energy a wheel in two rings gains in 5 s, %", far * 100.0, 0.0, 0.5, "energy is conserved");
}
#[test] fn stiff_joints_hold() {
    let turn = |friction: f64| { let mut s = Sim::new(); s.env.ground = false; let mut b = Body::new(-1, Kind::Hinge, V3::Y, V3::ZERO, 0.2, v3(0.2, 0.0, 0.0), M3::diag(1e-4, 1e-4, 1e-4)); b.friction = friction; s.add(b); for _ in 0..20000 { s.step(0.001); } s.q[0].abs() }; let load = 0.2 * G * 0.2;
    known("motion", "arm whose joint grips 5% harder than it's pulled, rad moved in 20 s", turn(load * 1.05), 0.0, 1e-6, "dry friction holds"); assert!(turn(load * 0.95) > 0.1, "and gives way when it's pulled harder");
}
#[test] fn motor_never_beats_its_top_speed() {
    let mut worst = 0.0f64; for (i, max, top) in [(1e-5, 0.2, 10.0), (2e-6, 0.15, 10.0), (1e-4, 1.5, 6.0)] { for mode in [0u8, 1, 2] { let mut s = Sim::new(); s.env.ground = false; s.env.g = 0.0; s.add(Body::new(-1, Kind::Hinge, V3::Y, V3::ZERO, 0.01, V3::ZERO, M3::diag(i, i, i))); s.motor(0, mode, if mode == 1 { 20.0 } else { 0.0 }, 0.05, max, top); s.motors[0].target = if mode == 0 { max } else { 1000.0 }; for _ in 0..1000 { s.step(0.001); worst = worst.max(s.v[0].abs() / top); } assert!(s.v[0] > top * 0.98, "and gets there: {}", s.v[0]); } }
    known("motion", "fastest a light motor goes, of its top speed", worst, 1.0, 0.001, "push falls evenly to none at top speed");
}
#[test] fn nothing_jumps_through() {
    for (r, thick) in [(0.005, 0.004), (0.01, 0.002), (0.004, 0.003)] { for v in [5.0, 20.0, 80.0] { for k in 0..20 { let mut s = Sim::new(); s.env.ground = false; s.env.g = 0.0; s.solids.push(Solid { body: -1, form: Form::Box(v3(1.0, 1.0, thick / 2.0)), p: V3::ZERO, r: M3::I, mu: 0.5, bounce: 0.0, belt: V3::ZERO, tag: 0.0, on: true }); let i = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, 0.1 + v * 0.001 * k as f64 / 20.0), 0.02, V3::ZERO, M3::diag(1e-7, 1e-7, 1e-7))); s.probes.push(Probe { body: i, p: V3::ZERO, r, mu: 0.5, k: 0.0, c: 0.0, load: 0.0 }); s.v[2] = -v; for _ in 0..(0.4 / v / 0.001) as usize + 50 { s.step(0.001); } assert!(s.q[2] > 0.0 && (s.q[2] - r - thick / 2.0).abs() < 0.001, "ball {r} at {v} m/s into {thick}: {}", s.q[2]); } } }
}
#[test] fn heavy_rests_on_light() {
    for ratio in [10.0, 100.0, 1000.0] { let mut s = Sim::new(); let h = v3(0.05, 0.05, 0.05); block(&mut s, v3(0.0, 0.0, 0.0501), h, 0.01, 0.6); let top = block(&mut s, v3(0.0, 0.0, 0.1502), h, 0.01 * ratio, 0.6); for _ in 0..4000 { s.step(0.001); } s.pose(); let z = s.bodies[top].p.z; assert!((z - 0.15).abs() < 0.002, "{ratio} times heavier sinks to {z}"); }
}
