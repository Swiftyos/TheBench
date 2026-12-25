//! How a frame made of long members swings by itself, worked out so closely that what's left is rounding.
//! Each member carries its weight all along it. Slices of a thick one also turn as it bends, and slide over each other (Timoshenko's beam). A member whose `ks` is nought is a slim one, and does neither (Euler's beam).
//! The two ends of a piece move as they do when it's held still. On top of that it gets extra curves that are nought at both ends: Legendre's polynomials, added up once or twice. They don't mix with the ends or with each other when the piece is only bent, so holding still costs nothing more. They only mix through their weight. With a few of them, a piece as long as half a wave is right to nine figures (Szabo and Babuska, Finite Element Analysis, 1991, has the idea).
use crate::{frame::*, math::*, sym::Sky};

/// Where along a piece things are looked at: its ends, its middle and the quarters.
pub const AT: usize = 5;
/// The most extra curves of one kind that a piece gets.
const MOST: usize = 28;

/// Legendre's polynomials at x, from 0 to n.
fn legendre(x: f64, n: usize) -> Vec<f64> { let mut p = vec![1.0, x]; for i in 1..n.max(1) { let k = i as f64; p.push(((2.0 * k + 1.0) * x * p[i] - k * p[i - 1]) / (k + 1.0)); } p }
/// Gauss's points and weights between 0 and 1.
pub(crate) fn gauss(n: usize) -> Vec<(f64, f64)> {
    (0..n).map(|i| { let mut x = -(std::f64::consts::PI * (i as f64 + 0.75) / (n as f64 + 0.5)).cos(); let mut d = 1.0; for _ in 0..100 { let p = legendre(x, n); d = n as f64 * (x * p[n] - p[n - 1]) / (x * x - 1.0); let s = p[n] / d; x -= s; if s.abs() < 1e-16 { break; } } (0.5 + 0.5 * x, 1.0 / ((1.0 - x * x) * d * d)) }).collect()
}

/// One way a piece can move without the others noticing: along itself, twisting, or bending one way or the other.
#[derive(Clone)]
struct Way { /** Which of the piece's twelve ends' moves it takes, and which way round. */ ends: Vec<(usize, f64)>, /** Where its extra curves start in the long list. */ first: usize, /** How hard its ends are to move, then each curve by itself. */ k: Vec<f64>, extra: Vec<f64>, /** Its weight, ends first, then curves. */ m: Vec<f64>, /** Weight for each metre, and how hard a metre is to turn. */ rho: (f64, f64), bends: bool, phi: f64, slim: bool, l: f64, n: usize, /** For each spot along it, what each curve's own weight adds: to the push there, then to the bend. */ adds: Vec<[Vec<f64>; 2]> }
impl Way {
    fn size(&self) -> usize { self.ends.len() + self.extra.len() }
    /// How far each curve goes, and how far it turns the slice, at a share `s` of the way along.
    fn shape(&self, s: f64) -> Vec<(f64, f64)> {
        let (l, x, n) = (self.l, 2.0 * s - 1.0, self.n); let p = legendre(x, n + 4); let once = |i: usize| (p[i + 1] - p[i - 1]) / (2 * i + 1) as f64;
        if !self.bends { return [(1.0 - s, 0.0), (s, 0.0)].into_iter().chain((1..=n).map(|i| (l / 2.0 * once(i), 0.0))).collect(); }
        let (f, c) = (self.phi, 1.0 / (1.0 + self.phi)); let (s2, s3) = (s * s, s * s * s);
        let mut o = vec![(c * (1.0 - 3.0 * s2 + 2.0 * s3 + f * (1.0 - s)), 6.0 * c / l * (s2 - s)), (l * c * (s - 2.0 * s2 + s3 + f / 2.0 * (s - s2)), c * (1.0 - 4.0 * s + 3.0 * s2 + f * (1.0 - s))), (c * (3.0 * s2 - 2.0 * s3 + f * s), 6.0 * c / l * (s - s2)), (l * c * (s3 - s2 - f / 2.0 * (s - s2)), c * (3.0 * s2 - 2.0 * s + f * s))];
        for j in 2..n + 2 { let k = j as f64; let twice = ((p[j + 2] - p[j]) / (2.0 * k + 3.0) - (p[j] - p[j - 2]) / (2.0 * k - 1.0)) / (2.0 * k + 1.0); o.push((l * l / 4.0 * twice, l / 2.0 * once(j))); }
        if !self.slim { o.push((l * (3.0 * s2 - 2.0 * s3 - s), 6.0 * (s - s2))); for i in 1..=n { o.push((l / 2.0 * once(i), 0.0)); } }
        o
    }
    fn finish(mut self, k: &K12, stiff: (f64, f64), deep: bool) -> Way {
        let (e, l, n) = (self.ends.len(), self.l, self.n); self.k = (0..e * e).map(|i| { let (a, b) = (self.ends[i / e], self.ends[i % e]); k[a.0][b.0] * a.1 * b.1 }).collect();
        self.extra = if !self.bends { (1..=n).map(|i| stiff.0 * l / (2 * i + 1) as f64).collect() } else { let mut o: Vec<f64> = (2..n + 2).map(|j| stiff.0 * l / (2 * j + 1) as f64).collect(); if !self.slim { o.push(12.0 * stiff.0 / l + stiff.1 * l); o.extend((1..=n).map(|i| stiff.1 * l / (2 * i + 1) as f64)); } o };
        let z = self.size(); self.m = vec![0.0; z * z]; let points = gauss(n + 5);
        for &(s, w) in &points { let c = self.shape(s); for i in 0..z { let (a, b) = (w * l * self.rho.0 * c[i].0, w * l * self.rho.1 * c[i].1); for (m, c) in self.m[i * z..=i * z + i].iter_mut().zip(&c) { *m += a * c.0 + b * c.1; } } } for i in 0..z { for j in 0..i { self.m[j * z + i] = self.m[i * z + j]; } }
        if deep { self.adds = (0..AT).map(|a| { let to = a as f64 / (AT - 1) as f64; let mut o = [vec![0.0; z], vec![0.0; z]]; for &(s, w) in &points { for (j, c) in self.shape(s * to).iter().enumerate() { let w = w * to * l; o[0][j] += w * self.rho.0 * c.0; o[1][j] += w * (self.rho.0 * c.0 * (to * l * (1.0 - s)) - self.rho.1 * c.1); } } o }).collect(); }
        self
    }
    fn pick(&self, d: &[f64; 12], u: &[f64]) -> Vec<f64> { self.ends.iter().map(|e| d[e.0] * e.1).chain(u[self.first..self.first + self.extra.len()].iter().copied()).collect() }
    /// Stiffness plus so many times the weight, with the extra curves worked out of it: what's left between the ends, and how the curves follow. Also how many of the curves have gone past their own note.
    fn fold(&self, shift: f64) -> (Vec<f64>, Fold, usize) {
        let (e, z) = (self.ends.len(), self.size()); let b = z - e; let mut s: Vec<f64> = (0..e * e).map(|i| self.k[i] + shift * self.m[i / e * z + i % e]).collect(); if shift == 0.0 || b == 0 { return (s, Fold::default(), 0); }
        // L D L' of the curves by themselves.
        let mut a: Vec<f64> = (0..b * b).map(|i| shift * self.m[(e + i / b) * z + e + i % b] + if i / b == i % b { self.extra[i / b] } else { 0.0 }).collect(); let mut past = 0;
        for i in 0..b { for j in 0..=i { let mut x = a[i * b + j]; for k in 0..j { x -= a[i * b + k] * a[j * b + k] * a[k * b + k]; } if i == j { if x < 0.0 { past += 1; } a[i * b + i] = if x == 0.0 { f64::MIN_POSITIVE } else { x }; } else { a[i * b + j] = x / a[j * b + j]; } } }
        let mut f = Fold { a, to: vec![0.0; b * e], b }; for c in 0..e { let mut v: Vec<f64> = (0..b).map(|i| shift * self.m[(e + i) * z + c]).collect(); f.solve(&mut v); for i in 0..b { f.to[i * e + c] = v[i]; } }
        for i in 0..e { for j in 0..e { s[i * e + j] -= (0..b).map(|k| shift * self.m[(e + k) * z + i] * f.to[k * e + j]).sum::<f64>(); } } (s, f, past)
    }
}
#[derive(Default)] struct Fold { a: Vec<f64>, to: Vec<f64>, b: usize }
impl Fold { fn solve(&self, v: &mut [f64]) { let b = self.b; for i in 0..b { for k in 0..i { v[i] -= self.a[i * b + k] * v[k]; } } for i in 0..b { v[i] /= self.a[i * b + i]; } for i in (0..b).rev() { for k in i + 1..b { v[i] -= self.a[k * b + i] * v[k]; } } } }

