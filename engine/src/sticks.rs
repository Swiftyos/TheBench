//! Parts sawn from sticks a shop sells: square cuts, lying flat against each other, screwed through. A search picks which places a stick joins, which size each one is, which face it lies on and where the feet go, for the least money and work.
//! It never passes itself. `prove` takes the finished sticks and screws, builds them again in finer pieces with every screw by itself and faces that only push, and says how hard everything works.
//! Metres, newtons, dollars, z up. Nothing is left to chance but through `seed`, so the same question gives the same sticks.
use crate::{frame::*, math::*};
use std::collections::HashMap;
pub type P = [f64; 2];
type P4 = [f64; 4];

/// How many times its load a stick has to stand before it bows out sideways.
pub const BOWS: f64 = 2.5;
/// How much further out its feet stand than what would just stop it going over. Our own figure: floors grip a quarter more or less than anybody says.
pub const TIPS: f64 = 1.25;
const G: f64 = 9.81;
/// Nearer than this and two faces touch.
const TOUCH: f64 = 2e-5;
/// A foot this far short of where it should be counts as much as a stick worked at twice what it may be.
const FAR: f64 = 0.1;

#[derive(Clone, Copy, Debug)] pub struct Stuff { pub e: f64, pub g: f64, /** How it gives when it's squeezed across the grain, Pa. */ pub soft: f64, pub rho: f64, /** The hardest it may be worked for a while, and for good, Pa. */ pub ok: f64, pub long: f64, /** The same for layers sliding past each other, as a share of that: wood shears along its grain long before it breaks across it. */ pub shear: f64, /** How much of all that it may use: its limits are for clear wood, and knots, screw holes and corners take the rest. */ pub knots: f64 }
/// What a shop sells: wide, thick, long, $ for one, and $ of work for one cut through it. `kind`: which thickness its width is, and its thickness, in the lists that go by thickness. `wall`: nought for a square one, half its width for a round one, less for a tube. Only the proof takes round ones.
#[derive(Clone, Copy, Debug)] pub struct Sold { pub w: f64, pub t: f64, pub long: f64, pub price: f64, pub cut: f64, pub kind: [usize; 2], pub wall: f64 }
/// One screw through one stick into another: N it may carry sideways and straight out, how it gives, how far it stays from a cut end, a side and the next one, and $ for one with its holes drilled.
#[derive(Clone, Copy, Debug)] pub struct Fix { pub shear: f64, pub pull: f64, pub ks: f64, pub kp: f64, pub end: f64, pub side: f64, pub apart: f64, pub cost: f64, /** How much of that it may carry when the push stays on for days. */ pub long: f64, /** Which one it is, for whoever asked. */ pub id: usize }
/// How a stick lies at a hold: with its face right there, with it there or anywhere behind, as on a plain pin, or with its own middle there.
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Sits { Face, Behind, Middle }
/// One way of holding a hold: stuff behind this face, inside this line, so thick. `cost` is $ for each thickness there is, infinite where it can't be done.
#[derive(Clone, Debug)] pub struct Pad { pub at: V3, pub out: V3, /** Corners, from `at`, in the design's own directions. */ pub line: Vec<V3>, pub deep: [f64; 2], pub sits: Sits, /** Where each hole through it is, from `at`, and how wide. */ pub holes: Vec<(V3, f64)>, /** How far a stick goes on along itself past the middle of each of those. Any less, and the end splits out. */ pub past: f64, /** Room for heads, nuts and a spanner, which no other stick may be in: from the face it holds with, or from the back of the stick if it says so. */ pub room: Vec<(Block, bool)>, pub cost: Vec<f64> }
impl Pad {
    /// Which axis it faces along, or nearly.
    fn axis(&self) -> usize { (0..3).max_by(|a, b| self.out.at(*a).abs().total_cmp(&self.out.at(*b).abs())).unwrap() }
    /// Whether stuff from `lo` to `hi`, measured outwards from `at`, lies where it's wanted.
    fn suits(&self, lo: f64, hi: f64, hair: f64) -> bool { let t = hi - lo; t > self.deep[0] - hair && t < self.deep[1] + hair && match self.sits { Sits::Face => hi.abs() < hair, Sits::Behind => hi < hair && lo > -self.deep[1] - hair, Sits::Middle => (lo + hi).abs() < 2.0 * hair } }
    /// Whether a stick this size could hold it at all: as thick as it may be there, wide enough to cover it, and not past what the fixing carries.
    fn takes(&self, k: &Sold) -> bool { let n = self.axis(); let wide = (0..3).filter(|a| *a != n).map(|a| { let l = self.line.iter().map(|v| v.at(a)); l.clone().fold(f64::NEG_INFINITY, f64::max) - l.fold(f64::INFINITY, f64::min) }).fold(f64::INFINITY, f64::min); [(k.t, k.w, k.kind[1]), (k.w, k.t, k.kind[0])].iter().any(|&(t, w, i)| t > self.deep[0] - TOUCH && t < self.deep[1] + TOUCH && w > wide - TOUCH && self.cost.get(i).is_some_and(|c| c.is_finite())) }
    /// Where that room is, for a stick lying here.
    fn clear(&self, (r, back): &(Block, bool), b: &Block) -> Block { let m = (b.at - self.at).dot(self.out); let h = b.reach(self.out); Block { at: self.at + self.out * if *back { m - h } else { m + h } + r.at, ..*r } }
}
#[derive(Clone, Debug)] pub enum Kind { Pad(Vec<Pad>), /** Stands on the floor anywhere in this much of x and y. */ Foot { x: P, y: P, mu: f64, r: f64 }, /** Somebody pushes there. */ Hand }
#[derive(Clone, Debug)] pub struct Hold { pub at: V3, pub kind: Kind }
/// One frozen moment: pushes and twists on holds, and how fast it turns. Its own weight and swing are worked out from what's left over.
#[derive(Clone, Debug)] pub struct Moment { pub on: Vec<(usize, V3, V3)>, pub spin: V3, /** Stays on for days. */ pub long: bool, /** There all the time: it mustn't creep along the floor. */ pub always: bool }
/// Somewhere it can't be: a closed skin of triangles, with boxes round lots of them, and boxes round those, so most can be passed over. A box has its corners, then its first triangle and how many, or where its second half is and nought.
#[derive(Clone, Debug)] pub struct Keep { skin: Vec<[V3; 3]>, tree: Vec<(V3, V3, usize, usize)> }
#[derive(Clone, Debug)] pub struct Ask {
    pub stuff: Stuff, pub sold: Vec<Sold>, /** By the thickness of the stick with the heads, then the other's: the best first. */ pub fix: Vec<Vec<Vec<Fix>>>,
    pub holds: Vec<Hold>, pub moments: Vec<Moment>, /** How far one hold may move against another. */ pub still: Vec<(usize, usize, f64)>, pub keep: Vec<Keep>, /** The room it may take. */ pub lo: V3, pub hi: V3,
    /** The same on both sides of this plane: which axis it's square to, and where. */ pub mirror: Option<(usize, f64)>, /** $ a kilogram. */ pub gram: f64, pub kerf: f64, pub seed: u64, /** How many times it starts afresh in a round, and how many changes it tries each time: 12 and 3000 do for a stand. It goes on for so many rounds at most, until two of all it has found hold. */ pub starts: usize, pub steps: usize, pub rounds: usize }

// ---- a plan: places joined by sticks ----
/// A line of the grid. `way` nought: sticks lie with their middle on it. Otherwise it's a face they lie against, on that side. It may move between `lo` and `hi`.
#[derive(Clone, Copy, Debug)] struct Line { at: f64, lo: f64, hi: f64, /** Where a search first puts it. */ from: P, way: f64, twin: usize, /** Which side counts as the first, on a line with sticks on both. */ rise: f64 }
/// A stick from one place on the grid to another. `wide`: its wide side lies along its first flat way.
#[derive(Clone, Copy, Debug, PartialEq)] struct Bar { from: [u8; 3], to: [u8; 3], sold: u8, wide: bool, /** How it's fixed to whatever it crosses: one for up to four screws, not two, and two for the strongest there are, not the cheapest. */ grip: u8 }
/// Sticks that cross on a line lie in two layers. `flip`: which of them come first there, a bit for each line. `side`: which side of the line the second layer is.
#[derive(Clone, Debug, PartialEq)] struct Plan { bars: Vec<Bar>, lines: [Row; 3], pick: Vec<u8>, flip: [u32; 3], side: [u32; 3] }
/// Where a plan's lines are along one axis. Plans are copied hundreds of thousands of times, so this list keeps its numbers in itself.
#[derive(Clone, Copy, Debug)] struct Row { at: [f64; LINES], n: usize }
impl FromIterator<f64> for Row { fn from_iter<I: IntoIterator<Item = f64>>(l: I) -> Row { let mut o = Row { at: [0.0; LINES], n: 0 }; for x in l { o.at[o.n] = x; o.n += 1; } o } }
impl std::ops::Deref for Row { type Target = [f64]; fn deref(&self) -> &[f64] { &self.at[..self.n] } }
impl std::ops::DerefMut for Row { fn deref_mut(&mut self) -> &mut [f64] { &mut self.at[..self.n] } }
impl PartialEq for Row { fn eq(&self, o: &Row) -> bool { self[..] == o[..] } }
impl Bar {
    /// Which way it runs: 0 to 2 along an axis, 3 for a slant. And for a slant, which axis its plane is square to.
    fn runs(&self) -> Option<(usize, usize)> { let (f, t) = (self.from, self.to); match [f[0] != t[0], f[1] != t[1], f[2] != t[2]] { [true, false, false] => Some((0, 3)), [false, true, false] => Some((1, 3)), [false, false, true] => Some((2, 3)), [false, true, true] => Some((3, 0)), [true, false, true] => Some((3, 1)), [true, true, false] => Some((3, 2)), _ => None } }
    fn tidy(mut self) -> Bar { if let Some(a) = (0..3).find(|&a| self.from[a] != self.to[a]) { if self.from[a] > self.to[a] { std::mem::swap(&mut self.from, &mut self.to); } } self }
}
/// A stick where it really lies. `s`: where it starts and stops along `dir`, from `from`. Flat ways have `lo` and `hi`.
#[derive(Clone, Copy, Debug)] struct Put { sold: usize, dir: V3, from: V3, long: f64, s: P, d: usize, n: usize, grip: u8, lo: [f64; 3], hi: [f64; 3], flat: [bool; 3], line: [u8; 3], tid: [usize; 3], w: f64 }
impl Put {
    /// Across it, in a plane it lies flat in, and how wide it is that way.
    #[inline] fn across(&self, a: usize) -> (V3, f64) { if self.d < 3 { let o = 3 - self.d - a; (V3::axis(o), self.hi[o] - self.lo[o]) } else { (V3::axis(a).cross(self.dir), self.w) } }
    /// Its other two ways, and half how thick it is along each.
    fn sides(&self) -> [(V3, f64); 2] { if self.d < 3 { [1, 2].map(|k| { let a = (self.d + k) % 3; (V3::axis(a), (self.hi[a] - self.lo[a]) / 2.0) }) } else { [(V3::axis(self.n), (self.hi[self.n] - self.lo[self.n]) / 2.0), (V3::axis(self.n).cross(self.dir), self.w / 2.0)] } }
    fn at(&self, s: f64) -> V3 { self.from + self.dir * s }
    fn mid(&self) -> V3 { self.at((self.s[0] + self.s[1]) / 2.0) }
    fn long(&self) -> f64 { self.s[1] - self.s[0] }
    fn block(&self) -> Block { let [a, b] = self.sides(); Block { at: self.mid(), way: [self.dir, a.0, b.0], half: [self.long() / 2.0, a.1, b.1] } }
}
/// Two sticks lying flat on each other: where along each, how they cross, and the screws in the plane between them.
#[derive(Clone, Copy, Debug)] struct Lap { i: usize, j: usize, n: usize, s: f64, u: f64, cos: f64, sin: f64, at: V3, /** From the stick with the heads into the other. */ into: f64, fix: Fix, first: bool, spots: [P; 4], count: usize }

// ---- blocks, and what they run into ----
#[derive(Clone, Copy, Debug)] pub struct Block { pub at: V3, pub way: [V3; 3], pub half: [f64; 3] }
impl Block {
    fn reach(&self, u: V3) -> f64 { (0..3).map(|k| self.half[k] * self.way[k].dot(u).abs()).sum() }
    /// How far two blocks are into each other, along the way that gets them apart soonest. Below nought when they're clear.
    pub fn bites(&self, o: &Block) -> f64 { let d = o.at - self.at; let mut least = f64::INFINITY; let mut look = |u: V3| { let l = u.norm(); if l > 1e-6 { let u = u * (1.0 / l); least = least.min(self.reach(u) + o.reach(u) - d.dot(u).abs()); } least > 0.0 }; for k in 0..3 { if !look(self.way[k]) || !look(o.way[k]) { return least; } } for a in self.way { for b in o.way { if !look(a.cross(b)) { return least; } } } least }
    /// Whether a triangle comes further than a hair into it.
    fn cuts(&self, t: &[V3; 3], hair: f64) -> bool { let p = t.map(|v| v - self.at); let q = p.map(|v| [self.way[0].dot(v), self.way[1].dot(v), self.way[2].dot(v)]); let h = self.half.map(|x| x - hair); if h.iter().any(|x| *x <= 0.0) { return false; } for k in 0..3 { if q.iter().all(|v| v[k] >= h[k]) || q.iter().all(|v| v[k] <= -h[k]) { return false; } }
        let q = q.map(|v| v3(v[0], v[1], v[2])); let e = [q[1] - q[0], q[2] - q[1], q[0] - q[2]]; let miss = |u: V3| { let r = h[0] * u.x.abs() + h[1] * u.y.abs() + h[2] * u.z.abs(); let d = q.map(|v| v.dot(u)); u.norm() > 1e-9 && (d.iter().all(|x| *x >= r) || d.iter().all(|x| *x <= -r)) }; if miss(e[0].cross(e[1])) { return false; } for a in 0..3 { for v in e { if miss(V3::axis(a).cross(v)) { return false; } } } true }
    fn holds(&self, p: V3) -> bool { let d = p - self.at; (0..3).all(|k| self.way[k].dot(d).abs() < self.half[k]) }
}
impl Keep {
    pub fn new(mut skin: Vec<[V3; 3]>) -> Keep {
        fn split(l: &mut [[V3; 3]], from: usize, tree: &mut Vec<(V3, V3, usize, usize)>) { let mut c = [[f64::INFINITY; 3], [f64::NEG_INFINITY; 3]]; for p in l.iter().flatten() { for a in 0..3 { c[0][a] = c[0][a].min(p.at(a)); c[1][a] = c[1][a].max(p.at(a)); } } let i = tree.len(); tree.push((V3::from(&c[0]), V3::from(&c[1]), from, l.len())); if l.len() <= 6 { return; } let a = (0..3).max_by(|a, b| (c[1][*a] - c[0][*a]).total_cmp(&(c[1][*b] - c[0][*b]))).unwrap(); l.sort_by(|p, q| (p[0].at(a) + p[1].at(a) + p[2].at(a)).total_cmp(&(q[0].at(a) + q[1].at(a) + q[2].at(a)))); let m = l.len() / 2; let (x, y) = l.split_at_mut(m); split(x, from, tree); (tree[i].2, tree[i].3) = (tree.len(), 0); split(y, from + m, tree); }
        let mut tree = vec![]; if !skin.is_empty() { split(&mut skin, 0, &mut tree); } Keep { skin, tree }
    }
    /// Goes through the triangles in whatever boxes `into` lets it, until `f` has had enough.
    fn walk(&self, into: impl Fn(V3, V3) -> bool, mut f: impl FnMut(&[V3; 3]) -> bool) -> bool { let mut todo = [0usize; 64]; let mut n = !self.tree.is_empty() as usize; while n > 0 { n -= 1; let i = todo[n]; let (lo, hi, a, many) = self.tree[i]; if !into(lo, hi) { continue; } if many > 0 { if self.skin[a..a + many].iter().any(&mut f) { return true; } } else { todo[n] = i + 1; todo[n + 1] = a; n += 2; } } false }
    /// Whether this point is inside the skin: a line out of it crosses an odd number of triangles. It goes off at an odd angle, so it doesn't run along an edge.
    fn has(&self, p: V3) -> bool { let d = v3(0.5377, 0.3172, 0.7812); let mut odd = false; let Some(r) = self.tree.first() else { return false }; if (0..3).any(|a| p.at(a) <= r.0.at(a) || p.at(a) >= r.1.at(a)) { return false; }
        self.walk(|lo, hi| { let (mut from, mut to) = (0.0f64, f64::INFINITY); for a in 0..3 { from = from.max((lo.at(a) - p.at(a)) / d.at(a) - 1e-9); to = to.min((hi.at(a) - p.at(a)) / d.at(a) + 1e-9); } from <= to }, |t| { let (a, b) = (t[1] - t[0], t[2] - t[0]); let h = d.cross(b); let det = a.dot(h); if det.abs() < 1e-18 { return false; } let s = p - t[0]; let u = s.dot(h) / det; if !(0.0..=1.0).contains(&u) { return false; } let q = s.cross(a); let v = d.dot(q) / det; if v < 0.0 || u + v > 1.0 { return false; } if b.dot(q) / det > 0.0 { odd = !odd; } false }); odd }
    pub fn hits(&self, b: &Block, hair: f64) -> bool { let r: [f64; 3] = std::array::from_fn(|a| b.reach(V3::axis(a)));
        self.walk(|lo, hi| (0..3).all(|a| b.at.at(a) + r[a] > lo.at(a) && b.at.at(a) - r[a] < hi.at(a)) && { let (c, h) = ((lo + hi) * 0.5 - b.at, (hi - lo) * 0.5); (0..3).all(|k| { let w = b.way[k]; c.dot(w).abs() < b.half[k] + h.x * w.x.abs() + h.y * w.y.abs() + h.z * w.z.abs() + 1e-9 }) }, |t| b.cuts(t, hair)) || self.has(b.at) || self.skin.first().is_some_and(|t| b.holds(t[0]) && hair < 1e-3) }
}

/// The long side of a square corner. The library's own one guards against numbers far bigger than any here, and that takes a lot longer.
#[inline] fn slant(a: f64, b: f64) -> f64 { (a * a + b * b).sqrt() }

