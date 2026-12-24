//! Frames that are shaken: pushed on a beat, shaken from below, or shaken at random. It adds up the frame's notes, each as far as the shaking stirs it, and puts in the still give of the notes it leaves out.
use crate::{cx::*, frame::*, math::*};
use std::f64::consts::{PI, TAU};

type V12 = [f64; 12]; type K12 = [[f64; 12]; 12];
/// The most notes it adds up, and the most pieces it cuts a frame into.
const NOTES: usize = 96; const PIECES: usize = 3000;

// ---- one piece of a member: the same sums as in frame.rs, which keeps its own to itself. A test holds the two together. ----
fn axes(m: &Member, nodes: &[V3]) -> (M3, f64) { let d = nodes[m.b] - nodes[m.a]; let l = d.norm(); let x = d * (1.0 / l); let z = m.up - x * m.up.dot(x); let z = if z.norm() > 1e-6 { z.unit() } else { x.side() }; (M3(x, z.cross(x), z), l) }
fn stiff(s: &Section, l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let mut set = |i: usize, j: usize, x: f64| { k[i][j] = x; k[j][i] = x; }; let (ea, gj) = (s.e * s.a / l, s.g * s.j / l);
    set(0, 0, ea); set(6, 6, ea); set(0, 6, -ea); set(3, 3, gj); set(9, 9, gj); set(3, 9, -gj);
    for (i, v, t, w, u, f) in [(s.iz, 1, 5, 7, 11, 1.0), (s.iy, 2, 4, 8, 10, -1.0)] { let p = if s.ks > 0.0 { 12.0 * s.e * i / (s.g * s.a * s.ks * l * l) } else { 0.0 }; let q = s.e * i / (1.0 + p); let (a, b, c, d) = (12.0 * q / l.powi(3), f * 6.0 * q / (l * l), (4.0 + p) * q / l, (2.0 - p) * q / l); set(v, v, a); set(v, t, b); set(v, w, -a); set(v, u, b); set(t, t, c); set(t, w, -b); set(t, u, d); set(w, w, a); set(w, u, -b); set(u, u, c); }
    k
}
fn mass(s: &Section, l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let mut set = |i: usize, j: usize, x: f64| { k[i][j] = x; k[j][i] = x; }; let m = s.rho * s.a * l; let p = s.rho * (s.iy + s.iz) * l; let c = m / 420.0;
    set(0, 0, m / 3.0); set(6, 6, m / 3.0); set(0, 6, m / 6.0); set(3, 3, p / 3.0); set(9, 9, p / 3.0); set(3, 9, p / 6.0);
    for (v, t, w, u, f) in [(1, 5, 7, 11, 1.0), (2, 4, 8, 10, -1.0)] { set(v, v, 156.0 * c); set(v, t, f * 22.0 * l * c); set(v, w, 54.0 * c); set(v, u, f * -13.0 * l * c); set(t, t, 4.0 * l * l * c); set(t, w, f * 13.0 * l * c); set(t, u, -3.0 * l * l * c); set(w, w, 156.0 * c); set(w, u, f * -22.0 * l * c); set(u, u, 4.0 * l * l * c); }
    k
}
fn times(k: &K12, d: &V12) -> V12 { std::array::from_fn(|i| (0..12).map(|j| k[i][j] * d[j]).sum()) }
fn dot(a: &V12, b: &V12) -> f64 { a.iter().zip(b).map(|(x, y)| x * y).sum() }
/// How a piece's two ends move, along and across itself.
fn ends(m: &Member, r: M3, u: &[[f64; 6]]) -> V12 { let mut d = [0.0; 12]; for (b, n) in [m.a, m.b].into_iter().enumerate() { let (p, t) = (r * V3::from(&u[n][..3]), r * V3::from(&u[n][3..])); for c in 0..3 { d[b * 6 + c] = p.at(c); d[b * 6 + 3 + c] = t.at(c); } } d }
/// Pull, two pushes across, twist and two bends, at one end, the middle and the other end. What its own weight does when it's shaken shows as the ends not balancing, and is spread evenly along it.
fn inside(q: &V12, l: f64) -> [f64; 18] {
    let (a, b) = ([-q[0], q[1], q[2], q[3], q[4], -q[5]], [q[6], -q[7], -q[8], -q[9], -q[10], q[11]]); let mut o = [0.0; 18]; let across = [0.0, 0.0, 0.0, 0.0, -(q[2] + q[8]) * l / 8.0, -(q[1] + q[7]) * l / 8.0];
    for i in 0..6 { o[i] = a[i]; o[i + 12] = b[i]; o[i + 6] = (a[i] + b[i]) / 2.0 - across[i]; } o
}
/// The furthest something gets from the middle over one whole beat, when each of its parts swings with its own size and lag.
fn far(v: &[Cx]) -> f64 { let (mut s, mut q) = (0.0, Cx::ZERO); for x in v { s += x.sq(); q += *x * *x; } ((s + q.abs()) / 2.0).sqrt() }
/// The worst stress over one beat from the six loads inside a piece. The most pull and the most shear are taken to come together, as they do when it's held still.
fn worst(s: &Section, f: &[Cx]) -> f64 {
    let (n, y, z) = (f[0] * (1.0 / s.a), f[4] * (s.cz / s.iy), f[5] * (s.cy / s.iz)); let bend = if s.round { n.abs() + far(&[y, z]) } else { [n + y + z, n + y - z, n - y + z, n - y - z].iter().fold(0.0f64, |m, x| m.max(x.abs())) };
    let shear = f[3].abs() / s.wt + s.sh * far(&f[1..3]) / s.a; (bend * bend + 3.0 * shear * shear).sqrt()
}

