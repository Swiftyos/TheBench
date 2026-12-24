//! Water in pipes that branch and loop: any number of pipes, tanks, pumps, one-way valves, drippers and nozzles, joined any way, worked out for every flow and every pressure at once.
//! Guess the flows, draw a straight line along each pipe's own curve at its guess, solve for the pressures, put the flows right, and go round again (Todini and Pilati 1988).
//! The flows that balance are the lowest point of a bowl with one bottom (Collins and others 1978), so no step is let past the lowest point on its own way. That's why it always settles.
//! Heads and heights are in metres of whatever flows, flows in m³/s.
use crate::{abi::{give, list, oops}, sym::Sky};
use std::f64::consts::{LN_10, PI};

#[derive(Clone, Copy, Debug, PartialEq)] pub enum Kind {
    /** m across the inside, m long, m of roughness, and what its fittings lose, added up. */ Pipe { d: f64, long: f64, rough: f64, k: f64 },
    /** Any one power: head lost is k × flow^n. */ Law { k: f64, n: f64 },
    /** The head it makes with nothing flowing, less r × flow^n. It pushes from the first place to the second and lets nothing back. */ Pump { h0: f64, r: f64, n: f64 },
    /** A dripper, nozzle or sprinkler at the first place, open to the air: flow is c × head^x. Nought for x is the kind that keeps its flow, c, once it has `least` head. */ Drip { c: f64, x: f64, least: f64 },
    Shut,
}
/// What joins two places. A dripper only has the first.
#[derive(Clone, Copy, Debug)] pub struct Join { pub a: usize, pub b: usize, pub kind: Kind, /** Lets water through from the first to the second and never back. */ pub one_way: bool }
/// A place in the net: how high it is, the water level if something holds one there (a tank, a tap, a well), and m³/s drawn off.
#[derive(Clone, Copy, Debug)] pub struct Spot { pub z: f64, pub level: Option<f64>, pub draw: f64 }
#[derive(Clone, Debug)] pub struct Net { pub spots: Vec<Spot>, pub joins: Vec<Join>, /** m²/s, how thick it is. */ pub nu: f64, pub g: f64 }
#[derive(Clone, Copy, Debug, PartialEq)] pub enum State { /** Water runs, or could. */ Runs, /** A one-way valve holding it back. */ Held, /** A pump that can't push that high. */ Beaten, /** No tank, tap or pump reaches it. */ Cut, /** A dripper with no pressure behind it. */ Dry, /** Somebody shut it. */ Off }
#[derive(Clone, Debug)] pub struct Flows { pub head: Vec<f64>, /** False where nothing can feed it. */ pub fed: Vec<bool>, pub flow: Vec<f64>, pub state: Vec<State>, pub turns: usize, /** The worst that doesn't add up at any place, m³/s, and round any pipe, m. */ pub spill: f64, pub gap: f64 }