struct Piece { a: usize, b: usize, r: M3, ways: [Way; 4] }
impl Piece {
    fn local(&self, u: &[f64]) -> [f64; 12] { let mut d = [0.0; 12]; for (b, n) in [self.a, self.b].into_iter().enumerate() { for h in 0..2 { let g = self.r * V3::from(&u[n * 6 + h * 3..]); for c in 0..3 { d[b * 6 + h * 3 + c] = g.at(c); } } } d }
    fn back(&self, d: &[f64; 12], o: &mut [f64]) { for (b, n) in [self.a, self.b].into_iter().enumerate() { for h in 0..2 { let g = self.r.inv(v3(d[b * 6 + h * 3], d[b * 6 + h * 3 + 1], d[b * 6 + h * 3 + 2])); for c in 0..3 { o[n * 6 + h * 3 + c] += g.at(c); } } } }
}
/// The wave that runs along a member at `w` radians a second: how much of a turn it makes for each metre, bending, and along or twisting.
pub fn waves(s: &Section, w: f64) -> (f64, f64) {
    let i = s.iy.min(s.iz); let c = s.rho * s.a * w * w / (s.e * i); let (ky, kz) = s.shares(); let bend = if s.ks > 0.0 { let (a, b) = (s.rho * w * w / (s.g * ky.min(kz)), s.rho * w * w / s.e); ((a + b) / 2.0 + ((a - b).powi(2) / 4.0 + c).sqrt()).sqrt() } else { c.powf(0.25) }; (bend, w * (s.rho / s.e).sqrt().max((s.rho * (s.iy + s.iz) / (s.g * s.j)).sqrt()))
}
/// How many extra curves a piece needs when it's so many radians of a wave long, so that a note is out by a thousand-millionth at most. The error falls as [(q)! / (2q)!]2 turn^2q / (2q + 1), where q goes up by one with each curve: one with none for stretching, two for bending.
fn curves(turn: f64, bends: bool) -> usize { let (mut q, mut c, mut n) = (1.0, 0.25 * turn * turn, 0); if bends { q = 2.0; c *= (turn / 6.0).powi(2); } while n < MOST && (n < 1 || c / (2.0 * q + 1.0) > 2e-9) { n += 1; q += 1.0; c *= (turn / (4.0 * q - 2.0)).powi(2); } n }

