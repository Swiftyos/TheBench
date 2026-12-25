//! Which struts a part should have, where they go and how wide they are. Works in one plane: a plate cut from a sheet, a frame of sawn sticks, the ribs of a print.
//! First a web of every strut that could be there is pulled and pushed, and each is thinned to what it carries, over and over. For one load that settles on the lightest web there is
//! (Michell 1904; Gilbert and Tyas 2003). Each strut also costs a bit for being there, so a part gets a few good ones and not a hundred threads.
//! Then those few are worked out as what they are, stiff bars that bend as well: how wide, and where the free joints go, with every limit kept. One that isn't earning its keep is left out.
//! A thin sheet gives way sideways, all of it together, long before it breaks. Each way it could do that is found, kept in mind while the widths are worked out again, and looked for again until there's none left.
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use crate::{frame::*, math::*, settle::Settle, sym::Sky};
pub type P = [f64; 2];

#[derive(Clone, Copy, Debug, PartialEq)] pub enum Cut { /** Strips of one sheet or board this thick, all lying flat in it. */ Sheet(f64), /** Round rods. */ Rod, /** Bars that only pull and push, sized by area. For known answers. */ Pin }
#[derive(Clone, Copy, Debug)] pub struct Stuff { pub e: f64, pub g: f64, pub rho: f64, /** The hardest it may be worked, Pa. */ pub ok: f64 }
/// What a part costs, in whatever counts: money, minutes, grams.
#[derive(Clone, Copy, Debug, Default)] pub struct Price { pub kg: f64, /** A metre of strut, for sawing and sanding its edges. */ pub m: f64, /** One more strut. */ pub each: f64, /** One more joint that nothing asked for. */ pub joint: f64, /** One more size to buy or set up for. */ pub sort: f64 }
/// Where struts may go, in the plane.
#[derive(Clone, Debug)] pub struct Room { /** Its edge, corner by corner. Empty: anywhere. No strut's middle line leaves it. */ pub edge: Vec<P>, /** What it has to stay clear of, corner by corner. */ pub out: Vec<Vec<P>>, /** By how much. */ pub gap: f64, /** How far a strut's side may stick out over the edge, m. */ pub over: f64 }
impl Default for Room { fn default() -> Room { Room { edge: vec![], out: vec![], gap: 0.0, over: f64::INFINITY } } }
/// Level ground it may stand on, anywhere from one x to the other. Feet only push, and grip no more than this share of how hard they're pushed. They give a little sideways, so a tie between two feet takes its share. Whatever it's joined to keeps it from falling flat.
#[derive(Clone, Copy, Debug)] pub struct Ground { pub y: f64, pub from: f64, pub to: f64, pub grip: f64 }
/// How the part itself is moving in one case: its own weight and swing push on it too.
#[derive(Clone, Copy, Debug, Default)] pub struct Own { /** What it feels at `about`, weight and speeding up together, m/s². */ pub g: V3, /** Rad/s, and rad/s². */ pub spin: V3, pub up: V3, pub about: V3, /** Nothing holds it, so whatever the pushes leave over speeds it up: `g`, `up` and `about` are worked out from its own weight. */ pub free: bool }
/// How much a foot gives sideways before it slides, N/m. Our own figure, about right for wood or rubber on a floor: it only decides how a push is shared between feet and ties.
const GIVE: f64 = 1e5;
#[derive(Clone)] pub struct Ask {
    /** The places it has to reach. All in the plane z = 0. */ pub at: Vec<V3>, pub held: Vec<[bool; 6]>, pub cases: Vec<Case>, /** How it moves in each case. Empty: it stands still and weighs nothing. */ pub own: Vec<Own>, /** A place, a way, and how far it may move that way, m. */ pub still: Vec<(usize, V3, f64)>,
    pub cut: Cut, /** Thinnest and widest a strut may be. */ pub lo: f64, pub hi: f64, /** The sizes a shop sells, smallest first. Empty: any will do. */ pub sold: Vec<f64>,
    pub stuff: Stuff, pub price: Price, /** How many times the load it has to stand before it buckles. */ pub steady: f64, pub room: Room, pub ground: Option<Ground>, /** How far apart the places a new joint could go are to start with, m. Nought: no new joints. */ pub web: f64, /** How long to go on looking for something cheaper. 1 is all the way, and a tenth of that usually comes within a tenth. */ pub effort: f64, /** Struts that did for a question much like this one: the joints they added, and what each strut joins and how wide it was. They're only sized again, which is far quicker, and everything is looked at afresh if they won't do. */ pub start: Option<(Vec<P>, Vec<Strut>)>,
}
#[derive(Clone, Debug, PartialEq)] pub struct Strut { pub a: usize, pub b: usize, pub w: f64 }
#[derive(Clone, Debug)] pub struct Made { /** The places asked for, then the joints it added. */ pub at: Vec<V3>, pub held: Vec<[bool; 6]>, pub struts: Vec<Strut>, pub cost: f64, pub kg: f64, /** How near its limits it is, 1 being all the way: strength, movement, buckling, and standing. */ pub used: [f64; 4], pub tries: usize }

// ---- shapes on paper ----
fn sub(a: P, b: P) -> P { [a[0] - b[0], a[1] - b[1]] }
fn dot(a: P, b: P) -> f64 { a[0] * b[0] + a[1] * b[1] }
fn turn(a: P, b: P, c: P) -> f64 { let (u, v) = (sub(b, a), sub(c, a)); u[0] * v[1] - u[1] * v[0] }
fn off(p: P, a: P, b: P) -> f64 { let (u, v) = (sub(b, a), sub(p, a)); let t = (dot(u, v) / dot(u, u).max(1e-300)).clamp(0.0, 1.0); let d = sub(v, [u[0] * t, u[1] * t]); dot(d, d).sqrt() }
/// How far apart two stretches of line are. Nought if they cross.
pub fn apart(a: P, b: P, c: P, d: P) -> f64 { if turn(a, b, c) * turn(a, b, d) < 0.0 && turn(c, d, a) * turn(c, d, b) < 0.0 { 0.0 } else { off(a, c, d).min(off(b, c, d)).min(off(c, a, b)).min(off(d, a, b)) } }
fn sides(l: &[P]) -> impl Iterator<Item = (P, P)> + '_ { (0..l.len()).map(move |i| (l[i], l[(i + 1) % l.len()])) }
pub fn within(p: P, l: &[P]) -> bool { let mut odd = false; for (a, b) in sides(l) { if (a[1] > p[1]) != (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0] { odd = !odd; } } odd }
fn flat(v: V3) -> P { [v.x, v.y] }
/// The corners of a loop that stick out of it, or with `dents` the ones that poke in, each moved this far out from both its sides.
fn corners(l: &[P], far: f64, dents: bool) -> Vec<P> {
    let n = l.len(); let way = if (0..n).map(|i| l[i][0] * l[(i + 1) % n][1] - l[(i + 1) % n][0] * l[i][1]).sum::<f64>() > 0.0 { 1.0 } else { -1.0 }; let square = |a: P, b: P| { let d = sub(b, a); let s = way * dot(d, d).sqrt().max(1e-300).recip(); [d[1] * s, -d[0] * s] };
    (0..n).filter_map(|i| { let (a, b, c) = (l[(i + n - 1) % n], l[i], l[(i + 1) % n]); if (turn(a, b, c) * way < 0.0) != dents || turn(a, b, c) == 0.0 { return None; } let (p, q) = (square(a, b), square(b, c)); let k = if dents { -far } else { far } / (1.0 + dot(p, q)).max(0.2); Some([b[0] + (p[0] + q[0]) * k, b[1] + (p[1] + q[1]) * k]) }).collect()
}
/// How far a stretch of line is from something it has to stay clear of. Below nought when it runs through it, and then it's how far it would have to be moved over to come free, so there's always a way out to follow.
fn clear(a: P, b: P, o: &[P]) -> f64 {
    let near = sides(o).map(|(c, d)| apart(a, b, c, d)).fold(f64::INFINITY, f64::min); if near > 0.0 && !within(a, o) && !within(b, o) { return near; }
    let mut out = f64::INFINITY; let mut way = |d: P| { let l = dot(d, d).sqrt(); if l > 1e-12 { for s in [1.0 / l, -1.0 / l] { let n = [-d[1] * s, d[0] * s]; out = out.min(dot(a, n).max(dot(b, n)) - o.iter().map(|c| dot(*c, n)).fold(f64::INFINITY, f64::min)); } } }; way(sub(b, a)); for (c, d) in sides(o) { way(sub(d, c)); } -out.max(0.0)
}
impl Room {
    /// How far a point is outside the edge. Below nought inside.
    fn beyond(&self, p: P) -> f64 { if self.edge.is_empty() { return -1e9; } let d = sides(&self.edge).map(|(a, b)| off(p, a, b)).fold(f64::INFINITY, f64::min); if within(p, &self.edge) { -d } else { d } }
    /// How far the middle line of a strut strays outside: close to its ends, and anywhere between, where its sides count as well. It's looked at all along, and square across from every corner that could poke in.
    fn strays(&self, a: P, b: P) -> [f64; 2] {
        if self.edge.is_empty() { return [-1e9; 2]; } let d = sub(b, a); let mut far = [f64::NEG_INFINITY; 2]; let mut look = |t: f64| { let x = self.beyond([a[0] + d[0] * t, a[1] + d[1] * t]); let k = (t > 0.12 && t < 0.88) as usize; far[k] = far[k].max(x); };
        for i in 0..=12 { look(i as f64 / 12.0); } for c in &self.edge { let t = dot(sub(*c, a), d) / dot(d, d).max(1e-300); if t > 0.0 && t < 1.0 { look(t); } } far
    }
    /// The same for a whole strut, this wide.
    fn sticks(&self, [ends, middle]: [f64; 2], w: f64) -> f64 { ends.max(middle + (0.5 * w - self.over).max(0.0)) }
    /// The widest a strut from here to there can be without touching what it has to stay clear of. Below nought if its middle line can't even go there.
    pub fn wide(&self, a: P, b: P) -> f64 { 2.0 * (self.out.iter().map(|o| clear(a, b, o)).fold(f64::INFINITY, f64::min) - self.gap) }
}

// ---- the web ----
#[derive(Clone, Copy, PartialEq, Debug)] enum Free { Stays, Roams, Walks }
#[derive(Clone, Debug)] struct Way { at: Vec<V3>, held: Vec<[bool; 6]>, free: Vec<Free>, bars: Vec<(usize, usize)>, w: Vec<f64> }
/// One way all of it could bow under one load, in its plane or out of it, as every place moves and then the points between along each strut.
#[derive(Clone, Debug)] struct Bow { case: usize, out: bool, shape: Vec<[f64; 3]> }
/// Which limit couldn't be kept, and how many times over it went: strength, movement, buckling, standing, or the room. If it's a strut lying on top of another, or one as wide as it's long, which one to leave out.
#[derive(Clone, Copy, Debug)] struct Short(usize, f64, Option<usize>);
const TINY: f64 = 1e-9;
/// How many lengths each strut is cut into to see it bow. One bar can't show its own middle moving.
const PARTS: usize = 3;

