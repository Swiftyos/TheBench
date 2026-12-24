//! In what order a design comes apart, with room for the tool each time. Backwards, that's the order to build it. Lengths in mm.
//! Two pieces in place only ever have a few things to say to each other: does this one meet that one if it goes this way? That never changes as others are taken off,
//! so it's worked out once and kept as bits. What's left is sorting: whatever block each other in a ring come off together, and one that nothing blocks comes off first.
//! After R. H. Wilson and J.-C. Latombe, "Geometric reasoning about mechanical assembly", Artificial Intelligence 71 (1994).
//! Taking something away never puts anything in the way, so whichever piece goes first, the rest still comes apart if it ever could.
use crate::{math::*, touch::{between, Body, Desk, Pose, Shape, Tri}}; use std::{collections::{BinaryHeap, HashMap, HashSet}, rc::Rc};

/// One piece where it stands. A soft one bends: a cord, a cloth, a cable, a belt. It stretches enough to come off the end of what it's round, but it doesn't open.
#[derive(Clone)] pub struct Part<'a> { pub trees: Vec<&'a Shape>, pub at: Pose, pub soft: bool }
/// A tool on a screw: round bars from the head outwards, each a radius and a length, then the room its arm needs: how far it reaches, where it starts, how thick it is, how many degrees it must turn, and how wide its middle is open. A spanner's jaws are open: whatever lies inside its nut, such as the rod the nut is on, is no trouble to it.
#[derive(Clone, Debug, Default)] pub struct Tool { pub stem: Vec<(f64, f64)>, pub swing: Option<[f64; 5]> }
/// What joins some parts. `fixings` are its own screws and nuts, which are parts too. Each place to work at is a point and the way out from it.
#[derive(Clone, Debug, Default)] pub struct Tie { pub holds: Vec<usize>, pub fixings: Vec<usize>, pub never: bool, pub spots: Vec<(V3, V3)>, pub tool: Option<Tool>, pub nuts: Vec<(V3, V3)>, pub nut_tool: Option<Tool> }
/// These parts go this way, this far. Two in a row with the same parts are one thing going round a corner: it's out after the second. What has to be undone first comes with where the tool comes from.
#[derive(Clone, Debug, PartialEq)] pub struct Move { pub parts: Vec<usize>, pub way: V3, pub far: f64, pub undo: Vec<(usize, V3)> }
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Why { /** No room to undo this tie. */ Tie(usize), /** There's room to undo this tie, but not for its screws to come out. */ Shut(usize), /** This part is hemmed in. */ Part(usize), /** This part is drawn into another. */ Into(usize), /** This part is joined to others for good. */ Joined(usize) }
/// What won't come apart. `by` has the part that's stuck, what's in its way, and which way it was going.
#[derive(Clone, Debug)] pub struct Stuck { pub parts: Vec<usize>, pub by: Vec<(usize, usize, V3)>, pub why: Why, /** What's in the way of that. */ pub of: Vec<usize>, /** Ties in there that never come undone. */ pub never: Vec<usize> }
#[derive(Clone, Debug, Default)] pub struct Apart { pub moves: Vec<Move>, pub stuck: Option<Stuck> }
/// Parts that fit each other may be drawn this far into each other and still slide, mm.
pub const HAIR: f64 = 0.15;

/// Some of the parts, one bit each.
#[derive(Clone, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)] struct Set(Vec<u64>);
impl Set {
    fn none(n: usize) -> Set { Set(vec![0; n.div_ceil(64)]) } fn of(n: usize, l: impl IntoIterator<Item = usize>) -> Set { let mut s = Set::none(n); for i in l { s.put(i); } s }
    fn has(&self, i: usize) -> bool { self.0[i / 64] >> (i % 64) & 1 == 1 } fn put(&mut self, i: usize) { self.0[i / 64] |= 1 << (i % 64); }
    fn add(&mut self, o: &Set) { for (a, b) in self.0.iter_mut().zip(&o.0) { *a |= b; } } fn cut(&mut self, o: &Set) { for (a, b) in self.0.iter_mut().zip(&o.0) { *a &= !b; } } fn keep(&mut self, o: &Set) { for (a, b) in self.0.iter_mut().zip(&o.0) { *a &= b; } }
    fn less(&self, o: &Set) -> Set { let mut s = self.clone(); s.cut(o); s } fn both(&self, o: &Set) -> Set { let mut s = self.clone(); s.keep(o); s } fn with(&self, o: &Set) -> Set { let mut s = self.clone(); s.add(o); s }
    fn meets(&self, o: &Set) -> bool { self.0.iter().zip(&o.0).any(|(a, b)| a & b != 0) } fn within(&self, o: &Set) -> bool { self.0.iter().zip(&o.0).all(|(a, b)| a & !b == 0) }
    fn empty(&self) -> bool { self.0.iter().all(|a| *a == 0) } fn len(&self) -> usize { self.0.iter().map(|a| a.count_ones() as usize).sum() }
    fn list(&self) -> Vec<usize> { let mut o = vec![]; for (k, &a) in self.0.iter().enumerate() { let mut a = a; while a != 0 { o.push(k * 64 + a.trailing_zeros() as usize); a &= a - 1; } } o }
}

// ---- a part, drawn in by a hair ----
/// Its triangles where they stand, and its tree: for each box where its two halves start or its triangles, and how many of those. `thin` is about how thick its thinnest shape is.
struct Solid { tri: Vec<[V3; 3]>, node: Vec<(u32, u32)>, mid: Vec<V3>, half: Vec<V3>, thin: f64 }
/// Every corner moved inwards, with its faces the right way out, until each face through it has gone in by half a hair: the other part of any pair does the rest.
fn drawn_in(s: &Shape, hair: f64) -> (Vec<[V3; 3]>, f64) {
    let mut out: Vec<[V3; 3]> = s.tri.iter().map(|t| t.p).collect(); let (v, skin) = s.bulk(); let thick = if skin > 0.0 { 2.0 * v.abs() / skin } else { 0.0 }; let h = (hair / 2.0).min(0.15 * thick) * if v < 0.0 { -1.0 } else { 1.0 }; let right = |mut l: Vec<[V3; 3]>| { if v < 0.0 { for t in &mut l { t.swap(1, 2); } } l }; if h == 0.0 || out.is_empty() { return (right(out), thick); }
    // Corners in the same place are one corner.
    let size = (out.len() * 6).next_power_of_two(); let mut slot = vec![u32::MAX; size]; let mut key: Vec<[i64; 3]> = vec![]; let mut id = Vec::with_capacity(out.len() * 3); let mut count: Vec<u32> = vec![];
    for t in &out { for p in t { let k = [(p.x * 1000.0).round() as i64, (p.y * 1000.0).round() as i64, (p.z * 1000.0).round() as i64]; let mut i = ((k[0].wrapping_mul(0x9E3779B97F4A7C15u64 as i64) ^ k[1].wrapping_mul(0xC2B2AE3D27D4EB4Fu64 as i64) ^ k[2].wrapping_mul(0x165667B19E3779F9)) as u64).wrapping_mul(0xFF51AFD7ED558CCD) as usize >> 20 & (size - 1);
        let c = loop { let c = slot[i]; if c == u32::MAX { slot[i] = key.len() as u32; key.push(k); count.push(0); break key.len() as u32 - 1; } if key[c as usize] == k { break c; } i = (i + 1) & (size - 1); }; count[c as usize] += 1; id.push(c); } }
    let mut from = vec![0u32; key.len() + 1]; for i in 0..key.len() { from[i + 1] = from[i] + count[i]; } let mut at = from.clone(); let mut here = vec![0u32; id.len()]; for (k, &c) in id.iter().enumerate() { here[at[c as usize] as usize] = k as u32; at[c as usize] += 1; }
    // Where a corner of these faces goes, and whether that suits them all.
    let go = |l: &[u32]| -> (V3, bool) {
        let mut n: Vec<V3> = vec![]; for &k in l { let q = s.tri[k as usize / 3].n; if q != V3::ZERO && n.iter().all(|o| o.dot(q) < 0.9999) { n.push(q); } } let (mut a, mut b) = (M3::I * 1e-3, V3::ZERO); for q in &n { a = a + M3(*q * q.x, *q * q.y, *q * q.z); b -= *q * h; }
        let (x, y, z) = (a.1.cross(a.2), a.2.cross(a.0), a.0.cross(a.1)); let det = a.0.dot(x); let m = (x * b.x + y * b.y + z * b.z) * (1.0 / det); let l = m.norm(); let m = if l > 6.0 * h.abs() { m * (6.0 * h.abs() / l) } else { m }; (m, n.iter().all(|q| (q.dot(m) + h) * h.signum() < 0.3 * h.abs()))
    };
    let mut by = vec![V3::ZERO; id.len()]; for c in 0..key.len() { let l = &here[from[c] as usize..from[c + 1] as usize]; let (m, ok) = go(l); if ok { for &k in l { by[k as usize] = m; } continue; }
        // Two bits of the part meet at a point or along an edge there, like the black squares of a chessboard. Each bit's faces are found, and go in by themselves.
        let mut up: Vec<usize> = (0..l.len()).collect(); fn top(up: &[usize], mut i: usize) -> usize { while up[i] != i { i = up[i]; } i } let mut sides: Vec<(u32, usize)> = vec![]; for (x, &k) in l.iter().enumerate() { let (f, i) = (k / 3 * 3, k % 3); sides.push((id[(f + (i + 1) % 3) as usize], x)); sides.push((id[(f + (i + 2) % 3) as usize], x)); } order(&mut sides, Ord::cmp);
        for e in sides.chunk_by(|a, b| a.0 == b.0) { let t = |x: usize| { let k = l[x] as usize; (&s.tri[k / 3], k % 3) }; if e.len() == 2 { let (a, b) = (top(&up, e[0].1), top(&up, e[1].1)); up[a] = b; continue; }
            // More than two faces on one edge: a face goes with the next one round, going through the material.
            for &(o, x) in e { let (f, i) = t(x); let p = f.p[i]; let q = if id[l[x] as usize / 3 * 3 + (i + 1) % 3] == o { (i + 1) % 3 } else { (i + 2) % 3 }; let u = (f.p[q] - p).unit(); let flat = |g: &crate::touch::Tri| { let m = (g.p[0] + g.p[1] + g.p[2]) * (1.0 / 3.0) - p; (m - u * m.dot(u)).unit() }; let (a, d) = (flat(f), -f.n * h.signum()); let turn = |y: usize| { let b = flat(t(y).0); let w = b.dot(d).atan2(b.dot(a)); if w < 1e-6 { w + std::f64::consts::TAU } else { w } };
                if let Some(y) = e.iter().map(|q| q.1).filter(|&y| y != x).min_by(|&a, &b| turn(a).total_cmp(&turn(b))) { let (a, b) = (top(&up, x), top(&up, y)); up[a] = b; } } }
        for x in 0..l.len() { if up[x] == x { let mine: Vec<u32> = (0..l.len()).filter(|&y| top(&up, y) == x).map(|y| l[y]).collect(); let m = go(&mine).0; for k in mine { by[k as usize] = m; } } } }
    for (k, t) in out.iter_mut().enumerate() { for i in 0..3 { t[i] += by[k * 3 + i]; } } (right(out), thick)
}
impl Solid {
    fn new(p: &Part, hair: f64, had: &mut Vec<(*const Shape, (Vec<[V3; 3]>, f64))>) -> Solid {
        let k = p.trees.iter().filter(|t| !t.tri.is_empty()).count(); let mut s = Solid { tri: vec![], node: vec![(0, 0); if k > 1 { 2 * k - 1 } else { k }], mid: vec![], half: vec![], thin: f64::INFINITY }; let mut tops = vec![];
        for t in p.trees.iter().filter(|t| !t.tri.is_empty()) {
            let i = had.iter().position(|h| std::ptr::eq(h.0, *t)).unwrap_or_else(|| { had.push((*t, drawn_in(t, hair))); had.len() - 1 }); let (tri, thick) = &had[i].1; let (n0, t0) = (s.node.len() as u32, s.tri.len() as u32); s.thin = s.thin.min(*thick);
            s.tri.extend(tri.iter().map(|q| q.map(|x| p.at.at(x)))); s.node.extend(t.node.iter().map(|b| (b.kid + if b.num > 0 { t0 } else { n0 }, b.num))); tops.push(s.node[n0 as usize]);
        }
        // Several shapes in one part: a few boxes on top join their trees.
        let mut next = 1; let mut todo = if k > 0 { vec![(0usize, 0usize, k)] } else { vec![] }; while let Some((i, a, n)) = todo.pop() { if n == 1 { s.node[i] = tops[a]; continue; } s.node[i] = (next as u32, 0); let l = n / 2; todo.push((next, a, l)); todo.push((next + 1, a + l, n - l)); next += 2; }
        let b = boxes(&s.node, |i| { let t = &s.tri[i]; let (l, h) = (low(t[0], low(t[1], t[2])), high(t[0], high(t[1], t[2]))); (l, h) }); s.mid = b.iter().map(|b| (b.0 + b.1) * 0.5).collect(); s.half = b.iter().map(|b| (b.1 - b.0) * 0.5).collect(); s
    }
    /// Does any of these triangles come within `r` of a point?
    fn by(&self, x: V3, r: f64, mine: impl Fn(usize) -> bool) -> bool { let mut todo = if self.node.is_empty() { vec![] } else { vec![0u32] }; while let Some(i) = todo.pop() { let d = (x - self.mid[i as usize]).abs() - self.half[i as usize]; if v3(d.x.max(0.0), d.y.max(0.0), d.z.max(0.0)).norm() > r { continue; } let (kid, num) = self.node[i as usize]; if num == 0 { todo.extend([kid, kid + 1]); continue; } if (kid as usize..(kid + num) as usize).any(|k| mine(k) && off(&self.tri[k], x) < r) { return true; } } false }
    /// Goes through every triangle that might be within `r` of a line, between two heights along it, until `f` has seen enough.
    fn along(&self, at: V3, u: V3, z: [f64; 2], r: f64, mut f: impl FnMut(&[V3; 3]) -> bool) -> bool {
        if self.node.is_empty() { return false; } let (m, h) = ((z[0] + z[1]) / 2.0, (z[1] - z[0]) / 2.0); let mut todo = vec![0u32]; while let Some(i) = todo.pop() { let (d, e) = (self.mid[i as usize] - at, self.half[i as usize]); let s = d.dot(u); if (s - m).abs() > h + e.dot(u.abs()) { continue; } let g = r + e.norm(); if d.dot(d) - s * s > g * g { continue; }
            let (kid, num) = self.node[i as usize]; if num == 0 { todo.extend([kid, kid + 1]); continue; } if self.tri[kid as usize..(kid + num) as usize].iter().any(&mut f) { return true; } } false
    }
}
fn low(a: V3, b: V3) -> V3 { v3(a.x.min(b.x), a.y.min(b.y), a.z.min(b.z)) } fn high(a: V3, b: V3) -> V3 { v3(a.x.max(b.x), a.y.max(b.y), a.z.max(b.z)) }
/// The box round each branch of a tree. Halves always come after what they're halves of.
fn boxes(node: &[(u32, u32)], tri: impl Fn(usize) -> (V3, V3)) -> Vec<(V3, V3)> { let big = v3(1.0, 1.0, 1.0) * f64::INFINITY; let mut b = vec![(big, -big); node.len()]; for i in (0..node.len()).rev() { let (kid, num) = node[i]; let (mut l, mut h) = (big, -big); if num > 0 { for t in kid..kid + num { let q = tri(t as usize); l = low(l, q.0); h = high(h, q.1); } } else { for k in [kid, kid + 1] { let q = b[k as usize]; l = low(l, q.0); h = high(h, q.1); } } b[i] = (l, h); } b }

