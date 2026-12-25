//! The bridge to the browser: numbers in, numbers out. Big answers go to one shared list the page reads straight after the call.
use crate::{aero::*, fluid::*, frame::*, math::*, mesh::*, motion::*, solid::*, walk::*};
use crate::euler::{Disc as Fan, Euler, Hull as Skin, Sheet}; use std::cell::UnsafeCell;
struct Shared<T>(UnsafeCell<T>); unsafe impl<T> Sync for Shared<T> {}
static OUT: Shared<Vec<f64>> = Shared(UnsafeCell::new(Vec::new())); static BYTES: Shared<Vec<u8>> = Shared(UnsafeCell::new(Vec::new())); static OOPS: Shared<String> = Shared(UnsafeCell::new(String::new()));
pub(crate) fn give(v: Vec<f64>) -> usize { let n = v.len(); unsafe { *OUT.0.get() = v; } n }
pub(crate) fn list<'a>(p: *const f64, n: usize) -> &'a [f64] { if n == 0 { &[] } else { unsafe { std::slice::from_raw_parts(p, n) } } }
pub(crate) fn raw<'a>(p: *const u8, n: usize) -> &'a [u8] { if n == 0 { &[] } else { unsafe { std::slice::from_raw_parts(p, n) } } }
pub(crate) fn own<T>(x: T) -> *mut T { Box::into_raw(Box::new(x)) }
pub(crate) fn oops(s: String) -> usize { unsafe { *OOPS.0.get() = s; } 0 }

#[no_mangle] pub extern "C" fn begin() { std::panic::set_hook(Box::new(|i| { oops(i.to_string()); })); }
#[no_mangle] pub extern "C" fn out() -> *const f64 { unsafe { (&*OUT.0.get()).as_ptr() } }
#[no_mangle] pub extern "C" fn out_bytes() -> *const u8 { unsafe { (&*BYTES.0.get()).as_ptr() } }
#[no_mangle] pub extern "C" fn oops_at() -> *const u8 { unsafe { (&*OOPS.0.get()).as_ptr() } }
#[no_mangle] pub extern "C" fn oops_len() -> usize { unsafe { (&*OOPS.0.get()).len() } }
#[no_mangle] pub extern "C" fn room(bytes: usize) -> *mut f64 { let mut v: Vec<f64> = Vec::with_capacity(bytes.div_ceil(8)); let p = v.as_mut_ptr(); std::mem::forget(v); p }
#[no_mangle] pub extern "C" fn unroom(p: *mut f64, bytes: usize) { unsafe { drop(Vec::from_raw_parts(p, 0, bytes.div_ceil(8))) } }