// ---- one flat frame ----
// A flat frame is two problems that don't feel each other: what happens in its plane (sideways, up, turning), and what happens out of it (lifting, tipping two ways). Both are the same bar: something
// that stretches or twists along itself, and bends across. It's the beam of frame.rs, and the last answer is looked at again there.
type K6 = [[f64; 6]; 6];
#[derive(Clone, Copy)] struct Bar { a: usize, b: usize, l: f64, c: f64, s: f64, sec: Section }
/// A bar's stiffness at its two ends: along itself, across, turning.
fn spring(l: f64, along: f64, ei: f64, shear: f64) -> K6 {
    let p = if shear > 0.0 { 12.0 * ei / (shear * l * l) } else { 0.0 }; let q = ei / (1.0 + p) / l; let (a, b, c, d, e) = (12.0 * q / (l * l), 6.0 * q / l, (4.0 + p) * q, (2.0 - p) * q, along / l);
    [[e, 0.0, 0.0, -e, 0.0, 0.0], [0.0, a, b, 0.0, -a, b], [0.0, b, c, 0.0, -b, d], [-e, 0.0, 0.0, e, 0.0, 0.0], [0.0, -a, -b, 0.0, a, -b], [0.0, b, d, 0.0, -b, c]]
}
/// What the pull already in a bar adds to that, and what bending in the plane, from `m[0]` to `m[1]`, does to it. Pushing takes stiffness away, which is what buckling is, and bending lets a thin strip roll over.
fn strain(l: f64, n: f64, wide: f64, m: [f64; 2]) -> K6 {
    let (c, t, h) = (1.2 * n / l, 0.1 * n, n * l / 30.0); let p = n * wide / l; let mut k = [[p, 0.0, 0.0, -p, 0.0, 0.0], [0.0, c, t, 0.0, -c, t], [0.0, t, 4.0 * h, 0.0, -t, -h], [-p, 0.0, 0.0, p, 0.0, 0.0], [0.0, -c, -t, 0.0, c, -t], [0.0, t, -h, 0.0, -t, 4.0 * h]];
    if m != [0.0; 2] { for x in [0.5 - 0.5 / 3f64.sqrt(), 0.5 + 0.5 / 3f64.sqrt()] { let b = 0.5 * (m[0] + (m[1] - m[0]) * x); for (t, r) in [(0, 1.0 - x), (3, x)] { for (i, c) in [(1, (-6.0 + 12.0 * x) / l), (2, -4.0 + 6.0 * x), (4, (6.0 - 12.0 * x) / l), (5, -2.0 + 6.0 * x)] { k[t][i] += r * b * c; k[i][t] += r * b * c; } } } } k
}
impl Bar {
    fn new(at: &[V3], b: (usize, usize), sec: Section) -> Bar { let d = at[b.1] - at[b.0]; let l = d.norm(); Bar { a: b.0, b: b.1, l, c: d.x / l, s: d.y / l, sec } }
    /// Its own ways (along, across, turning) out of the plane's.
    fn turn(&self, out: bool) -> [[f64; 3]; 3] { let (c, s) = (self.c, self.s); if out { [[0.0, c, s], [1.0, 0.0, 0.0], [0.0, s, -c]] } else { [[c, s, 0.0], [-s, c, 0.0], [0.0, 0.0, 1.0]] } }
    fn stiff(&self, out: bool, l: f64) -> K6 { let s = &self.sec; let shear = s.g * s.a * s.ks; if out { spring(l, s.g * s.j, s.e * s.iz, shear) } else { spring(l, s.e * s.a, s.e * s.iy, shear) } }
    /// How far its ends move, in its own ways.
    fn own(&self, out: bool, a: &[f64; 3], b: &[f64; 3]) -> [f64; 6] { let r = self.turn(out); std::array::from_fn(|i| { let (r, u) = (&r[i % 3], if i < 3 { a } else { b }); r[0] * u[0] + r[1] * u[1] + r[2] * u[2] }) }
    /// How easily bending rolls it over: a section as stiff one way as the other has no easier way to go.
    fn ease(&self) -> f64 { let s = &self.sec; let (strong, weak, gj) = (s.e * s.iy, s.e * s.iz, s.g * s.j); ((1.0 - weak / strong).max(0.0) * (1.0 - gj / strong).max(0.0)).sqrt() }
    /// What a load leaves in each length of it. `p` is the push on both its ends in the plane.
    fn loaded(&self, out: bool, p: &[f64; 6], part: usize) -> K6 { let (s, n) = (&self.sec, 0.5 * (p[3] - p[0])); if !out { return strain(self.l / PARTS as f64, n, 0.0, [0.0; 2]); } let e = self.ease(); let m = |x: f64| e * (-p[2] + (p[5] + p[2]) * x); strain(self.l / PARTS as f64, n, (s.iy + s.iz) / s.a, [m(part as f64 / PARTS as f64), m((part + 1) as f64 / PARTS as f64)]) }
}
fn around(k: &K6, r: &[[f64; 3]; 3]) -> K6 { let mut t = [[0.0; 6]; 6]; for i in 0..6 { for b in [0, 3] { for j in 0..3 { t[i][b + j] = (0..3).map(|m| k[i][b + m] * r[m][j]).sum(); } } } let mut o = [[0.0; 6]; 6]; for b in [0, 3] { for i in 0..3 { for j in 0..6 { o[b + i][j] = (0..3).map(|m| r[m][i] * t[b + m][j]).sum(); } } } o }
fn times(k: &K6, d: &[f64; 6]) -> [f64; 6] { std::array::from_fn(|i| (0..6).map(|j| k[i][j] * d[j]).sum()) }
fn both(k: &K6, d: &[f64; 6]) -> f64 { times(k, d).iter().zip(d).map(|(a, b)| a * b).sum() }
/// One half of the frame, put together. `eq` says which line of the sums each way of each place is, if it can move at all.
struct Half { eq: Vec<usize>, k: Sky }
fn gather(eq: &[usize], n: usize, each: impl Iterator<Item = ([usize; 2], K6)>) -> Sky {
    let l: Vec<([usize; 6], K6)> = each.map(|(e, k)| (std::array::from_fn(|i| eq[e[i / 3] * 3 + i % 3]), k)).collect(); let mut start: Vec<usize> = (0..n).collect(); for (e, _) in &l { let lo = e.iter().copied().min().unwrap(); for &i in e { if i < n { start[i] = start[i].min(lo); } } }
    let mut s = Sky::new(start); for (e, k) in &l { for i in 0..6 { for j in 0..=i { if e[i] < n && e[j] < n { s.add(e[i], e[j], k[i][j]); } } } } s
}
/// What one case does to every strut: the push on both its ends in the plane and out of it, how far each place goes, what the feet give back, and what its own weight and swing put along it.
struct Felt { flat: Vec<[f64; 6]>, out: Vec<[f64; 6]>, go: Vec<[f64; 6]>, feet: Vec<(usize, f64, f64)>, own: Vec<[V3; 2]> }
/// How far a push that changes evenly from `a` to `b` along a strut bends it at `x` of the way, over its length.
fn b_l(b: f64, a: f64, x: f64) -> f64 { a * x * x / 2.0 + (b - a) * x * x * x / 6.0 }
/// The two places one length of a strut runs between: its own ends, or points along it.
fn ends(n: usize, b: &Bar, i: usize, j: usize, parts: usize) -> [usize; 2] { let m = parts - 1; [if j == 0 { b.a } else { n + i * m + j - 1 }, if j == m { b.b } else { n + i * m + j }] }
/// One over the number of times this load could grow before it bows in this shape. For the shape it really goes in that's exact, and for any other it's never too much.
fn quotient(n: usize, bars: &[Bar], a: &Felt, v: &Bow) -> f64 {
    let (mut k, mut g) = (0.0, 0.0); for (i, b) in bars.iter().enumerate() { let s = b.stiff(v.out, b.l / PARTS as f64); for j in 0..PARTS { let [p, q] = ends(n, b, i, j, PARTS); let d = b.own(v.out, &v.shape[p], &v.shape[q]); k += both(&s, &d); g -= both(&b.loaded(v.out, &a.flat[i], j), &d); } } g / k.max(1e-300)
}
impl Ask {
    fn span(&self) -> f64 { let mut d = self.at.iter().flat_map(|a| self.at.iter().map(move |b| (*a - *b).norm())).fold(0.0, f64::max); if let Some(g) = &self.ground { d = self.at.iter().map(|p| p.y - g.y).fold(d, f64::max); } d.max(TINY) }
    fn section(&self, w: f64) -> Section { let s = &self.stuff; match self.cut { Cut::Sheet(t) => Section::quick(t, w, s.e, s.g, s.rho), Cut::Rod => Section { ks: 0.9, sh: 4.0 / 3.0, ..Section::tube(w, w / 2.0, s.e, s.g, s.rho) }, Cut::Pin => { let (i, c) = (1e-9 * w * w, 1e-7 * w.sqrt()); Section { a: w, iy: i, iz: i, j: 2.0 * i, wt: w * w.sqrt(), cy: c, cz: c, ks: 0.0, sh: 0.0, round: true, e: s.e, g: s.g, rho: s.rho } } } }
    /// Whether the thinnest strut there is could go from here to there.
    fn fits(&self, a: P, b: P) -> bool { self.room.wide(a, b) >= self.lo - TINY && self.room.sticks(self.room.strays(a, b), self.lo) <= TINY }
    /// Every place a joint could go, and every straight strut between two of them that's clear all the way.
    fn web(&self, s: f64) -> Way {
        let mut at = self.at.clone(); let mut held = self.held.clone(); let mut free = vec![Free::Stays; at.len()];
        if s > 0.0 {
            let mut put = |p: P, h: [bool; 6], f: Free, near: f64, at: &mut Vec<V3>| { if at.iter().all(|q| (*q - v3(p[0], p[1], 0.0)).norm() > near * s) { at.push(v3(p[0], p[1], 0.0)); held.push(h); free.push(f); } }; let ok = |p: P| self.room.beyond(p) <= TINY && self.room.wide(p, p) >= self.lo - TINY;
            if let Some(g) = &self.ground { let n = ((g.to - g.from) / s).round().max(1.0) as usize; for i in 0..=n { put([g.from + (g.to - g.from) * i as f64 / n as f64, g.y], [false, true, true, true, true, false], Free::Walks, 0.45, &mut at); } }
            // Whatever goes round something in the way bends right at its corners, so there have to be places there.
            for o in &self.room.out { for p in corners(o, (self.room.gap + 0.5 * self.lo) * 1.001, false) { if ok(p) { put(p, [false; 6], Free::Roams, 0.3, &mut at); } } } for p in corners(&self.room.edge, (0.5 * self.lo - self.room.over).max(0.0) * 1.001 + 1e-7, true) { if ok(p) { put(p, [false; 6], Free::Roams, 0.3, &mut at); } }
            let all: Vec<P> = self.room.edge.iter().copied().chain(self.at.iter().map(|p| flat(*p))).collect(); let (lo, hi) = all.iter().fold(([f64::INFINITY; 2], [f64::NEG_INFINITY; 2]), |(l, h), p| ([l[0].min(p[0]), l[1].min(p[1])], [h[0].max(p[0]), h[1].max(p[1])])); let n = [((hi[0] - lo[0]) / s).round() as usize, ((hi[1] - lo[1]) / s).round() as usize]; let step = [(hi[0] - lo[0]) / n[0].max(1) as f64, (hi[1] - lo[1]) / n[1].max(1) as f64];
            for j in 0..=n[1] { for i in 0..=n[0] { let p = [lo[0] + i as f64 * step[0], lo[1] + j as f64 * step[1]]; if ok(p) { put(p, [false; 6], Free::Roams, 0.45, &mut at); } } }
        }
        let n = at.len(); let mut bars = vec![]; for a in 0..n { for b in a + 1..n { if held[a][..2] == [true; 2] && held[b][..2] == [true; 2] { continue; } let (p, q) = (flat(at[a]), flat(at[b])); if (0..n).any(|c| c != a && c != b && off(flat(at[c]), p, q) < 1e-6 * self.span()) { continue; } if self.fits(p, q) { bars.push((a, b)); } } }
        let w = vec![self.lo; bars.len()]; Way { at, held, free, bars, w }
    }
    /// Thins every strut to what it carries until nothing changes. `extra` is the length each strut costs on top of its own. Gives how hard each is pulled or pushed at worst, and what they weigh together: length times pull, added up.
    fn thin(&self, y: &Way, extra: f64, rounds: usize) -> (Vec<f64>, f64) {
        let n = y.at.len(); let mut eq = vec![usize::MAX; n * 2]; let mut c = 0;
        // On the ground every foot stands up by itself, but only the middle one stops the lot from sliding: feet can't be counted on to hold each other apart.
        let stays = self.ground.and_then(|g| (0..n).filter(|&i| y.free[i] == Free::Walks).min_by(|&a, &b| { let d = |i: usize| (y.at[i].x - 0.5 * (g.from + g.to)).abs(); d(a).total_cmp(&d(b)) }));
        for i in 0..n { for d in 0..2 { if !y.held[i][d] && !(d == 0 && stays == Some(i)) { eq[i * 2 + d] = c; c += 1; } } }
        let len: Vec<(P, f64)> = y.bars.iter().map(|&(a, b)| { let d = y.at[b] - y.at[a]; let l = d.norm(); ([d.x / l, d.y / l], l) }).collect(); let mut area: Vec<f64> = vec![1.0; y.bars.len()]; let mut pull = vec![0.0; y.bars.len()]; let mut was = f64::INFINITY; let mut all = 0.0;
        // Bars that only pull and push can't feel a twist, so a twist is passed on as pushes round a ring of the places nearby.
        let ring = |i: usize| -> Vec<(usize, V3)> { let mut l: Vec<(usize, f64)> = y.bars.iter().filter_map(|&(a, b)| if a == i { Some(b) } else if b == i { Some(a) } else { None }).map(|j| (j, (y.at[j] - y.at[i]).norm())).collect(); l.sort_by(|a, b| a.1.total_cmp(&b.1)); l.truncate(6); let k = l.len().max(1) as f64; let mid = l.iter().fold(V3::ZERO, |s, j| s + y.at[j.0] * (1.0 / k)); let sum: f64 = l.iter().map(|j| { let d = y.at[j.0] - mid; d.dot(d) }).sum(); if l.len() < 2 || sum < 1e-18 { return vec![]; } l.iter().map(|j| (j.0, V3::Z.cross(y.at[j.0] - mid) * (1.0 / sum))).collect() };
        let loads: Vec<Vec<f64>> = self.cases.iter().map(|k| { let mut f = vec![0.0; c]; let mut push = |i: usize, p: V3| for d in 0..2 { if eq[i * 2 + d] < usize::MAX { f[eq[i * 2 + d]] += p.at(d); } }; for (i, p, m) in &k.loads { push(*i, *p); if m.z != 0.0 { for (j, q) in ring(*i) { push(j, q * m.z); } } } f }).filter(|f| f.iter().any(|x| *x != 0.0)).collect(); if loads.is_empty() { return (pull, 0.0); }
        for _ in 0..rounds {
            let top = area.iter().fold(0.0f64, |a, b| a.max(*b)); let mut k = Sky::new(vec![0; c]);
            for ((&(a, b), (d, l)), s) in y.bars.iter().zip(&len).zip(&area) { if *s < 1e-9 * top { continue; } let e = [eq[a * 2], eq[a * 2 + 1], eq[b * 2], eq[b * 2 + 1]]; let v = [-d[0], -d[1], d[0], d[1]]; for i in 0..4 { for j in 0..=i { if e[i] < usize::MAX && e[j] < usize::MAX { k.add(e[i], e[j], v[i] * v[j] * s / l * if i != j && e[i] == e[j] { 2.0 } else { 1.0 }); } } } }
            for i in 0..c { k.add(i, i, 1e-9 * top / self.span()); }
            if k.factor().is_err() { break; } let mut sq = vec![0.0; y.bars.len()];
            for f in &loads { let mut x = f.clone(); k.solve(&mut x); for (i, (&(a, b), (d, l))) in y.bars.iter().zip(&len).enumerate() { let g = |q: usize| if eq[q] < usize::MAX { x[eq[q]] } else { 0.0 }; let q = area[i] / l * (d[0] * (g(b * 2) - g(a * 2)) + d[1] * (g(b * 2 + 1) - g(a * 2 + 1))); sq[i] += q * q; } }
            all = 0.0; for i in 0..y.bars.len() { pull[i] = sq[i].sqrt(); all += pull[i] * (len[i].1 + extra); area[i] = pull[i] * len[i].1 / (len[i].1 + extra); } if (was - all).abs() < 1e-7 * all { break; } was = all;
        }
        (pull, all)
    }
    /// The struts worth keeping from a web, with joints that are nearly in the same place made one.
    fn few(&self, y: &Way, pull: &[f64], least: f64, near: f64) -> Way {
        let top = pull.iter().fold(0.0f64, |a, b| a.max(*b)); let mut keep: Vec<(usize, usize, f64)> = y.bars.iter().zip(pull).filter(|(_, p)| **p > least * top).map(|(b, p)| (b.0, b.1, *p)).collect(); let n = y.at.len(); let mut into: Vec<usize> = (0..n).collect();
        let mut order: Vec<usize> = (0..n).filter(|i| keep.iter().any(|k| k.0 == *i || k.1 == *i)).collect(); let sum = |i: usize, keep: &[(usize, usize, f64)]| keep.iter().filter(|k| k.0 == i || k.1 == i).map(|k| k.2).sum::<f64>(); order.sort_by(|a, b| { let r = |i: usize| match y.free[i] { Free::Stays => 0, Free::Walks => 1, Free::Roams => 2 }; r(*a).cmp(&r(*b)).then(sum(*b, &keep).total_cmp(&sum(*a, &keep))) });
        // Two joints only become one if every strut there can still go where it has to.
        for (k, &i) in order.iter().enumerate() { if y.free[i] == Free::Stays { continue; } let ends: Vec<usize> = keep.iter().filter_map(|k| if k.0 == i { Some(k.1) } else if k.1 == i { Some(k.0) } else { None }).collect(); if let Some(&j) = order[..k].iter().find(|&&j| into[j] == j && (y.at[i] - y.at[j]).norm() < near && (y.free[i] == Free::Roams || y.free[j] != Free::Roams) && ends.iter().all(|&e| into[e] == j || self.fits(flat(y.at[into[e]]), flat(y.at[j])))) { into[i] = j; } }
        for k in &mut keep { (k.0, k.1) = (into[k.0].min(into[k.1]), into[k.0].max(into[k.1])); } keep.retain(|k| k.0 != k.1); keep.sort_by_key(|k| (k.0, k.1)); keep.dedup_by(|a, b| if (a.0, a.1) == (b.0, b.1) { b.2 += a.2; true } else { false });
        let size = |p: f64| match self.cut { Cut::Sheet(t) => p / (self.stuff.ok * t), Cut::Rod => (4.0 * p / (std::f64::consts::PI * self.stuff.ok)).sqrt(), Cut::Pin => p / self.stuff.ok }; self.one(self.neat(Way { at: y.at.clone(), held: y.held.clone(), free: y.free.clone(), w: keep.iter().map(|k| (1.5 * size(k.2)).clamp(self.lo, self.hi)).collect(), bars: keep.iter().map(|k| (k.0, k.1)).collect() }))
    }
    /// Leaves out joints nothing meets at any more, and turns two struts in line, or a dangling one, into what they really are.
    fn neat(&self, mut y: Way) -> Way {
        loop { let n = y.at.len(); let mut hit = None; for i in self.at.len()..n { let l: Vec<usize> = (0..y.bars.len()).filter(|&k| y.bars[k].0 == i || y.bars[k].1 == i).collect(); let other = |k: usize| if y.bars[k].0 == i { y.bars[k].1 } else { y.bars[k].0 };
                if l.len() == 1 && y.free[i] == Free::Roams { hit = Some((l, None)); break; } if l.len() == 2 && y.free[i] == Free::Roams { let (a, b) = (other(l[0]), other(l[1])); let w = y.w[l[0]].max(y.w[l[1]]); if self.fits(flat(y.at[a]), flat(y.at[b])) { hit = Some((l, Some((a.min(b), a.max(b), w)))); break; } } }
            let Some((gone, new)) = hit else { break }; let keep = |k: &usize| !gone.contains(k); (y.bars, y.w) = (0..y.bars.len()).filter(keep).map(|k| (y.bars[k], y.w[k])).unzip(); if let Some((a, b, w)) = new { if let Some(k) = y.bars.iter().position(|x| *x == (a, b)) { y.w[k] = y.w[k].max(w); } else { y.bars.push((a, b)); y.w.push(w); } } }
        let used: Vec<bool> = (0..y.at.len()).map(|i| i < self.at.len() || y.bars.iter().any(|b| b.0 == i || b.1 == i)).collect(); let mut to = vec![0; y.at.len()]; let mut c = 0; for i in 0..y.at.len() { to[i] = c; if used[i] { c += 1; } }
        let pick = |i: &usize| used[*i]; Way { at: (0..used.len()).filter(pick).map(|i| y.at[i]).collect(), held: (0..used.len()).filter(pick).map(|i| y.held[i]).collect(), free: (0..used.len()).filter(pick).map(|i| y.free[i]).collect(), bars: y.bars.iter().map(|b| (to[b.0], to[b.1])).collect(), w: y.w }
    }
    /// Which piece each place is in: places joined by struts have the same number.
    fn pieces(y: &Way) -> Vec<usize> { let mut p: Vec<usize> = (0..y.at.len()).collect(); loop { let mut same = true; for &(a, b) in &y.bars { let l = p[a].min(p[b]); if p[a] != l || p[b] != l { (p[a], p[b]) = (l, l); same = false; } } if same { return p; } } }
    fn whole(&self, y: &Way) -> bool { let p = Self::pieces(y); p.iter().all(|x| *x == p[0]) }
    /// A part is one piece, and every place it's asked to reach is on it. Joins up what hangs loose by the shortest struts there's room for.
    fn one(&self, mut y: Way) -> Way {
        loop { let p = Self::pieces(&y); let mut best: Option<(f64, usize, usize)> = None; for a in 0..p.len() { for b in a + 1..p.len() { if p[a] == p[b] { continue; } let l = (y.at[a] - y.at[b]).norm(); if best.map_or(true, |x| l < x.0) && self.fits(flat(y.at[a]), flat(y.at[b])) { best = Some((l, a, b)); } } } let Some((_, a, b)) = best else { return y }; y.bars.push((a, b)); y.w.push(self.lo); }
    }

