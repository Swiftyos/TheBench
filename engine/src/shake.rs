//! Frames that are shaken: pushed on a beat, shaken from below, or shaken at random. It adds up the frame's notes, each as far as the shaking stirs it. For all the notes it leaves out, it puts in a few made-up ones that together give the same (hum.rs has the notes themselves).
use crate::{cx::*, frame::*, hum::*, math::*};
use std::f64::consts::{PI, TAU};

/// The most notes it adds up, and the most pieces it cuts a frame into.
const NOTES: usize = 96; const PIECES: usize = 3000;
/// The most times it works on what the notes leave out.
const ROUNDS: usize = 14;
/// What it keeps for each spot along a piece: how far it goes each way, then its pull, two pushes across, twist and two bends.
const KEEP: usize = 9; const ALL: usize = KEEP * AT;

/// The furthest something gets from the middle over one whole beat, when each of its parts swings with its own size and lag.
fn far(v: &[Cx]) -> f64 { let (mut s, mut q) = (0.0, Cx::ZERO); for x in v { s += x.sq(); q += *x * *x; } ((s + q.abs()) / 2.0).sqrt() }
/// The worst stress over one beat from the six loads inside a piece. The most pull and the most shear are taken to come together, as they do when it's held still.
fn worst(s: &Section, f: &[Cx]) -> f64 {
    let (n, y, z) = (f[0] * (1.0 / s.a), f[4] * (s.cz / s.iy), f[5] * (s.cy / s.iz)); let bend = if s.round { n.abs() + far(&[y, z]) } else { [n + y + z, n + y - z, n - y + z, n - y - z].iter().fold(0.0f64, |m, x| m.max(x.abs())) };
    let shear = f[3].abs() / s.wt + s.sh * far(&f[1..3]) / s.a; (bend * bend + 3.0 * shear * shear).sqrt()
}

/// The highest of something along a piece that's known at five even spots, and followed in between with a curve through all five.
fn crest(f: impl Fn(&[f64; AT]) -> f64) -> f64 {
    let on = |i: usize| -> [f64; AT] { std::array::from_fn(|j| if i == j { 1.0 } else { 0.0 }) }; let (mut best, mut at) = (f(&on(0)), 0); for i in 1..AT { let x = f(&on(i)); if x > best { (best, at) = (x, i); } } if best == 0.0 { return best; }
    let n = (AT - 1) as f64; let near = |s: f64| -> [f64; AT] { std::array::from_fn(|j| (0..AT).filter(|k| *k != j).map(|k| (s - k as f64) / (j as f64 - k as f64)).product()) }; best.max(close((at as f64 - 1.0).max(0.0), (at as f64 + 1.0).min(n), 12, |s| f(&near(s))).0)
}
/// Closes in on the top of something between two places, by thirds that fall in the golden ratio. Gives how high, then where.
fn close(mut a: f64, mut b: f64, times: usize, f: impl Fn(f64) -> f64) -> (f64, f64) { let g = 0.618033988749895; let (mut c, mut d) = (b - g * (b - a), a + g * (b - a)); let (mut fc, mut fd) = (f(c), f(d)); for _ in 0..times { if fc > fd { b = d; d = c; fd = fc; c = b - g * (b - a); fc = f(c); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = f(d); } } if fc > fd { (fc, c) } else { (fd, d) } }
fn mixed<const N: usize>(v: &[Cx; ALL], from: usize, k: &[f64; AT]) -> [Cx; N] { std::array::from_fn(|i| (0..AT).fold(Cx::ZERO, |s, j| s + v[j * KEEP + from + i] * k[j])) }

