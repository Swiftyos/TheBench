//! How close two shapes are, where they lie against each other, and how far one can go before it meets another.
//! Each shape goes in once and stays, as a tree of boxes over its triangles. Lengths are in whatever the shape is drawn in: millimetres, for the Bench.
use crate::math::*; use std::cell::{Cell, RefCell};

/// One box of a tree: its middle, half its size, the ball round it, and where its two halves start, or its triangles. `num` counts the triangles of an end box; 0 means it's split.
#[derive(Clone, Copy, Debug)] #[repr(C, align(64))] pub struct Node { pub mid: V3, pub half: V3, pub ball: f64, pub kid: u32, pub num: u32 }
/// A triangle and the plane it lies in. One with no area has no direction to face.
#[derive(Clone, Copy, Debug, Default)] pub struct Tri { pub p: [V3; 3], pub n: V3, pub d: f64 }
impl Tri { fn new(p: [V3; 3]) -> Tri { let c = (p[1] - p[0]).cross(p[2] - p[0]); let l = c.norm(); if l > 1e-12 { let n = v3(c.x / l, c.y / l, c.z / l); Tri { p, n, d: n.dot(p[0]) } } else { Tri { p, n: V3::ZERO, d: 0.0 } } } }
pub struct Shape { pub node: Vec<Node>, pub tri: Vec<Tri>, /** A point on each separate piece. */ pub seeds: Vec<V3>, pos: Vec<V3>, face: Vec<[u32; 3]>, /** For each hub asked about, a corner from each stretch of skin outside it. */ rims: RefCell<Vec<([i64; 7], Vec<V3>)>> }
const LEAF: usize = 4;

fn root(up: &mut [u32], mut i: u32) -> u32 { while up[i as usize] != i { let j = up[up[i as usize] as usize]; up[i as usize] = j; i = j; } i }
impl Shape {
    pub fn new(pos: &[f32], tri: &[u32]) -> Shape {
        let pos: Vec<V3> = pos.chunks_exact(3).map(|p| v3(p[0] as f64, p[1] as f64, p[2] as f64)).collect(); let face: Vec<[u32; 3]> = tri.chunks_exact(3).map(|t| [t[0], t[1], t[2]]).collect(); let n = face.len();
        let at = |f: u32| { let t = face[f as usize]; [pos[t[0] as usize], pos[t[1] as usize], pos[t[2] as usize]] }; let mid: Vec<V3> = (0..n as u32).map(|f| { let [a, b, c] = at(f); let s = a + b + c; v3(s.x / 3.0, s.y / 3.0, s.z / 3.0) }).collect(); let mut order: Vec<u32> = (0..n as u32).collect();
        let mut node: Vec<Node> = Vec::with_capacity(n + 1); let blank = Node { mid: V3::ZERO, half: V3::ZERO, ball: 0.0, kid: 0, num: 0 }; node.push(blank); let mut todo = vec![(0usize, 0usize, n)];
        while let Some((i, from, count)) = todo.pop() {
            let big = f64::INFINITY; let (mut lo, mut hi, mut a, mut z) = ([big; 3], [-big; 3], [big; 3], [-big; 3]); let all = &order[from..from + count];
            for &f in all { for q in at(f) { for k in 0..3 { let x = q.at(k); lo[k] = lo[k].min(x); hi[k] = hi[k].max(x); } } let m = mid[f as usize]; for k in 0..3 { a[k] = a[k].min(m.at(k)); z[k] = z[k].max(m.at(k)); } }
            let (l, h) = (V3::from(&lo), V3::from(&hi)); let half = (h - l) * 0.5; let b = &mut node[i]; b.mid = (l + h) * 0.5; b.half = half; b.ball = half.norm(); if count <= LEAF { b.kid = from as u32; b.num = count as u32; continue; }
            // Split across the widest spread of middles, at its halfway point.
            let w = [z[0] - a[0], z[1] - a[1], z[2] - a[2]]; let k = if w[0] >= w[1] && w[0] >= w[2] { 0 } else if w[1] >= w[2] { 1 } else { 2 }; let cut = (a[k] + z[k]) / 2.0; let (mut i0, mut j0) = (from as isize, (from + count) as isize - 1);
            while i0 <= j0 { if mid[order[i0 as usize] as usize].at(k) < cut { i0 += 1; } else { order.swap(i0 as usize, j0 as usize); j0 -= 1; } } let mut left = i0 as usize - from; if left == 0 || left == count { left = count >> 1; }
            let s = node.len(); node[i].kid = s as u32; node.extend([blank, blank]); todo.push((s, from, left)); todo.push((s + 1, from + left, count - left));
        }
        let tris = order.iter().map(|&f| Tri::new(at(f))).collect();
        // Triangles that share a corner are one piece. The middle of its biggest triangle stands for it.
        let mut up: Vec<u32> = (0..pos.len() as u32).collect(); for t in &face { let a = root(&mut up, t[0]); let b = root(&mut up, t[1]); up[b as usize] = a; let c = root(&mut up, t[2]); let a = root(&mut up, a); up[c as usize] = a; }
        let mut most = vec![(0.0, u32::MAX); pos.len()]; for f in 0..n as u32 { let [a, b, c] = at(f); let w = (b - a).cross(c - a); let area = w.dot(w); let g = root(&mut up, face[f as usize][0]) as usize; if most[g].1 == u32::MAX || area > most[g].0 { most[g] = (area, f); } }
        Shape { node, tri: tris, seeds: most.iter().filter(|m| m.1 != u32::MAX).map(|m| mid[m.1 as usize]).collect(), pos, face, rims: RefCell::default() }
    }
    /// About how many bytes it takes up.
    pub fn room(&self) -> usize { self.node.len() * std::mem::size_of::<Node>() + self.tri.len() * std::mem::size_of::<Tri>() + self.pos.len() * 24 + self.face.len() * 12 }
    /// What the shape encloses, and its skin.
    pub fn bulk(&self) -> (f64, f64) { let (mut v, mut s) = (0.0, 0.0); for t in &self.tri { let c = (t.p[1] - t.p[0]).cross(t.p[2] - t.p[0]); v += t.p[0].dot(t.p[1].cross(t.p[2])) / 6.0; s += c.norm() / 2.0; } (v, s) }
    /// Is a point inside its material? It looks out one way and counts the skins it goes through. Two ways, and a third if they don't agree.
    pub fn holds(&self, p: V3) -> bool {
        let b = &self.node[0]; let d = (p - b.mid).abs(); if d.x > b.half.x || d.y > b.half.y || d.z > b.half.z { return false; }
        // No edge of a drawn part runs along any of these.
        const WAYS: [V3; 3] = [v3(0.5257311, 0.3249197, 0.7861514), v3(-0.4311, 0.7993, -0.4186), v3(0.2411, -0.6377, -0.7316)]; let a = self.wound(p, WAYS[0]); if a == self.wound(p, WAYS[1]) { a } else { self.wound(p, WAYS[2]) }
    }
    fn wound(&self, p: V3, d: V3) -> bool {
        let over = v3(1.0 / d.x, 1.0 / d.y, 1.0 / d.z); let mut stack = [0u32; 96]; let mut n = 1; let mut sum = 0; let mut more: Vec<u32> = vec![];
        while n > 0 || !more.is_empty() {
            let b = &self.node[if let Some(i) = more.pop() { i } else { n -= 1; stack[n] } as usize]; let e = b.half + v3(1e-9, 1e-9, 1e-9); let m = b.mid - p; let (mut near, mut far) = (0.0f64, f64::INFINITY);
            for k in 0..3 { let (o, w) = (over.at(k), e.at(k)); let (a, z) = ((m.at(k) - w) * o, (m.at(k) + w) * o); near = near.max(a.min(z)); far = far.min(a.max(z)); } if near > far { continue; }
            if b.num == 0 { if n + 2 <= stack.len() { stack[n] = b.kid; stack[n + 1] = b.kid + 1; n += 2; } else { more.extend([b.kid, b.kid + 1]); } continue; }
            for t in &self.tri[b.kid as usize..(b.kid + b.num) as usize] { let (a, b) = (t.p[1] - t.p[0], t.p[2] - t.p[0]); let q = d.cross(b); let det = a.dot(q); if det.abs() < 1e-14 { continue; } let s = p - t.p[0]; let u = s.dot(q) / det; if !(0.0..=1.0).contains(&u) { continue; } let w = s.cross(a); let v = d.dot(w) / det; if v < 0.0 || u + v > 1.0 { continue; } if b.dot(w) / det > 0.0 { sum += if det > 0.0 { 1 } else { -1 }; } }
        } sum != 0
    }
}