/// What does the shaking. Each push has two halves, a quarter of a beat apart: a weight going round pushes across, then up.
#[derive(Clone, Default)]
pub struct Push { /** Where, how hard and how twisted. */ pub loads: Vec<(usize, [V3; 2], [V3; 2])>, /** The floor, m/s²: everything that holds the frame moves together. */ pub floor: [V3; 2], /** 0: the same at every speed. 1: grows with the speed, so the floor is in m/s. 2: grows with its square, as something out of balance does: loads are then in kg·m, and the floor in metres. */ pub grows: i32 }
impl Push {
    /// Something out of balance by `kgm`, turning round `about`.
    pub fn spin(node: usize, kgm: f64, about: V3) -> Push { let n = about.unit(); let u = n.side(); Push { loads: vec![(node, [u * kgm, n.cross(u) * -kgm], [V3::ZERO; 2])], grows: 2, ..Default::default() } }
}
/// A frame with its notes found, ready to be shaken at any speed up to the one it was made for.
pub struct Ready { pub frame: Frame, /** Which member each piece was cut from. */ pub from: Vec<usize>, pub hz: Vec<f64>, /** How much of the still give each note accounts for. */ pub part: Vec<f64>, /** How much of the moving weight each note carries, when the floor shakes. */ pub carries: Vec<f64>, /** How far out the place that's pushed may be, for the notes left out: at most this share of its still give. Stress is less sure than that. */ pub miss: f64, top: f64, damp: f64, push: Push, pull: Vec<Cx>, /** For every place, then every piece: what it does held still under each half of the push, then under one of each note. */ spots: Vec<Vec<[f64; 3]>>, bars: Vec<Vec<[f64; 18]>> }
/// How the answer goes over a range of speeds: the most at any place it cut, which always has the middle of each member in it.
#[derive(Clone, Debug, Default)]
pub struct Row { pub hz: f64, pub moves: f64, pub place: usize, pub stress: f64, pub piece: usize, /** The hardest any place is thrown about, m/s². */ pub felt: f64 }
#[derive(Clone, Debug, Default)]
pub struct Swept { pub rows: Vec<Row>, /** The most for each place, metres, and at which speed. */ pub moves: Vec<(f64, f64)>, /** The most for each piece, Pa, and at which speed. */ pub stress: Vec<(f64, f64)>, pub felt: Vec<(f64, f64)> }
/// Averages (root mean square) when it's shaken at random: metres, Pa and m/s².
#[derive(Clone, Debug, Default)]
pub struct Rough { pub moves: Vec<f64>, pub stress: Vec<f64>, pub felt: Vec<f64> }