/// Darcy's friction factor, and how it changes when Re grows by its own size. 64/Re in layers, Colebrook's once it tumbles, straight across in between.
pub fn rub(re: f64, rel: f64) -> (f64, f64) {
    if re < 2300.0 { let f = 64.0 / re.max(1e-9); return (f, -f); }
    let tumbling = |r: f64| { let (p, q, m) = (rel / 3.7, 2.51 / r, 2.0 / LN_10); let mut x = -1.8 * (p.powf(1.11) + 6.9 / r).log10(); for _ in 0..3 { let s = p + q * x; x -= (x + m * s.ln()) / (1.0 + m * q / s); } let s = p + q * x; let dx = (m * q * x / s) / (1.0 + m * q / s); (1.0 / (x * x), -2.0 * dx / (x * x * x)) };
    if re >= 4000.0 { return tumbling(re); } let (lo, hi) = (64.0 / 2300.0, tumbling(4000.0).0); let slope = (hi - lo) / 1700.0; (lo + slope * (re - 2300.0), slope * re)
}
/// Below this loss, in m, a curve is taken as a straight line, so a still pipe never divides by nought.
const TINY: f64 = 1e-9;
/// k × q^n with its slope, the same both ways round.
fn power(k: f64, n: f64, q: f64) -> (f64, f64) { let still = (TINY / k).powf(1.0 / n); if n <= 1.0 { return (k * q, k); } if q.abs() < still { let s = TINY / still; (s * q, s) } else { let y = k * q.abs().powf(n - 1.0); (y * q, n * y) } }
impl Kind {
    /// Head lost at this flow, and its slope. Always rising.
    fn lost(&self, q: f64, nu: f64, g: f64) -> (f64, f64) {
        match *self {
            Kind::Pipe { d, long, rough, k } => { let area = PI * d * d / 4.0; let b = 1.0 / (2.0 * g * area * area); let slow = 128.0 * nu * long / (PI * g * d.powi(4)); let re = q.abs() * d / (area * nu); let (f, df) = rub(re, rough / d); let bits = k * b * q.abs(); if re < 2300.0 { (slow * q + bits * q, slow + 2.0 * bits) } else { let y = b * long / d * q.abs(); (y * f * q + bits * q, y * (2.0 * f + df) + 2.0 * bits) } }
            Kind::Law { k, n } => power(k, n, q), Kind::Pump { h0, r, n } => { let (y, s) = power(r, n, q); (y - h0, s) }
            Kind::Drip { c, x, least } => if x > 0.0 { power(c.powf(-1.0 / x), 1.0 / x, q) } else if q <= c { power(least / (c * c), 2.0, q) } else { (least + 1000.0 / c * (q - c), 1000.0 / c) }, // Ten metres more push gets 1% more out of the kind that keeps its flow.
            Kind::Shut => (0.0, 1.0),
        }
    }
    /// A flow worth starting from.
    fn guess(&self) -> f64 { match *self { Kind::Pipe { d, .. } => 0.3 * PI * d * d / 4.0, Kind::Law { k, n } => (1.0 / k).powf(1.0 / n), Kind::Pump { h0, r, n } => (h0 / (3.0 * r)).powf(1.0 / n), Kind::Drip { c, x, .. } => c * 10f64.powf(x.min(0.5)), Kind::Shut => 0.0 } }
    fn drips(&self) -> bool { matches!(self, Kind::Drip { .. }) }
}
/// The places in an order that keeps joined ones close together, so there's less to work out (Cuthill and McKee, backwards).
fn order(near: &[Vec<usize>], want: &[bool]) -> Vec<usize> {
    let n = near.len(); let mut seen: Vec<bool> = want.iter().map(|w| !w).collect(); let mut out = vec![];
    let walk = |from: usize, seen: &mut Vec<bool>| { let mut line = vec![from]; seen[from] = true; let mut k = 0; while k < line.len() { let mut next: Vec<usize> = near[line[k]].iter().copied().filter(|&j| !seen[j]).collect(); next.sort_by_key(|&j| near[j].len()); next.dedup(); for j in next { if !seen[j] { seen[j] = true; line.push(j); } } k += 1; } line };
    for i in 0..n { if seen[i] { continue; } let mut end = i; for _ in 0..2 { end = *walk(end, &mut seen.clone()).last().unwrap(); } out.extend(walk(end, &mut seen)); }
    out.reverse(); out
}
impl Net {
    fn check(&self) -> Result<(), String> {
        let n = self.spots.len(); if !(self.nu > 0.0 && self.g > 0.0) { return Err("it has to know how thick the liquid is".into()); }
        for (i, s) in self.spots.iter().enumerate() { if !(s.z.is_finite() && s.draw.is_finite() && s.level.is_none_or(f64::is_finite)) { return Err(format!("place {i} has a number that isn't one")); } }
        for (k, j) in self.joins.iter().enumerate() {
            if j.a >= n || (!j.kind.drips() && j.b >= n) { return Err(format!("join {k} goes to a place that isn't there")); } if !j.kind.drips() && j.a == j.b { return Err(format!("join {k} goes from a place back to itself")); }
            let ok = |v: &[f64]| v.iter().all(|x| x.is_finite() && *x > 0.0); if !match j.kind { Kind::Pipe { d, long, rough, k } => ok(&[d, long]) && rough >= 0.0 && k >= 0.0 && rough < d, Kind::Law { k, n } => ok(&[k, n]) && n >= 1.0, Kind::Pump { h0, r, n } => ok(&[h0, r, n]) && n >= 1.0, Kind::Drip { c, x, least } => ok(&[c]) && (0.0..=1.0).contains(&x) && (x > 0.0 || least > 0.0), Kind::Shut => true } { return Err(format!("join {k} has a size that can't be")); }
        }
        if self.spots.iter().all(|s| s.level.is_none()) { return Err("nothing feeds it. Give at least one place a water level: a tank, a tap or a well".into()); } Ok(())
    }
    /// Which places a level reaches through the joins that are open.
    fn fed(&self, on: &[bool]) -> Vec<bool> {
        let n = self.spots.len(); let mut near = vec![vec![]; n]; for (k, j) in self.joins.iter().enumerate() { if on[k] && !j.kind.drips() { near[j.a].push(j.b); near[j.b].push(j.a); } }
        let mut fed: Vec<bool> = self.spots.iter().map(|s| s.level.is_some()).collect(); let mut line: Vec<usize> = (0..n).filter(|&i| fed[i]).collect(); while let Some(i) = line.pop() { for &j in &near[i] { if !fed[j] { fed[j] = true; line.push(j); } } } fed
    }
    /// Every flow and pressure. `Err` says in plain words what's wrong with the net itself.
    pub fn solve(&self) -> Result<Flows, String> {
        self.check()?; let (n, m) = (self.spots.len(), self.joins.len()); let only = |j: &Join| j.one_way || matches!(j.kind, Kind::Pump { .. } | Kind::Drip { .. });
        let mut on: Vec<bool> = self.joins.iter().map(|j| j.kind != Kind::Shut).collect(); let mut q: Vec<f64> = self.joins.iter().map(|j| j.kind.guess()).collect(); let mut turns = 0;
        for round in 0..20 + 4 * m {
            let fed = self.fed(&on); let live: Vec<bool> = (0..m).map(|k| on[k] && fed[self.joins[k].a]).collect(); for k in 0..m { if !live[k] { q[k] = 0.0; } else if q[k] == 0.0 { q[k] = self.joins[k].kind.guess() * 0.1; } }
            let (head, dust) = self.settle(&fed, &live, &mut q, &mut turns)?; let most = q.iter().fold(1e-12, |a: f64, x| a.max(x.abs()));
            // A valve, pump or dripper that's open but running backwards gets shut. One that's shut but would run forwards gets opened.
            let mut wrong = vec![]; for (k, j) in self.joins.iter().enumerate() {
                if !only(j) || j.kind == Kind::Shut || !fed[j.a] { continue; } let there = if j.kind.drips() { self.spots[j.a].z } else { head[j.b] }; let open = if j.kind.drips() || fed[j.b] { head[j.a] - there - j.kind.lost(0.0, self.nu, self.g).0 > 1e-7 } else { true };
                if live[k] && q[k] < -1e-9 * most - 4.0 * dust { wrong.push(k); } else if !on[k] && open { wrong.push(k); }
            }
            if wrong.is_empty() {
                let mut spill = 0.0f64; let mut sum: Vec<f64> = self.spots.iter().map(|s| s.draw).collect(); let mut gap = 0.0f64; for (k, j) in self.joins.iter().enumerate() { if !live[k] { continue; } sum[j.a] += q[k]; let there = if j.kind.drips() { self.spots[j.a].z } else { sum[j.b] -= q[k]; head[j.b] }; gap = gap.max((head[j.a] - there - j.kind.lost(q[k], self.nu, self.g).0).abs()); }
                for i in 0..n { if fed[i] && self.spots[i].level.is_none() { spill = spill.max(sum[i].abs()); } }
                for x in &mut q { if x.abs() < 1e-10 * most + 4.0 * dust { *x = 0.0; } } // Dust from rounding, not water.
                let state = (0..m).map(|k| { let j = &self.joins[k]; if j.kind == Kind::Shut { State::Off } else if !fed[j.a] { State::Cut } else if on[k] { if j.kind.drips() && q[k] <= 0.0 { State::Dry } else { State::Runs } } else { match j.kind { Kind::Pump { .. } => State::Beaten, Kind::Drip { .. } => State::Dry, _ => State::Held } } }).collect();
                return Ok(Flows { head, fed, flow: q, state, turns, spill, gap });
            }
            for &k in if round < 12 { &wrong[..] } else { let i = ((round as u32).wrapping_mul(2654435769) >> 16) as usize % wrong.len(); &wrong[i..=i] } { on[k] = !on[k]; } // All at once to begin with. If that goes round in circles, one of them alone, picked as if by dice. Always taking the first can go round in circles too: shutting a valve can cut off what's past it, and that asks for it to be opened again.
        }
        Err("the valves in it never settle on open or shut".into())
    }
    /// Flows and heads with every valve left as it is.
    fn settle(&self, fed: &[bool], live: &[bool], q: &mut [f64], turns: &mut usize) -> Result<(Vec<f64>, f64), String> {
        let n = self.spots.len(); let free: Vec<bool> = (0..n).map(|i| fed[i] && self.spots[i].level.is_none()).collect(); let mut near = vec![vec![]; n]; for (k, j) in self.joins.iter().enumerate() { if live[k] && !j.kind.drips() && free[j.a] && free[j.b] { near[j.a].push(j.b); near[j.b].push(j.a); } }
        let line = order(&near, &free); let mut at = vec![usize::MAX; n]; for (k, &i) in line.iter().enumerate() { at[i] = k; } let start: Vec<usize> = line.iter().enumerate().map(|(k, &i)| near[i].iter().map(|&j| at[j]).fold(k, usize::min)).collect();
        let mut head: Vec<f64> = self.spots.iter().map(|s| s.level.unwrap_or(s.z)).collect(); let end = |j: &Join| if j.kind.drips() { (None, self.spots[j.a].z) } else if free[j.b] { (Some(at[j.b]), 0.0) } else { (None, head_of(self, j.b)) }; let top = |j: &Join| if free[j.a] { (Some(at[j.a]), 0.0) } else { (None, head_of(self, j.a)) };
        let ends: Vec<_> = self.joins.iter().map(|j| (top(j), end(j))).collect(); let law = |k: usize, q: f64| self.joins[k].kind.lost(q, self.nu, self.g); let mut even = false; let mut to = q.to_vec();
        for turn in 0..300 {
            let mut a = Sky::new(start.clone()); let mut b = vec![0.0; line.len()]; for (k, &i) in line.iter().enumerate() { b[k] -= self.spots[i].draw; }
            let mut size = vec![0.0; line.len()]; let bits: Vec<(f64, f64)> = (0..q.len()).map(|k| if live[k] { let (h, s) = law(k, q[k]); (1.0 / s, q[k] - h / s) } else { (0.0, 0.0) }).collect();
            for (k, &(p, _)) in bits.iter().enumerate() { let ((x, _), (y, _)) = ends[k]; if let Some(x) = x { size[x] += p; } if let Some(y) = y { size[y] += p; } } for s in &mut size { *s = 1.0 / f64::sqrt(*s); }
            for (k, &(p, s)) in bits.iter().enumerate() { if !live[k] { continue; } let ((x, hx), (y, hy)) = ends[k]; if let Some(x) = x { a.add(x, x, p * size[x] * size[x]); b[x] += p * hy - s; } if let Some(y) = y { a.add(y, y, p * size[y] * size[y]); b[y] += p * hx + s; } if let (Some(x), Some(y)) = (x, y) { a.add(x, y, -p * size[x] * size[y]); } }
            for (x, s) in b.iter_mut().zip(&size) { *x *= s; } if let Err(i) = a.factor() { return Err(format!("place {} hangs by a thread: what joins it to the rest is far too thin beside its other pipes", line[i])); } a.solve(&mut b); for (x, s) in b.iter_mut().zip(&size) { *x *= s; }
            for k in 0..q.len() { if live[k] { let ((x, hx), (y, hy)) = ends[k]; let (p, s) = bits[k]; to[k] = s + p * (x.map_or(hx, |x| b[x]) - y.map_or(hy, |y| b[y])); } }
            // How steeply the bowl rises along this step. If it's already going up at the far end, stop at the bottom.
            let rise = |t: f64| (0..q.len()).filter(|&k| live[k]).map(|k| { let d = to[k] - q[k]; let ((x, hx), (y, hy)) = ends[k]; (law(k, q[k] + t * d).0 - if x.is_none() { hx } else { 0.0 } + if y.is_none() { hy } else { 0.0 }) * d }).sum::<f64>();
            let (mut step, mut all) = (0.0, 0.0); for k in 0..q.len() { if live[k] { step += (to[k] - q[k]).abs(); all += to[k].abs(); } } *turns += 1;
            // What rounding the heads does to the flow in wide, short pipes. A step no bigger than that is as good as it gets.
            let tall = b.iter().chain(&head).fold(1.0f64, |a, h| a.max(h.abs())); let dust = bits.iter().map(|x| x.0).sum::<f64>() * tall * 4e-15; let still = (0..q.len()).all(|k| !live[k] || (to[k] - q[k]).abs() <= 1e-11 * all + 2e-14 * tall * bits[k].0 + 1e-17);
            if turn > 0 && (still || (turn > 40 && step <= 1e-11 * all + dust + 1e-17)) { q.copy_from_slice(&to); for (k, l) in live.iter().enumerate() { if !l { q[k] = 0.0; } } for (k, &i) in line.iter().enumerate() { head[i] = b[k]; } return Ok((head, dust)); }
            // Once the steps are tiny, rounding says more about the slope than the water does, so they're taken whole.
            let mut t = 1.0; if even && step > 1e-6 * all + 100.0 * dust { let (r0, r1) = (rise(0.0), rise(1.0)); if r0 < 0.0 && r1 > -0.5 * r0 { let (mut lo, mut hi, mut a, mut b) = (0.0, 1.0, r0, r1); for _ in 0..12 { let x = 0.5 * ((lo * b - hi * a) / (b - a)) + 0.25 * (lo + hi); let y = rise(x); if y < 0.0 { lo = x; a = y; } else { hi = x; b = y; } if y.abs() < 0.05 * r0.abs() { break; } } t = 0.5 * (lo + hi); } }
            for k in 0..q.len() { if live[k] { q[k] += t * (to[k] - q[k]); } } if t == 1.0 { even = true; }
        }
        Err("it won't settle: check for a size that's wildly out".into())
    }
}
fn head_of(net: &Net, i: usize) -> f64 { net.spots[i].level.unwrap_or(net.spots[i].z) }