// ---- standing on a floor ----
/// What it weighs: kg, where its middle is, and how hard it is to spin.
#[derive(Clone, Copy, Debug)] pub struct Heft { pub kg: f64, pub at: V3, pub j: M3 }
fn inverse(m: M3) -> M3 { let (a, b, c) = (m.0, m.1, m.2); let (p, q, r) = (b.cross(c), c.cross(a), a.cross(b)); let d = a.dot(p); if d.abs() < 1e-300 { return M3::ZERO; } M3(p, q, r).t() * (1.0 / d) }
fn outer(a: V3, b: V3) -> M3 { M3(b * a.x, b * a.y, b * a.z) }
impl Heft {
    pub fn of(blocks: impl Iterator<Item = (Block, f64)> + Clone) -> Heft {
        let (mut kg, mut at) = (0.0, V3::ZERO); for (b, rho) in blocks.clone() { let m = 8.0 * b.half[0] * b.half[1] * b.half[2] * rho; kg += m; at += b.at * m; } let at = at * (1.0 / kg.max(1e-300)); let mut j = M3::ZERO;
        for (b, rho) in blocks { let m = 8.0 * b.half[0] * b.half[1] * b.half[2] * rho; let h = b.half.map(|x| x * x * m / 3.0); let i = [h[1] + h[2], h[0] + h[2], h[0] + h[1]]; for k in 0..3 { j = j + outer(b.way[k], b.way[k]) * i[k]; } let r = b.at - at; j = j + M3::I * (r.dot(r) * m) + outer(r, r) * -m; } Heft { kg, at, j }
    }
}
/// How hard a foot is to squeeze, N/m: the last 2 cm of wood over it, and never less than a rubber pad.
fn foot_firm(st: &Stuff, r: f64) -> f64 { (st.soft * std::f64::consts::PI * r * r / 0.02).max(1e5) }
/// The outline round some points on the floor, as edges: a point on each, and the way out.
fn edges(p: &[V3]) -> Vec<(V3, V3)> { let mut l: Vec<V3> = p.to_vec(); l.sort_by(|a, b| a.x.total_cmp(&b.x).then(a.y.total_cmp(&b.y))); l.dedup_by(|a, b| (*a - *b).norm() < 1e-6); if l.len() < 3 { return vec![]; } let turn = |a: V3, b: V3, c: V3| (b - a).cross(c - a).z; let mut h: Vec<V3> = Vec::with_capacity(l.len() + 2); for pass in 0..2 { let base = h.len(); for i in 0..l.len() { let q = l[if pass == 0 { i } else { l.len() - 1 - i }]; while h.len() >= base + 2 && turn(h[h.len() - 2], h[h.len() - 1], q) <= 1e-12 { h.pop(); } h.push(q); } h.pop(); } (0..h.len()).map(|i| { let (a, b) = (h[i], h[(i + 1) % h.len()]); (a, (b - a).cross(V3::Z).unit()) }).collect() }
/// How a push on the floor at one spot is shared by the feet: the most even way there is, with none of them pulling.
fn share(p: &[V3], x: f64, y: f64, w: &mut Vec<f64>) {
    let n = p.len(); w.clear(); w.resize(n, 0.0); let mut on: u64 = (1u64 << n.min(63)) - 1; let is = |on: u64, i: usize| on >> i & 1 == 1;
    for _ in 0..n { let c = on.count_ones() as f64; if on == 0 { break; } let (mut cx, mut cy) = (0.0, 0.0); for i in 0..n { if is(on, i) { cx += p[i].x / c; cy += p[i].y / c; } } let (mut xx, mut xy, mut yy) = (0.0, 0.0, 0.0); for i in 0..n { if is(on, i) { let (a, b) = (p[i].x - cx, p[i].y - cy); xx += a * a; xy += a * b; yy += b * b; } }
        let tiny = (xx + yy) * 1e-9 + 1e-15; let (xx, yy) = (xx + tiny, yy + tiny); let d = xx * yy - xy * xy; let (dx, dy) = (x - cx, y - cy); let (a, b) = ((dx * yy - dy * xy) / d, (dy * xx - dx * xy) / d); let mut low = (0, -1e-9); for i in 0..n { w[i] = if is(on, i) { 1.0 / c + a * (p[i].x - cx) + b * (p[i].y - cy) } else { 0.0 }; if w[i] < low.1 { low = (i, w[i]); } } if low.1 < -1e-9 && c > 1.0 { on &= !(1 << low.0); } else { break; } }
    let s: f64 = w.iter().map(|v| v.max(0.0)).sum::<f64>().max(1e-300); w.iter_mut().for_each(|v| *v = v.max(0.0) / s);
}
/// How much of a push it takes to make it slide, go over and lift off: 1 is all of it.
#[derive(Clone, Copy, Debug)] pub struct Steady { pub slides: f64, pub tips: f64, pub lifts: f64, /** How much further out its feet have to be, m, for what it takes to make it slide or lift, if that comes first. */ pub short: f64 }
/// Something standing on feet, or floating free if it has none. The floor pushes up, never down, and holds sideways only by rubbing. Whatever's left over speeds the thing up.
pub struct Floor<'a> { heft: Heft, feet: &'a [V3], mu: f64, edges: Vec<(V3, V3)>, far: f64, inv: M3 }
impl<'a> Floor<'a> {
    pub fn new(heft: Heft, feet: &'a [V3], mu: f64) -> Floor<'a> { let c = heft.at; Floor { heft, feet, mu, edges: edges(feet), far: feet.iter().map(|p| v3(p.x - c.x, p.y - c.y, 0.0).norm()).sum::<f64>() / feet.len().max(1) as f64, inv: inverse(heft.j) } }
    /// `r` and `m` are all the pushes on it but its weight, and their twist about nought.
    pub fn steady(&self, r: V3, m: V3) -> Steady {
        let mut o = Steady { slides: f64::INFINITY, tips: f64::INFINITY, lifts: f64::INFINITY, short: 0.0 }; if self.feet.is_empty() { return o; } let c = self.heft.at; let w = self.heft.kg * G; if r.z > 0.0 { o.lifts = w / r.z; } let need = slant(r.x, r.y) + (m - c.cross(r)).z.abs() / self.far.max(1e-3) + self.mu * r.z; if need > 0.0 { o.slides = self.mu * w / need; }
        let k = o.slides.min(o.lifts).min(1.0); if self.edges.is_empty() { o.tips = 0.0; o.short = 0.3; } for (q, n) in &self.edges { let over = V3::Z.cross(*n).dot(m - q.cross(r)); let hold = w * (*q - c).dot(*n); o.short = o.short.max((TIPS * k * over.max(0.0) - hold) / w); if hold <= 0.0 { o.tips = 0.0; } else if over > 0.0 { o.tips = o.tips.min(hold / over); } } o
    }
    /// The push back at each foot, then what its stuff feels, which is weight less its own speeding up, and how fast its spin picks up.
    pub fn back(&self, r: V3, m: V3, spin: V3, on: &mut Vec<V3>, w: &mut Vec<f64>) -> (V3, V3) {
        let h = &self.heft; let feet = self.feet; on.clear(); on.resize(feet.len(), V3::ZERO); let c = h.at; let mut all = r; let mut twist = m - c.cross(r); let own = spin.cross(h.j * spin); if feet.is_empty() { return (all * (-1.0 / h.kg), self.inv * (twist - own)); }
        let kg = h.kg * G; all.z -= kg; let up = -all.z;
        if up > 0.0 {
            let mut t = v3(-r.x, -r.y, 0.0); let grip = self.mu * up; if t.norm() > grip { t = t * (grip / t.norm()); } let z = c.z - feet[0].z; share(feet, c.x + (twist.y - z * t.x) / up, c.y - (twist.x + z * t.y) / up, w);
            // What's left of the grip stops it turning on the spot.
            let mean = feet.iter().zip(w.iter()).fold(V3::ZERO, |a, (p, w)| a + *p * *w); let turn = twist.z + ((mean - c).cross(t)).z; let (sum, most) = feet.iter().zip(w.iter()).fold((0.0, 0.0f64), |(a, b), (p, w)| { let d = (*p - mean).norm(); (a + w * d * d, if *w > 1e-9 { b.max(d) } else { b }) }); let k = if sum > 1e-12 { let cap = (grip - t.norm()).max(0.0) / most.max(1e-9); (-turn / sum).clamp(-cap, cap) } else { 0.0 };
            for (i, p) in feet.iter().enumerate() { let f = (v3(t.x, t.y, up) + V3::Z.cross(*p - mean) * k) * w[i]; on[i] = f; all += f; twist += (*p - c).cross(f); } if all.z.abs() < 1e-9 * kg { all.z = 0.0; }
        }
        (v3(0.0, 0.0, -G) - all * (1.0 / h.kg), self.inv * (twist - own))
    }
}

// ---- from a plan to sticks that touch ----
/// What a hold's place on the grid is, for each way of holding it.
struct Seek<'a> { ask: &'a Ask, /** For each pair of thicknesses, the cheap ones and then all of them, the strongest first, and whether the first stick has the heads. */ fixes: Vec<[Vec<(Fix, bool)>; 2]>, lines: [Vec<Line>; 3], spot: Vec<Vec<[u8; 3]>>, floor: Option<f64>, mu: f64, middle: V3, push: Vec<(V3, V3)>, seen: Known<Worth>, firm: f64, /** Every place a stick may run between two spots, and the same as a set. */ places: Vec<([u8; 3], [u8; 3])>, may: Known<()>, /** Lines that may move, one of each pair of twins. */ moves: Vec<(usize, usize)>, clear: Known<bool>, order: Vec<usize>, quick: Quick, looks: usize, solves: usize, /** How likely each size is to be tried: stiffness for the money, added up. */ odds: Vec<f64>, /** The sizes that give most for the money, and whether only those are tried. */ handy: Vec<u8>, brisk: bool, /** Sets of those, and which one it keeps to for now, if any. */ sets: Vec<Vec<u8>>, set: usize, /** How many of its changes only swap sizes, sides, layers and lines. */ calm: f64, /** While it's hot, only this many of the moments are looked at, the ones that were worst before first. */ rough: usize, /** How much of what's left of the lengths it buys counts for nothing, for now. */ soft: f64, /** No more looks than this before it gives up on where it is. */ stop: usize, /** How much harder each kind of thing works than these light sums say, as far as the proof has shown. */ tight: [f64; 7] }
/// Everything about a plan once its sticks are laid down.
struct Laid { puts: Vec<Put>, laps: Vec<Lap>, /** Which stick each hold is on. */ on: Vec<Option<usize>>, feet: Vec<V3>, /** What's wrong with it, in plain counts: holds with nothing at them, loose lumps, sticks through each other or where they can't be. */ bare: usize, /** Feet with nothing over them. */ off: usize, loose: usize, /** What all of that costs the search, $. */ lack: f64, bad: f64, price: f64, /** The same if shops sold just as much as it takes. */ fair: f64, bought: Vec<(usize, Vec<f64>)>, heft: Heft, pick: Vec<u8> }
#[derive(Clone, Copy, Debug, PartialEq)] pub enum By { Strength, Sag, Bows, Screws, Tips, Slides, Folds }
/// How near its limits it is: 1 is all the way.
#[derive(Clone, Copy, Debug)] pub struct Use { pub by: By, pub share: f64, /** Which stick, joint, limit or foot. */ pub what: usize, pub moment: usize }