// ---- seen from one end of a line ----
/// A part's triangles and boxes with z along the way things go. Looked at that way, one part meets another if their shadows share some room and any of the other is further on.
struct Flat { tri: Vec<[[f32; 3]; 3]>, b: Vec<[f32; 6]> }
impl Flat {
    /// Only its shadow, held at its far end, or its near one.
    fn end(&self, far: bool) -> Flat { let z = self.b.first().map_or(0.0, |b| b[if far { 5 } else { 2 }]); Flat { tri: self.tri.iter().map(|t| t.map(|p| [p[0], p[1], z])).collect(), b: self.b.iter().map(|b| [b[0], b[1], z, b[3], b[4], z]).collect() } }
}
struct View { u: V3, v: V3, w: V3 }
impl View {
    fn new(w: V3) -> View { let u = if w.z.abs() > 0.99999 { V3::X } else { w.cross(V3::Z).unit() }; let u = (u - w * u.dot(w)).unit(); View { u, v: w.cross(u), w } }
    /// Triangles seen edge on have no shadow. Something solid always has others in front of and behind them, so they're left out: put out of reach.
    fn flat(&self, s: &Solid, o: V3) -> Flat {
        let tri: Vec<[[f32; 3]; 3]> = s.tri.iter().map(|t| { let n = (t[1] - t[0]).cross(t[2] - t[0]); if n.dot(self.w).abs() <= 1e-5 * n.norm() { return [[f32::INFINITY; 3]; 3]; } t.map(|p| { let d = p - o; [d.dot(self.u) as f32, d.dot(self.v) as f32, d.dot(self.w) as f32] }) }).collect(); let mut b = vec![[f32::INFINITY, f32::INFINITY, f32::INFINITY, -f32::INFINITY, -f32::INFINITY, -f32::INFINITY]; s.node.len()];
        for i in (0..b.len()).rev() { let (kid, num) = s.node[i]; let mut q = b[i]; if num > 0 { for t in &tri[kid as usize..(kid + num) as usize] { if t[0][0] == f32::INFINITY { continue; } for p in t { for k in 0..3 { q[k] = q[k].min(p[k]); q[k + 3] = q[k + 3].max(p[k]); } } } } else { for o in [b[kid as usize], b[kid as usize + 1]] { for k in 0..3 { q[k] = q[k].min(o[k]); q[k + 3] = q[k + 3].max(o[k + 3]); } } } b[i] = q; } Flat { tri, b }
    }
}
/// How much further on the second triangle is than the first, least and most, wherever their shadows share room.
fn ahead(a: &[[f32; 3]; 3], c: &[[f32; 3]; 3]) -> Option<(f64, f64)> { ahead_at(a, c).map(|q| (q.0, q.1)) }
/// The same, and the outline they share: how many corners, and where.
fn ahead_at(a: &[[f32; 3]; 3], c: &[[f32; 3]; 3]) -> Option<(f64, f64, usize, [[f64; 3]; 9])> {
    for k in 0..2 { if a[0][k].min(a[1][k]).min(a[2][k]) >= c[0][k].max(c[1][k]).max(c[2][k]) || c[0][k].min(c[1][k]).min(c[2][k]) >= a[0][k].max(a[1][k]).max(a[2][k]) { return None; } }
    let (a, c) = (a.map(|p| p.map(|x| x as f64)), c.map(|p| p.map(|x| x as f64))); let area = |t: &[[f64; 3]; 3]| (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]); let (s, w) = (area(&c), area(&a)); if s.abs() < 1e-6 || w.abs() < 1e-6 { return None; }
    let (mut p, mut q) = ([[0.0f64; 3]; 9], [[0.0f64; 3]; 9]); p[..3].copy_from_slice(&a); let mut n = 3; for e in 0..3 { let (g, h) = (c[e], c[(e + 1) % 3]); let (dx, dy) = ((h[0] - g[0]) * s.signum(), (h[1] - g[1]) * s.signum()); let off = |x: &[f64; 3]| dx * (x[1] - g[1]) - dy * (x[0] - g[0]);
        let mut m = 0; for i in 0..n { let (x, y) = (p[i], p[(i + 1) % n]); let (d, f) = (off(&x), off(&y)); if d >= 0.0 { q[m] = x; m += 1; } if (d > 0.0 && f < 0.0) || (d < 0.0 && f > 0.0) { let k = d / (d - f); q[m] = [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k]; m += 1; } } n = m; std::mem::swap(&mut p, &mut q); if n < 3 { return None; } }
    let mut twice = 0.0; for i in 2..n { twice += (p[i - 1][0] - p[0][0]) * (p[i][1] - p[0][1]) - (p[i - 1][1] - p[0][1]) * (p[i][0] - p[0][0]); } if twice.abs() < 1e-6 { return None; }
    let (e, f) = ([c[1][0] - c[0][0], c[1][1] - c[0][1], c[1][2] - c[0][2]], [c[2][0] - c[0][0], c[2][1] - c[0][1], c[2][2] - c[0][2]]); let (gx, gy) = ((e[2] * f[1] - f[2] * e[1]) / s, (e[0] * f[2] - f[0] * e[2]) / s); let (l, h) = (c[0][2].min(c[1][2]).min(c[2][2]), c[0][2].max(c[1][2]).max(c[2][2]));
    let (mut lo, mut hi) = (f64::INFINITY, -f64::INFINITY); for x in &p[..n] { let d = (c[0][2] + gx * (x[0] - c[0][0]) + gy * (x[1] - c[0][1])).clamp(l, h) - x[2]; lo = lo.min(d); hi = hi.max(d); } Some((lo, hi, n, p))
}
/// Goes down two trees at once, wherever `near` says the boxes matter, until `f` has seen enough of the triangles.
fn both(a: (&Solid, &Flat), c: (&Solid, &Flat), todo: &mut Vec<(u32, u32)>, near: &mut impl FnMut(&[f32; 6], &[f32; 6]) -> bool, f: &mut impl FnMut(&[[f32; 3]; 3], &[[f32; 3]; 3]) -> bool, ask: &mut impl FnMut() -> bool) -> bool {
    if a.0.node.is_empty() || c.0.node.is_empty() { return false; } todo.clear(); todo.push((0, 0)); while let Some((x, y)) = todo.pop() {
        let (p, q) = (&a.1.b[x as usize], &c.1.b[y as usize]); if !near(p, q) { continue; } let ((k, m), (l, n)) = (a.0.node[x as usize], c.0.node[y as usize]);
        if m > 0 && n > 0 { for t in &a.1.tri[k as usize..(k + m) as usize] { for o in &c.1.tri[l as usize..(l + n) as usize] { if f(t, o) { return true; } } } if ask() { return true; } continue; }
        let size = |b: &[f32; 6]| (b[3] - b[0]) + (b[4] - b[1]) + (b[5] - b[2]); if m == 0 && (n > 0 || size(p) > size(q)) { todo.extend([(k, y), (k + 1, y)]); } else { todo.extend([(x, l), (x, l + 1)]); }
    } false
}
fn shadows(a: &[f32; 6], c: &[f32; 6]) -> bool { a[0] < c[3] && c[0] < a[3] && a[1] < c[4] && c[1] < a[4] }
type Seen<'a> = (&'a Solid, &'a Flat);
/// The second can't be nearer than this along z, wherever their shadows share room.
fn least(t: &[[f32; 3]; 3], o: &[[f32; 3]; 3]) -> f64 { (o[0][2].min(o[1][2]).min(o[2][2]) - t[0][2].max(t[1][2]).max(t[2][2])) as f64 }
/// Does the first meet the second if it goes on along z for ever?
fn meets(a: Seen, c: Seen, todo: &mut Vec<(u32, u32)>) -> bool { both(a, c, todo, &mut |a, c| shadows(a, c) && c[5] > a[2], &mut |t, o| t[0][2].min(t[1][2]).min(t[2][2]) < o[0][2].max(o[1][2]).max(o[2][2]) && ahead(t, o).is_some_and(|d| d.1 > 0.0), &mut || false) }
/// How far the first can go along z before it meets the second. Nothing if they're drawn into each other.
fn room(a: Seen, c: Seen, most: f64, todo: &mut Vec<(u32, u32)>) -> f64 {
    let best = std::cell::Cell::new(most); both(a, c, todo, &mut |a, c| shadows(a, c) && c[5] > a[2] && ((c[2] - a[5]) as f64) < best.get(), &mut |t, o| { if least(t, o) >= best.get() { return false; } if let Some((lo, hi)) = ahead(t, o) { if hi > 0.0 { best.set(best.get().min(lo.max(0.0))); } } best.get() <= 0.0 }, &mut || false); best.get()
}
/// Which way a triangle faces along z: up, down or neither.
fn faces(t: &[[f32; 3]; 3]) -> f32 { if t[0][0] == f32::INFINITY { return 0.0; } (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) }
/// How high a triangle is over a point, if it's over it at all.
fn height(t: &[[f32; 3]; 3], x: f64, y: f64) -> Option<f64> { let [a, b, c] = t.map(|p| p.map(|x| x as f64)); let area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if area.abs() < 1e-9 { return None; } let l = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area; let m = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area; (l > -1e-6 && m > -1e-6 && l + m < 1.0 + 1e-6).then(|| a[2] + (b[2] - a[2]) * l + (c[2] - a[2]) * m) }
/// A screw or a nut may be drawn into what it's cut into, so sharing room says nothing. But where it's widest, whatever starts further on is in its way: the wood over a T-nut's flange, the plate under a bolt's head. How far the first can go along z before that. `first` says which of the two is the screw.
/// A thread under a head is no wider than the head, so only faces of the screw that nothing else of it covers count.
fn caught(a: Seen, c: Seen, first: bool, most: f64, todo: &mut Vec<(u32, u32)>) -> f64 {
    let own = if first { a } else { c }; let side = if first { 1.0 } else { -1.0 }; let bare = |x: f64, y: f64, z: f64| { if own.0.node.is_empty() { return true; } let mut l = vec![0u32]; while let Some(i) = l.pop() { let b = &own.1.b[i as usize]; if (b[0] as f64) > x + 1e-6 || (b[3] as f64) < x - 1e-6 || (b[1] as f64) > y + 1e-6 || (b[4] as f64) < y - 1e-6 || (if first { b[5] as f64 } else { -b[2] as f64 }) < z * side + 2e-3 { continue; }
        let (kid, num) = own.0.node[i as usize]; if num == 0 { l.extend([kid, kid + 1]); continue; } if own.1.tri[kid as usize..(kid + num) as usize].iter().any(|t| faces(t) as f64 * side > 0.0 && height(t, x, y).is_some_and(|h| h * side > z * side + 2e-3)) { return false; } } true };
    let best = std::cell::Cell::new(most); both(a, c, todo, &mut |a, c| shadows(a, c) && c[5] > a[2] && ((c[2] - a[5]) as f64) < best.get(), &mut |t, o| { if least(t, o) >= best.get() || faces(t) <= 0.0 || faces(o) >= 0.0 { return false; } let Some((lo, hi, n, p)) = ahead_at(t, o) else { return false }; if hi <= 0.0 || lo >= best.get() { return false; }
        let m = p[..n].iter().fold([0.0; 2], |m, q| [m[0] + q[0] / n as f64, m[1] + q[1] / n as f64]); if std::iter::once(m).chain(p[..n].iter().map(|q| [q[0] * 0.9 + m[0] * 0.1, q[1] * 0.9 + m[1] * 0.1])).any(|q| height(if first { t } else { o }, q[0], q[1]).is_some_and(|z| bare(q[0], q[1], z))) { best.set(lo.max(0.0)); } best.get() <= 0.0 }, &mut || false); best.get()
}
/// Stretches along a line that are taken, in order, none touching the next.
#[derive(Clone, Debug, Default)] struct Taken(Vec<(f64, f64)>);
impl Taken {
    fn has(&self, a: f64, b: f64) -> bool { let i = self.0.partition_point(|s| s.1 < b); i < self.0.len() && self.0[i].0 <= a }
    fn put(&mut self, a: f64, b: f64) { let e = 1e-3; let i = self.0.partition_point(|s| s.1 < a - e); let mut j = i; let (mut l, mut h) = (a, b); while j < self.0.len() && self.0[j].0 <= b + e { l = l.min(self.0[j].0); h = h.max(self.0[j].1); j += 1; } self.0.splice(i..j, [(l, h)]); }
    /// The first stretch that's free, past nothing and up to `most`.
    fn free(&self, most: f64) -> Option<(f64, f64)> { let mut a = 0.0f64; for &(l, h) in &self.0 { if l > a + 0.02 && a < most - 0.02 { return Some((a, l.min(most))); } a = a.max(h); } (a < most - 0.02).then_some((a, most)) }
}
/// Moved over by d along x, does the first triangle then meet the second if it goes on along z? For which d, from and to. The differences between their corners span a solid, and this is a slice of it.
fn blocked(a: &[[f32; 3]; 3], c: &[[f32; 3]; 3]) -> Option<(f64, f64)> {
    let mut q = [[0.0f64; 3]; 9]; for i in 0..3 { for j in 0..3 { for k in 0..3 { q[i * 3 + j][k] = c[j][k] as f64 - a[i][k] as f64; } } } if q.iter().all(|p| p[1] <= 0.0) || q.iter().all(|p| p[1] >= 0.0) || q.iter().all(|p| p[2] <= 0.0) { return None; }
    let mut p = [[0.0f64; 2]; 36]; let mut n = 0; for i in 0..9 { for j in i + 1..9 { let (g, h) = (&q[i], &q[j]); if (g[1] < 0.0) != (h[1] < 0.0) { let k = g[1] / (g[1] - h[1]); p[n] = [g[0] + (h[0] - g[0]) * k, g[2] + (h[2] - g[2]) * k]; n += 1; } } }
    let (mut lo, mut hi) = (f64::INFINITY, -f64::INFINITY); for i in 0..n { let g = p[i]; if g[1] <= 0.0 { continue; } lo = lo.min(g[0]); hi = hi.max(g[0]); for h in &p[..n] { if h[1] <= 0.0 { let k = g[1] / (g[1] - h[1]); let x = g[0] + (h[0] - g[0]) * k; lo = lo.min(x); hi = hi.max(x); } } } (hi > lo + 1e-9).then_some((lo, hi))
}
/// Adds every d up to `most` for which the first, moved over by d along x, can't then go on along z because of the second.
fn sideways(a: Seen, c: Seen, most: f64, got: &mut Taken, todo: &mut Vec<(u32, u32)>) {
    let got = std::cell::RefCell::new(got); both(a, c, todo, &mut |a, c| { let (l, h) = (((c[0] - a[3]) as f64).max(0.0), ((c[3] - a[0]) as f64).min(most)); a[1] < c[4] && c[1] < a[4] && c[5] > a[2] && l < h && !got.borrow().has(l, h) }, &mut |t, o| { if t[0][0] == f32::INFINITY || o[0][0] == f32::INFINITY { return false; } if let Some((l, h)) = blocked(t, o) { let (l, h) = (l.max(0.0), h.min(most)); if l < h && !got.borrow().has(l, h) { got.borrow_mut().put(l, h); } } false }, &mut || got.borrow().has(0.0, most));
}