/// What does the shaking. Each push has two halves, a quarter of a beat apart: a weight going round pushes across, then up.
#[derive(Clone, Default)]
pub struct Push { /** Where, how hard and how twisted. */ pub loads: Vec<(usize, [V3; 2], [V3; 2])>, /** The floor, m/s²: everything that holds the frame moves together. */ pub floor: [V3; 2], /** 0: the same at every speed. 1: grows with the speed, so the floor is in m/s. 2: grows with its square, as something out of balance does: loads are then in kg·m, and the floor in metres. */ pub grows: i32 }
impl Push {
    /// Something out of balance by `kgm`, turning round `about`.
    pub fn spin(node: usize, kgm: f64, about: V3) -> Push { let n = about.unit(); let u = n.side(); Push { loads: vec![(node, [u * kgm, n.cross(u) * -kgm], [V3::ZERO; 2])], grows: 2, ..Default::default() } }
}
/// A frame with its notes found, ready to be shaken at any speed up to the one it was made for.
pub struct Ready { pub frame: Frame, /** Which member each piece was cut from. */ pub from: Vec<usize>, pub hz: Vec<f64>, /** How much of the still give each note accounts for. */ pub part: Vec<f64>, /** How much of the moving weight each note carries, when the floor shakes. */ pub carries: Vec<f64>, /** How far out the place that's pushed may be, for the notes left out: about this share of its still give. Elsewhere, and in stress, it may be about the root of it. */ pub miss: f64, /** How far out each note may be because the members are drawn as lines: 0.01 is one part in a hundred. See `Lines` in hum.rs. */ pub line: Vec<f64>, /** How much lower each may be if the corners are only tube welded to tube. */ pub soft: Vec<f64>, top: f64, damp: f64, push: Push, /** The notes it adds up: its own, then the made-up ones. */ all: Vec<f64>, pull: Vec<Cx>, /** For every place, then every piece: what it does held still under each half of the push, then under one of each note. */ spots: Vec<Vec<[f64; 3]>>, bars: Vec<Vec<[f64; ALL]>> }
/// How the answer goes over a range of speeds: the most at any place it cut, which always has the middle of each member in it.
#[derive(Clone, Debug, Default)]
pub struct Row { pub hz: f64, pub moves: f64, pub place: usize, pub stress: f64, pub piece: usize, /** The hardest any place is thrown about, m/s². */ pub felt: f64 }
#[derive(Clone, Debug, Default)]
pub struct Swept { pub rows: Vec<Row>, /** The most for each place, metres, and at which speed. */ pub moves: Vec<(f64, f64)>, /** The most for each piece, Pa, and at which speed. */ pub stress: Vec<(f64, f64)>, pub felt: Vec<(f64, f64)> }
/// Averages (root mean square) when it's shaken at random: metres, Pa and m/s².
#[derive(Clone, Debug, Default)]
pub struct Rough { pub moves: Vec<f64>, pub stress: Vec<f64>, pub felt: Vec<f64> }