    // ---- the few, as they really are ----
    /// The struts as stiff bars, each in this many lengths, for the full three-dimensional sums.
    fn frame(&self, y: &Way, parts: usize) -> Frame { let (held, bars, at) = (&y.held, &y.bars, &y.at);
        let mut on = vec![false; at.len()]; for b in bars { on[b.0] = true; on[b.1] = true; } let mut f = Frame::default(); for (i, p) in at.iter().enumerate() { f.nodes.push(*p); f.fixed.push(if !on[i] { [true; 6] } else if self.cut == Cut::Pin { [held[i][0], held[i][1], true, true, true, true] } else { held[i] }); }
        for (b, w) in bars.iter().zip(&y.w) { f.run(b.0, b.1, self.section(*w), V3::Z.cross(at[b.1] - at[b.0]), parts); } for i in 0..at.len() { if on[i] && y.free[i] == Free::Walks { f.rests.push((i, [GIVE, 0.0, 0.0, 0.0, 0.0, 0.0])); } } f
    }
    fn weighs(&self, at: &[V3], bars: &[(usize, usize)], w: &[f64]) -> (f64, f64) { bars.iter().zip(w).fold((0.0, 0.0), |(kg, m), (b, w)| { let l = (at[b.1] - at[b.0]).norm(); (kg + self.stuff.rho * self.section(*w).a * l, m + l) }) }
    /// One case, and what its own weight and swing put on every strut: a push all along it, that changes evenly from one end to the other. In newtons for the whole strut.
    fn moving(&self, k: usize, at: &[V3], bars: &[(usize, usize)], w: &[f64]) -> (Case, Vec<[V3; 2]>) {
        let c = self.cases[k].clone(); let mut o = self.own.get(k).copied().unwrap_or_default(); if c.felt == V3::ZERO && !o.free && o.g == V3::ZERO && o.spin == V3::ZERO && o.up == V3::ZERO { return (c, vec![]); } let kg: Vec<f64> = bars.iter().zip(w).map(|(b, w)| self.stuff.rho * self.section(*w).a * (at[b.1] - at[b.0]).norm()).collect(); let all: f64 = kg.iter().sum(); if !(all > 0.0) { return (c, vec![]); }
        if o.free { let mid = bars.iter().zip(&kg).fold(V3::ZERO, |s, (b, m)| s + (at[b.0] + at[b.1]) * (0.5 * m / all)); let (f, t) = c.loads.iter().fold((V3::ZERO, V3::ZERO), |(f, t), (i, p, q)| (f + *p, t + (at[*i] - mid).cross(*p) + *q));
            // How hard it is to turn about its middle: every strut as a thin rod, with a little for how wide and thick it is.
            let mut j = [[0.0; 3]; 3]; for ((b, m), w) in bars.iter().zip(&kg).zip(w) { let (p, q) = (at[b.0] - mid, at[b.1] - mid); let s = |a: usize, b: usize| m * ((p.at(a) * p.at(b) + q.at(a) * q.at(b)) / 3.0 + (p.at(a) * q.at(b) + q.at(a) * p.at(b)) / 6.0); let r = s(0, 0) + s(1, 1) + s(2, 2) + m * w * w / 12.0; for a in 0..3 { j[a][a] += r; for b in 0..3 { j[a][b] -= s(a, b); } } }
            let j = M3(V3::from(&j[0]), V3::from(&j[1]), V3::from(&j[2])); let t = t - o.spin.cross(j * o.spin); let (x, y, z) = (j.1.cross(j.2), j.2.cross(j.0), j.0.cross(j.1)); (o.g, o.about, o.up) = (f * (-1.0 / all), mid, v3(x.dot(t), y.dot(t), z.dot(t)) * (1.0 / j.0.dot(x))); }
        let felt = |p: V3| { let r = p - o.about; c.felt + o.g - o.up.cross(r) - o.spin.cross(o.spin.cross(r)) }; let l = bars.iter().zip(&kg).map(|(b, m)| [felt(at[b.0]) * *m, felt(at[b.1]) * *m]).collect(); (c, l)
    }
    /// The same as pushes and twists on the ends of every strut: what the ends would have to hold if they were clamped.
    fn ended(at: &[V3], bars: &[(usize, usize)], l: &[[V3; 2]]) -> Vec<(usize, V3, V3)> { bars.iter().zip(l).flat_map(|(b, [p, q])| { let d = at[b.1] - at[b.0]; [(b.0, *p * 0.35 + *q * 0.15, d.cross(*p * 0.05 + *q * (1.0 / 30.0))), (b.1, *p * 0.15 + *q * 0.35, d.cross(*p * (1.0 / 30.0) + *q * 0.05) * -1.0)] }).collect() }
    /// One half of the frame, with this many lengths to a strut. The points between come first, so the sums stay short.
    fn half(&self, y: &Way, bars: &[Bar], out: bool, parts: usize) -> Half {
        let (n, m) = (y.at.len(), parts - 1); let mut on = vec![false; n]; for b in bars { on[b.a] = true; on[b.b] = true; } let mut eq = vec![usize::MAX; (n + bars.len() * m) * 3]; let mut c = 0; for i in n * 3..eq.len() { eq[i] = c; c += 1; }
        for i in 0..n { for d in 0..3 { let k = [[0, 1, 5], [2, 3, 4]][out as usize][d]; if on[i] && !y.held[i][k] && !(self.cut == Cut::Pin && k > 1) { eq[i * 3 + d] = c; c += 1; } } }
        let mut k = gather(&eq, c, bars.iter().enumerate().flat_map(|(i, b)| { let k = around(&b.stiff(out, b.l / parts as f64), &b.turn(out)); (0..parts).map(move |j| (ends(n, b, i, j, parts), k)) })); if !out { for i in 0..n { if on[i] && y.free[i] == Free::Walks { let e = eq[i * 3]; if e < c { k.add(e, e, GIVE); } } } } Half { eq, k }
    }
    /// Every case worked out: `None` if it falls over.
    fn feel(&self, y: &Way, at: &[V3], bars: &[Bar], w: &[f64], which: &[usize]) -> Option<Vec<Felt>> {
        let flat = { let mut h = self.half(y, bars, false, 1); h.k.factor().ok()?; h }; let mut lift: Option<Half> = None; let mut all = vec![];
        for &k in which { let (mut c, own) = self.moving(k, at, &y.bars, w); let ended = Self::ended(at, &y.bars, &own); c.loads.extend(&ended);
            let mut go = vec![[0.0; 6]; at.len()]; let solve = |h: &Half, out: bool, loads: &[(usize, V3, V3)], go: &mut [[f64; 6]]| -> (Vec<[f64; 6]>, Vec<[f64; 3]>) {
                let (n, at_) = (h.k.n, at.len()); let mut f = vec![[0.0; 3]; at_]; for (i, p, m) in loads { let v = if out { [p.z, m.x, m.y] } else { [p.x, p.y, m.z] }; for d in 0..3 { f[*i][d] += v[d]; } } let mut x = vec![0.0; n]; for i in 0..at_ { for d in 0..3 { if h.eq[i * 3 + d] < n { x[h.eq[i * 3 + d]] = f[i][d]; } } } h.k.solve(&mut x);
                let u: Vec<[f64; 3]> = (0..at_).map(|i| std::array::from_fn(|d| if h.eq[i * 3 + d] < n { x[h.eq[i * 3 + d]] } else { 0.0 })).collect(); for i in 0..at_ { for d in 0..3 { go[i][[[0, 1, 5], [2, 3, 4]][out as usize][d]] = u[i][d]; } } (bars.iter().enumerate().map(|(i, b)| { let mut p = times(&b.stiff(out, b.l), &b.own(out, &u[b.a], &u[b.b])); if !ended.is_empty() { let v = |e: &(usize, V3, V3)| if out { [e.1.z, e.2.x, e.2.y] } else { [e.1.x, e.1.y, e.2.z] }; let q = b.own(out, &v(&ended[2 * i]), &v(&ended[2 * i + 1])); for j in 0..6 { p[j] -= q[j]; } } p }).collect(), f) };
            let back = |p: &[[f64; 6]], f: &[[f64; 3]]| -> Vec<(usize, f64, f64)> { (0..at.len()).filter(|&i| y.free[i] == Free::Walks).map(|i| { let mut r = [-f[i][0], -f[i][1]]; for (b, q) in bars.iter().zip(p) { for (n, q) in [(b.a, &q[..3]), (b.b, &q[3..])] { if n == i { r[0] += b.c * q[0] - b.s * q[1]; r[1] += b.s * q[0] + b.c * q[1]; } } } (i, r[0], r[1]) }).collect() };
            let (mut p, f) = solve(&flat, false, &c.loads, &mut go); let mut feet = vec![];
            // The foot that's pressed harder grips harder, so a sideways push is shared out that way. What's left is the feet pushing each other apart.
            if self.ground.is_some() { feet = back(&p, &f); let (h, n) = feet.iter().fold((0.0, 0.0), |(h, n), r| (h + r.1, n + r.2.max(0.0))); if n > 0.0 { let lean = h / n; c.loads.extend(feet.iter().map(|r| (r.0, v3(lean * r.2.max(0.0), 0.0, 0.0), V3::ZERO))); let (q, f) = solve(&flat, false, &c.loads, &mut go); p = q; feet = back(&p, &f).into_iter().map(|(i, x, y)| (i, (lean * y).abs() + x.abs(), y)).collect(); } }
            let out = if c.loads.iter().any(|l| l.1.z != 0.0 || l.2.x != 0.0 || l.2.y != 0.0) { if lift.is_none() { let mut h = self.half(y, bars, true, 1); h.k.factor().ok()?; lift = Some(h); } solve(lift.as_ref().unwrap(), true, &c.loads, &mut go).0 } else { vec![[0.0; 6]; bars.len()] }; if p.iter().chain(&out).flatten().any(|x| !x.is_finite()) { return None; } all.push(Felt { flat: p, out, go, feet, own }); }
        Some(all)
    }
    /// How near each limit it is, 1 being all the way: how hard every strut works, how far each place moves, how near each strut is to buckling by itself and all of them together in the ways we know of, and whether its feet stay put. Nothing if it falls over or a load has nowhere to go.
    fn uses(&self, y: &Way, at: &[V3], w: &[f64], which: &[usize], bows: &[Bow]) -> Option<[Vec<f64>; 4]> {
        if self.cases.iter().any(|c| c.loads.iter().any(|l| !y.bars.iter().any(|b| b.0 == l.0 || b.1 == l.0) && !(0..3).all(|d| y.held[l.0][d]))) { return None; } let bars: Vec<Bar> = y.bars.iter().zip(w).map(|(b, w)| Bar::new(at, *b, self.section(*w))).collect(); if bars.iter().any(|b| !(b.l > 1e-9)) { return None; }
        let all = self.feel(y, at, &bars, w, which)?; let n = bars.len(); let (mut hard, mut bow, mut far, mut feet) = (vec![0.0f64; n], vec![0.0f64; n + bows.len()], vec![0.0f64; self.still.len()], vec![]);
        for (&k, a) in which.iter().zip(&all) {
            for (i, b) in bars.iter().enumerate() { let (s, p, o) = (&b.sec, &a.flat[i], &a.out[i]); let work = |n: f64, v: f64, t: f64, y: f64, z: f64| { let (y, z) = (y.abs() * s.cz / s.iy, z.abs() * s.cy / s.iz); let bend = n.abs() / s.a + if s.round { y.hypot(z) } else { y + z }; let shear = t.abs() / s.wt + s.sh * v / s.a; (bend * bend + 3.0 * shear * shear).sqrt() }; let at = |e: usize| work(p[e], p[e + 1].hypot(o[e + 1]), o[e], p[e + 2], o[e + 2]); let mut most = at(0).max(at(3));
                if let Some([f, g]) = a.own.get(i) { let v = |f: &V3| (f.x * b.c + f.y * b.s, f.y * b.c - f.x * b.s, f.z); let ((n0, y0, z0), (n1, y1, z1)) = (v(f), v(g)); for q in 1..6 { let x = q as f64 / 6.0; let (sum, arm) = (|a: f64, b: f64| a * x + (b - a) * x * x / 2.0, |a: f64, b: f64| b_l(b, a, x) * bars[i].l); most = most.max(work(p[0] + sum(n0, n1), (p[1] + sum(y0, y1)).hypot(o[1] + sum(z0, z1)), o[0], -p[2] + p[1] * b.l * x + arm(y0, y1), -o[2] + o[1] * b.l * x + arm(z0, z1))); } } hard[i] = hard[i].max(most / self.stuff.ok);
                // One strut held firmly at its ends stands twice what it would on pins. How firmly these are held shows when all of it is looked at together.
                let push = 0.5 * (p[0] - p[3]); if self.cut != Cut::Pin && push > 0.0 { bow[i] = bow[i].max(0.5 * push * self.steady * b.l * b.l / (std::f64::consts::PI.powi(2) * s.e * s.iy.min(s.iz))); } }
            for (q, v) in bows.iter().enumerate() { if v.case == k { bow[n + q] = self.steady * quotient(at.len(), &bars, a, v).max(0.0); } }
            for (k, (i, d, most)) in self.still.iter().enumerate() { let u = a.go[*i]; far[k] = far[k].max((u[0] * d.x + u[1] * d.y + u[2] * d.z).abs() / most); }
            if let Some(g) = &self.ground { let feel = self.cases[k].loads.iter().map(|l| l.1.norm()).sum::<f64>().max(1e-9); for (_, t, n) in &a.feet { feet.push(1.0 - n / (0.2 * feel)); feet.push(1.0 + (t - g.grip * n) / (0.2 * feel)); } } }
        Some([hard, far, bow, feet])
    }
    /// The way it bows soonest under each of these loads, if that's before `upto` times the load, and how many times it is. `had` are ways it bowed a moment ago: a good place to start looking.
    fn bows(&self, y: &Way, which: &[usize], upto: f64, had: &[Bow]) -> Option<Vec<(f64, Bow)>> {
        if self.cut == Cut::Pin { return Some(vec![]); } let bars: Vec<Bar> = y.bars.iter().zip(&y.w).map(|(b, w)| Bar::new(&y.at, *b, self.section(*w))).collect(); let all = self.feel(y, &y.at, &bars, &y.w, which)?; let n = y.at.len(); let mut l = vec![];
        for out in [true, false] { let h = self.half(y, &bars, out, PARTS); let c = h.k.n; if h.k.clone().factor().is_err() { return None; }
            for (&case, a) in which.iter().zip(&all) { if bars.iter().enumerate().all(|(i, b)| a.flat[i][3] >= a.flat[i][0] && (!out || b.ease() == 0.0)) { continue; }
                let g = gather(&h.eq, c, bars.iter().enumerate().flat_map(|(i, b)| { let a = &a.flat[i]; (0..PARTS).map(move |j| (ends(n, b, i, j, PARTS), around(&b.loaded(out, a, j), &b.turn(out)))) })); let near = |x: f64| { let mut k = h.k.plus(&g, x); k.factor().is_ok().then_some(k) };
                // It stands `lo` times the load and not `hi`. Close in on where it goes, then let the shape settle.
                if near(upto).is_some() { continue; } let old = had.iter().find(|b| b.case == case && b.out == out); let (mut lo, mut hi, mut k) = (0.0, upto, h.k.clone()); if k.factor().is_err() { return None; } let mut at = old.map_or(0.5 * upto, |b| 0.93 / quotient(n, &bars, a, b).max(1.0 / upto)); for _ in 0..60 { match near(at) { Some(x) => { lo = at; k = x; if hi < lo * 1.12 { break; } at = if hi >= upto { (lo * hi).sqrt().min(lo * 1.6) } else { (lo * hi).sqrt() }; } None => { hi = at; at = if lo > 0.0 { (lo * hi).sqrt() } else { at * 0.6 }; if hi < 1e-9 { return None; } } } }
                let mut x: Vec<f64> = match old { Some(b) => { let mut x = vec![0.0; c]; for (i, e) in h.eq.iter().enumerate() { if *e < c { x[*e] = b.shape[i / 3][i % 3]; } } x } None => { let mut r = Rng::new(7); (0..c).map(|_| r.uni() - 0.5).collect() } }; let mut was = f64::INFINITY;
                for go in 0..40 { let mut z = g.mul(&x); k.solve(&mut z); let big = z.iter().fold(0.0f64, |a, b| a.max(b.abs())).max(1e-300); x = z.iter().map(|v| -v / big).collect(); let dot = |s: &Sky| s.mul(&x).iter().zip(&x).map(|(a, b)| a * b).sum::<f64>(); let r = dot(&h.k) / -dot(&g); if go > 1 && (r - was).abs() < 1e-5 * r.abs() { was = r; break; } was = r; }
                l.push((if was >= lo && was.is_finite() { was } else { lo }, Bow { case, out, shape: h.eq.chunks(3).map(|e| std::array::from_fn(|d| if e[d] < c { x[e[d]] } else { 0.0 })).collect() })); } }
        Some(l)
    }
    /// How much each strut has to do with the ways it bows: its share of what bending all of it takes.
    fn eased(&self, y: &Way, l: &[(f64, Bow)]) -> Vec<f64> { let mut o = vec![0.0f64; y.bars.len()]; for (_, v) in l { for (i, (b, w)) in y.bars.iter().zip(&y.w).enumerate() { let b = Bar::new(&y.at, *b, self.section(*w)); let s = b.stiff(v.out, b.l / PARTS as f64); o[i] += (0..PARTS).map(|j| { let [p, q] = ends(y.at.len(), &b, i, j, PARTS); both(&s, &b.own(v.out, &v.shape[p], &v.shape[q])) }).sum::<f64>() / (w * b.l); } } o }
    /// The cases that could decide something. The rest are looked at again at the end.
    fn matter(&self, y: &Way, at: &[V3], w: &[f64]) -> Vec<usize> {
        let n = self.cases.len(); if n <= 3 { return (0..n).collect(); } let u: Vec<Option<[Vec<f64>; 4]>> = (0..n).map(|k| self.uses(y, at, w, &[k], &[])).collect(); if u.iter().any(|x| x.is_none()) { return (0..n).collect(); } let u: Vec<Vec<f64>> = u.into_iter().map(|x| x.unwrap().concat()).collect(); let top: Vec<f64> = (0..u[0].len()).map(|i| u.iter().map(|x| x[i]).fold(0.0, f64::max)).collect(); let most = top.iter().fold(0.0f64, |a, b| a.max(*b));
        (0..n).filter(|&k| u[k].iter().zip(&top).any(|(x, t)| *t > 0.1 * most && *x > 0.75 * t)).collect()
    }
    /// The best widths and places for one set of struts, with every limit kept. Gives up early once it's plain that it'll cost more than `cap`.
    fn fit(&self, y: &Way, rounds: usize, cap: f64, tries: &mut usize) -> Result<(Way, f64), Short> { self.settle(y, rounds, cap, tries, 1.0) }
    /// The same, looking no further from where it starts than this share of the whole range. Close to an answer, big steps only swing past it.
    fn settle(&self, y: &Way, rounds: usize, cap: f64, tries: &mut usize, share: f64) -> Result<(Way, f64), Short> {
        let nb = y.bars.len(); if nb == 0 { return Err(Short(4, 1.0, None)); } let walk: Vec<usize> = (0..y.at.len()).filter(|&i| y.free[i] != Free::Stays).collect(); let far = 0.35 * self.span() * share; let reach = share * (self.hi - self.lo);
        let (mut x, mut lo, mut hi): (Vec<f64>, Vec<f64>, Vec<f64>) = if share < 1.0 { (y.w.clone(), y.w.iter().map(|w| (w - reach).clamp(self.lo, self.hi - reach)).collect(), y.w.iter().map(|w| (w + reach).clamp(self.lo + reach, self.hi)).collect()) } else { (y.w.clone(), vec![self.lo; nb], vec![self.hi; nb]) }; let mut keys = vec![]; // a free joint has two numbers, a foot has one
        for &i in &walk { let p = flat(y.at[i]); if y.free[i] == Free::Walks { let g = self.ground.unwrap(); keys.push((i, 0)); x.push(p[0]); lo.push((p[0] - far).max(g.from)); hi.push((p[0] + far).min(g.to)); } else { for d in 0..2 { keys.push((i, d)); x.push(p[d]); lo.push(p[d] - far); hi.push(p[d] + far); } } } for j in 0..x.len() { x[j] = x[j].clamp(lo[j], hi[j]); }
        let place = |x: &[f64]| { let mut at = y.at.clone(); for (k, (i, d)) in keys.iter().enumerate() { let v = x[nb + k]; if *d == 0 { at[*i].x = v } else { at[*i].y = v } } at }; let way = |x: &[f64]| Way { at: place(x), w: x[..nb].to_vec(), ..y.clone() };
        let scale = self.weighs(&y.at, &y.bars, &y.w); let scale = (self.price.kg * scale.0 + self.price.m * scale.1).max(1e-12); let every: Vec<usize> = (0..self.cases.len()).collect(); let mut which = self.matter(y, &y.at, &y.w); let mut n = 0; let mut steps = 0; let fixed = self.bill(y, 0.0); let mut pairs = vec![]; if self.cut != Cut::Pin { for i in 0..nb { for j in i + 1..nb { let (a, b) = (y.bars[i], y.bars[j]); if a.0 == b.0 || a.0 == b.1 { pairs.push((i, j, a.0)); } if a.1 == b.0 || a.1 == b.1 { pairs.push((i, j, a.1)); } } } }
        // What the room leaves a strut hangs on where its ends are and on nothing else, and most of the time they haven't moved. So two answers are kept for each: the one from where things stand, and the last one from anywhere else.
        type Room4 = (P, P, f64, [f64; 2]); let mut had: Vec<[Room4; 2]> = vec![[([f64::NAN; 2], [0.0; 2], 0.0, [0.0; 2]); 2]; nb]; let mut left = |i: usize, a: P, b: P, stay: bool| -> (f64, [f64; 2]) { let l = &mut had[i]; let k = match l.iter().position(|h| h.0 == a && h.1 == b) { Some(1) if stay => { l[0] = l[1]; 0 } Some(k) => k, None => { let k = !stay as usize; l[k] = (a, b, self.room.wide(a, b), self.room.strays(a, b)); k } }; (l[k].2, l[k].3) };
        /* A sum takes 0.3 millionths of a second for every strut in every case, and about that again for each strut: timed over 2,000 sets. Up to 20 struts in three cases it counts as one, and it goes up from there. Seeing which way it bows takes as long as 22 of them. */ let large = |which: &[usize]| nb * (1 + which.len()) / 80;
        let mut sums = |x: &[f64], which: &[usize], bows: &[Bow], stay: bool| -> Option<(f64, Vec<f64>, (usize, Option<usize>))> { n += 1 + large(which); let at = place(x); let w = &x[..nb]; let (kg, m) = self.weighs(&at, &y.bars, w); let u = self.uses(y, &at, w, which, bows)?; let (mut worst, mut by) = (0.0, (4, None)); for (i, l) in u.iter().enumerate() { for v in l { if v - 1.0 > worst { worst = v - 1.0; by = (i, None); } } } let mut g: Vec<f64> = u.iter().flatten().map(|v| v - 1.0).collect();
            // Wherever there's something in the way or an edge, every strut has to clear it with its whole width.
            let free: Vec<(f64, [f64; 2])> = if self.room.out.is_empty() && self.room.edge.is_empty() { vec![] } else { y.bars.iter().enumerate().map(|(i, b)| left(i, flat(at[b.0]), flat(at[b.1]), stay)).collect() };
            if !self.room.out.is_empty() { for (f, w) in free.iter().zip(w) { g.push((w - f.0.min(4.0 * w)) / (0.5 * (self.lo + self.hi))); } } if !self.room.edge.is_empty() { let k = 2.0 / (self.lo + self.hi).min(0.2 * self.span()); for (f, w) in free.iter().zip(w) { g.push(k * self.room.sticks(f.1, *w)); } }
            // Two struts that leave a joint side by side are the same stuff counted twice for as long as they overlap. That may be a bit over half of the shorter one.
            for &(i, j, c) in &pairs { let other = |k: usize| if y.bars[k].0 == c { y.bars[k].1 } else { y.bars[k].0 }; let (p, q) = (at[other(i)] - at[c], at[other(j)] - at[c]); let (l, m) = (p.norm(), q.norm()); let open = if p.dot(q) > 0.0 { p.cross(q).norm() / (l * m) } else { 1.0 }; let v = (0.5 * (w[i] + w[j]) - 0.6 * l.min(m) * open) * 4.0 / (self.lo + self.hi); if v > worst { worst = v; by = (4, Some(if w[i] * l < w[j] * m { i } else { j })); } g.push(v); }
            // Struts can't be shorter than they're wide, or it's a lump and not a strut.
            for (i, (b, w)) in y.bars.iter().zip(w).enumerate() { let l = (at[b.1] - at[b.0]).norm(); if b.0 >= self.at.len() || b.1 >= self.at.len() { let v = if self.cut == Cut::Pin { 0.02 * self.span() / l - 1.0 } else { w / l - 1.0 }; if v > worst { worst = v; by = (4, Some(i)); } g.push(v); } } Some(((self.price.kg * kg + self.price.m * m) / scale, g, by)) };
        let top = |g: &[f64]| g.iter().fold(0.0f64, |a, b| a.max(*b)); let mut best: Option<(Vec<f64>, f64, f64, (usize, Option<usize>))> = None;
        for go in 0..3 {
            let mut s: Vec<Settle> = (0..3).map(|_| Settle::new(&lo, &hi)).collect(); let (mut calm, mut bows): (usize, Vec<Bow>) = (0, vec![]); let (mut log, mut worse): (Vec<f64>, Vec<f64>) = (vec![], vec![]); let turns = if go == 0 { rounds } else { rounds / 2 + 6 };
            for round in 0..=turns {
                // Every way it bows just now, and the ones from a moment ago, so it doesn't swing between two of them.
                steps += 22 * large(&which); let now = self.bows(&way(&x), &which, 1.35 * self.steady, &bows); let Some(now) = now else { break }; bows.retain(|b| b.shape.len() == y.at.len() + nb * (PARTS - 1)); let old = bows.len().min(2 * now.len().max(1)); bows = now.into_iter().map(|b| b.1).chain(bows.into_iter().take(old)).collect();
                let Some((f, g, by)) = sums(&x, &which, &bows, true) else { break }; let over = top(&g); if best.as_ref().map_or(true, |b| if over <= 1e-3 { b.2 > 1e-3 || f < b.1 } else { over < b.2 }) { best = Some((x.clone(), f, over, by)); } let b = best.as_ref().unwrap(); if round == turns { break; }
                // Dearer than what there is already, or nowhere near holding: not worth finishing.
                log.push(if b.2 <= 1e-3 { b.1 } else { f64::INFINITY }); worse.push(b.2); let k = log.len(); if k > 6 && b.2 > 1e-3 && b.2 > 0.985 * worse[k - 5] { break; } if cap.is_finite() && round >= 6 { if b.2 > 0.5 { break; } if b.1 * scale + fixed > cap && k > 3 && (log[k - 1] > 0.99 * log[k - 4] || log[k - 1] * scale + fixed > 1.25 * cap) { break; } } if k > 6 && log[k - 1] < f64::INFINITY && log[k - 1] > log[k - 6] * (1.0 - 1e-4) { break; }
                let (nx, m) = (x.len(), g.len()); let (mut df, mut dg) = (vec![0.0; nx], vec![0.0; m * nx]);
                for j in 0..nx { let h = 1e-5 * (hi[j] - lo[j]); if h <= 0.0 { continue; } let was = x[j]; for h in if was + h <= hi[j] { [h, -h] } else { [-h, h] } { x[j] = was + h; if let Some((f1, g1, _)) = sums(&x, &which, &bows, false) { df[j] = (f1 - f) / h; for i in 0..m { dg[i * nx + j] = (g1[i] - g[i]) / h; } break; } } x[j] = was; }
                // Most limits are nowhere near. So it's asked first with only the near ones, and again with whichever others that answer would break.
                let mut some: Vec<usize> = (0..m).filter(|&i| g[i] > -0.1).collect(); let mut to = vec![]; for go in 0..s.len() { if some.len() < m && go + 1 == s.len() { some = (0..m).collect(); }
                    /* Finding where to step to takes time as well: about what 45 limits times sizes take to add up once. */ steps += 1 + some.len() * nx / 45; to = s[go].next(&x, &df, &some.iter().map(|&i| g[i]).collect::<Vec<_>>(), &some.iter().flat_map(|&i| dg[i * nx..(i + 1) * nx].iter().copied()).collect::<Vec<_>>()); let broke: Vec<usize> = (0..m).filter(|i| !some.contains(i) && g[*i] + (0..nx).map(|j| dg[i * nx + j] * (to[j] - x[j])).sum::<f64>() > -0.02).collect(); if broke.is_empty() { for r in &mut s[go + 1..] { r.next(&x, &df, &[], &[]); } break; } some.extend(broke); }
                for _ in 0..8 { if sums(&to, &which, &[], false).is_some() { break; } for j in 0..nx { to[j] = 0.5 * (to[j] + x[j]); } } let far = (0..nx).map(|j| (to[j] - x[j]).abs() / (hi[j] - lo[j]).max(1e-12)).fold(0.0, f64::max); x = to; calm = if far < 1e-4 { calm + 1 } else { 0 }; if calm > 1 { break; }
            }
            let Some(b) = &best else { *tries += n + steps; return Err(Short(3, 2.0, None)) }; x = b.0.clone(); let short = Short(b.3.0, 1.0 + b.2, b.3.1); if b.2 > 2e-3 || b.1 * scale + fixed > cap { /* A near miss. Big steps swing past the answer, so it's looked for again from here with small ones: a tenth of the way, or a fiftieth when it started close by to begin with. */ let near = if b.2 <= 2e-3 { 0.0 } else if share > 0.5 && b.2 < 0.25 { 0.1 } else if share > 0.1 && share < 0.5 && b.2 < 0.05 { 0.02 } else { 0.0 }; *tries += n + steps; if near > 0.0 { return self.settle(&way(&x), 16, cap, tries, near).map_err(|e| if e.1 < short.1 { e } else { short }); } return Err(if b.2 > 2e-3 { short } else { Short(4, 1.0, None) }); }
            // Every case has its say at the end, also the ones that didn't seem to matter.
            let z = way(&x); let mut more: Vec<usize> = every.iter().copied().filter(|k| !which.contains(k)).filter(|&k| self.uses(y, &z.at, &z.w, &[k], &[]).map_or(true, |u| u.iter().flatten().any(|v| *v > 1.002))).collect(); if let Some(l) = self.bows(&z, &every, self.steady * 0.998, &[]) { more.extend(l.iter().map(|b| b.1.case).filter(|k| !which.contains(k))); } more.sort(); more.dedup();
            if more.is_empty() { *tries += n + steps; return Ok((z, b.1 * scale)); } which.extend(more); best = None;
        }
        *tries += n + steps; Err(Short(2, 1.5, None))
    }
    fn bill(&self, y: &Way, run: f64) -> f64 { let mut l: Vec<i64> = y.w.iter().map(|w| (w * 1e5).round() as i64).collect(); l.sort(); l.dedup(); run + self.price.each * y.bars.len() as f64 + self.price.joint * (y.at.len() - self.at.len()) as f64 + if self.sold.is_empty() { 0.0 } else { self.price.sort * l.len() as f64 } }
    /// How useful each strut is for what it costs: its share of all the bending and stretching, in the case where that's most, and of what keeps the whole from bowing.
    fn earns(&self, y: &Way) -> Option<Vec<f64>> {
        let every: Vec<usize> = (0..self.cases.len()).collect(); let bars: Vec<Bar> = y.bars.iter().zip(&y.w).map(|(b, w)| Bar::new(&y.at, *b, self.section(*w))).collect(); let mut o = vec![0.0f64; bars.len()]; let mut add = |l: Vec<f64>| { let all = l.iter().sum::<f64>().max(1e-300); for (o, x) in o.iter_mut().zip(&l) { *o = o.max(x / all); } };
        for f in self.feel(y, &y.at, &bars, &y.w, &every)? { add(bars.iter().map(|b| [false, true].iter().map(|&out| { let k = if out { [2, 3, 4] } else { [0, 1, 5] }; let u = |i: usize| -> [f64; 3] { std::array::from_fn(|d| f.go[i][k[d]]) }; both(&b.stiff(out, b.l), &b.own(out, &u(b.a), &u(b.b))) }).sum()).collect()); }
        for l in self.bows(y, &every, 1.2 * self.steady, &[])? { add(bars.iter().enumerate().map(|(i, b)| { let s = b.stiff(l.1.out, b.l / PARTS as f64); (0..PARTS).map(|j| { let [p, q] = ends(y.at.len(), b, i, j, PARTS); both(&s, &b.own(l.1.out, &l.1.shape[p], &l.1.shape[q])) }).sum() }).collect()); }
        Some(o.iter().zip(&bars).map(|(o, b)| o / (self.price.each + (self.price.kg * self.stuff.rho * b.sec.a + self.price.m) * b.l).max(1e-300)).collect())
    }
    /// Takes out the struts that earn least, several at once and then one at a time, for as long as that makes it cheaper and it stays one piece.
    fn prune(&self, mut y: Way, mut cost: f64, tries: &mut usize, most: usize) -> (Way, f64) {
        let mut go = y.bars.len() / 3;
        loop { let Some(worth) = self.earns(&y) else { return (y, cost) }; let mut l: Vec<usize> = (0..y.bars.len()).collect(); l.sort_by(|a, b| worth[*a].total_cmp(&worth[*b])); let mut better = None;
            let without = |gone: &[usize]| { let keep = |k: &usize| !gone.contains(k); let mut z = y.clone(); (z.bars, z.w) = (0..y.bars.len()).filter(keep).map(|k| (y.bars[k], y.w[k])).unzip(); let z = self.neat(z); if z.bars.is_empty() || !self.whole(&z) { None } else { Some(z) } };
            let mut look = |z: Way, tries: &mut usize| if let Ok((z, c)) = self.fit(&z, 16, cost * (1.0 - 1e-6), tries) { let c = self.bill(&z, c); if c < cost * (1.0 - 1e-6) { better = Some((z, c)); true } else { false } } else { false };
            while go > 1 && *tries < most { let mut gone: Vec<usize> = vec![]; for &k in &l { if gone.len() == go { break; } gone.push(k); if without(&gone).is_none() { gone.pop(); } } if gone.len() > 1 && look(without(&gone).unwrap(), tries) { break; } go /= 2; }
            if go <= 1 { for &k in &l { if *tries > most { break; } if let Some(z) = without(&[k]) { if look(z, tries) { break; } } } }
            let Some((z, c)) = better else { return (y, cost) }; y = z; cost = c; }
    }
    /// Other sets of struts a person might try next, most promising first: a strut between two places that are being pulled apart or together harder than a strut there could bear, a belt between the middles of two that bow, and one stem for two struts that leave the same place.
    fn next(&self, y: &Way) -> Vec<Way> {
        let every: Vec<usize> = (0..self.cases.len()).collect(); let bars: Vec<Bar> = y.bars.iter().zip(&y.w).map(|(b, w)| Bar::new(&y.at, *b, self.section(*w))).collect(); let (n, nb) = (y.at.len(), bars.len()); let Some(all) = self.feel(y, &y.at, &bars, &y.w, &every) else { return vec![] }; let mut l: Vec<(f64, Way)> = vec![]; let there = |a: usize, b: usize| y.bars.contains(&(a.min(b), a.max(b)));
        for a in 0..n { for b in a + 1..n { if there(a, b) || (y.held[a][..2] == [true; 2] && y.held[b][..2] == [true; 2]) || !self.fits(flat(y.at[a]), flat(y.at[b])) { continue; } let d = y.at[b] - y.at[a]; let s = all.iter().map(|f| ((f.go[b][0] - f.go[a][0]) * d.x + (f.go[b][1] - f.go[a][1]) * d.y).abs() / d.dot(d)).fold(0.0, f64::max) * self.stuff.e / self.stuff.ok; if s > 0.3 { let mut z = y.clone(); z.bars.push((a, b)); z.w.push(self.lo); l.push((s.min(1.0), z)); } } }
        if self.web == 0.0 || self.cut == Cut::Pin { return l.into_iter().map(|x| x.1).collect(); }
        // How much of the bowing each strut does, all the ways it could go taken together.
        let mut bent = vec![0.0f64; nb]; for (t, v) in self.bows(y, &every, 1.5 * self.steady, &[]).unwrap_or_default() { let e: Vec<f64> = bars.iter().enumerate().map(|(i, b)| { let s = b.stiff(v.out, b.l / PARTS as f64); (0..PARTS).map(|j| { let [p, q] = ends(n, b, i, j, PARTS); both(&s, &b.own(v.out, &v.shape[p], &v.shape[q])) }).sum() }).collect(); let sum = e.iter().sum::<f64>().max(1e-300); for i in 0..nb { bent[i] = bent[i].max(e[i] / sum * (self.steady / t).min(2.0)); } }
        let joint = |z: &mut Way, p: V3| { z.at.push(p); z.held.push([false; 6]); z.free.push(Free::Roams); z.at.len() - 1 }; let put = |z: &mut Way, a: usize, b: usize, w: f64| { z.bars.push((a.min(b), a.max(b))); z.w.push(w); }; let fine = |z: &Way| z.bars.iter().all(|b| self.fits(flat(z.at[b.0]), flat(z.at[b.1])));
        for i in 0..nb { for j in i + 1..nb { let (a, b) = (y.bars[i], y.bars[j]); let how = bent[i] + bent[j]; if how < 0.15 { continue; } let gone = |z: &mut Way| { z.bars.remove(j); z.w.remove(j); z.bars.remove(i); z.w.remove(i); };
            let (p, q) = ((y.at[a.0] + y.at[a.1]) * 0.5, (y.at[b.0] + y.at[b.1]) * 0.5); if (p - q).norm() > 2.0 * self.lo { let mut z = y.clone(); gone(&mut z); let (c, d) = (joint(&mut z, p), joint(&mut z, q)); for (x, m, w) in [(a, c, y.w[i]), (b, d, y.w[j])] { put(&mut z, x.0, m, w); put(&mut z, x.1, m, w); } put(&mut z, c, d, self.lo); if fine(&z) { l.push((0.9 * how, z)); } }
            let c = if a.0 == b.0 || a.0 == b.1 { a.0 } else if a.1 == b.0 || a.1 == b.1 { a.1 } else { continue }; let (r, s) = (a.0 + a.1 - c, b.0 + b.1 - c); let (u, v) = (y.at[r] - y.at[c], y.at[s] - y.at[c]); if u.dot(v) < -0.3 * u.norm() * v.norm() { continue; } let mut z = y.clone(); gone(&mut z); let m = joint(&mut z, y.at[c] + (u + v) * 0.22); put(&mut z, c, m, (y.w[i] + y.w[j]).min(self.hi)); put(&mut z, m, r, y.w[i]); put(&mut z, m, s, y.w[j]); if fine(&z) { l.push((how, z)); } } }
        l.sort_by(|a, b| b.0.total_cmp(&a.0)); l.into_iter().map(|x| x.1).collect()
    }
    /// Tries those for as long as one of them pays.
    fn more(&self, mut y: Way, mut cost: f64, tries: &mut usize, most: usize) -> (Way, f64) {
        'on: for _ in 0..6 { for z in self.next(&y).into_iter().take(12) { if *tries > most { return (y, cost); } if let Ok((z, c)) = self.fit(&z, 16, 1.15 * cost, tries) { let c = self.bill(&z, c); let (z, c) = if c < 1.15 * cost { self.prune(z, c, tries, most) } else { (z, c) }; if c < cost * (1.0 - 3e-3) { y = z; cost = c; continue 'on; } } } break; } (y, cost)
    }
    /// The same for a set that doesn't hold yet: whatever gets it nearer to holding.
    fn rescue(&self, y: &Way, tries: &mut usize, most: usize) -> Result<(Way, f64), Short> {
        let mut y = y.clone(); let mut short = Short(2, f64::INFINITY, None); 'on: for _ in 0..5 { let wide = Way { w: vec![0.6 * self.hi + 0.4 * self.lo; y.bars.len()], ..y.clone() }; for z in self.next(&wide).into_iter().take(10) { if *tries > most { return Err(short); } match self.tidy(&z, 30, tries, most) { Ok(r) => return Ok(r), Err(e) => if e.1 < short.1 * 0.97 { short = e; y = z; continue 'on; } } } break; } Err(short)
    }
    /// Swaps widths for ones a shop sells: up to the next, then down one at a time wherever it still holds, dearest first.
    fn shop(&self, y: &mut Way) -> bool {
        if self.sold.is_empty() { return true; } let every: Vec<usize> = (0..self.cases.len()).collect(); let l = &self.sold; let ok = |w: &[f64]| self.uses(y, &y.at, w, &every, &[]).is_some_and(|u| u.iter().flatten().all(|v| *v <= 1.0 + 1e-6)) && self.bows(&Way { w: w.to_vec(), ..y.clone() }, &every, self.steady, &[]).is_some_and(|l| l.is_empty()); let mut at: Vec<usize> = y.w.iter().map(|w| l.iter().position(|s| *s >= *w - 1e-9).unwrap_or(l.len() - 1)).collect(); let w = |at: &[usize]| at.iter().map(|i| l[*i]).collect::<Vec<_>>();
        for _ in 0..l.len() * at.len() { if ok(&w(&at)) { break; } let z = Way { w: w(&at), ..y.clone() }; let Some(l_) = self.bows(&z, &every, self.steady, &[]) else { return false }; let Some(u) = self.uses(y, &y.at, &z.w, &every, &[]) else { return false }; let u = if l_.is_empty() { u } else { let g = self.eased(&z, &l_); [u[0].clone(), u[1].clone(), g, vec![]] }; let k = (0..at.len()).filter(|&i| at[i] + 1 < l.len()).max_by(|&a, &b| u[0][a].max(u[2][a]).total_cmp(&u[0][b].max(u[2][b]))); let Some(k) = k else { return false }; at[k] += 1; } if !ok(&w(&at)) { return false; }
        let price = |at: &[usize]| { let w = w(at); let (kg, m) = self.weighs(&y.at, &y.bars, &w); self.bill(&Way { w, ..y.clone() }, self.price.kg * kg + self.price.m * m) }; let mut now = price(&at);
        loop { let mut best: Option<(Vec<usize>, f64)> = None; let mut look = |t: Vec<usize>| { let c = price(&t); if c < now - 1e-12 && best.as_ref().map_or(true, |b| c < b.1) && ok(&w(&t)) { best = Some((t, c)); } }; for i in 0..at.len() { if at[i] > 0 { let mut t = at.clone(); t[i] -= 1; look(t); } for j in 0..at.len() { if at[j] != at[i] { let mut t = at.clone(); t[i] = at[j]; look(t); } } } let Some((t, c)) = best else { break }; at = t; now = c; }
        y.w = w(&at); true
    }
    /// How many times the load it stands, by the full sums in three dimensions with each strut in four: none of the short cuts taken above.
    fn stands(&self, y: &Way) -> Option<f64> { if self.cut == Cut::Pin { return Some(f64::INFINITY); } let f = self.frame(y, 4); let s = f.solve().ok()?; let mut least = f64::INFINITY; let mut l: Vec<usize> = (0..self.cases.len()).collect(); if l.len() > 4 { let low = self.bows(y, &l, 3.0 * self.steady, &[])?; let mut o: Vec<(f64, usize)> = low.iter().map(|b| (b.0, b.1.case)).collect(); o.sort_by(|a, b| a.0.total_cmp(&b.0)); let mut few: Vec<usize> = vec![]; for (_, k) in o { if !few.contains(&k) { few.push(k); } } few.truncate(4); l = few; } for k in l { let (mut c, own) = self.moving(k, &y.at, &y.bars, &y.w); c.felt = V3::ZERO; c.loads.extend(Self::ended(&y.at, &y.bars, &own)); let a = f.load(&s, &c); if let Some((t, _)) = f.buckle(&s, &a) { least = least.min(t); } } Some(least) }
    /// The same, but a strut that turns out to lie on top of a better one is left out, and the rest has another go.
    fn tidy(&self, y: &Way, rounds: usize, tries: &mut usize, most: usize) -> Result<(Way, f64), Short> { let mut y = y.clone(); loop { match self.fit(&y, rounds, f64::INFINITY, tries) { Err(Short(4, x, Some(k))) => { if *tries > most { return Err(Short(4, x, None)); } let mut z = y.clone(); z.bars.remove(k); z.w.remove(k); let z = self.neat(z); if z.bars.is_empty() || !self.whole(&z) { return Err(Short(4, x, None)); } y = z; } r => return r } } }
    /// The last word on one set of struts: worked out to the end, in sizes a shop sells, and looked at once more under every case.
    fn last(&self, y: &Way, tries: &mut usize) -> Result<Made, Short> {
        let every: Vec<usize> = (0..self.cases.len()).collect(); let mut me = self.clone(); let mut y = y.clone();
        for _ in 0..6 { let (mut z, _) = me.fit(&y, 60, f64::INFINITY, tries)?; let free = z.clone(); if !me.shop(&mut z) { return Err(Short(0, 1.1, None)); }
            // The quick sums cut each strut in three. If the full ones say it goes a little sooner, ask for that much more.
            let times = self.stands(&z).ok_or(Short(3, 2.0, None))?; if times < self.steady * (1.0 - 3e-3) { me.steady *= (self.steady / times).min(1.5) * 1.002; y = free; continue; }
            let u = self.uses(&z, &z.at, &z.w, &every, &[]).ok_or(Short(3, 2.0, None))?; let top = |l: &[f64]| l.iter().fold(0.0f64, |a, b| a.max(*b)); let (kg, m) = self.weighs(&z.at, &z.bars, &z.w); let cost = self.bill(&z, self.price.kg * kg + self.price.m * m);
            return Ok(Made { at: z.at, held: z.held, struts: z.bars.iter().zip(&z.w).map(|(b, w)| Strut { a: b.0, b: b.1, w: *w }).collect(), cost, kg, used: [top(&u[0]), top(&u[1]), if times.is_finite() { self.steady / times } else { 0.0 }, top(&u[3])], tries: *tries }); }
        Err(Short(2, 1.1, None))
    }
    /// The cheapest set of struts that does what's asked, or why there isn't one.
    pub fn best(&self) -> Result<Made, String> { let mut tries = 0; let o = self.look(&mut tries); TRIED.store(tries, Relaxed); o }
    fn look(&self, tries: &mut usize) -> Result<Made, String> {
        if self.at.len() < 2 && self.ground.is_none() { return Err("It needs two places to join.".into()); } if self.cases.iter().enumerate().all(|(k, c)| c.loads.is_empty() && c.felt == V3::ZERO && self.own.get(k).map_or(true, |o| o.spin == V3::ZERO && (o.free || o.g == V3::ZERO && o.up == V3::ZERO))) { return Err("Nothing pushes on it, so there's nothing to work out.".into()); }
        if let Some((more, l)) = &self.start { let n = self.at.len(); let all = n + more.len(); if !l.is_empty() && l.iter().all(|s| s.a != s.b && s.a < all && s.b < all && s.w > 0.0) {
            let mut y = Way { at: self.at.clone(), held: self.held.clone(), free: vec![Free::Stays; n], w: l.iter().map(|s| s.w).collect(), bars: l.iter().map(|s| (s.a.min(s.b), s.a.max(s.b))).collect() }; for p in more { y.at.push(v3(p[0], p[1], 0.0)); y.held.push([false; 6]); y.free.push(Free::Roams); } if self.whole(&y) { for share in [0.12, 0.3] { if let Ok((z, _)) = self.settle(&y, 40, f64::INFINITY, tries, share) { if let Ok(m) = self.last(&z, tries) { return Ok(m); } } } } } }
        let some = |n: usize| (n as f64 * self.effort.clamp(0.01, 1.0)).ceil() as usize; let mut starts: Vec<Way> = vec![]; let n = self.at.len(); let near = 0.4 * self.web; let same = |a: &Way, b: &Way| a.bars.len() == b.bars.len() && a.at.len() == b.at.len() && a.at.iter().zip(&b.at).all(|(p, q)| (*p - *q).norm() < near.max(1e-6)) && a.bars.iter().all(|x| b.bars.contains(x));
        let mut put = |z: Way| if !z.bars.is_empty() && z.bars.len() <= 24.max(3 * n) && self.whole(&z) && !starts.iter().any(|s| same(s, &z)) { starts.push(z); };
        // The shortest ways there are: every place joined to the nearest one that's joined already, round whatever is in the way, by as few struts as will do.
        let first = self.web(self.web); let path = |more: f64| -> Way { let m = first.at.len(); let mut to: Vec<Vec<(usize, f64)>> = vec![vec![]; m]; for b in &first.bars { let l = (first.at[b.0] - first.at[b.1]).norm() + more * self.span(); to[b.0].push((b.1, l)); to[b.1].push((b.0, l)); } let mut inn = vec![false; m]; inn[0] = true; let mut bars: Vec<(usize, usize)> = vec![];
            while !inn[..n].iter().all(|x| *x) { let mut far: Vec<f64> = inn.iter().map(|x| if *x { 0.0 } else { f64::INFINITY }).collect(); let mut by = vec![usize::MAX; m]; let mut done = vec![false; m];
                let hit = loop { let Some(i) = (0..m).filter(|&i| !done[i] && far[i].is_finite()).min_by(|&a, &b| far[a].total_cmp(&far[b])) else { break None }; done[i] = true; if i < n && !inn[i] { break Some(i); } for &(j, l) in &to[i] { if far[i] + l < far[j] { far[j] = far[i] + l; by[j] = i; } } }; let Some(mut i) = hit else { break }; while !inn[i] { inn[i] = true; let j = by[i]; bars.push((i.min(j), i.max(j))); i = j; } }
            self.one(self.neat(Way { w: vec![(self.lo * self.hi).sqrt(); bars.len()], bars, ..first.clone() })) }; if n > 0 && self.web > 0.0 { for more in [0.02, 0.3] { put(path(more)); } }
        // Webs of several sizes: a coarse one gives a few plain struts, a fine one finds its way round things.
        for go in [1.0, 1.5, 2.25] { if go > 1.0 && (self.web == 0.0 || self.web * go > 0.7 * self.span()) { break; } let far; let y = if go == 1.0 { &first } else { far = self.web(self.web * go); &far }; for extra in [0.02, 0.15, 0.6] { let (pull, _) = self.thin(y, extra * self.span(), 60); if pull.iter().all(|p| *p == 0.0) { break; } for least in [0.12, 0.03, 0.006] { put(self.few(y, &pull, least, 0.75 * self.web * go)); } } }
        // And the plain ways: every asked place joined straight to every other with nothing between, or only to its neighbours.
        let plain = |bars: Vec<(usize, usize)>| self.one(Way { at: self.at.clone(), held: self.held.clone(), free: vec![Free::Stays; n], w: vec![(self.lo * self.hi).sqrt(); bars.len()], bars }); let mut near: Vec<(usize, usize)> = first.bars.iter().copied().filter(|b| b.0 < n && b.1 < n).collect(); if n <= 7 { put(plain(near.clone())); }
        let line = |b: &(usize, usize)| (flat(self.at[b.0]), flat(self.at[b.1])); near.sort_by(|a, b| (self.at[a.0] - self.at[a.1]).norm().total_cmp(&(self.at[b.0] - self.at[b.1]).norm())); let mut few: Vec<(usize, usize)> = vec![]; for b in near { let (p, q) = line(&b); if few.iter().all(|c| { let (r, s) = line(c); c.0 == b.0 || c.1 == b.0 || c.0 == b.1 || c.1 == b.1 || apart(p, q, r, s) > 0.0 }) { few.push(b); } } put(plain(few));
        if starts.is_empty() { return Err("No strut fits in the room there is, so there's no way to join all the places up.".into()); }
        let short = std::cell::Cell::new(None::<Short>); let fell = |s: Short| if short.get().map_or(true, |x| s.1 < x.1) { short.set(Some(s)) }; let mut l: Vec<(Way, f64)> = vec![]; let mut miss: Vec<(f64, usize)> = vec![]; let stop = some(45_000); let from = *tries; for (i, s) in starts.iter().enumerate() { if *tries - from > if l.is_empty() { 2 * stop } else { stop } { break; } match self.tidy(s, 18, tries, from + 9 * stop / 4) { Ok((y, c)) => { let c = self.bill(&y, c); l.push((y, c)); } Err(e) => { miss.push((e.1, i)); fell(e) } } } let hopeless = short.get().map_or(false, |x| x.0 < 3 && x.1.is_finite() && x.1 > 8.0);
        // More rounds for the ones that came nearest, or a strut more, make up for a little. They never make it eight times as strong.
        miss.sort_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1))); if l.is_empty() && !hopeless { let mut few: Vec<(f64, &Way)> = vec![]; for (i, s) in miss.iter().take(some(6).max(3)).map(|m| &starts[m.1]).enumerate() { if i > 0 && *tries - from > 5 * stop / 2 { break; } match self.tidy(s, 40, tries, from + 11 * stop / 4) { Ok((y, c)) => { let c = self.bill(&y, c); l.push((y, c)); break; } Err(e) => { few.push((e.1, s)); fell(e) } } } few.sort_by(|a, b| (a.0, a.1.bars.len()).partial_cmp(&(b.0, b.1.bars.len())).unwrap()); if l.is_empty() { few.sort_by_key(|x| x.1.bars.len()); for (_, s) in few.into_iter().take(3) { if *tries - from > 3 * stop { break; } let most = *tries + some(12_000); match self.rescue(s, tries, most) { Ok((y, c)) => { let c = self.bill(&y, c); l.push((y, c)); break; } Err(e) => fell(e) } } } }
        // The cheapest get thinned out properly. What a start costs doesn't say what's left of it in the end, so the ones after that get a go too, for as long as there's time.
        l.sort_by(|a, b| a.1.total_cmp(&b.1)); let mut good: Vec<(Way, f64)> = vec![]; let end = *tries + some(45_000); for (i, (y, c)) in l.into_iter().enumerate() { if i >= some(8).max(2) || (i >= some(3).max(1) && *tries > end) { break; } let most = *tries + some(22_000); good.push(self.prune(y, c, tries, most)); } good.sort_by(|a, b| a.1.total_cmp(&b.1));
        /* The best few that aren't the same set over again. */ good.dedup_by(|a, b| a.0.bars.len() == b.0.bars.len() && (a.1 - b.1).abs() < 5e-3 * b.1); let end = *tries + some(36_000); for g in good.iter_mut().take(some(5)) { if *tries > end { break; } let most = *tries + some(18_000); *g = self.more(g.0.clone(), g.1, tries, most); } good.sort_by(|a, b| a.1.total_cmp(&b.1)); for (y, _) in &good { match self.last(y, tries) { Ok(m) => return Ok(m), Err(e) => fell(e) } }
        let Short(by, x, _) = short.get().unwrap_or(Short(4, f64::INFINITY, None)); let x = if x.is_finite() { format!("{:.1}", x.max(1.1)) } else { "many".into() };
        Err(match by { 0 => format!("No set of struts this size is strong enough: the best is worked {x} times as hard as it may be."), 1 => format!("No set of struts this size is stiff enough: the best moves {x} times as far as it may."), 2 => format!("No set of struts this size stays straight: the best would buckle at {:.2} times its load, and it has to stand {}.", self.steady / x.parse::<f64>().unwrap_or(1e9), self.steady), 3 => "It can't stand like that: its feet would have to pull on the ground, or grip it better than they do.".into(), _ => "No set of struts both fits in the room there is and is strong enough.".into() })
    }
    /// The best widths for struts somebody has already chosen, with nothing moved, added or left out.
    pub fn sized(&self, bars: &[(usize, usize)]) -> Result<Made, String> {
        let y = Way { at: self.at.clone(), held: self.held.clone(), free: vec![Free::Stays; self.at.len()], w: vec![(self.lo * self.hi).sqrt(); bars.len()], bars: bars.to_vec() }; let mut tries = 0; let (y, _) = self.fit(&y, 200, f64::INFINITY, &mut tries).map_err(|_| "They can't be made strong and stiff enough.")?; let every: Vec<usize> = (0..self.cases.len()).collect();
        let u = self.uses(&y, &y.at, &y.w, &every, &[]).ok_or("It fell over.")?; let top = |l: &[f64]| l.iter().fold(0.0f64, |a, b| a.max(*b)); let (kg, m) = self.weighs(&y.at, &y.bars, &y.w); Ok(Made { cost: self.bill(&y, self.price.kg * kg + self.price.m * m), kg, used: [top(&u[0]), top(&u[1]), top(&u[2]), top(&u[3])], struts: y.bars.iter().zip(&y.w).map(|(b, w)| Strut { a: b.0, b: b.1, w: *w }).collect(), at: y.at, held: y.held, tries })
    }
    /// The lightest web there could be for one load, as length times pull added up. For known answers.
    pub fn lightest(&self) -> f64 { self.thin(&self.web(self.web), 0.0, 400).1 }
}