// ---- room for a tool ----
/// How the ways an arm can point are counted: one bit each, all the way round.
const TURN: usize = 128;
/// The bit of a triangle between two heights along a line, seen from the end of it.
fn slice(t: &[V3; 3], at: V3, x: V3, y: V3, u: V3, z: [f64; 2]) -> ([[f64; 3]; 8], usize) {
    let mut p = [[0.0; 3]; 8]; for i in 0..3 { let d = t[i] - at; p[i] = [d.dot(x), d.dot(y), d.dot(u)]; } let mut n = 3; for (s, h) in [(1.0, z[0]), (-1.0, z[1])] { let mut q = [[0.0; 3]; 8]; let mut m = 0; for i in 0..n { let (a, b) = (p[i], p[(i + 1) % n]); let (d, f) = ((a[2] - h) * s, (b[2] - h) * s); if d >= 0.0 { q[m] = a; m += 1; } if (d > 0.0 && f < 0.0) || (d < 0.0 && f > 0.0) { let k = d / (d - f); q[m] = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, h]; m += 1; } } p = q; n = m; if n == 0 { break; } } (p, n)
}
/// Is the middle inside this outline?
fn round(p: &[[f64; 3]]) -> bool { let (mut l, mut r) = (false, false); for i in 0..p.len() { let (a, b) = (p[i], p[(i + 1) % p.len()]); let k = a[0] * b[1] - a[1] * b[0]; l |= k > 1e-12; r |= k < -1e-12; } l != r && p.len() > 2 }
/// Does anything of this come within `r` of the line, between two heights along it?
fn in_bar(s: &Solid, of: &Part, at: V3, u: V3, z: [f64; 2], r: f64) -> bool {
    let x = u.side(); let y = u.cross(x); s.along(at, u, z, r, |t| { let (p, n) = slice(t, at, x, y, u, z); let p = &p[..n]; n > 0 && (round(p) || (0..n).any(|i| { let (a, b) = (p[i], p[(i + 1) % n]); let (dx, dy) = (b[0] - a[0], b[1] - a[1]); let l = dx * dx + dy * dy; let k = if l > 0.0 { (-(a[0] * dx + a[1] * dy) / l).clamp(0.0, 1.0) } else { 0.0 }; let (g, h) = (a[0] + dx * k, a[1] + dy * k); g * g + h * h < r * r })) }) || holds(of, at + u * ((z[0] + z[1]) / 2.0))
}
fn holds(p: &Part, x: V3) -> bool { p.trees.iter().any(|t| !t.tri.is_empty() && t.holds(p.at.back(x))) }
/// The ways an arm as long as `r` can't point because of this. Nothing that keeps within `hub` of the line counts.
fn in_swing(s: &Solid, of: &Part, at: V3, u: V3, z: [f64; 2], r: f64, hub: f64) -> u128 {
    let x = u.side(); let y = u.cross(x); let mut m = 0u128; s.along(at, u, z, r, |t| {
        let (p, n) = slice(t, at, x, y, u, z); let p = &p[..n]; if n == 0 || p.iter().all(|q| q[0] * q[0] + q[1] * q[1] < hub * hub) { return false; } if round(p) { m = u128::MAX; return true; } let (mut first, mut lo, mut hi) = (None, 0.0f64, 0.0f64);
        let mut see = |x: f64, y: f64| { if x * x + y * y < 1e-12 { return; } let a = y.atan2(x); let f = *first.get_or_insert(a); let mut d = a - f; if d > std::f64::consts::PI { d -= std::f64::consts::TAU; } if d < -std::f64::consts::PI { d += std::f64::consts::TAU; } lo = lo.min(d); hi = hi.max(d); };
        for i in 0..n { let (a, b) = (p[i], p[(i + 1) % n]); let (dx, dy) = (b[0] - a[0], b[1] - a[1]); let (l, h, c) = (dx * dx + dy * dy, a[0] * dx + a[1] * dy, a[0] * a[0] + a[1] * a[1] - r * r); if l < 1e-18 { if c < 0.0 { see(a[0], a[1]); } continue; } let q = h * h - l * c; if q <= 0.0 { continue; } let q = q.sqrt(); let (f, g) = (((-h - q) / l).max(0.0), ((-h + q) / l).min(1.0)); if f < g { see(a[0] + dx * f, a[1] + dy * f); see(a[0] + dx * g, a[1] + dy * g); } }
        if let Some(f) = first { let k = TURN as f64 / std::f64::consts::TAU; let (l, h) = (((f + lo) * k).floor() as i64, ((f + hi) * k).floor() as i64); for i in l..=h { m |= 1 << i.rem_euclid(TURN as i64); } } m == u128::MAX
    }); /* No skin anywhere the arm goes: it's all inside this, or all clear of it. */ if m == 0 && holds(of, at + u * ((z[0] + z[1]) / 2.0) + x * ((hub + r) / 2.0)) { u128::MAX } else { m }
}
/// The arm sweeps `need` bits from this one on.
fn sweep(from: usize, need: usize) -> u128 { if need >= TURN { u128::MAX } else { ((1u128 << need) - 1).rotate_left(from as u32) } }
/// One place on a tie to work at: what's in the way of the tool wherever its arm is, what's in the way of the arm, and what's in the way of the screw as it comes out.
struct Spot { out: V3, bar: Set, arm: Vec<(usize, u128)>, need: usize, exit: Set, /** Once it's undone it still has to get away. Each of these would have to be gone for one way of doing that. None at all if nothing's in the way of it. */ away: Vec<Set>, long: f64, fix: Vec<usize>, nut: bool }
impl Spot {
    /// Where the arm can start from, with only these parts there.
    fn turns(&self, here: &Set) -> bool { if self.need == 0 { return true; } let m = self.arm.iter().filter(|a| here.has(a.0)).fold(0u128, |m, a| m | a.1); (0..TURN).any(|f| m & sweep(f, self.need) == 0) }
    fn clear(&self, here: &Set) -> bool { !self.bar.meets(here) && self.turns(here) && (self.nut || self.free(here)) }
    /// Does what's undone here come right away from the rest?
    fn free(&self, here: &Set) -> bool { !self.exit.meets(here) && (self.away.is_empty() || self.away.iter().any(|s| !s.meets(here))) }
    /// Every set of parts that would have to be gone, but none that takes in another.
    fn ways(&self, n: usize) -> Vec<Set> { let mut base = vec![self.bar.clone()]; if !self.nut { base[0].add(&self.exit); if !self.away.is_empty() { base = self.away.iter().map(|a| a.with(&base[0])).collect(); } } if self.need == 0 { return fewest(base); } let arm = fewest((0..TURN).map(|f| { let k = sweep(f, self.need); Set::of(n, self.arm.iter().filter(|a| a.1 & k != 0).map(|a| a.0)) }).collect()); fewest(base.iter().flat_map(|b| arm.iter().map(move |a| a.with(b))).collect()) }
}
/// Leaves out any set that takes in another. Smallest first.
fn fewest(mut l: Vec<Set>) -> Vec<Set> { order(&mut l, |a, b| (a.len(), a).cmp(&(b.len(), b))); l.dedup(); let mut o: Vec<Set> = vec![]; for s in l { if !o.iter().any(|x| x.within(&s)) { o.push(s); } } o }

// ---- loops ----
/// Corners in the same place made one: which corner each triangle's are, and where they stand.
fn joined(tri: &[[V3; 3]]) -> (Vec<[u32; 3]>, Vec<V3>) { let mut had: HashMap<[i64; 3], u32> = HashMap::new(); let mut at = vec![]; let l = tri.iter().map(|t| t.map(|p| *had.entry([p.x, p.y, p.z].map(|x| (x * 1000.0).round() as i64)).or_insert_with(|| { at.push(p); at.len() as u32 - 1 }))).collect(); (l, at) }
/// How far a point is from a triangle.
fn off(t: &[V3; 3], x: V3) -> f64 {
    let (e, f, d) = (t[1] - t[0], t[2] - t[0], x - t[0]); let (a, b, c) = (e.dot(e), e.dot(f), f.dot(f)); let (g, h) = (d.dot(e), d.dot(f)); let det = a * c - b * b;
    if det > 1e-18 { let (u, v) = ((c * g - b * h) / det, (a * h - b * g) / det); if u >= 0.0 && v >= 0.0 && u + v <= 1.0 { return (d - e * u - f * v).norm(); } }
    (0..3).map(|k| { let (p, l) = (t[k], t[(k + 1) % 3] - t[k]); (x - p - l * ((x - p).dot(l) / l.dot(l).max(1e-18)).clamp(0.0, 1.0)).norm() }).fold(f64::INFINITY, f64::min)
}
/// Moves corners to just under the skin.
fn under(s: &Solid, tri: &[[u32; 3]], at: &mut [V3]) { let mut out = vec![V3::ZERO; at.len()]; for (t, q) in tri.iter().zip(&s.tri) { let c = (q[1] - q[0]).cross(q[2] - q[0]); for &k in t { out[k as usize] += c; } } for (p, o) in at.iter_mut().zip(&out) { *p -= o.unit() * (s.thin * 0.3).min(2.0); } }
/// The rings that parts joined for good, or the shapes of one part, make between them: a belt whose two ends are fixed to its carriage. One for each place where they touch, past those it takes to get to them all.
fn ways_between(l: &[(&Solid, &Part)], close: f64) -> Vec<Vec<V3>> {
    let (mut at, mut near, mut tris): (Vec<V3>, Vec<Vec<usize>>, Vec<Vec<[usize; 3]>>) = (vec![], vec![], vec![]); for (s, _) in l { let n = at.len(); let (tri, mut p) = joined(&s.tri); under(s, &tri, &mut p); at.extend(p); near.resize(at.len(), vec![]); for t in &tri { for k in 0..3 { let (a, b) = (n + t[k] as usize, n + t[(k + 1) % 3] as usize); if a != b { near[a].push(b); near[b].push(a); } } } tris.push(tri.iter().map(|t| t.map(|x| n + x as usize)).collect()); }
    let flat = |t: &[V3; 3]| { let n = (t[1] - t[0]).cross(t[2] - t[0]).unit(); Tri { p: *t, n, d: n.dot(t[0]) } }; let mut piece = vec![usize::MAX; at.len()]; for root in 0..at.len() { let mut q = vec![root]; while let Some(x) = q.pop() { if piece[x] == usize::MAX { piece[x] = root; q.extend(near[x].iter().copied()); } } }
    // Which part each bare piece is in, and which of its shapes.
    let mut home = vec![(0, 0); at.len()]; for (x, (_, p)) in l.iter().enumerate() { let mut f = 0; for (k, t) in p.trees.iter().enumerate() { for _ in 0..t.tri.len() { home[piece[tris[x][f][0]]] = (x, k); f += 1; } } }
    let mut lots: Vec<Vec<(usize, usize, V3)>> = vec![]; for x in 0..l.len() { for y in x..l.len() { let (a, c) = (l[x].0, l[y].0); if a.node.is_empty() || c.node.is_empty() { continue; } let mut spots: Vec<(usize, usize, V3)> = vec![]; let mut todo = vec![(0u32, 0u32)]; while let Some((i, j)) = todo.pop() {
        let d = (a.mid[i as usize] - c.mid[j as usize]).abs() - a.half[i as usize] - c.half[j as usize]; if d.x.max(d.y).max(d.z) > close { continue; } let ((k, m), (e, n)) = (a.node[i as usize], c.node[j as usize]); if m == 0 && (n > 0 || a.half[i as usize].norm() > c.half[j as usize].norm()) { todo.extend([(k, j), (k + 1, j)]); continue; } if n == 0 { todo.extend([(i, e), (i, e + 1)]); continue; }
        for f in k..k + m { for g in e..e + n { if spots.len() < 2000 && piece[tris[x][f as usize][0]] != piece[tris[y][g as usize][0]] { if let Some((_, p, q)) = between(&flat(&a.tri[f as usize]), &flat(&c.tri[g as usize]), close) { spots.push((tris[x][f as usize][0], tris[y][g as usize][0], (p + q) * 0.5)); } } } } }
        // Spots next to each other are one lot.
        let mut of: Vec<usize> = (0..spots.len()).collect(); for i in 0..spots.len() { for j in 0..i { if of[i] != of[j] && (spots[i].2 - spots[j].2).norm() < 1.0 && [0, 1].map(|k| piece[[spots[i].0, spots[i].1][k]]) == [0, 1].map(|k| piece[[spots[j].0, spots[j].1][k]]) { let (a, b) = (of[i], of[j]); for k in of.iter_mut() { if *k == a { *k = b; } } } } } let mut had: Vec<(usize, usize)> = vec![]; for (s, o) in spots.iter().zip(&of) { if let Some(h) = had.iter().find(|h| h.0 == *o) { lots[h.1].push(*s); } else { had.push((*o, lots.len())); lots.push(vec![*s]); } } } }
    // Long thin faces touch at a few spots a long way apart. If you could slide from one lot to another without coming off the pieces that meet there, it's one place, and what's between them is a sliver: too thin for anything to be threaded on it.
    let by = |m: usize, x: V3| { let (s, k) = home[m]; let (solid, part) = l[s]; solid.by(x, close, |f| piece[tris[s][f][0]] == m) || part.trees[k].holds(part.at.back(x)) }; let slide = |p: V3, q: V3, m: usize, n: usize| { let k = ((q - p).norm() / (2.0 * close)).ceil().max(1.0) as usize; (0..=k).all(|i| { let x = p + (q - p) * (i as f64 / k as f64); by(m, x) && by(n, x) }) };
    let few = |l: &Vec<(usize, usize, V3)>| -> Vec<V3> { let k = l.len().min(40); (0..k).map(|i| l[i * l.len() / k].2).collect() }; let some: Vec<Vec<V3>> = lots.iter().take(60).map(few).collect(); let mut of: Vec<usize> = (0..lots.len()).collect(); for i in 0..some.len() { for j in 0..i { if of[i] == of[j] { continue; }
        let ((a, b), (c, d)) = ((piece[lots[i][0].0], piece[lots[i][0].1]), (piece[lots[j][0].0], piece[lots[j][0].1])); let same = (a == c || a == d) as u8 + (b == c || b == d) as u8; if same == 0 { continue; } let (p, q) = some[i].iter().flat_map(|p| some[j].iter().map(move |q| (*p, *q))).min_by(|x, y| (x.0 - x.1).norm().total_cmp(&(y.0 - y.1).norm())).unwrap();
        if if same == 2 { slide(p, q, a, b) } else { let (on, one, two) = (if a == c || a == d { a } else { b }, if a == c || a == d { b } else { a }, if c == a || c == b { d } else { c }); (by(two, p) && slide(p, q, on, two)) || (by(one, q) && slide(p, q, on, one)) } { let (x, y) = (of[i], of[j]); for o in of.iter_mut() { if *o == x { *o = y; } } } } }
    // Where three meet, two steps get to them all, and the third would close a ring round nothing.
    let mut over: Vec<(usize, usize, V3)> = vec![]; let mut met: Vec<(usize, Vec<usize>)> = vec![]; for (i, lot) in lots.iter().enumerate() { let (a, b) = (piece[lot[0].0], piece[lot[0].1]); let at = |met: &Vec<(usize, Vec<usize>)>, m: usize| met.iter().position(|g| g.0 == of[i] && g.1.contains(&m)); match (at(&met, a), at(&met, b)) { (Some(x), Some(y)) if x == y => continue, (Some(x), Some(y)) => { let g = met[x.max(y)].1.clone(); met[x.min(y)].1.extend(g); met.remove(x.max(y)); } (Some(x), None) => met[x].1.push(b), (None, Some(y)) => met[y].1.push(a), _ => met.push((of[i], vec![a, b])) } over.push(lot[0]); }
    if over.len() > 40 { over.truncate(40); } let mut hop: HashMap<usize, Vec<usize>> = HashMap::new(); for (i, o) in over.iter().enumerate() { hop.entry(o.0).or_default().push(i); hop.entry(o.1).or_default().push(i); } let n = at.len(); let (mut up, mut deep, mut by, mut used) = (vec![usize::MAX; n], vec![0usize; n], vec![usize::MAX; n], vec![false; over.len()]);
    for root in 0..n { if up[root] != usize::MAX { continue; } up[root] = root; let mut q = std::collections::VecDeque::from([root]); let mut wait: Vec<(usize, usize)> = vec![]; // All of one piece's skin first, then over to the next: that way only the patches close rings.
        loop { if let Some(x) = q.pop_front() { for &y in &near[x] { if up[y] == usize::MAX { up[y] = x; deep[y] = deep[x] + 1; q.push_back(y); } } if let Some(h) = hop.get(&x) { wait.extend(h.iter().map(|&i| (x, i))); } } else if let Some((x, i)) = wait.pop() { let y = over[i].0 + over[i].1 - x; if up[y] == usize::MAX { up[y] = x; deep[y] = deep[x] + 1; by[y] = i; used[i] = true; q.push_back(y); } } else { break; } } }
    over.iter().zip(&used).filter(|o| !o.1).map(|(&(mut a, mut b, m), _)| { let (mut f, mut g) = (vec![m, at[a]], vec![at[b]]); let step = |x: usize, l: &mut Vec<V3>| { if by[x] != usize::MAX { l.push(over[by[x]].2); } l.push(at[up[x]]); up[x] }; while a != b { if deep[a] >= deep[b] { a = step(a, &mut f); } else { b = step(b, &mut g); } } g.pop(); g.reverse(); f.extend(g); f }).filter(|l| l.len() > 2).collect()
}
/// The ways round a shape's holes, each a ring of points just under its skin: round a belt, a rubber band, a chain's link. None if it has no holes, or more than anybody would thread something through.
fn ways_round(s: &Solid) -> Vec<Vec<V3>> {
    let (tri, mut at) = joined(&s.tri); let n = at.len(); let mut e: Vec<(u32, u32, u32)> = vec![]; for (f, t) in tri.iter().enumerate() { for k in 0..3 { let (a, b) = (t[k], t[(k + 1) % 3]); if a != b { e.push((a.min(b), a.max(b), f as u32)); } } } order(&mut e, Ord::cmp); let e: Vec<(usize, usize, Vec<u32>)> = e.chunk_by(|a, b| (a.0, a.1) == (b.0, b.1)).map(|l| (l[0].0 as usize, l[0].1 as usize, l.iter().map(|x| x.2).collect())).collect();
    // A tree over the corners, then one over the faces that crosses none of its edges. Each edge left over closes one ring (D. Eppstein, "Dynamic generators of topologically embedded graphs", 2003).
    let mut by: Vec<Vec<usize>> = vec![vec![]; n]; for (i, x) in e.iter().enumerate() { by[x.0].push(i); by[x.1].push(i); } let (mut up, mut deep, mut used) = (vec![usize::MAX; n], vec![0usize; n], vec![false; e.len()]); for root in 0..n { if up[root] != usize::MAX { continue; } up[root] = root; let mut l = std::collections::VecDeque::from([root]); while let Some(x) = l.pop_front() { for &i in &by[x] { let y = e[i].0 + e[i].1 - x; if up[y] == usize::MAX { up[y] = x; deep[y] = deep[x] + 1; used[i] = true; l.push_back(y); } } } }
    let mut face: Vec<usize> = (0..tri.len()).collect(); fn top(l: &mut [usize], mut i: usize) -> usize { while l[i] != i { l[i] = l[l[i]]; i = l[i]; } i } let mut left = vec![]; for (i, x) in e.iter().enumerate() { if used[i] || x.2.len() < 2 { continue; } let (a, b) = (top(&mut face, x.2[0] as usize), top(&mut face, x.2[1] as usize)); if a != b { face[a] = b; } else { left.push(i); } } if left.len() > 40 { return vec![]; }
    if !left.is_empty() { under(s, &tri, &mut at); }
    left.into_iter().map(|i| { let (mut a, mut b) = (e[i].0, e[i].1); let (mut l, mut r) = (vec![at[a]], vec![at[b]]); while a != b { if deep[a] >= deep[b] { a = up[a]; l.push(at[a]); } else { b = up[b]; r.push(at[b]); } } r.pop(); r.reverse(); l.extend(r); l }).filter(|l| l.len() > 2).collect()
}
/// A skin stretched over a ring, and the box round it.
struct Drum { tri: Vec<[V3; 3]>, lo: V3, hi: V3 }
impl Drum {
    /// Its middle is a little off, so that nothing goes just through an edge of it.
    fn new(l: &[V3]) -> Drum { let (mut lo, mut hi) = (l[0], l[0]); for &p in l { lo = low(lo, p); hi = high(hi, p); } let m = l.iter().fold(V3::ZERO, |a, b| a + *b) * (1.0 / l.len() as f64) + v3(0.0137, 0.0091, 0.0173) * ((hi - lo).norm() * 0.05); Drum { tri: (0..l.len()).map(|i| [m, l[i], l[(i + 1) % l.len()]]).collect(), lo: low(lo, m), hi: high(hi, m) } }
    /// How often a straight line goes through it, one way less the other.
    fn through(&self, p: V3, q: V3) -> i32 { let (a, b) = (low(p, q), high(p, q)); if a.x > self.hi.x || a.y > self.hi.y || a.z > self.hi.z || b.x < self.lo.x || b.y < self.lo.y || b.z < self.lo.z { return 0; } let d = q - p; self.tri.iter().map(|t| { let n = (t[1] - t[0]).cross(t[2] - t[0]); let (x, y) = (n.dot(p - t[0]) > 0.0, n.dot(q - t[0]) > 0.0); if x == y { return 0; } let s = [0, 1, 2].map(|k| (t[k] - p).cross(t[(k + 1) % 3] - p).dot(d) > 0.0); if s[0] == s[1] && s[1] == s[2] { if y { 1 } else { -1 } } else { 0 } }).sum() }
}
/// A hard part's faces, which corner each of theirs is, where the corners stand, and which are joined by an edge.
struct Skin { face: Vec<Tri>, tri: Vec<[u32; 3]>, at: Vec<V3>, near: Vec<Vec<u32>> }
/// What a ring could be threaded on: each bare piece, the part it's in, and whether it's a ring round this one by itself. Then which pieces touch, and how often the ring is gone through on the way over.
struct Thread { of: Vec<usize>, own: Vec<bool>, over: Vec<(usize, usize, i32)> }