fn mix(h: &mut u64, x: u64) { *h = (*h ^ x).wrapping_mul(0x100000001b3); *h ^= *h >> 29; }
/// Which two spots a stick runs between, as one number.
fn spots(b: &Bar) -> u64 { let (f, t) = (b.from, b.to); u64::from_le_bytes([f[0], f[1], f[2], t[0], t[1], t[2], 0, 0]) }
/// For keys that are well mixed numbers already.
#[derive(Default)] struct Plain(u64);
impl std::hash::Hasher for Plain { fn finish(&self) -> u64 { self.0 } fn write(&mut self, b: &[u8]) { for x in b { mix(&mut self.0, *x as u64); } } fn write_u64(&mut self, x: u64) { self.0 = x.wrapping_mul(0x9e3779b97f4a7c15); self.0 ^= self.0 >> 32; } }
type Known<T> = HashMap<u64, T, std::hash::BuildHasherDefault<Plain>>;
/// The flat bit two crossing sticks share that a screw may go in, as corners: the two furthest apart first, then with `many` the ones furthest out to each side of those. `a` and `b`: how wide each is. `ea`, `eb`: how far each one's own ends are from where they cross, back and forth. `cos`, `sin`: how the second runs, seen from the first.
fn room(a: f64, b: f64, cos: f64, sin: f64, ea: P, eb: P, f: &Fix, many: bool) -> Option<([P; 4], usize)> {
    let (ha, hb) = (a / 2.0 - f.side, b / 2.0 - f.side); if ha < 0.0 || hb < 0.0 { return None; } let far = |p: P, q: P| slant(p[0] - q[0], p[1] - q[1]);
    if cos.abs() < 1e-6 { let s = sin.signum(); let (x0, x1) = ((-hb).max(ea[0] + f.end), hb.min(ea[1] - f.end)); let (e0, e1) = if s > 0.0 { (eb[0], eb[1]) } else { (-eb[1], -eb[0]) }; let (y0, y1) = ((-ha).max(e0 + f.end), ha.min(e1 - f.end)); if x1 < x0 || y1 < y0 || slant(x1 - x0, y1 - y0) < f.apart { return None; } return Some(([[x0, y0], [x1, y1], [x0, y1], [x1, y0]], if many && x1 - x0 >= f.apart && y1 - y0 >= f.apart { 4 } else { 2 })); }
    // Four corners, and each of four cuts adds one at most.
    let mut l = [[0.0; 2]; 16]; let mut k = 4; for (c, [p, q]) in l.iter_mut().zip([[1.0, 1.0], [-1.0, 1.0], [-1.0, -1.0], [1.0, -1.0]]) { let y = p * ha; *c = [(cos * y - q * hb) / sin, y]; }
    for (n, c) in [([1.0, 0.0], ea[1] - f.end), ([-1.0, 0.0], -ea[0] - f.end), ([cos, sin], eb[1] - f.end), ([-cos, -sin], -eb[0] - f.end)] { let d = |p: P| p[0] * n[0] + p[1] * n[1] - c; let mut o = [[0.0; 2]; 16]; let mut m = 0; for i in 0..k { let (p, q) = (l[i], l[if i + 1 < k { i + 1 } else { 0 }]); let (u, v) = (d(p), d(q)); if u <= 0.0 && m < 16 { o[m] = p; m += 1; } if ((u < 0.0 && v > 0.0) || (u > 0.0 && v < 0.0)) && m < 16 { let t = u / (u - v); o[m] = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; m += 1; } } (l, k) = (o, m); if k == 0 { return None; } } let l = &l[..k];
    let mut best = ([[0.0; 2]; 2], -1.0); for i in 0..l.len() { for j in 0..i { let d = far(l[i], l[j]); if d > best.1 + 1e-9 { best = ([l[j], l[i]], d); } } } if best.1 < f.apart { return None; } let [p, q] = best.0; let mut o = [p, q, p, q]; let mut n = 2;
    if many { for side in [1.0, -1.0] { let out = |r: &P| side * ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); if let Some(r) = l.iter().max_by(|a, b| out(a).total_cmp(&out(b))) { if out(r) > 0.0 && o[..n].iter().all(|k| far(*k, *r) >= f.apart) { o[n] = *r; n += 1; } } } } Some((o, n))
}
impl<'a> Seek<'a> {
    fn new(ask: &'a Ask) -> Seek<'a> {
        let mut l: [Vec<Line>; 3] = Default::default(); let feet: Vec<(usize, P, P, f64)> = ask.holds.iter().enumerate().filter_map(|(i, h)| if let Kind::Foot { x, y, mu, .. } = h.kind { Some((i, x, y, mu)) } else { None }).collect(); let floor = feet.first().map(|f| ask.holds[f.0].at.z); let mu = feet.iter().map(|f| f.3).fold(f64::INFINITY, f64::min);
        fn add(l: &mut Vec<Line>, at: f64, lo: f64, hi: f64, way: f64) -> u8 { if let Some(i) = l.iter().position(|x| x.way == way && (x.at - at).abs() < 1e-4 && (x.lo - lo).abs() < 1e-4 && (x.hi - hi).abs() < 1e-4) { return i as u8; } l.push(Line { at, lo, hi, from: [lo, hi], way, twin: 0, rise: 1.0 }); l.len() as u8 - 1 }
        if let Some(z) = floor { add(&mut l[2], z, z, z, 1.0); }
        let spot = ask.holds.iter().map(|h| match &h.kind {
            Kind::Pad(p) => p.iter().map(|p| { let n = p.axis(); std::array::from_fn(|a| { if a == n { let x = p.at.at(a); add(&mut l[a], x, x, x, if p.sits == Sits::Middle { 0.0 } else { -p.out.at(a).signum() }) } else { let (lo, hi) = p.line.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(lo, hi), c| (lo.min(c.at(a)), hi.max(c.at(a)))); let x = p.at.at(a) + (lo + hi) / 2.0; add(&mut l[a], x, x, x, 0.0) } }) }).collect(),
            Kind::Foot { x, y, .. } => vec![[add(&mut l[0], (x[0] + x[1]) / 2.0, x[0], x[1], 0.0), add(&mut l[1], (y[0] + y[1]) / 2.0, y[0], y[1], 0.0), 0]], Kind::Hand => vec![] }).collect::<Vec<Vec<[u8; 3]>>>();
        // One more line that can go anywhere in the widest gap, for a rail or a brace half way.
        for a in 0..3 { let mut s: Vec<f64> = l[a].iter().map(|x| x.at).collect(); s.sort_by(f64::total_cmp); if let Some((g, x)) = s.windows(2).map(|w| (w[1] - w[0], w[0])).max_by(|p, q| p.0.total_cmp(&q.0)) { let over = ask.mirror.is_some_and(|m| m.0 == a && x < m.1 && x + g > m.1); if g > 0.12 && !over { add(&mut l[a], x + g / 2.0, x + 0.03, x + g - 0.03, 0.0); } } }
        // Lines that may move go anywhere there's room, but not past the mirror.
        for a in 0..3 { let (lo, hi) = (ask.lo.at(a), ask.hi.at(a)); for x in &mut l[a] { if x.hi > x.lo + 1e-6 { (x.lo, x.hi) = match ask.mirror { Some((m, c)) if m == a => if x.at > c { (c, hi) } else { (lo, c) }, _ => (lo, hi) }; } } }
        // Every line has a twin on the other side.
        if let Some((a, c)) = ask.mirror { for i in 0..l[a].len() { let x = l[a][i]; let j = add(&mut l[a], 2.0 * c - x.at, 2.0 * c - x.hi, 2.0 * c - x.lo, if x.way == 0.0 { 0.0 } else { -x.way }) as usize; l[a][i].twin = j; l[a][j].twin = i; if j > i { l[a][j].rise = -1.0; l[a][j].from = [2.0 * c - x.from[1], 2.0 * c - x.from[0]]; } } }
        let middle = feet.iter().fold(V3::ZERO, |s, f| s + v3((f.1[0] + f.1[1]) / 2.0, (f.2[0] + f.2[1]) / 2.0, 0.0)) * (1.0 / feet.len().max(1) as f64);
        let push = ask.moments.iter().map(|q| q.on.iter().fold((V3::ZERO, V3::ZERO), |(r, m), (h, f, t)| (r + *f, m + ask.holds[*h].at.cross(*f) + *t))).collect();
        let good = |f: &Fix| f.shear * f.pull / (f.shear + f.pull).max(1e-9); let kinds = ask.fix.len(); let fixes = (0..kinds * kinds).map(|x| { let (a, b) = (x / kinds, x % kinds); let mut l: Vec<(Fix, bool)> = ask.fix[a][b].iter().map(|f| (*f, true)).chain(ask.fix[b][a].iter().map(|f| (*f, false))).collect(); l.sort_by(|p, q| good(&q.0).total_cmp(&good(&p.0)).then(p.0.cost.total_cmp(&q.0.cost))); let low = l.iter().map(|f| f.0.cost).fold(f64::INFINITY, f64::min); [l.iter().filter(|f| f.0.cost < CHEAP * low).copied().collect(), l] }).collect();
        let mut s = Seek { ask, fixes, lines: l, spot, floor, mu: if mu.is_finite() { mu } else { 0.0 }, middle, push, seen: Known::default(), firm: 0.0, places: vec![], may: Known::default(), moves: vec![], clear: Known::default(), order: (0..ask.moments.len()).collect(), quick: Quick::default(), looks: 0, solves: 0, odds: vec![], handy: vec![], brisk: false, sets: vec![], set: usize::MAX, calm: 0.0, rough: usize::MAX, soft: 0.0, stop: usize::MAX, tight: [1.0; 7] }; let worth: Vec<f64> = ask.sold.iter().map(|k| (k.w * k.t) / (k.price / k.long + ask.gram * ask.stuff.rho * k.w * k.t).max(1e-9)).map(|x| x * x).collect();
        // A size that gives twice as much for the money is tried four times as often, but every size gets a go.
        let all: f64 = worth.iter().sum(); let mut up = 0.0; s.odds = worth.iter().map(|x| { up += 0.8 * x / all + 0.2 / worth.len() as f64; up }).collect(); let mut k: Vec<u8> = (0..worth.len() as u8).collect(); k.sort_by(|a, b| worth[*b as usize].total_cmp(&worth[*a as usize])); let mut base: Vec<u8> = k[..SETS.min(k.len())].to_vec(); let takes = |h: &Hold, i: u8| match &h.kind { Kind::Pad(p) => p.iter().any(|p| p.takes(&ask.sold[i as usize])), _ => true }; let price = |i: u8| ask.sold[i as usize].price;
        for h in &ask.holds { let low = k.iter().filter(|&&i| takes(h, i)).map(|&i| price(i)).fold(f64::INFINITY, f64::min); let near = |i: u8| takes(h, i) && price(i) <= DEAR * low; if !base.iter().any(|&i| near(i)) { if let Some(&i) = k.iter().find(|&&i| near(i)) { base.push(i); } } }
        // Only sets that can hold everything are worth a start, if there are any.
        for i in 0..base.len() { s.sets.push(vec![base[i]]); for j in 0..i { s.sets.push(vec![base[j], base[i]]); } } let whole: Vec<Vec<u8>> = s.sets.iter().filter(|t| ask.holds.iter().all(|h| t.iter().any(|&i| takes(h, i)))).cloned().collect(); if !whole.is_empty() { s.sets = whole; } k.truncate(HANDY); for i in base { if !k.contains(&i) { k.push(i); } } s.handy = k; if s.lines.iter().all(|l| l.len() <= LINES) { s.places = s.places(); } s.may = s.places.iter().map(|(a, b)| (spots(&Bar { from: *a, to: *b, sold: 0, wide: false, grip: 0 }), ())).collect(); s.moves = (0..3).flat_map(|a| (0..s.lines[a].len()).map(move |i| (a, i))).filter(|&(a, i)| s.lines[a][i].hi > s.lines[a][i].lo + 1e-6 && s.one(a, i) == i).collect(); s
    }
    /// Every place a stick could run between two spots on the grid without its middle going where nothing may be, one of each pair of twins.
    fn places(&self) -> Vec<([u8; 3], [u8; 3])> {
        let thin = self.ask.sold.iter().map(|s| s.t).fold(f64::INFINITY, f64::min) / 2.0; let n: [u8; 3] = std::array::from_fn(|a| self.lines[a].len() as u8); let mut o = vec![]; let all: Vec<[u8; 3]> = (0..n[0]).flat_map(|x| (0..n[1]).flat_map(move |y| (0..n[2]).map(move |z| [x, y, z]))).collect();
        for (i, a) in all.iter().enumerate() { for b in &all[i + 1..] {
            let k = Bar { from: *a, to: *b, sold: 0, wide: false, grip: 0 }; if k.runs().is_none() { continue; } let k = k.tidy(); if self.twin(&k).is_some_and(|t| (t.from, t.to) < (k.from, k.to)) { continue; }
            // Lines that may move are tried at both ends and in the middle.
            let clear = |t: usize| { let spot = |q: &[u8; 3]| V3::from(&std::array::from_fn::<f64, 3, _>(|a| { let l = &self.lines[a][q[a] as usize]; [l.at, l.lo, l.hi][t / 3usize.pow(a as u32) % 3] + if k.from[a] == k.to[a] { l.way * thin } else { 0.0 } })); let (p, q) = (spot(&k.from), spot(&k.to)); let long = (q - p).norm(); if long < 0.01 { return false; } let d = (q - p) * (1.0 / long); let u = d.side(); let line = Block { at: (p + q) * 0.5, way: [d, u, d.cross(u)], half: [(long / 2.0 - 0.03).max(1e-3), 1e-3, 1e-3] }; !self.ask.keep.iter().any(|k| k.hits(&line, 0.0)) };
            if !(0..27).any(clear) { continue; }
            o.push((k.from, k.to)); } } o
    }
    fn twin(&self, b: &Bar) -> Option<Bar> { let (m, _) = self.ask.mirror?; let mut t = *b; let l = &self.lines[m]; t.from[m] = l[b.from[m] as usize].twin as u8; t.to[m] = l[b.to[m] as usize].twin as u8; let t = t.tidy(); if t == *b { None } else { Some(t) } }
    /// How thick a stick is along an axis it has a flat face to, and how wide it is in the plane if it's a slant.
    fn thick(&self, b: &Bar, d: usize, a: usize) -> usize { if d < 3 { (((d + 1) % 3 == a) != b.wide) as usize } else { !b.wide as usize } }
    fn puts(&self, p: &Plan) -> Option<Vec<Put>> {
        struct One { b: Bar, d: usize, n: usize, a: [f64; 3], z: [f64; 3], sec: Sold }
        let mut all: Vec<One> = Vec::with_capacity(p.bars.len() * 2); for b in &p.bars { for b in [Some(*b), self.twin(b)].into_iter().flatten() { let (d, n) = b.runs()?; all.push(One { d, n, a: std::array::from_fn(|k| p.lines[k][b.from[k] as usize]), z: std::array::from_fn(|k| p.lines[k][b.to[k] as usize]), sec: self.ask.sold[b.sold as usize], b }); } } let m = all.len(); if m > 60 { return None; }
        // Always in the same order, whichever went in first: straight ones, then slants.
        all.sort_by_key(|o| (o.d, o.b.from, o.b.to, o.b.sold, o.b.wide, o.b.grip));
        let flat = |o: &One, a: usize| if o.d < 3 { a != o.d } else { a == o.n }; let (mut lo, mut hi) = ([[0.0; 3]; 64], [[0.0; 3]; 64]);
        for a in 0..3 {
            // Which ones cross on a line, seen square to it.
            let (u, v) = ((a + 1) % 3, (a + 2) % 3); let mut near = [0u64; 64]; for i in 0..m { if !flat(&all[i], a) { continue; } for j in i + 1..m { let (p, q) = (&all[i], &all[j]); if !flat(q, a) || p.b.from[a] != q.b.from[a] { continue; } let (e, f) = ([p.z[u] - p.a[u], p.z[v] - p.a[v]], [q.z[u] - q.a[u], q.z[v] - q.a[v]]); let x = e[0] * f[1] - e[1] * f[0]; let (le, lf) = (slant(e[0], e[1]), slant(f[0], f[1])); if x.abs() < 0.15 * le * lf { continue; } let g = [q.a[u] - p.a[u], q.a[v] - p.a[v]]; let (s, t) = ((g[0] * f[1] - g[1] * f[0]) / x, (g[0] * e[1] - g[1] * e[0]) / x); let slack = if p.d < 3 && q.d < 3 { 1e-3 } else { 0.03 }; let (cs, ct) = (slack / le, slack / lf); if s > -cs && s < 1.0 + cs && t > -ct && t < 1.0 + ct { near[i] |= 1 << j; near[j] |= 1 << i; } } }
            // The ones a hold leans on lie against its face. Whatever crosses them lies on their backs, and so on.
            let mut layer = [2u8; 64]; let mut held = 0u64; for (h, s) in self.spot.iter().enumerate() { let k = p.pick[h] as usize; let Kind::Pad(l) = &self.ask.holds[h].kind else { continue }; if l[k].axis() != a { continue; } let s = &s[k]; for (i, o) in all.iter().enumerate() { if flat(o, a) && o.b.from[a] == s[a] && if o.d < 3 { let c = 3 - a - o.d; let x = p.lines[o.d][s[o.d] as usize]; o.b.from[c] == s[c] && x > o.a[o.d].min(o.z[o.d]) - 1e-6 && x < o.a[o.d].max(o.z[o.d]) + 1e-6 } else { [o.b.from, o.b.to].iter().any(|e| e[u] == s[u] && e[v] == s[v]) } { layer[i] = 0; held |= 1 << i; } } }
            let bit = |set: &[u32; 3], l: usize| { let t = self.lines[a][l].twin; let l = if self.ask.mirror.is_some_and(|m| m.0 == a) { l.min(t) } else { l }; set[a] >> l & 1 == 1 }; let (mut todo, mut many) = ([0; 64], 0); for i in 0..m { if layer[i] == 0 { todo[many] = i; many += 1; } }
            // The rest go by which way they run: `flip` says which way is first on a line. A slant lies on the other side of whatever it crosses.
            let (mut next, mut k) = (0, 0); loop { while k < many { let i = todo[k]; k += 1; let mut l = near[i]; while l != 0 { let j = l.trailing_zeros() as usize; l &= l - 1; if layer[j] == 2 { layer[j] = 1 - layer[i]; todo[many] = j; many += 1; } } } while next < m && (layer[next] != 2 || !flat(&all[next], a)) { next += 1; } if next == m { break; } let o = &all[next]; layer[next] = (bit(&p.flip, o.b.from[a] as usize) != (o.d == v)) as u8; todo[many] = next; many += 1; }
            // Where the two layers meet on each line.
            let mut meet = [[0.0f64; 2]; LINES]; for (i, o) in all.iter().enumerate() { if flat(o, a) && layer[i] == 0 && near[i] != 0 { let t = [o.sec.w, o.sec.t][self.thick(&o.b, o.d, a)]; let c = &mut meet[o.b.from[a] as usize][(held >> i & 1) as usize]; *c = c.max(t); } }
            for (i, o) in all.iter().enumerate() { if !flat(o, a) { continue; } let c = o.b.from[a] as usize; let line = &self.lines[a][c]; let x = p.lines[a][c]; let t = [o.sec.w, o.sec.t][self.thick(&o.b, o.d, a)]; let first = if meet[c][1] > 0.0 { meet[c][1] } else { meet[c][0] }; let (w, face) = if line.way == 0.0 { (if bit(&p.side, c) { -line.rise } else { line.rise }, first / 2.0) } else { (line.way, first) };
                let (g, e) = if line.way == 0.0 && (near[i] == 0 || held >> i & 1 == 1) { (-t / 2.0, t / 2.0) } else if near[i] == 0 { (0.0, t) } else if layer[i] == 0 { (face - t, face) } else { (face, face + t) }; if w > 0.0 { lo[i][a] = x + g; hi[i][a] = x + e; } else { lo[i][a] = x - e; hi[i][a] = x - g; } }
        }
        let mut out: Vec<Put> = Vec::with_capacity(m);
        for slant in [false, true] { for (i, o) in all.iter().enumerate() { if (o.d == 3) != slant { continue; } let (lo, hi) = (lo[i], hi[i]); let is: [bool; 3] = std::array::from_fn(|a| flat(o, a)); let tid = std::array::from_fn(|a| if is[a] { o.sec.kind[self.thick(&o.b, o.d, a)] } else { 0 });
            let end = |q: &[u8; 3]| { let mut e: [f64; 3] = std::array::from_fn(|a| if is[a] { (lo[a] + hi[a]) / 2.0 } else { p.lines[a][q[a] as usize] });
                // A slant is aimed at the middle of whatever it meets there.
                if slant { let n = o.n; for w in out.iter().filter(|w| w.d < 3 && w.d != n && w.line[n] == o.b.from[n]) { let v = 3 - n - w.d; if w.line[v] == q[v] { let x = p.lines[w.d][q[w.d] as usize]; let g = (x - w.from.at(w.d)) * w.dir.at(w.d); if g > -1e-9 && g < w.long + 1e-9 { e[v] = (w.lo[v] + w.hi[v]) / 2.0; } } } } V3::from(&e) };
            let (from, to) = (end(&o.b.from), end(&o.b.to)); let long = (to - from).norm(); if long < 1e-3 { return None; } let w = if slant { [o.sec.w, o.sec.t][1 - self.thick(&o.b, 3, o.n)] } else { 0.0 };
            out.push(Put { sold: o.b.sold as usize, dir: (to - from) * (1.0 / long), from, long, s: [f64::INFINITY, f64::NEG_INFINITY], d: o.d, n: o.n, grip: o.b.grip, lo, hi, flat: is, line: o.b.from, tid, w }); } }
        Some(out)
    }
    /// How far a stick could go either way before an end leaves the room there is.
    fn ends(&self, p: &Put) -> P { let mut e = [-1e9, 1e9]; let s = p.sides(); for a in 0..3 { let d = p.dir.at(a); if d.abs() < 1e-6 { continue; } let r: f64 = s.iter().map(|(v, h)| v.at(a).abs() * h).sum(); let low = if a == 2 { self.floor.unwrap_or(-1e9).max(self.ask.lo.z) } else { self.ask.lo.at(a) }; let (lo, hi) = (low + r - p.from.at(a), self.ask.hi.at(a) - r - p.from.at(a)); let (u, v) = if d > 0.0 { (lo / d, hi / d) } else { (hi / d, lo / d) }; e[0] = f64::max(e[0], u); e[1] = f64::min(e[1], v); } e }
    /// Lays a plan's sticks down: which one holds what, where they cross and with which screws, how long each has to be, where the feet stand and what it all costs. Nothing if they can't lie like that, or as soon as it's plain that it comes to more than `most` with its faults, or to more than `cheap` without them.
    fn lay(&self, p: &Plan, most: f64, cheap: f64) -> Option<Laid> {
        let mut puts = self.puts(p)?; let n = puts.len(); let ask = self.ask; let mut on = vec![None; ask.holds.len()]; let mut price = 0.0; let (mut bare, mut off) = (0, 0); let grow = |q: &mut Put, a: f64, b: f64| { q.s[0] = q.s[0].min(a); q.s[1] = q.s[1].max(b); };
        // Holds first: a stick whose face is where the hold wants stuff.
        for (h, hold) in ask.holds.iter().enumerate() { if let Kind::Pad(pads) = &hold.kind { let pad = &pads[p.pick[h] as usize]; let a = pad.axis(); let x = pad.at.at(a); let up = pad.out.at(a) > 0.0; let mut best: Option<(usize, f64, P)> = None;
            for (i, q) in puts.iter().enumerate() { if !q.flat[a] { continue; } if !(if up { pad.suits(q.lo[a] - x, q.hi[a] - x, TOUCH) } else { pad.suits(x - q.hi[a], x - q.lo[a], TOUCH) }) { continue; } let cost = pad.cost[q.tid[a]]; if !cost.is_finite() || best.is_some_and(|b| b.1 <= cost) { continue; }
                let (c, w) = q.across(a); let (o, s) = ((pad.at - q.from).dot(c), (pad.at - q.from).dot(q.dir)); if s < -0.04 || s > q.long + 0.04 { continue; } let (mut e, mut fits) = ([0.0f64, 0.0f64], true); for v in &pad.line { if (o + v.dot(c)).abs() > w / 2.0 + TOUCH { fits = false; break; } let x = v.dot(q.dir); e = [e[0].min(x), e[1].max(x)]; } for (v, _) in &pad.holes { let x = v.dot(q.dir); e = [e[0].min(x - pad.past), e[1].max(x + pad.past)]; } if fits { best = Some((i, cost, [s + e[0], s + e[1]])); } }
            match best { Some((i, c, e)) => { on[h] = Some(i); price += c; grow(&mut puts[i], e[0], e[1]); } None => bare += 1 } } }
        // Feet: as far out as the sticks on the floor reach.
        if let Some(z) = self.floor { for (h, hold) in ask.holds.iter().enumerate() { if let Kind::Foot { x, y, r, .. } = hold.kind { let mut best: Option<(usize, f64, f64)> = None; for (i, q) in puts.iter().enumerate() { if let Some((_, s, far)) = self.foot(q, z, [x, y], r, [0.0, q.long]) { if best.is_none_or(|b| far > b.2 + 1e-9) { best = Some((i, s, far)); } } } match best { Some((i, s, _)) => { on[h] = Some(i); let e = if puts[i].d == 2 { 0.0 } else { r }; grow(&mut puts[i], s - e, s + e); } None => off += 1 } } } }
        // Most plans lack something. There's no need to look any further at those.
        let lack = |loose: usize| BARE * bare as f64 + NO_FOOT * off as f64 + LOOSE * loose as f64; let dear = |lack: f64, price: f64| lack > 0.0 && price + HALF + self.firm + lack > most; if dear(lack(0), price) { return None; }
        // Where sticks lie flat on each other.
        let mut laps: Vec<Lap> = Vec::with_capacity(2 * n); for i in 0..n { for j in i + 1..n { let (p, q) = (&puts[i], &puts[j]); for a in 0..3 { if !p.flat[a] || !q.flat[a] || p.line[a] != q.line[a] { continue; } let up = (q.lo[a] - p.hi[a]).abs() < TOUCH; if !up && (p.lo[a] - q.hi[a]).abs() >= TOUCH { continue; }
            let ax = V3::axis(a); let sin = p.dir.cross(q.dir).dot(ax); if sin.abs() < 0.2 { continue; } let cos = p.dir.dot(q.dir); let d = q.from - p.from; let (s, u) = (d.cross(q.dir).dot(ax) / sin, d.cross(p.dir).dot(ax) / sin); let (wp, wq) = (p.across(a).1, q.across(a).1); let (mp, mq) = (wq / 2.0 / sin.abs() + 1e-3, wp / 2.0 / sin.abs() + 1e-3); if s < -mp || s > p.long + mp || u < -mq || u > q.long + mq { continue; }
            let mut at = p.at(s); let z = if up { p.hi[a] } else { p.lo[a] }; at = at - ax * at.at(a) + ax * z; laps.push(Lap { i, j, n: a, s, u, cos, sin, at, into: if up { 1.0 } else { -1.0 }, fix: Fix { shear: 0.0, pull: 0.0, ks: 0.0, kp: 0.0, end: 0.0, side: 0.0, apart: 0.0, cost: 0.0, long: 1.0, id: 0 }, first: true, spots: [[0.0; 2]; 4], count: 0 }); } } }
        fn root(up: &mut [usize], mut i: usize) -> usize { while up[i] != i { up[i] = up[up[i]]; i = up[i]; } i } let lumps = |laps: &[Lap]| { let mut up: [usize; 64] = std::array::from_fn(|i| i); for l in laps { let (a, b) = (root(&mut up, l.i), root(&mut up, l.j)); up[a] = b; } (0..n).filter(|&i| root(&mut up, i) == i).count().max(1) - 1 }; if dear(lack(lumps(&laps)), price) { return None; }
        let half = |w: f64, own: f64, l: &Lap| (w / 2.0 + own / 2.0 * l.cos.abs()) / l.sin.abs(); let caps: Vec<P> = puts.iter().map(|q| self.ends(q)).collect(); let within = |a: f64, b: f64, c: P| (a.max(c[0]), b.min(c[1])); for l in &laps { let (wi, wj) = (puts[l.i].across(l.n).1, puts[l.j].across(l.n).1); let (a, b) = (half(wj, wi, l), half(wi, wj, l)); let (p, q) = (within(l.s - a, l.s + a, caps[l.i]), within(l.u - b, l.u + b, caps[l.j])); grow(&mut puts[l.i], p.0, p.1); grow(&mut puts[l.j], q.0, q.1); }
        // Room for two screws: longer ends where it takes them, as far as there's space.
        for l in &mut laps { let (p, q) = (puts[l.i], puts[l.j]); let ((pc, wp), (_, wq)) = (p.across(l.n), q.across(l.n)); let (hp, hq) = (half(wq, wp, l), half(wp, wq, l)); let (ti, tj) = (p.tid[l.n], q.tid[l.n]); let (many, stout) = ((p.grip | q.grip) & 1 == 1, (p.grip | q.grip) & 2 == 2); let turned = p.dir.cross(pc).dot(V3::axis(l.n)) < 0.0; let sin = if turned { -l.sin } else { l.sin };
            // `more` goes on both ends, in steps of 2 mm: none if that's enough, or else the least that lets in as many screws as the most would.
            let mut best: Option<(usize, Fix, bool, ([P; 4], usize), P, P)> = None; let full = if many { 4 } else { 2 }; let [cheap, all] = &self.fixes[ti * ask.fix.len() + tj]; for list in if stout { [all, all] } else { [cheap, all] } { if best.as_ref().is_some_and(|b| b.3.1 >= 2) { break; } for (f, first) in list { let first = *first; if stout && best.as_ref().is_some_and(|b| b.3.1 == full) { break; }
                let end = |s: P, c: P, at: f64, h: f64| [s[0].min((at - h).max(c[0])) - at, s[1].max((at + h).min(c[1])) - at]; let lies = |s: P, at: f64, h: f64, e: P| [if s[0] < at - h - 0.03 { s[0] - at } else { e[0] }, if s[1] > at + h + 0.03 { s[1] - at } else { e[1] }];
                let at = |k: usize| { let x = k as f64 * 0.002; let (ep, eq) = (lies(p.s, l.s, hp, end(p.s, caps[l.i], l.s, hp + x)), lies(q.s, l.u, hq, end(q.s, caps[l.j], l.u, hq + x))); room(wp, wq, l.cos, sin, ep, eq, f, many).map(|z| (z, ep, eq)) }; let count = |h: &Option<(([P; 4], usize), P, P)>| h.as_ref().map_or(0, |h| h.0.1);
                let mut k = 0; let mut hit = at(0); if count(&hit) < full { let cap = if many || stout { 30 } else { best.as_ref().map_or(30, |b| b.0) }; if cap > 0 { let last = at(cap); let most = count(&last); if most > count(&hit) { let mut low = 0; k = cap; hit = last; while k - low > 1 { let m = (k + low) / 2; let h = at(m); if count(&h) >= most { k = m; hit = h; } else { low = m; } } } } }
                if let Some((z, ep, eq)) = hit { if best.as_ref().is_none_or(|b| z.1 > b.3.1 || (z.1 == b.3.1 && k < b.0 && !stout)) { best = Some((k, *f, first, z, ep, eq)); } } } }
            if let Some((_, f, first, z, ep, eq)) = best { l.fix = f; l.first = first; l.count = z.1; l.spots = z.0; let m = if first { 1.0 } else { -1.0 }; l.into *= m; let (a, b) = (l.s, l.u); grow(&mut puts[l.i], a + ep[0], a + ep[1]); grow(&mut puts[l.j], b + eq[0], b + eq[1]); price += l.count as f64 * f.cost; } }
        laps.retain(|l| l.count > 0);
        // Whole millimetres, so somebody can mark them.
        for (q, c) in puts.iter_mut().zip(&caps) { if q.s[1] < q.s[0] { q.s = [0.0, q.long]; } let l = (q.long() * 1000.0 - 1e-6).ceil() / 1000.0; let a = (q.s[0] - (l - q.long()) / 2.0).max(c[0]).min((c[1] - l).max(c[0])); q.s = [a, a + l]; }
        let mut feet = Vec::with_capacity(4); if let Some(z) = self.floor { for (h, hold) in ask.holds.iter().enumerate() { if let (Kind::Foot { x, y, r, .. }, Some(i)) = (&hold.kind, on[h]) { let q = &puts[i]; feet.push(self.foot(q, z, [*x, *y], *r, [q.s[0] + r, q.s[1] - r]).map_or(q.mid(), |f| f.0)); } } }
        let loose = lumps(&laps); let blocks: Vec<Block> = puts.iter().map(|q| q.block()).collect(); let mut bad = 0.0;
        // Whole lengths, the longest pieces first, with a saw cut between two.
        let mut rest = 0.0; let mut l: Vec<(usize, f64)> = puts.iter().map(|q| (q.sold, q.long())).collect(); l.sort_by(|a, b| a.0.cmp(&b.0).then(b.1.total_cmp(&a.1))); /* Each length: which size, how much of it is used, in how many pieces. Then which of them each piece comes out of. */ let (mut lots, mut many, mut from) = ([(0usize, 0.0f64, 0.0f64); 64], 0, [0usize; 64]); for (i, &(k, x)) in l.iter().enumerate() { let s = &ask.sold[k]; rest -= s.price * x / s.long; if x > s.long + 1e-9 { bad += 1.0 + x / s.long; } let at = lots[..many].iter().position(|b| b.0 == k && b.1 + b.2 * ask.kerf + x <= s.long + 1e-9).unwrap_or_else(|| { price += s.price; rest += s.price; lots[many] = (k, 0.0, 0.0); many += 1; many - 1 }); lots[at].1 += x; lots[at].2 += 1.0; from[i] = at; if x < s.long - 1e-9 { price += s.cut; } }
        let heft = Heft::of(blocks.iter().map(|b| (*b, ask.stuff.rho))); price += heft.kg * ask.gram; let fair = price - rest; if dear(lack(loose), price + self.soft * (fair - price)) || price + self.soft * (fair - price) > most || price > cheap { return None; }
        // Clear of itself and inside the room there is.
        let reach: Vec<[f64; 3]> = blocks.iter().map(|b| [0, 1, 2].map(|a| b.reach(V3::axis(a)))).collect(); for i in 0..n { for j in i + 1..n { if (0..3).any(|a| (blocks[i].at.at(a) - blocks[j].at.at(a)).abs() > reach[i][a] + reach[j][a] - 2e-4) { continue; } let d = blocks[i].bites(&blocks[j]); if d > 2e-4 { bad += 0.5 + (d / 0.02).min(1.0); } } for a in 0..3 { let r = reach[i][a]; let c = blocks[i].at.at(a); if c - r < ask.lo.at(a) - 1e-4 || c + r > ask.hi.at(a) + 1e-4 { bad += 1.0; } } }
        // No other stick where a head, a nut or a spanner goes.
        for (h, hold) in ask.holds.iter().enumerate() { if let (Kind::Pad(pads), Some(i)) = (&hold.kind, on[h]) { let pad = &pads[p.pick[h] as usize]; for r in &pad.room { let r = pad.clear(r, &blocks[i]); for (j, b) in blocks.iter().enumerate() { if j != i { let d = r.bites(b); if d > 2e-4 { bad += 0.5 + (d / 0.02).min(1.0); } } } } } }
        let mut bought: Vec<(usize, Vec<f64>)> = lots[..many].iter().map(|b| (b.0, Vec::with_capacity(b.2 as usize))).collect(); for (i, (_, x)) in l.iter().enumerate() { bought[from[i]].1.push(*x); }
        Some(Laid { puts, laps, on, feet, lack: lack(loose), bare, off, loose, bad, price, fair, bought, heft, pick: p.pick.clone() })
    }
    /// Where a foot can stand under this stick, how far along that is, and how far out.
    fn foot(&self, q: &Put, z: f64, [x, y]: [P; 2], r: f64, s: P) -> Option<(V3, f64, f64)> { let out = v3((x[0] + x[1]) / 2.0, (y[0] + y[1]) / 2.0, 0.0) - self.middle;
        // An upright stands on its own end, as far out on it as the foot may be.
        if q.d == 2 { let up = q.dir.z > 0.0; let low = if up { q.from.z } else { q.from.z - q.long }; if (low - z).abs() > TOUCH { return None; } let p: [Option<f64>; 2] = std::array::from_fn(|a| { let e = r.min((q.hi[a] - q.lo[a]) / 2.0); let v = [x, y][a]; let (lo, hi) = ((q.lo[a] + e).max(v[0]), (q.hi[a] - e).min(v[1])); if lo > hi + 1e-9 { None } else if out.at(a) >= 0.0 { Some(hi) } else { Some(lo) } }); let p = v3(p[0]?, p[1]?, z); return Some((p, if up { 0.0 } else { q.long }, (p - self.middle).dot(out.unit()))); }
        if q.d > 1 || (q.lo[2] - z).abs() > TOUCH { return None; } let (a, o) = (q.d, 1 - q.d); let (ra, ro) = if a == 0 { (x, y) } else { (y, x) }; let e = r.min((q.hi[o] - q.lo[o]) / 2.0); let (lo, hi) = ((q.lo[o] + e).max(ro[0]), (q.hi[o] - e).min(ro[1])); if lo > hi + 1e-9 { return None; }
        let c = q.from.at(a); let sg = q.dir.at(a); let (p, w) = (c + s[0] * sg, c + s[1] * sg); let (l, h) = (p.min(w).max(ra[0]), p.max(w).min(ra[1])); if l > h + 1e-9 { return None; } let u = if out.at(a) >= 0.0 { h } else { l }; let v = if out.at(o) >= 0.0 { hi.max(lo) } else { lo.min(hi) }; let p = if a == 0 { v3(u, v, z) } else { v3(v, u, z) }; Some((p, (u - c) * sg, (p - self.middle).dot(out.unit()))) }
}

