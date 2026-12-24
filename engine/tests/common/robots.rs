// Made-up robots with sensible numbers, for the walking tests.
use engine::{math::*, motion::*, walk::*};
fn lump(m: f64, s: V3) -> M3 { M3::diag(m / 12.0 * (s.y * s.y + s.z * s.z), m / 12.0 * (s.x * s.x + s.z * s.z), m / 12.0 * (s.x * s.x + s.y * s.y)) }
/// A two-legged robot with five or six joints a leg. `h` sets the scale.
pub fn duck(h: f64, mass: f64, kp: f64, max: f64, w0: f64, roll: bool) -> (Sim, Walker) {
    let mut s = Sim::new(); let (thigh, shank, ankle, hipw) = (0.42 * h, 0.42 * h, 0.2 * h, 0.27 * h); let bend = 0.62f64; let ride = thigh * bend.cos() + shank * bend.cos() + ankle;
    let trunk = v3(0.6, 0.55, 0.6) * h; let base = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, ride + 0.001), mass * 0.6, v3(0.0, 0.0, 0.35 * h), lump(mass * 0.6, trunk))); let mut legs = vec![]; let arm = kp * 2.5e-4;
    for side in [1.0, -1.0] {
        let j = |s: &mut Sim, p: usize, a: V3, t: V3, m: f64, c: V3, lo: f64, hi: f64, q: f64| { let mut b = Body::new(p as i32, Kind::Hinge, a, t, m, c, lump(m, V3 { x: 0.22 * h, y: 0.22 * h, z: 0.3 * h })); b.lo = lo; b.hi = hi; b.armature = arm; b.friction = max * 0.02; let i = s.add(b); let qi = s.bodies[i].qi; s.q[qi] = q; let k = s.motor(i, 1, kp, kp * 0.022, max, w0); s.motors[k].target = q; i };
        let m = mass * 0.2; let yaw = j(&mut s, base, V3::Z, v3(0.0, side * hipw, 0.0), m * 0.2, V3::ZERO, -0.8, 0.8, 0.0); let ro = j(&mut s, yaw, V3::X, V3::ZERO, m * 0.2, V3::ZERO, -0.7, 0.7, 0.0); let pi = j(&mut s, ro, V3::Y, V3::ZERO, m * 0.25, V3::Z * (-thigh * 0.5), -1.7, 1.2, -bend);
        let kn = j(&mut s, pi, V3::Y, V3::Z * -thigh, m * 0.2, V3::Z * (-shank * 0.5), 0.05, 2.4, bend * 2.0); let an = j(&mut s, kn, V3::Y, V3::Z * -shank, m * 0.15, V3::Z * (-ankle * 0.5), -1.5, 1.0, -bend); let foot = if roll { j(&mut s, an, V3::X, V3::ZERO, m * 0.05, V3::Z * (-ankle * 0.8), -0.6, 0.6, 0.0) } else { an };
        for x in [-0.22 * h, 0.32 * h] { for y in [-0.14 * h, 0.14 * h] { s.probes.push(Probe { body: foot, p: v3(x, y, -ankle + 0.01 * h), r: 0.01 * h, mu: 0.9, k: 0.0, c: 0.0, load: 0.0 }); } }
        legs.push((foot, v3(0.05 * h, 0.0, -ankle), true, if side > 0.0 { 0 } else { 1 }));
    }
    let _ = ride; let w = Walker::new(&mut s, base, &legs, Gait::NONE); (s, w)
}
/// A four-legged robot with three joints a leg.
pub fn dog(h: f64, mass: f64, kp: f64, max: f64, w0: f64) -> (Sim, Walker) {
    let mut s = Sim::new(); let (thigh, shank) = (0.6 * h, 0.6 * h); let bend = 0.6f64; let ride = (thigh + shank) * bend.cos() + 0.06 * h; let (lx, ly) = (0.95 * h, 0.42 * h);
    let base = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, ride + 0.001), mass * 0.6, V3::ZERO, lump(mass * 0.6, v3(2.0 * h, 0.6 * h, 0.4 * h)))); let mut legs = vec![]; let arm = kp * 2.5e-4;
    for (fx, side) in [(1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)] {
        let j = |s: &mut Sim, p: usize, a: V3, t: V3, m: f64, c: V3, lo: f64, hi: f64, q: f64| { let mut b = Body::new(p as i32, Kind::Hinge, a, t, m, c, lump(m, V3 { x: 0.2 * h, y: 0.2 * h, z: 0.4 * h })); b.lo = lo; b.hi = hi; b.armature = arm; b.friction = max * 0.02; let i = s.add(b); let qi = s.bodies[i].qi; s.q[qi] = q; let k = s.motor(i, 1, kp, kp * 0.022, max, w0); s.motors[k].target = q; i };
        let m = mass * 0.1; let ab = j(&mut s, base, V3::X, v3(fx * lx, side * ly * 0.6, 0.0), m * 0.35, V3::ZERO, -0.8, 0.8, 0.0); let hp = j(&mut s, ab, V3::Y, v3(0.0, side * ly * 0.5, 0.0), m * 0.45, V3::Z * (-thigh * 0.4), -2.6, 1.4, -bend + 1.2); let kn = j(&mut s, hp, V3::Y, V3::Z * -thigh, m * 0.2, V3::Z * (-shank * 0.4), -2.6, -0.15, -bend * 2.0);
        s.probes.push(Probe { body: kn, p: V3::Z * -shank, r: 0.06 * h, mu: 0.9, k: 0.0, c: 0.0, load: 0.0 }); legs.push((kn, V3::Z * (-shank - 0.06 * h), false, if fx * side > 0.0 { 0 } else { 1 }));
    }
    let w = Walker::new(&mut s, base, &legs, Gait::NONE); (s, w)
}