// ---- the whole design ----
/// One line things can go along. For each part, which others it meets going one way, and which going the other; and how far along it reaches.
struct Axis { w: V3, on: Vec<Set>, back: Vec<Set>, ends: Vec<(f64, f64)>, of: Set }
/// Which way to go: once, or over first and then on.
#[derive(Clone, Copy, Debug, PartialEq)] enum Way { One(usize, bool), Two(V3, f64, V3) }
struct Split { g: Set, way: Way, ties: Vec<usize> }
struct Work<'a> { p: &'a [Part<'a>], ties: &'a [Tie], n: usize, solid: Vec<Solid>, mid: V3, hard: Set, spots: Vec<Vec<Spot>>, members: Vec<Set>, undone: Vec<bool>, axes: Vec<Axis>, /** The lines to try: the world's first, then the parts' own, then those found where parts touch. */ more: Vec<V3>, looked: Vec<Set>, soft: Vec<Option<Vec<(V3, Set)>>>, /** For each soft part, what its rings could be threaded on. */ rings: Vec<Option<Vec<Thread>>>, /** Each hard part's skin, once a ring has asked for it. */ skins: Vec<Option<Rc<Skin>>>, todo: Vec<(u32, u32)>, desk: Desk, hair: f64 }

/// Puts a line in a list if it isn't there yet, whichever way it runs. One that's as good as square to the world is made so.
fn line(l: &mut Vec<V3>, w: V3) -> bool { let mut w = w.unit(); if w == V3::ZERO { return false; } for k in 0..3 { if w.at(k).abs() > 1.0 - 1e-8 { w = V3::axis(k); } } if l.iter().any(|o| o.cross(w).norm() < 5e-4) { return false; } l.push(w); true }
/// How many lines are tried for something that goes round a corner. The world's come first.
const CORNERS: usize = 12;
/// Two ways this near to square are square: shapes are kept in 32-bit numbers.
const SQUARE: f64 = 1e-4;
impl<'a> Work<'a> {
    fn new(p: &'a [Part<'a>], ties: &'a [Tie], hair: f64) -> Work<'a> {
        let n = p.len(); let mut had = vec![]; let solid: Vec<Solid> = p.iter().map(|x| Solid::new(x, hair, &mut had)).collect(); let (mut lo, mut hi) = (v3(1.0, 1.0, 1.0) * 1e18, v3(1.0, 1.0, 1.0) * -1e18); for s in solid.iter().filter(|s| !s.node.is_empty()) { lo = low(lo, s.mid[0] - s.half[0]); hi = high(hi, s.mid[0] + s.half[0]); }
        let hard = Set::of(n, (0..n).filter(|&i| !p[i].soft && !solid[i].node.is_empty())); let members = ties.iter().map(|t| Set::of(n, t.holds.iter().chain(&t.fixings).copied())).collect();
        let mut more = vec![V3::X, V3::Y, V3::Z]; for t in ties { for s in t.spots.iter().chain(&t.nuts) { line(&mut more, s.1); } } for i in hard.list() { for k in 0..3 { line(&mut more, p[i].at.r.col(k)); } } more.truncate(24);
        let mut w = Work { p, ties, n, solid, mid: if n > 0 { (lo + hi) * 0.5 } else { V3::ZERO }, hard, spots: vec![], members, undone: vec![false; ties.len()], axes: vec![], more, looked: vec![], soft: vec![None; n], rings: (0..n).map(|_| None).collect(), skins: vec![None; n], todo: vec![], desk: Desk::default(), hair }; w.spots = ties.iter().map(|t| w.tools(t)).collect(); w
    }
    fn tools(&self, t: &Tie) -> Vec<Spot> {
        let h = self.hair / 2.0; let far = |f: usize, at: V3| { let s = &self.solid[f]; if s.node.is_empty() { return 1e9; } let d = (at - s.mid[0]).abs() - s.half[0]; v3(d.x.max(0.0), d.y.max(0.0), d.z.max(0.0)).norm() };
        // Each screw's place has the one whose head is there, then each nut's place the one whose middle is nearest. The rest go with the nearest place of either kind.
        let mut mine: Vec<Vec<usize>> = vec![vec![]; t.spots.len() + t.nuts.len()]; let mut left = t.fixings.clone(); let solid = |l: &Vec<usize>, i: usize| !self.solid[l[i]].node.is_empty();
        for (k, q) in t.spots.iter().enumerate() { let u = q.1.unit(); let off = |f: usize| { let s = &self.solid[f]; let d = s.mid[0] - q.0; let top = s.tri.iter().flatten().fold(-1e18f64, |m, p| m.max((*p - q.0).dot(u))); top.abs() + (d - u * d.dot(u)).norm() }; if let Some(i) = (0..left.len()).filter(|&i| solid(&left, i)).min_by(|&a, &b| off(left[a]).total_cmp(&off(left[b]))) { mine[k].push(left.remove(i)); } }
        for (k, q) in t.nuts.iter().enumerate() { if let Some(i) = (0..left.len()).filter(|&i| solid(&left, i)).min_by(|&a, &b| (self.solid[left[a]].mid[0] - q.0).norm().total_cmp(&(self.solid[left[b]].mid[0] - q.0).norm())) { mine[t.spots.len() + k].push(left.remove(i)); } }
        for f in left { if let Some(k) = (0..mine.len()).min_by(|&a, &b| { let d = |k: usize| far(f, t.spots.iter().chain(&t.nuts).nth(k).unwrap().0); let (x, y) = (d(a), d(b)); if (x - y).abs() < 0.01 { mine[a].len().cmp(&mine[b].len()) } else { x.total_cmp(&y) } }) { mine[k].push(f); } }
        let places: Vec<(V3, V3)> = t.spots.iter().chain(&t.nuts).map(|s| (s.0, s.1.unit())).collect(); (0..places.len()).map(|k| {
            // A bolt and its nut are never in each other's way. The tie's other screws are, until they're out.
            let ((at, u), nut) = (places[k], k >= t.spots.len()); let mut own = Set::none(self.n); for (j, q) in places.iter().enumerate() { let d = q.0 - at; if j == k || (u.cross(q.1).norm() < 0.02 && (d - u * d.dot(u)).norm() < 1.0 && (u.dot(q.1) > 0.0 || d.dot(u) < 0.01)) { own.add(&Set::of(self.n, mine[j].iter().copied())); } } let others = self.hard.less(&own).list();
            let mut s = Spot { out: u, bar: Set::none(self.n), arm: vec![], need: 0, exit: Set::none(self.n), away: vec![], long: 0.0, fix: mine[k].clone(), nut };
            if let Some(tool) = if nut { &t.nut_tool } else { &t.tool } {
                let mut z = 0.0; for &(r, long) in &tool.stem { for &j in &others { if in_bar(&self.solid[j], &self.p[j], at, u, [z + h, z + long - h], r - h) { s.bar.put(j); } } z += long; }
                if let Some([r, from, long, deg, hub]) = tool.swing { s.need = ((deg / 360.0 * TURN as f64).ceil() as usize).clamp(1, TURN); for &j in &others { let m = in_swing(&self.solid[j], &self.p[j], at, u, [from + h, from + long - h], r - h, hub); if m != 0 { s.arm.push((j, m)); } } }
            }
            // A screw comes out as far as it's long. It's cut into its hole, so what counts is what lies beyond its head, in its shadow.
            for &f in &s.fix { if self.solid[f].node.is_empty() { continue; } let v = View::new(u); let whole = v.flat(&self.solid[f], at); let (end, top) = (whole.b[0][2], whole.b[0][5]); let a = whole.end(true); let long = (top - end) as f64 + self.hair; s.long = s.long.max(long); let mut on = Set::none(self.n);
                // Its head can be right inside something, too deep for the far side of that to be near.
                let tops: Vec<V3> = self.solid[f].tri.iter().filter(|t| (t[1] - t[0]).cross(t[2] - t[0]).dot(u) > 0.0 && t.iter().all(|p| (*p - at).dot(u) as f32 > top - 0.05)).map(|t| (t[0] + t[1] + t[2]) * (1.0 / 3.0) + u * self.hair).collect(); let tops: Vec<V3> = (0..tops.len().min(16)).map(|i| tops[i * tops.len() / tops.len().min(16)]).collect(); let inside = |j: usize| tops.iter().any(|&p| holds(&self.p[j], p)); let wide = self.solid[f].tri.iter().flatten().fold(0.0f64, |m, p| { let d = *p - at; m.max((d - u * d.dot(u)).norm()) });
                for &j in &others { let c = v.flat(&self.solid[j], at); let mut l = vec![]; if !shadows(&a.b[0], &c.b[0]) || c.b[0][5] <= end { continue; } let (g, o) = (&self.solid[f], (&self.solid[j], &c)); let r = room((g, &a), o, long, &mut l); if caught((g, &whole), o, true, r, &mut l) < long { s.exit.put(j); on.put(j); } else if meets((g, &a), o, &mut l) { on.put(j); if c.b[0][2] < top && inside(j) { s.exit.put(j); } } else if caught((g, &whole), o, true, 1e6, &mut l) < 1e6 { on.put(j); } }
                // Clear all the way on, or once it's out, somewhere it can be carried off to: a screw let go inside something shut is still in there.
                if on.empty() { continue; } let mid = self.solid[f].mid[0] + u * long; let x = u.side(); let y = u.cross(x); let size = self.solid.iter().filter(|s| !s.node.is_empty()).map(|s| (s.mid[0] - mid).norm() + s.half[0].norm()).fold(0.0, f64::max); let mut ways = vec![on]; for k in 0..24 { let a = (k % 8) as f64 * std::f64::consts::FRAC_PI_4; let w = (x * a.cos() + y * a.sin() + u * [0.0, 1.0, -1.0][k / 8]).unit(); let b = Set::of(self.n, others.iter().copied().filter(|&j| in_bar(&self.solid[j], &self.p[j], mid, w, [0.0, size + 1.0], wide - h))); let clear = b.empty(); ways.push(b); if clear { break; } }
                if ways.last().unwrap().empty() { continue; } s.away = if s.away.is_empty() { fewest(ways) } else { fewest(s.away.iter().flat_map(|a| ways.iter().map(move |b| a.with(b))).collect()) }; s.away.truncate(24); } s
        }).collect()
    }
    /// A nut in its pocket may be drawn into its walls. Along its own line only what's beyond its end counts, and what its wide part would catch on: a roof, not the walls. Is the first of these two the nut, or the second?
    fn fits(&self, i: usize, j: usize, w: V3) -> Option<bool> { let own = |f: usize, o: usize| self.ties.iter().zip(&self.spots).any(|(t, s)| (t.holds.contains(&o) || t.fixings.contains(&o)) && s.iter().any(|s| s.fix.contains(&f) && s.out.cross(w).norm() < 0.02)); if own(i, j) { Some(true) } else if own(j, i) { Some(false) } else { None } }
    /// Which parts meet which along this line. Kept, for these parts and any fewer.
    fn axis(&mut self, w: V3, of: &Set) -> usize {
        let old = self.axes.iter().position(|a| a.w == w); if let Some(i) = old { if of.within(&self.axes[i].of) { return i; } } let v = View::new(w); let l = self.hard.both(of).list(); let flat: Vec<Flat> = l.iter().map(|&i| v.flat(&self.solid[i], self.mid)).collect();
        let mut a = Axis { w, on: vec![Set::none(self.n); self.n], back: vec![Set::none(self.n); self.n], ends: vec![(f64::INFINITY, -f64::INFINITY); self.n], of: of.clone() }; for i in of.list() { let mut e = (f64::INFINITY, -f64::INFINITY); for q in self.solid[i].tri.iter().flatten() { let k = q.dot(w); e = (e.0.min(k), e.1.max(k)); } a.ends[i] = e; }
        for x in 0..l.len() { for y in 0..l.len() { if x == y || !shadows(&flat[x].b[0], &flat[y].b[0]) || flat[y].b[0][5] <= flat[x].b[0][2] { continue; } let (i, j) = (l[x], l[y]); let (p, q) = (&self.solid[i], &self.solid[j]); if meets((p, &flat[x]), (q, &flat[y]), &mut self.todo) && match self.fits(i, j, w) { None => true, Some(true) => meets((p, &flat[x].end(true)), (q, &flat[y]), &mut self.todo) || caught((p, &flat[x]), (q, &flat[y]), true, 1e6, &mut self.todo) < 1e6, Some(false) => meets((p, &flat[x]), (q, &flat[y].end(false)), &mut self.todo) || caught((p, &flat[x]), (q, &flat[y]), false, 1e6, &mut self.todo) < 1e6 } { a.on[i].put(j); a.back[j].put(i); } } } match old { Some(i) => { self.axes[i] = a; i } None => { self.axes.push(a); self.axes.len() - 1 } }
    }
    fn way(&self, w: Way) -> V3 { match w { Way::One(a, on) => if on { self.axes[a].w } else { -self.axes[a].w }, Way::Two(_, _, w) => w } }
    fn row(&self, a: usize, on: bool, i: usize) -> &Set { if on { &self.axes[a].on[i] } else { &self.axes[a].back[i] } }
    /// Everything these meet going that way, other than themselves.
    fn blocks(&self, a: usize, on: bool, g: &Set) -> Set { let mut o = Set::none(self.n); for i in g.list() { o.add(self.row(a, on, i)); } o.cut(g); o }