impl Shape {
    /// Is any of these points in it, or any corner from each separate stretch of its skin outside a hub? Without a hub, a point on each piece.
    fn marks<T>(&self, hub: Option<&Hub>, f: impl FnOnce(&[V3]) -> T) -> T {
        let Some(h) = hub else { return f(&self.seeds) }; let k = |v: f64| (v * 100.0).round() as i64; let key = [k(h.at.x), k(h.at.y), k(h.at.z), k(h.u.x), k(h.u.y), k(h.u.z), k(h.r)]; let mut all = self.rims.borrow_mut(); if let Some(i) = all.iter().position(|x| x.0 == key) { return f(&all[i].1); }
        const OFF: u32 = u32::MAX; let r = h.r * h.r; let mut up: Vec<u32> = self.pos.iter().enumerate().map(|(i, p)| if h.off(*p) < r { OFF } else { i as u32 }).collect(); for t in &self.face { let mut had = OFF; for &x in t { if up[x as usize] == OFF { continue; } if had != OFF { let (a, b) = (root(&mut up, x), root(&mut up, had)); up[a as usize] = b; } had = x; } }
        let mut out = vec![]; for t in &self.face { for &x in t { if up[x as usize] == x { out.push(self.pos[x as usize]); up[x as usize] = OFF - 1; } } } if all.len() > 24 { all.remove(0); } all.push((key, out)); f(&all[all.len() - 1].1)
    }
}
/// Where one shape stands, as another sees it.
#[derive(Clone, Copy, Debug)] pub struct Pose { pub r: M3, pub t: V3 }
impl Pose {
    pub const NONE: Pose = Pose { r: M3::I, t: V3::ZERO };
    pub fn at(self, p: V3) -> V3 { self.r * p + self.t }
    pub fn back(self, p: V3) -> V3 { self.r.inv(p - self.t) }
    /// This one, as seen from another.
    pub fn from(self, o: Pose) -> Pose { let b = o.r.t(); Pose { r: b * self.r, t: b * (self.t - o.t) } }
}
/// Round a joint's own axis two parts are meant to touch: a shaft in its hub, a screw in a horn. Nothing closer to the line than `r` counts.
#[derive(Clone, Copy, Debug)] pub struct Hub { pub at: V3, pub u: V3, pub r: f64 }
impl Hub { #[inline] fn off(&self, p: V3) -> f64 { let d = p - self.at; let s = d.dot(self.u); d.dot(d) - s * s } fn has(&self, p: &[V3; 3]) -> bool { let r = self.r * self.r; self.off(p[0]) < r && self.off(p[1]) < r && self.off(p[2]) < r } }

#[inline(always)] fn within(p: V3, t: &Tri) -> bool { for e in 0..3 { let a = t.p[e]; if (t.p[(e + 1) % 3] - a).cross(p - a).dot(t.n) < 0.0 { return false; } } true }
/// The nearest points of two straight edges, given by a point and a way along each.
#[inline(always)] fn edges(p: V3, u: V3, q: V3, v: V3) -> (V3, V3) {
    let w = p - q; let (a, b, c, d, e) = (u.dot(u), u.dot(v), v.dot(v), u.dot(w), v.dot(w)); let k = a * c - b * b; let mut s = if k > 1e-12 * a * c { ((b * e - c * d) / k).clamp(0.0, 1.0) } else { 0.0 };
    let mut t = if c > 0.0 { (b * s + e) / c } else { 0.0 }; if t < 0.0 { t = 0.0; s = if a > 0.0 { (-d / a).clamp(0.0, 1.0) } else { 0.0 }; } else if t > 1.0 { t = 1.0; s = if a > 0.0 { ((b - d) / a).clamp(0.0, 1.0) } else { 0.0 }; } (p + u * s, q + v * t)
}
/// The nearest two points of two triangles and the square of the gap, or nothing once it's plain that the gap is more than `best`. Triangles that cross have a gap of nothing.
pub fn between(a: &Tri, c: &Tri, best: f64) -> Option<(f64, V3, V3)> {
    let up = |t: &Tri, o: &Tri| [t.n.dot(o.p[0]) - t.d, t.n.dot(o.p[1]) - t.d, t.n.dot(o.p[2]) - t.d]; let split = |h: &[f64; 3]| (h[0] > 0.0 || h[1] > 0.0 || h[2] > 0.0) && (h[0] < 0.0 || h[1] < 0.0 || h[2] < 0.0);
    let clear = |h: &[f64; 3]| (h[0] > best && h[1] > best && h[2] > best) || (h[0] < -best && h[1] < -best && h[2] < -best); let h = up(c, a); if clear(&h) { return None; } let g = up(a, c); if clear(&g) { return None; } let (flat_a, flat_c) = (a.n == V3::ZERO, c.n == V3::ZERO); let (cut_c, cut_a) = (split(&h), split(&g));
    // All of one on one side of the other's plane: if its nearest corner is right over the other, that's the gap.
    let low = |h: &[f64; 3]| { let m = [h[0].abs(), h[1].abs(), h[2].abs()]; if m[0] <= m[1] && m[0] <= m[2] { 0 } else if m[1] <= m[2] { 1 } else { 2 } };
    if !cut_c && !flat_c { let k = low(&h); let p = a.p[k]; let q = p - c.n * h[k]; if within(q, c) { return Some((h[k] * h[k], p, q)); } } if !cut_a && !flat_a { let k = low(&g); let q = c.p[k]; let p = q - a.n * g[k]; if within(p, a) { return Some((g[k] * g[k], p, q)); } }
    // Each on both sides of the other's plane: an edge may go right through.
    if (cut_c || flat_c) && (cut_a || flat_a) {
        let pierce = |t: &Tri, o: &Tri, h: &[f64; 3]| (0..3).find_map(|v| { let w = (v + 1) % 3; if (h[v] < 0.0 && h[w] > 0.0) || (h[v] > 0.0 && h[w] < 0.0) { let p = o.p[v] + (o.p[w] - o.p[v]) * (h[v] / (h[v] - h[w])); if within(p, t) { return Some(p); } } None });
        if cut_c { if let Some(p) = pierce(c, a, &h) { return Some((0.0, p, p)); } } if cut_a { if let Some(p) = pierce(a, c, &g) { return Some((0.0, p, p)); } }
    }
    // Otherwise it's between two edges. The line across the gap often shows that no other pair can be nearer, or that both triangles are too far apart.
    let (u, v) = ([a.p[1] - a.p[0], a.p[2] - a.p[1], a.p[0] - a.p[2]], [c.p[1] - c.p[0], c.p[2] - c.p[1], c.p[0] - c.p[2]]); let mut out = (f64::INFINITY, V3::ZERO, V3::ZERO); let b2 = best * best;
    for i in 0..3 { for j in 0..3 {
        let (p, q) = edges(a.p[i], u[i], c.p[j], v[j]); let w = q - p; let d = w.dot(w); if d >= out.0 { continue; } out = (d, p, q); let (x, y) = ((a.p[(i + 2) % 3] - p).dot(w), (c.p[(j + 2) % 3] - q).dot(w)); if x <= 0.0 && y >= 0.0 { return if d <= b2 { Some(out) } else { None }; }
        let s = d - x.max(0.0) + y.min(0.0); if s > 0.0 && s * s > b2 * d { return None; }
    } }
    if out.0 <= b2 { Some(out) } else { None }
}