// ---- how hard it works ----
/// How near two straight bits come to each other.
fn apart(p: [V3; 2], q: [V3; 2]) -> f64 { let (d, e, r) = (p[1] - p[0], q[1] - q[0], p[0] - q[0]); let (a, b, c, f, g) = (d.dot(d), d.dot(e), e.dot(e), d.dot(r), e.dot(r)); let x = a * c - b * b; let mut s = if x > 1e-12 * a * c { ((b * g - c * f) / x).clamp(0.0, 1.0) } else { 0.0 }; let mut t = if c > 0.0 { (b * s + g) / c } else { 0.0 }; if !(0.0..=1.0).contains(&t) { t = t.clamp(0.0, 1.0); s = if a > 0.0 { ((b * t - f) / a).clamp(0.0, 1.0) } else { 0.0 }; } (p[0] + d * s - q[0] - e * t).norm() }
impl Seek<'_> {
    /// How many screws run into a hole, or into the screws of another joint. A screw is taken to go right through both its sticks.
    fn crowded(&self, l: &Laid) -> f64 {
        let mut o = 0.0; let line = |q: &Lap, s: &P| { let p = &l.puts[q.i]; let at = q.at + p.dir * s[0] + p.across(q.n).0 * s[1]; let ax = V3::axis(q.n); let t = |k: usize| l.puts[k].hi[q.n] - l.puts[k].lo[q.n]; let mid = |k: usize| (l.puts[k].hi[q.n] + l.puts[k].lo[q.n]) / 2.0; let up = if mid(q.j) > mid(q.i) { 1.0 } else { -1.0 }; [at - ax * (up * t(q.i)), at + ax * (up * t(q.j))] };
        for (h, hold) in self.ask.holds.iter().enumerate() { if let (Kind::Pad(p), Some(i)) = (&hold.kind, l.on[h]) { let p = &p[l.pick[h] as usize]; for (c, d) in &p.holes { let c = p.at + *c; let hole = [c + p.out * p.deep[1], c - p.out * p.deep[1]]; for q in l.laps.iter().filter(|q| q.i == i || q.j == i) { for s in &q.spots[..q.count] { if apart(hole, line(q, s)) < d / 2.0 + q.fix.side { o += 0.5; } } } } } }
        for (a, q) in l.laps.iter().enumerate() { for r in &l.laps[a + 1..] { if q.i != r.i && q.i != r.j && q.j != r.i && q.j != r.j { continue; } if (q.at - r.at).norm() > 0.3 { continue; } for s in &q.spots[..q.count] { for t in &r.spots[..r.count] { if apart(line(q, s), line(r, t)) < q.fix.side.min(r.fix.side) { o += 0.5; } } } } } o
    }
    fn blocked(&mut self, b: &Block) -> bool { if self.ask.keep.is_empty() { return false; } let mut h = 0xcbf29ce484222325; for v in [b.at, b.way[0], v3(b.half[0], b.half[1], b.half[2])] { for a in 0..3 { mix(&mut h, (v.at(a) * 1e6).round() as i64 as u64); } } if let Some(x) = self.clear.get(&h) { return *x; } let x = self.ask.keep.iter().any(|k| k.hits(b, 2e-4)); self.clear.insert(h, x); x }
    /// How near it is to going over, and to creeping along. A push grows from nothing: once the thing slides or lifts, it can't be pushed over any more.
    fn stands(b: Steady, always: bool) -> P { [TIPS * b.slides.min(b.lifts).min(1.0) / b.tips.max(1e-3), if always { 1.0 / b.slides.max(1e-3) } else { 0.0 }] }
    /// Solves it as sticks and screws, floating free with every push on it, and says what's nearest its limit. With it, how far past their limits all of them are together: it stops as soon as that's more than `most`.
    fn strength(&mut self, l: &Laid, most: f64) -> (Vec<Use>, f64) {
        self.solves += 1; let tight = self.tight; let ask = self.ask; let st = ask.stuff; let folds = (vec![Use { by: By::Folds, share: 99.0, what: 0, moment: 0 }], 98.0); let n = l.puts.len();
        // Every place on a stick where something happens is a node.
        let near = |p: V3| (0..n).map(|i| { let b = l.puts[i].block(); let d = p - b.at; let q: [f64; 3] = std::array::from_fn(|k| { let x = b.way[k].dot(d); (x.abs() - b.half[k]).max(0.0) }); (i, slant(slant(q[0], q[1]), q[2])) }).min_by(|a, b| a.1.total_cmp(&b.1)).unwrap().0;
        if l.off + l.bare > 0 { return folds; } let on: Vec<usize> = ask.holds.iter().enumerate().map(|(h, hold)| l.on[h].unwrap_or_else(|| near(hold.at))).collect(); let mut stops: Vec<(usize, f64)> = Vec::with_capacity(on.len() + 2 * l.laps.len()); let along = |i: usize, p: V3| { let q = &l.puts[i]; (p - q.from).dot(q.dir).clamp(q.s[0] + 1e-3, q.s[1] - 1e-3) }; let mut foot = 0;
        let spot: Vec<V3> = ask.holds.iter().map(|hold| if let Kind::Foot { .. } = hold.kind { foot += 1; l.feet[foot - 1] } else { hold.at }).collect(); for (h, p) in spot.iter().enumerate() { stops.push((on[h], along(on[h], *p))); } for q in &l.laps { stops.push((q.i, q.s.clamp(l.puts[q.i].s[0], l.puts[q.i].s[1]))); stops.push((q.j, q.u.clamp(l.puts[q.j].s[0], l.puts[q.j].s[1]))); } stops.sort_unstable_by(|a, b| a.0.cmp(&b.0).then(a.1.total_cmp(&b.1)));
        let many = stops.len(); let mut nodes: Vec<V3> = Vec::with_capacity(many); /* How far along its stick each one is. */ let mut far: Vec<f64> = Vec::with_capacity(many); /* The first of each stick's nodes, and after the last. */ let mut first = [0usize; 64]; let mut spans: Vec<Span> = Vec::with_capacity(many); let mut ends: Vec<(usize, V3, Section, f64, V3, V3, V3)> = Vec::with_capacity(2 * n); let mut next = 0;
        for (i, q) in l.puts.iter().enumerate() { let from = nodes.len(); first[i] = from; while next < many && stops[next].0 == i { let x = stops[next].1; next += 1; if nodes.len() == from || x - far[far.len() - 1] >= 3e-3 { nodes.push(q.at(x)); far.push(x); } } let to = nodes.len(); first[i + 1] = to; let [a, b] = q.sides(); let sec = Section::bar(b.1 * 2.0, a.1 * 2.0, st.e, st.g, st.rho); for k in from + 1..to { spans.push(Span::new(k - 1, k, i, far[k] - far[k - 1], q.dir, a.0.cross(q.dir), a.0, sec)); }
            // The bits that stick out past the last screw only weigh.
            if to > from { let (z, b) = (far[from], far[to - 1]); for (m, id, c) in [(z - q.s[0], from, (z + q.s[0]) / 2.0), (q.s[1] - b, to - 1, (b + q.s[1]) / 2.0)] { if m > 1e-4 { ends.push((id, q.at(c), sec, m, q.dir, a.0.cross(q.dir), a.0)); } } } }
        let id = |i: usize, s: f64| (first[i]..first[i + 1]).min_by(|a, b| (far[*a] - s).abs().total_cmp(&(far[*b] - s).abs())).unwrap(); let node: Vec<usize> = spot.iter().enumerate().map(|(h, p)| id(on[h], along(on[h], *p))).collect(); if nodes.len() > 64 { return folds; }
        // It floats. One place is held so the sums have an answer, and nothing pushes on it because everything adds up to nothing.
        let mut k = std::mem::take(&mut self.quick); k.clear(nodes.len()); for s in &spans { k.add(s.a, s.b, &s.stiff()); } let grips: Vec<(Grip, [f64; 6], usize, usize, V3, V3)> = l.laps.iter().map(|q| { let g = Grip::of(q, &l.puts, st.soft); let (a, b) = (id(q.i, q.s), id(q.j, q.u)); let (ra, rb) = (g.at - nodes[a], g.at - nodes[b]); let s = g.stiff(&q.fix); k.add(a, b, &g.blocks(&s, ra, rb)); (g, s, a, b, ra, rb) }).collect(); let sides: Vec<[Side; 2]> = l.laps.iter().zip(&grips).map(|(q, (g, _, a, b, ra, rb))| [g.side(q.i, *a, 1.0, l.puts[q.i].dir, *ra), g.side(q.j, *b, -1.0, l.puts[q.j].dir, *rb)]).collect();
        // A stick bends less at its outermost screws than in the middle of the lap. Where something pushes right there, or two laps meet, the least of them counts.
        let mut reach = vec![[f64::INFINITY; 2]; nodes.len()]; for q in sides.iter().flatten() { for k in 0..2 { reach[q.node][k] = reach[q.node][k].min(q.far[k]); } } for n in &node { reach[*n] = [0.0; 2]; } for r in reach.iter_mut().flatten() { if !r.is_finite() { *r = 0.0; } } let mut next = vec![usize::MAX; nodes.len()]; let mut last = next.clone(); for (j, s) in spans.iter().enumerate() { next[s.a] = j; last[s.b] = j; } if !k.factor() { self.quick = k; return folds; }
        let feet: Vec<usize> = (0..spot.len()).filter(|&h| matches!(ask.holds[h].kind, Kind::Foot { .. })).collect(); let floor = Floor::new(l.heft, &l.feet, self.mu); let straight = Straight::of(&ask.still, &feet, &spot); let (mut on_feet, mut shares) = (vec![], vec![]); let mut worst = (0.0, 0); let mut short = 0.0f64; let mut all: Vec<Use> = Vec::with_capacity(2 * n + l.laps.len() + ask.still.len() + 2); for (by, k) in [(By::Strength, n), (By::Bows, n), (By::Screws, l.laps.len()), (By::Sag, ask.still.len()), (By::Tips, 1), (By::Slides, 1)] { for what in 0..k { all.push(Use { by, share: 0.0, what, moment: 0 }); } } let (bows, screws) = (n, 2 * n); let sag = screws + l.laps.len(); let tips = sag + ask.still.len();
        // Beside a hole there's less stuff to bend.
        let mut gone: Vec<(usize, f64, f64, f64, usize)> = vec![]; for (h, hold) in ask.holds.iter().enumerate() { if let (Kind::Pad(p), Some(i)) = (&hold.kind, l.on[h]) { let p = &p[l.pick[h] as usize]; let q = &l.puts[i]; if p.out.dot(q.dir).abs() > 0.5 { continue; } let side = (q.sides()[0].0.dot(p.out).abs() > 0.5) as usize; for (c, d) in &p.holes { gone.push((i, (p.at + *c - q.from).dot(q.dir), *d, q.sides()[side].1 * 2.0, side)); } } }
        let thin: Vec<f64> = spans.iter().map(|s| { let q = &l.puts[s.of]; let [a, b] = [s.a, s.b].map(|n| (nodes[n] - q.from).dot(q.dir)); gone.iter().filter(|h| h.0 == s.of && h.1 + h.2 / 2.0 > a + 1e-6 && h.1 - h.2 / 2.0 < b - 1e-6).map(|h| { let d: f64 = gone.iter().filter(|o| o.0 == h.0 && o.4 == h.4 && (o.1 - h.1).abs() < (o.2 + h.2) / 2.0).map(|o| o.2).sum(); h.3 / (h.3 - d).max(h.3 * 0.05) }).fold(1.0, f64::max) }).collect();
        let folds_at: Vec<f64> = (0..n).map(|i| { let [u, v] = l.puts[i].sides(); let (h, b) = (u.1.min(v.1) * 2.0, u.1.max(v.1) * 2.0); let long = far[first[i + 1] - 1] - far[first[i]]; std::f64::consts::PI.powi(2) * st.e * b * h.powi(3) / 12.0 / (long * long).max(1e-12) }).collect(); let mut f = vec![[0.0; 6]; nodes.len()]; let mut push = vec![0.0f64; n]; let mut w: Vec<[V3; 2]> = vec![]; let mut cuts: Vec<Cut> = Vec::with_capacity(spans.len());
        let put = |f: &mut Vec<[f64; 6]>, n: usize, p: V3, g: V3, t: V3| { let t = t + (p - nodes[n]).cross(g); let f = &mut f[n]; f[0] += g.x; f[1] += g.y; f[2] += g.z; f[3] += t.x; f[4] += t.y; f[5] += t.z; };
        // On four feet, the floor may push harder on two that are across from each other and less on the other two, and it all still balances. How much harder is whatever keeps all four on the flat: `rock` is that push, with what it does to the sticks. Each foot gives a little, as in the proof.
        let rise = |u: &[[f64; 6]], h: usize| { let q = &u[node[h]]; q[2] + V3::from(&q[3..]).cross(spot[h] - nodes[node[h]]).z }; let rock = if let [p, q, r, t] = l.feet[..] { let turn = |a: V3, b: V3, c: V3| (b - a).cross(c - a).z; let c = [turn(q, r, t), -turn(p, r, t), turn(p, q, t), -turn(p, q, r)]; let top = c.iter().fold(0.0f64, |a, b| a.max(b.abs())); let c = c.map(|x| x / top.max(1e-12)); let gives: [f64; 4] = std::array::from_fn(|i| if let Kind::Foot { r, .. } = ask.holds[feet[i]].kind { 1.0 / foot_firm(&st, r) } else { 0.0 }); let mut u = vec![[0.0; 6]; nodes.len()]; for i in 0..4 { put(&mut u, node[feet[i]], spot[feet[i]], V3::Z * c[i], V3::ZERO); } k.solve(&mut u); let own: f64 = (0..4).map(|i| c[i] * (rise(&u, feet[i]) + c[i] * gives[i])).sum(); if top > 1e-9 && own > 1e-15 { Some((c, gives, u, own)) } else { None } } else { None };
        for x in 0..self.order.len().min(self.rough) {
            let m = self.order[x]; let q = &ask.moments[m]; let (r, t) = self.push[m]; let (sure, spinup) = floor.back(r, t, q.spin, &mut on_feet, &mut shares); f.iter_mut().for_each(|f| *f = [0.0; 6]);
            for (h, g, t) in &q.on { put(&mut f, node[*h], spot[*h], *g, *t); } for (h, g) in feet.iter().zip(&on_feet) { put(&mut f, node[*h], spot[*h], *g, V3::ZERO); }
            // Every bit of it feels its weight less its own speeding up: `sure` in the middle of the whole, more or less further out as it turns. Each length of stick also takes some twist to turn about itself.
            let turns = spinup.norm() + q.spin.norm() > 1e-9; let felt = |p: V3| { if !turns { return sure; } let r = p - l.heft.at; sure - spinup.cross(r) - q.spin.cross(q.spin.cross(r)) }; let twist = |sec: &Section, long: f64, bar: f64, [x, y, z]: [V3; 3]| { if !turns { return V3::ZERO; } let along = bar * bar * sec.a / 12.0; let j = |w: V3| x * (w.dot(x) * (sec.iy + sec.iz)) + y * (w.dot(y) * (sec.iy + along)) + z * (w.dot(z) * (sec.iz + along)); (j(spinup) + q.spin.cross(j(q.spin))) * (-st.rho * long) };
            for (n, p, sec, long, x, y, z) in &ends { put(&mut f, *n, *p, felt(*p) * (st.rho * sec.a * long), twist(sec, *long, *long, [*x, *y, *z])); }
            w.clear(); for s in &spans { let k = st.rho * s.sec.a; let (a, b) = (felt(nodes[s.a]) * k, felt(nodes[s.b]) * k); let t = twist(&s.sec, s.l, 0.0, [s.x, s.y, s.z]) * 0.5; put(&mut f, s.a, nodes[s.a], (a * 7.0 + b * 3.0) * (s.l / 20.0), s.x.cross(a * 3.0 + b * 2.0) * (s.l * s.l / 60.0) + t); put(&mut f, s.b, nodes[s.b], (a * 3.0 + b * 7.0) * (s.l / 20.0), s.x.cross(a * 2.0 + b * 3.0) * (-s.l * s.l / 60.0) + t); w.push([a, b]); }
            k.solve(&mut f); if let Some((c, gives, u, own)) = &rock { let on: [f64; 4] = std::array::from_fn(|i| on_feet[i].z); let off: f64 = (0..4).map(|i| c[i] * (rise(&f, feet[i]) + on[i] * gives[i])).sum(); let (mut lo, mut hi) = (f64::NEG_INFINITY, f64::INFINITY); for i in 0..4 { if c[i] > 1e-9 { lo = lo.max(-on[i] / c[i]); } else if c[i] < -1e-9 { hi = hi.min(-on[i] / c[i]); } } let more = (-off / own).clamp(lo.min(0.0), hi.max(0.0)); for (f, u) in f.iter_mut().zip(u) { for i in 0..6 { f[i] += more * u[i]; } } }
            let mut top = 0.0f64; let mut see = |i: usize, share: f64| { let u = &mut all[i]; let share = share * tight[u.by as usize]; let share = if share.is_finite() { share.min(99.0) } else { 99.0 }; top = top.max(share); if share > u.share { u.share = share; u.moment = m; } };
            let ok = st.knots * if q.long { st.long } else { st.ok }; push.iter_mut().for_each(|p| *p = 0.0); cuts.clear(); for (j, s) in spans.iter().enumerate() { let c = s.cut(&f[s.a], &f[s.b], w[j]); push[s.of] = push[s.of].max(-c.n); let (a, b) = (reach[s.a][1], s.l - reach[s.b][0]); let (a, b) = if a < b { (a, b) } else { (0.0, s.l) }; see(s.of, slant(s.hard(&c, a).max(s.hard(&c, b)).max(s.hard(&c, s.l / 2.0)) * thin[j], s.tear(&c) * thin[j] / st.shear) / ok); cuts.push(c); } for i in 0..n { see(bows + i, BOWS * push[i] / folds_at[i]); }
            for (j, (g, s, a, b, ra, rb)) in grips.iter().enumerate() { let x = &l.laps[j].fix; let t = g.carries(s, *ra, *rb, &f[*a], &f[*b]); see(screws + j, g.works(&t, x) / if q.long { x.long } else { 1.0 });
                for q in &sides[j] { let (mut run, mut bend, mut less) = (V3::ZERO, 0.0f64, 1.0f64); for (k, at) in [(last[q.node], false), (next[q.node], true)] { let Some(s) = spans.get(k) else { continue }; let c = &cuts[k]; run = run + (s.y * c.v[0] + s.z * c.v[1]) * 0.5; less = less.max(thin[k]); bend = bend.max(s.hard(c, if at { q.far[1].min(s.l) } else { (s.l - q.far[0]).max(0.0) })); }
                    let Some(sec) = spans.get(next[q.node]).or(spans.get(last[q.node])).map(|s| &s.sec) else { continue }; let tm = g.turn.0 * t[3] + g.turn.1 * t[4]; let flat = run.dot(q.across) - q.sign * t[5] * q.twist; let tear = flat.abs() * q.arm / sec.wt + sec.sh * slant(flat, run.dot(g.turn.2) + q.sign * tm.dot(q.across) * q.open) / sec.a; see(q.of, slant(bend * less, tear * less / st.shear) / ok); } }
            if !ask.still.is_empty() { let mv = |h: usize| { let u = &f[node[h]]; let w = V3::from(&u[3..]); (V3::from(u) + w.cross(spot[h] - nodes[node[h]]), w) }; for (j, (_, _, most)) in ask.still.iter().enumerate() { see(sag + j, straight[j].far(&mv) / most); } }
            if !feet.is_empty() { let b = floor.steady(r, t); short = short.max(b.short / FAR); let [x, y] = Self::stands(b, q.always); see(tips, x); see(tips + 1, y); }
            if top > worst.0 { worst = (top, x); } if past(&all, short) > most { break; }
        }
        self.quick = k; let k = worst.1; if k > 0 { let m = self.order.remove(k); self.order.insert(0, m); } let over = past(&all, short); let mut out: Vec<Use> = vec![]; for u in all { match out.iter_mut().find(|o| o.by == u.by) { Some(o) => if u.share > o.share { *o = u; }, None => out.push(u) } } out.sort_by(|a, b| b.share.total_cmp(&a.share)); (out, over)
    }
}
/// How far past their limits all the bits are together. A foot counts by how far out it's missing.
fn past(all: &[Use], short: f64) -> f64 { all.iter().filter(|u| u.by != By::Tips).map(|u| (u.share - 1.0).max(0.0)).sum::<f64>() + short }
/// How far one hold moves against another, once the thing's own turning and shifting is taken off. On a floor, that's how its feet moved. Otherwise it's how all the other holds moved, taken together: a straight edge laid along them.
struct Straight { a: usize, b: usize, d: V3, /** Each of those, from their middle. */ on: Vec<(usize, V3)>, inv: Option<M3> }
impl Straight {
    fn of(still: &[(usize, usize, f64)], feet: &[usize], spot: &[V3]) -> Vec<Straight> { still.iter().map(|&(a, b, _)| { let on: Vec<usize> = if feet.is_empty() { (0..spot.len()).filter(|&h| h != a).collect() } else { feet.to_vec() }; let n = on.len().max(1) as f64; let c = on.iter().fold(V3::ZERO, |s, &h| s + spot[h]) * (1.0 / n); let mut m = M3::ZERO; for &h in &on { let r = spot[h] - c; m = m + M3::I * r.dot(r) + outer(r, r) * -1.0; } let size = m.0.x + m.1.y + m.2.z; Straight { a, b, d: spot[a] - spot[b], on: on.iter().map(|&h| (h, spot[h] - c)).collect(), inv: if size > 1e-6 { Some(inverse(m + M3::I * (size * 1e-9))) } else { None } } }).collect() }
    fn far(&self, mv: &impl Fn(usize) -> (V3, V3)) -> f64 { let (ua, ub) = (mv(self.a).0, mv(self.b)); let turn = match self.inv { Some(i) => { let n = self.on.len() as f64; let u = self.on.iter().fold(V3::ZERO, |s, h| s + mv(h.0).0) * (1.0 / n); i * self.on.iter().fold(V3::ZERO, |s, (h, r)| s + r.cross(mv(*h).0 - u)) } None => ub.1 }; (ua - ub.0 - turn.cross(self.d)).norm() }
}
/// How a lap's screws and faces hold. Its two ways lie along its first stick and across it, and the third goes in with the screws. The screws sit at `spots` from their own middle.
/// Bent open, it's pressed together along one edge and pulls on its screws everywhere else. `rock`: Nm for each radian about each way. `tug`: N on each screw for each Nm, for each way and to either side. `wide`: how far the screws are from their middle, squared and added up.
struct Grip { turn: M3, at: V3, spots: [P; 4], n: usize, rock: P, tug: [[P4; 2]; 2], /** N on all of its screws together for each Nm. */ pry: P, wide: f64 }
/// `d`: how far each screw is from the edge that's pressed. The stuff there gives, `bw` N/m2 along the edge, so the line it turns about is a little way in: what's pressed one side of that balances what's pulled on the other.
fn rocks(kp: f64, bw: f64, d: &[f64]) -> (f64, P4, f64) { let mut x = 0.0; for _ in 0..d.len() { let (n, sum) = d.iter().filter(|d| **d > x).fold((0.0, 0.0), |(n, s), d| (n + 1.0, s + d)); let y = (((n * kp).powi(2) + 2.0 * bw * kp * sum).sqrt() - n * kp) / bw; let same = d.iter().all(|d| (*d > x) == (*d > y)); x = y; if same { break; } } let k = bw * x.powi(3) / 3.0 + d.iter().filter(|d| **d > x).map(|d| kp * (d - x).powi(2)).sum::<f64>(); let mut each = [0.0; 4]; for (e, d) in each.iter_mut().zip(d) { *e = kp * (d - x).max(0.0) / k.max(1e-12); } (k, each, each.iter().sum()) }
impl Grip {
    fn of(q: &Lap, puts: &[Put], soft: f64) -> Grip { let (p, o) = (&puts[q.i], &puts[q.j]); let (c, w) = p.across(q.n); let n = V3::axis(q.n) * if q.first { q.into } else { -q.into }; let (oc, ow) = o.across(q.n); let g = n.cross(p.dir); let sg = if g.dot(c) < 0.0 { -1.0 } else { 1.0 }; let k = q.count as f64; let mid = q.spots[..q.count].iter().fold([0.0; 2], |m, s| [m[0] + s[0] / k, m[1] + s[1] / k]); let mut spots = [[0.0; 2]; 4]; let mut wide = 0.0; for i in 0..q.count { spots[i] = [q.spots[i][0] - mid[0], (q.spots[i][1] - mid[1]) * sg]; wide += spots[i][0].powi(2) + spots[i][1].powi(2); }
        // How far the flat bit they share goes from there, to both sides: to a side of either stick, or its end.
        let at = q.at + p.dir * mid[0] + c * mid[1]; let off = |v: V3| { let to = |d: V3, lo: f64, hi: f64| { let (x, g) = ((at - q.at).dot(d), v.dot(d)); if g > 1e-6 { (hi - x) / g } else if g < -1e-6 { (x - lo) / -g } else { f64::INFINITY } }; to(c, -w / 2.0, w / 2.0).min(to(oc, -ow / 2.0, ow / 2.0)).min(to(p.dir, p.s[0] - q.s, p.s[1] - q.s)).min(to(o.dir, o.s[0] - q.u, o.s[1] - q.u)).max(1e-3) };
        let far = [[off(-p.dir), off(p.dir)], [off(-g), off(g)]]; let bed = 2.0 * soft / (p.hi[q.n] - p.lo[q.n] + o.hi[q.n] - o.lo[q.n]); let (mut rock, mut tug, mut pry) = ([0.0; 2], [[[0.0; 4]; 2]; 2], [0.0; 2]);
        for (k, c) in [(0, 1), (1, 0)] { let bw = bed * (far[k][0] + far[k][1]); let mut d = [[0.0; 4]; 2]; for i in 0..q.count { d[0][i] = far[c][0] + spots[i][c]; d[1][i] = far[c][1] - spots[i][c]; } let (a, b) = (rocks(q.fix.kp, bw, &d[0][..q.count]), rocks(q.fix.kp, bw, &d[1][..q.count])); rock[k] = a.0.min(b.0); tug[k] = [a.1, b.1]; pry[k] = a.2.max(b.2); } Grip { turn: M3(p.dir, g, n), at, spots, n: q.count, rock, tug, pry, wide } }
    /// The same lap as one of its sticks feels it. `dir`: how that one runs. `from`: from its node to the middle of the screws.
    fn side(&self, of: usize, node: usize, sign: f64, dir: V3, from: V3) -> Side { let e = [dir.dot(self.turn.0), dir.dot(self.turn.1)]; let on = self.spots[..self.n].iter().map(|s| s[0] * e[0] + s[1] * e[1]); let off = from.dot(dir); Side { of, node, sign, across: self.turn.2.cross(dir), twist: on.clone().filter(|x| *x > 0.0).sum::<f64>() / self.wide.max(1e-12), open: e[1].abs() * self.pry[0] + e[0].abs() * self.pry[1], far: [on.clone().fold(0.0, |a, x| f64::max(a, -off - x)), on.fold(0.0, |a, x| f64::max(a, off + x))], arm: from.dot(self.turn.2).abs() } }
    fn stiff(&self, f: &Fix) -> [f64; 6] { let n = self.n as f64; [n * f.ks, n * f.ks, n * f.kp, self.rock[0], self.rock[1], f.ks * self.wide] }
    /// How near its limit the hardest worked screw is. Pulled and pushed at once: Eurocode 5, 8.28.
    fn works(&self, t: &[f64; 6], f: &Fix) -> f64 { let n = self.n as f64; let j = self.wide.max(1e-12); let (p, q) = (&self.tug[0][(t[3] < 0.0) as usize], &self.tug[1][(t[4] > 0.0) as usize]); (0..self.n).map(|i| { let s = self.spots[i]; let pull = (t[2] / n).max(0.0) + t[3].abs() * p[i] + t[4].abs() * q[i]; slant(slant(t[0] / n - t[5] * s[1] / j, t[1] / n + t[5] * s[0] / j) / f.shear, pull / f.pull.max(1e-9)) }).fold(0.0, f64::max) }
}
impl Grip {
    /// What it does to the two places it ties, `ra` and `rb` from them to it.
    fn blocks(&self, k: &[f64; 6], ra: V3, rb: V3) -> [B6; 3] { let mut o = [[[0.0; 6]; 6]; 3]; for (c, w) in [self.turn.0, self.turn.1, self.turn.2].into_iter().enumerate() { let (s, t, a, b) = (k[c], k[3 + c], ra.cross(w), rb.cross(w)); let [aa, ab, bb] = &mut o; dyad(aa, 0, 0, s, w, w); dyad(aa, 0, 3, s, w, a); dyad(aa, 3, 0, s, a, w); dyad(aa, 3, 3, s, a, a); dyad(aa, 3, 3, t, w, w); dyad(bb, 0, 0, s, w, w); dyad(bb, 0, 3, s, w, b); dyad(bb, 3, 0, s, b, w); dyad(bb, 3, 3, s, b, b); dyad(bb, 3, 3, t, w, w); dyad(ab, 0, 0, -s, w, w); dyad(ab, 0, 3, -s, w, b); dyad(ab, 3, 0, -s, a, w); dyad(ab, 3, 3, -s, a, b); dyad(ab, 3, 3, -t, w, w); } o }
    /// What goes through it: the push along each of its ways, then the twist about each.
    fn carries(&self, k: &[f64; 6], ra: V3, rb: V3, u: &[f64; 6], v: &[f64; 6]) -> [f64; 6] { let (ua, wa, ub, wb) = (V3::from(u), V3::from(&u[3..]), V3::from(v), V3::from(&v[3..])); let open = ub + wb.cross(rb) - ua - wa.cross(ra); let turn = wb - wa; let t = self.turn; [k[0] * t.0.dot(open), k[1] * t.1.dot(open), k[2] * t.2.dot(open), k[3] * t.0.dot(turn), k[4] * t.1.dot(turn), k[5] * t.2.dot(turn)] }
}
type B6 = [[f64; 6]; 6];
#[inline] fn dyad(k: &mut B6, r: usize, c: usize, s: f64, a: V3, b: V3) { let (a, b) = ([a.x * s, a.y * s, a.z * s], [b.x, b.y, b.z]); for i in 0..3 { for j in 0..3 { k[r + i][c + j] += a[i] * b[j]; } } }
#[inline] fn times(k: &B6, x: &[f64; 6]) -> [f64; 6] { std::array::from_fn(|i| { let r = &k[i]; r[0] * x[0] + r[1] * x[1] + r[2] * x[2] + r[3] * x[3] + r[4] * x[4] + r[5] * x[5] }) }
#[inline] fn back(k: &B6, x: &[f64; 6]) -> [f64; 6] { let mut o = [0.0; 6]; for i in 0..6 { for j in 0..6 { o[j] += k[i][j] * x[i]; } } o }
/// Turns a stiffness into its opposite. None if there's a way it doesn't resist at all.
fn undo(k: &B6, scale: f64) -> Option<B6> { let mut a = *k; let mut o = [[0.0; 6]; 6]; for i in 0..6 { o[i][i] = 1.0; } for i in 0..6 { let p = a[i][i]; if !(p > scale) { return None; } let p = 1.0 / p; for j in 0..6 { a[i][j] *= p; o[i][j] *= p; } for r in 0..6 { if r != i { let f = a[r][i]; if f != 0.0 { for j in 0..6 { a[r][j] -= f * a[i][j]; o[r][j] -= f * o[i][j]; } } } } } Some(o) }
/// The bits of a stick's stiffness for one length of it: along, twist, then for each of its two bends 12q/l3, 6q/l2, (4+p)q/l and (2-p)q/l.
#[derive(Clone, Copy)] struct Bend { a: f64, b: f64, c: f64, d: f64 }
/// One length of a stick: its ends, which stick, how long, its own three ways, its section and stiffness.
struct Span { a: usize, b: usize, of: usize, l: f64, x: V3, y: V3, z: V3, sec: Section, ea: f64, gj: f64, p: Bend, q: Bend }
/// What goes through one length of a stick, in its own three ways: the pull along it (squeezed is less than nought) and its twist, the push across it that comes from what's before it, its two bends at both ends, and what weighs on it, N/m.
struct Cut { n: f64, t: f64, v: P, my: P, mz: P, w: [f64; 3] }
/// One stick of a lap. Its screws turn a twist into a pair of pushes, so between them the stick is sheared far harder than anywhere else: `twist` is N of that for each Nm in the plane of the lap, `open` the same for each Nm that bends the lap open. `sign`: which way round it feels what the lap carries. `far`: how far its outermost screws are from its node, back and forth. `arm`: how far its own middle is from the face it lies on, since that's where the screws push, so they wring it as well.
struct Side { of: usize, node: usize, sign: f64, across: V3, twist: f64, open: f64, far: P, arm: f64 }
impl Span {
    fn new(a: usize, b: usize, of: usize, l: f64, x: V3, y: V3, z: V3, sec: Section) -> Span { let bend = |i: f64| { let p = 12.0 * sec.e * i / (sec.g * sec.a * sec.ks * l * l); let q = sec.e * i / (1.0 + p); Bend { a: 12.0 * q / (l * l * l), b: 6.0 * q / (l * l), c: (4.0 + p) * q / l, d: (2.0 - p) * q / l } }; Span { a, b, of, l, x, y, z, sec, ea: sec.e * sec.a / l, gj: sec.g * sec.j / l, p: bend(sec.iz), q: bend(sec.iy) } }
    fn stiff(&self) -> [B6; 3] { let (x, y, z, p, q) = (self.x, self.y, self.z, self.p, self.q); let (mut aa, mut ab) = ([[0.0; 6]; 6], [[0.0; 6]; 6]);
        dyad(&mut aa, 0, 0, self.ea, x, x); dyad(&mut aa, 0, 0, p.a, y, y); dyad(&mut aa, 0, 0, q.a, z, z); for i in 0..3 { for j in 0..3 { ab[i][j] = -aa[i][j]; } }
        dyad(&mut aa, 3, 3, self.gj, x, x); dyad(&mut aa, 3, 3, q.c, y, y); dyad(&mut aa, 3, 3, p.c, z, z); dyad(&mut ab, 3, 3, -self.gj, x, x); dyad(&mut ab, 3, 3, q.d, y, y); dyad(&mut ab, 3, 3, p.d, z, z);
        let mut bb = aa; for (s, k) in [(1.0, &mut aa), (-1.0, &mut bb)] { dyad(k, 0, 3, s * p.b, y, z); dyad(k, 0, 3, -s * q.b, z, y); dyad(k, 3, 0, s * p.b, z, y); dyad(k, 3, 0, -s * q.b, y, z); } dyad(&mut ab, 0, 3, p.b, y, z); dyad(&mut ab, 0, 3, -q.b, z, y); dyad(&mut ab, 3, 0, -p.b, z, y); dyad(&mut ab, 3, 0, q.b, y, z); [aa, ab, bb] }
    /// What goes through it, from how its ends move and what weighs on it at each end, N/m. What its own weight does with both ends held is taken off its bends.
    fn cut(&self, u: &[f64; 6], v: &[f64; 6], [g, h]: [V3; 2]) -> Cut { let d = |u: &[f64; 6], k: usize, a: V3| u[k] * a.x + u[k + 1] * a.y + u[k + 2] * a.z; let (x, y, z, p, q, l) = (self.x, self.y, self.z, self.p, self.q, self.l); let w = (g + h) * 0.5; let (a, b) = ((g * 3.0 + h * 2.0) * (l * l / 60.0), (g * 2.0 + h * 3.0) * (l * l / 60.0));
        let (dy, dz) = (d(u, 0, y) - d(v, 0, y), d(u, 0, z) - d(v, 0, z)); let (rz, sz, ry, sy) = (d(u, 3, z), d(v, 3, z), d(u, 3, y), d(v, 3, y));
        Cut { n: self.ea * (d(v, 0, x) - d(u, 0, x)), t: self.gj * (d(v, 3, x) - d(u, 3, x)), v: [p.a * dy + p.b * (rz + sz), q.a * dz - q.b * (ry + sy)], mz: [p.b * dy + p.c * rz + p.d * sz - a.dot(y), p.b * dy + p.d * rz + p.c * sz + b.dot(y)], my: [-q.b * dz + q.c * ry + q.d * sy + a.dot(z), -q.b * dz + q.d * ry + q.c * sy - b.dot(z)], w: [w.dot(x), w.dot(y), w.dot(z)] } }
    /// How hard its stuff is stretched or squeezed so far from its start, Pa.
    fn hard(&self, c: &Cut, x: f64) -> f64 { let (s, l, p) = (&self.sec, self.l, x / self.l); let sag = x * (l - x) / 2.0; let my = c.my[0] * (1.0 - p) - c.my[1] * p - c.w[2] * sag; let mz = c.mz[0] * (1.0 - p) - c.mz[1] * p + c.w[1] * sag; (c.n.abs() + c.w[0].abs() * l / 2.0) / s.a + my.abs() * s.cz / s.iy + mz.abs() * s.cy / s.iz }
    /// How hard its layers are pushed past each other, Pa.
    fn tear(&self, c: &Cut) -> f64 { let (s, l) = (&self.sec, self.l); c.t.abs() / s.wt + s.sh * slant(c.v[0].abs() + c.w[1].abs() * l / 2.0, c.v[1].abs() + c.w[2].abs() * l / 2.0) / s.a }
}
/// A light sum for the search alone: six numbers a node, taken apart a node at a time, the ones with the fewest neighbours first. `prove` has the full frame, in finer pieces.
#[derive(Default)] struct Quick { n: usize, ix: Vec<u16>, k: Vec<B6>, near: Vec<u64>, steps: Vec<(usize, B6, usize, usize)>, rows: Vec<(usize, B6)>, turned: Vec<B6> }
impl Quick {
    fn clear(&mut self, n: usize) { self.n = n; self.ix.clear(); self.ix.resize(n * n, u16::MAX); self.k.clear(); self.near.clear(); self.near.resize(n, 0); self.steps.clear(); self.rows.clear(); }
    #[inline] fn at(&mut self, a: usize, b: usize) -> &mut B6 { let i = a * self.n + b; if self.ix[i] == u16::MAX { self.ix[i] = self.k.len() as u16; self.k.push([[0.0; 6]; 6]); if a != b { self.near[a] |= 1 << b; self.near[b] |= 1 << a; } } let i = self.ix[i] as usize; &mut self.k[i] }
    /// Adds what two places do to each other: the first's own, the pair's, the second's.
    fn add(&mut self, a: usize, b: usize, [aa, ab, bb]: &[B6; 3]) { let mut put = |i: usize, j: usize, g: &B6| { let k = self.at(i, j); for r in 0..6 { for c in 0..6 { k[r][c] += g[r][c]; } } }; put(a, a, aa); put(b, b, bb); if a < b { put(a, b, ab); } else { let g = std::array::from_fn(|r| std::array::from_fn(|c| ab[c][r])); put(b, a, &g); } }
    /// Node 0 is held.
    fn factor(&mut self) -> bool { let n = self.n; let mut left: u64 = (if n >= 64 { !0 } else { (1u64 << n) - 1 }) & !1;
        while left != 0 { let mut at = (0, 99); let mut l = left; while l != 0 { let i = l.trailing_zeros() as usize; l &= l - 1; let c = (self.near[i] & left).count_ones(); if c < at.1 { at = (i, c); } } let i = at.0; left &= !(1 << i); let d = *self.at(i, i); let top = (0..6).map(|c| d[c][c]).fold(0.0, f64::max); let Some(v) = undo(&d, top * 1e-12) else { return false }; let from = self.rows.len(); self.turned.clear(); let mut l = self.near[i] & left; let mut m = 0;
            while l != 0 { let j = l.trailing_zeros() as usize; l &= l - 1; let g: B6 = if j < i { *self.at(j, i) } else { let g = *self.at(i, j); std::array::from_fn(|r| std::array::from_fn(|c| g[c][r])) }; self.rows.push((j, std::array::from_fn(|r| times(&v, &g[r])))); self.turned.push(g); m += 1; }
            for x in 0..m { for y in x..m { let (a, w) = self.rows[from + x]; let b = self.rows[from + y].0; let g = self.turned[y]; let k = self.at(a, b); for r in 0..6 { for c in 0..6 { let (w, g) = (&w[r], &g[c]); k[r][c] -= w[0] * g[0] + w[1] * g[1] + w[2] * g[2] + w[3] * g[3] + w[4] * g[4] + w[5] * g[5]; } } } }
            self.steps.push((i, v, from, from + m)); } true }
    fn solve(&self, f: &mut [[f64; 6]]) { f[0] = [0.0; 6]; for (i, _, a, b) in &self.steps { let x = f[*i]; for (j, w) in &self.rows[*a..*b] { let d = times(w, &x); for c in 0..6 { f[*j][c] -= d[c]; } } } f[0] = [0.0; 6]; for (i, v, a, b) in self.steps.iter().rev() { let mut x = times(v, &f[*i]); for (j, w) in &self.rows[*a..*b] { let d = back(w, &f[*j]); for c in 0..6 { x[c] -= d[c]; } } f[*i] = x; } }
}