// ---- motion ----
pub struct World { pub sim: Sim, pub walkers: Vec<Walker>, inp: Vec<f64>, tick: f64, next: f64 }
/// Reads a description of a world: records of [tag, count, numbers...].
pub fn read(t: &[f64]) -> Result<World, String> {
    let mut s = Sim::new(); let mut late = vec![]; let mut i = 0; let v = |a: &[f64], k: usize| v3(a[k], a[k + 1], a[k + 2]);
    while i + 1 < t.len() {
        let (tag, n) = (t[i] as i32, t[i + 1] as usize); if i + 2 + n > t.len() { return Err(format!("record {tag} runs off the end")); } let a = &t[i + 2..i + 2 + n]; i += 2 + n;
        match tag {
            1 => { let kind = match a[1] as i32 { 0 => Kind::Fixed, 1 => Kind::Free, 2 => Kind::Hinge, _ => Kind::Slide }; let mut b = Body::new(a[0] as i32, kind, v(a, 2), v(a, 5), a[17], v(a, 18), M3(v3(a[21], a[24], a[25]), v3(a[24], a[22], a[26]), v3(a[25], a[26], a[23]))); b.r0 = M3::from(&a[8..17]); b.lo = a[27]; b.hi = a[28]; b.damping = a[29]; b.friction = a[30]; b.armature = a[31]; if b.parent >= s.bodies.len() as i32 { return Err("a body came before its parent".into()); } let k = s.add(b); if matches!(kind, Kind::Hinge | Kind::Slide) { let q = s.bodies[k].qi; s.q[q] = a[32]; } }
            2 => { let k = s.motor(a[0] as usize, a[1] as u8, a[2], a[3], a[4], a[5]); s.motors[k].target = a[6]; if a[1] == 0.0 { s.motors[k].out = a[6]; } }
            3 => s.probes.push(Probe { body: a[0] as usize, p: v(a, 1), r: a[4], mu: a[5], k: a[6], c: a[7], load: 0.0 }),
            4 => s.wheels.push(Wheel { body: a[0] as usize, p: v(a, 1), axis: v(a, 4), r: a[7], hw: a[8], mu: a[9], grip: a[10], crr: a[11], k: a[12], c: a[13], load: 0.0 }),
            5 => s.solids.push(Solid { body: a[0] as i32, form: match a[1] as i32 { 0 => Form::Ball(a[2]), 1 => Form::Box(v(a, 2)), _ => Form::Rod(a[2], a[3]) }, p: v(a, 5), r: M3::from(&a[8..17]), mu: a[17], bounce: a[18], belt: v(a, 19), tag: a[22], on: true }),
            6 => { let k = a[11] as usize; let r = &a[12 + 2 * k..]; s.rotors.push(Rotor { body: a[0] as usize, p: v(a, 1), axis: v(a, 4), dir: a[7], d: a[8], j0: a[9], dj: a[10], ct: a[12..12 + k].to_vec(), cq: a[12 + k..12 + 2 * k].to_vec(), inertia: r[0], ke: r[1], ohm: r[2], i0: r[3], imax: r[4], lag: r[5], hub: r[6], pack: r[7] as usize, throttle: 0.0, coll: r[8], tilt: [0.0; 2], flap: [0.0; 2], omega: 0.0, thrust: 0.0, torque: 0.0, amps: 0.0, wash: 0.0 }); }
            7 => s.strips.push(Strip { body: a[0] as usize, p: v(a, 1), fwd: v(a, 4), up: v(a, 7), area: a[10], cla: a[11], a0: a[12], clmax: a[13], cd0: a[14], ind: a[15], ctrl: a[16] as i32, gain: a[17], wash: a[18] as i32, washk: a[19], group: a[20] as usize, from: a[21] as i32, eps: a[22], cl: 0.0, alpha: 0.0 }),
            8 => s.drags.push(Drag { body: a[0] as usize, p: v(a, 1), cda: v(a, 4) }), 9 => s.jets.push(Jet { body: a[0] as usize, p: v(a, 1), dir: v(a, 4), thrust: 0.0 }), 10 => s.hulls.push(Hull { body: a[0] as usize, p: v(a, 1), vol: a[4], size: a[5], cda: v(a, 6) }),
            11 => s.field = Some(Field { x0: a[0], y0: a[1], dx: a[2], nx: a[3] as usize, ny: a[4] as usize, h: a[5..].to_vec() }),
            12 => { s.env = Env { rho: a[0], wind: v(a, 1), gust: a[4], water: a[5], wave: a[6], wavelen: a[7], ground: a[8] != 0.0, g: a[9], iters: a[10] as usize, mu: a[11], shear: a[12] != 0.0, jolt: a.get(14).copied().unwrap_or(0.0) }; if a.get(13).is_some_and(|r| *r > 0.0) { s.gale = Some(crate::gale::Gale::new(a[13], 7)); } }
            13 => s.packs.push(Pack { chem: a[0] as u8, cells: a[1], ah: a[2], ohm: a[3], soc: a[4], volts: a[1] * Pack::rest(a[0] as u8, a[4]), amps: 0.0, extra: a[5] }),
            14 => { let q = s.bodies[a[0] as usize].qi; for (k, x) in a[1..].iter().enumerate() { s.q[q + k] = *x; } }
            15 => { s.pose(); let (p, q) = (a[0] as usize, a[1] as usize); let rel = s.bodies[p].r.t() * s.bodies[q].r; s.welds.push(Weld { a: p, b: q, pa: v(a, 2), pb: v(a, 5), rel, stiff_turn: a[8] != 0.0, on: a[9] != 0.0, force: 0.0 }); }
            16 => late.push(a.to_vec()),
            17 => { let n = a[7] as usize; s.drives.push(Drive { of: (0..n).map(|k| (a[8 + 2 * k] as usize, a[9 + 2 * k])).collect(), at: a[0], k: a[1], c: a[2], slack: a[3], max: a[4], tooth: a[5], force: 0.0, slips: 0.0 }); }
            18 => { let n = a[9] as usize; s.cords.push(Cord { len: a[0], k: a[1], c: a[2], both: a[3] != 0.0, pin: if a[4] != 0.0 { Some((v(a, 5).unit(), a[8])) } else { None }, at: (0..n).map(|k| (a[10 + 4 * k] as i32, v(a, 11 + 4 * k))).collect(), on: true, pull: 0.0, long: 0.0 }); }
            19 => s.meets.push((a[0] as u8, a[1] as usize, a[2] as usize)), _ => return Err(format!("no such record: {tag}")),
        }
    }
    let nb = s.bodies.len(); let bad = |i: usize| i >= nb; if s.motors.iter().any(|m| bad(m.body)) || s.probes.iter().any(|m| bad(m.body)) || s.wheels.iter().any(|m| bad(m.body)) || s.rotors.iter().any(|m| bad(m.body)) || s.strips.iter().any(|m| bad(m.body)) || s.solids.iter().any(|m| m.body >= nb as i32) || s.cords.iter().any(|c| c.at.len() < 2 || c.at.iter().any(|p| p.0 >= nb as i32)) || s.drives.iter().any(|d| d.of.iter().any(|x| bad(x.0) || !matches!(s.bodies[x.0].kind, Kind::Hinge | Kind::Slide))) { return Err("something is fixed to a body that is not there".into()); }
    s.pose(); let mut walkers = vec![]; for a in late { let n = a[1] as usize; let legs: Vec<_> = (0..n).map(|k| { let l = &a[2 + k * 6..]; (l[0] as usize, v3(l[1], l[2], l[3]), l[4] != 0.0, l[5] as usize) }).collect(); let g = &a[2 + n * 6..]; let gait = if g.len() > Gait::N && g[0] != 0.0 { Gait::from(&g[1..]) } else { Gait::NONE }; let base = a[0] as usize; walkers.push(Walker::new(&mut s, base, &legs, gait)); }
    let mut w = World { sim: s, walkers, inp: vec![], tick: 0.01, next: 0.0 }; w.fill(); Ok(w)
}
impl World {
    /// The page writes its wishes here: motors, rotors (throttle, blade pitch, tilt, tilt), 32 control channels, jets, welds, wind, gust, extra amps per pack.
    fn fill(&mut self) { let s = &self.sim; let mut v = vec![]; v.extend(s.motors.iter().map(|m| m.target)); for r in &s.rotors { v.extend([r.throttle, r.coll, r.tilt[0], r.tilt[1]]); } v.extend(&s.ctrl); v.extend(s.jets.iter().map(|j| j.thrust)); v.extend(s.welds.iter().map(|w| if w.on { 1.0 } else { 0.0 })); v.extend([s.env.wind.x, s.env.wind.y, s.env.wind.z, s.env.gust]); v.extend(s.packs.iter().map(|p| p.extra)); self.inp = v; }
    fn take(&mut self) {
        let v = &self.inp; let s = &mut self.sim; let mut k = 0; let legs: Vec<usize> = self.walkers.iter().filter(|w| w.on).flat_map(|w| w.legs.iter().flat_map(|l| l.motors.iter().copied())).collect();
        for (i, m) in s.motors.iter_mut().enumerate() { if !legs.contains(&i) { m.target = v[k]; } k += 1; } for r in &mut s.rotors { r.throttle = v[k]; r.coll = v[k + 1]; r.tilt = [v[k + 2], v[k + 3]]; k += 4; } let n = s.ctrl.len(); s.ctrl.copy_from_slice(&v[k..k + n]); k += n;
        for j in &mut s.jets { j.thrust = v[k]; k += 1; } for i in 0..s.welds.len() { let on = v[k] > 0.5; k += 1; if on && !s.welds[i].on { let (a, b) = (s.welds[i].a, s.welds[i].b); let (ra, rb) = (s.bodies[a].r, s.bodies[b].r); let mid = s.bodies[b].world(s.welds[i].pb); s.welds[i].pa = ra.inv(mid - s.bodies[a].p); s.welds[i].rel = ra.t() * rb; } s.welds[i].on = on; }
        s.env.wind = v3(v[k], v[k + 1], v[k + 2]); s.env.gust = v[k + 3]; k += 4; for p in &mut s.packs { p.extra = v[k]; k += 1; }
    }
    fn go(&mut self, dt: f64, n: usize) { self.take(); for _ in 0..n { if self.sim.t >= self.next - 1e-9 { for w in &mut self.walkers { w.tick(&mut self.sim, self.tick); } self.next = self.sim.t + self.tick; } self.sim.step(dt); } self.sim.shoves.clear(); }
    /// Bodies (13 each: place, turn, speed, spin), motors (3), rotors (5), probe loads, wheel loads, wing slices (2), packs (3), welds, then time, balance point, gust, touches.
    fn look(&mut self) -> Vec<f64> {
        let s = &mut self.sim; s.pose(); let mut v = Vec::with_capacity(s.bodies.len() * 13 + 200); for b in &s.bodies { let q = Quat::of(b.r); v.extend([b.p.x, b.p.y, b.p.z, q.w, q.x, q.y, q.z, b.vp.x, b.vp.y, b.vp.z, b.w.x, b.w.y, b.w.z]); } for m in &s.motors { let b = &s.bodies[m.body]; v.extend([s.q[b.qi], s.v[b.vi], m.out]); } for r in &s.rotors { v.extend([r.omega, r.thrust, r.torque, r.amps, r.wash]); }
        v.extend(s.probes.iter().map(|p| p.load)); v.extend(s.wheels.iter().map(|p| p.load)); for p in &s.strips { v.extend([p.cl, p.alpha]); } for p in &s.packs { v.extend([p.volts, p.amps, p.soc]); } v.extend(s.welds.iter().map(|w| w.force)); let c = if s.bodies.is_empty() { V3::ZERO } else { s.com(0) }; v.extend([s.t, c.x, c.y, c.z, s.blow.x, s.blow.y, s.blow.z, s.hits as f64]); for d in &s.drives { v.extend([d.force, d.slips]); } for c in &s.cords { v.extend([c.pull, c.long, if c.on { 1.0 } else { 0.0 }]); } v
    }
}
#[no_mangle] pub extern "C" fn world_new(p: *const f64, n: usize) -> *mut World { match read(list(p, n)) { Ok(w) => own(w), Err(e) => { oops(e); std::ptr::null_mut() } } }
#[no_mangle] pub extern "C" fn world_copy(w: &World) -> *mut World { own(World { sim: w.sim.clone(), walkers: w.walkers.clone(), inp: w.inp.clone(), tick: w.tick, next: w.next }) }
#[no_mangle] pub extern "C" fn world_free(w: *mut World) { if !w.is_null() { unsafe { drop(Box::from_raw(w)) } } }
#[no_mangle] pub extern "C" fn world_in(w: &mut World) -> *mut f64 { w.inp.as_mut_ptr() }
#[no_mangle] pub extern "C" fn world_in_len(w: &World) -> usize { w.inp.len() }
#[no_mangle] pub extern "C" fn world_step(w: &mut World, dt: f64, n: usize) { w.go(dt, n) }
#[no_mangle] pub extern "C" fn world_look(w: &mut World) -> usize { give(w.look()) }
#[no_mangle] pub extern "C" fn world_push(w: &mut World, body: usize, px: f64, py: f64, pz: f64, fx: f64, fy: f64, fz: f64) { w.sim.shoves.push((body, v3(px, py, pz), v3(fx, fy, fz))) }
/// Everything that pushed on every body in the last step (12 each: which body, what kind, which one, place, force, twist), then how each body speeded up (9 each). Only if it was told to note them down.
#[no_mangle] pub extern "C" fn world_felt(w: &World) -> usize { let s = &w.sim; let mut v = vec![s.felt.len() as f64]; for f in &s.felt { v.extend([f.body as f64, f.kind as f64, f.id as f64, f.x.x, f.x.y, f.x.z, f.f.x, f.f.y, f.f.z, f.m.x, f.m.y, f.m.z]); } for r in &s.rush { v.extend([r.a.x, r.a.y, r.a.z, r.w.x, r.w.y, r.w.z, r.dw.x, r.dw.y, r.dw.z]); } give(v) }
/// The air at any place, m/s: what a wind sock standing there would feel.
#[no_mangle] pub extern "C" fn world_air(w: &World, x: f64, y: f64, z: f64) -> usize { let a = w.sim.air_at(v3(x, y, z)); give(vec![a.x, a.y, a.z]) }
/// What a sensor gets back along each ray. `skins`: eight numbers each (see senses.rs), the ground first, then every solid. kind 0 laser (far, of, lamp, fog, klx), 1 sonar (far, half, hz, temp, wet, thinks; one answer for them all), 2 radar (far, of, ghz), 3 heat (far, air, clouds). Gives distance, what it hit, strength, 1 for lost plus 2 for not known, and the first thing it missed. Heat gives one temperature for each ray.
#[no_mangle] pub extern "C" fn world_sense(w: &World, kind: i32, p: *const f64, n: usize, skins: *const f64, m: usize, c: *const f64, k: usize, skip: i32) -> usize {
    use crate::senses::*; let (a, c) = (list(p, n * 6), list(c, k)); let l: Vec<Skin> = list(skins, m * 8).chunks(8).map(|s| Skin { laser: s[0], clear: s[1], echo: s[2], eps: s[3], sigma: s[4], glow: s[5], temp: s[6], rough: s[7] }).collect(); let s = &w.sim; assert!(l.len() > s.solids.len(), "every solid needs a skin");
    let ray = |i: usize| (v3(a[i * 6], a[i * 6 + 1], a[i * 6 + 2]), v3(a[i * 6 + 3], a[i * 6 + 4], a[i * 6 + 5]).unit()); let flat = |b: Back| [b.d, b.hit as f64, b.strong, b.lost as i32 as f64 + 2.0 * b.unsure as i32 as f64, b.past as f64];
    give(match kind { 0 => { let o = Laser { far: c[0], of: c[1], lamp: c[2], fog: c[3], klx: c[4] }; (0..n).flat_map(|i| { let (o0, d) = ray(i); flat(laser(s, &l, o0, d, skip, &o)) }).collect() } 1 => { let d: Vec<V3> = (0..n).map(|i| ray(i).1).collect(); flat(sonar(s, &l, ray(0).0, &d, skip, &Sonar { far: c[0], half: c[1], hz: c[2], temp: c[3], wet: c[4], thinks: c[5] })).to_vec() } 2 => { let o = Radar { far: c[0], of: c[1], ghz: c[2] }; (0..n).flat_map(|i| { let (o0, d) = ray(i); flat(radar(s, &l, o0, d, skip, &o)) }).collect() } _ => (0..n).map(|i| { let (o0, d) = ray(i); heat(s, &l, o0, d, skip, c[0], c[1], c[2] != 0.0) }).collect() })
}
/// Many rays at once: six numbers each in, distance and what was hit out.
#[no_mangle] pub extern "C" fn world_rays(w: &World, p: *const f64, n: usize, max: f64, skip: i32) -> usize { let a = list(p, n * 6); give((0..n).flat_map(|i| { let r = &a[i * 6..]; let (d, h) = w.sim.ray(v3(r[0], r[1], r[2]), v3(r[3], r[4], r[5]).unit(), max, skip); [d, h as f64] }).collect()) }
/// Puts a body somewhere (its joint numbers) and stops it.
#[no_mangle] pub extern "C" fn world_put(w: &mut World, body: usize, p: *const f64, n: usize, stop: i32) { let a = list(p, n); let b = &w.sim.bodies[body]; let (q, v, n, m) = (b.qi, b.vi, n.min(nq(b.kind)), nv(b.kind)); /* a fixed body has no numbers of its own: without this it would write over the next one's */ w.sim.q[q..q + n].copy_from_slice(&a[..n]); if stop != 0 { w.sim.v[v..v + m].iter_mut().for_each(|x| *x = 0.0); } }
#[no_mangle] pub extern "C" fn world_speed(w: &mut World, body: usize, p: *const f64, n: usize) { let b = &w.sim.bodies[body]; let (v, n) = (b.vi, n.min(nv(b.kind))); w.sim.v[v..v + n].copy_from_slice(&list(p, n)[..n]); }
/// Small changes while running. what: 1 solid (0-2 place, 3 on, 4-6 belt, 7 grip), 2 motor (0 kp, 1 kd, 2 max, 3 mode), 3 probe (0 grip), 4 wheel (0 grip, 1 cornering), 5 world (0 water, 1 gravity, 2 ground grip, 3 wave, 4 air), 6 body (0 mass, 1 friction, 2 lo, 3 hi), 7 control period, 8 rotor (0 current limit, 1 diameter), 9 pack (0 charge), 10 note down every push (0 on), 11 drive (0 offset, 1 most, 2 stiffness), 12 cord (0 length, 1 on, 2 stiffness).
#[no_mangle] pub extern "C" fn world_set(w: &mut World, what: i32, i: usize, f: i32, x: f64) {
    let s = &mut w.sim; match (what, f) { (1, 0) => s.solids[i].p.x = x, (1, 1) => s.solids[i].p.y = x, (1, 2) => s.solids[i].p.z = x, (1, 3) => s.solids[i].on = x != 0.0, (1, 4) => s.solids[i].belt.x = x, (1, 5) => s.solids[i].belt.y = x, (1, 6) => s.solids[i].belt.z = x, (1, 7) => s.solids[i].mu = x, (2, 0) => s.motors[i].kp = x, (2, 1) => s.motors[i].kd = x, (2, 2) => s.motors[i].max = x, (2, 3) => s.motors[i].mode = x as u8,
        (3, _) => s.probes[i].mu = x, (4, 0) => s.wheels[i].mu = x, (4, _) => s.wheels[i].grip = x, (5, 0) => s.env.water = x, (5, 1) => s.env.g = x, (5, 2) => s.env.mu = x, (5, 3) => s.env.wave = x, (5, _) => s.env.rho = x, (6, 0) => s.bodies[i].mass = x, (6, 1) => s.bodies[i].friction = x, (6, 2) => s.bodies[i].lo = x, (6, _) => s.bodies[i].hi = x, (7, _) => w.tick = x, (8, 0) => s.rotors[i].imax = x, (8, _) => s.rotors[i].d = x, (9, _) => s.packs[i].soc = x, (10, _) => s.feel = x != 0.0, (11, 0) => s.drives[i].at = x, (11, 1) => s.drives[i].max = x, (11, _) => s.drives[i].k = x, (12, 0) => s.cords[i].len = x, (12, 1) => s.cords[i].on = x != 0.0, (12, _) => s.cords[i].k = x, _ => {} }
}
#[no_mangle] pub extern "C" fn world_seed(w: &mut World, s: f64) { w.sim.seed(s as u64) }
#[no_mangle] pub extern "C" fn walk_want(w: &mut World, i: usize, x: f64, y: f64, turn: f64, up: f64, roll: f64, pitch: f64, on: i32) { if let Some(k) = w.walkers.get_mut(i) { k.want = v3(x, y, turn); k.pose = v3(up, roll, pitch); k.on = on != 0; } }
/// Fell, moving, steps, how far through the step, which feet are up, facing, tipping point, next step, speed, then the gait.
#[no_mangle] pub extern "C" fn walk_look(w: &World, i: usize) -> usize { let k = &w.walkers[i]; let v = k.velocity(); let mut o = vec![k.fell as i32 as f64, k.moving as i32 as f64, k.steps as f64, k.t / k.gait.period.max(1e-6), k.swing as f64, k.yaw, k.tip.x, k.tip.y, k.tip.z, k.plan.x, k.plan.y, k.plan.z, v.x, v.y, v.z]; o.extend(k.gait.list()); give(o) }
/// Picks a fallen robot up and stands it where it is.
#[no_mangle] pub extern "C" fn walk_up(w: &mut World, i: usize) { let base = w.walkers[i].base; let q = w.sim.bodies[base].qi; let v = w.sim.bodies[base].vi; let yaw = w.walkers[i].yaw; let z = w.walkers[i].gait.height; let (x, y) = (w.sim.q[q], w.sim.q[q + 1]); let g = w.sim.ground_at(x, y).0; w.sim.q[q + 2] = g + z + 0.002; let h = Quat::of(M3::turn(V3::Z, yaw)); w.sim.q[q + 3] = h.w; w.sim.q[q + 4] = h.x; w.sim.q[q + 5] = h.y; w.sim.q[q + 6] = h.z; w.sim.v[v..].iter_mut().for_each(|a| *a = 0.0); let legs = w.walkers[i].legs.clone(); for l in &legs { for (k, &b) in l.chain.iter().enumerate() { if w.sim.bodies[b].kind == Kind::Hinge { let q = w.sim.bodies[b].qi; w.sim.q[q] = l.rest[k]; } } } let spec: Vec<_> = legs.iter().map(|l| (l.foot, l.sole, l.flat, l.group)).collect(); let gait = w.walkers[i].gait; w.sim.pose(); w.walkers[i] = Walker::new(&mut w.sim, base, &spec, gait); }