/// The nearest two points found so far, and which two triangles they're on.
#[derive(Clone, Copy, Debug)] pub struct Near { pub gap: f64, pub a: V3, pub c: V3, pub ia: u32, pub ic: u32 }
/// Room to work in, kept from one question to the next. A triangle of the first shape is only moved the first time it's needed.
#[derive(Default)] pub struct Desk { stack: Vec<(u32, u32, f64)>, moved: Vec<Tri>, hid: Vec<bool>, done: Vec<u32>, turn: u32, pub boxes: usize, pub pairs: usize }
struct View { r: M3, back: M3, q: M3, qt: M3, t: V3 }
impl View {
    fn new(p: &Pose) -> View { let e = 1e-12; let m = |v: V3| v3(v.x.abs() + e, v.y.abs() + e, v.z.abs() + e); let q = M3(m(p.r.0), m(p.r.1), m(p.r.2)); View { r: p.r, back: p.r.t(), q, qt: q.t(), t: p.t } }
    /// The square of how far apart two boxes must be, going by the faces of each. More than `best` comes out as infinity.
    #[inline(always)] fn off(&self, a: &Node, c: &Node, best: f64) -> f64 {
        let d = self.r * a.mid + self.t - c.mid; let e = self.q * a.half; let k = |v: f64| if v > 0.0 { v * v } else { 0.0 }; let b2 = best * best;
        let s = k(d.x.abs() - c.half.x - e.x) + k(d.y.abs() - c.half.y - e.y) + k(d.z.abs() - c.half.z - e.z); if s > b2 { return f64::INFINITY; }
        let f = self.back * d; let h = self.qt * c.half; let w = k(f.x.abs() - a.half.x - h.x) + k(f.y.abs() - a.half.y - h.y) + k(f.z.abs() - a.half.z - h.z); if w > b2 { return f64::INFINITY; } s.max(w)
    }
}
impl Desk {
    fn ready(&mut self, a: &Shape) { self.turn = self.turn.wrapping_add(1); if self.turn == 0 { self.done.fill(0); self.turn = 1; } if self.moved.len() < a.tri.len() { self.moved.resize(a.tri.len(), Tri::default()); self.hid.resize(a.tri.len(), false); } if self.done.len() < a.node.len() { self.done.resize(a.node.len(), 0); } }
    fn bring(&mut self, a: &Shape, x: u32, p: &Pose, hub: Option<&Hub>) { if self.done[x as usize] == self.turn { return; } self.done[x as usize] = self.turn; let b = &a.node[x as usize]; for i in b.kid as usize..(b.kid + b.num) as usize { let t = &a.tri[i]; let q = [p.at(t.p[0]), p.at(t.p[1]), p.at(t.p[2])]; let n = p.r * t.n; self.moved[i] = Tri { p: q, n, d: n.dot(q[0]) }; self.hid[i] = hub.is_some_and(|h| h.has(&q)); } }
    /// The gap between two shapes, looking no further than `most`. It stops looking once it's down to `enough`. Shapes inside one another still have a gap between their skins: `holds` sees those.
    pub fn gap(&mut self, a: &Shape, c: &Shape, p: &Pose, most: f64, enough: f64, hub: Option<&Hub>, start: Option<(u32, u32)>) -> Option<Near> {
        if a.tri.is_empty() || c.tri.is_empty() { return None; } self.ready(a); let v = View::new(p); let mut best = most; let mut found = None;
        if let Some((i, j)) = start { let t = &a.tri[i as usize]; let q = [p.at(t.p[0]), p.at(t.p[1]), p.at(t.p[2])]; let n = p.r * t.n; let o = &c.tri[j as usize]; if !hub.is_some_and(|h| h.has(&q) || h.has(&o.p)) { if let Some((d, x, y)) = between(&Tri { p: q, n, d: n.dot(q[0]) }, o, best) { best = d.sqrt(); found = Some(Near { gap: best, a: x, c: y, ia: i, ic: j }); if best <= enough { return found; } } } }
        self.stack.clear(); let first = v.off(&a.node[0], &c.node[0], best); if first.is_infinite() { return found; } self.stack.push((0, 0, first));
        while let Some((x, y, far)) = self.stack.pop() {
            if far > best * best { continue; } let (m, n) = (&a.node[x as usize], &c.node[y as usize]); self.boxes += 1; if let Some(h) = hub { let s = h.r - n.ball; if s > 0.0 && h.off(n.mid) < s * s { continue; } let s = h.r - m.ball; if s > 0.0 && h.off(p.at(m.mid)) < s * s { continue; } }
            if m.num > 0 && n.num > 0 {
                self.bring(a, x, p, hub); for i in m.kid..m.kid + m.num { if self.hid[i as usize] { continue; } for j in n.kid..n.kid + n.num { let o = &c.tri[j as usize]; if hub.is_some_and(|h| h.has(&o.p)) { continue; } self.pairs += 1; if let Some((d, q, w)) = between(&self.moved[i as usize], o, best) { best = d.sqrt(); found = Some(Near { gap: best, a: q, c: w, ia: i, ic: j }); if best <= enough { return found; } } } } continue;
            }
            // The bigger box is split, and the nearer half is looked at first.
            let split = m.num == 0 && (n.num > 0 || m.ball > n.ball); let (k, l) = if split { ((m.kid, y), (m.kid + 1, y)) } else { ((x, n.kid), (x, n.kid + 1)) }; let look = |q: (u32, u32)| v.off(&a.node[q.0 as usize], &c.node[q.1 as usize], best); let (s, t) = (look(k), look(l));
            let first = s < t || (s == t && { let f = |q: (u32, u32)| { let d = p.at(a.node[q.0 as usize].mid) - c.node[q.1 as usize].mid; d.dot(d) }; f(k) <= f(l) }); let ((k, s), (l, t)) = if first { ((k, s), (l, t)) } else { ((l, t), (k, s)) }; if t.is_finite() { self.stack.push((l.0, l.1, t)); } if s.is_finite() { self.stack.push((k.0, k.1, s)); }
        } found
    }
}