/// About how many notes a frame has up to so many beats a second: the half waves that fit along its members, bending both ways, stretching and twisting (after Weyl). Close enough to say how many to look for, or that there are far too many.
pub fn about(f: &Frame, hz: f64) -> f64 { let w = hz * std::f64::consts::TAU; f.members.iter().map(|m| { let s = &m.sec; let k = |i: f64| (s.rho * s.a * w * w / (s.e * i)).powf(0.25); (f.nodes[m.b] - f.nodes[m.a]).norm() / std::f64::consts::PI * (k(s.iy) + k(s.iz) + w * ((s.rho / s.e).sqrt() + (s.rho * (s.iy + s.iz) / (s.g * s.j)).sqrt())) }).sum() }
/// The other way round: about how fast it has to go to have so many notes.
fn speed(f: &Frame, many: f64) -> f64 { let (mut lo, mut hi) = (1e-9, 1e9); for _ in 0..80 { let m = f64::sqrt(lo * hi); if about(f, m) < many { lo = m } else { hi = m } } hi }
/// One way a frame swings by itself.
#[derive(Clone, Debug)]
pub struct Note { pub hz: f64, /** How each place moves and turns. The most is 1. */ pub moves: Vec<[f64; 6]>, /** How far out `hz` may be because the members are drawn as lines, as a share: 0.01 is one part in a hundred. It takes the corners to be firm. See `Lines`. */ pub out: f64, /** How much lower it may be if the corners are only tube welded to tube, with no plate or block inside. */ pub soft: f64 }
/// How many separate parts it's in. Each that's loose can go six ways without bending.
fn parts(f: &Frame, ties: &[Tie]) -> usize { let n = f.nodes.len(); let mut up: Vec<usize> = (0..n).collect(); fn root(up: &mut [usize], mut i: usize) -> usize { while up[i] != i { up[i] = up[up[i]]; i = up[i]; } i } for (a, b) in f.members.iter().map(|m| (m.a, m.b)).chain(ties.iter().map(|t| (t.a, t.b))) { let (a, b) = (root(&mut up, a), root(&mut up, b)); up[a] = b; } (0..n).filter(|&i| up[i] == i).count() }
/// About what its first note is, radians a second squared, from how stiff its members are and what they and the lumps weigh. Only to start from: it's put right once a note is known.
fn slow(f: &Frame) -> f64 {
    let mut kg = vec![0.0; f.nodes.len()]; for &(n, m, _) in &f.lumps { kg[n] += m; } let lumps: f64 = kg.iter().sum(); let mut own = 0.0; let bars: Vec<(usize, usize, f64)> = f.members.iter().map(|m| { let l = (f.nodes[m.b] - f.nodes[m.a]).norm(); let w = m.sec.rho * m.sec.a * l; own += w; (m.a, m.b, 3.0 * m.sec.e * m.sec.iy.min(m.sec.iz) / l.powi(3)) }).collect(); for m in &f.members { let w = m.sec.rho * m.sec.a * (f.nodes[m.b] - f.nodes[m.a]).norm() / 2.0; kg[m.a] += w; kg[m.b] += w; }
    let one = bars.iter().filter(|b| kg[b.0] + kg[b.1] > 0.0).map(|b| b.2 / (kg[b.0] + kg[b.1])).fold(f64::INFINITY, f64::min); let long = if own > 0.0 { (speed(f, 1.0) * std::f64::consts::TAU).powi(2) * own / (own + lumps) } else { f64::INFINITY }; one.min(long)
}
/// The slowest notes of a frame, and how each of its places moves. Members are cut and curved as finely as it takes, whatever pieces they came in. If there are fewer than `want`, that's all it has.
/// What flies has six ways of moving that aren't notes, and what's in several loose parts has six for each. They store nothing, so they're left out.
/// Every note is put back into the equations before it's believed. If it can't be done it says why: there's always at least one note in a good answer.
pub fn ring(f: &Frame, ties: &[Tie], want: usize) -> Result<Vec<Note>, String> {
    if want == 0 { return Ok(vec![]); } let places = f.nodes.len(); if !(f.weight() > 0.0) { return Err("It weighs nothing, so nothing in it can swing.".into()); }
    let mut w = speed(f, want as f64 + 2.0) * std::f64::consts::TAU; let mut shift = 0.0; let mut extra = 0; let mut sure = false; let lines = Lines::new(f);
    for _ in 0..12 {
        let mut g = Frame { nodes: f.nodes.clone(), fixed: f.fixed.clone(), lumps: f.lumps.clone(), rests: f.rests.clone(), members: vec![] }; let mut from = vec![]; for m in &f.members { from.push(g.members.len()); let l = (f.nodes[m.b] - f.nodes[m.a]).norm(); let (a, b) = waves(&m.sec, w); g.run(m.a, m.b, m.sec, m.up, ((a.max(b) * l / 12.0).ceil().max(1.0) as usize).min(400)); } from.push(g.members.len());
        let hum = Hum::new(&g, ties, w, false); let mut held = if shift > 0.0 { hum.hold(shift) } else { hum.hold(0.0) };
        // Loose: held by a share of its own weight instead, about as much as its first note takes.
        if held.is_err() { if shift == 0.0 { shift = 0.3 * slow(f); extra = 6 * parts(f, ties); } for _ in 0..12 { held = hum.hold(shift); if held.is_ok() { break; } shift *= 10.0; } } let Ok(held) = held else { return Err("Its notes can't be worked out: some of it is far stiffer than the rest, or nothing joins it on.".into()) };
        let (found, all) = hum.notes(&held, want + extra, 0.0)?; let got = found.len(); let found: Vec<_> = found.into_iter().filter(|(w2, _)| *w2 > 1e-7 * shift).collect();
        if shift > 0.0 && !sure { sure = true; let first = found.first().map_or(1e-6 * shift, |x| x.0); if first < 1e-2 * shift || first > 1e4 * shift { shift = 0.3 * first; sure = !found.is_empty() && first > 1e-5 * shift; continue; } }
        if found.len() < want && !all { extra += want - found.len() + 6; continue; } if found.is_empty() { return Err(if got > 0 { "It has no notes: it can move, but nothing in it bends." } else { "It has no notes: all its weight is held still." }.into()); } let mut found = found; found.truncate(want);
        let top = found.last().map_or(0.0, |x| x.0.sqrt()); if top > w * 1.05 { w = top * 1.1; continue; }
        for (w2, u) in &found { if !(hum.off(&held, *w2, u) < 1e-5) { return Err("Its notes can't be worked out closely enough: some of it is far stiffer or far lighter than the rest.".into()); } }
        return Ok(found.into_iter().map(|(w2, u)| { let (out, soft) = lines.out(f, &hum, &from, w2, &u); let u: Vec<[f64; 6]> = u[..places * 6].chunks(6).map(|c| std::array::from_fn(|i| c[i])).collect(); let big = u.iter().flatten().fold(0.0f64, |m, x| m.max(x.abs())).max(1e-300); Note { hz: w2.sqrt() / std::f64::consts::TAU, moves: u.iter().map(|c| c.map(|x| x / big)).collect(), out, soft } }).collect());
    } Err("Its notes can't be worked out: the sums don't settle.".into())
}