    // ---- soft things ----
    /// A soft thing can be drawn out by any bit of it that sees out. For each clear line from it: which way, and what would have to be gone.
    fn lines_out(&mut self, x: usize) -> &[(V3, Set)] {
        if self.soft[x].is_none() {
            let s = &self.solid[x]; let mut o: Vec<(V3, Set)> = vec![]; let k = s.tri.len(); let r = (s.thin / 2.0 * 0.8).clamp(0.2, 2.0); let size = self.solid.iter().filter(|s| !s.node.is_empty()).map(|s| (s.mid[0] - self.mid).norm() + s.half[0].norm()).fold(0.0, f64::max); let hard = self.hard.list();
            for i in 0..k.min(24) { let t = &s.tri[i * k / k.min(24)]; let n = (t[1] - t[0]).cross(t[2] - t[0]).unit(); let at = (t[0] + t[1] + t[2]) * (1.0 / 3.0) - n * r; for a in -1..=1 { for b in -1..=1 { for c in -1..=1 { let u = v3(a as f64, b as f64, c as f64).unit(); if u == V3::ZERO { continue; } o.push((u, Set::of(self.n, hard.iter().copied().filter(|&j| in_bar(&self.solid[j], &self.p[j], at, u, [0.0, 2.0 * size + 1.0], r))))); } } } }
            { let key = |q: &(V3, Set)| (q.1.len(), ((1.0 - q.0.z) * 100.0) as i64); order(&mut o, |a, b| key(a).cmp(&key(b))); }; let mut l: Vec<(V3, Set)> = vec![]; for q in o { if !l.iter().any(|x| x.1.within(&q.1)) { l.push(q); } } self.soft[x] = Some(l);
        } self.soft[x].as_ref().unwrap()
    }
    fn slips(&mut self, x: usize, past: &Set) -> bool { self.solid[x].node.is_empty() || (self.lines_out(x).iter().any(|q| !q.1.meets(past)) && self.threaded(x, past).is_none()) }
    /// Finds what a soft part's rings could be threaded on. Hard parts count as touching if the soft one is too thick to be pulled out between them. A strap that's a tie's own fixing opens when that's undone, so it isn't a ring.
    fn thread(&mut self, x: usize) {
        if self.rings[x].is_some() { return; } let opens = self.ties.iter().any(|t| !t.never && t.fixings.contains(&x)); let mut l = if opens { vec![] } else { ways_round(&self.solid[x]) }; let all = Set::of(self.n, 0..self.n); let was = std::mem::take(&mut self.undone); self.undone = vec![false; was.len()]; let mates = self.lumps(&all, |t| self.ties[t].never).into_iter().find(|g| g.has(x)).unwrap(); self.undone = was; if mates.len() > 1 || (!opens && self.p[x].trees.len() > 1) { let near: Vec<(&Solid, &Part)> = mates.list().into_iter().map(|i| (&self.solid[i], &self.p[i])).collect(); l.extend(ways_between(&near, 0.3 + self.hair)); } let ring: Vec<Drum> = l.iter().map(|l| Drum::new(l)).collect(); let mut o: Vec<Thread> = ring.iter().map(|_| Thread { of: vec![], own: vec![], over: vec![] }).collect(); if ring.is_empty() { self.rings[x] = Some(o); return; }
        // Each hard part's corners, with how often each ring is gone through on the way there over its skin.
        let hard = self.hard.list(); let mut skin: Vec<(Rc<Skin>, Vec<usize>, Vec<Vec<i32>>, bool)> = vec![]; for &i in &hard {
            let k = self.skins[i].get_or_insert_with(|| { let (tri, at) = joined(&self.solid[i].tri); let mut near: Vec<Vec<u32>> = vec![vec![]; at.len()]; for t in &tri { for k in 0..3 { let (a, b) = (t[k], t[(k + 1) % 3]); if a != b { near[a as usize].push(b); near[b as usize].push(a); } } } let face = self.solid[i].tri.iter().map(|t| { let n = (t[1] - t[0]).cross(t[2] - t[0]).unit(); Tri { p: *t, n, d: n.dot(t[0]) } }).collect(); Rc::new(Skin { face, tri, at, near }) }).clone();
            let first = o[0].of.len(); let (mut piece, mut sum) = (vec![usize::MAX; k.at.len()], vec![vec![0i32; k.at.len()]; ring.len()]); for root in 0..k.at.len() { if piece[root] != usize::MAX { continue; } let id = o[0].of.len(); for t in &mut o { t.of.push(i); t.own.push(false); } piece[root] = id; let mut l = vec![root]; while let Some(a) = l.pop() { for &b in &k.near[a] { let b = b as usize; let new = piece[b] == usize::MAX; if new { piece[b] = id; l.push(b); } else if b < a { continue; } for (r, d) in ring.iter().enumerate() { let s = sum[r][a] + d.through(k.at[a], k.at[b]); if new { sum[r][b] = s; } else if sum[r][b] != s { o[r].own[id] = true; } } } } }
            // One piece that no ring is gone through on: every way over to the next is as good as any other.
            let plain = o[0].of.len() == first + 1 && sum.iter().all(|s| s.iter().all(|x| *x == 0)); skin.push((k, piece, sum, plain)); }
        let close = self.solid[x].thin.clamp(0.4, 4.0) + self.hair; for x in 0..hard.len() { for y in x..hard.len() { let (a, c) = (&self.solid[hard[x]], &self.solid[hard[y]]); if x == y && self.p[hard[x]].trees.len() < 2 { continue; } let (p, q) = (&skin[x], &skin[y]); let (lo, hi) = (high(a.mid[0] - a.half[0], c.mid[0] - c.half[0]) - v3(close, close, close), low(a.mid[0] + a.half[0], c.mid[0] + c.half[0]) + v3(close, close, close)); let one = p.3 && q.3 && ring.iter().all(|d| lo.x > d.hi.x || lo.y > d.hi.y || lo.z > d.hi.z || hi.x < d.lo.x || hi.y < d.lo.y || hi.z < d.lo.z); let mut todo = vec![(0u32, 0u32)]; 'pair: while let Some((i, j)) = todo.pop() {
            let d = (a.mid[i as usize] - c.mid[j as usize]).abs() - a.half[i as usize] - c.half[j as usize]; if d.x.max(d.y).max(d.z) > close { continue; } let ((k, m), (l, n)) = (a.node[i as usize], c.node[j as usize]); if m == 0 && (n > 0 || a.half[i as usize].norm() > c.half[j as usize].norm()) { todo.extend([(k, j), (k + 1, j)]); continue; } if n == 0 { todo.extend([(i, l), (i, l + 1)]); continue; }
            for f in k..k + m { for g in l..l + n { let (f, g) = (f as usize, g as usize); let (s, e) = (p.0.tri[f][0] as usize, q.0.tri[g][0] as usize); let (u, v) = (p.1[s], q.1[e]); if u == v { continue; } if let Some((_, b, h)) = between(&p.0.face[f], &q.0.face[g], close) { for (r, d) in ring.iter().enumerate() { let w = p.2[r][s] + d.through(a.tri[f][0], b) + d.through(b, h) + d.through(h, c.tri[g][0]) - q.2[r][e]; if !o[r].over.contains(&(u, v, w)) { o[r].over.push((u, v, w)); } } if one { break 'pair; } } } }
        } } } self.rings[x] = Some(o);
    }
    /// Is a ring of this soft part threaded on a ring that these hard parts make between them, like a belt on a shaft that's held at both ends? Gives the parts of that ring: one of them has to go first.
    fn threaded(&mut self, x: usize, past: &Set) -> Option<Vec<usize>> {
        self.thread(x); for t in self.rings[x].as_ref().unwrap() { if let Some(i) = (0..t.of.len()).find(|&i| t.own[i] && past.has(t.of[i])) { return Some(vec![t.of[i]]); }
            let over: Vec<(usize, usize, i32)> = t.over.iter().copied().filter(|q| past.has(t.of[q.0]) && past.has(t.of[q.1])).collect(); let mut near: Vec<Vec<(usize, i32)>> = vec![vec![]; t.of.len()]; for &(a, b, w) in &over { near[a].push((b, w)); near[b].push((a, -w)); } let (mut up, mut sum, mut deep) = (vec![usize::MAX; t.of.len()], vec![0i32; t.of.len()], vec![0usize; t.of.len()]);
            for root in 0..t.of.len() { if up[root] != usize::MAX || near[root].is_empty() { continue; } up[root] = root; let mut l = std::collections::VecDeque::from([root]); while let Some(a) = l.pop_front() { for &(b, w) in &near[a] { if up[b] == usize::MAX { up[b] = a; sum[b] = sum[a] + w; deep[b] = deep[a] + 1; l.push_back(b); } else if sum[b] != sum[a] + w { let (mut a, mut b) = (a, b); let mut o = vec![t.of[a], t.of[b]]; while a != b { if deep[a] >= deep[b] { a = up[a]; o.push(t.of[a]); } else { b = up[b]; o.push(t.of[b]); } } order(&mut o, Ord::cmp); o.dedup(); return Some(o); } } } }
        } None
    }
    /// Can the soft things on either side get clear of the other side?
    fn soft_ok(&mut self, g: &Set, r: &Set) -> Option<usize> { for (a, b) in [(g, r), (r, g)] { for x in a.less(&self.hard).list() { if !self.slips(x, b) { return Some(x); } } } None }

    // ---- one step ----
    /// Which ties can be undone with these parts there, in an order that works, and which fixings come out with them.
    fn loose(&self, here: &Set) -> (Vec<usize>, Set) {
        let mut now = here.both(&self.hard); let (mut l, mut gone) = (vec![], Set::none(self.n)); loop { let had = l.len(); for t in 0..self.ties.len() { if self.undone[t] || self.ties[t].never || l.contains(&t) || !self.members[t].meets(here) { continue; } let (_, out, left) = self.rounds(t, &now); if !left.is_empty() { continue; } now.cut(&out); gone.add(&out); l.push(t); } if l.len() == had { return (l, gone); } }
    }
    /// The order a tie's own places come undone in, as many at a time as can, what comes out, and the places that can't be undone. A nut that's shut in stays, and counts as a part from then on.
    fn rounds(&self, t: usize, now: &Set) -> (Vec<Vec<usize>>, Set, Vec<usize>) { let (mut now, mut gone, mut l, mut left) = (now.clone(), Set::none(self.n), vec![], (0..self.spots[t].len()).collect::<Vec<_>>()); while !left.is_empty() { let (ok, no): (Vec<usize>, Vec<usize>) = left.iter().partition(|&&k| self.spots[t][k].clear(&now)); if ok.is_empty() { break; } let out = Set::of(self.n, ok.iter().map(|&k| &self.spots[t][k]).filter(|s| !s.nut || s.free(&now)).flat_map(|s| s.fix.iter().copied())); now.cut(&out); gone.add(&out); l.push(ok); left = no; } (l, gone, left) }
    fn undoes(&self, t: usize, now: &Set) -> Option<Set> { let (_, gone, left) = self.rounds(t, now); left.is_empty().then_some(gone) }
    /// The parts in lumps: whatever these ties still join.
    fn lumps(&self, here: &Set, ties: impl Fn(usize) -> bool) -> Vec<Set> {
        let mut l: Vec<Set> = here.list().into_iter().map(|i| Set::of(self.n, [i])).collect(); for t in 0..self.ties.len() { if self.undone[t] || !ties(t) { continue; } let m = self.members[t].both(here); if m.empty() { continue; } let mut one = m.clone(); l.retain(|s| if s.meets(&m) { one.add(s); false } else { true }); l.push(one); } order(&mut l, |a, b| a.list()[0].cmp(&b.list()[0])); l
    }
    /// Lumps that block each other in a ring go together. Back come the rings that nothing else blocks.
    fn rings(lumps: usize, next: &[Vec<usize>]) -> Vec<Vec<usize>> {
        let (mut seen, mut low, mut ring, mut out) = (vec![0usize; lumps], vec![0usize; lumps], vec![usize::MAX; lumps], vec![]); let (mut count, mut held) = (0, vec![]);
        for root in 0..lumps { if seen[root] != 0 { continue; } count += 1; seen[root] = count; low[root] = count; held.push(root); let mut path = vec![(root, 0usize)]; while let Some(&mut (x, ref mut k)) = path.last_mut() {
            if *k < next[x].len() { let y = next[x][*k]; *k += 1; if seen[y] == 0 { count += 1; seen[y] = count; low[y] = count; held.push(y); path.push((y, 0)); } else if ring[y] == usize::MAX { low[x] = low[x].min(seen[y]); } continue; }
            path.pop(); if let Some(&(p, _)) = path.last() { low[p] = low[p].min(low[x]); } if low[x] == seen[x] { let id = out.len(); let mut r = vec![]; loop { let y = held.pop().unwrap(); ring[y] = id; r.push(y); if y == x { break; } } out.push(r); }
        } } out.into_iter().filter(|r| r.iter().all(|&x| next[x].iter().all(|y| ring[*y] == ring[x]))).collect()
    }
    /// From corner to corner of the box round it.
    fn size(&self, g: &Set) -> f64 { let big = v3(1.0, 1.0, 1.0) * 1e18; let (mut l, mut h) = (big, -big); for i in g.list() { let s = &self.solid[i]; if s.node.is_empty() { continue; } l = low(l, s.mid[0] - s.half[0]); h = high(h, s.mid[0] + s.half[0]); } if h.x < l.x { 0.0 } else { (h - l).norm() } }
    /// One lot going up is the same as the rest going down. Is it the rest that somebody would move? It's the smaller of the two, unless that means working from underneath for little.
    fn other(&self, g: &Set, rest: &Set, u: V3) -> bool { let k = if u.z > 0.9 { 2.0 } else if u.z < -0.9 { 0.5 } else { 1.0 }; self.size(g) > self.size(rest) * k * 1.0001 }
    /// The smallest lot that comes off these parts, which way, and what has to be undone for it.
    fn split(&mut self, here: &Set) -> Option<Split> {
        let (loose, gone) = self.loose(here); let base = here.less(&gone); let lumps = self.lumps(&base, |t| !loose.contains(&t)); if lumps.len() < 2 { return None; }
        // Up first, then sideways, then down: most things are built from the bottom.
        let mut best: Option<((usize, u8, f64), Set, Way)> = None; let mut line = 0;
        loop {
            if line == 3 || line == self.more.len() { if best.as_ref().is_some_and(|b| b.0 .0 == 1) { break; } } if line == self.more.len() { if best.is_some() || !self.touching(&base) { break; } }
            let w = self.more[line]; let all = if line < 3 { Set::of(self.n, 0..self.n) } else { here.clone() }; let a = self.axis(w, &all); line += 1;
            for on in [true, false] {
                let u = if on { w } else { -w }; let next: Vec<Vec<usize>> = lumps.iter().map(|g| { let b = self.blocks(a, on, g); (0..lumps.len()).filter(|&k| lumps[k].meets(&b)).collect() }).collect();
                for r in Self::rings(lumps.len(), &next) {
                    let mut g = Set::none(self.n); for &k in &r { g.add(&lumps[k]); } let mut k = r.len(); let rest = base.less(&g); if rest.empty() { continue; } let key = |k: usize, g: &Set, s: &Self| { let rest = base.less(g); let turn = s.other(g, &rest, u); let z = if turn { -u.z } else { u.z }; (k.min(lumps.len() - k), if z > 0.9 { 0 } else if z > -0.9 { 1 } else { 2 }, s.size(if turn { &rest } else { g })) }; if best.as_ref().is_some_and(|b| key(k, &g, self) >= b.0) { continue; }
                    // Something soft that's shut in goes along with what shuts it in.
                    let mut ok = true; if self.hard.len() < self.n { for _ in 0..self.n { let rest = base.less(&g); if rest.empty() { ok = false; break; } let Some(x) = self.soft_ok(&g, &rest) else { break }; if g.has(x) { ok = false; break; } loop { let b = self.blocks(a, on, &g).with(&Set::of(self.n, [x])); let mut grew = false; for l in &lumps { if l.meets(&b) && !l.within(&g) { g.add(l); k += 1; grew = true; } } if !grew { break; } } } }
                    if !ok || base.less(&g).empty() { continue; } let q = key(k, &g, self); if best.as_ref().is_none_or(|b| q < b.0) { best = Some((q, g, Way::One(a, on))); }
                }
            }
        }
        let (g, way) = match best { Some((_, g, w)) => (g, w), None => self.corner(&base, &lumps)? }; Some(self.settle(here, g, way, &loose, &gone))
    }
    /// Which ties that takes undoing, and which screws go along with which side.
    fn settle(&mut self, here: &Set, g: Set, way: Way, loose: &[usize], gone: &Set) -> Split {
        let side = |t: usize, g: &Set, s: &Self| -> (bool, bool) { let m = s.members[t].both(here).less(gone); (m.meets(g), !m.within(g)) }; let mut need: Vec<usize> = loose.iter().copied().filter(|&t| { let (a, b) = side(t, &g, self); a && b }).collect(); let mut full;
        loop {
            full = g.clone(); let mut rest = here.less(gone).less(&g); for &t in loose { if need.contains(&t) { continue; } let f = self.members[t].both(gone); if side(t, &g, self).0 { full.add(&f); } else { rest.add(&f); } }
            let screws = |s: &Set| s.both(gone); let hit = self.first_hit(way, &full, &rest, &screws(&full).with(&screws(&rest))); if let Some(f) = hit { need.push(*loose.iter().find(|&&t| !need.contains(&t) && self.members[t].has(f)).unwrap()); continue; }
            // A tie's tool may need another tie's screws out of its way.
            let mut now = here.both(&self.hard); let mut order = vec![]; let mut stop = None; while order.len() < need.len() { match need.iter().copied().find(|t| !order.contains(t) && self.undoes(*t, &now).is_some()) { Some(t) => { let o = self.undoes(t, &now).unwrap(); now.cut(&o); order.push(t); } None => { stop = loose.iter().copied().find(|t| !need.contains(t) && self.undoes(*t, &now).is_some()); break; } } }
            if order.len() == need.len() { return Split { g: full, way, ties: order }; } match stop { Some(t) => need.push(t), None => return Split { g: full, way, ties: order } }
        }
    }
    /// A screw on either side that would be hit.
    fn first_hit(&mut self, way: Way, g: &Set, rest: &Set, screws: &Set) -> Option<usize> {
        if screws.empty() { return None; } match way {
            Way::One(a, on) => { for i in g.list() { let r = self.row(a, on, i).both(rest); if screws.has(i) && !r.empty() { return Some(i); } let r = r.both(screws); if !r.empty() { return Some(r.list()[0]); } } None }
            Way::Two(w, d, v) => { let b = self.past(g, rest, w, v, false); for (i, j, room, taken) in b { if room < d || taken.has(d, d) { if screws.has(j) { return Some(j); } if screws.has(i) { return Some(i); } } } None }
        }
    }
    /// The box round each of these as it's seen that way, a little on the big side.
    fn outer(&self, v: &View, l: &[usize]) -> Vec<[f32; 6]> { l.iter().map(|&i| { let q = &self.solid[i]; let (m, h) = (q.mid[0] - self.mid, q.half[0]); let mut b = [0.0f32; 6]; for (k, u) in [v.u, v.v, v.w].iter().enumerate() { let (c, e) = (m.dot(*u), h.dot(u.abs()) + 1e-3); b[k] = (c - e) as f32; b[k + 3] = (c + e) as f32; } b }).collect() }
    /// For each two parts, one from each side: how far the first can go along `w`, and from where along that it can't then go on along `v`. With `now`, only as far as it can go along `w` as things stand.
    fn past(&mut self, g: &Set, rest: &Set, w: V3, v: V3, now: bool) -> Vec<(usize, usize, f64, Taken)> {
        let (one, two) = (View::new(w), View { u: w, v: v.cross(w), w: v }); let (gl, rl) = (g.both(&self.hard).list(), rest.both(&self.hard).list()); let mut o = vec![];
        // Only those whose boxes could ever meet are looked at any closer.
        let (g1, r1, g2, r2) = (self.outer(&one, &gl), self.outer(&one, &rl), self.outer(&two, &gl), self.outer(&two, &rl)); let mut most = 0.0f64; for a in &g2 { for c in &r2 { most = most.max((c[3] - a[0]) as f64 + 1.0); } }
        let mut flat: [Vec<Option<Flat>>; 4] = [&gl, &rl, &gl, &rl].map(|l| l.iter().map(|_| None).collect()); let full = most; let mut free = vec![full; gl.len() * rl.len()]; for (x, &i) in gl.iter().enumerate() { for (y, &j) in rl.iter().enumerate() {
            if !shadows(&g1[x], &r1[y]) || r1[y][5] <= g1[x][2] || (now && (r1[y][2] - g1[x][5]) as f64 >= most) { continue; } for (k, a, b) in [(0, x, i), (1, y, j)] { if flat[k][a].is_none() { flat[k][a] = Some(one.flat(&self.solid[b], self.mid)); } } let (a, c) = (flat[0][x].as_ref().unwrap(), flat[1][y].as_ref().unwrap()); let (p, q) = (&self.solid[i], &self.solid[j]); let r = match self.fits(i, j, w) { None => room((p, a), (q, c), most, &mut self.todo), Some(true) => { let r = room((p, &a.end(true)), (q, c), most, &mut self.todo); caught((p, a), (q, c), true, r, &mut self.todo) } Some(false) => { let r = room((p, a), (q, &c.end(false)), most, &mut self.todo); caught((p, a), (q, c), false, r, &mut self.todo) } }; free[x * rl.len() + y] = r; if now { most = most.min(r); if most < 0.2 + self.hair { return vec![]; } }
        } }
        for (x, &i) in gl.iter().enumerate() { for (y, &j) in rl.iter().enumerate() {
            let mut t = Taken::default(); if g2[x][1] < r2[y][4] && r2[y][1] < g2[x][4] && r2[y][5] > g2[x][2] && r2[y][3] > g2[x][0] && ((r2[y][0] - g2[x][3]) as f64) < most { for (k, a, b) in [(2, x, i), (3, y, j)] { if flat[k][a].is_none() { flat[k][a] = Some(two.flat(&self.solid[b], self.mid)); } } sideways((&self.solid[i], flat[2][x].as_ref().unwrap()), (&self.solid[j], flat[3][y].as_ref().unwrap()), most, &mut t, &mut self.todo); }
            let f = free[x * rl.len() + y]; if f < full || !t.0.is_empty() { o.push((i, j, f, t)); }
        } } o
    }
    /// Something that has to go over first and then on, square to that: a hook, a keyhole, a lid under a lip.
    fn corner(&mut self, base: &Set, lumps: &[Set]) -> Option<(Set, Way)> {
        let mut best: Option<(usize, f64, Set, Way)> = None; let mut lines = self.more.clone(); lines.truncate(CORNERS); for &w0 in &lines { if !lines.iter().any(|u| u.dot(w0).abs() < SQUARE) { continue; } let a = self.axis(w0, base); let v = View::new(w0); let hard = base.both(&self.hard).list(); let flat: Vec<Flat> = hard.iter().map(|&i| v.flat(&self.solid[i], self.mid)).collect();
            for on in [true, false] {
                let w = if on { w0 } else { -w0 }; // Whatever is right up against it that way has to go along.
                let mut tight = vec![Set::none(self.n); self.n]; let mut known = vec![f64::NAN; hard.len() * hard.len()]; for (x, &i) in hard.iter().enumerate() { for (y, &j) in hard.iter().enumerate() { if i == j || !self.row(a, on, i).has(j) { continue; } let cap = 0.5 + self.hair; let (p, q) = ((&self.solid[i], &flat[x]), (&self.solid[j], &flat[y])); let r = if on { room(p, q, cap, &mut self.todo) } else { room(q, p, cap, &mut self.todo) }; if r < cap { known[x * hard.len() + y] = r; } if r < 0.35 + self.hair { tight[i].put(j); } } }
                // Each lot that could go over at all, and how far before it meets something.
                let mut lots: Vec<(usize, Vec<usize>, Vec<usize>, Set, f64)> = vec![]; for l in lumps { let mut g = l.clone(); let mut k = 1; loop { let mut b = Set::none(self.n); for i in g.list() { b.add(&tight[i]); } b.cut(&g); if b.empty() { break; } for m in lumps { if m.meets(&b) { g.add(m); k += 1; } } }
                    let rest = base.less(&g); if rest.empty() || !g.meets(&self.hard) || lots.iter().any(|q| q.3 == g) || best.as_ref().is_some_and(|b| b.0 <= k) { continue; } let (mine, them): (Vec<usize>, Vec<usize>) = (0..hard.len()).partition(|&x| g.has(hard[x])); let mut most = 1e6; for &x in &mine { for &y in &them { if self.row(a, on, hard[x]).has(hard[y]) { let r = &mut known[x * hard.len() + y]; let (p, q) = if on { (x, y) } else { (y, x) }; if r.is_nan() { let (a, c) = (flat[p].b[0][5], flat[q].b[0][2]); if (c - a) as f64 >= most { continue; } *r = room((&self.solid[hard[p]], &flat[p]), (&self.solid[hard[q]], &flat[q]), 1e6, &mut self.todo); } most = most.min(*r); } } } lots.push((k, mine, them, g, most)); }
                for &u0 in &lines { if u0.dot(w).abs() > SQUARE || lots.is_empty() { continue; } let u0 = (u0 - w * u0.dot(w)).unit(); for u in [u0, -u0] {
                    let v = View { u: w, v: u.cross(w), w: u }; let b = self.outer(&v, &hard); let mut seen: Vec<Option<Flat>> = hard.iter().map(|_| None).collect(); for (k, mine, them, g, most) in &lots { if best.as_ref().is_some_and(|b| b.0 < *k) { continue; } let mut t = Taken::default();
                        'all: for &x in mine { for &y in them { let (p, q) = (&b[x], &b[y]); let (l, h) = (((q[0] - p[3]) as f64).max(0.0), ((q[3] - p[0]) as f64).min(*most)); if p[1] >= q[4] || q[1] >= p[4] || q[5] <= p[2] || l >= h || t.has(l, h) { continue; } for k in [x, y] { if seen[k].is_none() { seen[k] = Some(v.flat(&self.solid[hard[k]], self.mid)); } } sideways((&self.solid[hard[x]], seen[x].as_ref().unwrap()), (&self.solid[hard[y]], seen[y].as_ref().unwrap()), *most, &mut t, &mut self.todo); if t.free(*most).is_none() { break 'all; } } }
                        if let Some((lo, hi)) = t.free(*most) { if self.soft_ok(g, &base.less(g)).is_some() { continue; } let d = if hi >= 1e6 { lo + 0.25 } else { lo + ((hi - lo) / 2.0).min(0.25) }; if best.as_ref().is_none_or(|b| (*k, d) < (b.0, b.1)) { best = Some((*k, d, g.clone(), Way::Two(w, d, u))); } } }
                } }
            }
            if best.as_ref().is_some_and(|b| b.0 == 1) { break; }
        } best.map(|b| (b.2, b.3))
    }
    /// Looks at where these parts lie against each other for more ways to go: square to the faces, along the edge two faces make, and between two that lean in. Says if there were any new ones.
    fn touching(&mut self, here: &Set) -> bool {
        if self.looked.iter().any(|l| here.within(l)) { return false; } self.looked.push(here.clone()); let had = self.more.len(); // Screws come out by where their tools go.
        let screws = Set::of(self.n, self.spots.iter().flatten().filter(|s| !s.nut).flat_map(|s| s.fix.iter().copied())); let l = here.both(&self.hard).less(&screws).list(); let mut found: Vec<(V3, usize)> = vec![]; let mut flats: Vec<(V3, f64, V3)> = vec![];
        for (k, &i) in l.iter().enumerate() { for &j in &l[k + 1..] { let (a, b) = (&self.solid[i], &self.solid[j]); let d = (a.mid[0] - b.mid[0]).abs() - a.half[0] - b.half[0]; if d.x.max(d.y).max(d.z) > 0.6 { continue; } let one = |i: usize| Body { trees: self.p[i].trees.iter().copied().filter(|t| !t.tri.is_empty()).collect(), at: self.p[i].at }; let spots = self.desk.spots(&one(i), &one(j), 0.4); let n: Vec<V3> = spots.iter().map(|s| s.n).collect(); for s in &spots { match flats.iter_mut().find(|f| f.0.cross(s.n).norm() < 5e-4) { Some(f) => f.1 += s.area, None => flats.push((s.n, s.area, s.u)) } }
            let mut mine: Vec<(V3, usize)> = vec![]; let mut add = |w: V3| { let w = w.unit(); if w != V3::ZERO { match mine.iter_mut().find(|m| m.0.cross(w).norm() < 5e-4) { Some(m) => m.1 += 1, None => mine.push((w, 1)) } } }; for (x, &p) in n.iter().enumerate() { add(p); for &q in &n[x + 1..] { let c = p.cross(q); if c.norm() > 0.3 { add(c); if p.dot(q) < -1e-6 { add(p + q); } } } }
            // Only those that take one straight off the other. Round a pin or a cone there's one that all the faces agree on.
            mine.retain(|(w, _)| n.iter().all(|p| p.dot(*w) < 1e-3) || n.iter().all(|p| p.dot(*w) > -1e-3)); if n.len() > 6 { order(&mut mine, |a, b| b.1.cmp(&a.1)); mine.truncate(1); let m = n.iter().fold(V3::ZERO, |a, b| a + *b); if m.norm() > 0.3 * n.len() as f64 { mine.push((m.unit(), 1)); } } let mine = mine.into_iter().map(|m| m.0);
            for w in mine { match found.iter_mut().find(|f| f.0.cross(w).norm() < 5e-4) { Some(f) => f.1 += 1, None => found.push((w, 1)) } } } }
        order(&mut found, |a, b| b.1.cmp(&a.1)); for f in found.into_iter().take(48) { line(&mut self.more, f.0); }
        // Something held only between two faces can go any way along them. The biggest faces there say which are likely, and then the edges of the biggest two.
        order(&mut flats, |a, b| b.1.total_cmp(&a.1)); flats.truncate(5); for (k, p) in flats.iter().enumerate() { line(&mut self.more, p.0); for q in &flats[k + 1..] { line(&mut self.more, p.0.cross(q.0)); } } for p in flats.iter().take(2) { line(&mut self.more, p.2); line(&mut self.more, p.0.cross(p.2)); } self.more.len() > had
    }