/// A six-legged robot with three joints a leg. Its servos are slow, so it can't hurry.
pub fn bug(h: f64, mass: f64, kp: f64, max: f64, w0: f64) -> (Sim, Walker) {
    let mut s = Sim::new(); let (thigh, shank) = (0.85 * h, 1.6 * h); let lift = 0.35f64; let down = 1.42f64; let ride = shank * down.sin() - thigh * lift.sin() + 0.06 * h;
    let base = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, ride + 0.001), mass * 0.55, V3::ZERO, lump(mass * 0.55, v3(3.0 * h, 1.6 * h, 0.9 * h)))); let mut legs = vec![]; let arm = kp * 2.5e-4; let m = mass * 0.075;
    for i in 0..3 { for side in [1.0, -1.0] {
        let turn = side * (90.0 - (i as f64 - 1.0) * 38.0f64).to_radians(); let out = |d: f64| v3(turn.cos() * d, turn.sin() * d, 0.0); let across = v3(-turn.sin(), turn.cos(), 0.0);
        let j = |s: &mut Sim, p: usize, a: V3, t: V3, m: f64, c: V3, lo: f64, hi: f64| { let mut b = Body::new(p as i32, Kind::Hinge, a, t, m, c, lump(m, V3 { x: 0.4 * h, y: 0.4 * h, z: 0.4 * h })); b.lo = lo; b.hi = hi; b.armature = arm; b.friction = max * 0.02; let i = s.add(b); let k = s.motor(i, 1, kp, kp * 0.022, max, w0); s.motors[k].target = 0.0; i };
        let hip = j(&mut s, base, V3::Z, v3((i as f64 - 1.0) * 1.3 * h, side * 0.7 * h, 0.0), m * 0.4, V3::ZERO, -0.7, 0.7); let up = out(thigh * lift.cos()) + V3::Z * (thigh * lift.sin()); let th = j(&mut s, hip, across, V3::ZERO, m * 0.4, up * 0.4, -1.2, 1.2);
        let foot = out(shank * down.cos()) - V3::Z * (shank * down.sin()); let kn = j(&mut s, th, across, up, m * 0.2, foot * 0.4, -1.2, 1.2); s.probes.push(Probe { body: kn, p: foot, r: 0.06 * h, mu: 0.9, k: 0.0, c: 0.0, load: 0.0 }); legs.push((kn, foot - V3::Z * (0.06 * h), false, (i + if side > 0.0 { 0 } else { 1 }) % 2));
    } }
    let w = Walker::new(&mut s, base, &legs, Gait::NONE); (s, w)
}