/// Learning to walk, a round at a time so the page can show it.
pub struct School { start: World, tune: crate::tune::Tune, fast: f64, walker: usize }
impl School { fn mark(&self, g: Gait) -> Marks { let mut s = self.start.sim.clone(); let mut w = self.start.walkers[self.walker].clone(); w.gait = g; course(&mut s, &mut w, self.fast, 0.001) } }
#[no_mangle] pub extern "C" fn school_new(p: *const f64, n: usize, fast: f64, size: usize, seed: f64) -> *mut School { match read(list(p, n)) { Ok(w) if !w.walkers.is_empty() => { let (s, lo, hi) = range(&w.walkers[0].gait); own(School { tune: crate::tune::Tune::new(&s, &lo, &hi, 0.12, size, seed as u64), start: w, fast, walker: 0 }) } Ok(_) => { oops("it has no legs".into()); std::ptr::null_mut() } Err(e) => { oops(e); std::ptr::null_mut() } } }
/// One round. Gives back the marks of the best so far, then its gait.
#[no_mangle] pub extern "C" fn school_round(s: &mut School) -> usize { let g = s.tune.ask(); let v: Vec<f64> = g.iter().map(|x| s.mark(Gait::from(x)).cost).collect(); s.tune.tell(&v); school_mark(s) }
#[no_mangle] pub extern "C" fn school_mark(s: &School) -> usize { let b = &s.tune.best.1; let g = Gait::from(b); let m = s.mark(g); let mut o = vec![m.cost, m.fell as i32 as f64, m.ahead, m.back, m.side, m.turn, m.wobble, m.effort]; o.extend(g.list()); give(o) }
#[no_mangle] pub extern "C" fn school_free(s: *mut School) { unsafe { drop(Box::from_raw(s)) } }