/// One flat place where two shapes lie face to face, and the bits it's made of.
pub struct Lot { pub area: f64, sum: V3, n: V3, first: V3, pts: Vec<V3> }
/// The same, put plainly: its middle, which way the first shape faces there, how big it is, two directions in it, and how far it reaches along each.
#[derive(Clone, Copy, Debug)] pub struct Spot { pub at: V3, pub n: V3, pub area: f64, pub u: V3, pub v: V3, pub hu: f64, pub hv: f64 }
/// How far one may be drawn into the other before it's more than a tight fit, mm.
pub const INTO: f64 = 1.0;
/// A hair's breadth, mm. Skins this close are as good as touching, and a limit that things are drawn right up to gives this much.
pub const HAIR: f64 = 0.001;
/// Something made of one or more shapes, and where it stands.
#[derive(Clone)] pub struct Body<'a> { pub trees: Vec<&'a Shape>, pub at: Pose }

impl Desk {
    /// Every place two shapes lie face to face, no further apart than `close`, as the second one sees it.
    pub fn faces(&mut self, a: &Shape, c: &Shape, p: &Pose, close: f64, lots: &mut Vec<Lot>) {
        if a.tri.is_empty() || c.tri.is_empty() { return; } self.ready(a); let v = View::new(p); let far = close.max(INTO) + HAIR; self.stack.clear(); self.stack.push((0, 0, 0.0)); let (mut poly, mut next) = ([V3::ZERO; 12], [V3::ZERO; 12]);
        while let Some((x, y, _)) = self.stack.pop() {
            let (m, n) = (&a.node[x as usize], &c.node[y as usize]); self.boxes += 1; if v.off(m, n, far).is_infinite() { continue; }
            if m.num == 0 || n.num == 0 { if n.num > 0 || (m.num == 0 && m.ball > n.ball) { self.stack.push((m.kid, y, 0.0)); self.stack.push((m.kid + 1, y, 0.0)); } else { self.stack.push((x, n.kid, 0.0)); self.stack.push((x, n.kid + 1, 0.0)); } continue; }
            self.bring(a, x, p, None); for i in m.kid..m.kid + m.num { let t = self.moved[i as usize]; if t.n == V3::ZERO { continue; } for o in &c.tri[n.kid as usize..(n.kid + n.num) as usize] {
                if t.n.dot(o.n) > -0.9 { continue; } let h = [o.n.dot(t.p[0]) - o.d, o.n.dot(t.p[1]) - o.d, o.n.dot(t.p[2]) - o.d]; if h[0].min(h[1]).min(h[2]) > close + HAIR || h[0].max(h[1]).max(h[2]) < -INTO - HAIR { continue; } self.pairs += 1;
                // Cut the first triangle down to what's right over the second.
                let mut n = 3; poly[..3].copy_from_slice(&t.p); for e in 0..3 { let (q, w) = (o.p[e], o.p[(e + 1) % 3]); let s = o.n.cross(w - q); let k = s.dot(q); let mut out = 0; for i in 0..n { let (g, h) = (poly[i], poly[(i + 1) % n]); let (d, f) = (s.dot(g) - k, s.dot(h) - k); if d >= 0.0 { next[out] = g; out += 1; } if (d > 0.0 && f < 0.0) || (d < 0.0 && f > 0.0) { next[out] = g + (h - g) * (d / (d - f)); out += 1; } } n = out; std::mem::swap(&mut poly, &mut next); if n < 3 { break; } }
                if n < 3 { continue; } let (mut sum, mut twice) = (V3::ZERO, 0.0); for i in 2..n { let (g, h) = (poly[i - 1], poly[i]); let w = (g - poly[0]).cross(h - poly[0]).dot(o.n); sum += (poly[0] + g + h) * w; twice += w; } let area = twice.abs() / 2.0; if area < 1e-4 { continue; } let at = sum * (1.0 / (3.0 * twice)); let off = at.dot(o.n) - o.d; if off > close + HAIR || off < -INTO - HAIR { continue; }
                let one = match lots.iter().position(|l| l.n.dot(o.n) > 0.9 && (at - l.first).dot(l.n).abs() < 1.5 + close) { Some(i) => &mut lots[i], None => { lots.push(Lot { area: 0.0, sum: V3::ZERO, n: o.n, first: at, pts: vec![] }); lots.last_mut().unwrap() } }; one.area += area; one.sum += at * area; one.pts.extend(&poly[..n]);
            } }
        }
    }
    /// Where two bodies lie against each other, the biggest place first, and like ones in the order they're found. Places too small to matter next to the biggest one are left out.
    pub fn spots(&mut self, a: &Body, c: &Body, close: f64) -> Vec<Spot> {
        let p = a.at.from(c.at); let mut lots = vec![]; for s in &a.trees { for o in &c.trees { self.faces(s, o, &p, close, &mut lots); } } let most = lots.iter().fold(0.0f64, |m, l| m.max(l.area)); lots.retain(|l| l.area > most * 0.02 && l.area > 0.05); let size = |l: &Lot| (l.area / most * 1e8).round(); lots.sort_by(|x, y| size(y).total_cmp(&size(x))); lots.truncate(12);
        let ways = [V3::X, V3::Y, V3::Z, p.r.col(0), p.r.col(1), p.r.col(2)]; lots.iter().map(|l| {
            // The tightest box round it, going by either body's own directions.
            let mut best = (V3::X, V3::Y, 1.0, 1.0); let mut had = false; for w in ways { let q = w - l.n * w.dot(l.n); if q.norm() < 0.5 { continue; } let u = q.unit(); let v = l.n.cross(u); let big = f64::INFINITY; let (mut a, mut b, mut c, mut d) = (big, -big, big, -big); for p in &l.pts { let (x, y) = (p.dot(u), p.dot(v)); a = a.min(x); b = b.max(x); c = c.min(y); d = d.max(y); } let (hu, hv) = ((b - a) / 2.0, (d - c) / 2.0); if !had || hu * hv < best.2 * best.3 - 1e-6 { best = (u, v, hu, hv); had = true; } }
            let r = c.at.r; Spot { at: c.at.at(l.sum * (1.0 / l.area)), n: -(r * l.n), area: l.area, u: r * best.0, v: r * best.1, hu: best.2, hv: best.3 }
        }).collect()
    }
    /// The gap between two bodies, no further than `most`.
    pub fn apart(&mut self, a: &Body, c: &Body, most: f64, enough: f64, hub: Option<&Hub>) -> Option<Near> { let p = a.at.from(c.at); let mut best: Option<Near> = None; for s in &a.trees { for o in &c.trees { if let Some(g) = self.gap(s, o, &p, best.map_or(most, |b| b.gap.min(most)), enough, hub, None) { if best.map_or(true, |b| g.gap < b.gap) { best = Some(g); if g.gap <= enough { return best; } } } } } best }
}