// ---- the search ----
/// What a fault costs the search, $: a stick where it can't be, a hold with nothing at it, a lump that isn't joined on, a foot with nothing over it.
const CLASH: f64 = 15.0; const BARE: f64 = 20.0; const LOOSE: f64 = 12.0; const NO_FOOT: f64 = 6.0;
/// Being too weak costs this many $ times the root of how far past its limits it is, but no more than `HALF`: that's what a thing with bits missing costs. `FIRM` is what any fault costs at all once it's cold.
const WEAK: f64 = 14.0; const HALF: f64 = 150.0; const FIRM: f64 = 15.0;
/// How hot a start begins and how cold it ends, $. On the way only this many of the moments are looked at, the ones that were worst so far.
const HOT: f64 = 6.0; const COLD: f64 = 0.04; const ROUGH: usize = 12;
/// How many sizes are tried when it has to be quick, the ones that give most for the money. How many of those make the sets that a start keeps to: each by itself, and each two of them.
const HANDY: usize = 6; const SETS: usize = 3;
/// A place that none of those can hold for less than this many times the cheapest whole length that can gets one more size, so that no whole board is bought for one small pin.
const DEAR: f64 = 1.5;
/// A screw that costs no more than this many times the cheapest one that would go there counts as cheap. How often a stick just gets two of those.
const CHEAP: f64 = 1.15; const PLAIN: f64 = 0.6;
/// How many of a round's starts come all the way down, and with how many looks each. How many different ones are kept to breed from. How many of them have to hold before that begins.
const DOWN: usize = 6; const LOOKS: usize = 1500; const POOL: usize = 10; const HOLD: usize = 2;
/// Children: the most there are, and how many in a row may be no better before it stops. How hot each one gets, $, for how many changes, how many of those only swap sizes, sides, layers and lines, and with how many looks it comes down.
const CHILDREN: usize = 150; const DRY: usize = 45; const WARM: f64 = 1.0; const SHAKE: usize = 600; const CALM: f64 = 0.8; const SETTLE: usize = 500;
/// How many children get other sizes, and how cheap those have to be next to the best there is: a dearer one is no use. All these numbers were found by trying them on five stands. `how_often` in the tests says how well they do.
const DRESSED: f64 = 0.6; const LESS: f64 = 0.96;
/// A stick that rises less than this much of its length is put straight, for no more than this many $.
const NEARLY: f64 = 0.06; const NEAT: f64 = 0.25;
/// The most lines there may be along one axis.
const LINES: usize = 24;
/// What a plan comes to: $, how much of it is where it can't be, how much isn't there yet, and how far past their limits all its bits are together, so mending any one of them counts.
#[derive(Clone, Copy, Debug)] struct Worth { price: f64, fair: f64, bad: f64, lack: f64, over: f64 }
impl Worth {
    /// $ with its faults priced. A thing with bits missing is always worse than a whole one that's weak, or the search would never dare to join two halves. `firm`: the $ any fault costs at all, more and more as the search cools down. `soft`: how much of the wood left over from the lengths it buys counts for nothing.
    fn cost(&self, firm: f64, soft: f64) -> f64 { let weak = if self.lack > 0.0 { HALF + firm + self.lack } else if self.over > 1e-9 { (WEAK * self.over.sqrt()).min(HALF) + firm } else { 0.0 }; self.price + soft * (self.fair - self.price) + weak + if self.bad > 0.0 { (CLASH + 2.0 * firm) * self.bad + firm } else { 0.0 } }
}
impl Seek<'_> {
    fn key(p: &Plan) -> u64 { let mut h = 0xcbf29ce484222325; let all = p.bars.iter().fold(0u64, |s, b| { let mut x = 0xcbf29ce484222325; mix(&mut x, spots(b)); mix(&mut x, b.sold as u64 * 8 + b.wide as u64 * 4 + b.grip as u64); mix(&mut x, 0x9e3779b97f4a7c15); s.wrapping_add(x) }); mix(&mut h, all); for l in &p.lines { for x in l.iter() { mix(&mut h, (x * 1e7).round() as i64 as u64); } } for x in &p.pick { mix(&mut h, *x as u64); } for a in 0..3 { mix(&mut h, p.flip[a] as u64 | (p.side[a] as u64) << 32); } h }
    /// What a plan goes by, and apart from that whether only some of the moments were looked at.
    fn name(&self, p: &Plan) -> u64 { Self::key(p) ^ if self.rough < self.order.len() { 0x5bd1e995 } else { 0 } }
    fn known(&self, p: &Plan) -> Option<Worth> { self.seen.get(&self.name(p)).copied() }
    /// $ all in, with every fault and weakness priced. Gives up and says infinite once it's plain it's over `most`.
    fn score(&mut self, p: &Plan, most: f64) -> f64 { self.weigh(p, most, f64::INFINITY) }
    /// The same, but it isn't even looked at when its bits alone cost more than `cheap`.
    fn weigh(&mut self, p: &Plan, most: f64, cheap: f64) -> f64 {
        let (firm, soft) = (self.firm, self.soft); self.looks += 1; let key = self.name(p); if let Some(x) = self.seen.get(&key) { return x.cost(firm, soft); } let Some(l) = self.lay(p, most, cheap) else { return f64::INFINITY }; let mut w = Worth { price: l.price, fair: l.fair, bad: l.bad, lack: l.lack, over: 0.0 }; if w.cost(firm, soft) > most { return f64::INFINITY; }
        for q in &l.puts { if self.blocked(&q.block()) { w.bad += 1.0; } } let c = w.cost(firm, soft); if c > most { return f64::INFINITY; } if w.lack == 0.0 { w.bad += self.crowded(&l); }
        // Whether it falls over comes first: that's nearly free. Then how weak it may be before it's no use looking any further.
        if w.lack == 0.0 { if !l.feet.is_empty() { let floor = Floor::new(l.heft, &l.feet, self.mu); let t = self.push.iter().zip(&self.ask.moments).fold([0.0f64; 2], |t, ((r, m), q)| { let b = floor.steady(*r, *m); [t[0].max(b.short / FAR), t[1].max(Self::stands(b, q.always)[1] - 1.0)] }); w.over = t[0] + t[1]; if w.cost(firm, soft) > most { return f64::INFINITY; } }
            let room = most - c - firm; let u = self.strength(&l, if room < 0.0 { 1e-9 } else if room < HALF { (room / WEAK).powi(2) } else { f64::INFINITY }); w.over = u.1; if w.cost(firm, soft) > most { return f64::INFINITY; } } self.seen.insert(key, w); w.cost(firm, soft)
    }
    fn size(&self, rng: &mut Rng) -> u8 { if let Some(t) = self.sets.get(self.set) { return t[Self::any(rng, t.len())]; } let u = rng.uni(); self.odds.iter().position(|x| u < *x).unwrap_or(self.odds.len() - 1) as u8 }
    fn any(rng: &mut Rng, n: usize) -> usize { ((rng.uni() * n as f64) as usize).min(n.max(1) - 1) }
    /// The same sticks in the sizes of one set: half the time each stick by itself, or else all that are alike together.
    fn dress(&self, rng: &mut Rng, mut p: Plan) -> Plan { let Some(t) = self.sets.get(self.set) else { return p }; let mut to: Vec<(u8, u8)> = vec![]; let each = rng.uni() < 0.5; for b in &mut p.bars { if each { b.sold = t[Self::any(rng, t.len())]; continue; } if t.contains(&b.sold) { continue; } b.sold = match to.iter().find(|x| x.0 == b.sold) { Some(x) => x.1, None => { let x = t[Self::any(rng, t.len())]; to.push((b.sold, x)); x } }; } p }
    fn grip(rng: &mut Rng) -> u8 { let u = rng.uni(); if u < PLAIN { 0 } else { 1 + ((u - PLAIN) / (1.0 - PLAIN) * 3.0).min(2.0) as u8 } }
    fn stick(&self, rng: &mut Rng, p: &Plan) -> Option<Bar> { let mut last = None; for _ in 0..6 { if let Some(b) = self.guess(rng, p) { last = Some(b); if p.bars.is_empty() || self.meets(p, &b) { return last; } } } last }
    fn guess(&self, rng: &mut Rng, p: &Plan) -> Option<Bar> {
        let place = |rng: &mut Rng| -> [u8; 3] { let u = rng.uni(); let s = Self::any(rng, self.spot.len()); if (u < 0.45 || p.bars.is_empty()) && !self.spot[s].is_empty() { let k = (p.pick[s] as usize).min(self.spot[s].len() - 1); return self.spot[s][k]; } if u < 0.85 && !p.bars.is_empty() { let b = &p.bars[Self::any(rng, p.bars.len())]; let b = if rng.uni() < 0.5 { self.twin(b).unwrap_or(*b) } else { *b }; return std::array::from_fn(|a| if rng.uni() < 0.5 { b.from[a] } else { b.to[a] }); } std::array::from_fn(|a| Self::any(rng, self.lines[a].len()) as u8) };
        let (a, b) = (place(rng), place(rng)); let mut t = a; let d = Self::any(rng, 3); let near = rng.uni() < 0.6; t[d] = if near && b[d] != a[d] { b[d] } else { Self::any(rng, self.lines[d].len()) as u8 }; if rng.uni() < 0.2 { let e = (d + 1 + Self::any(rng, 2)) % 3; t[e] = if near && b[e] != a[e] { b[e] } else { Self::any(rng, self.lines[e].len()) as u8 }; }
        let (sold, wide) = if !p.bars.is_empty() && rng.uni() < 0.7 { let b = &p.bars[Self::any(rng, p.bars.len())]; (b.sold, if rng.uni() < 0.5 { b.wide } else { !b.wide }) } else { (self.size(rng), rng.uni() < 0.5) }; let b = Bar { from: a, to: t, sold, wide, grip: Self::grip(rng) }; b.runs()?; self.fair(b)
    }
    /// A stick the right way round, if it may be there at all.
    fn fair(&self, b: Bar) -> Option<Bar> { b.runs()?; let b = b.tidy(); if self.may.contains_key(&spots(&b)) { return Some(b); } let t = self.twin(&b)?; if self.may.contains_key(&spots(&t)) { Some(t) } else { None } }
    /// Where a stick would run through something, the line it's on moves out of the way, the shortest way there is.
    fn dodge(&mut self, p: &mut Plan, i: usize) {
        if self.ask.keep.is_empty() { return; } let b = p.bars[i]; let mut one = Plan { bars: vec![b], lines: p.lines, pick: p.pick.clone(), flip: p.flip, side: p.side }; let hit = |s: &mut Self, p: &Plan| s.puts(p).is_none_or(|l| l.iter().any(|q| { let mut q = *q; q.s = [0.0, q.long]; let k = q.block(); s.blocked(&k) })); if !hit(self, &one) { return; }
        for d in 1..=20 { for a in 0..3 { let c = b.from[a] as usize; let l = self.lines[a][c]; if b.to[a] as usize != c || l.hi <= l.lo + 1e-6 { continue; } for s in [-1.0, 1.0] { let to = p.lines[a][c] + s * d as f64 * 0.02; if to < l.lo - 0.0199 || to > l.hi + 0.0199 { continue; } one.lines = p.lines; self.slide(&mut one, a, c, to); if !hit(self, &one) { p.lines = one.lines; return; } } } }
    }
    /// A line and its twin count as one.
    fn one(&self, a: usize, c: usize) -> usize { if self.ask.mirror.is_some_and(|m| m.0 == a) { c.min(self.lines[a][c].twin) } else { c } }
    /// One change, by chance.
    fn change(&mut self, rng: &mut Rng, p: &Plan) -> Option<Plan> {
        let mut q = p.clone(); let n = q.bars.len(); let u = rng.uni(); let u = if n > 0 && self.calm > 0.0 && rng.uni() < self.calm { let v = rng.uni(); if v < 0.35 { 0.5 } else if v < 0.4 { 0.63 } else if v < 0.6 { 0.7 } else if v < 0.98 { 0.95 } else { 0.99 } } else { u }; if n == 0 || (u < 0.22 && n < 24) { let b = self.stick(rng, p)?; q.bars.push(b);
            // Often two alike have to go in at once, one at each end, and what they cross has to move up a layer for them.
            let v = rng.uni(); let flat: Vec<usize> = (0..3).filter(|&a| b.from[a] == b.to[a]).collect(); if v < 0.4 { let a = flat[Self::any(rng, flat.len())]; let j = Self::any(rng, self.lines[a].len()) as u8; if j != b.from[a] { let mut c = b; c.from[a] = j; c.to[a] = j; if let Some(c) = self.fair(c) { if c != b { q.bars.push(c); } } } } if rng.uni() < 0.4 { let a = flat[Self::any(rng, flat.len())]; q.flip[a] ^= 1 << self.one(a, b.from[a] as usize); } for i in n..q.bars.len() { self.dodge(&mut q, i); } return Some(q); } let i = Self::any(rng, n);
        if u < 0.36 { q.bars.remove(i); } else if u < 0.46 { q.bars[i] = self.stick(rng, p)?; }
        else if u < 0.60 { let b = &mut q.bars[i]; let v = rng.uni(); if v < 0.25 { b.grip = Self::grip(rng); } else if v < 0.5 { b.wide = !b.wide; } else { b.sold = self.size(rng); } }
        else if u < 0.66 { let (a, b) = (q.bars[i].sold, self.size(rng)); for x in &mut q.bars { if x.sold == a { x.sold = b; } } }
        else if u < 0.78 { let a = Self::any(rng, 3); let c = self.one(a, q.bars[i].from[a] as usize); if rng.uni() < 0.6 { q.flip[a] ^= 1 << c; } else { q.side[a] ^= 1 << c; } }
        else if u < 0.92 { let b = &mut q.bars[i]; let a = Self::any(rng, 3); let j = Self::any(rng, self.lines[a].len()) as u8; if rng.uni() < 0.5 { b.from[a] = j; } else { b.to[a] = j; } if rng.uni() < 0.5 && b.runs().is_none_or(|r| r.0 != a) { b.from[a] = j; b.to[a] = j; } *b = self.fair(*b)?; }
        else if u < 0.97 { if self.moves.is_empty() { return None; } let (a, i) = self.moves[Self::any(rng, self.moves.len())]; let x = &self.lines[a][i]; let to = if rng.uni() < 0.3 { x.lo + rng.uni() * (x.hi - x.lo) } else { q.lines[a][i] + (rng.uni() - 0.5) * 0.12 }; self.slide(&mut q, a, i, to); }
        else { let l: Vec<usize> = (0..self.spot.len()).filter(|&h| self.spot[h].len() > 1).collect(); if l.is_empty() { return None; } let h = l[Self::any(rng, l.len())]; q.pick[h] = Self::any(rng, self.spot[h].len()) as u8; }
        Some(q)
    }
    /// Moves a line of the grid, and its twin with it, to whole millimetres.
    fn slide(&self, p: &mut Plan, a: usize, i: usize, to: f64) { let l = &self.lines[a][i]; let x = ((to * 1000.0).round() / 1000.0).clamp(l.lo, l.hi); p.lines[a][i] = x; if let Some((m, c)) = self.ask.mirror { if m == a { if l.twin == i { p.lines[a][i] = l.at; } else { p.lines[a][l.twin] = 2.0 * c - x; } } } }
    fn start(&self) -> Plan { Plan { bars: vec![], lines: std::array::from_fn(|a| self.lines[a].iter().map(|l| l.at).collect()), pick: vec![0; self.ask.holds.len()], flip: [0; 3], side: [0; 3] } }
    /// Every plan one step away, always in the same order.
    fn steps(&self, p: &Plan) -> Vec<Plan> {
        let mut o = vec![]; let sizes: Vec<u8> = if self.brisk { self.handy.clone() } else { (0..self.ask.sold.len() as u8).collect() }; let mut with = |f: &dyn Fn(&mut Plan)| { let mut q = p.clone(); f(&mut q); if q == *p { return; } for b in &mut q.bars { match self.fair(*b) { Some(x) => *b = x, None => return } } o.push(q); };
        for i in 0..p.bars.len() { with(&|q| { q.bars.remove(i); }); for g in 1..4 { with(&|q| q.bars[i].grip ^= g); } for &c in &sizes { for w in [false, true] { with(&|q| { q.bars[i].sold = c; q.bars[i].wide = w; }); } } with(&|q| q.bars[i].wide ^= true); for a in 0..3 { for j in 0..self.lines[a].len() as u8 { with(&|q| { q.bars[i].from[a] = j; q.bars[i] = q.bars[i].tidy(); }); with(&|q| { q.bars[i].to[a] = j; q.bars[i] = q.bars[i].tidy(); }); with(&|q| { if q.bars[i].from[a] == q.bars[i].to[a] { q.bars[i].from[a] = j; q.bars[i].to[a] = j; } }); } } }
        let mut kinds: Vec<u8> = p.bars.iter().map(|b| b.sold).collect(); kinds.sort(); kinds.dedup(); for a in kinds { for &b in &sizes { for flip in [false, true] { with(&|q| for x in &mut q.bars { if x.sold == a { x.sold = b; x.wide ^= flip; } }); } } } for &b in &sizes { with(&|q| for x in &mut q.bars { x.sold = b; }); }
        for a in 0..3 { for i in 0..self.lines[a].len() { with(&|q| q.flip[a] ^= 1 << i); with(&|q| q.side[a] ^= 1 << i); if self.lines[a][i].hi > self.lines[a][i].lo + 1e-6 { for d in [0.04, 0.02, 0.01, 0.005, 0.002, 0.001] { for s in [-1.0, 1.0] { with(&|q| { let x = q.lines[a][i] + s * d; self.slide(q, a, i, x); }); } } } } } for h in 0..self.spot.len() { for j in 0..self.spot[h].len() as u8 { if self.spot[h].len() > 1 { with(&|q| q.pick[h] = j); } } } o
    }
    /// Whether a stick from here to there would lie across one that's there already, or run past a hold. One that touches nothing is never any use, and this is far quicker than laying it down.
    fn meets(&self, p: &Plan, b: &Bar) -> bool {
        let at = |q: &[u8; 3]| -> [f64; 3] { std::array::from_fn(|a| p.lines[a][q[a] as usize]) }; let (f, t) = (at(&b.from), at(&b.to)); let slack = 0.05;
        for c in p.bars.iter().flat_map(|c| [Some(*c), self.twin(c)]).flatten() { for a in 0..3 { if b.from[a] != b.to[a] || c.from[a] != c.to[a] || b.from[a] != c.from[a] { continue; } let (u, v) = ((a + 1) % 3, (a + 2) % 3); let (g, h) = (at(&c.from), at(&c.to)); let (e, k) = ([t[u] - f[u], t[v] - f[v]], [h[u] - g[u], h[v] - g[v]]); let x = e[0] * k[1] - e[1] * k[0]; let (le, lk) = (slant(e[0], e[1]), slant(k[0], k[1])); if x.abs() < 0.15 * le * lk { continue; } let d = [g[u] - f[u], g[v] - f[v]]; let (s, w) = ((d[0] * k[1] - d[1] * k[0]) / x * le, (d[0] * e[1] - d[1] * e[0]) / x * lk); if s > -slack && s < le + slack && w > -slack && w < lk + slack { return true; } } }
        self.spot.iter().enumerate().any(|(h, s)| matches!(self.ask.holds[h].kind, Kind::Pad(_)) && { let q = &s[p.pick[h] as usize]; let x = at(q); (0..3).all(|a| if b.from[a] == b.to[a] { b.from[a] == q[a] } else { x[a] > f[a].min(t[a]) - slack && x[a] < f[a].max(t[a]) + slack }) })
    }
    /// Every plan with one more stick, in a size it has already. If it's just out of reach of one that's there, that one gets longer.
    fn more(&mut self, p: &Plan, places: &[([u8; 3], [u8; 3])], like: Option<u8>) -> Vec<Plan> {
        let mut kinds: Vec<u8> = like.map_or_else(|| p.bars.iter().map(|b| b.sold).collect(), |k| vec![k]); kinds.sort(); kinds.dedup(); let Some(&big) = kinds.iter().max_by(|a, b| self.ask.sold[**a as usize].w.total_cmp(&self.ask.sold[**b as usize].w)) else { return vec![] }; let mut o = vec![]; for (from, to) in places { let b = Bar { from: *from, to: *to, sold: 0, wide: false, grip: 0 }; if p.bars.iter().any(|x| (x.from, x.to) == (b.from, b.to)) { continue; } let mut on: Vec<Plan> = vec![]; if self.meets(p, &b) { on.push(p.clone()); }
            for i in 0..p.bars.len() { let c = p.bars[i]; let Some((d, _)) = c.runs() else { continue }; if d == 3 || from[d] != to[d] || c.from[d] == from[d] || c.to[d] == from[d] { continue; } let at = |j: u8| p.lines[d][j as usize]; let (x, u, v) = (at(from[d]), at(c.from[d]), at(c.to[d])); if (x - u) * (x - v) <= 0.0 { continue; } let mut c = c; if (x - u).abs() < (x - v).abs() { c.from[d] = from[d]; } else { c.to[d] = from[d]; } let Some(c) = self.fair(c) else { continue }; let mut q = p.clone(); q.bars[i] = c; if self.meets(&Plan { bars: vec![c], ..q.clone() }, &b) { on.push(q); } }
            for mut on in on { let n = on.bars.len(); on.bars.push(Bar { sold: big, wide: true, ..b }); self.dodge(&mut on, n); let turns: Vec<usize> = (0..3).filter(|&a| from[a] == to[a] && on.bars[..n].iter().any(|c| c.from[a] == c.to[a] && self.one(a, c.from[a] as usize) == self.one(a, from[a] as usize) && c.runs().is_none_or(|r| r.0 == 3 || from[r.0] == to[r.0]))).collect(); for sold in &kinds { for wide in [false, true] { let mut q = on.clone(); q.bars[n] = Bar { sold: *sold, wide, ..b }; for &a in &turns { let mut f = q.clone(); f.flip[a] ^= 1 << self.one(a, from[a] as usize); o.push(f); } o.push(q); } } } } o
    }
    /// Every plan with the layers on one line the other way round, and another line moved with them.
    fn turned(&self, p: &Plan) -> Vec<Plan> { let used = |a: usize, i: usize| p.bars.iter().any(|b| [b.from, b.to].iter().any(|q| self.one(a, q[a] as usize) == i)); let mut o = vec![]; for a in 0..3 { for i in (0..self.lines[a].len()).filter(|&i| self.one(a, i) == i && used(a, i)) { for side in [false, true] { let mut q = p.clone(); if side { q.side[a] ^= 1 << i; } else { q.flip[a] ^= 1 << i; } for &(b, j) in self.moves.iter().filter(|m| used(m.0, m.1)) { for d in [-0.2, -0.1, -0.05, 0.05, 0.1, 0.2] { let mut r = q.clone(); let x = r.lines[b][j] + d; self.slide(&mut r, b, j, x); if r.lines != q.lines { o.push(r); } } } } } } o }
    /// Every plan with two more sticks, alike and side by side, on two lines: a stand often needs a cross piece at each end before either is any use.
    fn pairs(&mut self, p: &Plan, places: &[([u8; 3], [u8; 3])]) -> Vec<Plan> {
        let mut kinds: Vec<u8> = p.bars.iter().map(|b| b.sold).collect(); kinds.sort(); kinds.dedup(); let Some(&big) = kinds.iter().max_by(|a, b| self.ask.sold[**a as usize].w.total_cmp(&self.ask.sold[**b as usize].w)) else { return vec![] }; let mut o = vec![]; let n = p.bars.len();
        for (from, to) in places { let b = Bar { from: *from, to: *to, sold: big, wide: true, grip: 0 }; if !self.meets(p, &b) { continue; } for a in (0..3).filter(|&a| from[a] == to[a]) { for j in from[a] + 1..self.lines[a].len() as u8 { let mut c = b; c.from[a] = j; c.to[a] = j; let Some(c) = self.fair(c) else { continue }; if c == b || !self.meets(p, &c) || p.bars.iter().any(|x| [(b.from, b.to), (c.from, c.to)].contains(&(x.from, x.to))) { continue; }
            let mut on = p.clone(); on.bars.extend([b, c]); self.dodge(&mut on, n); self.dodge(&mut on, n + 1); for &sold in &kinds { for wide in [false, true] { let mut q = on.clone(); q.bars[n] = Bar { sold, wide, ..b }; q.bars[n + 1] = Bar { sold, wide, ..c }; if let Some(f) = (0..3).find(|&f| f != a && from[f] == to[f]) { let mut r = q.clone(); r.flip[f] ^= 1 << self.one(f, from[f] as usize); o.push(r); } o.push(q); } } } } } o
    }
    /// Moves only the lines, one or two at a time, bigger bits first. Two, because what's best is often a ridge: further out with one means further in with another.
    fn shift(&mut self, mut p: Plan, mut e: f64) -> (Plan, f64) {
        let used = |p: &Plan, (a, i): (usize, usize)| p.bars.iter().any(|b| [b.from, b.to].iter().any(|q| self.one(a, q[a] as usize) == i)); let moves: Vec<(usize, usize)> = self.moves.iter().copied().filter(|m| used(&p, *m)).collect(); let k = moves.len(); let mut ways: Vec<Vec<(usize, f64)>> = vec![]; for i in 0..k { for s in [-1.0, 1.0] { ways.push(vec![(i, s)]); } } for i in 0..k { for j in 0..i { for s in [-1.0, 1.0] { for t in [-1.0, 1.0] { ways.push(vec![(i, s), (j, t)]); } } } }
        for d in [0.04, 0.02, 0.01, 0.005, 0.002, 0.001] { for _ in 0..12 { if self.looks > self.stop { return (p, e); } let mut better = false; for w in &ways { let mut q = p.clone(); for &(m, s) in w { let (a, i) = moves[m]; let x = q.lines[a][i] + s * d; self.slide(&mut q, a, i, x); } if q == p { continue; } let x = self.score(&q, e - 1e-6); if x < e - 1e-6 { p = q; e = x; better = true; } } if !better { break; } } }
        // Then all of them together, by chance.
        if k > 2 && !self.brisk { let mut rng = Rng::new(self.ask.seed ^ 0x51); for d in [0.04, 0.02, 0.01, 0.005, 0.003] { let mut dry = 0; while dry < 30 { let mut q = p.clone(); for &(a, i) in &moves { let x = q.lines[a][i] + (rng.uni() * 2.0 - 1.0) * d; self.slide(&mut q, a, i, x); } dry += 1; if q == p { continue; } let x = self.score(&q, e - 1e-6); if x < e - 1e-6 { p = q; e = x; dry = 0; } } } } (p, e)
    }
    /// Adds whatever stick helps most, over and over, until everything is held and it all joins up.
    fn finish(&mut self, mut p: Plan) -> (Plan, f64) { let places = self.places.clone(); let mut e = self.score(&p, f64::INFINITY); loop { if self.seen.get(&Self::key(&p)).is_none_or(|w| w.lack == 0.0) { return (p, e); } let mut best = None; for both in [false, true] { let l = if both { self.pairs(&p, &places) } else { self.more(&p, &places, None) }; for q in l { let x = self.score(&q, e - 1e-6); if x < e - 1e-6 { e = x; best = Some(q); } } if best.is_some() { break; } } match best { Some(q) => p = q, None => return (p, e) } } }
    /// Polishes, then tries one more stick anywhere, layers the other way round, one stick for another, and two more at once. Last, whatever would be cheaper but is a bit too weak gets a go at moving its lines. Until nothing helps, or it has had its looks.
    fn settle(&mut self, p: Plan) -> (Plan, f64) {
        let places = self.places.clone(); let (mut p, mut e) = self.polish(p); loop { let mut best: Option<Plan> = None;
            // One that holds already only gets dearer with more in it.
            let whole = self.seen.get(&Self::key(&p)).is_some_and(|w| w.lack == 0.0 && w.bad == 0.0 && w.over <= 1e-9);
            for stage in 0..4 { if self.looks > self.stop { return (p, e); } if whole && (stage == 0 || stage == 3) { continue; }
                let l: Vec<Plan> = match stage { 0 => self.more(&p, &places, None), 1 => self.turned(&p), 2 => { let mut o = vec![]; for i in 0..p.bars.len() { let mut l = p.clone(); let k = l.bars.remove(i).sold; o.extend(self.more(&l, &places, Some(k))); } o } _ => self.pairs(&p, &places) };
                for q in l { let x = self.score(&q, e - 1e-6); if x < e - 1e-6 { e = x; best = Some(q); } } if best.is_some() { break; } }
            if best.is_none() { let mut near: Vec<(f64, Plan)> = vec![]; for q in self.steps(&p) { let x = self.weigh(&q, e + 25.0, e - 0.02); if x < e - 1e-6 { e = x; best = Some(q); } else if x.is_finite() { near.push((x, q)); } } near.sort_by(|a, b| a.0.total_cmp(&b.0)); near.truncate(if self.brisk { 4 } else { 12 }); if best.is_none() { for (x, q) in near { let (q, x) = self.shift(q, x); if x < e - 1e-6 { e = x; best = Some(q); break; } } } }
            match best { Some(q) => (p, e) = self.polish(q), None => return (p, e) } }
    }
    /// Takes any single step that helps, going round and round them until none does.
    fn polish(&mut self, mut p: Plan) -> (Plan, f64) {
        let mut e = self.score(&p, f64::INFINITY); loop {
            let mut l = self.steps(&p); let (mut k, mut dry) = (0, 0); while dry < l.len() { if self.looks > self.stop { return (p, e); } if k >= l.len() { k = 0; } let x = self.score(&l[k], e - 1e-6); if x < e - 1e-6 { p = l.swap_remove(k); e = x; l = self.steps(&p); dry = 0; } else { dry += 1; } k += 1; }
            let (q, x) = self.shift(p.clone(), e); if x < e - 1e-6 { p = q; e = x; } else { return (p, e); } }
    }
    /// Heats it up and lets it cool: at first nearly any change will do, at the end only a better one. At first the wood it doesn't use costs nothing either, so it can go from one set of whole lengths to the next. It gives back the best it saw on the way down.
    fn anneal(&mut self, rng: &mut Rng, mut p: Plan, hot: f64, steps: usize, calm: f64) -> Plan {
        self.rough = ROUGH; self.calm = calm; let mut e = 0.0; let mut top = (p.clone(), f64::INFINITY); for it in 0..steps { let done = it as f64 / steps as f64; let heat = hot * (COLD / hot).powf(done); if it % 50 == 0 { self.firm = FIRM * done; self.soft = 1.0 - done; e = self.score(&p, f64::INFINITY); }
            let Some(q) = self.change(rng, &p) else { continue }; let most = e - heat * rng.uni().max(1e-300).ln(); let x = self.score(&q, most); if x <= most { p = q; e = x; } if done > 0.5 { let all = self.known(&p).map_or(f64::INFINITY, |w| w.cost(FIRM, 0.0)); if all < top.1 - 1e-9 { top = (p.clone(), all); } } }
        self.rough = usize::MAX; self.soft = 0.0; self.calm = 0.0; self.firm = FIRM; if top.1.is_finite() { top.0 } else { p }
    }
    /// Whether it has everything it needs and nothing past its limits.
    fn sound(&mut self, p: &Plan) -> bool { self.score(p, f64::INFINITY); self.seen.get(&Self::key(p)).is_some_and(|w| w.lack == 0.0 && w.bad == 0.0 && w.over <= 1e-9) }
    /// Comes down from `p` for so many looks, then stops where it is.
    fn down(&mut self, p: Plan, looks: usize) -> (Plan, f64) { self.stop = self.looks + looks; let r = self.settle(p); self.stop = usize::MAX; r }
    /// One start: lines anywhere, no sticks yet, and sizes out of one set.
    fn begin(&mut self, rng: &mut Rng, set: usize) -> (Plan, f64) {
        let mut p = self.start(); for (a, i) in self.moves.clone() { let l = self.lines[a][i]; self.slide(&mut p, a, i, l.from[0] + rng.uni() * (l.from[1] - l.from[0])); }
        self.set = set % self.sets.len(); let p = self.anneal(rng, p, HOT, self.ask.steps, 0.0); self.set = usize::MAX; self.finish(p)
    }
    /// Puts one in with the rest, the best first. Of two with sticks in the same places, whatever their sizes, only the better one stays, so that what's kept stays different.
    fn keep(pool: &mut Vec<(Plan, f64)>, q: (Plan, f64)) { let at = |p: &Plan| { let mut l: Vec<_> = p.bars.iter().map(|b| (b.from, b.to)).collect(); l.sort(); l }; let mine = at(&q.0); match pool.iter_mut().find(|x| at(&x.0) == mine) { Some(x) => if q.1 < x.1 { *x = q; }, None => pool.push(q) } pool.sort_by(|a, b| a.1.total_cmp(&b.1)); pool.truncate(POOL); }
    /// Another one out of one or two that are there already, mostly the best: one end of one with the other end of another, often in other sizes, warmed up a little and cooled again.
    fn child(&mut self, rng: &mut Rng, pool: &[(Plan, f64)], n: usize) -> (Plan, f64) {
        let pick = |rng: &mut Rng| (rng.uni() * rng.uni() * pool.len() as f64) as usize; let (a, b) = (pick(rng), pick(rng)); let mut p = pool[a].0.clone(); if a != b { for _ in 0..12 { let q = self.splice(rng, &pool[a].0, &pool[b].0); if q.bars.is_empty() { continue; } self.score(&q, f64::INFINITY); if self.known(&q).is_some_and(|w| w.lack == 0.0) { p = q; break; } } }
        if rng.uni() < DRESSED { self.set = n % self.sets.len(); let mut d = p.clone(); for _ in 0..12 { d = self.dress(rng, p.clone()); if self.lay(&d, f64::INFINITY, LESS * pool[0].1).is_some() { break; } self.set = Self::any(rng, self.sets.len()); } p = d; }
        let p = self.anneal(rng, p, WARM, SHAKE, CALM); self.set = usize::MAX; let p = if self.known(&p).is_none_or(|w| w.lack > 0.0) { self.finish(p).0 } else { p }; self.down(p, SETTLE)
    }
    /// Rounds of short starts, each from other places for the lines: far better than one long one. Once two of them hold, children, until a good many in a row are no better. The best first.
    fn starts(&mut self) -> Vec<(Plan, f64)> {
        let mut rng = Rng::new(self.ask.seed); let mut pool: Vec<(Plan, f64)> = vec![]; self.brisk = true; for _ in 0..self.ask.rounds.max(1) { let mut new = vec![]; for n in 0..self.ask.starts.max(1) { let q = self.begin(&mut rng, n); Self::keep(&mut new, q); } for q in new.iter_mut().take(DOWN) { *q = self.down(q.0.clone(), LOOKS); } for q in new { Self::keep(&mut pool, q); } if pool.clone().iter().filter(|q| self.sound(&q.0)).count() >= HOLD { break; } }
        let mut dry = 0; for n in 0..CHILDREN { if dry == DRY { break; } let low = pool[0].1; let q = self.child(&mut rng, &pool, n); Self::keep(&mut pool, q); dry = if pool[0].1 < low - 0.01 { 0 } else { dry + 1 }; } pool
    }
    /// One end of one plan with the other end of another. Where everything lies in one plane, there's only one line across it, and so no two ends that way.
    fn splice(&self, rng: &mut Rng, p: &Plan, o: &Plan) -> Plan {
        let a = Self::any(rng, 3); let Some(a) = (0..3).map(|k| (a + k) % 3).find(|&a| self.lines[a].len() > 1) else { return p.clone() }; let n = self.lines[a].len(); let mut l = p.lines[a]; l.sort_by(f64::total_cmp); let k = Self::any(rng, n - 1); let cut = (l[k] + l[k + 1]) / 2.0; let low = |q: &Plan, i: usize| q.lines[a][i] < cut; let pair = |i: usize| if self.ask.mirror.is_some_and(|m| m.0 == a) { self.lines[a][i].twin } else { i };
        let span = rng.uni() < 0.5; let mut r = p.clone(); r.bars.clear(); for (q, mine) in [(p, true), (o, false)] { for b in &q.bars { let (u, v) = (low(q, b.from[a] as usize), low(q, b.to[a] as usize)); let take = if u != v { mine == span } else { u == mine }; if take && !r.bars.iter().any(|x| (x.from, x.to) == (b.from, b.to)) { r.bars.push(*b); } } }
        for i in 0..n { if !low(o, i) && !low(p, i) { r.lines[a][i] = o.lines[a][i]; r.lines[a][pair(i)] = o.lines[a][pair(i)]; let c = self.one(a, i); r.flip[a] = r.flip[a] & !(1 << c) | o.flip[a] & 1 << c; r.side[a] = r.side[a] & !(1 << c) | o.side[a] & 1 << c; } } for b in (0..3).filter(|b| *b != a) { if rng.uni() < 0.5 { r.lines[b] = o.lines[b]; r.flip[b] = o.flip[b]; r.side[b] = o.side[b]; } } r
    }
    /// A stick that's nearly level or upright, but not quite, looks like a mistake and is a nuisance to mark out. It's put straight if that costs next to nothing.
    fn straight(&mut self, (mut p, mut e): (Plan, f64)) -> (Plan, f64) {
        let most = e + NEAT; for i in 0..p.bars.len() { let b = p.bars[i]; let Some((3, n)) = b.runs() else { continue }; let rise = |a: usize| (p.lines[a][b.from[a] as usize] - p.lines[a][b.to[a] as usize]).abs(); let (u, v) = ((n + 1) % 3, (n + 2) % 3); let (a, c) = if rise(u) < rise(v) { (u, v) } else { (v, u) }; if rise(a) > NEARLY * rise(c) { continue; } let mut best: Option<(Plan, f64)> = None;
            for j in [b.from[a], b.to[a]] { for wide in [false, true] { let mut q = p.clone(); let mut x = Bar { wide, ..b }; x.from[a] = j; x.to[a] = j; let Some(x) = self.fair(x) else { continue }; q.bars[i] = x; let x = self.score(&q, f64::INFINITY); let (q, x) = if x > most { self.shift(q, x) } else { (q, x) }; if x <= most && best.as_ref().is_none_or(|b| x < b.1) { best = Some((q, x)); } } } if let Some(b) = best { (p, e) = b; } } (p, e)
    }
    /// The best two looked at properly, then the best of those with every size there is.
    fn search(&mut self, pool: &mut Vec<(Plan, f64)>) -> (Plan, f64) {
        self.brisk = true; for q in pool.iter_mut().take(2) { *q = self.down(q.0.clone(), 2 * LOOKS); } pool.sort_by(|a, b| a.1.total_cmp(&b.1)); let q = self.down(pool[0].0.clone(), 8000); self.brisk = false; pool[0] = self.settle(q.0); let q = pool[0].clone(); self.straight(q)
    }
}