// ---- frames ----
/// Nodes (place, held bits, lump, lump spin), members (a, b, kind, three sizes, E, G, density, up, pieces), cases (pull, loads), modes wanted.
#[no_mangle] pub extern "C" fn frame_run(p: *const f64, n: usize) -> usize {
    let t = list(p, n); let mut i = 0; let mut f = Frame::default(); let mut nx = || { let v = t[i]; i += 1; v };
    let nn = nx() as usize; for _ in 0..nn { let p = v3(nx(), nx(), nx()); let k = f.node(p); let bits = nx() as u32; for d in 0..6 { f.fixed[k][d] = bits >> d & 1 == 1; } let (m, j) = (nx(), nx()); if m > 0.0 { f.lumps.push((k, m, j)); } }
    let nm = nx() as usize; let mut from = vec![]; /* One piece can only bend in one simple curve, so it looks a fifth too strong against buckling. That gets four pieces at least, on a copy. */ let mut fine: Option<Frame> = Some(f.clone()); let mut few = false; for k in 0..nm { let (a, b, kind, s1, s2, s3, e, g, rho) = (nx() as usize, nx() as usize, nx() as i32, nx(), nx(), nx(), nx(), nx(), nx()); let up = v3(nx(), nx(), nx()); let n = (nx() as usize).max(1); let sec = match kind { 0 => Section::bar(s1, s2, e, g, rho), 1 => Section::tube(s1, s2, e, g, rho), _ => Section::boxed(s1, s2, s3, e, g, rho) }; if let Some(g) = &mut fine { g.run(a, b, sec, up, n.max(4)); } few |= n < 4; let was = f.members.len(); f.run(a, b, sec, up, n); for _ in was..f.members.len() { from.push(k as f64); } }
    let nc = nx() as usize; let mut cases = vec![]; for _ in 0..nc { let felt = v3(nx(), nx(), nx()); let nl = nx() as usize; let mut loads = vec![]; for _ in 0..nl { let k = nx() as usize; loads.push((k, v3(nx(), nx(), nx()), v3(nx(), nx(), nx()))); } cases.push(Case { loads, felt }); } let want = nx() as usize;
    let mut o = vec![f.nodes.len() as f64, f.members.len() as f64, f.weight()]; for p in &f.nodes { o.extend([p.x, p.y, p.z]); } for (m, k) in f.members.iter().zip(&from) { o.extend([m.a as f64, m.b as f64, *k]); }
    if nc > 0 { let s = match f.solve() { Ok(s) => s, Err(e) => return oops(e) }; let fine = fine.filter(|_| few).and_then(|g| g.solve().ok().map(|s| (g, s))); for c in &cases { let a = f.load(&s, c); for u in &a.move_ { o.extend(u); } o.extend(&a.stress); o.extend(&a.axial); o.push(match &fine { Some((g, s)) => { let a = g.load(s, c); g.buckle(s, &a) } None => f.buckle(&s, &a) }.map_or(0.0, |b| b.0)); o.push(a.reaction.len() as f64); for (n, r, m) in &a.reaction { o.extend([*n as f64, r.x, r.y, r.z, m.x, m.y, m.z]); } } }
    if want > 0 { match f.ring(want) { Ok(r) => { o.push(r.len() as f64); for x in &r { o.push(x.hz); for u in &x.moves { o.extend(u); } } o.extend(r.iter().flat_map(|x| [x.out, x.soft])); } /* The rest still stands without its notes. One less than none says there's a reason to read. */ Err(e) => { oops(e); o.push(-1.0); } } } else { o.push(0.0); } give(o)
}
// ---- flat parts ----
/// Square size, halves (1) or whole, most give next to the solid one, smallest hole, step, rounds. Then each with its count first: sheets (11 numbers), ties (6), what holds it (6), holes (4), and cases of pushes (10 each). No rounds means the holes stay as they are.
/// Gives each hole's size, the weight, and for every case the solid one's give, then share, stress, sheet, x, y, bend and give.
#[no_mangle] pub extern "C" fn sheet_run(p: *const f64, n: usize) -> usize {
    use crate::sheet::*; let t = list(p, n); let mut i = 0; let mut nx = || { let v = t[i]; i += 1; v }; let mut s = Sheets { h: nx(), mirror: nx() > 0.0, ..Default::default() }; let (give_, least, step, rounds) = (nx(), nx(), nx(), nx() as usize);
    for _ in 0..nx() as usize { s.sheets.push(Sheet { x0: nx(), x1: nx(), y0: nx(), y1: nx(), z: nx(), t: nx(), e: nx(), nu: nx(), rho: nx(), ok: nx(), near: nx() }); }
    for held in [false, true] { for _ in 0..nx() as usize { let q = Tie { a: nx() as usize, b: nx() as usize, x: nx(), y: nx(), wx: nx(), wy: nx() }; if held { s.held.push(q) } else { s.ties.push(q) } } }
    for _ in 0..nx() as usize { s.holes.push(Hole { on: nx() as usize, x: nx(), y: nx(), r: nx() }); }
    for _ in 0..nx() as usize { let mut c = vec![]; for _ in 0..nx() as usize { c.push(Push { on: nx() as usize, x: nx(), y: nx(), wx: nx(), wy: nx(), f: [nx(), nx(), nx(), nx(), nx()] }); } s.cases.push(c); }
    let r = if rounds > 0 { s.lighten(give_, least, step, rounds) } else { s.solve().map(|a| (a.clone(), a)) };
    match r { Ok((whole, a)) => { let mut o: Vec<f64> = s.holes.iter().map(|h| h.r).collect(); o.push(s.weight()); for c in 0..s.cases.len() { let w = a.worst[c]; o.extend([whole.give[c], w.0, w.1, w.2 as f64, w.3, w.4, a.far[c], a.give[c]]); } give(o) } Err(e) => oops(e) }
}
// ---- solid parts ----
#[no_mangle] pub extern "C" fn block_new(nx: usize, ny: usize, nz: usize, h: f64, fill: *const u8) -> *mut Block { let mut b = Block::new(nx, ny, nz, h); for (a, f) in b.fill.iter_mut().zip(raw(fill, nx * ny * nz)) { *a = if *f > 0 { 1.0 } else { 0.0 }; } own(b) }
#[no_mangle] pub extern "C" fn block_free(b: *mut Block) { unsafe { drop(Box::from_raw(b)) } }
#[no_mangle] pub extern "C" fn block_hold(b: &mut Block, ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64, bits: i32) -> usize { b.hold(v3(ax, ay, az), v3(bx, by, bz), [bits & 1 != 0, bits & 2 != 0, bits & 4 != 0]) }
#[no_mangle] pub extern "C" fn block_press(b: &mut Block, ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64, fx: f64, fy: f64, fz: f64) -> usize { b.press(v3(ax, ay, az), v3(bx, by, bz), v3(fx, fy, fz)) }
#[no_mangle] pub extern "C" fn block_felt(b: &mut Block, rho: f64, ax: f64, ay: f64, az: f64) { b.felt(rho, v3(ax, ay, az)) }
/// Rounds, what is left over, most movement, worst stress, then three moves and one stress per corner.
#[no_mangle] pub extern "C" fn block_bend(b: &Block, e: f64, nu: f64, tol: f64) -> usize { let br = Brick::new(nu); match b.bend(e, nu, tol, None, &br) { Ok(a) => { let most = a.move_.chunks(3).map(|u| (u[0] * u[0] + u[1] * u[1] + u[2] * u[2]).sqrt()).fold(0.0, f64::max); let worst = a.stress.iter().copied().fold(0.0, f64::max); let mut o = vec![a.rounds as f64, a.left, most, worst]; o.extend(&a.move_); o.extend(&a.stress); give(o) } Err(e) => oops(e) } }
#[no_mangle] pub extern "C" fn block_lighten(b: &mut Block, keep: f64, rounds: usize, held: *const u8) -> usize { let h: Vec<bool> = raw(held, b.fill.len()).iter().map(|x| *x > 0).collect(); match b.lighten(keep, &h, rounds, &Brick::new(0.33), |_, _| true) { Ok(d) => give(d), Err(e) => oops(e) } }
#[no_mangle] pub extern "C" fn warm_run(nx: usize, ny: usize, nz: usize, h: f64, skin: f64, k: *const f64, watts: *const f64, sink: *const f64) -> usize { let n = nx * ny * nz; let mut w = Warm::new(nx, ny, nz, h, skin); w.k.copy_from_slice(list(k, n)); w.watts.copy_from_slice(list(watts, n)); w.sink.copy_from_slice(list(sink, n)); give(w.settle()) }
// ---- wind tunnel ----
#[no_mangle] pub extern "C" fn tunnel_new(nx: usize, ny: usize, nz: usize, shape: *const u8, speed: f64, thick: f64, eddy: f64, sides: i32, floor: i32) -> *mut Tunnel { let s: Vec<bool> = raw(shape, nx * ny * nz).iter().map(|x| *x > 0).collect(); let e = |k: i32| match k { 1 => Edge::Wrap, 2 => Edge::Road, _ => Edge::Open }; own(Tunnel::new(nx, ny, nz, &s, speed as f32, thick as f32, eddy as f32, e(sides), e(floor))) }
#[no_mangle] pub extern "C" fn tunnel_free(t: *mut Tunnel) { unsafe { drop(Box::from_raw(t)) } }
/// Steps so far, then the force averaged over these steps, and how much it swings.
#[no_mangle] pub extern "C" fn tunnel_run(t: &mut Tunnel, n: usize) -> usize { let (mut a, mut b) = (V3::ZERO, V3::ZERO); for _ in 0..n { t.step(); let f = t.force; a += f; b += v3(f.x * f.x, f.y * f.y, f.z * f.z); } let k = 1.0 / n as f64; let m = a * k; let s = b * k - v3(m.x * m.x, m.y * m.y, m.z * m.z); give(vec![t.steps as f64, m.x, m.y, m.z, s.x.max(0.0).sqrt(), s.y.max(0.0).sqrt(), s.z.max(0.0).sqrt()]) }
/// Air speed (three numbers, as a share of the wind) on every `skip`th cell.
#[no_mangle] pub extern "C" fn tunnel_wind(t: &Tunnel, skip: usize) -> usize { let mut o = vec![]; let k = 1.0 / t.speed as f64; for z in (0..t.nz).step_by(skip) { for y in (0..t.ny).step_by(skip) { for x in (0..t.nx).step_by(skip) { let u = t.wind(x, y, z) * k; o.extend([u.x, u.y, u.z]); } } } give(o) }
/// Pressure of the air touching the shape: cell x, y, z and pressure.
#[no_mangle] pub extern "C" fn tunnel_skin(t: &Tunnel) -> usize { give(t.skin().into_iter().flat_map(|(x, y, z, p)| [x as f64, y as f64, z as f64, p]).collect()) }
// ---- airflow round a whole aircraft ----
/// Box edges (how many, then where) along x, y and z; Mach number, 1 for the left half only; sheets: front edge at root and tip, two chords, two twists, two thicknesses, camber, flap (1 if it has one, from, to, share, control, way), up, strips, 1 for a section shaped for speed;
/// bodies: how far to the side, rings, then five numbers each; discs: place, axis, radius, push over the wind's pressure and the disc's area.
#[no_mangle] pub extern "C" fn euler_new(p: *const f64, n: usize) -> *mut Euler {
    let t = list(p, n); let mut i = 0; let mut nx = || { let v = t[i]; i += 1; v }; let faces: [Vec<f64>; 3] = std::array::from_fn(|_| { let k = nx() as usize; (0..k).map(|_| nx()).collect() }); let (mach, half) = (nx(), nx() != 0.0);
    let k = nx() as usize; let sheets = (0..k).map(|_| { let a = v3(nx(), nx(), nx()); let b = v3(nx(), nx(), nx()); let (chord, twist, thick) = ([nx(), nx()], [nx(), nx()], [nx(), nx()]); let camber = nx(); let f = [nx(), nx(), nx(), nx(), nx(), nx()]; Sheet { a, b, chord, twist, thick, camber, flap: if f[0] != 0.0 { Some((f[1], f[2], f[3], f[4] as usize, f[5])) } else { None }, up: v3(nx(), nx(), nx()), bend: vec![0.0; nx() as usize], swift: nx() != 0.0 } }).collect();
    let k = nx() as usize; let hulls = (0..k).map(|_| { let y = nx(); let r = nx() as usize; Skin { y, rings: (0..r).map(|_| [nx(), nx(), nx(), nx(), nx()]).collect() } }).collect(); let k = nx() as usize; let discs = (0..k).map(|_| Fan { at: v3(nx(), nx(), nx()), axis: v3(nx(), nx(), nx()), r: nx(), push: nx() }).collect(); own(Euler::new(faces, mach, half, sheets, hulls, discs))
}
#[no_mangle] pub extern "C" fn euler_free(e: *mut Euler) { unsafe { drop(Box::from_raw(e)) } }
/// Nose up, nose to the side, turning rates for each metre flown, the point it turns about, four controls, then the extra nose up of every strip of every sheet in turn. The air carries on from where it was.
#[no_mangle] pub extern "C" fn euler_set(e: &mut Euler, p: *const f64, n: usize) { let t = list(p, n); e.alpha = t[0]; e.beta = t[1]; e.spin = v3(t[2], t[3], t[4]); e.about = v3(t[5], t[6], t[7]); e.ctrl.copy_from_slice(&t[8..12]); let mut i = 12; for s in &mut e.sheets { for b in &mut s.bend { if i < n { *b = t[i]; i += 1; } } } e.lean(); }
#[no_mangle] pub extern "C" fn euler_calm(e: &mut Euler) { e.calm() }
#[no_mangle] pub extern "C" fn euler_from(e: &mut Euler, o: &Euler) { e.from(o) }
/// Steps so far, how much is still changing, then push and twist on everything and on bodies alone, swirl drag and shock drag. All over the wind's pressure.
#[no_mangle] pub extern "C" fn euler_run(e: &mut Euler, steps: usize) -> usize { e.run(steps); if !e.left.is_finite() { return oops("The airflow sums ran away.".into()); } let mut o = vec![e.steps as f64, e.left]; for v in e.force() { o.extend([v.x, v.y, v.z]); } o.extend(e.drags()); give(o) }
/// Seven numbers for each strip: place, area, push square to it, push along it, nose-up twist about its quarter chord.
#[no_mangle] pub extern "C" fn euler_strips(e: &Euler, id: usize) -> usize { give(e.strips(id).into_iter().flatten().collect()) }
/// Nine numbers for each face the air touches: place, which way it faces, area, pressure, sheet.
#[no_mangle] pub extern "C" fn euler_skin(e: &Euler) -> usize { give(e.skin().into_iter().flatten().collect()) }
/// Share of the chord, pressure on top, pressure underneath.
#[no_mangle] pub extern "C" fn euler_section(e: &Euler, id: usize, f: f64) -> usize { give(e.section(id, f).into_iter().flatten().collect()) }
/// Speed over the speed of sound and pressure at every place asked for. Inside a body both are NaN.
#[no_mangle] pub extern "C" fn euler_look(e: &Euler, p: *const f64, n: usize) -> usize { give(list(p, n).chunks_exact(3).flat_map(|q| { let (m, c) = e.look(V3::from(q)).unwrap_or((f64::NAN, f64::NAN)); [m, c] }).collect()) }
/// Follows the air from each place asked for: how many points, then place and speed over the wind's, for each line in turn.
#[no_mangle] pub extern "C" fn euler_lines(e: &Euler, p: *const f64, n: usize, step: f64, most: usize) -> usize { give(list(p, n).chunks_exact(3).flat_map(|q| { let l = e.line(V3::from(q), step, most); let mut o = vec![l.len() as f64]; o.extend(l.into_iter().flatten()); o }).collect()) }
// ---- wings, propellers, jets ----
/// Patches (13 numbers each), how many are wing, point to take moments about, then flights: alpha, beta, spin rates, three controls.
#[no_mangle] pub extern "C" fn wing_run(p: *const f64, n: usize) -> usize {
    let t = list(p, n); let np = t[0] as usize; let ps: Vec<Patch> = (0..np).map(|i| { let a = &t[1 + i * 16..]; Patch { lead: [v3(a[0], a[1], a[2]), v3(a[3], a[4], a[5])], chord: [a[6], a[7]], twist: [a[8], a[9]], ns: a[10] as usize, nc: a[11] as usize, flap: a[12], channel: a[13] as i32, mirror: a[14], tip: a[15] != 0.0 } }).collect(); let r = &t[1 + np * 16..]; let about = v3(r[1], r[2], r[3]); let nf = r[4] as usize;
    let l = match Lattice::new(&ps, r[0] as usize) { Ok(l) => l, Err(e) => return oops(e) }; let (cla, np, k) = l.summary(about); let mut o = vec![l.area, cla, np, k]; for i in 0..nf { let a = &r[5 + i * 8..]; let f = l.fly(a[0], a[1], v3(a[2], a[3], a[4]), &a[5..8], about); o.extend([f.f.x, f.f.y, f.f.z, f.m.x, f.m.y, f.m.z, f.drag, f.strips.len() as f64]); for (p, m, area, lift) in &f.strips { o.extend([*p as f64, m.x, m.y, m.z, *area, *lift]); } } give(o)
}
/// Thrust and torque numbers over advance ratio for a propeller known only by its label.
#[no_mangle] pub extern "C" fn prop_table(d: f64, pitch: f64, blades: f64, wide: i32, n: f64, j0: f64, dj: f64, count: usize, rho: f64) -> usize { let (mut a, b) = Prop::label(d, pitch, blades, wide != 0).table(n, j0, dj, count, rho); a.extend(b); give(a) }
#[no_mangle] pub extern "C" fn prop_run(d: f64, pitch: f64, blades: f64, wide: i32, n: f64, v: f64, rho: f64) -> usize { let s = Prop::label(d, pitch, blades, wide != 0).run(n, v, rho); give(vec![s.thrust, s.torque, s.ct, s.cp]) }
#[no_mangle] pub extern "C" fn jet_run(ratio: f64, hot: f64, flow: f64, squeeze: f64, drive: f64, burn: f64, share: f64, v: f64, t0: f64, p0: f64) -> usize { let b = Turbine { ratio, hot, flow, squeeze, drive, burn }.run(share, v, t0, p0); give(vec![b.thrust, b.fuel, b.exhaust, b.egt]) }
// ---- shapes ----
#[no_mangle] pub extern "C" fn mesh_new(v: *const f32, nv: usize, t: *const u32, nt: usize) -> *mut Mesh { let (v, t) = unsafe { (std::slice::from_raw_parts(v, nv * 3), std::slice::from_raw_parts(t, nt * 3)) }; own(Mesh { v: v.chunks(3).map(|a| v3(a[0] as f64, a[1] as f64, a[2] as f64)).collect(), t: t.chunks(3).map(|a| [a[0], a[1], a[2]]).collect() }) }
#[no_mangle] pub extern "C" fn mesh_free(m: *mut Mesh) { unsafe { drop(Box::from_raw(m)) } }
#[no_mangle] pub extern "C" fn mesh_bulk(m: &Mesh) -> usize { let (v, c, i) = m.bulk(); let (a, b) = m.size(); give(vec![v, c.x, c.y, c.z, i.0.x, i.1.y, i.2.z, i.0.y, i.0.z, i.1.z, m.area(), a.x, a.y, a.z, b.x, b.y, b.z]) }
#[no_mangle] pub extern "C" fn mesh_cubes(m: &Mesh, h: f64, a: usize, b: usize, c: usize, d: usize, e: usize, f: usize) -> usize { let k = m.cubes(h, [a, b, c, d, e, f]); unsafe { *BYTES.0.get() = k.on.iter().map(|x| *x as u8).collect(); } give(vec![k.nx as f64, k.ny as f64, k.nz as f64, k.lo.x, k.lo.y, k.lo.z, k.count() as f64]) }
#[no_mangle] pub extern "C" fn mesh_print(m: &Mesh, h: f64, span: f64) -> usize { give(m.print(h, span).iter().flat_map(|w| [w.up as f64, w.tall, w.foot, w.prop, w.hang, w.cost]).collect()) }
#[no_mangle] pub extern "C" fn mesh_thin(m: &Mesh, tries: usize) -> usize { let (t, p) = m.thinnest(tries); give(vec![t, p.x, p.y, p.z]) }