/// About how many notes a frame has up to so many beats a second: the half waves that fit along its members, bending both ways, stretching and twisting (after Weyl). Close enough to say how many to look for, or that there are far too many.
fn about(f: &Frame, hz: f64) -> f64 { let w = hz * TAU; f.members.iter().map(|m| { let s = &m.sec; let k = |i: f64| (s.rho * s.a * w * w / (s.e * i)).powf(0.25); (f.nodes[m.b] - f.nodes[m.a]).norm() / PI * (k(s.iy) + k(s.iz) + w * ((s.rho / s.e).sqrt() + (s.rho * (s.iy + s.iz) / (s.g * s.j)).sqrt())) }).sum() }
/// What the frame sum says when it can't be done, for somebody who only knows the places they gave it.
fn plain(e: &str, places: usize) -> String {
    let hold = "Hold it somewhere, or stand it on something that gives."; match e.strip_prefix("nothing stops node ").and_then(|r| r.split(' ').next()?.parse::<usize>().ok()) { Some(n) if n < places => format!("Nothing stops place {n} from moving. {hold}"), Some(_) => format!("Nothing stops part of it from moving. {hold}"), None => "A member has no length, or a size or a material that can't be real.".into() }
}
/// Cuts each member into pieces, at least six to each wave that runs along it at this many beats a second: at half that many, a note then comes out within a few ten-thousandths. Always an even number, so the middle of a member, where it often moves the most, is a place too.
fn cut(f: &Frame, hz: f64) -> Result<(Frame, Vec<usize>), String> {
    let mut g = Frame { nodes: f.nodes.clone(), fixed: f.fixed.clone(), lumps: f.lumps.clone(), rests: f.rests.clone(), members: vec![] }; let mut from = vec![]; let w = hz * TAU;
    for (i, m) in f.members.iter().enumerate() {
        let s = &m.sec; let l = (f.nodes[m.b] - f.nodes[m.a]).norm(); let bend = (s.rho * s.a * w * w / (s.e * s.iy.min(s.iz))).powf(0.25) / (PI / 3.0); let along = (s.rho / s.e).sqrt().max((s.rho * (s.iy + s.iz) / (s.g * s.j)).sqrt()) * w * 8.0 / TAU; let n = (l * bend.max(along) / 2.0).ceil().max(1.0) * 2.0;
        if !n.is_finite() || g.members.len() as f64 + n > PIECES as f64 { return Err("Shaken that fast, it ripples in waves too short for this to follow. Shake it more slowly.".into()); }
        g.run(m.a, m.b, *s, m.up, n as usize); from.resize(g.members.len(), i);
    }
    Ok((g, from))
}
impl Ready {
    /// `top` is the fastest it will be shaken, beats a second. `damp` is the share of the damping that would just stop it swinging.
    pub fn new(f: &Frame, push: Push, top: f64, damp: f64) -> Result<Ready, String> {
        let bad = |s: &str| Err(s.to_string()); if !(damp > 0.0 && damp <= 0.5) { return bad("The damping has to be more than nothing, and a half at most."); } if !(top > 0.0 && top.is_finite()) { return bad("The speed it's shaken at has to be more than nothing."); } if !(0..=2).contains(&push.grows) { return bad("A push stays the same, grows with the speed or grows with its square."); }
        let sizes: Vec<f64> = push.loads.iter().flat_map(|l| [l.1[0], l.1[1], l.2[0], l.2[1]]).chain(push.floor).map(|v| v.norm()).collect(); if sizes.iter().any(|x| !x.is_finite()) { return bad("A push has to be a number."); } if sizes.iter().all(|x| *x == 0.0) { return bad("Nothing shakes it."); } if push.loads.iter().any(|l| l.0 >= f.nodes.len()) { return bad("Something pushes on a place that isn't there."); }
        let many = || Err(format!("It has more than {NOTES} notes near the speeds it's shaken at, too many to add up. Shake it more slowly.")); if about(f, top) > NOTES as f64 * 1.25 { return many(); } let (frame, from) = cut(f, top * 2.0)?; let solved = frame.solve().map_err(|e| plain(&e, f.nodes.len()))?;
        let still = [0, 1].map(|h| frame.load(&solved, &Case { loads: push.loads.iter().map(|l| (l.0, l.1[h], l.2[h])).collect(), felt: -push.floor[h] }).move_);
        let cut: Vec<(M3, f64, K12, K12)> = frame.members.iter().map(|m| { let (r, l) = axes(m, &frame.nodes); (r, l, stiff(&m.sec, l), mass(&m.sec, l)) }).collect(); let felt = |h: usize, r: M3| { let g = r * -push.floor[h]; [g.x, g.y, g.z, 0.0, 0.0, 0.0, g.x, g.y, g.z, 0.0, 0.0, 0.0] };
        // How much work a push does on a shape: what stirs a note, and how much the whole frame gives under it held still.
        let work = |h: usize, u: &[[f64; 6]]| { let mut s = 0.0; for (n, p, t) in &push.loads { s += p[h].dot(V3::from(&u[*n][..3])) + t[h].dot(V3::from(&u[*n][3..])); } if push.floor[h] != V3::ZERO { for (m, (r, _, _, w)) in frame.members.iter().zip(&cut) { s += dot(&times(w, &felt(h, *r)), &ends(m, *r, u)); } for &(n, kg, _) in &frame.lumps { s -= kg * push.floor[h].dot(V3::from(&u[n][..3])); } } s };
        let all = work(0, &still[0]) + work(1, &still[1]); if !(all > 0.0) { return bad("That push can't move it: it's all taken by what holds the frame."); }
        let floor = push.floor[0].dot(push.floor[0]) + push.floor[1].dot(push.floor[1]); let heavy = frame.members.iter().zip(&cut).map(|(m, c)| m.sec.rho * m.sec.a * c.1).sum::<f64>() + frame.lumps.iter().map(|l| l.1).sum::<f64>(); let mut want = (about(f, top * 1.2) as usize + 6).clamp(12, NOTES);
        loop {
            let notes = frame.ring(want); let mut o = Ready { frame: Frame::default(), from: vec![], hz: vec![], part: vec![], carries: vec![], miss: 1.0, top, damp, push: push.clone(), pull: vec![], spots: vec![], bars: vec![] };
            let mut shapes = vec![]; for (hz, u) in &notes { let w2 = (hz * TAU).powi(2); let mut m = 0.0; for (b, (r, _, _, k)) in frame.members.iter().zip(&cut) { let d = ends(b, *r, u); m += dot(&times(k, &d), &d); } for &(n, kg, i) in &frame.lumps { for d in 0..3 { m += kg * u[n][d].powi(2) + i * u[n][3 + d].powi(2); } }
                let p = cx(work(0, u), work(1, u)); o.hz.push(*hz); o.part.push(p.sq() / (m * w2) / all); o.carries.push(if floor > 0.0 { p.sq() / m / floor / heavy } else { 0.0 }); o.pull.push(p * (1.0 / (m * w2))); shapes.push((w2, u)); }
            // What's left out still gives, and that's put in. The rest of it is at most this: the left-out share, times how much a note at the next one up is stirred beyond its still give.
            let left = (1.0 - o.part.iter().sum::<f64>()).max(0.0); let reach = o.hz.last().map_or(0.0, |h| h / top); let some = notes.len() == want; o.miss = if left < 1e-9 { 0.0 } else if reach > 1.2 { left / (reach * reach - 1.0) } else { 1.0 };
            if o.miss > 0.01 && some && want < NOTES { want = (want * 3 / 2).min(NOTES); continue; } if o.miss > 0.01 { return many(); }
            o.spots = (0..frame.nodes.len()).map(|n| still.iter().map(|u| [u[n][0], u[n][1], u[n][2]]).chain(shapes.iter().map(|(_, u)| [u[n][0], u[n][1], u[n][2]])).collect()).collect();
            o.bars = frame.members.iter().zip(&cut).map(|(m, (r, l, k, w))| { let held = [0, 1].map(|h| { let (q, e) = (times(k, &ends(m, *r, &still[h])), times(w, &felt(h, *r))); inside(&std::array::from_fn(|i| q[i] - e[i]), *l) }); held.into_iter().chain(shapes.iter().map(|(w2, u)| { let d = ends(m, *r, u); let (q, e) = (times(k, &d), times(w, &d)); inside(&std::array::from_fn(|i| q[i] - w2 * e[i]), *l) })).collect() }).collect();
            o.frame = frame; o.from = from; return Ok(o);
        }
    }
    /// How much further than its still give each note swings at this speed, and how far behind.
    fn extra(&self, hz: f64) -> impl Iterator<Item = Cx> + '_ { self.hz.iter().map(move |h| { let r = hz / h; let c = cx(1.0 - r * r, 2.0 * self.damp * r); cx(r * r, -2.0 * self.damp * r) / c }) }
    /// How far each place moves, how hard each piece is worked and how hard each place is thrown about, at one speed. Moves are from the floor; throwing about includes it.
    pub fn at(&self, hz: f64) -> (Vec<f64>, Vec<f64>, Vec<f64>) {
        let w = hz * TAU; let grow = w.powi(self.push.grows); let by: Vec<Cx> = [cx(grow, 0.0), cx(0.0, grow)].into_iter().chain(self.extra(hz).zip(&self.pull).map(|(e, p)| e * *p * grow)).collect();
        let (mut moves, mut felt) = (vec![], vec![]); for s in &self.spots { let mut u = [Cx::ZERO; 3]; for (x, k) in s.iter().zip(&by) { for d in 0..3 { u[d] += *k * x[d]; } } moves.push(far(&u)); let a: [Cx; 3] = std::array::from_fn(|d| cx(self.push.floor[0].at(d), self.push.floor[1].at(d)) * grow - u[d] * (w * w)); felt.push(far(&a)); }
        let stress = self.bars.iter().zip(&self.frame.members).map(|(b, m)| { let mut f = [Cx::ZERO; 18]; for (x, k) in b.iter().zip(&by) { for i in 0..18 { f[i] += *k * x[i]; } } f.chunks(6).fold(0.0f64, |a, f| a.max(worst(&m.sec, f))) }).collect(); (moves, stress, felt)
    }
    /// Every speed from one to the other, looking closer round each note and round the worst it finds.
    pub fn sweep(&self, from: f64, to: f64, points: usize) -> Result<Swept, String> {
        if !(from >= 0.0 && to >= from && to <= self.top * (1.0 + 1e-9)) { return Err("The speeds have to go from a lower one to a higher one, no faster than it was made ready for.".into()); }
        let n = points.clamp(1, 2000); let mut at: Vec<f64> = if to > from { (0..=n).map(|i| from + (to - from) * i as f64 / n as f64).collect() } else { vec![from] }; for h in &self.hz { for k in [-3.0, -1.5, -0.75, 0.0, 0.75, 1.5, 3.0] { let f = h * (1.0 + k * self.damp); if f > from && f < to { at.push(f); } } } at.sort_by(|a, b| a.total_cmp(b)); at.dedup();
        let mut o = Swept { rows: vec![], moves: vec![(0.0, from); self.spots.len()], stress: vec![(0.0, from); self.bars.len()], felt: vec![(0.0, from); self.spots.len()] };
        let look = |o: &mut Swept, hz: f64| { let (m, s, g) = self.at(hz); let mut r = Row { hz, ..Default::default() }; for (i, v) in m.iter().enumerate() { if *v > r.moves { (r.moves, r.place) = (*v, i); } if *v > o.moves[i].0 { o.moves[i] = (*v, hz); } } for (i, v) in s.iter().enumerate() { if *v > r.stress { (r.stress, r.piece) = (*v, i); } if *v > o.stress[i].0 { o.stress[i] = (*v, hz); } } for (i, v) in g.iter().enumerate() { r.felt = r.felt.max(*v); if *v > o.felt[i].0 { o.felt[i] = (*v, hz); } } r };
        let rows: Vec<Row> = at.iter().map(|&f| look(&mut o, f)).collect();
        // Closing in on the worst, by thirds that fall in the golden ratio.
        for what in [(|r: &Row| r.moves) as fn(&Row) -> f64, |r| r.stress] { let i = (0..rows.len()).max_by(|&a, &b| what(&rows[a]).total_cmp(&what(&rows[b]))).unwrap(); let (mut a, mut b) = (at[i.saturating_sub(1)], at[(i + 1).min(at.len() - 1)]); let g = 0.618033988749895; let (mut c, mut d) = (b - g * (b - a), a + g * (b - a)); let (mut fc, mut fd) = (what(&look(&mut o, c)), what(&look(&mut o, d))); for _ in 0..if b > a { 18 } else { 0 } { if fc > fd { b = d; d = c; fd = fc; c = b - g * (b - a); fc = what(&look(&mut o, c)); } else { a = c; c = d; fc = fd; d = a + g * (b - a); fd = what(&look(&mut o, d)); } } }
        o.rows = rows; Ok(o)
    }
    /// Shaken at random. `level` says how strongly at each number of beats a second, rising: the push squared, per Hz (g²/Hz if the floor is one g). Straight lines between them on a chart with both scales in tens, as such tables are meant to be read.
    pub fn random(&self, level: &[(f64, f64)]) -> Result<Rough, String> {
        if level.len() < 2 || level.windows(2).any(|w| !(w[1].0 > w[0].0)) || level.iter().any(|l| !(l.0 > 0.0 && l.1 > 0.0 && l.1.is_finite())) { return Err("Shaking at random needs a list of at least two speeds, rising, each with how strong it is there.".into()); } let (from, to) = (level[0].0, level[level.len() - 1].0); if to > self.top * (1.0 + 1e-9) { return Err("The list goes faster than the frame was made ready for.".into()); } if self.push.grows != 0 || self.push.floor[1] != V3::ZERO || self.push.loads.iter().any(|l| l.1[1] != V3::ZERO || l.2[1] != V3::ZERO) { return Err("Shaking at random has no lag and doesn't grow with the speed.".into()); }
        let strong = |f: f64| { let i = level.windows(2).position(|w| f <= w[1].0).unwrap_or(level.len() - 2); let (a, b) = (level[i], level[i + 1]); a.1 * (b.1 / a.1).powf((f / a.0).ln() / (b.0 / a.0).ln()) };
        let mut at: Vec<f64> = level.iter().map(|l| l.0).chain((1..240).map(|i| from * (to / from).powf(i as f64 / 240.0))).collect(); for h in &self.hz { for k in -24i32..=24 { let f = h * (1.0 + self.damp * (k as f64 / 24.0 * 1.53).tan()); if f > from && f < to { at.push(f); } } } at.sort_by(|a, b| a.total_cmp(b)); at.dedup();
        // How much each pair of notes swings together, added up over all the speeds: once for moving, once for being thrown about.
        let n = self.hz.len() + 1; let (mut r, mut t) = (vec![0.0; n * n], vec![0.0; (n + 1) * (n + 1)]); let (mut g, mut h) = (vec![Cx::ZERO; n], vec![Cx::ZERO; n + 1]);
        let mut add = |f: f64, by: f64| { g[0] = Cx::ONE; for (i, e) in self.extra(f).enumerate() { g[i + 1] = e; } h[0] = Cx::ONE; let w2 = -(f * TAU).powi(2); for i in 0..n { h[i + 1] = g[i] * w2; } let by = by * strong(f); for (m, v, n) in [(&mut r, &g, n), (&mut t, &h, n + 1)] { for i in 0..n { for j in 0..=i { m[i * n + j] += by * (v[i].re * v[j].re + v[i].im * v[j].im); } } } };
        let mut by = vec![0.0; at.len()]; for (i, w) in at.windows(2).enumerate() { let d = (w[1] - w[0]) / 6.0; by[i] += d; by[i + 1] += d; add((w[0] + w[1]) / 2.0, d * 4.0); } for (f, d) in at.iter().zip(&by) { add(*f, *d); } for (m, n) in [(&mut r, n), (&mut t, n + 1)] { for i in 0..n { for j in 0..i { m[j * n + i] = m[i * n + j]; } } }
        let pair = |m: &[f64], a: &[f64], b: &[f64]| { let n = a.len(); (0..n).map(|i| a[i] * (0..n).map(|j| m[i * n + j] * b[j]).sum::<f64>()).sum::<f64>() }; let pull: Vec<f64> = std::iter::once(1.0).chain(self.pull.iter().map(|p| p.re)).collect(); let mut o = Rough::default(); let mut c = vec![0.0; n]; let mut e = vec![0.0; n + 1];
        for s in &self.spots { let (mut m, mut a) = (0.0, 0.0); for d in 0..3 { for (i, k) in pull.iter().enumerate() { c[i] = s[if i == 0 { 0 } else { i + 1 }][d] * k; } e[0] = self.push.floor[0].at(d); e[1..].copy_from_slice(&c); m += pair(&r, &c, &c); a += pair(&t, &e, &e); } o.moves.push(m.max(0.0).sqrt()); o.felt.push(a.max(0.0).sqrt()); }
        for (b, m) in self.bars.iter().zip(&self.frame.members) { let s = &m.sec; let mut most = 0.0f64; for x in 0..3 {
            let v: [Vec<f64>; 6] = std::array::from_fn(|i| pull.iter().enumerate().map(|(j, k)| b[if j == 0 { 0 } else { j + 1 }][x * 6 + i] * k).collect()); let two = |i: usize, j: usize| pair(&r, &v[i], &v[j]); let (nn, yy, zz, ny, nz, yz) = (two(0, 0), two(4, 4), two(5, 5), two(0, 4), two(0, 5), two(4, 5)); let (a, y, z) = (1.0 / s.a, s.cz / s.iy, s.cy / s.iz);
            let bend = if s.round { let d = ((yy - zz) / 2.0).hypot(yz); nn.max(0.0).sqrt() * a + ((yy + zz) / 2.0 + d).max(0.0).sqrt() * y } else { [(1.0, 1.0), (1.0, -1.0), (-1.0, 1.0), (-1.0, -1.0)].iter().map(|(p, q)| nn * a * a + yy * y * y + zz * z * z + 2.0 * (p * ny * a * y + q * nz * a * z + p * q * yz * y * z)).fold(0.0, f64::max).sqrt() };
            let shear = two(3, 3).max(0.0).sqrt() / s.wt + s.sh * (two(1, 1) + two(2, 2)).max(0.0).sqrt() / s.a; most = most.max((bend * bend + 3.0 * shear * shear).sqrt()); } o.stress.push(most); }
        Ok(o)
    }
}