// ---- what comes out ----
/// A finished stick: its middle, its three ways in rows (along it, across its wide face, across its thin one), how long it is, and which one to buy.
#[derive(Clone, Copy, Debug)] pub struct Stick { pub at: V3, pub turn: M3, pub long: f64, pub sold: usize }
/// Screws through one stick (`a`) into another, at spots in the plane between them, going `into` it.
#[derive(Clone, Debug)] pub struct Screwed { pub a: usize, pub b: usize, pub into: V3, pub at: Vec<V3>, pub fix: usize }
#[derive(Clone, Debug)] pub struct Made { pub sticks: Vec<Stick>, pub joints: Vec<Screwed>, /** For each hold: which stick, and which way of holding it. */ pub on: Vec<(usize, usize)>, pub feet: Vec<V3>, pub price: f64, pub kg: f64, /** Whole lengths to buy, and the pieces out of each. */ pub bought: Vec<(usize, Vec<f64>)>, /** What the proof found. */ pub proof: Proof, /** How many plans it looked at, and how many it worked out in full. */ pub looks: usize, pub solves: usize }
/// Why there's nothing: no stick reaches these holds, the sticks don't join up, there's no way through, or the best there was is this much too weak.
#[derive(Clone, Debug)] pub enum Stuck { Asked(String), Bare(Vec<usize>), Loose, Blocked, Weak(Use), /** It was fine by the search's sums, but not by the proof's. */ Unproved(Use), Faulty(String) }
impl Stuck {
    /// How far it got before that stopped it: the reason that got furthest is the one worth telling somebody.
    fn far(&self) -> f64 { match self { Stuck::Asked(_) => 0.0, Stuck::Bare(l) => 1.0 - 0.01 * l.len() as f64, Stuck::Loose => 2.0, Stuck::Blocked => 3.0, Stuck::Faulty(_) => 4.0, Stuck::Weak(u) | Stuck::Unproved(u) => 5.0 + 1.0 / u.share.max(1.0) } }
}
impl Ask {
    pub fn best(&self) -> Result<Made, Stuck> {
        if self.sold.is_empty() || self.sold.len() > 120 { return Err(Stuck::Asked("There has to be something to buy.".into())); } if self.holds.is_empty() { return Err(Stuck::Asked("There's nothing to hold.".into())); } if self.moments.iter().flat_map(|m| &m.on).any(|p| p.0 >= self.holds.len()) || self.still.iter().any(|s| s.0.max(s.1) >= self.holds.len()) { return Err(Stuck::Asked("A push is on a hold that isn't there.".into())); }
        let mut s = Seek::new(self); if s.lines.iter().any(|l| l.len() > LINES) { return Err(Stuck::Asked("There are too many places to join.".into())); } let mut pool = s.starts();
        // The finer sums have the last word. Whatever turns out to work harder than the light ones said is held to that much less, and the search goes on from where it was.
        let mut last = None; for _ in 0..5 { let (p, _) = s.search(&mut pool); let (mut m, light) = match s.made(&p) { Ok(x) => x, Err(e) => { if let Some(u) = last { return Err(Stuck::Unproved(u)); } return Err(pool.iter().filter_map(|q| s.made(&q.0).err()).fold(e, |a, b| if b.far() > a.far() { b } else { a })); } }; let sure = self.tried(&m, true).map_err(Stuck::Faulty)?; if let Some(f) = sure.faults.first() { return Err(Stuck::Faulty(f.clone())); }
            let over: Vec<Use> = sure.uses.iter().filter(|u| u.share > 1.0).copied().collect(); if over.is_empty() { m.proof = sure; return Ok(m); } last = Some(over[0]);
            for u in over { let k = u.by as usize; let was = light.iter().find(|w| w.by == u.by).map_or(1.0, |w| w.share) / s.tight[k]; s.tight[k] = s.tight[k].max(1.01 * u.share / was.max(1e-6)); }
            s.seen.clear(); for q in &mut pool { q.1 = s.score(&q.0, f64::INFINITY); } pool.sort_by(|a, b| a.1.total_cmp(&b.1)); }
        Err(Stuck::Unproved(last.unwrap()))
    }
}
impl Seek<'_> {
    fn made(&mut self, p: &Plan) -> Result<(Made, Vec<Use>), Stuck> {
        let l = self.lay(p, f64::INFINITY, f64::INFINITY).ok_or(Stuck::Loose)?; if l.bare + l.off > 0 { return Err(Stuck::Bare((0..l.on.len()).filter(|&h| l.on[h].is_none() && !matches!(self.ask.holds[h].kind, Kind::Hand)).collect())); } if l.loose > 0 { return Err(Stuck::Loose); } if l.bad + self.crowded(&l) > 0.0 || l.puts.iter().any(|q| self.blocked(&q.block())) { return Err(Stuck::Blocked); }
        let uses = self.strength(&l, f64::INFINITY).0; if let Some(u) = uses.first() { if u.share > 1.0 + 1e-6 { return Err(Stuck::Weak(*u)); } }
        let sticks = l.puts.iter().map(|q| { let [a, b] = q.sides(); let (w, t) = if a.1 >= b.1 { (a.0, b.0) } else { (b.0, a.0) }; let t = if q.dir.cross(w).dot(t) < 0.0 { -t } else { t }; Stick { at: q.mid(), turn: M3(q.dir, w, t), long: q.long(), sold: q.sold } }).collect();
        let joints = l.laps.iter().map(|q| { let p = &l.puts[q.i]; let c = p.across(q.n).0; let at = q.spots[..q.count].iter().map(|s| q.at + p.dir * s[0] + c * s[1]).collect(); let (a, b) = if q.first { (q.i, q.j) } else { (q.j, q.i) }; Screwed { a, b, into: V3::axis(q.n) * q.into, at, fix: q.fix.id } }).collect();
        let mut on: Vec<(usize, usize)> = vec![]; for (h, hold) in self.ask.holds.iter().enumerate() { on.push((l.on[h].unwrap_or_else(|| (0..l.puts.len()).min_by(|a, b| { let d = |i: usize| (l.puts[i].mid() - hold.at).norm(); d(*a).total_cmp(&d(*b)) }).unwrap()), p.pick[h] as usize)); }
        Ok((Made { sticks, joints, on, feet: l.feet.clone(), price: l.price, kg: l.heft.kg, bought: l.bought.clone(), proof: Proof::default(), looks: self.looks, solves: self.solves }, uses))
    }
}