/// How far a note may be out because each member is drawn as a line. A solid thing does what a line can't:
/// - The walls of a box give under their own weight as it swings, and a box that twists leans over into a lozenge. Both are worked out by hand from how the walls bend, as a closed frame one slice thick. On 12 boxes without ends that came to between 1 and 1.6 times what solid sums gave, for waves six widths long or more.
/// - A solid bar curls across itself in short waves: at most 5 parts in 10,000 when the wave is six times as long as it's wide, and more for wide flat ones, going up as its fourth power (it holds the solid sums for bars from 1:8 to 5:1, thinning by up to 0.45).
/// - An end that's held flat can't curl or warp, so it holds as if the member were a little shorter: 0.3 of its width across the bend times how much it thins, squared, and 0.004 of its depth (that holds solid sums for eleven bars). Twisted, it's how far the warping reaches in (Vlasov). Where it meets another at an angle, the part that's inside the other one hardly gives: firm corners made of solids took 0.3 to 0.95 of that length off. Where it runs on into a thicker one, the pull takes a while to spread, as if it were longer by up to 0.3 of its width (a round bar joined to a solid that never ends gives 0.27).
/// Those take every corner to be firm. A corner that's only tube welded to tube gives far more, and always makes the note lower, so that's kept apart:
/// - A box that twists is pushed round by two of its walls and not by four, so it leans into a lozenge there, which dies away along it as it does for a beam on a soft bed. In the plane of the corner its side walls slide, and its faces can't pull round the fold. Solid sums for nine corners gave 0.34 to 0.79 of what the first comes to.
/// - A round tube goes oval: that's the pipe code's figure for a single mitre (ASME B31.3, appendix D).
/// Each counts for as much as that spot matters to the note: what's stored there, or how much of the weight that swings is there. They're fair guesses at the most, and not promises. They don't know about bolts, a tube joined to the middle of a wider wall, or what's inside a lump.
pub struct Lines { sizes: Vec<Slack>, ends: Vec<[End; 2]> }
/// How much longer or shorter an end may as well be, with firm corners: bent about local y, about local z, and twisted. Then how much longer with soft ones, for the same three.
#[derive(Clone, Copy)] struct End { bend: [f64; 2], twist: f64, soft: [f64; 3] }
/// For one section, how much slower the square of a note is for each radian a second squared, for what stretches, twists, and bends each way; how that runs off as the walls get near a note of their own; and that note, squared.
#[derive(Clone, Copy)] struct Slack { by: [f64; 4], walls: [f64; 4], own: [f64; 4], lone: f64, /** How much shorter it seems in twist when an end is held flat. */ flat: f64, /** And bent about local y and local z. */ grip: [f64; 2], wide: f64, /** For a soft corner: how much longer it seems, bent about local y and local z. */ fold: [f64; 2], /** And how far it leans for each Nm of twist. */ lean: f64 }
impl Slack {
    fn of(s: &Section) -> Slack {
        let (b, h, v) = (2.0 * s.cy, 2.0 * s.cz, thins(s.e, s.g)); let wide = b.max(h); let ip = s.iy + s.iz; let slow = s.rho / s.e; let sheet = |t: f64| s.e * t.powi(3) / 12.0 / (1.0 - v * v); let (gj, never) = (s.g * s.j, f64::INFINITY);
        // The wave that bends it, to the fourth power, is this times how fast it goes, squared.
        let curl = |b: f64, h: f64, i: f64| 1e-3 * (b / h).max(1.0) * s.a * slow / i * wide.powi(4); let mut o = Slack { by: [v * v * slow * ip / s.a, 0.0, curl(h, b, s.iz), curl(b, h, s.iy)], walls: [0.0; 4], own: [never; 4], lone: never, flat: 0.0, grip: { let v = if v > 0.0 { v } else { 0.3 }; [(b, h), (h, b)].map(|(across, deep)| 0.3 * v * v * across + 0.004 * deep) }, wide, fold: [0.0; 2], lean: 0.0 };
        if s.round { let t = s.cy * (1.0 - (1.0 - s.a / (std::f64::consts::PI * s.cy * s.cy)).max(0.0).sqrt()); let r = s.cy - t / 2.0; if t < 0.5 * s.cy { o.lone = 7.2 * sheet(t) / (s.rho * t * r.powi(4)); o.fold = [1.2 * r * (r / t).powf(5.0 / 6.0); 2]; } return o; }
        let Some(t) = s.wall() else { let mu = (1.0 - s.j / ip).max(0.0); o.flat = 1.1 * mu * (s.e * (b * h).powi(3) / 144.0 / gj).sqrt(); o.by[1] = o.flat.powi(2) * s.rho * ip / gj; return o; };
        let (p, q, d) = (b - t, h - t, sheet(t)); let (mf, mw) = (s.rho * t * (2.0 * p + 2.0 / 3.0 * q), s.rho * t * (2.0 * q + 2.0 / 3.0 * p)); let rack = 24.0 * d / (p + q); let load = s.rho * t; o.lone = rack * 4.0 * (1.0 / (mf * q * q) + 1.0 / (mw * p * p));
        // Bent: the two walls across bow between the other two. `p` is how wide they are.
        for (way, p, q) in [(2, q, p), (3, p, q)] { let c = 1.0 / 120.0 - p / (12.0 * p + 4.0 * q) / 12.0; o.walls[way] = 2.0 * p * t / s.a * load * c * p.powi(4) / d; o.own[way] = (d / load) / (1.2 * c * p.powi(4)).max(q.powi(4) / 1558.0); }
        // Twisted: how unevenly the walls' own weight pushes it round, corner by corner, and along each wall.
        let push = (mw * p / 2.0 - s.rho * ip / p) * p / 2.0 + load * (p - q) * (p * p + q * q) / 30.0; let bow = |u: f64, a: f64| 4.0 * 0.0021164 * (load * u).powi(2) * (a / 2.0).powi(5) / d; o.walls[1] = (push * push / rack + bow(p / 2.0, p) + bow(q / 2.0, q)) / (s.rho * ip); o.own[1] = o.lone;
        let lift = p * q / 4.0 * (p - q) / (p + q); let ring = p * q * (p + q) / 2.0 * t; o.flat = 1.1 * ((1.0 - s.j / ring).max(0.0) * s.e * lift * lift * 2.0 * (p + q) * t / 3.0 / gj).sqrt(); o.by[1] = o.flat.powi(2) * s.rho * ip / gj;
        // A soft corner. What stops the lean from spreading is that each wall has to bend in its own plane to follow it.
        let fold = |i: f64, p: f64, q: f64| ((s.e * i / (2.0 * s.g * t * p * p) - p + 2.0 * q) / 2.0).max(0.0); o.fold = [fold(s.iy, q, p), fold(s.iz, p, q)]; let keeps = s.e * (p * q).powi(2) * t * (p + q) / 96.0; o.lean = (rack / 4.0 / keeps).powf(0.25) / (8.0 * rack); o
    }
    fn at(&self, way: usize, w2: f64) -> f64 { let r = 1.1 * w2 / self.own[way]; self.by[way] * w2 + if self.walls[way] > 0.0 { if r < 0.99 { self.walls[way] * w2 / (1.0 - r) } else { 1.0 } } else { 0.0 } }
}
impl Lines {
    pub fn new(f: &Frame) -> Lines {
        let sizes: Vec<Slack> = f.members.iter().map(|m| Slack::of(&m.sec)).collect(); let mut at: Vec<Vec<usize>> = vec![vec![]; f.nodes.len()]; for (i, m) in f.members.iter().enumerate() { at[m.a].push(i); at[m.b].push(i); }
        let ends = f.members.iter().enumerate().map(|(i, m)| { let own = &sizes[i]; [m.a, m.b].map(|n| {
            let held = &f.fixed[n][3..]; let mut e = End { bend: if held.contains(&true) { own.grip } else { [0.0; 2] }, twist: if held == [true; 3] { own.flat } else { 0.0 }, soft: [0.0; 3] };
            let out_of = |k: usize| { let o = &f.members[k]; (f.nodes[if o.a == n { o.b } else { o.a }] - f.nodes[n]).unit() }; let me = out_of(i);
            for &j in &at[n] { if j == i { continue; } let (o, q, to) = (&f.members[j], &sizes[j], out_of(j)); let (s, t) = (&m.sec, &o.sec); let c = me.dot(to); let side = me - to * c;
                // How far it runs before it comes out of the other one: nothing if they run straight on, half that one's depth at a right angle, and more if it folds back.
                if side.norm() > 0.02 { let (r, _) = axes(o, &f.nodes); let side = side.unit(); let half = (t.cy / side.dot(r.1).abs().max(1e-9)).min(t.cz / side.dot(r.2).abs().max(1e-9)); let hid = (half * ((1.0 + c) / (1.0 - c)).sqrt()).min(q.wide); for k in 0..2 { e.bend[k] = e.bend[k].max(hid + own.grip[k]); } e.twist = e.twist.max(hid + own.flat);
                    let turn = if c > 0.0 { 1.0 } else { 1.0 - c * c }; let soft = [own.fold[0], own.fold[1], s.g * s.j * own.lean.max(q.lean)]; for k in 0..3 { e.soft[k] = e.soft[k].max(turn * soft[k]); } }
                if c < -0.94 && (t.a > s.a * (1.0 + 1e-9) || t.iy > s.iy * (1.0 + 1e-9) || t.iz > s.iz * (1.0 + 1e-9)) { e.bend = e.bend.map(|b| b.max(0.3 * own.wide)); e.twist = e.twist.max(0.3 * own.wide); } } e }) }).collect();
        Lines { sizes, ends }
    }
    /// For the note `u`, one kilogram moving, `w2` radians a second squared: how far out it may be, and how much lower with soft corners. `from`: which piece each member starts at, and one more.
    pub fn out(&self, f: &Frame, hum: &Hum, from: &[usize], w2: f64, u: &[f64]) -> (f64, f64) {
        let (mut o, mut soft) = (0.0, 0.0); let mut lone = false; for (i, m) in f.members.iter().enumerate() { let (s, q) = (&m.sec, &self.sizes[i]); lone |= w2 > q.lone; let (first, last) = (from[i], from[i + 1] - 1);
            for (k, piece) in [first, last].into_iter().enumerate() { let e = self.ends[i][k]; let deep = e.bend[0].max(e.bend[1]); if deep + e.twist > 0.0 { let p = hum.pulls(piece, w2, u); let p: [f64; 6] = std::array::from_fn(|d| p[k * 6 + d].powi(2) / w2); let (ky, kz) = s.shares(); let slide = |k: f64| if k > 0.0 { 1.0 / (k * s.g * s.a) } else { 0.0 }; let (twist, by, bz) = (p[3] / (s.g * s.j), p[4] / (s.e * s.iy), p[5] / (s.e * s.iz)); o += e.bend[0] * by + e.bend[1] * bz + deep * (p[0] / (s.e * s.a) + p[1] * slide(ky) + p[2] * slide(kz)) + e.twist * twist; soft += e.soft[0] * by + e.soft[1] * bz + e.soft[2] * twist; } }
            for piece in first..=last { for (way, share) in hum.weighs(piece, u).into_iter().enumerate() { if share > 0.0 { o += share * q.at(way, w2); } } } }
        // Give that's added in a row lowers a note by this at the most (Dunkerley).
        (if lone { 1.0 } else { (o / 2.0).min(1.0) }, 1.0 - 1.0 / (1.0 + soft).sqrt())
    }
}