// ---- what the page calls ----
use crate::abi::{give, list, oops};
/// How long the last question took, answer or none, counted in sums.
static TRIED: AtomicUsize = AtomicUsize::new(0);
#[no_mangle] pub extern "C" fn struts_tried() -> f64 { TRIED.load(Relaxed) as f64 }
struct Read<'a>(&'a [f64]);
impl Read<'_> { fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let n = self.n(); if n.is_finite() && n >= 0.0 { n as usize } else { 0 } } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) } fn p(&mut self) -> P { [self.n(), self.n()] } fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() } }
fn flags(k: usize) -> [bool; 6] { std::array::from_fn(|i| k >> i & 1 == 1) }
/// One long list in, metres and pascals: how many places, then x, y and what holds each; the loads; how far places may move; how it's cut; the stuff; the prices; the room; the ground; how far sides may stick out over the edge; how it moves in each case; how long to look; struts to start from. One list back: cost, weight, how near its four limits it is, tries, every place, every strut.
pub fn read(l: &[f64]) -> Result<Ask, String> {
    let mut r = Read(l); let (at, held): (Vec<V3>, Vec<[bool; 6]>) = r.many(|r| (v3(r.n(), r.n(), 0.0), flags(r.k()))).into_iter().unzip(); let places = at.len();
    let cases = r.many(|r| Case { felt: r.v(), loads: r.many(|r| (r.k(), r.v(), r.v())) }); let still = r.many(|r| (r.k(), r.v(), r.n())); let (kind, t, lo, hi) = (r.k(), r.n(), r.n(), r.n()); let sold = r.many(|r| r.n()); let stuff = Stuff { e: r.n(), g: r.n(), rho: r.n(), ok: r.n() }; let price = Price { kg: r.n(), m: r.n(), each: r.n(), joint: r.n(), sort: r.n() }; let steady = r.n();
    let mut room = Room { edge: r.many(|r| r.p()), out: r.many(|r| r.many(|r| r.p())), gap: r.n(), over: f64::INFINITY }; let ground = if r.k() == 1 { Some(Ground { y: r.n(), from: r.n(), to: r.n(), grip: r.n() }) } else { None }; let web = r.n();
    if !web.is_finite() || cases.iter().flat_map(|c| &c.loads).any(|l| l.0 >= places) || still.iter().any(|s| s.0 >= places) { return Err("The list of places, loads and limits stops short.".into()); }
    let over = r.n(); if over >= 0.0 { room.over = over; } let own = r.many(|r| Own { g: r.v(), spin: r.v(), up: r.v(), about: r.v(), free: r.k() == 1 }); let effort = r.n(); let effort = if effort > 0.0 { effort } else { 1.0 }; let more = r.many(|r| r.p()); let had = r.many(|r| Strut { a: r.k(), b: r.k(), w: r.n() });
    Ok(Ask { at, held, cases, own, still, cut: if kind == 1 { Cut::Rod } else { Cut::Sheet(t) }, lo, hi, sold, stuff, price, steady, room, ground, web, effort, start: if had.is_empty() { None } else { Some((more, had)) } })
}
#[no_mangle] pub extern "C" fn struts_best(p: *const f64, n: usize) -> usize {
    match read(list(p, n)).and_then(|q| q.best()) { Err(e) => oops(e), Ok(m) => { let mut o = vec![m.cost, m.kg, m.used[0], m.used[1], m.used[2], m.used[3], m.tries as f64, m.at.len() as f64]; for p in &m.at { o.extend([p.x, p.y]); } o.push(m.struts.len() as f64); for s in &m.struts { o.extend([s.a as f64, s.b as f64, s.w]); } give(o) } }
}