// ---- the proof ----
/// What a finished thing does, worked out again from nothing but its sticks, holes and screws.
#[derive(Clone, Debug, Default)] pub struct Proof { pub uses: Vec<Use>, /** What's wrong with how it goes together, in words. */ pub faults: Vec<String>, /** How far each hold moves against its partner, m. */ pub moved: Vec<f64>, /** How much of the pushes it takes to make it slide, and to lift it: 1 is all of them. */ pub loose: P, pub nodes: usize }
/// Two sticks lying on each other, as the proof sees them: the way from the first into the second, and the corners of the flat bit they share.
struct Face { n: V3, z: V3, line: Vec<V3> }
/// The flat bit two blocks share where they touch along `n`, or nothing.
fn face(a: &Block, b: &Block, n: V3) -> Option<Face> {
    let side = |k: &Block, n: V3| (0..3).find(|&i| k.way[i].dot(n).abs() > 0.999); let (i, j) = (side(a, n)?, side(b, n)?); let top = a.at.dot(n) + a.half[i]; if (b.at.dot(n) - b.half[j] - top).abs() > 2e-4 { return None; }
    let flat = |k: &Block, i: usize| { let (u, v) = (k.way[(i + 1) % 3] * k.half[(i + 1) % 3], k.way[(i + 2) % 3] * k.half[(i + 2) % 3]); let c = k.at + n * (top - k.at.dot(n)); [c + u + v, c - u + v, c - u - v, c + u - v] };
    let mut l = flat(a, i).to_vec(); for k in [(j + 1) % 3, (j + 2) % 3] { for s in [1.0, -1.0] { let w = b.way[k] * s; let c = b.at.dot(w) + b.half[k]; let mut o = vec![]; for q in 0..l.len() { let (p, r) = (l[q], l[(q + 1) % l.len()]); let (x, y) = (p.dot(w) - c, r.dot(w) - c); if x <= 0.0 { o.push(p); } if (x < 0.0 && y > 0.0) || (x > 0.0 && y < 0.0) { o.push(p + (r - p) * (x / (x - y))); } } l = o; if l.len() < 3 { return None; } } }
    Some(Face { n, z: a.way[(i + 1) % 3], line: l })
}
impl Face {
    /// Spots spread evenly over it, and how much of it each stands for, m2.
    fn spots(&self, k: usize) -> (Vec<V3>, f64) { let (u, v) = (self.z, self.n.cross(self.z)); let c = self.line[0]; let q: Vec<P> = self.line.iter().map(|p| [(*p - c).dot(u), (*p - c).dot(v)]).collect(); let m = q.len(); let area = (0..m).map(|i| { let (a, b) = (q[i], q[(i + 1) % m]); a[0] * b[1] - a[1] * b[0] }).sum::<f64>() / 2.0; let sg = area.signum();
        let (lo, hi) = q.iter().fold(([f64::INFINITY; 2], [f64::NEG_INFINITY; 2]), |(lo, hi), p| ([lo[0].min(p[0]), lo[1].min(p[1])], [hi[0].max(p[0]), hi[1].max(p[1])])); let mut o = vec![]; for i in 0..k { for j in 0..k { let p = [lo[0] + (hi[0] - lo[0]) * (i as f64 + 0.5) / k as f64, lo[1] + (hi[1] - lo[1]) * (j as f64 + 0.5) / k as f64]; if (0..m).all(|i| { let (a, b) = (q[i], q[(i + 1) % m]); sg * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) >= 0.0 }) { o.push(c + u * p[0] + v * p[1]); } } } let n = o.len().max(1) as f64; (o, area.abs() / n) }
}
impl Ask {
    fn boxes(&self, m: &Made) -> Vec<Block> { m.sticks.iter().map(|s| { let k = &self.sold[s.sold]; Block { at: s.at, way: [s.turn.0, s.turn.1, s.turn.2], half: [s.long / 2.0, k.w / 2.0, k.t / 2.0] } }).collect() }
    /// The screw a joint uses, found again by how thick its two sticks are the way it goes.
    fn screw(&self, m: &Made, j: &Screwed) -> Option<Fix> { let kind = |i: usize| { let s = &m.sticks[i]; let k = &self.sold[s.sold]; if s.turn.1.dot(j.into).abs() > 0.99 { Some(k.kind[0]) } else if s.turn.2.dot(j.into).abs() > 0.99 { Some(k.kind[1]) } else { None } }; self.fix.get(kind(j.a)?)?.get(kind(j.b)?)?.iter().find(|f| f.id == j.fix).copied() }
    /// The holes in it: which stick, where, which way and how wide.
    fn holes(&self, m: &Made) -> Vec<(usize, V3, V3, f64)> { self.holds.iter().zip(&m.on).flat_map(|(h, &(i, k))| match &h.kind { Kind::Pad(p) => p.get(k).map_or(vec![], |p| p.holes.iter().map(|(c, d)| (i, p.at + *c, p.out, *d)).collect()), _ => vec![] }).collect() }
    /// Everything about it somebody could check with a ruler.
    fn faults(&self, m: &Made, b: &[Block]) -> Vec<String> {
        let mut o: Vec<String> = vec![]; let mut say = |t: &str| if !o.iter().any(|x| x == t) { o.push(t.into()); }; let n = b.len(); let hair = 1.5e-4;
        for i in 0..n { for j in i + 1..n { if b[i].bites(&b[j]) > 2.5e-4 { say("Two of its sticks run into each other."); } } for a in 0..3 { let (c, r) = (b[i].at.at(a), b[i].reach(V3::axis(a))); if c - r < self.lo.at(a) - 1e-3 || c + r > self.hi.at(a) + 1e-3 { say("A stick goes outside the room there is."); } } if self.keep.iter().any(|k| k.hits(&b[i], 4e-4)) { say("A stick is where something else has to be."); } if m.sticks[i].long > self.sold[m.sticks[i].sold].long + 1e-9 { say("A stick is longer than any the shop sells."); } }
        let mut cut: Vec<(usize, f64)> = m.bought.iter().flat_map(|(k, l)| l.iter().map(move |x| (*k, *x))).collect(); for s in &m.sticks { match cut.iter().position(|c| c.0 == s.sold && (c.1 - s.long).abs() < 1e-6) { Some(i) => { cut.swap_remove(i); } None => say("A stick isn't on the list of what to buy.") } } if m.bought.iter().any(|(k, l)| l.iter().sum::<f64>() + (l.len() - 1) as f64 * self.kerf > self.sold[*k].long + 1e-9) { say("The pieces don't fit in the lengths it buys."); }
        let mut up: Vec<usize> = (0..n).collect(); fn root(up: &[usize], mut i: usize) -> usize { while up[i] != i { i = up[i]; } i } let holes = self.holes(m);
        for j in &m.joints { let (x, y) = (root(&up, j.a), root(&up, j.b)); up[x] = y; let Some(f) = self.screw(m, j) else { say("A joint has a screw that doesn't suit its sticks."); continue }; if face(&b[j.a], &b[j.b], j.into).is_none() { say("Two sticks that are screwed together don't touch."); } if j.at.len() < 2 { say("A joint has one screw, so it can turn like a hinge."); }
            for (k, p) in j.at.iter().enumerate() { for i in [j.a, j.b] { let q = &b[i]; let d = *p - q.at; if q.half[0] - d.dot(q.way[0]).abs() < f.end - hair { say("A screw is too near the end of a stick."); } for w in 1..3 { if q.way[w].dot(j.into).abs() < 0.5 && q.half[w] - d.dot(q.way[w]).abs() < f.side - hair { say("A screw is too near the side of a stick."); } } for h in holes.iter().filter(|h| h.0 == i) { let t = |i: usize| { let q = &b[i]; (0..3).map(|k| q.half[k] * q.way[k].dot(j.into).abs()).sum::<f64>() * 2.0 }; if apart([*p - j.into * t(j.a), *p + j.into * t(j.b)], [h.1 + h.2 * 0.1, h.1 - h.2 * 0.1]) < h.3 / 2.0 + f.side - hair { say("A screw goes too near a hole."); } } } for r in &j.at[..k] { if (*p - *r).norm() < f.apart - hair { say("Two screws are too near each other."); } } } }
        if (1..n).any(|i| root(&up, i) != root(&up, 0)) { say("The sticks don't all join up."); }
        for (h, &(i, k)) in self.holds.iter().zip(&m.on) { if let Kind::Pad(p) = &h.kind { let p = &p[k]; let q = &b[i]; let Some(w) = (0..3).find(|&w| q.way[w].dot(p.out).abs() > 0.99) else { say("A hold is on a slope."); continue }; let c = (q.at - p.at).dot(p.out); if !p.suits(c - q.half[w], c + q.half[w], hair) { say("A stick isn't where a hold needs its face."); } if p.room.iter().any(|r| { let r = p.clear(r, q); (0..n).any(|j| j != i && r.bites(&b[j]) > 2.5e-4) }) { say("A stick is where a nut, a screw's head or a spanner has to go."); } if p.line.iter().any(|v| { let d = p.at + *v - q.at; (0..3).any(|a| a != w && d.dot(q.way[a]).abs() > q.half[a] + hair) }) || (w != 0 && p.holes.iter().any(|(v, _)| (p.at + *v - q.at).dot(q.way[0]).abs() > q.half[0] - p.past + hair)) { say("There isn't enough stick round a hold."); } } } o
    }
    /// Builds it again and works it: every stick cut in four or more, every screw a spring by itself, faces that push but don't pull, feet the same, less stuff beside each hole. Every moment, then the worst ones for bowing.
    pub fn prove(&self, m: &Made) -> Result<Proof, String> { self.tried(m, false) }
    /// `quick`: one that's too weak already isn't tried for bowing as well. It goes back to the search either way.
    fn tried(&self, m: &Made, quick: bool) -> Result<Proof, String> {
        if m.sticks.is_empty() || m.on.len() != self.holds.len() || m.sticks.iter().any(|s| s.sold >= self.sold.len()) || m.joints.iter().any(|j| j.a.max(j.b) >= m.sticks.len() || j.a == j.b) || m.on.iter().any(|o| o.0 >= m.sticks.len()) { return Err("There's nothing whole to prove.".into()); }
        let b = self.boxes(m); let faults = self.faults(m, &b); let st = self.stuff; let holes = self.holes(m); let faces: Vec<Option<Face>> = m.joints.iter().map(|j| face(&b[j.a], &b[j.b], j.into)).collect(); let beds: Vec<(Vec<V3>, f64)> = faces.iter().map(|f| f.as_ref().map_or((vec![], 0.0), |f| f.spots(5))).collect();
        let mut foot = 0; let spot: Vec<V3> = self.holds.iter().zip(&m.on).map(|(h, o)| match &h.kind { Kind::Foot { .. } => { foot += 1; m.feet.get(foot - 1).copied().unwrap_or(h.at) } Kind::Pad(p) => p.get(o.1).map_or(h.at, |p| p.at), _ => h.at }).collect(); let feet: Vec<usize> = (0..spot.len()).filter(|&h| matches!(self.holds[h].kind, Kind::Foot { .. })).collect(); let mu = self.holds.iter().filter_map(|h| if let Kind::Foot { mu, .. } = h.kind { Some(mu) } else { None }).fold(f64::INFINITY, f64::min);
        // Where each stick is cut: at everything that happens on it, and often enough in between.
        let mut f = Frame::default(); let mut ids: Vec<Vec<(f64, usize)>> = vec![]; let mut of: Vec<(usize, f64, f64)> = vec![];
        for (i, q) in b.iter().enumerate() { let s = |p: V3| (p - q.at).dot(q.way[0]).clamp(-q.half[0], q.half[0]); let mut l = vec![-q.half[0], q.half[0]]; for j in m.joints.iter().filter(|j| j.a == i || j.b == i) { l.extend(j.at.iter().map(|p| s(*p))); } for (h, o) in m.on.iter().enumerate() { if o.0 == i { l.push(s(spot[h])); } } for h in holes.iter().filter(|h| h.0 == i && h.2.dot(q.way[0]).abs() < 0.5) { l.extend([s(h.1) - h.3 / 2.0, s(h.1) + h.3 / 2.0]); }
            l.sort_by(f64::total_cmp); /* Any nearer than this, and the numbers get too far apart to add up. */ let near = (q.half[0] / 125.0).max(2.4e-3); let mut k: Vec<f64> = vec![l[0]]; for x in &l[1..] { if *x - k[k.len() - 1] > near { k.push(*x); } } let last = k.len() - 1; if q.half[0] - k[last] > 1e-9 { if last > 0 { k[last] = q.half[0]; } else { k.push(q.half[0]); } } let most = (q.half[0] / 2.0).min(0.06); let mut all = vec![k[0]]; for w in k.windows(2) { let c = ((w[1] - w[0]) / most).ceil().max(1.0) as usize; for c in 1..c + 1 { all.push(w[0] + (w[1] - w[0]) * c as f64 / (((w[1] - w[0]) / most).ceil().max(1.0))); } }
            let k = &self.sold[m.sticks[i].sold]; let sec = if k.wall > 0.0 { Section::tube(k.w, k.wall, st.e, st.g, st.rho) } else { Section::bar(k.w, k.t, st.e, st.g, st.rho) }; let id: Vec<(f64, usize)> = all.iter().map(|x| (*x, f.node(q.at + q.way[0] * *x))).collect(); for w in id.windows(2) { f.member(w[0].1, w[1].1, sec, q.way[2]); of.push((i, w[0].0, w[1].0)); }
            // A breath of a spring on each, N/m and N·m/rad, so there's an answer when one can swing on its only screw, when nothing presses two of them together, or when all of it goes over. All the pushes add up to nothing, so it carries nothing. Any softer against turning, and it would drown in the rounding next to a thick stick.
            if b.len() > 1 || !feet.is_empty() { for k in [0, id.len() - 1] { f.rests.push((id[k].1, [0.5, 0.5, 0.5, 0.05, 0.05, 0.05])); } } ids.push(id); }
        let near = |i: usize, p: V3| { let s = (p - b[i].at).dot(b[i].way[0]); ids[i].iter().min_by(|a, b| (a.0 - s).abs().total_cmp(&(b.0 - s).abs())).unwrap().1 }; let node: Vec<usize> = spot.iter().zip(&m.on).map(|(p, o)| near(o.0, *p)).collect();
        // What only pushes or only pulls: `up` is one for a screw, which only holds when it's pulled, and minus one for a face or a foot.
        let mut ties: Vec<Tie> = vec![]; let mut one: Vec<(usize, f64, f64)> = vec![]; let mut screws: Vec<(usize, usize, Fix)> = vec![]; for (c, j) in m.joints.iter().enumerate() { let Some(x) = self.screw(m, j) else { continue }; let u = j.into.side(); let turn = M3(u, j.into.cross(u), j.into); for p in &j.at { screws.push((ties.len(), c, x)); one.push((ties.len(), x.kp, 1.0)); ties.push(Tie { a: near(j.a, *p), b: near(j.b, *p), at: *p, turn, k: [x.ks, x.ks, 0.0, 0.0, 0.0, 0.0] }); } let thick = |i: usize| (1..3).map(|w| 2.0 * b[i].half[w] * b[i].way[w].dot(j.into).abs()).sum::<f64>(); let bed = 2.0 * st.soft / (thick(j.a) + thick(j.b)); for p in &beds[c].0 { one.push((ties.len(), bed * beds[c].1, -1.0)); ties.push(Tie { a: near(j.a, *p), b: near(j.b, *p), at: *p, turn, k: [0.0; 6] }); } }
        for (h, i) in feet.iter().map(|h| (*h, node[*h])) { let Kind::Foot { r, .. } = self.holds[h].kind else { continue }; let g = f.node(spot[h] - V3::Z * 0.01); f.fixed[g] = [true; 6]; one.push((ties.len(), foot_firm(&st, r), -1.0)); ties.push(Tie { a: g, b: i, at: spot[h], turn: M3::I, k: [0.0; 6] }); }
        let heft = Heft::of(b.iter().enumerate().map(|(i, q)| { let k = &self.sold[m.sticks[i].sold]; let full = if k.wall > 0.0 { let sec = Section::tube(k.w, k.wall, 1.0, 1.0, 1.0); sec.a / (k.w * k.t) } else { 1.0 }; (*q, st.rho * full) }).collect::<Vec<_>>().into_iter()); let floor = Floor::new(heft, &m.feet, mu); let straight = Straight::of(&self.still, &feet, &spot);
        // Something that floats is held at one spot in the middle. Its pushes add up to nothing, so that spot takes none of them: it only stops the whole of it from drifting off, or from turning round as it bows.
        if feet.is_empty() { let k = (0..f.nodes.len()).min_by(|a, b| (f.nodes[*a] - heft.at).norm().total_cmp(&(f.nodes[*b] - heft.at).norm())).unwrap(); f.fixed[k] = [true; 6]; }
        // Beside a hole the two bits left over carry it all.
        let less: Vec<[f64; 4]> = of.iter().map(|&(i, s0, s1)| { let q = &b[i]; let mut o = [1.0f64; 4]; let mine: Vec<(f64, f64, f64, usize)> = holes.iter().filter(|h| h.0 == i && h.2.dot(q.way[0]).abs() < 0.5).map(|h| { let k = if h.2.dot(q.way[1]).abs() > 0.5 { 2 } else { 1 }; let d = h.1 - q.at; (d.dot(q.way[0]), d.dot(q.way[k]), h.3, k) }).collect();
            for h in &mine { if s1 < h.0 - h.2 / 2.0 + 1e-6 || s0 > h.0 + h.2 / 2.0 - 1e-6 { continue; } let k = h.3; let w = 2.0 * q.half[k]; let mut cut: Vec<P> = mine.iter().filter(|g| g.3 == k && (g.0 - h.0).abs() < (g.2 + h.2) / 2.0 - 1e-6).map(|g| [g.1 - g.2 / 2.0, g.1 + g.2 / 2.0]).collect(); cut.sort_by(|a, b| a[0].total_cmp(&b[0])); let (mut at, mut l) = (-w / 2.0, vec![]); for [a, b] in cut { if a > at { l.push((a.min(w / 2.0) - at, (a.min(w / 2.0) + at) / 2.0)); } at = at.max(b); } if at < w / 2.0 { l.push((w / 2.0 - at, (w / 2.0 + at) / 2.0)); }
                let a: f64 = l.iter().map(|x| x.0).sum(); if a < w * 0.02 { return [50.0; 4]; } let mid = l.iter().map(|x| x.0 * x.1).sum::<f64>() / a; let i2: f64 = l.iter().map(|(h, c)| h.powi(3) / 12.0 + h * (c - mid).powi(2)).sum(); let z = i2 / (w / 2.0 + mid.abs()); let (flat, deep) = (w / a, w * w / 6.0 / z); for (o, x) in o.iter_mut().zip([flat, if k == 1 { flat } else { deep }, if k == 1 { deep } else { flat }, flat]) { *o = o.max(x); } } o }).collect();
        let mut uses: Vec<Use> = vec![]; let weak = std::cell::Cell::new(false); let mut see = |by: By, what: usize, share: f64, moment: usize| { let share = if share.is_finite() { share } else { 99.0 }; if share > 1.0 { weak.set(true); } match uses.iter_mut().find(|u| u.by == by) { Some(u) => if share > u.share { *u = Use { by, share, what, moment }; }, None => uses.push(Use { by, share, what, moment }) } }; let mut moved = vec![0.0f64; self.still.len()]; let mut on: Vec<bool> = vec![true; one.len()]; let (mut back, mut shares) = (vec![], vec![]); let mut squeezed: Vec<(f64, usize, Vec<bool>, Case)> = vec![]; let mut loose = [f64::INFINITY; 2]; let nodes = f.nodes.len(); let mut kept: HashMap<Vec<bool>, Solved> = HashMap::new();
        let push = |q: &Moment| q.on.iter().fold((V3::ZERO, V3::ZERO), |(r, m), (h, f, t)| (r + *f, m + self.holds[*h].at.cross(*f) + *t));
        for (c, q) in self.moments.iter().enumerate() {
            let (r, t) = push(q); let (sure, spinup) = floor.back(r, t, q.spin, &mut back, &mut shares); let mut case = Case { loads: vec![], felt: sure }; let mut put = |n: usize, p: V3, g: V3, t: V3| case.loads.push((n, g, t + (p - f.nodes[n]).cross(g)));
            for (h, g, t) in &q.on { put(node[*h], self.holds[*h].at, *g, *t); } for (h, g) in feet.iter().zip(&back) { put(node[*h], spot[*h], v3(g.x, g.y, 0.0), V3::ZERO); }
            if spinup.norm() + q.spin.norm() > 1e-9 { let more = |p: V3| { let r = p - heft.at; -spinup.cross(r) - q.spin.cross(q.spin.cross(r)) }; for e in &f.members { let (p, s) = (f.nodes[e.a], f.nodes[e.b]); let l = (s - p).norm(); let x = (s - p) * (1.0 / l); let z = e.up; let y = z.cross(x); let k = e.sec.rho * e.sec.a; let (a, b) = (more(p) * k, more(s) * k); let j = |w: V3| x * (w.dot(x) * (e.sec.iy + e.sec.iz)) + y * (w.dot(y) * e.sec.iy) + z * (w.dot(z) * e.sec.iz); let t = (j(spinup) + q.spin.cross(j(q.spin))) * (-e.sec.rho * l / 2.0); put(e.a, p, (a * 7.0 + b * 3.0) * (l / 20.0), x.cross(a * 3.0 + b * 2.0) * (l * l / 60.0) + t); put(e.b, s, (a * 3.0 + b * 7.0) * (l / 20.0), x.cross(a * 2.0 + b * 3.0) * (-l * l / 60.0) + t); } }
            // Whatever only pushes lets go when it would have to pull, and takes hold again when it's pressed, until nothing changes.
            let mut was: Vec<Vec<bool>> = vec![]; let a = loop {
                if !kept.contains_key(&on) { let mut l = ties.clone(); for ((i, k, _), on) in one.iter().zip(&on) { l[*i].k[2] = if *on { *k } else { 0.0 }; } if kept.len() > 6 { kept.clear(); } kept.insert(on.clone(), f.solve_tied(&l)?); } let a = f.load(&kept[&on], &case); let open: Vec<f64> = one.iter().map(|(i, _, up)| up * Tie { k: [0.0, 0.0, 1.0, 0.0, 0.0, 0.0], ..ties[*i] }.carries(&f.nodes, &a.move_)[2]).collect(); let next: Vec<bool> = open.iter().map(|x| *x > 0.0).collect(); if next == on || was.len() > 24 { break a; } was.push(on.clone());
                // Going round in circles: only the one that's most wrong changes.
                if was.contains(&next) { let i = (0..on.len()).filter(|&i| next[i] != on[i]).max_by(|a, b| open[*a].abs().total_cmp(&open[*b].abs())).unwrap(); on[i] = next[i]; } else { on = next; } };
            let ok = st.knots * if q.long { st.long } else { st.ok }; let mut squeeze = 0.0f64;
            for (k, (e, &(i, ..))) in f.members.iter().zip(&of).enumerate() {
                let s = &e.sec; let l = (f.nodes[e.b] - f.nodes[e.a]).norm(); let [m0, m1, n0, n1] = a.bend[k]; let z = less[k]; let twist = s.g * s.j / l * (V3::from(&a.move_[e.b][3..]) - V3::from(&a.move_[e.a][3..])).dot(b[i].way[0]); let across = ((m1 - m0) / l).hypot((n1 - n0) / l);
                let (up, side) = (m0.abs().max(m1.abs()) * s.cz / s.iy * z[1], n0.abs().max(n1.abs()) * s.cy / s.iz * z[2]); let pull = a.axial[k].abs() / s.a * z[0] + if s.round { up.hypot(side) } else { up + side }; let tear = twist.abs() / s.wt + s.sh * across / s.a * z[3];
                see(By::Strength, i, (pull / ok).hypot(tear / (st.shear * ok)), c); squeeze = squeeze.max(-a.axial[k] * (2.0 * b[i].half[0]).powi(2) / (s.e * s.iy.min(s.iz))); }
            for &(k, j, x) in &screws { let t = &a.tied[k]; see(By::Screws, j, (t[0].hypot(t[1]) / x.shear).hypot(t[2].max(0.0) / x.pull.max(1e-9)) / if q.long { x.long } else { 1.0 }, c); }
            let mv = |h: usize| { let u = &a.move_[node[h]]; let w = V3::from(&u[3..]); (V3::from(u) + w.cross(spot[h] - f.nodes[node[h]]), w) }; for (j, (_, _, most)) in self.still.iter().enumerate() { let d = straight[j].far(&mv); moved[j] = moved[j].max(d); see(By::Sag, j, d / most, c); }
            if !feet.is_empty() { let s = floor.steady(r, t); loose = [loose[0].min(s.slides), loose[1].min(s.lifts)]; let [x, y] = Seek::stands(s, q.always); see(By::Tips, 0, x, c); see(By::Slides, 0, y, c); }
            squeezed.push((squeeze, c, on.clone(), case)); }
        if quick && weak.get() { uses.sort_by(|a, b| b.share.total_cmp(&a.share)); return Ok(Proof { uses, faults, moved, loose, nodes }); }
        // Bowing is worked out in full for the two moments that squeeze a stick hardest for its length. What's pressed stays pressed. Faces that have come apart are a hair apart, so whatever closes as it bows, to one side or the other, holds as well. A bow comes back either way round, so each is turned the way the last one went. Its feet stay where they are, since going over and sliding have their own sums.
        let first = one.len() - feet.len(); let tied = |on: &[bool]| { let mut l = ties.clone(); for (n, ((i, k, _), on)) in one.iter().zip(on).enumerate() { l[*i].k[2] = if *on { *k } else { 0.0 }; if n >= first { l[*i].k[0] = *k; l[*i].k[1] = *k; } } l };
        squeezed.sort_by(|a, b| b.0.total_cmp(&a.0)); for (squeeze, c, mut on, case) in squeezed.into_iter().take(2) { see(By::Bows, 0, 0.0, c); if squeeze <= 0.0 { continue; } on[first..].fill(true); let bow = |on: &[bool]| -> Result<Option<(f64, Vec<[f64; 6]>)>, String> { let s = f.solve_tied(&tied(on))?; Ok(f.buckle(&s, &f.load(&s, &case))) }; /* Both sides start from the same sum. */ let start = bow(&on)?; for side in [1.0, -1.0] { let mut now = on.clone(); let mut least = f64::INFINITY; let mut last: Vec<[f64; 6]> = vec![];
            for k in 0..8 { let Some((x, mut shape)) = (if k == 0 { start.clone() } else { bow(&now)? }) else { least = f64::INFINITY; break }; least = x; if shape.iter().zip(&last).map(|(a, b)| (0..6).map(|i| a[i] * b[i]).sum::<f64>()).sum::<f64>() < 0.0 { shape.iter_mut().flatten().for_each(|x| *x = -*x); } last = shape.clone(); let open: Vec<f64> = one.iter().map(|(i, _, up)| side * up * Tie { k: [0.0, 0.0, 1.0, 0.0, 0.0, 0.0], ..ties[*i] }.carries(&f.nodes, &shape)[2]).collect(); let top = open.iter().fold(0.0f64, |a, b| a.max(b.abs())); let next: Vec<bool> = on.iter().zip(&open).map(|(on, x)| *on || *x > top * 1e-6).collect(); if next == now { break; } now = next; }
            see(By::Bows, 0, BOWS / least.max(1e-9), c); } }
        uses.sort_by(|a, b| b.share.total_cmp(&a.share));
        Ok(Proof { uses, faults, moved, loose, nodes })
    }
}