/// A frame with everything ready to be swung.
pub struct Hum { eq: Vec<i32>, start: Vec<usize>, pieces: Vec<Piece>, lumps: Vec<(usize, f64, f64)>, base: Sky, /** Moves of the places, then how much of each extra curve. */ pub size: usize, places: usize }
pub struct Held { s: Sky, shift: f64, folds: Vec<[Fold; 4]> }
impl Hum {
    /// `w`: the fastest it has to follow, radians a second. `deep`: whether it will be asked what goes on inside the pieces.
    pub fn new(f: &Frame, ties: &[Tie], w: f64, deep: bool) -> Hum {
        let mut done: Vec<([f64; 10], [Way; 4])> = vec![]; let (eq, start) = f.number(ties); let mut at = f.nodes.len() * 6; let mut base = Sky::new(start.clone()); f.rest(&eq, &mut base, ties);
        let pieces = f.members.iter().map(|m| {
            let (r, l) = axes(m, &f.nodes); let s = &m.sec; let kind = [l, s.a, s.iy, s.iz, s.j, s.ks, s.e, s.g, s.rho, s.cy];
            if let Some(d) = done.iter().rev().find(|d| d.0 == kind) { let mut ways = d.1.clone(); for w in &mut ways { w.first = at; at += w.extra.len(); } return Piece { a: m.a, b: m.b, r, ways }; } let k = stiff(s, l); let (b, a) = waves(s, w); let (nb, na) = (curves(b * l, true), curves(a * l, false)); let slim = !(s.ks > 0.0); let (ky, kz) = s.shares(); let (gy, gz) = (s.g * s.a * ky, s.g * s.a * kz);
            let mut way = |ends: Vec<(usize, f64)>, rho: (f64, f64), stiff: (f64, f64), n: usize| { let bends = ends.len() == 4; let phi = if bends && !slim { 12.0 * stiff.0 / (stiff.1 * l * l) } else { 0.0 }; let w = Way { ends, first: at, k: vec![], extra: vec![], m: vec![], rho, bends, phi, slim, l, n, adds: vec![] }.finish(&k, stiff, deep); at += w.extra.len(); w };
            let turn = |i: f64| if slim { 0.0 } else { s.rho * i };
            let ways = [way(vec![(0, 1.0), (6, 1.0)], (s.rho * s.a, 0.0), (s.e * s.a, 0.0), na), way(vec![(3, 1.0), (9, 1.0)], (s.rho * (s.iy + s.iz), 0.0), (s.g * s.j, 0.0), na), way(vec![(1, 1.0), (5, 1.0), (7, 1.0), (11, 1.0)], (s.rho * s.a, turn(s.iz)), (s.e * s.iz, gy), nb), way(vec![(2, 1.0), (4, -1.0), (8, 1.0), (10, -1.0)], (s.rho * s.a, turn(s.iy)), (s.e * s.iy, gz), nb)]; done.push((kind, ways.clone())); Piece { a: m.a, b: m.b, r, ways }
        }).collect();
        Hum { eq, start, pieces, lumps: f.lumps.clone(), base, size: at, places: f.nodes.len() }
    }
    /// Its weight times how it moves. Places that are held count too, so that a floor can carry it all along.
    pub fn mass(&self, u: &[f64]) -> Vec<f64> { let mut o = vec![0.0; self.size]; let mut x = [0.0; 2 * MOST + 5]; for p in &self.pieces { let d = p.local(u); let mut q = [0.0; 12]; for w in &p.ways { let (e, z) = (w.ends.len(), w.size()); let x = &mut x[..z]; for (x, n) in x.iter_mut().zip(&w.ends) { *x = d[n.0] * n.1; } x[e..].copy_from_slice(&u[w.first..w.first + z - e]); for (i, row) in w.m.chunks_exact(z).enumerate() { let y = row.iter().zip(&*x).map(|(a, b)| a * b).sum::<f64>(); if i < e { q[w.ends[i].0] += y * w.ends[i].1; } else { o[w.first + i - e] += y; } } } p.back(&q, &mut o); } for &(n, kg, i) in &self.lumps { for d in 0..6 { o[n * 6 + d] += u[n * 6 + d] * if d < 3 { kg } else { i }; } } o }
    /// What it takes to hold it in this shape.
    pub fn stiff(&self, u: &[f64]) -> Vec<f64> { let mut o = vec![0.0; self.size]; for p in &self.pieces { let d = p.local(u); let mut q = [0.0; 12]; for w in &p.ways { let e = w.ends.len(); for i in 0..e { q[w.ends[i].0] += w.ends[i].1 * (0..e).map(|j| w.k[i * e + j] * w.ends[j].1 * d[w.ends[j].0]).sum::<f64>(); } for (i, k) in w.extra.iter().enumerate() { o[w.first + i] = k * u[w.first + i]; } } p.back(&q, &mut o); } let x: Vec<f64> = self.free(u); let y = self.base.mul(&x); for (i, &e) in self.eq.iter().enumerate() { if e >= 0 { o[i] += y[e as usize]; } } o }
    /// What pulls, pushes and turns the ends of a piece while it swings: three ways and three turns for one end, then the other, in its own directions.
    fn pulls(&self, piece: usize, w2: f64, u: &[f64]) -> [f64; 12] { let p = &self.pieces[piece]; let d = p.local(u); let mut o = [0.0; 12]; for w in &p.ways { let x = w.pick(&d, u); let (e, z) = (w.ends.len(), x.len()); for r in 0..e { o[w.ends[r].0] = (0..e).map(|c| w.k[r * e + c] * x[c]).sum::<f64>() - w2 * (0..z).map(|c| w.m[r * z + c] * x[c]).sum::<f64>(); } } o }
    /// How much of the weight that moves is in this piece, for each of its four ways.
    fn weighs(&self, piece: usize, u: &[f64]) -> [f64; 4] { let p = &self.pieces[piece]; let d = p.local(u); std::array::from_fn(|i| { let w = &p.ways[i]; let x = w.pick(&d, u); w.m.chunks_exact(x.len()).zip(&x).map(|(r, y)| y * r.iter().zip(&x).map(|(a, b)| a * b).sum::<f64>()).sum() }) }
    /// How far a note is from being one: what's left over when it's put back into the equations as they stand, with nothing holding it that isn't there, as a share of how it moves.
    fn off(&self, h: &Held, w2: f64, u: &[f64]) -> f64 { let (k, m) = (self.stiff(u), self.mass(u)); let r: Vec<f64> = k.iter().zip(&m).map(|(k, m)| k - w2 * m).collect(); let x = self.solve(h, &r); let y = self.mass(&x); let dot = |a: &[f64], b: &[f64]| a.iter().zip(b).map(|(a, b)| a * b).sum::<f64>(); let store = dot(u, &k); (dot(&x, &y).max(0.0).sqrt() / dot(u, &m).max(1e-300).sqrt()).max((store / w2 - 1.0).abs()) }
    fn free(&self, u: &[f64]) -> Vec<f64> { let mut x = vec![0.0; self.start.len()]; for (i, &e) in self.eq.iter().enumerate() { if e >= 0 { x[e as usize] = u[i]; } } x }
    fn gather(&self, shift: f64) -> (Sky, Vec<[Fold; 4]>, usize) {
        let mut s = self.base.clone(); let mut past = 0; let folds = self.pieces.iter().map(|p| { let mut k = [[0.0; 12]; 12]; let folds = std::array::from_fn(|i| { let w = &p.ways[i]; let (s, f, n) = w.fold(shift); past += n; let e = w.ends.len(); for a in 0..e { for b in 0..e { k[w.ends[a].0][w.ends[b].0] = s[a * e + b] * w.ends[a].1 * w.ends[b].1; } } f });
            let g = turned(&k, p.r); let d: [i32; 12] = std::array::from_fn(|c| self.eq[if c < 6 { p.a * 6 + c } else { p.b * 6 + c - 6 }]); for a in 0..12 { for b in 0..=a { if d[a] >= 0 && d[b] >= 0 { s.add(d[a] as usize, d[b] as usize, g[a][b]); } } } folds }).collect();
        if shift != 0.0 { for &(n, kg, i) in &self.lumps { for d in 0..6 { let e = self.eq[n * 6 + d]; if e >= 0 { s.add(e as usize, e as usize, shift * if d < 3 { kg } else { i }); } } } } (s, folds, past)
    }
    /// Ready to say how it gives under a load. `shift` adds that many times its weight to its stiffness, which holds something that's loose.
    pub fn hold(&self, shift: f64) -> Result<Held, usize> { let (mut s, folds, _) = self.gather(shift); s.factor().map_err(|i| self.eq.iter().position(|&e| e == i as i32).unwrap_or(0) / 6)?; Ok(Held { s, shift, folds }) }
    /// How many notes it has below `w2`, radians a second squared (Sylvester, and Haynsworth for the part that was worked out of it).
    pub fn below(&self, w2: f64) -> usize { let (s, _, past) = self.gather(-w2); past + s.minus() }
    pub fn solve(&self, h: &Held, f: &[f64]) -> Vec<f64> {
        let mut f = f.to_vec(); let live = h.shift != 0.0;
        if live { for (p, folds) in self.pieces.iter().zip(&h.folds) { let mut q = [0.0; 12]; for (w, g) in p.ways.iter().zip(folds) { let e = w.ends.len(); for i in 0..e { q[w.ends[i].0] -= w.ends[i].1 * (0..g.b).map(|k| g.to[k * e + i] * f[w.first + k]).sum::<f64>(); } } p.back(&q, &mut f); } }
        let mut x = self.free(&f); h.s.solve(&mut x); let mut u = vec![0.0; self.size]; for (i, &e) in self.eq.iter().enumerate() { if e >= 0 { u[i] = x[e as usize]; } }
        for (p, folds) in self.pieces.iter().zip(&h.folds) { let d = if live { p.local(&u) } else { [0.0; 12] }; for (w, g) in p.ways.iter().zip(folds) { let (e, b) = (w.ends.len(), w.extra.len()); let v = &mut u[w.first..w.first + b]; v.copy_from_slice(&f[w.first..w.first + b]); if live { g.solve(v); for k in 0..b { v[k] -= (0..e).map(|c| g.to[k * e + c] * d[w.ends[c].0] * w.ends[c].1).sum::<f64>(); } } else { for (x, k) in v.iter_mut().zip(&w.extra) { *x /= k; } } } } u
    }
    /// Every place moved by the same amount, as when the floor carries it all along.
    pub fn along(&self, a: V3) -> Vec<f64> { let mut u = vec![0.0; self.size]; for n in 0..self.places { for d in 0..3 { u[n * 6 + d] = a.at(d); } } u }
    /// What goes on along a piece that moves like `u`, when its weight is thrown about like `b`: at each spot, how far it goes each way, then its pull, two pushes across, twist and two bends. The pulls come from what balances at its ends, which is far closer than reading them off its shape.
    pub fn inside(&self, piece: usize, u: &[f64], b: &[f64]) -> [([f64; 3], [f64; 6]); AT] {
        let p = &self.pieces[piece]; let (d, t) = (p.local(u), p.local(b)); let mut o = [([0.0; 3], [0.0; 6]); AT]; let mut go = [[0.0; 3]; AT];
        for (i, w) in p.ways.iter().enumerate() { let (x, y) = (w.pick(&d, u), w.pick(&t, b)); let (e, z) = (w.ends.len(), w.size()); let q: Vec<f64> = (0..e.min(2)).map(|r| (0..e).map(|c| w.k[r * e + c] * x[c]).sum::<f64>() - (0..z).map(|c| w.m[r * z + c] * y[c]).sum::<f64>()).collect(); let sum = |a: &[f64], b: &[f64]| a.iter().zip(b).map(|(a, b)| a * b).sum::<f64>();
            for a in 0..AT { let s = a as f64 / (AT - 1) as f64; let push = q[0] + sum(&w.adds[a][0], &y); if i != 1 { let c = w.shape(s); go[a][[0, 0, 1, 2][i]] = c.iter().zip(&x).map(|(c, x)| c.0 * x).sum(); } match i { 0 => o[a].1[0] = -push, 1 => o[a].1[3] = push, _ => { o[a].1[i - 1] = push; o[a].1[7 - i] = -q[1] + q[0] * s * w.l + sum(&w.adds[a][1], &y); } } } }
        for a in 0..AT { let g = p.r.inv(v3(go[a][0], go[a][1], go[a][2])); o[a].0 = [g.x, g.y, g.z]; } o
    }
    /// Its slowest notes, as radians a second squared, and their shapes, each with one kilogram moving. All of them up to `w2`, and `want` at least, if it has that many. It counts them, so none can be missed, and says so if it can't get the count to come out. Also says whether those are all there are.
    pub fn notes(&self, h: &Held, want: usize, w2: f64) -> Result<(Vec<(f64, Vec<f64>)>, bool), String> {
        let dot = |a: &[f64], b: &[f64]| { let (mut s, n) = ([0.0; 8], a.len().min(b.len())); let (p, q) = (a[..n].chunks_exact(8), b[..n].chunks_exact(8)); let rest: f64 = p.remainder().iter().zip(q.remainder()).map(|(x, y)| x * y).sum(); for (x, y) in p.zip(q) { for i in 0..8 { s[i] += x[i] * y[i]; } } rest + s.iter().sum::<f64>() };
        let mut rng = Rng::new(3); type Rows = Vec<Vec<f64>>; let (mut q, mut mq, mut t): (Rows, Rows, Rows) = (vec![], vec![], vec![]);
        // Square to the ones before it, twice over, and one kilogram. Says what it had in common with them.
        let join = |v: Vec<f64>, q: &mut Vec<Vec<f64>>, mq: &mut Vec<Vec<f64>>| -> Vec<f64> { let mut v = v; let mut m = self.mass(&v); let mut c = vec![0.0; q.len()]; let was = dot(&v, &m).max(0.0).sqrt(); for pass in 0..2 { if pass > 0 { m = self.mass(&v); /* Afresh: hardly any of it may be left. */ } for (i, (a, b)) in q.iter().zip(mq.iter()).enumerate() { let k = dot(&v, b); c[i] += k; for (x, y) in v.iter_mut().zip(a) { *x -= k * y; } for (x, y) in m.iter_mut().zip(b) { *x -= k * y; } } } let n = dot(&v, &m).max(0.0).sqrt(); if n > 1e-11 * was && n > 0.0 { q.push(v.iter().map(|x| x / n).collect()); mq.push(m.iter().map(|x| x / n).collect()); c.push(n); } c };
        let mut fresh = |q: &mut Vec<Vec<f64>>, mq: &mut Vec<Vec<f64>>| { let mut v: Vec<f64> = (0..self.size).map(|_| rng.uni() - 0.5).collect(); for (i, &e) in self.eq.iter().enumerate() { if e < 0 { v[i] = 0.0; } } let was = q.len(); let m = self.mass(&v); join(self.solve(h, &m), q, mq); q.len() > was };
        fresh(&mut q, &mut mq); fresh(&mut q, &mut mq); let mut look = want + want / 3 + 8; let mut tries = 0;
        loop {
            let mut dry = false; while t.len() < look { if t.len() == q.len() && !fresh(&mut q, &mut mq) { dry = true; break; } let v = self.solve(h, &mq[t.len()]); t.push(join(v, &mut q, &mut mq)); }
            let n = t.len(); if n == 0 { return Ok((vec![], true)); } let get = |i: usize, j: usize| t[j].get(i).copied().unwrap_or(0.0); let a: Vec<f64> = (0..n * n).map(|x| (get(x / n, x % n) + get(x % n, x / n)) / 2.0).collect(); let (val, vec) = small(a, n);
            // Largest first: those are the slowest notes.
            let out = |k: usize| -> f64 { (n..q.len()).map(|i| (0..n).map(|j| get(i, j) * vec[j * n + k]).sum::<f64>().powi(2)).sum::<f64>().sqrt() }; let note = |k: usize| 1.0 / val[k] - h.shift; let top = val[n - 1]; let mut sure = 0; while sure < n { let k = n - 1 - sure; if !(val[k] > top * 1e-14) || !(out(k) <= 1e-9 * val[k]) { break; } sure += 1; }
            let all = dry; let mut cut = 0; while cut < sure && (cut < want || note(n - 1 - cut) <= w2) { cut += 1; } let enough = cut < sure || all;
            if enough {
                // A gap to count in, past the last one that's wanted.
                let mut c = cut; let far = |c: usize| { let (a, b) = (note(n - c), note(n - 1 - c)); (b - a) > 1e-5 * (b.abs() + h.shift) }; while c > 0 && c < sure && !far(c) { c += 1; } let counted = if c == 0 || c >= sure { all } else { self.below((note(n - c) + note(n - 1 - c)) / 2.0) <= c }; tries += 1;
                if tries > 12 && !counted { return Err("Its notes can't all be found: the count says some are missing.".into()); } if counted { return Ok(((0..cut).map(|i| { let k = n - 1 - i; let mut v = vec![0.0; self.size]; for j in 0..n { let s = vec[j * n + k]; for (x, y) in v.iter_mut().zip(&q[j]) { *x += s * y; } } (note(k), v) }).collect(), all && cut == sure)); }
                fresh(&mut q, &mut mq); fresh(&mut q, &mut mq); look = n + 12 + n / 4;
            } else { look = n + 6 + n / 5; }
        }
    }
}