// ---- what the page calls ----
use crate::abi::{give, list, oops};
struct Read<'a>(&'a [f64]);
impl Read<'_> { fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let n = self.n(); if n.is_finite() && n >= 0.0 { n as usize } else { 0 } } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) } fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() } }
/// One long list in, SI units. The places: where, what holds each, kg, kg·m². The members: two ends, 0 bar, 1 tube or 2 boxed, three sizes, E, G, density, which way is up. What gives: a place and six stiffnesses. The floor's two halves, how it grows, the pushes: a place, two halves of force and two of twist. The damping. Then how many levels there are for shaking at random, each with its Hz; or none, and from, to and how many steps.
/// One list back: how many places and members, how far out it may be, the notes with what each accounts for and carries, the rows of the sweep, then for each place how far it moves and is thrown about, and for each member its stress, each with its Hz (nothing, if it's at random).
#[no_mangle] pub extern "C" fn shake_run(p: *const f64, n: usize) -> usize {
    let mut r = Read(list(p, n)); let mut f = Frame::default(); let mut lumps = vec![]; for (i, (at, bits, kg, spin)) in r.many(|r| (r.v(), r.k(), r.n(), r.n())).into_iter().enumerate() { f.node(at); f.fixed[i] = std::array::from_fn(|d| bits >> d & 1 == 1); if kg > 0.0 || spin > 0.0 { lumps.push((i, kg, spin)); } } f.lumps = lumps; let places = f.nodes.len();
    for (a, b, kind, s, e, g, rho, up) in r.many(|r| (r.k(), r.k(), r.k(), [r.n(), r.n(), r.n()], r.n(), r.n(), r.n(), r.v())) { if a >= places || b >= places { return oops("A member ends at a place that isn't there.".into()); } f.member(a, b, match kind { 0 => Section::bar(s[0], s[1], e, g, rho), 1 => Section::tube(s[0], s[1], e, g, rho), _ => Section::boxed(s[0], s[1], s[2], e, g, rho) }, up); }
    f.rests = r.many(|r| (r.k(), std::array::from_fn(|_| r.n()))); if f.rests.iter().any(|x| x.0 >= places) { return oops("Something holds up a place that isn't there.".into()); } let members = f.members.len();
    let floor = [r.v(), r.v()]; let grows = r.n() as i32; let loads = r.many(|r| (r.k(), [r.v(), r.v()], [r.v(), r.v()])); let damp = r.n(); let level = r.many(|r| (r.n(), r.n())); let (from, to, points) = (r.n(), r.n(), r.n()); if !points.is_finite() { return oops("The list of places, members and pushes stops short.".into()); }
    let ready = match Ready::new(&f, Push { loads, floor, grows }, level.last().map_or(to, |l| l.0), damp) { Ok(x) => x, Err(e) => return oops(e) }; let mut o = vec![places as f64, members as f64, ready.miss, ready.hz.len() as f64]; for i in 0..ready.hz.len() { o.extend([ready.hz[i], ready.part[i], ready.carries[i]]); }
    let mut most = vec![(0.0, 0.0); members]; let mut top = |s: &mut dyn Iterator<Item = (f64, f64)>| { for (x, &i) in s.zip(&ready.from) { if x.0 > most[i].0 { most[i] = x; } } };
    if level.is_empty() { let s = match ready.sweep(from, to, points as usize) { Ok(s) => s, Err(e) => return oops(e) }; o.push(s.rows.len() as f64); for x in &s.rows { o.extend([x.hz, x.moves, x.stress, x.felt]); } for i in 0..places { o.extend([s.moves[i].0, s.moves[i].1, s.felt[i].0, s.felt[i].1]); } top(&mut s.stress.iter().copied()); }
    else { let s = match ready.random(&level) { Ok(s) => s, Err(e) => return oops(e) }; o.push(0.0); for i in 0..places { o.extend([s.moves[i], 0.0, s.felt[i], 0.0]); } top(&mut s.stress.iter().map(|x| (*x, 0.0))); }
    for m in most { o.extend([m.0, m.1]); } give(o)
}