/// From where to where along a line two things overlap, in one direction: `d` apart to begin with, closing at `w`, and touching within `e`.
#[inline(always)] fn slab(d: f64, w: f64, e: f64, lo: &mut f64, hi: &mut f64) { if w.abs() < 1e-12 { if d.abs() > e { *hi = -1.0; } return; } let k = 1.0 / w; let (a, b) = ((-e - d) * k, (e - d) * k); *lo = lo.max(a.min(b)); *hi = hi.min(a.max(b)); }
impl Desk {
    /// How far one shape can go along `w`, one long, before it's within `near` of another. Nothing if it gets to `far` without. The second shape's measurements throughout.
    pub fn glide(&mut self, a: &Shape, c: &Shape, p: &Pose, w: V3, near: f64, far: f64) -> Option<f64> {
        if a.tri.is_empty() || c.tri.is_empty() { return None; } self.ready(a); let v = View::new(p); let own = v.back * w; let (mut soon, mut hit) = (far, None);
        let span = |x: &Node, y: &Node, most: f64| { let (mut lo, mut hi) = (0.0, most); let d = v.r * x.mid + v.t - y.mid; let e = v.q * x.half + y.half; slab(d.x, w.x, e.x + near, &mut lo, &mut hi); slab(d.y, w.y, e.y + near, &mut lo, &mut hi); slab(d.z, w.z, e.z + near, &mut lo, &mut hi); if lo > hi { return f64::INFINITY; }
            let f = v.back * d; let e = v.qt * y.half + x.half; slab(f.x, own.x, e.x + near, &mut lo, &mut hi); slab(f.y, own.y, e.y + near, &mut lo, &mut hi); slab(f.z, own.z, e.z + near, &mut lo, &mut hi); if lo > hi { f64::INFINITY } else { lo } };
        let first = span(&a.node[0], &c.node[0], soon); if first.is_infinite() { return None; } self.stack.clear(); self.stack.push((0, 0, first));
        while let Some((x, y, from)) = self.stack.pop() {
            if from >= soon && hit.is_some() { continue; } let (m, n) = (&a.node[x as usize], &c.node[y as usize]); self.boxes += 1;
            if m.num > 0 && n.num > 0 { self.bring(a, x, p, None); for i in m.kid..m.kid + m.num { for j in n.kid..n.kid + n.num { self.pairs += 1; if let Some(s) = meet(&self.moved[i as usize], &c.tri[j as usize], w, near, soon) { soon = s; hit = Some(s); if s <= 0.0 { return hit; } } } } continue; }
            let split = m.num == 0 && (n.num > 0 || m.ball > n.ball); let (k, l) = if split { ((m.kid, y), (m.kid + 1, y)) } else { ((x, n.kid), (x, n.kid + 1)) }; let (s, t) = (span(&a.node[k.0 as usize], &c.node[k.1 as usize], soon), span(&a.node[l.0 as usize], &c.node[l.1 as usize], soon));
            let ((k, s), (l, t)) = if s <= t { ((k, s), (l, t)) } else { ((l, t), (k, s)) }; if t.is_finite() { self.stack.push((l.0, l.1, t)); } if s.is_finite() { self.stack.push((k.0, k.1, s)); }
        } hit
    }
}
/// How far one triangle goes along `w` before it's within `near` of another, no further than `far`. The gap between two flat things can only curve upwards as one goes along a line, so stepping by how fast it closes never goes past.
fn meet(a: &Tri, c: &Tri, w: V3, near: f64, far: f64) -> Option<f64> {
    let (mut lo, mut hi) = (0.0f64, far); let mut plane = |h: [f64; 3], rate: f64| { let (l, m) = (h[0].min(h[1]).min(h[2]), h[0].max(h[1]).max(h[2])); let mid = (l + m) / 2.0; slab(mid, rate, (m - l) / 2.0 + near, &mut lo, &mut hi); lo <= hi };
    if c.n != V3::ZERO && !plane([c.n.dot(a.p[0]) - c.d, c.n.dot(a.p[1]) - c.d, c.n.dot(a.p[2]) - c.d], c.n.dot(w)) { return None; } if a.n != V3::ZERO && !plane([a.d - a.n.dot(c.p[0]), a.d - a.n.dot(c.p[1]), a.d - a.n.dot(c.p[2])], a.n.dot(w)) { return None; }
    let mut s = lo; for _ in 0..60 {
        let d = w * s; let t = Tri { p: [a.p[0] + d, a.p[1] + d, a.p[2] + d], n: a.n, d: a.d + a.n.dot(d) }; let (g, p, q) = between(&t, c, near + (hi - s) + 1e-9)?; let g = g.sqrt(); if g <= near + 1e-9 { return Some(s); } let rate = (q - p).dot(w) / g; if rate <= 1e-12 { return None; } s += (g - near) / rate; if s > hi { return None; }
    } Some(s)
}