/// What the frame sum says when it can't be done, for somebody who only knows the places they gave it.
fn plain(e: &str, places: usize) -> String {
    let hold = "Hold it somewhere, or stand it on something that gives."; match e.strip_prefix("nothing stops node ").and_then(|r| r.split(' ').next()?.parse::<usize>().ok()) { Some(n) if n < places => format!("Nothing stops place {n} from moving. {hold}"), Some(_) => format!("Nothing stops part of it from moving. {hold}"), None => "A member has no length, or a size or a material that can't be real.".into() }
}
/// Cuts each member into pieces, at least six to each wave that runs along it at this many beats a second, so that five spots on each piece follow it closely. Always an even number, so the middle of a member, where it often moves the most, is a place too.
fn cut(f: &Frame, hz: f64) -> Result<(Frame, Vec<usize>), String> {
    let mut g = Frame { nodes: f.nodes.clone(), fixed: f.fixed.clone(), lumps: f.lumps.clone(), rests: f.rests.clone(), members: vec![] }; let mut from = vec![];
    for (i, m) in f.members.iter().enumerate() {
        let l = (f.nodes[m.b] - f.nodes[m.a]).norm(); let (bend, along) = waves(&m.sec, hz * TAU); let n = (l * bend.max(along) / (PI / 3.0) / 2.0).ceil().max(1.0) * 2.0;
        if !n.is_finite() || g.members.len() as f64 + n > PIECES as f64 { return Err("Shaken that fast, it ripples in waves too short for this to follow. Shake it more slowly.".into()); }
        g.run(m.a, m.b, m.sec, m.up, n as usize); from.resize(g.members.len(), i);
    }
    Ok((g, from))
}
impl Ready {
    /// `top` is the fastest it will be shaken, beats a second. `damp` is the share of the damping that would just stop it swinging.
    pub fn new(f: &Frame, push: Push, top: f64, damp: f64) -> Result<Ready, String> { Ready::rounds(f, push, top, damp, ROUNDS) }
    /// The same, with no more than so many rounds of making up notes for the ones it leaves out. Fewer is rougher, and `miss` has to say so.
    pub fn rounds(f: &Frame, push: Push, top: f64, damp: f64, rounds: usize) -> Result<Ready, String> {
        let bad = |s: &str| Err(s.to_string()); if !(damp > 0.0 && damp <= 0.5) { return bad("The damping has to be more than nothing, and a half at most."); } if !(top > 0.0 && top.is_finite()) { return bad("The speed it's shaken at has to be more than nothing."); } if !(0..=2).contains(&push.grows) { return bad("A push stays the same, grows with the speed or grows with its square."); }
        let sizes: Vec<f64> = push.loads.iter().flat_map(|l| [l.1[0], l.1[1], l.2[0], l.2[1]]).chain(push.floor).map(|v| v.norm()).collect(); if sizes.iter().any(|x| !x.is_finite()) { return bad("A push has to be a number."); } if sizes.iter().all(|x| *x == 0.0) { return bad("Nothing shakes it."); } if push.loads.iter().any(|l| l.0 >= f.nodes.len()) { return bad("Something pushes on a place that isn't there."); }
        let many = || Err(format!("It has more than {NOTES} notes near the speeds it's shaken at, too many to add up. Shake it more slowly.")); if about(f, top) > NOTES as f64 * 1.25 { return many(); } f.solve().map_err(|e| plain(&e, f.nodes.len()))?; let (frame, from) = cut(f, top * 2.0)?;
        let hum = Hum::new(&frame, &[], top * 2.0 * TAU, true); let held = hum.hold(0.0).map_err(|i| plain(&format!("nothing stops node {i} from moving"), f.nodes.len()))?; let dot = |a: &[f64], b: &[f64]| a.iter().zip(b).map(|(x, y)| x * y).sum::<f64>();
        // The two halves of the push, and the way each throws the frame's weight about: both how it moves and what throws it about are kept, because the pulls inside come from the two together.
        let thrown = [0, 1].map(|h| hum.along(-push.floor[h])); let load = [0, 1].map(|h| { let mut l = if push.floor[h] == V3::ZERO { vec![0.0; hum.size] } else { hum.mass(&thrown[h]) }; for (n, p, t) in &push.loads { for d in 0..3 { l[n * 6 + d] += p[h].at(d); l[n * 6 + 3 + d] += t[h].at(d); } } l }); let still = [0, 1].map(|h| hum.solve(&held, &load[h]));
        let all = dot(&still[0], &load[0]) + dot(&still[1], &load[1]); if !(all > 0.0) { return bad("That push can't move it: it's all taken by what holds the frame."); }
        let floor = push.floor[0].dot(push.floor[0]) + push.floor[1].dot(push.floor[1]); let heavy = frame.members.iter().map(|m| m.sec.rho * m.sec.a * (frame.nodes[m.a] - frame.nodes[m.b]).norm()).sum::<f64>() + frame.lumps.iter().map(|l| l.1).sum::<f64>();
        let least = (about(f, top * 1.2) as usize + 6).clamp(12, NOTES); let far = |k: f64| (top * k * TAU).powi(2); /* The more it's damped, the more of its own notes it takes: the made-up ones share out the damping less exactly. */ let mut notes = hum.notes(&held, least, far(1.5 + 8.0 * damp))?.0; if notes.iter().filter(|n| n.0 <= far(1.1)).count() > NOTES { return many(); } let keep = notes.iter().filter(|n| n.0 <= far(1.1)).count().max(NOTES); notes.truncate(keep);
        let mut o = Ready { frame: Frame::default(), from: vec![], hz: vec![], part: vec![], carries: vec![], miss: 0.0, line: vec![], soft: vec![], top, damp, push: push.clone(), all: vec![], pull: vec![], spots: vec![], bars: vec![] };
        // Each shape goes with what would throw its weight about to hold it so.
        let mut shapes: Vec<(Vec<f64>, Vec<f64>)> = vec![]; let mut rest: Vec<(Vec<f64>, Vec<f64>)> = still.iter().cloned().zip(thrown.iter().cloned()).collect();
        let lines = Lines::new(f); let mut start: Vec<usize> = (0..f.members.len()).map(|m| from.iter().position(|x| *x == m).unwrap_or(0)).collect(); start.push(from.len());
        for (w2, u) in notes { let (out, soft) = lines.out(f, &hum, &start, w2, &u); o.line.push(out); o.soft.push(soft); let p = [dot(&u, &load[0]), dot(&u, &load[1])]; for h in 0..2 { for (a, b) in rest[h].0.iter_mut().zip(&u) { *a -= b * p[h] / w2; } for (a, b) in rest[h].1.iter_mut().zip(&u) { *a -= b * p[h]; } } let q = p[0] * p[0] + p[1] * p[1]; o.hz.push(w2.sqrt() / TAU); o.part.push(q / w2 / all); o.carries.push(if floor > 0.0 { q / floor / heavy } else { 0.0 }); o.all.push(w2.sqrt() / TAU); o.pull.push(cx(p[0], p[1]) * (1.0 / w2)); let b = u.iter().map(|x| x * w2).collect(); shapes.push((u, b)); }
        // What's left out gives as well. Working out what that give's own weight does, and what that does in turn, builds a few made-up notes that swing the way all those left out do together (Wilson, Yuan and Dickens 1982; Gauss's sums say why so few will do). It stops when one more round changes nothing.
        let own = o.hz.len(); let heft: Vec<Vec<f64>> = shapes.iter().map(|s| hum.mass(&s.0)).collect(); let mut made: Vec<(Vec<f64>, Vec<f64>, Vec<f64>)> = vec![]; let mut was = Cx::ZERO; let mut best: Vec<(f64, [f64; 2], Vec<f64>)> = vec![]; let mut now: Vec<(Vec<f64>, Vec<f64>)> = rest.into_iter().filter(|r| dot(&r.0, &hum.mass(&r.0)) > 0.0).collect();
        for round in 0..rounds {
            let mut fresh = vec![]; for (mut u, mut b) in std::mem::take(&mut now) { let m0 = dot(&u, &hum.mass(&u)).max(0.0).sqrt(); let scale: f64 = still.iter().map(|s| dot(s, &hum.mass(s))).sum::<f64>().sqrt(); if !(m0 > 1e-10 * scale) && round == 0 { continue; } for _ in 0..2 { for (s, h) in shapes.iter().zip(&heft).map(|(s, h)| ((&s.0, &s.1), h)).chain(made.iter().map(|m| ((&m.0, &m.1), &m.2))) { let k = dot(&u, h); for (x, y) in u.iter_mut().zip(s.0) { *x -= k * y; } for (x, y) in b.iter_mut().zip(s.1) { *x -= k * y; } } } let m = hum.mass(&u); let n = dot(&u, &m).max(0.0).sqrt(); if !(n > 1e-8 * m0) { continue; } u.iter_mut().for_each(|x| *x /= n); b.iter_mut().for_each(|x| *x /= n); fresh.push(made.len()); made.push((u, b, m.iter().map(|x| x / n).collect())); }
            if fresh.is_empty() { break; } let n = made.len(); let mut k = vec![0.0; n * n]; for j in 0..n { let s = hum.stiff(&made[j].0); for i in 0..n { k[i * n + j] = dot(&made[i].0, &s); } } let (val, vec) = small((0..n * n).map(|x| (k[x] + k[x % n * n + x / n]) / 2.0).collect(), n);
            best = (0..n).map(|c| { let co: Vec<f64> = (0..n).map(|r| vec[r * n + c]).collect(); let p = [0, 1].map(|h| (0..n).map(|r| co[r] * dot(&made[r].0, &load[h])).sum()); (val[c], p, co) }).collect(); let w2 = far(1.0); let sum = best.iter().fold(Cx::ZERO, |s, b| { let r2 = (w2 / b.0).min(0.999); s + cx(r2, -2.0 * damp * r2.sqrt()) / cx(1.0 - r2, 2.0 * damp * r2.sqrt()) * ((b.1[0].powi(2) + b.1[1].powi(2)) / b.0 / all) }); o.miss = (sum - was).abs() * (round + 1) as f64; was = sum; if o.miss < 1e-13 { break; }
            now = fresh.into_iter().map(|i| (hum.solve(&held, &made[i].2), made[i].0.clone())).collect();
        }
        // Whatever is still left out gives as if held still, which it nearly does.
        for (w2, p, co) in best { let mix = |f: fn(&(Vec<f64>, Vec<f64>, Vec<f64>)) -> &Vec<f64>| { let mut v = vec![0.0; hum.size]; for (m, c) in made.iter().zip(&co) { for (x, y) in v.iter_mut().zip(f(m)) { *x += c * y; } } v }; shapes.push((mix(|m| &m.0), mix(|m| &m.1))); o.all.push(w2.sqrt() / TAU); o.pull.push(cx(p[0], p[1]) * (1.0 / w2)); } debug_assert!(o.all.len() == shapes.len() && own <= shapes.len());
        if o.miss > 0.01 { return many(); } let held = still.into_iter().zip(thrown); let shapes: Vec<(Vec<f64>, Vec<f64>)> = held.chain(shapes).collect();
        o.spots = (0..frame.nodes.len()).map(|n| shapes.iter().map(|(u, _)| [u[n * 6], u[n * 6 + 1], u[n * 6 + 2]]).collect()).collect(); o.bars = (0..frame.members.len()).map(|i| shapes.iter().map(|(u, b)| { let x = hum.inside(i, u, b); std::array::from_fn(|k| { let (a, d) = (&x[k / KEEP], k % KEEP); if d < 3 { a.0[d] } else { a.1[d - 3] } }) }).collect()).collect();
        o.frame = frame; o.from = from; Ok(o)
    }
    /// How much further than its still give each note swings at this speed, and how far behind.
    fn extra(&self, hz: f64) -> impl Iterator<Item = Cx> + '_ { self.all.iter().map(move |h| { let r = hz / h; let c = cx(1.0 - r * r, 2.0 * self.damp * r); cx(r * r, -2.0 * self.damp * r) / c }) }
    /// How much of each kept shape there is at this speed.
    fn by(&self, hz: f64) -> Vec<Cx> { let grow = (hz * TAU).powi(self.push.grows); [cx(grow, 0.0), cx(0.0, grow)].into_iter().chain(self.extra(hz).zip(&self.pull).map(|(e, p)| e * *p * grow)).collect() }
    fn place(&self, i: usize, by: &[Cx]) -> [Cx; 3] { let mut u = [Cx::ZERO; 3]; for (x, k) in self.spots[i].iter().zip(by) { for d in 0..3 { u[d] += *k * x[d]; } } u }
    fn piece(&self, i: usize, by: &[Cx]) -> [Cx; ALL] { let (mut a, mut b) = ([0.0; ALL], [0.0; ALL]); for (x, k) in self.bars[i].iter().zip(by) { for d in 0..ALL { a[d] += k.re * x[d]; b[d] += k.im * x[d]; } } std::array::from_fn(|d| cx(a[d], b[d])) }
    fn thrown(&self, u: &[Cx; 3], hz: f64) -> f64 { let w = hz * TAU; let grow = w.powi(self.push.grows); let a: [Cx; 3] = std::array::from_fn(|d| cx(self.push.floor[0].at(d), self.push.floor[1].at(d)) * grow - u[d] * (w * w)); far(&a) }
    fn worked(&self, i: usize, v: &[Cx; ALL]) -> f64 { let s = &self.frame.members[i].sec; crest(|k| worst(s, &mixed::<6>(v, 3, k))) }
    /// How far each place moves, how hard each piece is worked and how hard each place is thrown about, at one speed. Moves are from the floor; throwing about includes it.
    pub fn at(&self, hz: f64) -> (Vec<f64>, Vec<f64>, Vec<f64>) { let by = self.by(hz); let u: Vec<[Cx; 3]> = (0..self.spots.len()).map(|i| self.place(i, &by)).collect(); (u.iter().map(|u| far(u)).collect(), (0..self.bars.len()).map(|i| self.worked(i, &self.piece(i, &by))).collect(), u.iter().map(|u| self.thrown(u, hz)).collect()) }
    /// Every speed from one to the other, looking closer round each note, and then closing in on the worst for each place and each piece.
    pub fn sweep(&self, from: f64, to: f64, points: usize) -> Result<Swept, String> {
        if !(from >= 0.0 && to >= from && to <= self.top * (1.0 + 1e-9)) { return Err("The speeds have to go from a lower one to a higher one, no faster than it was made ready for.".into()); }
        let n = points.clamp(1, 2000); let mut at: Vec<f64> = if to > from { (0..=n).map(|i| from + (to - from) * i as f64 / n as f64).collect() } else { vec![from] }; for h in &self.hz { for k in [-6.0, -3.0, -1.5, -0.75, -0.35, 0.0, 0.35, 0.75, 1.5, 3.0, 6.0] { let f = h * (1.0 + k * self.damp); if f > from && f < to { at.push(f); } } } at.sort_by(|a, b| a.total_cmp(b)); let last = at[at.len() - 1]; at.dedup_by(|b, a| *b - *a <= 1e-12 * *b); let n = at.len() - 1; at[n] = last;
        let mut o = Swept { rows: vec![], moves: vec![], stress: vec![], felt: vec![] }; let (mut moves, mut felt, mut stress) = (vec![vec![]; self.spots.len()], vec![vec![]; self.spots.len()], vec![vec![]; self.bars.len()]);
        for &hz in &at {
            let by = self.by(hz); let mut r = Row { hz, ..Default::default() }; for i in 0..self.spots.len() { let u = self.place(i, &by); let (m, g) = (far(&u), self.thrown(&u, hz)); if m > r.moves { (r.moves, r.place) = (m, i); } r.felt = r.felt.max(g); moves[i].push(m); felt[i].push(g); }
            // Between the places too: only a piece that comes near the most so far is followed closely.
            for i in 0..self.bars.len() { let v = self.piece(i, &by); let s = self.worked(i, &v); if s > r.stress { (r.stress, r.piece) = (s, i); } stress[i].push(s); let (m, g) = (|k: &[f64; AT]| far(&mixed::<3>(&v, 0, k)), |k: &[f64; AT]| self.thrown(&mixed(&v, 0, k), hz)); let top = |f: &dyn Fn(&[f64; AT]) -> f64| (0..AT).map(|i| f(&std::array::from_fn(|j| if i == j { 1.0 } else { 0.0 }))).fold(0.0f64, f64::max) * 1.05; if top(&m) > r.moves { let x = crest(m); if x > r.moves { let e = &self.frame.members[i]; let near = moves[e.a][moves[e.a].len() - 1] > moves[e.b][moves[e.b].len() - 1]; (r.moves, r.place) = (x, if near { e.a } else { e.b }); } } if top(&g) > r.felt { r.felt = r.felt.max(crest(g)); } } o.rows.push(r);
        }
        let hunt = |seen: &[f64], f: &dyn Fn(f64) -> f64| -> (f64, f64) { let last = at.len() - 1; let i = (0..=last).max_by(|&a, &b| seen[a].total_cmp(&seen[b]).then(b.cmp(&a))).unwrap(); let mut best = (seen[i], at[i]); let mut tops: Vec<usize> = (0..=last).filter(|&i| seen[i] > best.0 * 0.85 && (i == 0 || seen[i] >= seen[i - 1]) && (i == last || seen[i] >= seen[i + 1])).collect(); tops.sort_by(|&a, &b| seen[b].total_cmp(&seen[a])); if last > 0 && best.0 > 0.0 { for i in tops.into_iter().take(3) { let x = close(at[i.max(1) - 1], at[(i + 1).min(last)], 20, f); if x.0 > best.0 { best = x; } } } best };
        for i in 0..self.spots.len() { o.moves.push(hunt(&moves[i], &|hz| far(&self.place(i, &self.by(hz))))); o.felt.push(hunt(&felt[i], &|hz| self.thrown(&self.place(i, &self.by(hz)), hz))); } for i in 0..self.bars.len() { o.stress.push(hunt(&stress[i], &|hz| self.worked(i, &self.piece(i, &self.by(hz))))); } Ok(o)
    }
    /// Shaken at random. `level` says how strongly at each number of beats a second, rising: the push squared, per Hz (g²/Hz if the floor is one g). Straight lines between them on a chart with both scales in tens, as such tables are meant to be read.
    pub fn random(&self, level: &[(f64, f64)]) -> Result<Rough, String> {
        if level.len() < 2 || level.windows(2).any(|w| !(w[1].0 > w[0].0)) || level.iter().any(|l| !(l.0 > 0.0 && l.1 > 0.0 && l.1.is_finite())) { return Err("Shaking at random needs a list of at least two speeds, rising, each with how strong it is there.".into()); } let (from, to) = (level[0].0, level[level.len() - 1].0); if to > self.top * (1.0 + 1e-9) { return Err("The list goes faster than the frame was made ready for.".into()); } if self.push.grows != 0 || self.push.floor[1] != V3::ZERO || self.push.loads.iter().any(|l| l.1[1] != V3::ZERO || l.2[1] != V3::ZERO) { return Err("Shaking at random has no lag and doesn't grow with the speed.".into()); }
        let strong = |f: f64| { let i = level.windows(2).position(|w| f <= w[1].0).unwrap_or(level.len() - 2); let (a, b) = (level[i], level[i + 1]); a.1 * (b.1 / a.1).powf((f / a.0).ln() / (b.0 / a.0).ln()) };
        let mut at: Vec<f64> = level.iter().map(|l| l.0).chain((1..240).map(|i| from * (to / from).powf(i as f64 / 240.0))).collect(); for h in &self.hz { for k in -24i32..=24 { let f = h * (1.0 + self.damp * (k as f64 / 24.0 * 1.53).tan()); if f > from && f < to { at.push(f); } } } at.sort_by(|a, b| a.total_cmp(b)); at.dedup();
        // How much each pair of notes swings together, added up over all the speeds: once for moving, once for being thrown about.
        let n = self.all.len() + 1; let (mut r, mut t) = (vec![0.0; n * n], vec![0.0; (n + 1) * (n + 1)]); let (mut g, mut h) = (vec![Cx::ZERO; n], vec![Cx::ZERO; n + 1]);
        let mut add = |f: f64, by: f64| { g[0] = Cx::ONE; for (i, e) in self.extra(f).enumerate() { g[i + 1] = e; } h[0] = Cx::ONE; let w2 = -(f * TAU).powi(2); for i in 0..n { h[i + 1] = g[i] * w2; } let by = by * strong(f); for (m, v, n) in [(&mut r, &g, n), (&mut t, &h, n + 1)] { for i in 0..n { for j in 0..=i { m[i * n + j] += by * (v[i].re * v[j].re + v[i].im * v[j].im); } } } };
        let third = 0.6f64.sqrt(); for w in at.windows(2) { let (c, d) = ((w[0] + w[1]) / 2.0, (w[1] - w[0]) / 2.0); add(c - third * d, d * 5.0 / 9.0); add(c, d * 8.0 / 9.0); add(c + third * d, d * 5.0 / 9.0); } for (m, n) in [(&mut r, n), (&mut t, n + 1)] { for i in 0..n { for j in 0..i { m[j * n + i] = m[i * n + j]; } } }
        let pair = |m: &[f64], a: &[f64], b: &[f64]| { let n = a.len(); (0..n).map(|i| a[i] * (0..n).map(|j| m[i * n + j] * b[j]).sum::<f64>()).sum::<f64>() }; let pull: Vec<f64> = std::iter::once(1.0).chain(self.pull.iter().map(|p| p.re)).collect(); let mut o = Rough::default(); let mut c = vec![0.0; n]; let mut e = vec![0.0; n + 1];
        for s in &self.spots { let (mut m, mut a) = (0.0, 0.0); for d in 0..3 { for (i, k) in pull.iter().enumerate() { c[i] = s[if i == 0 { 0 } else { i + 1 }][d] * k; } e[0] = self.push.floor[0].at(d); e[1..].copy_from_slice(&c); m += pair(&r, &c, &c); a += pair(&t, &e, &e); } o.moves.push(m.max(0.0).sqrt()); o.felt.push(a.max(0.0).sqrt()); }
        for (b, m) in self.bars.iter().zip(&self.frame.members) { let s = &m.sec; let mut most = [0.0f64; AT]; for x in 0..AT {
            let v: [Vec<f64>; 6] = std::array::from_fn(|i| pull.iter().enumerate().map(|(j, k)| b[if j == 0 { 0 } else { j + 1 }][x * KEEP + 3 + i] * k).collect()); let two = |i: usize, j: usize| pair(&r, &v[i], &v[j]); let (nn, yy, zz, ny, nz, yz) = (two(0, 0), two(4, 4), two(5, 5), two(0, 4), two(0, 5), two(4, 5)); let (a, y, z) = (1.0 / s.a, s.cz / s.iy, s.cy / s.iz);
            let bend = if s.round { let d = ((yy - zz) / 2.0).hypot(yz); nn.max(0.0).sqrt() * a + ((yy + zz) / 2.0 + d).max(0.0).sqrt() * y } else { [(1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)].iter().map(|(p, q)| nn * a * a + yy * y * y + zz * z * z + 2.0 * (p * ny * a * y + q * nz * a * z + p * q * yz * y * z)).fold(0.0, f64::max).sqrt() };
            let shear = two(3, 3).max(0.0).sqrt() / s.wt + s.sh * (two(1, 1) + two(2, 2)).max(0.0).sqrt() / s.a; most[x] = bend * bend + 3.0 * shear * shear; } o.stress.push(crest(|k| most.iter().zip(k).map(|(m, k)| m * k).sum::<f64>()).max(0.0).sqrt()); }
        Ok(o)
    }
}