// ---- what the page calls ----
use crate::abi::{give, list, oops};
struct Read<'a>(&'a [f64]);
impl Read<'_> { fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let n = self.n(); if n.is_finite() && n >= 0.0 { n as usize } else { 0 } } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) } fn p(&mut self) -> P { [self.n(), self.n()] } fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() } }
/// The question, as one long list in metres, newtons, pascals and dollars, in the order of the fields above.
fn asked(r: &mut Read) -> Result<Ask, String> {
    let stuff = Stuff { e: r.n(), g: r.n(), soft: r.n(), rho: r.n(), ok: r.n(), long: r.n(), shear: r.n(), knots: r.n() }; let kinds = r.k(); if kinds > 400 { return Err("There are too many thicknesses.".into()); } let sold = r.many(|r| Sold { w: r.n(), t: r.n(), long: r.n(), price: r.n(), cut: r.n(), kind: [r.k(), r.k()], wall: r.n() });
    let fix = (0..kinds).map(|_| (0..kinds).map(|_| r.many(|r| Fix { shear: r.n(), pull: r.n(), ks: r.n(), kp: r.n(), end: r.n(), side: r.n(), apart: r.n(), cost: r.n(), long: r.n(), id: r.k() })).collect()).collect();
    let holds = r.many(|r| { let at = r.v(); Hold { at, kind: match r.k() { 0 => Kind::Pad(r.many(|r| Pad { at: r.v(), out: r.v(), line: r.many(|r| r.v()), deep: r.p(), sits: match r.k() { 0 => Sits::Face, 1 => Sits::Behind, _ => Sits::Middle }, holes: r.many(|r| (r.v(), r.n())), past: r.n(), room: r.many(|r| (Block { at: r.v(), way: [r.v(), r.v(), r.v()], half: [r.n(), r.n(), r.n()] }, r.k() == 1)), cost: (0..kinds).map(|_| r.n()).collect() })), 1 => Kind::Foot { x: r.p(), y: r.p(), mu: r.n(), r: r.n() }, _ => Kind::Hand } } });
    let moments = r.many(|r| Moment { on: r.many(|r| (r.k(), r.v(), r.v())), spin: r.v(), long: r.k() == 1, always: r.k() == 1 }); let still = r.many(|r| (r.k(), r.k(), r.n())); let keep = r.many(|r| Keep::new(r.many(|r| [r.v(), r.v(), r.v()]))); let (lo, hi) = (r.v(), r.v()); let (axis, at) = (r.n(), r.n());
    let q = Ask { stuff, sold, fix, holds, moments, still, keep, lo, hi, mirror: if (0.0..3.0).contains(&axis) { Some((axis as usize, at)) } else { None }, gram: r.n(), kerf: r.n(), seed: r.k() as u64, starts: r.k(), steps: r.k(), rounds: r.k() };
    if q.steps == 0 || !q.kerf.is_finite() || q.sold.iter().any(|s| s.kind[0].max(s.kind[1]) >= kinds || !(s.w > 0.0 && s.t > 0.0 && s.long > 0.0)) || q.holds.iter().any(|h| matches!(&h.kind, Kind::Pad(p) if p.is_empty())) || ![q.stuff.e, q.stuff.g, q.stuff.soft, q.stuff.rho, q.stuff.ok, q.stuff.long, q.stuff.shear, q.stuff.knots].iter().all(|x| *x > 0.0) { return Err("The list of holds, sizes and pushes stops short.".into()); } Ok(q)
}
fn text(o: &mut Vec<f64>, s: &str) { o.push(s.chars().count() as f64); o.extend(s.chars().map(|c| c as u32 as f64)); }
fn one(o: &mut Vec<f64>, u: &Use) { o.extend([u.by as usize as f64, u.share, u.what as f64, u.moment as f64]); }
fn proved(o: &mut Vec<f64>, p: &Proof) { o.push(p.uses.len() as f64); for u in &p.uses { one(o, u); } o.push(p.moved.len() as f64); o.extend(&p.moved); o.extend(p.loose); o.push(p.nodes as f64); o.push(p.faults.len() as f64); for f in &p.faults { text(o, f); } }
/// The best set of sticks there is for the question. One, then the sticks, the joints, what each hold is on, the feet, $, kg, what to buy, the proof and how much it looked at. Or nought, and why not.
#[no_mangle] pub extern "C" fn sticks_best(p: *const f64, n: usize) -> usize {
    let q = match asked(&mut Read(list(p, n))) { Ok(q) => q, Err(e) => return oops(e) }; let m = match q.best() { Ok(m) => m, Err(e) => { let mut o = vec![0.0]; match &e { Stuck::Asked(s) => return oops(s.clone()), Stuck::Bare(l) => { o.extend([1.0, l.len() as f64]); o.extend(l.iter().map(|h| *h as f64)); } Stuck::Loose => o.push(2.0), Stuck::Blocked => o.push(3.0), Stuck::Weak(u) => { o.push(4.0); one(&mut o, u); } Stuck::Unproved(u) => { o.push(5.0); one(&mut o, u); } Stuck::Faulty(s) => { o.push(6.0); text(&mut o, s); } } return give(o); } };
    let mut o = vec![1.0, m.sticks.len() as f64]; let v = |o: &mut Vec<f64>, p: V3| o.extend([p.x, p.y, p.z]); for s in &m.sticks { v(&mut o, s.at); v(&mut o, s.turn.0); v(&mut o, s.turn.1); v(&mut o, s.turn.2); o.extend([s.long, s.sold as f64]); } o.push(m.joints.len() as f64); for j in &m.joints { o.extend([j.a as f64, j.b as f64]); v(&mut o, j.into); o.push(j.at.len() as f64); for p in &j.at { v(&mut o, *p); } o.push(j.fix as f64); } o.push(m.on.len() as f64); for (i, k) in &m.on { o.extend([*i as f64, *k as f64]); } o.push(m.feet.len() as f64); for p in &m.feet { v(&mut o, *p); } o.extend([m.price, m.kg, m.bought.len() as f64]); for (k, l) in &m.bought { o.extend([*k as f64, l.len() as f64]); o.extend(l); } proved(&mut o, &m.proof); o.extend([m.looks as f64, m.solves as f64]); give(o)
}
/// Somebody's own sticks, proved: the question, then the sticks, joints, holds, feet and what's bought, laid out as `sticks_best` gives them.
#[no_mangle] pub extern "C" fn sticks_prove(p: *const f64, n: usize) -> usize {
    let mut r = Read(list(p, n)); let q = match asked(&mut r) { Ok(q) => q, Err(e) => return oops(e) }; let r = &mut r;
    let m = Made { sticks: r.many(|r| Stick { at: r.v(), turn: M3(r.v(), r.v(), r.v()), long: r.n(), sold: r.k() }), joints: r.many(|r| Screwed { a: r.k(), b: r.k(), into: r.v(), at: r.many(|r| r.v()), fix: r.k() }), on: r.many(|r| (r.k(), r.k())), feet: r.many(|r| r.v()), price: 0.0, kg: 0.0, bought: r.many(|r| (r.k(), r.many(|r| r.n()))), proof: Proof::default(), looks: 0, solves: 0 };
    match q.prove(&m) { Ok(p) => { let mut o = vec![]; proved(&mut o, &p); give(o) } Err(e) => oops(e) }
}