/// A joint's line as one shape sees it, and one direction square to it.
#[derive(Clone, Copy, Debug)] pub struct Line { pub at: V3, pub u: V3, pub v: V3 }
/// The heights along a pin and the distances from it that something keeps to as it turns. On a slide, the two spans of its outline seen from the end.
type Span = [f64; 4];
impl Line {
    fn node(&self, b: &Node, slide: bool) -> Span { let d = b.mid - self.at; let e = |u: V3| u.x.abs() * b.half.x + u.y.abs() * b.half.y + u.z.abs() * b.half.z; if slide { let w = self.u.cross(self.v); let (p, q, i, j) = (d.dot(self.v), d.dot(w), e(self.v), e(w)); return [p - i, p + i, q - j, q + j]; } let s = d.dot(self.u); let h = e(self.u); let far = (d.dot(d) - s * s).max(0.0).sqrt(); [s - h, s + h, (far - b.ball).max(0.0), far + b.ball] }
    fn tri(&self, t: &Tri, slide: bool) -> Span {
        let w = self.u.cross(self.v); let q = t.p.map(|p| { let d = p - self.at; (d.dot(self.v), d.dot(w), d.dot(self.u)) }); let lo = |f: fn(&(f64, f64, f64)) -> f64| f(&q[0]).min(f(&q[1])).min(f(&q[2])); let hi = |f: fn(&(f64, f64, f64)) -> f64| f(&q[0]).max(f(&q[1])).max(f(&q[2])); if slide { return [lo(|p| p.0), hi(|p| p.0), lo(|p| p.1), hi(|p| p.1)]; }
        // The nearest it comes to the pin is somewhere along an edge, unless the pin goes through it.
        let (mut near, mut far, mut turns) = (f64::INFINITY, 0.0f64, 0); for k in 0..3 { let (a, b) = (q[k], q[(k + 1) % 3]); far = far.max(a.0 * a.0 + a.1 * a.1); let (ex, ey) = (b.0 - a.0, b.1 - a.1); let l = ex * ex + ey * ey; let s = if l > 0.0 { (-(a.0 * ex + a.1 * ey) / l).clamp(0.0, 1.0) } else { 0.0 }; let (x, y) = (a.0 + s * ex, a.1 + s * ey); near = near.min(x * x + y * y); let c = a.0 * ey - a.1 * ex; turns += (c > 0.0) as i32 - (c < 0.0) as i32; }
        [lo(|p| p.2), hi(|p| p.2), if turns.abs() == 3 { 0.0 } else { near.sqrt() }, far.sqrt()]
    }
}
impl Desk {
    /// Could two shapes ever touch, however far one of them turns about the pin or slides along it? No is certain. Nothing within `hub` of the pin counts. The first can be moved over a little to begin with: `up` the pin and `out` from it, or square to the slide.
    pub fn ever(&mut self, a: &Shape, c: &Shape, la: &Line, lc: &Line, slide: bool, hub: f64, up: f64, out: f64) -> bool {
        if a.tri.is_empty() || c.tri.is_empty() { return false; } let off = |p: &Span, q: &Span| p[0] + up > q[1] + HAIR || q[0] > p[1] + up + HAIR || p[2] + out > q[3] + HAIR || q[2] > p[3] + out + HAIR || (hub > 0.0 && (p[3] < hub || q[3] < hub)); self.stack.clear(); self.stack.push((0, 0, 0.0));
        while let Some((x, y, _)) = self.stack.pop() { let (m, n) = (&a.node[x as usize], &c.node[y as usize]); if off(&la.node(m, slide), &lc.node(n, slide)) { continue; }
            if m.num > 0 && n.num > 0 { let q: Vec<Span> = c.tri[n.kid as usize..(n.kid + n.num) as usize].iter().map(|t| lc.tri(t, slide)).collect(); if a.tri[m.kid as usize..(m.kid + m.num) as usize].iter().any(|t| { let p = la.tri(t, slide); q.iter().any(|q| !off(&p, q)) }) { return true; } continue; }
            if m.num == 0 && (n.num > 0 || m.ball > n.ball) { self.stack.push((m.kid, y, 0.0)); self.stack.push((m.kid + 1, y, 0.0)); } else { self.stack.push((x, n.kid, 0.0)); self.stack.push((x, n.kid + 1, 0.0)); }
        } false
    }
}
/// Where in two lots of bodies the first of one to reach the other is, and how far that was.
#[derive(Clone, Copy, Debug)] pub struct Reached { pub way: usize, pub far: f64, pub a: usize, pub c: usize }
/// The box round a body, where it stands.
fn around(b: &Body) -> (V3, V3) { let (mut lo, mut hi) = (v3(1.0, 1.0, 1.0) * f64::INFINITY, v3(1.0, 1.0, 1.0) * -f64::INFINITY); for s in &b.trees { if s.tri.is_empty() { continue; } let n = &s.node[0]; let m = b.at.at(n.mid); let r = b.at.r; let h = v3(r.0.abs().dot(n.half), r.1.abs().dot(n.half), r.2.abs().dot(n.half)); let (l, k) = (m - h, m + h); lo = v3(lo.x.min(l.x), lo.y.min(l.y), lo.z.min(l.z)); hi = v3(hi.x.max(k.x), hi.y.max(k.y), hi.z.max(k.z)); } (lo, hi) }
impl Desk {
    /// Moves one lot of bodies along each of these ways in turn, no further than `most`, until one of them is within `near` of another lot. The shortest way wins, but a later one only if it's under `share` of the best so far, less `by`.
    pub fn reach(&mut self, a: &[Body], c: &[Body], ways: &[V3], most: f64, near: f64, share: f64, by: f64) -> Option<Reached> {
        let (p, q): (Vec<_>, Vec<_>) = (a.iter().map(around).collect(), c.iter().map(around).collect()); let mut best: Option<Reached> = None;
        for (way, u) in ways.iter().enumerate() {
            let cap = best.map_or(most, |b| (b.far * share - by).min(most)); if cap < 0.0 { continue; }
            // Only those whose boxes would meet on the way, the first to meet first.
            let mut list = vec![]; for (i, x) in p.iter().enumerate() { for (j, y) in q.iter().enumerate() { let (mut lo, mut hi) = (0.0, cap); let (d, e) = ((x.0 + x.1 - y.0 - y.1) * 0.5, (x.1 - x.0 + y.1 - y.0) * 0.5); slab(d.x, u.x, e.x + near, &mut lo, &mut hi); slab(d.y, u.y, e.y + near, &mut lo, &mut hi); slab(d.z, u.z, e.z + near, &mut lo, &mut hi); if lo <= hi { list.push((lo, i, j)); } } } list.sort_by(|x, y| x.0.total_cmp(&y.0));
            let (mut soon, mut hit) = (cap, None); 'all: for (from, i, j) in list { if from >= soon && hit.is_some() { break; } let (a, c) = (&a[i], &c[j]); let (at, w) = (a.at.from(c.at), c.at.r.inv(*u)); for s in &a.trees { for o in &c.trees { if let Some(g) = self.glide(s, o, &at, w, near, soon) { if g < soon || hit.is_none() { soon = g; hit = Some((i, j)); if g <= 0.0 { break 'all; } } } } } }
            if let Some((i, j)) = hit { best = Some(Reached { way, far: soon, a: i, c: j }); if soon <= 0.0 { break; } }
        } best
    }
    /// Could two bodies share any space? No is certain. Yes means their skins touch or cross, or one is inside the other. With a hub, as the second one sees it, only what's outside it counts.
    pub fn meets(&mut self, a: &Body, c: &Body, hub: Option<&Hub>) -> bool { self.apart(a, c, HAIR, HAIR, hub).is_some() || buried(a, c, hub) }
}
/// Is one of two bodies inside the other, or a piece of it? Their skins needn't touch for that.
pub fn buried(a: &Body, c: &Body, hub: Option<&Hub>) -> bool { let p = a.at.from(c.at); a.trees.iter().any(|s| c.trees.iter().any(|o| sunk(s, o, &p, hub))) }
fn sunk(a: &Shape, c: &Shape, p: &Pose, hub: Option<&Hub>) -> bool { let own = hub.map(|h| Hub { at: p.back(h.at), u: p.r.inv(h.u), r: h.r }); a.marks(own.as_ref(), |l| l.iter().any(|&x| c.holds(p.at(x)))) || c.marks(hub, |l| l.iter().any(|&y| a.holds(p.back(y)))) }