pub mod grown {
use super::{give, list, oops, own, raw, BYTES}; use crate::{field::*, math::*, mesh::Mesh};


// ---- shapes as distances, and the quick solver ----
fn put<T>(v: &[T]) -> usize { let b = unsafe { std::slice::from_raw_parts(v.as_ptr() as *const u8, std::mem::size_of_val(v)) }; unsafe { *BYTES.0.get() = b.to_vec(); } v.len() }
fn floats<'a>(p: *const f32, n: usize) -> &'a [f32] { if n == 0 { &[] } else { unsafe { std::slice::from_raw_parts(p, n) } } }
#[no_mangle] pub extern "C" fn field_of(m: &Mesh, h: f64, pad: usize) -> *mut Field { let r = Field::room(m, h, pad); own(Field::of(m, r.n, h, r.lo, 2.5, true)) }
#[no_mangle] pub extern "C" fn field_as(like: &Field, m: &Mesh, deep: i32) -> *mut Field { own(Field::of(m, like.n, like.h, like.lo, 4.0, deep != 0)) }
/// For every point, the number that belongs to the nearest triangle of a shape. `v` has one for each.
#[no_mangle] pub extern "C" fn field_tag(like: &Field, m: &Mesh, v: *const f32) -> *mut Field { let (mut f, who) = Field::near(m, like.n, like.h, like.lo, 2.5, true); let v = floats(v, m.t.len()); for (f, w) in f.v.iter_mut().zip(who) { *f = v.get(w as usize).copied().unwrap_or(0.0); } own(f) }
#[no_mangle] pub extern "C" fn field_copy(f: &Field) -> *mut Field { own(f.clone()) }
#[no_mangle] pub extern "C" fn field_free(f: *mut Field) { unsafe { drop(Box::from_raw(f)) } }
#[no_mangle] pub extern "C" fn field_look(f: &Field) -> usize { give(vec![f.n[0] as f64, f.n[1] as f64, f.n[2] as f64, f.h, f.lo.x, f.lo.y, f.lo.z, f.volume()]) }
#[no_mangle] pub extern "C" fn field_read(f: &Field) -> usize { put(&f.v) }
#[no_mangle] pub extern "C" fn field_flip(f: &mut Field) { for v in &mut f.v { *v = -*v; } }
#[no_mangle] pub extern "C" fn field_grow(f: &mut Field, d: f64, by: Option<&Field>) { let d = d as f32; match by { Some(b) => for (v, b) in f.v.iter_mut().zip(&b.v) { *v -= b * d; }, None => for v in &mut f.v { *v -= d; } } }
/// 0 joins two shapes, 1 keeps what they share, 2 cuts the second from the first. `k` rounds the corner between them.
#[no_mangle] pub extern "C" fn field_mix(f: &mut Field, o: &Field, how: i32, k: f64) { let k = k as f32; for (v, o) in f.v.iter_mut().zip(&o.v) { *v = match how { 0 => soft(*v, *o, k), 1 => -soft(-*v, -*o, k), _ => -soft(-*v, *o, k) }; } }
#[no_mangle] pub extern "C" fn field_lattice(like: &Field, kind: usize, cell: f64, tall: f64, up: usize, wall: f64, by: Option<&Field>, side: usize) -> *mut Field { own(like.filled(KINDS[kind.min(5)], cell as f32, tall as f32, up, wall as f32, by, side)) }
#[no_mangle] pub extern "C" fn field_spread(like: &Field, nx: usize, ny: usize, nz: usize, h: f64, x: f64, y: f64, z: f64, v: *const f32) -> *mut Field { own(like.spread([nx, ny, nz], h, v3(x, y, z), floats(v, nx * ny * nz))) }
#[no_mangle] pub extern "C" fn field_sample(f: &Field, nx: usize, ny: usize, nz: usize, h: f64, x: f64, y: f64, z: f64) -> usize { put(&f.sample([nx, ny, nz], h, v3(x, y, z))) }
#[no_mangle] pub extern "C" fn field_thick(f: &Field, reach: f64) -> *mut Field { own(f.thick(reach)) }
#[no_mangle] pub extern "C" fn field_trim(f: &mut Field, part: &Field, r: f64) { f.trim(part, r) }
#[no_mangle] pub extern "C" fn field_tie(f: &mut Field, part: &Field, pads: &Field, r: f64) -> usize { f.tie(part, pads, r) }
#[no_mangle] pub extern "C" fn field_prune(f: &mut Field, part: &Field, pads: &Field) -> usize { f.prune(part, pads) }
#[no_mangle] pub extern "C" fn field_firm(f: &Field, part: &Field, r: f64) -> *mut Field { own(f.firm(part, r)) }
#[no_mangle] pub extern "C" fn field_level(f: &mut Field, part: &Field, pads: &Field, keep: f64, deep: f64) { f.level(part, pads, keep, deep as f32) }
#[no_mangle] pub extern "C" fn field_hollow(f: &Field, part: &Field, pads: &Field, tiny: usize) -> *mut Field { own(f.hollow(part, pads, tiny)) }
#[no_mangle] pub extern "C" fn field_mesh(f: &Field, fill: i32, rounds: usize, tiny: f64) -> usize { let m = f.mesh(fill != 0, rounds); let m = if tiny >= 0.0 { sift(m, tiny) } else { m }; let mut b: Vec<u32> = Vec::with_capacity((m.v.len() + m.t.len()) * 3); for p in &m.v { b.extend([p.x, p.y, p.z].map(|v| (v as f32).to_bits())); } for t in &m.t { b.extend(t); } put(&b); give(vec![m.v.len() as f64, m.t.len() as f64]) }
#[no_mangle] pub extern "C" fn mesh_share(m: &Mesh, nx: usize, ny: usize, nz: usize, h: f64, x: f64, y: f64, z: f64, sub: usize) -> usize { put(&share(m, [nx, ny, nz], h, v3(x, y, z), sub)) }

#[no_mangle] pub extern "C" fn press_new(nx: usize, ny: usize, nz: usize, h: f64, e: f64, nu: f64, fill: *const f32) -> *mut Press { own(Press::new([nx, ny, nz], h, e, nu, floats(fill, nx * ny * nz))) }
#[no_mangle] pub extern "C" fn press_free(p: *mut Press) { unsafe { drop(Box::from_raw(p)) } }
#[no_mangle] pub extern "C" fn press_stuff(p: &mut Press, fill: *const f32) { let n = p.n[0] * p.n[1] * p.n[2]; p.stuff(floats(fill, n)) }
/// How much of each cube is there, when `press_stuff` was told how stiff they are.
#[no_mangle] pub extern "C" fn press_there(p: &mut Press, share: *const f32) { let n = p.n[0] * p.n[1] * p.n[2]; p.there(floats(share, n)) }
#[no_mangle] pub extern "C" fn press_hold(p: &mut Press, ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64, bits: i32) -> usize { p.hold(v3(ax, ay, az), v3(bx, by, bz), [bits & 1 != 0, bits & 2 != 0, bits & 4 != 0], V3::ZERO) }
#[no_mangle] pub extern "C" fn press_push(p: &mut Press, ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64, fx: f64, fy: f64, fz: f64) -> usize { p.push(v3(ax, ay, az), v3(bx, by, bz), v3(fx, fy, fz)) }
#[no_mangle] pub extern "C" fn press_loose(p: &mut Press) -> usize { p.loose() }
#[no_mangle] pub extern "C" fn press_solve(p: &mut Press, tol: f64, most: usize) -> usize { let (n, left) = p.solve(tol, most); give(vec![n as f64, left]) }
#[no_mangle] pub extern "C" fn press_hurt(p: &Press, bond: f64, spread: f64) -> usize { let u = p.hurt(bond, spread); let mut o = vec![u.far, u.give, u.worst[0], u.worst[1], u.worst[2], u.peak[0], u.peak[1], u.peak[2]]; for a in &u.at { o.extend([a.x, a.y, a.z]); } o.push(p.live() as f64); give(o) }
/// The same for layers lying across any direction, of length one: [far, give, worst, peak, where, cubes].
#[no_mangle] pub extern "C" fn press_across(p: &Press, bond: f64, spread: f64, x: f64, y: f64, z: f64) -> usize { let u = p.hurt_across(bond, spread, v3(x, y, z)); let a = u.at[0]; give(vec![u.far, u.give, u.worst[0], u.peak[0], a.x, a.y, a.z, p.live() as f64, u.layers as u8 as f64]) }
#[no_mangle] pub extern "C" fn press_bow(p: &mut Press, need: f64, tol: f64, most: usize) -> usize { let (n, at, it) = p.bow(need, tol, most); give(vec![n, at.x, at.y, at.z, it as f64]) }
#[no_mangle] pub extern "C" fn press_felt(p: &Press, bond: f64, up: usize) -> usize { put(&p.felt_by(bond, up)) }
/// The same at every corner, for colouring. Then how each corner moved, three numbers each.
#[no_mangle] pub extern "C" fn press_points(p: &Press, bond: f64, up: usize) -> usize { put(&p.points(bond, up)) }
#[no_mangle] pub extern "C" fn press_paint(p: &Press, bond: f64, x: f64, y: f64, z: f64) -> usize { put(&p.points_across(bond, v3(x, y, z))) }
#[no_mangle] pub extern "C" fn press_moves(p: &Press) -> usize { give(p.moves()) }
#[no_mangle] pub extern "C" fn press_squeeze(p: &Press, reach: f64) -> usize { put(&p.squeeze(reach)) }
#[no_mangle] pub extern "C" fn press_lighten(p: &mut Press, there: *const f32, stay: *const u8, deep: *const f32, thin: f64, keep: f64, rounds: usize, from: *const f32) -> usize { let n = p.n[0] * p.n[1] * p.n[2]; match p.lighten(floats(there, n), raw(stay, n), floats(deep, n), thin as f32, keep, rounds, if from.is_null() { None } else { Some(floats(from, n)) }, |_, _| ()) { Ok(d) => put(&d), Err(e) => oops(e) } }
/// `t` is [step, kind or -1, cell, tall, thinnest and thickest wall, thinnest and thickest skin, stress limit, bond between layers, which way is up, spare against buckling].
#[no_mangle] pub extern "C" fn press_walls(p: &mut Press, deep: *const f32, pad: *const f32, there: *const f32, wide: *const f32, t: *const f64, rounds: usize) -> usize {
    let n = p.n[0] * p.n[1] * p.n[2]; let t = list(t, 12); let f = |i: usize| t[i] as f32; let j = Job { deep: floats(deep, n), pad: floats(pad, n), there: floats(there, n), wide: if wide.is_null() { None } else { Some(floats(wide, n)) }, h: f(0), kind: if t[1] < 0.0 { None } else { Some(KINDS[(t[1] as usize).min(5)]) }, cell: f(2), tall: f(3), wall: [f(4), f(5)], skin: [f(6), f(7)], limit: f(8), bond: t[9], up: t[10] as usize, spare: f(11) };
    match p.walls(&j, rounds) { Ok((mut w, s)) => { w.extend(s); put(&w) } Err(e) => oops(e) }
}
}