// ---- what the page calls ----
use crate::abi::{give, list, oops};
struct Read<'a>(&'a [f64]);
impl Read<'_> { fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let n = self.n(); if n.is_finite() && n >= 0.0 { n as usize } else { 0 } } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) } fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() } }
/// One long list in, SI units. The places: where, what holds each, kg, kg·m². The members: two ends, 0 bar, 1 tube or 2 boxed, three sizes, E, G, density, which way is up. What gives: a place and six stiffnesses. The floor's two halves, how it grows, the pushes: a place, two halves of force and two of twist. The damping. Then how many levels there are for shaking at random, each with its Hz; or none, and from, to and how many steps.
/// One list back: how many places and members, how far out it may be, the notes with what each accounts for and carries, the rows of the sweep, then for each place how far it moves and is thrown about, and for each member its stress, each with its Hz (nothing, if it's at random). Last, for each note, how far out it may be because the members are drawn as lines, then how much lower each may be with soft corners.
#[no_mangle] pub extern "C" fn shake_run(p: *const f64, n: usize) -> usize {
    let mut r = Read(list(p, n)); let mut f = Frame::default(); let mut lumps = vec![]; for (i, (at, bits, kg, spin)) in r.many(|r| (r.v(), r.k(), r.n(), r.n())).into_iter().enumerate() { f.node(at); f.fixed[i] = std::array::from_fn(|d| bits >> d & 1 == 1); if kg > 0.0 || spin > 0.0 { lumps.push((i, kg, spin)); } } f.lumps = lumps; let places = f.nodes.len();
    for (a, b, kind, s, e, g, rho, up) in r.many(|r| (r.k(), r.k(), r.k(), [r.n(), r.n(), r.n()], r.n(), r.n(), r.n(), r.v())) { if a >= places || b >= places { return oops("A member ends at a place that isn't there.".into()); } f.member(a, b, match kind { 0 => Section::bar(s[0], s[1], e, g, rho), 1 => Section::tube(s[0], s[1], e, g, rho), _ => Section::boxed(s[0], s[1], s[2], e, g, rho) }, up); }
    f.rests = r.many(|r| (r.k(), std::array::from_fn(|_| r.n()))); if f.rests.iter().any(|x| x.0 >= places) { return oops("Something holds up a place that isn't there.".into()); } let members = f.members.len();
    let floor = [r.v(), r.v()]; let grows = r.n() as i32; let loads = r.many(|r| (r.k(), [r.v(), r.v()], [r.v(), r.v()])); let damp = r.n(); let level = r.many(|r| (r.n(), r.n())); let (from, to, points) = (r.n(), r.n(), r.n()); if !points.is_finite() { return oops("The list of places, members and pushes stops short.".into()); }
    let ready = match Ready::new(&f, Push { loads, floor, grows }, level.last().map_or(to, |l| l.0), damp) { Ok(x) => x, Err(e) => return oops(e) }; let mut o = vec![places as f64, members as f64, ready.miss, ready.hz.len() as f64]; for i in 0..ready.hz.len() { o.extend([ready.hz[i], ready.part[i], ready.carries[i]]); }
    let mut most = vec![(0.0, 0.0); members]; let mut top = |s: &mut dyn Iterator<Item = (f64, f64)>| { for (x, &i) in s.zip(&ready.from) { if x.0 > most[i].0 { most[i] = x; } } };
    if level.is_empty() { let s = match ready.sweep(from, to, points as usize) { Ok(s) => s, Err(e) => return oops(e) }; o.push(s.rows.len() as f64); for x in &s.rows { o.extend([x.hz, x.moves, x.stress, x.felt]); } for i in 0..places { o.extend([s.moves[i].0, s.moves[i].1, s.felt[i].0, s.felt[i].1]); } top(&mut s.stress.iter().copied()); }
    else { let s = match ready.random(&level) { Ok(s) => s, Err(e) => return oops(e) }; o.push(0.0); for i in 0..places { o.extend([s.moves[i], 0.0, s.felt[i], 0.0]); } top(&mut s.stress.iter().map(|x| (*x, 0.0))); }
    for m in most { o.extend([m.0, m.1]); } o.extend(&ready.line); o.extend(&ready.soft); give(o)
}