// ---- the bridge ----
/// In: thickness, gravity, how many places and joins; each place's height, 1 if a level is held, and the level or what's drawn off; each join's kind, two ends, 1 if one-way, and four sizes. Out: turns, spill, gap; each place's head and 1 if it's fed; each join's flow and state.
#[no_mangle] pub extern "C" fn pipes_run(p: *const f64, n: usize) -> usize {
    let t = list(p, n); let read = || -> Result<Net, String> {
        if t.len() < 4 { return Err("the list of pipes is cut short".into()); } let (ns, nj) = (t[2] as usize, t[3] as usize); if ns > 20000 || nj > 40000 { return Err("that's more pipes than it takes: 20,000 places and 40,000 joins".into()); } if t.len() != 4 + 3 * ns + 8 * nj { return Err("the list of pipes is cut short".into()); }
        let spots = t[4..4 + 3 * ns].chunks(3).map(|s| Spot { z: s[0], level: (s[1] != 0.0).then_some(s[2]), draw: if s[1] != 0.0 { 0.0 } else { s[2] } }).collect();
        let joins = t[4 + 3 * ns..].chunks(8).map(|j| Join { a: j[1] as usize, b: j[2] as usize, one_way: j[3] != 0.0, kind: match j[0] as i32 { 0 => Kind::Pipe { d: j[4], long: j[5], rough: j[6], k: j[7] }, 1 => Kind::Law { k: j[4], n: j[5] }, 2 => Kind::Pump { h0: j[4], r: j[5], n: j[6] }, 3 => Kind::Drip { c: j[4], x: j[5], least: j[6] }, _ => Kind::Shut } }).collect(); Ok(Net { spots, joins, nu: t[0], g: t[1] })
    };
    match read().and_then(|net| net.solve()) { Ok(f) => { let mut o = vec![f.turns as f64, f.spill, f.gap]; for (h, fed) in f.head.iter().zip(&f.fed) { o.extend([*h, *fed as u8 as f64]); } for (q, s) in f.flow.iter().zip(&f.state) { o.extend([*q, *s as u8 as f64]); } give(o) } Err(e) => oops(e) }
}