/// Values (rising) and shapes (columns) of a small full symmetric matrix: brought down to three diagonals by mirrors, then turned until only one is left (Golub and Van Loan, Matrix Computations, 8.3).
pub fn small(mut a: Vec<f64>, n: usize) -> (Vec<f64>, Vec<f64>) {
    let mut v = vec![0.0; n * n]; for i in 0..n { v[i * n + i] = 1.0; }
    for c in 0..n.saturating_sub(2) {
        let mut u: Vec<f64> = (c + 1..n).map(|r| a[r * n + c]).collect(); let len = u.iter().map(|x| x * x).sum::<f64>().sqrt(); if len == 0.0 { continue; } u[0] += len.copysign(u[0]); let s = 2.0 / u.iter().map(|x| x * x).sum::<f64>(); let m = n - c - 1;
        let mut p: Vec<f64> = (0..m).map(|i| { let row = &a[(c + 1 + i) * n + c + 1..(c + 1 + i) * n + n]; s * row.iter().zip(&u).map(|(x, y)| x * y).sum::<f64>() }).collect(); let k = s / 2.0 * p.iter().zip(&u).map(|(x, y)| x * y).sum::<f64>(); for (x, y) in p.iter_mut().zip(&u) { *x -= k * y; }
        for i in 0..m { for j in 0..m { a[(c + 1 + i) * n + c + 1 + j] -= u[i] * p[j] + p[i] * u[j]; } } let e = -len.copysign(u[0]); a[(c + 1) * n + c] = e; a[c * n + c + 1] = e; for r in c + 2..n { a[r * n + c] = 0.0; a[c * n + r] = 0.0; }
        for r in 0..n { let row = &mut v[r * n + c + 1..r * n + n]; let k = s * row.iter().zip(&u).map(|(x, y)| x * y).sum::<f64>(); for (x, y) in row.iter_mut().zip(&u) { *x -= k * y; } }
    }
    let mut d: Vec<f64> = (0..n).map(|i| a[i * n + i]).collect(); let mut e: Vec<f64> = (0..n).map(|i| if i + 1 < n { a[(i + 1) * n + i] } else { 0.0 }).collect(); let mut w: Vec<f64> = (0..n * n).map(|i| v[i % n * n + i / n]).collect(); // shapes in rows while it turns
    for l in 0..n { for _ in 0..200 {
        let mut m = l; while m + 1 < n && e[m].abs() > f64::EPSILON * (d[m].abs() + d[m + 1].abs()) { m += 1; } if m == l { break; }
        let g = (d[l + 1] - d[l]) / (2.0 * e[l]); let mut g = d[m] - d[l] + e[l] / (g + g.hypot(1.0).copysign(g)); let (mut s, mut c, mut p) = (1.0, 1.0, 0.0); let mut i = m; let mut early = false;
        while i > l { i -= 1; let (f, b) = (s * e[i], c * e[i]); let r = f.hypot(g); e[i + 1] = r; if r == 0.0 { d[i + 1] -= p; e[m] = 0.0; early = true; break; } s = f / r; c = g / r; let g2 = d[i + 1] - p; let r = (d[i] - g2) * s + 2.0 * c * b; p = s * r; d[i + 1] = g2 + p; g = c * r - b; let (x, y) = w.split_at_mut((i + 1) * n); for (x, y) in x[i * n..].iter_mut().zip(&mut y[..n]) { let f = *y; *y = s * *x + c * f; *x = c * *x - s * f; } }
        if early { continue; } d[l] -= p; e[l] = g; e[m] = 0.0;
    } }
    let mut ix: Vec<usize> = (0..n).collect(); ix.sort_by(|&i, &j| d[i].total_cmp(&d[j])); let mut o = vec![0.0; n * n]; for (k, &i) in ix.iter().enumerate() { for r in 0..n { o[r * n + k] = w[i * n + r]; } } (ix.iter().map(|&i| d[i]).collect(), o)
}