// ---- the page's side: src/bench/sim/touch.ts ----
use crate::abi::{give, list, oops, own};
thread_local! { static DESK: RefCell<Desk> = RefCell::new(Desk::default()); }
// How many bytes of shapes there are, and how many there's been room for. Growing takes a browser milliseconds each time, however little it grows by, so room for more is taken in big pieces.
thread_local! { static KEPT: Cell<(usize, usize)> = const { Cell::new((0, 0)) }; }
fn set_aside(more: usize) { KEPT.with(|k| { let (kept, most) = k.get(); if cfg!(target_arch = "wasm32") && kept + more > most { let big = more.max(32 << 20); drop(std::hint::black_box(Vec::<u8>::with_capacity(big))); k.set((kept, most.max(kept) + big)); } }) }
fn at_desk<T>(f: impl FnOnce(&mut Desk) -> T) -> T { DESK.with(|d| f(&mut d.borrow_mut())) }
#[no_mangle] pub extern "C" fn touch_new(pos: *const f32, np: usize, tri: *const u32, nt: usize) -> *mut Shape { let (p, t) = unsafe { (std::slice::from_raw_parts(pos, np), std::slice::from_raw_parts(tri, nt)) }; if t.iter().any(|&i| i as usize * 3 + 2 >= np) { oops("A triangle has a corner that isn't there.".into()); return std::ptr::null_mut(); } set_aside(np * 8 + nt * 80); let s = Shape::new(p, t); KEPT.with(|k| k.set((k.get().0 + s.room(), k.get().1))); own(s) }
#[no_mangle] pub extern "C" fn touch_free(s: *mut Shape) { let s = unsafe { Box::from_raw(s) }; KEPT.with(|k| k.set((k.get().0.saturating_sub(s.room()), k.get().1))); }
/// Its middle, half its size, what it encloses and its skin, then a point on each separate piece.
#[no_mangle] pub extern "C" fn touch_about(s: &Shape) -> usize { let n = s.node[0]; let (v, w) = s.bulk(); let mut o = vec![n.mid.x, n.mid.y, n.mid.z, n.half.x, n.half.y, n.half.z, v, w]; for p in &s.seeds { o.extend([p.x, p.y, p.z]); } give(o) }
/// The gap between two shapes, or less than nothing if it's more than `most`. The hub's size comes first, nought for none, then a point on its line and which way that runs.
#[no_mangle] pub extern "C" fn touch_gap(a: &Shape, c: &Shape, r0: f64, r1: f64, r2: f64, r3: f64, r4: f64, r5: f64, r6: f64, r7: f64, r8: f64, x: f64, y: f64, z: f64, most: f64, enough: f64, h: f64, i: f64, j: f64, k: f64, l: f64, m: f64, n: f64) -> f64 { let p = Pose { r: M3(v3(r0, r1, r2), v3(r3, r4, r5), v3(r6, r7, r8)), t: v3(x, y, z) }; let hub = Hub { at: v3(i, j, k), u: v3(l, m, n), r: h }; at_desk(|d| d.gap(a, c, &p, most, enough, (h > 0.0).then_some(&hub), None)).map_or(-1.0, |g| g.gap) }
/// Is one shape inside the other, or a piece of it?
#[no_mangle] pub extern "C" fn touch_sunk(a: &Shape, c: &Shape, r0: f64, r1: f64, r2: f64, r3: f64, r4: f64, r5: f64, r6: f64, r7: f64, r8: f64, x: f64, y: f64, z: f64, h: f64, i: f64, j: f64, k: f64, l: f64, m: f64, n: f64) -> u32 { let p = Pose { r: M3(v3(r0, r1, r2), v3(r3, r4, r5), v3(r6, r7, r8)), t: v3(x, y, z) }; let hub = Hub { at: v3(i, j, k), u: v3(l, m, n), r: h }; sunk(a, c, &p, (h > 0.0).then_some(&hub)) as u32 }
#[no_mangle] pub extern "C" fn touch_inside(s: &Shape, x: f64, y: f64, z: f64) -> u32 { s.holds(v3(x, y, z)) as u32 }
/// Could they ever touch? Twenty-two numbers: a point on the joint's line, the way it runs and a way square to it, as the first shape sees them and then as the second does, whether it's a slide, the hub's size, and how far the first is moved over to begin with, along and out.
#[no_mangle] pub extern "C" fn touch_ever(a: &Shape, c: &Shape, p: *const f64) -> u32 { let mut l = Read(list(p, 22)); let mut line = || Line { at: l.v(), u: l.v(), v: l.v() }; let (x, y) = (line(), line()); let (slide, hub, up, out) = (l.n() > 0.0, l.n(), l.n(), l.n()); at_desk(|d| d.ever(a, c, &x, &y, slide, hub, up, out)) as u32 }
/// Takes numbers from the front of a list.
struct Read<'a>(&'a [f64]);
impl<'a> Read<'a> {
    fn n(&mut self) -> f64 { let (a, b) = self.0.split_first().expect("the list of bodies stops short"); self.0 = b; *a } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) }
    /// How many, then for each: nine numbers for its turn, three for its place, and how many shapes and which.
    fn bodies(&mut self) -> Vec<Body<'a>> { let n = self.n() as usize; (0..n).map(|_| { let at = Pose { r: M3(self.v(), self.v(), self.v()), t: self.v() }; let k = self.n() as usize; Body { trees: (0..k).map(|_| unsafe { &*(self.n() as usize as *const Shape) }).collect(), at } }).collect() }
    /// How many, then for each: which two bodies, and a length.
    fn pairs(&mut self) -> Vec<(usize, usize, f64)> { let n = self.n() as usize; (0..n).map(|_| (self.n() as usize, self.n() as usize, self.n())).collect() }
}
/// How far apart two boxes are at least.
fn aside(a: &(V3, V3), c: &(V3, V3)) -> f64 { let k = |a: f64, b: f64, c: f64, d: f64| (c - b).max(a - d).max(0.0); v3(k(a.0.x, a.1.x, c.0.x, c.1.x), k(a.0.y, a.1.y, c.0.y, c.1.y), k(a.0.z, a.1.z, c.0.z, c.1.z)).norm() }
/// For each pair the gap, or less than nothing if it's more than that pair's length. Bodies inside one another have none.
#[no_mangle] pub extern "C" fn touch_gaps(p: *const f64, n: usize, enough: f64) -> usize { let mut l = Read(list(p, n)); let b = l.bodies(); let box_: Vec<_> = b.iter().map(around).collect(); let pairs = l.pairs(); at_desk(|d| { let mut o = vec![0.0]; for (i, j, most) in pairs { o.push(if aside(&box_[i], &box_[j]) > most { -1.0 } else { match d.apart(&b[i], &b[j], most, enough, None) { Some(g) if g.gap <= enough => g.gap, g => if buried(&b[i], &b[j], None) { 0.0 } else { g.map_or(-1.0, |g| g.gap) } } }); } give(o) }) }
/// For each pair whether they could share any space.
#[no_mangle] pub extern "C" fn touch_meets(p: *const f64, n: usize) -> usize { let mut l = Read(list(p, n)); let b = l.bodies(); let box_: Vec<_> = b.iter().map(around).collect(); let pairs = l.pairs(); at_desk(|d| { let mut o = vec![0.0]; for (i, j, _) in pairs { o.push((aside(&box_[i], &box_[j]) <= HAIR && d.meets(&b[i], &b[j], None)) as u8 as f64); } give(o) }) }
/// For each pair the places where they lie face to face, no further apart than that pair's length: how many, then fifteen numbers each. Before those the gap, but only if the places come to no more than `least`: nought if there's more, less than nothing if they're further apart.
#[no_mangle] pub extern "C" fn touch_facing(p: *const f64, n: usize, least: f64) -> usize {
    let mut l = Read(list(p, n)); let b = l.bodies(); let box_: Vec<_> = b.iter().map(around).collect(); let pairs = l.pairs(); at_desk(|d| { let mut o = vec![0.0]; for (i, j, close) in pairs {
        if aside(&box_[i], &box_[j]) > close.max(INTO) + HAIR { o.extend([-1.0, 0.0]); continue; } let (a, c) = (&b[i], &b[j]); let s = d.spots(a, c, close); let gap = if s.iter().map(|s| s.area).sum::<f64>() > least { 0.0 } else { match d.apart(a, c, close, 0.0, None) { Some(g) if g.gap <= 0.0 => 0.0, g => if buried(a, c, None) { 0.0 } else { g.map_or(-1.0, |g| g.gap) } } };
        o.extend([gap, s.len() as f64]); for s in &s { o.extend([s.at.x, s.at.y, s.at.z, s.n.x, s.n.y, s.n.z, s.area, s.u.x, s.u.y, s.u.z, s.v.x, s.v.y, s.v.z, s.hu, s.hv]); }
    } give(o) })
}
/// How far one lot of bodies can go before one of them meets another lot: two lists of bodies, then the ways to try. Back come which way, how far, and which two; or one number less than nothing.
#[no_mangle] pub extern "C" fn touch_reach(p: *const f64, n: usize, most: f64, near: f64, share: f64, by: f64) -> usize { let mut l = Read(list(p, n)); let (a, c) = (l.bodies(), l.bodies()); let k = l.n() as usize; let ways: Vec<V3> = (0..k).map(|_| l.v()).collect(); give(match at_desk(|d| d.reach(&a, &c, &ways, most, near, share, by)) { Some(r) => vec![r.way as f64, r.far, r.a as f64, r.c as f64], None => vec![-1.0] }) }
