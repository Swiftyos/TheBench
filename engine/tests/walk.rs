#[path = "common/robots.rs"] mod robots; mod common; use common::known; use engine::{math::*, motion::*, walk::*}; use robots::*;
fn trial(name: &str, make: impl Fn() -> (Sim, Walker), fast: f64) {
    let (mut s, mut w) = make(); let m = course(&mut s, &mut w, fast, 0.001); println!("  {name}: {m:?}"); assert!(!m.fell, "{name} fell over");
    known("walking", &format!("{name}: speed ahead, m/s"), m.ahead, fast, 0.25, "what it was asked for"); known("walking", &format!("{name}: turning, rad/s"), m.turn, 0.8, 0.1, "what it was asked for"); assert!(m.back < -fast * 0.25 && m.side > fast * 0.15, "goes the way it is told: {m:?}");
}
#[test] fn duck_walks() { trial("0.8 kg duck, 15 cm at the hip", || duck(0.107, 0.825, 4.0, 0.45, 10.8, false), 0.18); }
#[test] fn person_walks() { trial("5 kg two-legged robot", || duck(0.3, 5.0, 90.0, 9.0, 9.0, true), 0.35); }
#[test] fn dog_trots() { trial("3 kg four-legged robot", || dog(0.16, 3.0, 30.0, 3.0, 9.0), 0.5); }
#[test] fn bug_walks_on_slow_servos() { trial("2.9 kg six-legged robot, servos good for one turn a second", || bug(0.07, 2.9, 17.4, 1.9, 5.45), 0.165); }
#[test] fn stands_still() { let (mut s, mut w) = duck(0.107, 0.825, 4.0, 0.45, 10.8, false); for _ in 0..500 { w.tick(&mut s, 0.01); for _ in 0..10 { s.step(0.001); } } assert!(!w.fell && w.steps == 0, "stands without shuffling: {} steps", w.steps); assert!(V3 { z: 0.0, ..s.bodies[w.base].p }.norm() < 0.01); }
#[test] fn gives_up_when_it_cannot() { let (mut s, mut w) = duck(0.107, 0.825, 4.0, 0.02, 10.8, false); let m = course(&mut s, &mut w, 0.18, 0.001); assert!(m.fell, "servos twenty times too weak must not pass: {m:?}"); }