    // ---- telling it ----
    /// How far this has to go to be past everything else there.
    fn far(&self, g: &Set, rest: &Set, u: V3) -> f64 { let mut l = f64::INFINITY; let mut h = -f64::INFINITY; let ax = self.axes.iter().find(|a| (a.w == u || a.w == -u) && g.with(rest).within(&a.of)); let end = |i: usize| match ax { Some(a) => { let e = a.ends[i]; if a.w == u { e } else { (-e.1, -e.0) } } None => self.solid[i].tri.iter().flatten().fold((f64::INFINITY, -f64::INFINITY), |e, q| { let k = q.dot(u); (e.0.min(k), e.1.max(k)) }) }; for i in g.list() { l = l.min(end(i).0); } for i in rest.list() { h = h.max(end(i).1); } if l.is_finite() && h.is_finite() { (h - l + self.hair).max(0.0) } else { 0.0 } }
    /// Undoes a tie: its nuts come off, then its screws. What has no screw of its own is told with the next move.
    fn undo(&mut self, t: usize, here: &mut Set, moves: &mut Vec<Move>, held: &mut Vec<(usize, V3)>) {
        let mut now = here.both(&self.hard); self.undone[t] = true; let rounds = self.rounds(t, &now).0; if rounds.is_empty() { held.push((t, V3::ZERO)); }
        for ks in rounds { let mut l: Vec<(V3, Vec<usize>, f64)> = vec![]; for nut in [true, false] { for s in ks.iter().map(|&k| &self.spots[t][k]).filter(|s| s.nut == nut) { let fix: Vec<usize> = if nut && !s.free(&now) { vec![] } else { s.fix.iter().copied().filter(|&f| here.has(f)).collect() }; match l.iter_mut().find(|q| q.0.dot(s.out) > 0.9999) { Some(q) => { q.1.extend(fix); q.2 = q.2.max(s.long); } None => l.push((s.out, fix, s.long)) } } }
        for (out, mut fix, long) in l { if fix.is_empty() { held.push((t, out)); continue; } order(&mut fix, Ord::cmp); here.cut(&Set::of(self.n, fix.iter().copied())); let mut undo = std::mem::take(held); undo.push((t, out)); moves.push(Move { parts: fix, way: out, far: long, undo }); } now.keep(here); }
    }
    /// One lot goes. The smaller side is the one that's moved: it comes to the same.
    fn go(&self, g: &Set, rest: &Set, way: Way, mut undo: Vec<(usize, V3)>, moves: &mut Vec<Move>) {
        let turn = !rest.empty() && self.other(g, rest, if let Way::Two(w, _, _) = way { w } else { self.way(way) }); let (g, rest, k) = if turn { (rest, g, -1.0) } else { (g, rest, 1.0) }; let u = self.way(way) * k; let first = if let Way::Two(w, _, _) = way { w * k } else { u }; for q in &mut undo { if q.1 == V3::ZERO { q.1 = first; } }
        if let Way::Two(w, d, _) = way { moves.push(Move { parts: g.list(), way: w * k, far: d, undo: std::mem::take(&mut undo) }); } moves.push(Move { parts: g.list(), way: u, far: self.far(g, rest, u), undo });
    }
    /// Takes these all the way apart, as far as they go.
    fn take(&mut self, mut here: Set, moves: &mut Vec<Move>, stuck: &mut Vec<Stuck>) {
        loop {
            let Some(s) = self.split(&here) else { break }; let mut held = vec![]; for t in s.ties { self.undo(t, &mut here, moves, &mut held); } let rest = here.less(&s.g); self.go(&s.g, &rest, s.way, held, moves);
            let (small, big) = if s.g.len() > rest.len() { (rest, s.g) } else { (s.g, rest) }; if small.len() > 1 { self.take(small, moves, stuck); } here = big;
        }
        let mut held = vec![]; for t in self.loose(&here).0 { self.undo(t, &mut here, moves, &mut held); } if let Some(s) = self.why(&here, None) { stuck.push(s); }
    }
    /// What's keeping these together, if it isn't glue.
    fn why(&mut self, here: &Set, want: Option<usize>) -> Option<Stuck> {
        let glued = self.lumps(here, |t| self.ties[t].never); if glued.len() < 2 { return None; } let mut by: Vec<(usize, usize, V3)> = vec![]; let mut why = None; let now = here.both(&self.hard); let (loose, gone) = self.loose(here); let base = here.less(&gone);
        for t in 0..self.ties.len() { if self.undone[t] || self.ties[t].never || loose.contains(&t) || !self.members[t].meets(here) || glued.iter().any(|g| self.members[t].both(here).within(g)) { continue; } let now = now.less(&gone); let mut of: Vec<usize> = vec![]; let (_, out, left) = self.rounds(t, &now); let now = now.less(&out); let turns = left.iter().all(|&k| { let s = &self.spots[t][k]; !s.bar.meets(&now) && s.turns(&now) });
            for s in left.iter().map(|&k| &self.spots[t][k]) { let who = s.fix.first().or(self.ties[t].holds.first()).copied().unwrap_or(0); let l = s.ways(self.n).into_iter().map(|w| w.both(&now)).min_by_key(|w| w.len()).unwrap(); for j in l.list() { by.push((who, j, s.out)); if !of.contains(&j) { of.push(j); } } } if why.is_none() { why = Some((if turns { Why::Shut(t) } else { Why::Tie(t) }, of)); } }
        let mut lumps = self.lumps(&base, |t| !loose.contains(&t)); order(&mut lumps, |a, b| self.size(a).total_cmp(&self.size(b))); if let Some(w) = want { order(&mut lumps, |a, b| b.has(w).cmp(&a.has(w))); }
        if lumps.len() > 1 { for (k, g) in lumps.iter().enumerate().take(lumps.len() - (want.is_none() && lumps.len() > 1) as usize) {
            let mut all: Vec<(usize, usize, V3)> = vec![]; let mut of: Vec<usize> = vec![]; let mut one = g.list().into_iter().find(|&i| self.hard.has(i)).unwrap_or(g.list()[0]); if let Some(w) = want { if g.has(w) { one = w; } }
            if !g.meets(&self.hard) { for x in g.list() { if let Some(l) = self.threaded(x, &base.less(g)) { for j in l { if !of.contains(&j) { of.push(j); all.push((x, j, V3::ZERO)); } } } else { for (u, s) in self.lines_out(x).to_vec() { for j in s.both(&base).list() { if !of.contains(&j) { of.push(j); all.push((x, j, u)); } } } } } }
            else { let size = |s: &Self, i: &usize| -s.solid[*i].half.first().map_or(0.0, |h| h.norm()); for line in [2, 0, 1] { let a = self.axis(self.more[line], here); for on in [true, false] { let u = self.way(Way::One(a, on)); for i in g.list() { let mut l = self.row(a, on, i).both(&base).less(g).list(); order(&mut l, |a, b| size(self, a).total_cmp(&size(self, b))); for j in l { if !of.contains(&j) { of.push(j); } if !all.iter().any(|q| q.0 == i && q.1 == j) { all.push((i, j, u)); } } } } } }
            // Drawn into each other: no way out could ever be clear.
            let into = all.iter().copied().find(|q| { let a = self.solid[q.0].tri.len().min(self.solid[q.1].tri.len()) > 0; a && self.crosses(q.0, q.1) }); if why.is_none() || (want.is_some() && k == 0) { if let Some(q) = into { why = Some((Why::Into(q.0), vec![q.1])); } else if !of.is_empty() { why = Some((Why::Part(one), of)); } } by.extend(all);
        } }
        let (w, of) = why.unwrap_or((Why::Part(here.list()[0]), vec![])); by.truncate(200); Some(Stuck { parts: here.list(), by, why: w, of, never: (0..self.ties.len()).filter(|&t| self.ties[t].never && self.members[t].meets(here)).collect() })
    }
    fn crosses(&mut self, i: usize, j: usize) -> bool { let v = View::new(V3::Z); let (a, c) = (v.flat(&self.solid[i], self.mid), v.flat(&self.solid[j], self.mid)); let one = |k: usize| self.solid[k].tri.first().map(|t| (t[0] + t[1] + t[2]) * (1.0 / 3.0)); both((&self.solid[i], &a), (&self.solid[j], &c), &mut self.todo, &mut |a, c| shadows(a, c) && a[2] < c[5] && c[2] < a[5], &mut |t, o| ahead(t, o).is_some_and(|d| d.0 < 0.0 && d.1 > 0.0), &mut || false) || one(i).is_some_and(|x| holds(&self.p[j], x)) || one(j).is_some_and(|x| holds(&self.p[i], x)) }
}