// ---- antennas ----
/// What a transmitter sends, put through what's in its way and read back. `t` is [kind, bits a second, hertz either side, softness, spreading, LoRa's band, hertz it takes up, symbols, seed, samples to a symbol,
/// oscillator 0 or 1, dBc in a hertz, hertz away, seed, amplifier 0 or 1, drive dB, sharpness, slip in radians, noise 0 or 1, dB for each bit, seed, read it back 0 or 1, most dots, spectrum size or 0].
/// Back come [peak over average before anything touched it, samples a second, share wrong, of how many, how far out or -1, dots, (across, up) each, spectrum length, power each].
#[no_mangle] pub extern "C" fn signal_run(t: *const f64, n: usize) -> usize {
    use crate::signal::*; let t = list(t, n); if t.len() < 24 || t[0] as usize >= KINDS.len() { return oops("That isn't a signal it knows.".into()); }
    let s = Sort { kind: KINDS[t[0] as usize], rate: t[1], dev: t[2], soft: t[3], sf: (t[4] as u32).clamp(5, 12), wide: t[5], room: t[6] }; let mut b = burst(s, (t[7] as usize).clamp(1, 200_000), t[8] as u32, (t[9] as usize).clamp(2, 64)); let mut o = vec![b.peaks(), b.fs];
    if t[10] > 0.0 { b.wander(t[11], t[12], t[13] as u32); } if t[14] > 0.0 { b.bend(t[15], t[16], t[17]); } if t[18] > 0.0 { b.noisy(t[19], t[20] as u32); }
    let h = if t[21] > 0.0 { b.hear() } else { Heard::default() }; let dots = &h.dots[..h.dots.len().min(t[22] as usize)]; o.extend([h.wrong, h.of as f64, h.evm.unwrap_or(-1.0), dots.len() as f64]); for d in dots { o.extend([d.re, d.im]); }
    let p = if t[23] > 0.0 { b.spectrum((t[23] as usize).next_power_of_two()) } else { vec![] }; o.push(p.len() as f64); o.extend(p); give(o)
}
/// Parts for a class E output stage, and what it settles to: [ohms, feed coil, across, coil, cap, watts, share, highest volts, volts as it turns on, their slope].
#[no_mangle] pub extern "C" fn stage_design(watts: f64, volts: f64, hz: f64, on: f64, q: f64, feed: f64, coil_q: f64) -> usize { if !(watts > 0.0 && volts > 0.0 && hz > 0.0 && q > 1.8) { return oops("That isn't a stage it can design.".into()); } let (s, k) = crate::stage::design(watts, volts, hz, on, q, feed, coil_q); give(vec![s.r, s.feed, s.across, s.coil, s.cap, k.p, k.good, k.peak, k.slam, k.slope]) }
/// Wire antennas. `t` is [hertz, longest piece, ground 0 none 1 metal 2 soil, how much it holds a field, S/m, wires, (ax ay az bx by bz radius S/m) each, feeds, (wire, share along, volts re, im) each,
/// parts, (wire, share along, ohms, henries, farads, side by side) each, steps down, steps round, spots, (x y z) each]. Back come [pieces, feeds, watts in, lost in wire, lost in parts], each feed's volts and amps,
/// each piece's ends, radius, wire and currents, then if there are steps [watts out, strongest, down, round] and the far field, then volts and amps a metre at each spot.
#[no_mangle] pub extern "C" fn wires_run(t: *const f64, n: usize) -> usize {
    use crate::{cx::*, wires::*}; let t = list(t, n); let mut i = 0; let mut take = |k: usize| { i += k; &t[i - k..i] };
    let h = take(6).to_vec(); let ground = match h[2] as i32 { 1 => Ground::Perfect, 2 => Ground::Soil(h[3], h[4]), _ => Ground::None }; let wires: Vec<Wire> = (0..h[5] as usize).map(|_| { let w = take(8); Wire { a: V3::from(&w[0..]), b: V3::from(&w[3..]), r: w[6], sigma: w[7] } }).collect();
    let k = take(1)[0] as usize; let (feeds, volts): (Vec<Spot>, Vec<Cx>) = (0..k).map(|_| { let f = take(4); (Spot { wire: f[0] as usize, at: f[1] }, cx(f[2], f[3])) }).unzip(); let k = take(1)[0] as usize; let loads: Vec<Load> = (0..k).map(|_| { let l = take(6); Load { spot: Spot { wire: l[0] as usize, at: l[1] }, r: l[2], l: l[3], c: l[4], side: l[5] != 0.0 } }).collect(); let (nt, np) = { let s = take(2); (s[0] as usize, s[1] as usize) }; let k = take(1)[0] as usize; let spots: Vec<V3> = (0..k).map(|_| V3::from(take(3))).collect();
    let net = match Net::new(&wires, &feeds, &loads, ground, h[1]) { Ok(n) => n, Err(e) => return oops(e) }; let l = match net.light(h[0], &volts) { Ok(l) => l, Err(e) => return oops(e) }; let mut o = vec![net.pieces() as f64, l.ports.len() as f64, l.put, l.wire, l.load]; for (v, i) in &l.ports { o.extend([v.re, v.im, i.re, i.im]); }
    for (i, a) in l.amps.iter().enumerate() { let (p, q, r) = net.piece(i); o.extend([p.x, p.y, p.z, q.x, q.y, q.z, r, net.from[i] as f64, a[0].re, a[0].im, a[1].re, a[1].im]); }
    if nt > 0 { round(&mut o, |t, p| net.far(&l, t, p), ground != Ground::None, nt, np); } for s in &spots { let (e, h) = net.near(&l, *s); o.extend([e, h]); } give(o)
}
/// The far field on a grid of angles, after how much goes out in all and where the most of it goes.
fn round(o: &mut Vec<f64>, far: impl Fn(f64, f64) -> [crate::cx::Cx; 2], half: bool, nt: usize, np: usize) {
    use std::f64::consts::PI; let top = if half { PI * 0.5 } else { PI }; let all: Vec<_> = (0..=nt).flat_map(|i| (0..np).map(move |j| (i, j))).map(|(i, j)| far(top * i as f64 / nt as f64, 2.0 * PI * j as f64 / np as f64)).collect(); let step = |v: f64, d: f64| (v / d).round() as usize;
    let (sum, best, th, ph) = crate::wires::total(|t, p| all[step(t, top / nt as f64).min(nt) * np + step(p, 2.0 * PI / np as f64) % np], half, nt, np); o.extend([sum, best, th, ph]); for e in &all { o.extend([e[0].re, e[0].im, e[1].re, e[1].im]); }
}
/// Printed antennas. `t` is [from hertz, to, at, smallest box, boxes to a wave, air, S/m of metal, slabs, (lo hi, held, lost) each, pieces of metal, (0 lo hi | 1 height points x y…) each, feed lo hi, axis, ohms].
#[no_mangle] pub extern "C" fn waves_new(t: *const f64, n: usize) -> *mut crate::waves::Waves {
    use crate::waves::*; let t = list(t, n); let mut i = 0; let mut take = |k: usize| { i += k; &t[i - k..i] }; let h = take(8).to_vec(); let slabs = (0..h[7] as usize).map(|_| { let s = take(8); Slab { lo: V3::from(&s[0..]), hi: V3::from(&s[3..]), eps: s[6], tan: s[7] } }).collect();
    let k = take(1)[0] as usize; let metal = (0..k).map(|_| if take(1)[0] == 0.0 { let m = take(6); Metal::Box(V3::from(&m[0..]), V3::from(&m[3..])) } else { let m = take(2).to_vec(); Metal::Flat(take(2 * m[1] as usize).chunks_exact(2).map(|p| [p[0], p[1]]).collect(), m[0]) }).collect(); let p = take(8);
    match Waves::new(&Job { slabs, metal, port: Port { lo: V3::from(&p[0..]), hi: V3::from(&p[3..]), axis: p[6] as usize, ohms: p[7] }, from: h[0], to: h[1], at: h[2], fine: h[3], coarse: h[4], air: h[5], sigma: h[6] }) { Ok(w) => own(w), Err(e) => { oops(e); std::ptr::null_mut() } }
}
#[no_mangle] pub extern "C" fn waves_free(w: *mut crate::waves::Waves) { unsafe { drop(Box::from_raw(w)) } }
/// How many boxes each way, the length of a step, then where the walls are.
#[no_mangle] pub extern "C" fn waves_grid(w: &crate::waves::Waves) -> usize { let mut o = vec![w.n[0] as f64, w.n[1] as f64, w.n[2] as f64, w.dt]; for l in &w.x { o.extend(l); } give(o) }
/// Steps so far, the share of the burst that's still in there, and whether it's over.
#[no_mangle] pub extern "C" fn waves_run(w: &mut crate::waves::Waves, steps: usize) -> usize { let done = w.run(steps); if !w.share.is_finite() { return oops("The sums ran away.".into()); } give(vec![w.step as f64, w.share, done as u8 as f64]) }
#[no_mangle] pub extern "C" fn waves_port(w: &crate::waves::Waves, hz: *const f64, n: usize) -> usize { give(list(hz, n).iter().flat_map(|&f| { let (v, i) = w.port(f); [v.re, v.im, i.re, i.im] }).collect()) }
/// [watts in, lost in metal, watts out, strongest, down, round], then the far field.
#[no_mangle] pub extern "C" fn waves_far(w: &crate::waves::Waves, nt: usize, np: usize) -> usize { let mut o = vec![w.put(), w.warm()]; round(&mut o, |t, p| w.far(t, p), false, nt, np); give(o) }
/// For each sheet of metal its height and then amps a metre in every box across it, -1 where there's no metal.
#[no_mangle] pub extern "C" fn waves_skins(w: &crate::waves::Waves) -> usize { let l = w.skins(); let mut o = vec![l.len() as f64]; for (z, a) in l { o.push(z); o.extend(a); } give(o) }

