//! The wind tunnel on the graphics chip. The sums are the engine's own, written out for the chip by engine/src/chip.rs, and `metal` in cocoa.rs runs them.
//! The chip works in shorter numbers and adds up in another order than Rust does, so the answers differ a little. The tests hold them to published answers, and to Rust's.
use crate::cocoa::metal::{self, Block, List, Sent, Sum};
use engine::{chip::{Chip, Job, Talk, GROUP, LOG, NAMES}, fluid::Edge};
use std::{array::from_fn, collections::VecDeque, rc::Rc};

/// About how long one piece of work should take, in seconds. The screen is drawn between pieces, 60 or 120 times a second, so a long one would make it stutter.
const PIECE: f64 = 0.008;
/// How many pieces wait in line, so that the chip is never idle while the next is written down.
const LINE: usize = 3;
/// Said when the push stops being a number. That's the sums' fault and not the chip's.
pub const LOST: &str = "The push stopped being a number.";

pub struct Tunnel { chip: Rc<metal::Chip>, plan: Chip, solid: Vec<bool>, /** The air now and the air next, which change places at every step. */ air: [Block<f32>; 2], links: Block<u32>, spots: Block<u32>, part: Block<[f32; 4]>, notes: Block<[f32; 4]>, jobs: Rc<Vec<Sum>>, steps: usize, /** How long a step takes, in seconds. */ pace: f64, /** A test can say at which step the chip gives out. */ #[cfg(test)] pub breaks: usize }
impl Tunnel {
    /// The same arguments as the engine's own. It says why if the chip can't take it.
    #[allow(clippy::too_many_arguments)] pub fn new(nx: usize, ny: usize, nz: usize, solid: &[bool], speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge) -> Result<Tunnel, String> { Tunnel::made(metal::Chip::open()?, Chip::new(nx, ny, nz, solid, speed, thick, eddy, sides, floor), nx, solid, false) }
    fn made(chip: Rc<metal::Chip>, plan: Chip, given: usize, on: &[bool], quick: bool) -> Result<Tunnel, String> {
        // The last block holds the wind when it's asked for. Making sure of it now saves a surprise at the end.
        let b = plan.bytes(); if plan.n * 19 > i32::MAX as usize || !chip.fits(&b) { return Err("The graphics chip hasn't enough memory.".into()) }
        let mut solid = vec![false; plan.nx * plan.ny * plan.nz]; for (to, from) in solid.chunks_exact_mut(plan.nx).zip(on.chunks_exact(given)) { to[..given].copy_from_slice(from); }
        let code = plan.text(Talk::Metal); let jobs = chip.sums(&code, &NAMES, [GROUP, 1, 1], quick)?;
        let notes = chip.block(b[5] / 16)?; notes.with(|v: &mut [[f32; 4]]| v[0] = plan.start); let t = Tunnel { air: [chip.block(b[0] / 4)?, chip.block(b[1] / 4)?], links: chip.copy(&plan.links)?, spots: chip.copy(&plan.spots)?, part: chip.block(b[4] / 16)?, notes, jobs, solid, steps: 0, pace: plan.n as f64 / 5e8, plan, chip, #[cfg(test)] breaks: usize::MAX };
        t.chip.work(|l| t.job(l, Job::Fill, 0))?.wait()?; Ok(t)
    }
    /// Writes down one job at a step.
    fn job(&self, l: &List, job: Job, step: usize) { self.job_on(l, job, step, &self.notes, self.plan.groups(job)) }
    /// The same, with somewhere to put what `Look` sees.
    fn job_on(&self, l: &List, job: Job, step: usize, seen: &Block<[f32; 4]>, groups: [usize; 3]) { let (f, g) = (&self.air[step % 2], &self.air[1 - step % 2]); l.run(&self.jobs[job as usize], &[f, g, &self.links, &self.spots, &self.part, &self.notes, seen], groups) }
    fn step(&self, l: &List, t: usize) { self.job(l, Job::Bounce, t); self.job(l, Job::Feel, t); if self.plan.due(t) { self.job(l, Job::Blow, t) } self.job(l, Job::Collide, t); if self.plan.clears() { self.job(l, Job::Clear, t) } }
    /// Takes so many steps, and gives the push at each one.
    fn push(&mut self, n: usize) -> Result<Vec<[f32; 3]>, String> {
        let (mut all, end) = (Vec::with_capacity(n), self.steps + n);
        while self.steps < end {
            // The chip keeps the push of the last so many steps, so it's read before the first of those is written over.
            let (from, stop) = (self.steps, end.min(self.steps + LOG)); let (mut t, mut line) = (from, VecDeque::<(usize, Sent)>::new());
            while t < stop || !line.is_empty() {
                #[cfg(test)] if t > self.breaks { return Err("The test stopped it.".into()) }
                if t < stop && line.len() < LINE { let k = ((PIECE / self.pace) as usize).clamp(1, 256).min(stop - t); line.push_back((k, self.chip.work(|l| for s in t..t + k { self.step(l, s) })?)); t += k; continue }
                if let Some((k, sent)) = line.pop_front() { let took = sent.wait()?; if took > 0.0 { self.pace = took / k as f64; } }
            }
            self.notes.with(|v| all.extend((from..stop).map(|t| { let p = v[1 + t % LOG]; [p[0], p[1], p[2]] }))); self.steps = stop;
        }
        Ok(all)
    }
    pub fn steps(&self) -> usize { self.steps }
    /// The same seven numbers as the engine's `tunnel_run`: steps so far, then the push averaged over these steps, and how much it swings.
    pub fn run(&mut self, n: usize) -> Result<[f64; 7], String> {
        let all = self.push(n)?; let (mut a, mut b) = ([0f64; 3], [0f64; 3]); for p in &all { for j in 0..3 { let v = p[j] as f64; a[j] += v; b[j] += v * v; } }
        let k = 1.0 / n as f64; let m = a.map(|x| x * k); let s: [f64; 3] = from_fn(|j| (b[j] * k - m[j] * m[j]).max(0.0).sqrt()); let o = [self.steps as f64, m[0], m[1], m[2], s[0], s[1], s[2]]; if o.iter().all(|x| x.is_finite()) { Ok(o) } else { Err(LOST.into()) }
    }
    /// Wind and pressure at every cell, each as a share of the wind's own.
    fn look<R>(&self, f: impl FnOnce(&[[f32; 4]]) -> R) -> Result<R, String> { let seen = self.chip.block(self.solid.len())?; self.chip.work(|l| { self.job_on(l, Job::Clear, self.steps, &seen, self.plan.clear_all()); self.job_on(l, Job::Look, self.steps, &seen, self.plan.groups(Job::Look)) })?.wait()?; Ok(seen.with(|v| f(v))) }
    /// Air speed, three numbers as a share of the wind, on every `skip`th cell.
    pub fn wind(&self, skip: usize) -> Result<Vec<f64>, String> { let (skip, &Chip { nx, ny, nz, .. }) = (skip.max(1), &self.plan); self.look(|v| { let mut o = vec![]; for z in (0..nz).step_by(skip) { for y in (0..ny).step_by(skip) { for x in (0..nx).step_by(skip) { let u = v[x + nx * (y + ny * z)]; o.extend([u[0] as f64, u[1] as f64, u[2] as f64]) } } } o }) }
    /// Pressure of the air touching the shape: cell x, y, z, and the pressure as a share of the wind's own.
    pub fn skin(&self) -> Result<Vec<f64>, String> { let p = &self.plan; self.look(|v| { let (mut o, mut last) = (vec![], u32::MAX); for l in p.links.chunks_exact(8).take(p.linked) { if l[0] == last { continue } last = l[0]; let c = last as usize; let (x, y, z) = (c % p.sx - 1, c % p.sxy / p.sx - 1, c / p.sxy - 1); o.extend([x as f64, y as f64, z as f64, v[x + p.nx * (y + p.ny * z)][3] as f64]) } o }) }
}

#[cfg(test)] mod tests {
    use super::*; use engine::fluid::{self, Edge::{Open, Road, Wrap}}; use std::time::Instant;
    fn chip() -> Option<Rc<metal::Chip>> { metal::Chip::open().map_err(|e| println!("  passed over: {e}")).ok() }
    fn shape(n: [usize; 3], f: impl Fn(f64, f64, f64) -> bool) -> Vec<bool> { (0..n[0] * n[1] * n[2]).map(|c| f((c % n[0]) as f64 + 0.5, (c / n[0] % n[1]) as f64 + 0.5, (c / n[0] / n[1]) as f64 + 0.5)).collect() }
    struct Case { name: String, n: [usize; 3], on: Vec<bool>, speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge }
    impl Case {
        fn chip(&self, quick: bool) -> Tunnel { let [x, y, z] = self.n; Tunnel::made(metal::Chip::open().unwrap(), Chip::new(x, y, z, &self.on, self.speed, self.thick, self.eddy, self.sides, self.floor), x, &self.on, quick).unwrap() }
        fn rust(&self) -> fluid::Tunnel { let [x, y, z] = self.n; fluid::Tunnel::new(x, y, z, &self.on, self.speed, self.thick, self.eddy, self.sides, self.floor) }
        fn front(&self) -> f64 { let [x, y, z] = self.n; (0..y * z).filter(|k| (0..x).any(|i| self.on[i + x * k])).count().max(1) as f64 }
    }
    /// The lumps, plates and single cells of `odd_shapes_never_blow_up` in engine/tests/fluid.rs, from the same seeds.
    fn odd(seed: u64) -> Case {
        let mut r = seed.wrapping_mul(0x9E3779B97F4A7C15) | 1; let mut go = || { r ^= r << 13; r ^= r >> 7; r ^= r << 17; (r >> 11) as f64 / (1u64 << 53) as f64 }; let flat = seed % 5 == 4; let n = if flat { [120, 70, 1] } else { [60, 36, 34] };
        let mut lumps = vec![]; for _ in 0..1 + (go() * 5.0) as usize { lumps.push([20.0 + go() * 14.0, n[1] as f64 * (0.3 + 0.4 * go()), n[2] as f64 * (if seed % 3 == 0 { 0.2 * go() } else { 0.3 + 0.4 * go() }), 0.5 + go() * 8.0, 0.5 + go() * 5.0, 0.5 + go() * 5.0, go()]); }
        let on = shape(n, |x, y, z| lumps.iter().any(|l| { let q = [(x - l[0]) / l[3], (y - l[1]) / l[4], if flat { 0.0 } else { (z - l[2]) / l[5] }]; if l[6] < 0.5 { q.iter().all(|v| v.abs() < 1.0) } else { q.iter().map(|v| v * v).sum::<f64>() < 1.0 } }));
        let thick = 10f64.powf(-5.5 + 4.2 * go()) as f32; let eddy = if seed % 2 == 0 { 0.12 } else { 0.0 }; let speed = [0.04f32, 0.08, 0.1][(go() * 3.0) as usize % 3]; let (sides, floor) = if flat { (Open, Wrap) } else if seed % 3 == 0 { (Open, Road) } else if seed % 7 == 1 { (Wrap, Open) } else { (Open, Open) };
        Case { name: format!("odd lumps {seed}"), n, on, speed, thick, eddy, sides, floor }
    }
    #[test] fn starts_out_as_rust_does() { if chip().is_none() { return }
        let case = |name: &str, n: [usize; 3], thick: f32, sides: Edge, floor: Edge, f: &dyn Fn(f64, f64, f64) -> bool| Case { name: name.into(), n, on: shape(n, f), speed: 0.08, thick, eddy: 0.12, sides, floor };
        let block = |x: f64, y: f64, z: f64| (x - 22.0).abs() < 5.0 && (y - 17.0).abs() < 5.0 && (z - 15.0).abs() < 4.0; let ball = |x: f64, y: f64, z: f64| (x - 22.0).powi(2) + (y - 17.0).powi(2) + (z - 15.0).powi(2) < 30.0;
        let mut all = vec![case("open", [66, 36, 32], 2e-5, Open, Open, &block), case("sides wrap", [64, 36, 32], 2e-5, Wrap, Open, &block), case("floor wraps", [64, 36, 32], 5e-3, Open, Wrap, &block), case("both wrap", [64, 36, 32], 5e-3, Wrap, Wrap, &ball), case("over a road", [64, 36, 32], 2e-5, Open, Road, &ball), case("standing on the road", [64, 40, 24], 1e-5, Open, Road, &|x, y, z| (x - 24.0).abs() < 6.0 && (y - 20.0).abs() < 6.0 && z < 4.0), case("smooth, and slides", [96, 54, 54], 1e-5, Open, Open, &|x, y, z| ((x - 36.0) / 18.0).powi(2) + ((y - 27.0).powi(2) + (z - 27.0).powi(2)) / 36.0 < 1.0)]; all.extend([40, 42, 44, 48, 50].map(odd));
        println!("  biggest difference from Rust, as a share of the biggest push and of the wind"); let mut bad = vec![];
        for c in all { let (mut a, mut b) = (c.rust(), c.chip(false)); let p = b.push(48).unwrap(); let (mut off, mut most) = (0f64, 0f64); for q in &p { a.step(); let f = [a.force.x, a.force.y, a.force.z]; for j in 0..3 { off = off.max((f[j] - q[j] as f64).abs()); most = most.max(f[j].abs()); } }
            b.push(252).unwrap(); for _ in 0..252 { a.step(); } let (w, skin) = (b.wind(1).unwrap(), b.skin().unwrap()); let (mut far, mut k) = (0f64, 0); let (nx, [_, ny, nz]) = (a.nx, c.n); for z in 0..nz { for y in 0..ny { for x in 0..nx { let u = a.wind(x, y, z) * (1.0 / c.speed as f64); for v in [u.x, u.y, u.z] { far = far.max((v - w[k]).abs()); k += 1; } } } } assert_eq!(k, w.len());
            let s = a.skin(); assert_eq!(s.len() * 4, skin.len()); let press = s.iter().zip(skin.chunks_exact(4)).map(|(s, q)| { assert_eq!([s.0, s.1, s.2], [q[0] as usize, q[1] as usize, q[2] as usize]); (s.3 - q[3]).abs() }).fold(0f64, f64::max);
            println!("  {:22} push {:.1e}  wind after 300 steps {far:.1e}  pressure {press:.1e}", c.name, off / most); if !(off / most < 1e-5 && far < 1e-4 && press < 1e-3 && most > 0.0) { bad.push(c.name) } }
        assert!(bad.is_empty(), "{bad:?}");
    }
    /// Held to published answers, with the limits that engine/tests/fluid.rs has.
    fn known(what: &str, got: f64, want: f64, tol: f64) { println!("  {what:55} got {got:.5} want {want:.5} off {:+.2}%", (got / want - 1.0) * 100.0); assert!((got / want - 1.0).abs() <= tol, "{what}: {got}, not {want}") }
    fn go(n: [usize; 3], on: Vec<bool>, speed: f32, thick: f32, eddy: f32, floor: Edge) -> Tunnel { Case { name: String::new(), n, on, speed, thick, eddy, sides: Open, floor }.chip(false) }
    fn mean(p: &[[f32; 3]], j: usize, area: f64, u: f32) -> f64 { p.iter().map(|q| q[j] as f64).sum::<f64>() / p.len() as f64 / (0.5 * (u as f64).powi(2) * area) }
    const ROUND: f64 = std::f64::consts::PI / 4.0;
    #[test] fn cylinder_sheds_vortices() { if chip().is_none() { return } let (d, u) = (14.0, 0.1f32); let n = [304, 210, 1]; let p = go(n, shape(n, |x, y, _| (x - 84.0).hypot(y - 105.4) < d / 2.0), u, u * d as f32 / 100.0, 0.0, Wrap).push(14000).unwrap(); let p = &p[9001..];
        let cross: Vec<usize> = (1..p.len()).filter(|&i| p[i - 1][1] < 0.0 && p[i][1] >= 0.0).collect(); let period = (cross[cross.len() - 1] - cross[0]) as f64 / (cross.len() - 1) as f64; known("drag number of a round bar, Re 100", mean(p, 0, d, u), 1.34, 0.03); known("how often its wake swings (Strouhal), Re 100", d / (period * u as f64), 0.1645, 0.02); }
    #[test] fn ball_in_slow_air() { if chip().is_none() { return } let d = 12.0; let u = 0.08f32; let n = [100, 76, 76]; let p = go(n, shape(n, |x, y, z| ((x - 32.0).powi(2) + (y - 38.0).powi(2) + (z - 38.0).powi(2)).sqrt() < d / 2.0), u, u * d as f32 / 100.0, 0.0, Open).push(4500).unwrap(); known("drag number of a ball, Re 100", mean(&p[4000..], 0, ROUND * d * d, u), 1.09, 0.07); }
    #[test] fn cube_in_fast_air() { if chip().is_none() { return } let d = 12.0; let n = [96, 68, 68]; let mut t = go(n, shape(n, |x, y, z| (x - 30.0).abs() < d / 2.0 && (y - 34.0).abs() < d / 2.0 && (z - 34.0).abs() < d / 2.0), 0.08, 1e-5, 0.12, Open); t.push(12000).unwrap(); let (mut p, mut front) = (vec![], 0.0); for _ in 0..36 { p.extend(t.push(250).unwrap()); front += t.skin().unwrap().chunks_exact(4).find(|q| q[..3] == [23.0, 34.0, 34.0]).unwrap()[3] / 36.0; } known("drag number of a cube in fast air", mean(&p, 0, d * d, 0.08), 1.05, 0.2);
        println!("  push of the wind where it stops {front:.3}"); assert!(front > 0.8, "{front}"); }
    fn fast(d: f64, half: f64, area: f64, inside: impl Fn(f64, f64, f64) -> bool) -> f64 { let w = (d * 4.5) as usize / 2 * 2; let n = [(d * (half * 4.0 + 3.2)) as usize / 4 * 4, w, w]; let (cx, c) = ((d * (half + 1.6)).round(), w as f64 / 2.0); let all = (55.0 * d / 0.08) as usize; let p = go(n, shape(n, |x, y, z| inside((x - cx) / d, (y - c) / d, (z - c) / d)), 0.08, 1e-5, 0.12, Open).push(all).unwrap(); mean(&p[all / 3 + 1..], 0, area * d * d, 0.08) }
    #[test] fn sharp_edges_in_fast_air() { if chip().is_none() { return } known("drag number of a cube corner first in fast air", fast(12.0, 1.0, 2f64.sqrt(), |x, y, z| x.abs() + y.abs() < 0.5f64.sqrt() && z.abs() < 0.5), 0.8, 0.2); known("drag number of a rod end first, twice as long as wide", fast(12.0, 1.0, ROUND, |x, y, z| x.abs() < 1.0 && y * y + z * z < 0.25), 0.85, 0.2); }
    #[test] fn a_streamlined_body_slips_through() { if chip().is_none() { return } let c = fast(18.0, 1.5, ROUND, |x, y, z| (x / 1.5).powi(2) + 4.0 * (y * y + z * z) < 1.0); println!("  streamlined body {c:.4}"); assert!(c > 0.0 && c < 0.1, "a streamlined body, three times as long as wide: {c}"); }
    #[test] fn a_road_is_a_mirror() { if chip().is_none() { return } let d = 8.0;
        let one = |high: usize, floor: Edge, at: &[f64]| { let n = [72, 48, high]; let mut t = go(n, shape(n, |x, y, z| at.iter().any(|h| (x - 24.0).powi(2) + (y - 24.0).powi(2) + (z - h).powi(2) < d * d / 4.0)), 0.08, 0.08 * 8.0 / 40.0, 0.0, floor); let p = t.push(6000).unwrap(); (mean(&p[5999..], 0, d * d * ROUND, 0.08), t.wind(1).unwrap()[3 * (24 + 72 * (24 + 48 * if floor == Road { 0 } else { high / 2 }))]) };
        let (road, pair) = (one(32, Road, &[8.0]), one(64, Open, &[24.0, 40.0])); println!("  over a road {road:.4?}, one of a pair {:.4} {:.4}", pair.0 / 2.0, pair.1); assert!((road.0 / (pair.0 / 2.0) - 1.0).abs() < 0.02 && (road.1 / pair.1 - 1.0).abs() < 0.02, "{road:?} {pair:?}");
        let n = [80, 54, 54]; let mut t = go(n, shape(n, |x, y, z| (x - 23.0).abs() < 6.0 && (y - 27.0).abs() < 6.0 && (z - 27.0).abs() < 6.0), 0.08, 1e-5, 0.12, Road); t.push(6000).unwrap(); let w = t.wind(1).unwrap(); let least = (0..80).step_by(4).map(|x| w[3 * (x + 80 * 27)]).fold(f64::MAX, f64::min); println!("  slowest wind along the road {least:.3}"); assert!(least > 0.7, "{least}"); }
    #[test] fn standing_on_the_road_feels_no_weight_of_still_air() { if chip().is_none() { return } let n = [64, 40, 24]; let p = go(n, shape(n, |x, y, z| (x - 24.0).abs() < 6.0 && (y - 20.0).abs() < 6.0 && z < 4.0), 0.08, 1e-5, 0.12, Road).push(4000).unwrap(); let z = mean(&p[1501..], 2, 144.0, 0.08); println!("  lift {z:.3}"); assert!(z.abs() < 1.5, "{z}"); }
    #[test] fn a_tight_tunnel_holds() { if chip().is_none() { return } for thick in [2e-5f32, 1e-5, 1e-4] { let n = [20, 16, 16]; let p = go(n, shape(n, |x, y, z| (x - 7.5).abs() < 2.0 && (y - 8.5).abs() < 2.0 && (z - 8.5).abs() < 2.0), 0.08, thick, 0.12, Open).push(12000).unwrap(); let worst = p[1500..].iter().map(|q| q.iter().map(|v| (*v as f64).powi(2)).sum::<f64>().sqrt()).fold(0.0, |a: f64, b| if b.is_finite() { a.max(b) } else { f64::INFINITY }) / (0.5 * 0.08f64.powi(2) * 9.0); assert!(worst < 40.0, "{thick}: {worst}"); } }
    #[test] fn odd_shapes_never_blow_up() { if chip().is_none() { return } let bad: Vec<String> = (40..80).filter_map(|seed| { let c = odd(seed); let k = 1.0 / (0.5 * (c.speed as f64).powi(2) * c.front()); /* The Rust test stops at 3,500 steps. One of these once broke down after 5,000. */ let mut t = c.chip(false); let p: Vec<_> = (0..8).flat_map(|_| t.push(1750).unwrap()).collect(); p.iter().enumerate().find_map(|(i, q)| { let f = q.iter().map(|v| (*v as f64).powi(2)).sum::<f64>().sqrt() * k; (!f.is_finite() || (i > 1500 && f > 40.0)).then(|| format!("{seed}: {f} at step {i}")) }) }).collect(); assert!(bad.is_empty(), "{bad:?}"); }

    #[test] fn holds_many_and_gives_them_back() { if !metal::alone("chip::tests::holds_many_and_gives_them_back") { return } let Some(c) = chip() else { return }; let case = odd(42); let (mut one, want) = (case.chip(false), 60); let alone = one.run(want).unwrap(); drop(one); let was = c.used();
        // Eight at once, taking turns, each read just what one by itself does.
        let mut many: Vec<Tunnel> = (0..8).map(|_| case.chip(false)).collect(); for t in &mut many { t.push(20).unwrap(); } drop(many.remove(3)); for t in &mut many { t.push(want - 20).unwrap(); } let mut one = case.chip(false); assert_eq!(one.run(want).unwrap(), alone); let w = one.wind(1).unwrap(); for t in &many { assert_eq!(t.wind(1).unwrap(), w); } drop((many, one));
        for _ in 0..100 { let mut t = case.chip(false); t.run(20).unwrap(); t.skin().unwrap(); } let now = c.used(); println!("  {was} bytes on the chip before, {now} after a hundred tunnels"); assert!(now <= was + 1_000_000, "{was} grew to {now}"); }
    /// Not a check: how fast each is. BENCH_TIME=1 and `--nocapture` show it.
    #[test] fn says_how_long_it_takes() { if std::env::var("BENCH_TIME").is_err() || chip().is_none() { return }
        for (n, steps, few) in [([20usize, 16, 16], 2000usize, 1000usize), ([32, 24, 20], 2000, 400), ([48, 32, 30], 4000, 200), ([100, 71, 71], 2000, 40), ([200, 142, 141], 500, 8)] { let d = n[2] as f64 / 8.0; let mid = n.map(|v| v as f64 / 2.0); let on = shape(n, |x, y, z| (x - mid[0] * 0.7).abs() < d && (y - mid[1]).abs() < d && (z - mid[2]).abs() < d); let c = Case { name: String::new(), n, on, speed: 0.08, thick: 2e-5, eddy: 0.12, sides: Open, floor: Open }; let cells = (n[0] * n[1] * n[2]) as f64; println!("  {cells} cells");
            let a = Instant::now(); let mut t = c.chip(false); let made = a.elapsed(); let a = Instant::now(); t.run(steps).unwrap(); let ran = a.elapsed(); let a = Instant::now(); t.wind(1).unwrap(); println!("    chip: first start {made:.1?}, {steps} steps {ran:.1?}, reading the wind {:.1?}", a.elapsed()); let a = Instant::now(); let _again = c.chip(false); println!("    chip: starting the same one again {:.1?}", a.elapsed());
            for quick in [false, true, false, true] { let mut t = c.chip(quick); let mut r = [0.0; 7]; let best = (0..8).map(|_| { let a = Instant::now(); r = t.run(steps / 4).unwrap(); a.elapsed().as_secs_f64() }).fold(f64::MAX, f64::min); println!("    chip, {}: {:.0} million cells a second, push at the end {}", if quick { "quick sums" } else { "careful sums" }, cells * (steps / 4) as f64 / best / 1e6, r[1]); }
            for cores in [1, 3] { let a = Instant::now(); let mut t = crate::tunnel::Tunnel::new(n[0], n[1], n[2], &c.on, 0.08, 2e-5, 0.12, Open, Open, cores); let made = a.elapsed(); let (mut wall, mut work) = (f64::MAX, f64::MAX); for _ in 0..5 { let (a, b) = (Instant::now(), crate::cocoa::worked()); t.run(few); wall = wall.min(a.elapsed().as_secs_f64()); work = work.min(crate::cocoa::worked() - b); } println!("    {cores} cores: start {made:.1?}, {:.0} million cells a second, {:.0} for each second a core really worked", cells * few as f64 / wall / 1e6, cells * few as f64 / work / 1e6); } }
    }
}