/// The order a design comes apart in, as far as it does.
pub fn apart(p: &[Part], ties: &[Tie], hair: f64) -> Apart {
    let mut w = Work::new(p, ties, hair); let (mut moves, mut stuck) = (vec![], vec![]); if p.is_empty() { return Apart::default(); } w.take(Set::of(p.len(), 0..p.len()), &mut moves, &mut stuck);
    // More than one lump may be stuck. The first says why, and the rest add what they have.
    let stuck = stuck.into_iter().reduce(|mut a, b| { a.parts.extend(b.parts); a.by.extend(b.by); a.never.extend(b.never); a }); Apart { moves, stuck }
}

// ---- getting one part out ----
/// Something that's to go: which parts, which way, and what must be gone or undone before it.
#[derive(Clone)] struct Goer { g: Set, way: Way, need: Set }
#[derive(Clone, Copy, PartialEq, Eq, Debug)] enum Ask { Part(usize, usize), Tie(usize) }
#[derive(Clone)] struct Plan { cost: usize, goers: Vec<Goer>, ties: Vec<usize>, asks: Vec<Ask>, turn: usize }
impl PartialEq for Plan { fn eq(&self, o: &Plan) -> bool { self.cmp(o).is_eq() } } impl Eq for Plan {} impl PartialOrd for Plan { fn partial_cmp(&self, o: &Plan) -> Option<std::cmp::Ordering> { Some(self.cmp(o)) } }
impl Ord for Plan { fn cmp(&self, o: &Plan) -> std::cmp::Ordering { let k = |p: &Plan| (p.cost + p.asks.iter().any(|a| matches!(a, Ask::Part(..))) as usize, p.asks.len(), p.turn); k(o).cmp(&k(self)) } }
/// How many ways of doing it are looked at before the best so far has to do. Working out how a lump could go counts for more, the more lumps there are.
const TRIES: usize = 4000;
impl Work<'_> {
    /// Undoing a tie counts one for each place, and one if it has none.
    fn price(&self, t: usize) -> usize { self.spots[t].len().max(1) }
    fn crossing(&self, g: &Set) -> Vec<usize> { (0..self.ties.len()).filter(|&t| !self.ties[t].never && self.members[t].meets(g) && !self.members[t].within(g)).collect() }
    /// Screws whose tie is all on one side go with it.
    fn carry(&self, g: &Set) -> Set { let mut o = g.clone(); for (t, tie) in self.ties.iter().enumerate() { if !tie.holds.is_empty() && tie.holds.iter().all(|&h| g.has(h)) { o.add(&self.members[t]); } } o }
    /// The lots round `m` that cost least to part from `stay`: ties cost what they cost to undo, and with `a` whatever's in the way goes along. The smallest such lot and the biggest.
    fn cheapest(&self, lumps: &[Set], m: usize, stay: &Set, a: Option<(usize, bool)>) -> Vec<Set> {
        let ties: Vec<usize> = (0..self.ties.len()).filter(|&t| !self.ties[t].never).collect(); let (k, big) = (lumps.len(), 1 << 20); let n = k + 2 * ties.len(); let mut cap = vec![0i32; n * n]; for (i, &t) in ties.iter().enumerate() { let (x, y) = (k + 2 * i, k + 2 * i + 1); cap[x * n + y] = self.price(t) as i32; for (j, l) in lumps.iter().enumerate() { if self.members[t].meets(l) { cap[j * n + x] = big; cap[y * n + j] = big; } } }
        if let Some((a, on)) = a { for (j, l) in lumps.iter().enumerate() { let b = self.blocks(a, on, l); if !b.empty() { for (i, o) in lumps.iter().enumerate() { if i != j && o.meets(&b) { cap[j * n + i] = big; } } } } } let ends: Vec<bool> = (0..n).map(|i| i < k && lumps[i].meets(stay)).collect(); if ends[m] { return vec![]; }
        for _ in 0..500 { let mut from = vec![usize::MAX; n]; from[m] = m; let mut l = vec![m]; let mut i = 0; let mut end = None; while i < l.len() { let x = l[i]; i += 1; if ends[x] { end = Some(x); break; } for y in 0..n { if from[y] == usize::MAX && cap[x * n + y] > 0 { from[y] = x; l.push(y); } } }
            let Some(e) = end else { let near = Set::of(self.n, lumps.iter().enumerate().filter(|l| from[l.0] != usize::MAX).flat_map(|l| l.1.list())); let mut to: Vec<bool> = ends.clone(); let mut l: Vec<usize> = (0..n).filter(|&i| ends[i]).collect(); while let Some(y) = l.pop() { for x in 0..n { if !to[x] && cap[x * n + y] > 0 { to[x] = true; l.push(x); } } } let wide = Set::of(self.n, lumps.iter().enumerate().filter(|l| !to[l.0]).flat_map(|l| l.1.list())); return if near == wide { vec![near] } else { vec![near, wide] }; };
            let mut f = big; let mut y = e; while y != m { let x = from[y]; f = f.min(cap[x * n + y]); y = x; } if f >= big { return vec![]; } let mut y = e; while y != m { let x = from[y]; cap[x * n + y] -= f; cap[y * n + x] += f; y = x; } } vec![]
    }
    /// Ways to get lump `m` clear of `stay`, none needing everything another does.
    fn goers(&mut self, lumps: &[Set], m: usize, stay: &Set, last: bool, corners: bool) -> Vec<Goer> {
        let all = Set::of(self.n, 0..self.n); let lines = self.more.clone(); let one = self.carry(&lumps[m]); let mut o: Vec<Goer> = vec![]; if !lumps[m].meets(&self.hard) { for x in lumps[m].list().into_iter().take(1) { for (u, s) in self.lines_out(x).to_vec() { let mut l = vec![s]; let mut k = 0; while k < l.len() && l.len() < 60 { match self.threaded(x, &all.less(&l[k])) { None => k += 1, Some(ring) => { let s = l.remove(k); for i in ring { let q = s.with(&Set::of(self.n, [i])); if !stay.has(i) && !l.contains(&q) { l.push(q); } } } } } l.truncate(k); for s in l { o.push(Goer { g: one.clone(), way: Way::Two(u, 0.0, u), need: s }); } } } }
        else {
            let mut hangs = if last { vec![] } else { self.cheapest(lumps, m, stay, None) }; hangs.push(one.clone());
            for w in &lines { let a = self.axis(*w, &all); for on in [true, false] { let mut gs = hangs.clone(); if !last { gs.extend(self.cheapest(lumps, m, stay, Some((a, on)))); } for g in gs { let g = self.carry(&g); if g.len() == self.n || (g != one && g.meets(stay)) { continue; } let need = self.blocks(a, on, &g); o.push(Goer { g, way: Way::One(a, on), need }); } } }
            if corners && (last || lumps.len() <= 12 || o.iter().all(|q| q.need.meets(stay))) && !o.iter().any(|q| q.need.empty() && q.g == one) { { let rest = all.less(&one); let few = &lines[..lines.len().min(CORNERS)]; for &w0 in few { for w in [w0, -w0] { for &u0 in few { if u0.dot(w0).abs() > SQUARE { continue; } let u0 = (u0 - w0 * u0.dot(w0)).unit(); for u in [u0, -u0] { let l = self.past(&one, &rest, w, u, lumps.len() > 12); let mut at: Vec<f64> = l.iter().flat_map(|q| q.3 .0.iter().map(|s| s.1)).filter(|d| *d > 0.0).collect(); order(&mut at, f64::total_cmp); at.dedup_by(|a, b| (*a - *b).abs() < 0.05); for d in at.into_iter().take(24) { let d = d + 0.05; o.push(Goer { g: one.clone(), way: Way::Two(w, d, u), need: Set::of(self.n, l.iter().filter(|q| q.2 < d || q.3.has(d, d)).map(|q| q.1)) }); } } } } } } }
        }
        // What stays put can't be in the way, unless it's the last to go. Of the rest, keep those that don't need more than another with no more to undo.
        o.retain(|q| last || !q.need.meets(stay)); let mut l: Vec<(Vec<usize>, Goer)> = o.into_iter().map(|q| (self.crossing(&q.g), q)).collect(); { let key = |q: &(Vec<usize>, Goer)| (q.1.need.len(), q.0.iter().map(|&t| self.price(t)).sum::<usize>(), matches!(q.1.way, Way::Two(..)), q.1.g.len()); order(&mut l, |a, b| key(a).cmp(&key(b))); }; let mut out: Vec<(Vec<usize>, Goer)> = vec![];
        for q in l { if q.0.iter().any(|&t| self.spots[t].iter().any(|s| s.bar.less(&self.members[t]).meets(stay) && !last)) { continue; } if !out.iter().any(|x| x.1.need.within(&q.1.need) && x.0.iter().all(|t| q.0.contains(t)) && (x.1.g.within(&q.1.g) && (x.1.g == q.1.g || q.1.g.less(&x.1.g).both(&q.1.need).empty() && x.1.g.len() == q.1.g.len()))) { out.push(q); } } out.into_iter().map(|q| q.1).collect()
    }
    /// What must be gone for this lot to go this way, out of the whole design.
    fn needs(&mut self, g: Set, way: Way) -> Goer {
        let all = Set::of(self.n, 0..self.n); match way { Way::One(a, on) => { let w = self.axes[a].w; let a = self.axis(w, &all); Goer { need: self.blocks(a, on, &g), way: Way::One(a, on), g } } Way::Two(u, d, v) => { let l = self.past(&g, &all.less(&g), u, v, false); Goer { need: Set::of(self.n, l.iter().filter(|x| x.2 < d || x.3.has(d, d)).map(|x| x.1)), way, g } } }
    }
    /// Does it in whatever order works. Nothing if it can't be done like that. If it's a screw that's wanted, it's over once that's out.
    fn play(&mut self, goers: &[Goer], ties: &[usize], screw: Option<usize>) -> Option<Vec<Move>> {
        let mut here = Set::of(self.n, 0..self.n); let (mut moves, mut held) = (vec![], vec![]); self.undone.fill(false); let (mut g, mut t): (Vec<&Goer>, Vec<usize>) = (goers.iter().collect(), ties.to_vec());
        while screw.map_or(!g.is_empty(), |x| here.has(x)) {
            if let Some(i) = g.iter().position(|q| !q.need.less(&q.g).both(&self.hard).meets(&here) && self.crossing(&q.g).iter().all(|&t| self.undone[t] || !self.members[t].less(&q.g).meets(&here) || !self.members[t].both(&q.g).meets(&here))) { let q = g.remove(i); let mine = q.g.both(&here); if mine.empty() { continue; } let rest = here.less(&mine); let soft = mine.meets(&self.hard) && self.hard.len() < self.n && self.soft_ok(&mine, &rest).is_some(); if soft { self.undone.fill(false); return None; } let way = if let Way::Two(u, 0.0, _) = q.way { u } else { V3::ZERO }; if way != V3::ZERO { let far = self.far(&mine, &rest, way); let undo = held.drain(..).map(|(t, f)| (t, if f == V3::ZERO { way } else { f })).collect(); moves.push(Move { parts: mine.list(), way, far, undo }); } else { self.go(&mine, &rest, q.way, std::mem::take(&mut held), &mut moves); } here = rest; continue; }
            let now = here.both(&self.hard); let Some(i) = t.iter().position(|&t| self.undoes(t, &now).is_some()) else { self.undone.fill(false); return None; }; let x = t.remove(i); self.undo(x, &mut here, &mut moves, &mut held);
        } self.undone.fill(false); Some(moves)
    }
}
/// The shortest way to get one part out by itself: every lot moved counts one, and so does every screw. Or why it can't be done.
pub fn out(p: &[Part], ties: &[Tie], want: usize, hair: f64) -> Apart {
    let n = p.len(); let mut w = Work::new(p, ties, hair); let all = Set::of(n, 0..n); let lumps = w.lumps(&all, |t| ties[t].never); let mine = lumps.iter().position(|l| l.has(want)).unwrap(); if lumps[mine].len() > 1 { let of: Vec<usize> = lumps[mine].list().into_iter().filter(|&i| i != want).collect(); return Apart { moves: vec![], stuck: Some(Stuck { parts: lumps[mine].list(), by: of.iter().map(|&j| (want, j, V3::ZERO)).collect(), why: Why::Joined(want), of, never: (0..ties.len()).filter(|&t| ties[t].never && w.members[t].has(want)).collect() }) }; } if n == 1 { return Apart::default(); }
    w.touching(&all);
    // Can it be done at all? This also gives one way, to beat.
    let mut here = all.clone(); let (mut goers, mut undo): (Vec<Goer>, Vec<usize>) = (vec![], vec![]); while here.len() > 1 {
        let Some(s) = w.split(&here) else { let (loose, gone) = w.loose(&here); if gone.has(want) || here.less(&gone).list() == [want] { undo.extend(loose); break; } let stuck = w.why(&here, Some(want)); w.undone.fill(false); return Apart { moves: vec![], stuck }; };
        for &t in &s.ties { let now = here.both(&w.hard); here.cut(&w.undoes(t, &now).unwrap_or(Set::none(n))); w.undone[t] = true; undo.push(t); } if !here.has(want) { break; } let rest = here.less(&s.g); let (g, way) = if s.g.has(want) { (rest.clone(), match s.way { Way::One(a, on) => Way::One(a, !on), Way::Two(a, d, b) => Way::Two(-a, d, -b) }) } else { (s.g.clone(), s.way) }; here.cut(&g); goers.push(Goer { g, way, need: Set::none(n) });
    } w.undone.fill(false);
    // Whatever turns out not to be needed is left where it is. A way that was clear only because others had gone says so here.
    for q in &mut goers { *q = w.needs(q.g.clone(), q.way); }
    let screw = (0..ties.len()).find(|&t| !ties[t].never && w.spots[t].iter().any(|s| s.fix.contains(&want)));
    let fits = |w: &mut Work, g: &[Goer], t: &[usize]| -> Option<Vec<Move>> { let m = w.play(g, t, screw.map(|_| want))?; if screw.is_some() { return Some(m); } let mut here = all.clone(); let mut near = all.clone(); for q in &m { let s = Set::of(n, q.parts.iter().copied()); if s.has(want) { near.keep(&s); } else { near.cut(&s); } here.cut(&s); } (near.list() == [want]).then_some(m) };
    let cost = |w: &Work, g: &[Goer], t: &[usize]| g.len() + t.iter().map(|&t| w.price(t)).sum::<usize>(); let mut best: Option<(usize, Vec<Move>)> = fits(&mut w, &goers, &undo).map(|m| (cost(&w, &goers, &undo), m));
    // Leave each thing out in turn. If it was only gone because something else would have hit it, let it go along with that.
    while best.is_some() { let mut less = false; for i in (0..goers.len()).rev() { let mut tries = vec![goers.clone()]; tries[0].remove(i); let with: Vec<usize> = (0..goers.len()).filter(|&j| j != i && goers[j].need.meets(&goers[i].g)).take(3).collect(); for j in with { let mut l = goers.clone(); let g = l[j].g.with(&l[i].g); l[j] = w.needs(g, l[j].way); l.remove(i); tries.push(l); } for g in tries { if let Some(m) = fits(&mut w, &g, &undo) { best = Some((cost(&w, &g, &undo), m)); goers = g; less = true; break; } } }
        for i in (0..undo.len()).rev() { let mut t = undo.clone(); t.remove(i); if let Some(m) = fits(&mut w, &goers, &t) { best = Some((cost(&w, &goers, &t), m)); undo = t; less = true; } } if !less { break; } }
    // Then backwards from the part: what's in its way, and what's in the way of that.
    let mut heap = BinaryHeap::new(); let mut seen: HashSet<(Vec<(Vec<u64>, u64)>, Vec<usize>, Vec<(usize, usize)>)> = HashSet::new(); let mut known: Vec<((usize, usize), Vec<Goer>)> = vec![]; let mut turn = 0; heap.push(Plan { cost: 0, goers: vec![], ties: vec![], asks: vec![screw.map_or(Ask::Part(want, want), Ask::Tie)], turn }); let mut tries = 0;
    while let Some(mut s) = heap.pop() {
        if best.as_ref().is_some_and(|b| s.cost + s.asks.iter().any(|a| matches!(a, Ask::Part(..))) as usize >= b.0) { break; } tries += 1; if tries > TRIES { break; }
        let Some(ask) = s.asks.pop() else { if let Some(m) = fits(&mut w, &s.goers, &s.ties) { best = Some((s.cost, m)); break; } continue; };
        let mut push = |mut q: Plan, w: &Work| { let gone = q.goers.iter().fold(Set::none(n), |a, g| a.with(&g.g)); let mut left: Vec<Ask> = vec![]; for a in std::mem::take(&mut q.asks) { let drop = match a { Ask::Part(p, _) => gone.has(p) || q.ties.iter().any(|&t| w.spots[t].iter().any(|s| s.fix.contains(&p))), Ask::Tie(_) => false }; if !drop && !left.contains(&a) { left.push(a); } } q.asks = left; let mut k: Vec<(Vec<u64>, u64)> = q.goers.iter().map(|g| (g.g.0.clone(), match g.way { Way::One(a, on) => a as u64 * 2 + on as u64, Way::Two(u, d, v) => (u.x * 3.0 + u.y * 5.0 + u.z * 7.0 + d * 11.0 + v.x * 13.0 + v.y * 17.0 + v.z * 19.0).to_bits() })).collect(); order(&mut k, Ord::cmp); let mut t = q.ties.clone(); order(&mut t, Ord::cmp); let mut l: Vec<(usize, usize)> = q.asks.iter().map(|a| match *a { Ask::Part(p, _) => (0, p), Ask::Tie(t) => (1, t) }).collect(); order(&mut l, Ord::cmp); if seen.insert((k, t, l)) { turn += 1; q.turn = turn; heap.push(q); } };
        match ask {
            // The tie is paid for once, when it's first asked for.
            Ask::Tie(t) => { if s.ties.contains(&t) { push(s, &w); continue; } s.ties.push(t); let own = Set::of(n, ties[t].fixings.iter().copied()); s.cost += w.price(t); let mut sets = vec![Set::none(n)]; for q in &w.spots[t] { let l = q.ways(n); sets = fewest(sets.iter().flat_map(|a| l.iter().take(6).map(move |b| a.with(b))).collect()); sets.truncate(12); } for g in fewest(sets.iter().map(|g| g.less(&own)).collect()) { if screw.is_none() && g.has(want) { continue; } let mut q = s.clone(); q.asks.extend(g.list().into_iter().map(|p| Ask::Part(p, want))); push(q, &w); } }
            Ask::Part(x, by) => {
                if let Some(t) = (0..ties.len()).find(|&t| !ties[t].never && w.spots[t].iter().any(|s| s.fix.contains(&x))) { let mut q = s.clone(); q.asks.push(Ask::Tie(t)); push(q, &w); continue; }
                let m = lumps.iter().position(|l| l.has(x)).unwrap(); let last = m == mine; let key = (m, if last { mine } else { lumps.iter().position(|l| l.has(by)).unwrap() }); if !known.iter().any(|k| k.0 == key) { tries += lumps.len(); let mut stay = lumps[mine].clone(); stay.add(&lumps[key.1]); let mut l = w.goers(&lumps, m, &stay, last, true); if key.1 != mine { for q in w.goers(&lumps, m, &lumps[mine], last, false) { if !l.iter().any(|x| x.g == q.g && x.need == q.need) { l.push(q); } } } known.push((key, l)); }
                for g in &known.iter().find(|k| k.0 == key).unwrap().1 { let mut q = s.clone(); q.cost += 1; let new: Vec<usize> = w.crossing(&g.g).into_iter().filter(|t| !q.ties.contains(t)).collect(); q.asks.extend(g.need.list().into_iter().map(|p| Ask::Part(p, x))); q.asks.extend(new.into_iter().filter(|t| !s.asks.contains(&Ask::Tie(*t))).map(Ask::Tie)); q.goers.push(g.clone()); push(q, &w); }
            }
        }
    }
    match best { Some((_, moves)) => Apart { moves, stuck: None }, None => { w.undone.fill(false); let mut a = apart(p, ties, hair); if let Some(i) = a.moves.iter().position(|m| m.parts.contains(&want) && m.parts.iter().all(|p| screw.is_some_and(|t| ties[t].fixings.contains(p)))) { a.moves.truncate(i + 1); } a.stuck = None; a } }
}
// ---- the page's side: src/bench/sim/apart.ts ----
use crate::abi::{give, list, oops};
struct Read<'a>(&'a [f64]);
impl Read<'_> {
    fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let v = self.n(); if v >= 0.0 { v as usize } else { 0 } } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) }
    /// How many, then each of them. Never more than there are numbers left.
    fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() }
    /// One or nought, then the tool: its bars, one or nought, and its arm.
    fn tool(&mut self) -> Option<Tool> { (self.k() == 1).then(|| Tool { stem: self.many(|r| (r.n(), r.n())), swing: (self.k() == 1).then(|| [self.n(), self.n(), self.n(), self.n(), self.n()]) }) }
}
/// How far parts may be drawn into each other, and the part that's wanted or less than nothing. Then the parts: how each is turned, where it is, whether it's soft, and its shapes. Then the ties: what each holds, its fixings, whether it never comes undone, the places to work at and the tool, then the same for its nuts.
/// Back come the moves: the parts, the way, how far, and what's undone with where from. Then nought, or one and what's stuck: the parts, what's in the way of what, why, and the ties that never come undone.
#[no_mangle] pub extern "C" fn apart_run(p: *const f64, n: usize) -> usize {
    let mut r = Read(list(p, n)); let (hair, want) = (r.n(), r.n()); let parts = r.many(|r| { let at = Pose { r: M3(r.v(), r.v(), r.v()), t: r.v() }; let soft = r.k() == 1; Part { at, soft, trees: r.many(|r| unsafe { &*(r.k() as *const Shape) }) } });
    let ties = r.many(|r| Tie { holds: r.many(|r| r.k()), fixings: r.many(|r| r.k()), never: r.k() == 1, spots: r.many(|r| (r.v(), r.v())), tool: r.tool(), nuts: r.many(|r| (r.v(), r.v())), nut_tool: r.tool() }); if r.n() != 7.0 { return oops("The list of parts and what joins them stops short.".into()); }
    if ties.iter().any(|t| t.holds.iter().chain(&t.fixings).any(|&i| i >= parts.len())) || want >= parts.len() as f64 { return oops("Something is joined to a part that isn't there.".into()); }
    let a = if want >= 0.0 { out(&parts, &ties, want as usize, hair) } else { apart(&parts, &ties, hair) }; let mut o = vec![a.moves.len() as f64]; let put = |o: &mut Vec<f64>, l: &[usize]| { o.push(l.len() as f64); o.extend(l.iter().map(|&i| i as f64)); };
    for m in &a.moves { put(&mut o, &m.parts); o.extend([m.way.x, m.way.y, m.way.z, m.far, m.undo.len() as f64]); for (t, v) in &m.undo { o.extend([*t as f64, v.x, v.y, v.z]); } }
    match &a.stuck { None => o.push(0.0), Some(s) => { o.push(1.0); put(&mut o, &s.parts); o.push(s.by.len() as f64); for (a, b, v) in &s.by { o.extend([*a as f64, *b as f64, v.x, v.y, v.z]); } let (k, i) = match s.why { Why::Tie(t) => (0, t), Why::Part(i) => (1, i), Why::Into(i) => (2, i), Why::Joined(i) => (3, i), Why::Shut(t) => (4, t) }; o.extend([k as f64, i as f64]); put(&mut o, &s.of); put(&mut o, &s.never); } } give(o)
}