// ---- container chop shop ----
/// Reaching, carrying trays and the times for one layout of a container shop. See reach.rs.
#[no_mangle] pub extern "C" fn shop_reach_run(p: *const f64, n: usize) -> usize { match crate::reach::shop_reach(list(p, n)) { Ok(v) => give(v), Err(e) => oops(e) } }

#[no_mangle] pub extern "C" fn room_new(p: *const f64, n: usize) -> *mut crate::room::Room { match crate::room::Room::new(list(p, n)) { Ok(r) => own(r), Err(e) => { oops(e); std::ptr::null_mut() } } }
#[no_mangle] pub extern "C" fn room_run(r: &mut crate::room::Room) -> usize { match r.run() { Ok(v) => give(v), Err(e) => oops(e) } }
#[no_mangle] pub extern "C" fn room_free(r: *mut crate::room::Room) { if !r.is_null() { unsafe { drop(Box::from_raw(r)) } } }

#[cfg(test)]
mod put_ {
    use super::*;
    /// A shelf that never moves, then a block that does. Putting the shelf somewhere must leave the block alone.
    #[test] fn a_fixed_body_moves_nothing_else() {
        let mut sim = Sim::new(); let still = M3::diag(0.1, 0.1, 0.1); let shelf = sim.add(Body::new(-1, Kind::Fixed, V3::Z, v3(1.0, 0.0, 0.5), 4.0, V3::ZERO, still)); let block = sim.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, 0.3), 0.1, V3::ZERO, still)); sim.pose();
        let (q, p) = (sim.q.clone(), sim.bodies[block].p); let mut w = World { sim, walkers: vec![], inp: vec![], tick: 0.01, next: 0.0 }; w.sim.v.iter_mut().for_each(|x| *x = 0.5); let v = w.sim.v.clone(); let to = [9.0, 9.0, 9.0, 0.0, 1.0, 0.0, 0.0];
        world_put(&mut w, shelf, to.as_ptr(), 7, 1); world_speed(&mut w, shelf, to.as_ptr(), 6); w.sim.pose(); assert_eq!(w.sim.q, q, "the block's place was written over"); assert_eq!(w.sim.v, v, "the block's speed was written over"); assert_eq!(w.sim.bodies[block].p.x, p.x);
        world_put(&mut w, block, to.as_ptr(), 7, 1); w.sim.pose(); assert_eq!(w.sim.bodies[block].p.x, 9.0); assert!(w.sim.v.iter().all(|x| *x == 0.0));
    }
}
