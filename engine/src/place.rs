//! Where loose things go in the smallest box: boards, a battery, a switch. Each is a box itself, with room its plugs need and windows that have to be near the outside.
//! They're shifted, turned and swapped by chance, less and less wildly, and what's left is then pushed together exactly. The dice are seeded, so the same question always gets the same answer, in the browser and out of it.
//! Lengths are in whatever the page sends, mm. Nothing here uses the system's own logarithm or sine: they differ in the last digit from one machine to the next, and one digit is enough to end up somewhere else.
use crate::math::*;
pub type A3 = [f64; 3];
/// A box between two corners. A corner at infinity means all the way to the wall.
#[derive(Clone, Copy, Debug, PartialEq)] pub struct Span { pub lo: A3, pub hi: A3 }
/// Something that has to be near the outside: the most it may be behind it, wall and all, and half its width. Nothing else may stand between it and the wall.
#[derive(Clone, Copy, Debug)] pub struct Window { pub at: A3, pub out: A3, pub reach: f64, pub half: f64 }
/// Room to keep empty. Fingers can share theirs, plugs can't.
#[derive(Clone, Copy, Debug)] pub struct Room { pub span: Span, pub share: bool }
/// Any of the 24 quarter turns, the four that keep its own up up, or none.
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Turn { Any, Flat, Fixed }
#[derive(Clone, Debug)] pub struct Thing { pub span: Span, pub windows: Vec<Window>, pub rooms: Vec<Room>, pub turn: Turn }
/// A wire between two things, from a place on one to a place on the other. Below nought: better apart. `most` and `least` are hard: how far apart the two may be, and must be, side to side.
#[derive(Clone, Copy, Debug)] pub struct Near { pub a: usize, pub b: usize, pub weight: f64, pub from: A3, pub to: A3, pub most: f64, pub least: f64 }
#[derive(Clone, Debug)] pub struct Ask { pub things: Vec<Thing>, pub near: Vec<Near>, pub wall: f64, pub gap: f64, pub seed: u64, /** The biggest the outside may be. */ pub most: A3 }
/// Where everything went, from the outside's lowest corner, and how big the outside is.
#[derive(Clone, Debug)] pub struct Put { pub at: Vec<V3>, pub turn: Vec<M3>, pub size: A3, /** All the wires end to end, along the walls. */ pub wire: f64, pub tries: usize }
/// Why not, and by how much.
#[derive(Clone, Copy, Debug, PartialEq)] pub enum Bad { /** Its window sits too far behind its own front, whatever's done. */ Deep(usize, usize, f64), /** The outside would have to be bigger than it may: which way, how big. */ Big(usize, f64), /** These two still want the same place. */ Clash(usize, usize, f64), /** This window can't get near enough to the outside. */ Hidden(usize, usize, f64), /** These two can't get near enough to each other. */ Far(usize, usize, f64), /** Nothing to place, or a size that isn't one. */ Empty }

/// How much skin one mm of wire is worth, mm². A short wire is worth a little plastic, not a lot.
const WIRE: f64 = 5.0;
const FAR: f64 = f64::INFINITY; const HAIR: f64 = 1e-9;
/// How hot it starts, as a share of the skin of a cube that would just hold everything.
const HOT: f64 = 0.08;
/// The 24 ways to stand a box square, as rows. Standing as it is comes first, then the other three on the same foot.
pub fn turns() -> Vec<M3> {
    let mut l = vec![]; let e = [V3::X, V3::Y, V3::Z, -V3::X, -V3::Y, -V3::Z]; for up in [2usize, 5, 0, 3, 1, 4] { for a in [0usize, 1, 3, 4, 2, 5] { if a % 3 != up % 3 { let (z, x) = (e[up], e[a]); l.push(M3(x, z.cross(x), z).t()); } } } l
}
/// Our own logarithm, so that every machine gets the same last digit.
fn ln(x: f64) -> f64 { let b = x.to_bits(); let mut e = ((b >> 52) as i64 - 1023) as f64; let mut m = f64::from_bits((b & ((1 << 52) - 1)) | (1023 << 52)); if m > 1.4142135623730951 { m *= 0.5; e += 1.0; } let s = (m - 1.0) / (m + 1.0); let z = s * s; e * 0.6931471805599453 + 2.0 * s * (1.0 + z * (1.0 / 3.0 + z * (1.0 / 5.0 + z * (1.0 / 7.0 + z * (1.0 / 9.0 + z / 11.0))))) }
struct Dice(u64);
impl Dice {
    fn next(&mut self) -> u64 { self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15); let mut z = self.0; z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9); z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB); z ^ (z >> 31) }
    fn u(&mut self) -> f64 { (self.next() >> 11) as f64 / (1u64 << 53) as f64 } fn pick(&mut self, n: usize) -> usize { (((self.next() >> 32) * n as u64) >> 32) as usize }
}

/// One thing turned one way, everything measured from its own middle.
#[derive(Clone, Debug, PartialEq)] struct Shape { turn: usize, half: A3, rooms: Vec<(Span, bool)>, /** What has to be inside the walls. */ lo: A3, hi: A3, /** Along which way, which side, where, and how far behind. */ see: Vec<(usize, bool, f64, f64)> }
fn turned(r: &M3, s: &Span, mid: V3) -> Span {
    // Infinity less infinity is nothing at all, so each way is taken straight from the one it came from.
    let mut o = Span { lo: [0.0; 3], hi: [0.0; 3] }; for k in 0..3 { let row = [r.0, r.1, r.2][k]; let j = if row.x.abs() > 0.5 { 0 } else if row.y.abs() > 0.5 { 1 } else { 2 }; let (a, b) = (s.lo[j] - mid.at(j), s.hi[j] - mid.at(j)); if row.at(j) > 0.0 { o.lo[k] = a; o.hi[k] = b; } else { o.lo[k] = -b; o.hi[k] = -a; } } o
}
/// How far two boxes would have to be pushed to come free of each other, `g` apart.
#[inline] fn depth(a: &Span, b: &Span, d: &A3, g: f64) -> f64 { let mut m = FAR; for k in 0..3 { let t = (a.hi[k] - b.lo[k] - d[k]).min(b.hi[k] + d[k] - a.lo[k]) + g; if t <= HAIR { return 0.0; } m = m.min(t); } m }
fn skin(d: &A3) -> f64 { 2.0 * (d[0] * d[1] + d[1] * d[2] + d[2] * d[0]) }

#[derive(Clone)] struct Lay { at: Vec<A3>, turn: Vec<usize> }
/// Two boxes that mustn't meet, and the six ways to keep them apart: which way, and how far on the second has to be from the first. Below nought for the first after the second.
struct Pair { i: usize, j: usize, far: [f64; 6], pick: usize }
struct Kit<'a> { ask: &'a Ask, shapes: Vec<Vec<Shape>>, turns: Vec<M3>, mids: Vec<V3>, /** How far each two have to be apart. */ gaps: Vec<f64>, /** Where each wire's two ends are for each way its thing may be turned, from the thing's middle. */ ends: Vec<[Vec<A3>; 2]>, /** Which wires each thing has. */ wires: Vec<Vec<usize>>, n: usize }
impl Kit<'_> {
    fn new(ask: &Ask) -> Result<Kit<'_>, Bad> {
        let n = ask.things.len(); let turns = turns(); if n == 0 || !(ask.wall >= 0.0) || !(ask.gap >= 0.0) || ask.things.iter().any(|t| (0..3).any(|k| !(t.span.hi[k] - t.span.lo[k] > 0.0) || !(t.span.hi[k] - t.span.lo[k]).is_finite())) || ask.near.iter().any(|w| w.a >= n || w.b >= n || w.a == w.b) { return Err(Bad::Empty); }
        let mids: Vec<V3> = ask.things.iter().map(|t| (V3::from(&t.span.lo) + V3::from(&t.span.hi)) * 0.5).collect(); let mut shapes = vec![];
        for (i, t) in ask.things.iter().enumerate() {
            let mut l: Vec<Shape> = vec![]; let free = match t.turn { Turn::Any => 24, Turn::Flat => 4, Turn::Fixed => 1 };
            // A room that starts at a window and goes out by it goes out through the wall: that one needn't fit inside. One that starts further back, like felt round a microphone, may only stick out there: its sides have to fit.
            let by = |r: &Room| t.windows.iter().filter(|w| { let k = (0..3).max_by(|a, b| w.out[*a].abs().total_cmp(&w.out[*b].abs())).unwrap(); let up = w.out[k] > 0.0; (0..3).all(|j| j == k || (r.span.lo[j] <= w.at[j] + HAIR && r.span.hi[j] >= w.at[j] - HAIR)) && if up { r.span.hi[k] > w.at[k] + HAIR && r.span.lo[k] <= w.at[k] + 1.0 } else { r.span.lo[k] < w.at[k] - HAIR && r.span.hi[k] >= w.at[k] - 1.0 } }).map(|w| { let k = (0..3).max_by(|a, b| w.out[*a].abs().total_cmp(&w.out[*b].abs())).unwrap(); (w.out, if w.out[k] > 0.0 { w.at[k] - r.span.lo[k] } else { r.span.hi[k] - w.at[k] } <= 1.0) }).max_by_key(|x| x.1);
            for (q, r) in turns.iter().enumerate().take(free) {
                let s = turned(r, &t.span, mids[i]); let half = s.hi; let mut o = Shape { turn: q, half, rooms: vec![], lo: half.map(|h| -h - ask.gap), hi: half.map(|h| h + ask.gap), see: vec![] };
                for m in &t.rooms { let s = turned(r, &m.span, mids[i]); o.rooms.push((s, m.share)); let gone = by(m); if gone.map_or(false, |g| g.1) { continue; } for k in 0..3 { let f = gone.map_or(0.0, |g| (*r * V3::from(&g.0)).at(k)); if f > -0.5 && s.lo[k].is_finite() { o.lo[k] = o.lo[k].min(s.lo[k]); } if f < 0.5 && s.hi[k].is_finite() { o.hi[k] = o.hi[k].max(s.hi[k]); } } }
                for (iw, w) in t.windows.iter().enumerate() {
                    let (at, out) = (*r * (V3::from(&w.at) - mids[i]), *r * V3::from(&w.out)); let k = (0..3).max_by(|a, b| out.at(*a).abs().total_cmp(&out.at(*b).abs())).unwrap(); let up = out.at(k) > 0.0; let own = if up { half[k] - at.at(k) } else { half[k] + at.at(k) }.max(0.0);
                    if own + ask.gap + ask.wall > w.reach + HAIR { return Err(Bad::Deep(i, iw, own + ask.gap + ask.wall)); }
                    // Its line of sight: from the window all the way out, as wide as it is. The hole has to fit in the wall too.
                    let mut s = Span { lo: [0.0; 3], hi: [0.0; 3] }; for j in 0..3 { if j == k { s.lo[j] = if up { at.at(j) } else { -FAR }; s.hi[j] = if up { FAR } else { at.at(j) }; } else { s.lo[j] = at.at(j) - w.half; s.hi[j] = at.at(j) + w.half; o.lo[j] = o.lo[j].min(s.lo[j]); o.hi[j] = o.hi[j].max(s.hi[j]); } } o.rooms.push((s, true)); o.see.push((k, up, at.at(k), w.reach));
                }
                // Turning a plain box right round changes nothing, so that isn't a turn of its own. Wires that start off its middle make it one.
                let same = |a: &Shape| a.half == o.half && a.rooms == o.rooms && a.see == o.see; if !l.iter().any(|a| same(a) && (!ask.near.iter().any(|w| w.a == i || w.b == i) || { let ends = |q: usize| ask.near.iter().flat_map(|w| [(w.a, w.from), (w.b, w.to)]).filter(|e| e.0 == i).map(|e| turns[q] * (V3::from(&e.1) - mids[i])).collect::<Vec<_>>(); ends(a.turn) == ends(q) })) { l.push(o); }
            }
            shapes.push(l);
        }
        let mut gaps = vec![ask.gap; n * n]; for w in &ask.near { for (a, b) in [(w.a, w.b), (w.b, w.a)] { gaps[a * n + b] = gaps[a * n + b].max(w.least); } }
        let ends = ask.near.iter().map(|w| [(w.a, w.from), (w.b, w.to)].map(|(i, p)| shapes[i].iter().map(|s| { let q = turns[s.turn] * (V3::from(&p) - mids[i]); [q.x, q.y, q.z] }).collect())).collect(); let wires = (0..n).map(|i| (0..ask.near.len()).filter(|w| ask.near[*w].weight != 0.0 && (ask.near[*w].a == i || ask.near[*w].b == i)).collect()).collect(); Ok(Kit { ask, shapes, turns, mids, gaps, ends, wires, n })
    }
    fn clash(&self, l: &Lay, i: usize, j: usize) -> f64 {
        let (a, b) = (&self.shapes[i][l.turn[i]], &self.shapes[j][l.turn[j]]); let d = [l.at[j][0] - l.at[i][0], l.at[j][1] - l.at[i][1], l.at[j][2] - l.at[i][2]]; let (sa, sb) = (Span { lo: a.half.map(|h| -h), hi: a.half }, Span { lo: b.half.map(|h| -h), hi: b.half });
        let mut s = depth(&sa, &sb, &d, self.gaps[i * self.n + j]); for (r, f) in &a.rooms { s += depth(r, &sb, &d, 0.0); for (q, g) in &b.rooms { if !(*f && *g) { s += depth(r, q, &d, 0.0); } } } for (q, _) in &b.rooms { s += depth(&sa, q, &d, 0.0); } s
    }
    /// The inside: from where to where.
    fn hull(&self, l: &Lay) -> Span { let mut o = Span { lo: [FAR; 3], hi: [-FAR; 3] }; for i in 0..self.n { let s = &self.shapes[i][l.turn[i]]; for k in 0..3 { o.lo[k] = o.lo[k].min(l.at[i][k] + s.lo[k]); o.hi[k] = o.hi[k].max(l.at[i][k] + s.hi[k]); } } o }
    fn wire(&self, l: &Lay, w: usize) -> f64 { let (a, b) = (self.ask.near[w].a, self.ask.near[w].b); let (p, q) = (&self.ends[w][0][l.turn[a]], &self.ends[w][1][l.turn[b]]); (0..3).map(|k| (l.at[a][k] + p[k] - l.at[b][k] - q[k]).abs()).sum() }
    /// Skin and wire, then how far off everything that has to be right still is, not counting things in each other.
    fn cost(&self, l: &Lay) -> (f64, f64) {
        let h = self.hull(l); let w2 = 2.0 * self.ask.wall; let d: A3 = std::array::from_fn(|k| h.hi[k] - h.lo[k] + w2); let (mut c, mut off) = (skin(&d), 0.0); for k in 0..3 { off += (d[k] - self.ask.most[k]).max(0.0); }
        for i in 0..self.n { for (k, up, at, reach) in &self.shapes[i][l.turn[i]].see { let p = l.at[i][*k] + at; off += (if *up { h.hi[*k] - p } else { p - h.lo[*k] } + self.ask.wall - reach - HAIR).max(0.0); } }
        for (q, w) in self.ask.near.iter().enumerate() { if w.weight != 0.0 { c += WIRE * w.weight * self.wire(l, q); } if w.most.is_finite() { off += self.apart(l, w.a, w.b).iter().map(|s| (s - w.most).max(0.0)).sum::<f64>(); } } (c, off)
    }
    /// How far apart two things are, side to side, each way.
    fn apart(&self, l: &Lay, i: usize, j: usize) -> A3 { let (a, b) = (&self.shapes[i][l.turn[i]].half, &self.shapes[j][l.turn[j]].half); std::array::from_fn(|k| ((l.at[i][k] - l.at[j][k]).abs() - a[k] - b[k]).max(0.0)) }

    /// One go at it, cooling as it goes: from a wild start, or from an answer that's only warmed up a little. `stiff` is how much more it minds what's wrong than how big the box is: 1 is the usual.
    fn cool(&self, from: Option<&Lay>, warm: f64, stiff: f64, dice: &mut Dice, steps: usize, side: f64, tries: &mut usize) -> Lay {
        let n = self.n; let mut l = from.cloned().unwrap_or_else(|| Lay { at: (0..n).map(|_| std::array::from_fn(|_| (dice.u() - 0.5) * 2.0 * side)).collect(), turn: (0..n).map(|i| dice.pick(self.shapes[i].len())).collect() });
        let mut hit = vec![0.0; n * n]; for i in 0..n { for j in 0..i { let c = self.clash(&l, i, j); hit[i * n + j] = c; hit[j * n + i] = c; } } let mut into: f64 = hit.iter().sum::<f64>() * 0.5; let (mut c, mut off) = self.cost(&l);
        let whole = 6.0 * side * side; let (mut heat, last) = (warm * whole * stiff, 3e-4 * whole * stiff); let mut cool = last / heat; let mut k = 1; while k < steps / 64 { cool = cool.sqrt(); k *= 2; } // As many equal steps down as there are blocks of 64, near enough: only roots, so it's the same everywhere.
        let (mut hard, most) = (if from.is_some() { 4.0 } else { 1.5 } * side * stiff, 40.0 * side * stiff); let mut harder = most / hard; let mut k = 1; while k < steps / 64 { harder = harder.sqrt(); k *= 2; }
        let mut row = vec![0.0; 2 * n];
        for step in 0..steps {
            if step % 64 == 63 { heat = (heat * cool).max(last); hard = (hard * harder).min(most); } *tries += 1;
            let i = dice.pick(n); let was = (l.at[i], l.turn[i]); let mut also: Option<(usize, A3, usize)> = None; let how = dice.pick(100);
            if how < 30 { let s = side * (heat / whole / stiff / HOT).sqrt() * 1.5 + 0.4; let k = dice.pick(4); for q in 0..3 { if k == 3 || k == q { l.at[i][q] += (dice.u() - 0.5) * 2.0 * s; } } }
            else if how < 72 || n == 1 { if how >= 58 { l.turn[i] = dice.pick(self.shapes[i].len()); } self.snap(&mut l, i, dice); }
            else if how < 82 { l.turn[i] = dice.pick(self.shapes[i].len()); }
            else if how < 92 { let j = (i + 1 + dice.pick(n - 1)) % n; also = Some((j, l.at[j], l.turn[j])); let p = l.at[i]; l.at[i] = l.at[j]; l.at[j] = p; if how >= 87 { l.turn[i] = dice.pick(self.shapes[i].len()); l.turn[j] = dice.pick(self.shapes[j].len()); } }
            else { let s = &self.shapes[i][l.turn[i]]; if s.see.is_empty() { self.snap(&mut l, i, dice); } else { let h = self.hull(&l); let (k, up, ..) = s.see[dice.pick(s.see.len())]; l.at[i][k] = if up { h.hi[k] - s.hi[k] } else { h.lo[k] - s.lo[k] }; } }
            let two = also.map(|a| a.0); let mut into2 = into; for (q, m) in [Some(i), two].into_iter().enumerate() { if let Some(m) = m { for j in 0..n { if j != m && !(q == 1 && j == i) { let c = self.clash(&l, m, j); row[q * n + j] = c; into2 += c - hit[m * n + j]; } } } }
            let (c2, off2) = self.cost(&l); let up = c2 - c + hard * (into2 + off2 - into - off);
            if up <= 0.0 || up < -heat * ln(dice.u() + 1e-300) { c = c2; off = off2; into = into2; for (q, m) in [Some(i), two].into_iter().enumerate() { if let Some(m) = m { for j in 0..n { if j != m && !(q == 1 && j == i) { let x = row[q * n + j]; hit[m * n + j] = x; hit[j * n + m] = x; } } } } }
            else { l.at[i] = was.0; l.turn[i] = was.1; if let Some((j, p, t)) = also { l.at[j] = p; l.turn[j] = t; } }
        }
        l
    }
    /// Puts one thing up against another, or against the wall, and lines it up.
    fn snap(&self, l: &mut Lay, i: usize, dice: &mut Dice) {
        let me = &self.shapes[i][l.turn[i]]; let first = dice.pick(3); let ways = 1 + dice.pick(3); let h = self.hull(l); let other = |d: &mut Dice| if self.n > 1 { (i + 1 + d.pick(self.n - 1)) % self.n } else { i }; let mut j = other(dice);
        for q in 0..ways { let k = (first + q) % 3; if dice.pick(3) == 0 { j = other(dice); } if j == i || dice.pick(6) == 0 { l.at[i][k] = if dice.pick(2) == 0 { h.lo[k] - me.lo[k] } else { h.hi[k] - me.hi[k] }; continue; }
            let you = &self.shapes[j][l.turn[j]]; let g = self.gaps[i * self.n + j]; let p = l.at[j][k];
            l.at[i][k] = match if q == 0 { dice.pick(2) } else { dice.pick(5) } { 0 => p + you.half[k] + g + me.half[k], 1 => p - you.half[k] - g - me.half[k], 2 => p - you.half[k] + me.half[k], 3 => p + you.half[k] - me.half[k], _ => { if you.rooms.is_empty() { p } else { let r = &you.rooms[dice.pick(you.rooms.len())].0; let up = dice.pick(2) == 0; let e = if up { r.hi[k] } else { r.lo[k] }; if e.is_finite() { if up { p + e + me.half[k] } else { p + e - me.half[k] } } else { p } } } };
        }
    }

    /// Every two boxes that mustn't meet, each kept apart the way they're nearest to already.
    fn pairs(&self, l: &Lay) -> Vec<Pair> {
        let mut o = vec![]; let n = self.n;
        for i in 0..n { for j in 0..i { let (a, b) = (&self.shapes[i][l.turn[i]], &self.shapes[j][l.turn[j]]); let (sa, sb) = (Span { lo: a.half.map(|h| -h), hi: a.half }, Span { lo: b.half.map(|h| -h), hi: b.half }); let d: A3 = std::array::from_fn(|k| l.at[j][k] - l.at[i][k]);
            let mut add = |a: &Span, b: &Span, g: f64| { let mut far = [FAR; 6]; let (mut pick, mut best) = (6, FAR); for k in 0..3 { let f = a.hi[k] - b.lo[k] + g; if f.is_finite() { far[2 * k] = f; if f - d[k] < best { best = f - d[k]; pick = 2 * k; } } let f = b.hi[k] - a.lo[k] + g; if f.is_finite() { far[2 * k + 1] = f; if f + d[k] < best { best = f + d[k]; pick = 2 * k + 1; } } } if pick < 6 { o.push(Pair { i, j, far, pick }); } };
            add(&sa, &sb, self.gaps[i * n + j]); for (r, f) in &a.rooms { add(r, &sb, 0.0); for (q, g) in &b.rooms { if !(*f && *g) { add(r, q, 0.0); } } } for (q, _) in &b.rooms { add(&sa, q, 0.0); } } } o
    }
    /// The smallest box for these ways of keeping apart, everything pushed to the low side: the longest chain each way. None if some window or wire can't be met.
    fn tight(&self, turn: &[usize], pairs: &[Pair]) -> Option<(Vec<A3>, A3)> {
        let n = self.n; let mut at = vec![[0.0; 3]; n]; let mut size = [0.0; 3];
        for k in 0..3 {
            let shape = |i: usize| &self.shapes[i][turn[i]]; for i in 0..n { at[i][k] = -shape(i).lo[k]; } let mut x: f64 = 0.0; let mut left = n + 4;
            loop {
                let mut moved = false; for i in 0..n { let e = at[i][k] + shape(i).hi[k]; if e > x + HAIR { x = e; moved = true; } }
                for p in pairs { if p.pick / 2 == k { let (a, b) = if p.pick % 2 == 0 { (p.i, p.j) } else { (p.j, p.i) }; let e = at[a][k] + p.far[p.pick]; if e > at[b][k] + HAIR { at[b][k] = e; moved = true; } } }
                for w in &self.ask.near { if w.most.is_finite() { for (a, b) in [(w.a, w.b), (w.b, w.a)] { let e = at[b][k] - shape(b).half[k] - shape(a).half[k] - w.most; if e > at[a][k] + HAIR { at[a][k] = e; moved = true; } } } }
                for i in 0..n { for (q, up, p, reach) in &shape(i).see { if *q == k && *up { let e = x + self.ask.wall - reach - p; if e > at[i][k] + HAIR { at[i][k] = e; moved = true; } } } }
                if !moved { break; } left -= 1; if left == 0 { return None; }
            }
            for i in 0..n { for (q, up, p, reach) in &shape(i).see { if *q == k && !*up && at[i][k] + p + self.ask.wall > reach + 1e-7 { return None; } } } if x + 2.0 * self.ask.wall > self.ask.most[k] + 1e-7 { return None; } size[k] = x;
        }
        Some((at, size))
    }
    /// Slides things about in the room that's left over, for the shortest wires. The box stays as it is.
    fn slide(&self, turn: &[usize], pairs: &[Pair], at: &mut [A3], size: &A3) {
        if self.wires.iter().all(|w| w.is_empty()) { return; } let n = self.n;
        // What each thing has to stay above, and below, each way: all in one list, so that going round again costs next to nothing.
        let key = |i: usize, k: usize, over: usize| 2 * (3 * i + k) + over; let ab = |p: &Pair| if p.pick % 2 == 0 { (p.i, p.j) } else { (p.j, p.i) }; let mut from = vec![0usize; 6 * n + 2]; for p in pairs { let (a, b) = ab(p); let k = p.pick / 2; from[key(b, k, 0) + 2] += 1; from[key(a, k, 1) + 2] += 1; } for q in 2..from.len() { from[q] += from[q - 1]; }
        let mut held = vec![(0usize, 0.0f64); 2 * pairs.len()]; for p in pairs { let (a, b) = ab(p); let k = p.pick / 2; let f = p.far[p.pick]; for (q, e) in [(key(b, k, 0) + 1, (a, f)), (key(a, k, 1) + 1, (b, -f))] { held[from[q]] = e; from[q] += 1; } }
        for _ in 0..6 { let mut moved = false; for i in 0..n { if self.wires[i].is_empty() { continue; } let s = &self.shapes[i][turn[i]]; for k in 0..3 {
            let (mut lo, mut hi) = (-s.lo[k], size[k] - s.hi[k]); for (a, f) in &held[from[key(i, k, 0)]..from[key(i, k, 0) + 1]] { lo = lo.max(at[*a][k] + f); } for (b, f) in &held[from[key(i, k, 1)]..from[key(i, k, 1) + 1]] { hi = hi.min(at[*b][k] + f); }
            for (q, up, p, reach) in &s.see { if *q == k { if *up { lo = lo.max(size[k] + self.ask.wall - reach - p); } else { hi = hi.min(reach - self.ask.wall - p); } } } for w in &self.ask.near { if w.most.is_finite() && (w.a == i || w.b == i) { let j = if w.a == i { w.b } else { w.a }; let r = s.half[k] + self.shapes[j][turn[j]].half[k] + w.most; lo = lo.max(at[j][k] - r); hi = hi.min(at[j][k] + r); } }
            if hi <= lo { continue; }
            // The best place is always where one of the wires is straight, or as far as it goes.
            let straight = |w: usize| { let e = &self.ask.near[w]; let (me, j) = if e.a == i { (0, e.b) } else { (1, e.a) }; (e.weight, at[j][k] + self.ends[w][1 - me][turn[j]][k] - self.ends[w][me][turn[i]][k]) }; let f = |x: f64| self.wires[i].iter().map(|w| { let (g, t) = straight(*w); g * (x - t).abs() }).sum::<f64>();
            let was = at[i][k]; let mut best = (f(was) - 1e-9, was); for x in self.wires[i].iter().map(|w| straight(*w).1.clamp(lo, hi)).chain([lo, hi]) { let c = f(x); if c < best.0 { best = (c - 1e-9, x); } } if best.1 != was { at[i][k] = best.1; moved = true; }
        } } if !moved { break; } }
    }
    /// Pushed together, and then every tight place looked at again: would these two be better one behind the other, turned, or swapped?
    fn polish(&self, l: Lay, tries: &mut usize) -> Option<(Lay, f64)> {
        // No wire is shorter than nothing, so a box whose skin alone is dearer than the best one yet needn't be looked at any further.
        let push: f64 = self.ask.near.iter().map(|w| WIRE * w.weight.min(0.0)).sum(); let full = |turn: &[usize], pairs: &[Pair], than: f64| self.tight(turn, pairs).and_then(|(mut at, size)| { let d = size.map(|x| x + 2.0 * self.ask.wall); if skin(&d) + push * (d[0] + d[1] + d[2]) >= than { return None; } self.slide(turn, pairs, &mut at, &size); let l = Lay { at, turn: turn.to_vec() }; let c = self.cost(&l).0; Some((l, c)) });
        let near = |l: &Lay, tries: &mut usize| -> Option<(Lay, f64)> {
            let mut pairs = self.pairs(l); *tries += 1; let mut now = full(&l.turn, &pairs, FAR);
            // Nothing fits yet: try the other ways round, one pair at a time, before giving up.
            if now.is_none() { 'mend: for q in 0..pairs.len() { let was = pairs[q].pick; for p in 0..6 { if p != was && pairs[q].far[p].is_finite() { pairs[q].pick = p; *tries += 1; now = full(&l.turn, &pairs, FAR); if now.is_some() { break 'mend; } } } pairs[q].pick = was; } } let (mut l, mut c) = now?;
            loop { let mut better = false; for q in 0..pairs.len() { let was = pairs[q].pick; let k = was / 2; let (a, b) = if was % 2 == 0 { (pairs[q].i, pairs[q].j) } else { (pairs[q].j, pairs[q].i) }; if l.at[b][k] - l.at[a][k] > pairs[q].far[was] + 1e-6 { continue; }
                for p in 0..6 { if p == was || !pairs[q].far[p].is_finite() { continue; } let held = pairs[q].pick; pairs[q].pick = p; *tries += 1; match full(&l.turn, &pairs, c) { Some((m, d)) if d < c - 1e-6 => { l = m; c = d; better = true; } _ => pairs[q].pick = held } } } if !better { return Some((l, c)); } }
        };
        let (mut l, mut c) = near(&l, tries)?;
        loop { let mut better = false;
            for i in 0..self.n { for t in 0..self.shapes[i].len() { if t == l.turn[i] { continue; } let mut m = l.clone(); m.turn[i] = t; let pairs = self.pairs(&m); *tries += 1; if let Some((m, d)) = full(&m.turn, &pairs, c) { if d < c - 1e-6 { l = m; c = d; better = true; } } } }
            for i in 0..self.n { for j in 0..i { let mut m = l.clone(); m.at.swap(i, j); let pairs = self.pairs(&m); *tries += 1; if let Some((m, d)) = full(&m.turn, &pairs, c) { if d < c - 1e-6 { l = m; c = d; better = true; } } } }
            if !better { return Some((l, c)); } if let Some((m, d)) = near(&l, tries) { if d < c { l = m; c = d; } } }
    }
    fn put(&self, l: &Lay, tries: usize) -> Put { let h = self.hull(l); let w = self.ask.wall; let turn: Vec<M3> = (0..self.n).map(|i| self.turns[self.shapes[i][l.turn[i]].turn]).collect(); let base = v3(h.lo[0] - w, h.lo[1] - w, h.lo[2] - w); Put { at: (0..self.n).map(|i| V3::from(&l.at[i]) - turn[i] * self.mids[i] - base).collect(), turn, size: std::array::from_fn(|k| h.hi[k] - h.lo[k] + 2.0 * w), wire: (0..self.ask.near.len()).filter(|w| self.ask.near[*w].weight > 0.0).map(|w| self.wire(l, w)).sum(), tries } }
    /// What's most wrong with the best that could be done.
    fn worst(&self, l: &Lay) -> Bad {
        let h = self.hull(l); let mut w = (0.0, Bad::Empty); let mut see = |by: f64, b: Bad| if by > w.0 { w = (by, b); }; for i in 0..self.n { for j in 0..i { let c = self.clash(l, i, j); see(c, Bad::Clash(i, j, c)); } for (q, (k, up, at, reach)) in self.shapes[i][l.turn[i]].see.iter().enumerate() { let p = l.at[i][*k] + at; let d = if *up { h.hi[*k] - p } else { p - h.lo[*k] } + self.ask.wall; see(d - reach, Bad::Hidden(i, q, d)); } }
        for k in 0..3 { let d = h.hi[k] - h.lo[k] + 2.0 * self.ask.wall; see(d - self.ask.most[k], Bad::Big(k, d)); } for x in &self.ask.near { if x.most.is_finite() { let d = self.apart(l, x.a, x.b).into_iter().fold(0.0, f64::max); see(d - x.most, Bad::Far(x.a, x.b, d)); } } w.1
    }
}
impl Ask {
    /// The smallest box it can find, with short wires, or what stops it.
    pub fn best(&self) -> Result<Put, Bad> { let n = self.things.len(); self.best_of(if n < 2 { 1 } else { 48 }, 1000 * n.clamp(3, 12)) }
    /// The same with this many goes, and this many tries in each. Three in five start wild. The rest shake the best one so far: many short goes find more than a few long ones.
    pub fn best_of(&self, goes: usize, steps: usize) -> Result<Put, Bad> {
        let kit = Kit::new(self)?; let n = kit.n; let bulk: f64 = self.things.iter().map(|t| (0..3).map(|k| t.span.hi[k] - t.span.lo[k] + self.gap).product::<f64>()).sum(); let mut side = 1.0; for _ in 0..60 { side = (2.0 * side + bulk / (side * side)) / 3.0; } // A cube root by Newton's way: the system's may differ.
        let mut dice = Dice(self.seed ^ 0x5EED); let mut tries = 0; let mut best: Option<(Lay, f64)> = None; let mut near: Option<(Lay, f64)> = None;
        for g in 0..goes { let l = if 5 * g < 3 * goes || best.is_none() { kit.cool(None, HOT, 1.0, &mut dice, steps, side, &mut tries) } else { kit.cool(best.as_ref().map(|b| &b.0), HOT / 3.0, 1.0, &mut dice, steps, side, &mut tries) }; let off = kit.cost(&l).1 + (0..n).map(|i| (0..i).map(|j| kit.clash(&l, i, j)).sum::<f64>()).sum::<f64>(); if near.as_ref().map_or(true, |b| off < b.1) { near = Some((l.clone(), off)); }
            if let Some((l, c)) = kit.polish(l, &mut tries) { if best.as_ref().map_or(true, |b| c < b.1 - 1e-6) && self.check(&kit.put(&l, 0)).is_none() { best = Some((l, c)); } } }
        // Nothing yet? Then a millimetre of one thing in another was cheaper than a bigger box, every time. So it starts again with the box counting for a tenth of what it did, and then a hundredth, before anybody hears a no.
        for stiff in [10.0, 100.0] { if best.is_some() { break; } for _ in 0..goes / 2 { let l = kit.cool(None, HOT, stiff, &mut dice, steps, side, &mut tries); if let Some((l, c)) = kit.polish(l, &mut tries) { if best.as_ref().map_or(true, |b| c < b.1 - 1e-6) && self.check(&kit.put(&l, 0)).is_none() { best = Some((l, c)); } } } }
        match best { Some((l, _)) => Ok(kit.put(&l, tries)), None => Err(near.map_or(Bad::Empty, |(l, _)| kit.worst(&l))) }
    }
    /// The finished answer looked at afresh, corner by corner, with nothing shared with the sums that found it. None: it's right.
    pub fn check(&self, p: &Put) -> Option<Bad> {
        let all = |i: usize, s: &Span| -> Span { let mut o = Span { lo: [FAR; 3], hi: [-FAR; 3] }; for c in 0..8 { let q = p.at[i] + p.turn[i] * v3(if c & 1 == 0 { s.lo[0].max(-1e9) } else { s.hi[0].min(1e9) }, if c & 2 == 0 { s.lo[1].max(-1e9) } else { s.hi[1].min(1e9) }, if c & 4 == 0 { s.lo[2].max(-1e9) } else { s.hi[2].min(1e9) }); for k in 0..3 { o.lo[k] = o.lo[k].min(q.at(k)); o.hi[k] = o.hi[k].max(q.at(k)); } } o };
        let into = |a: &Span, b: &Span, g: f64| (0..3).map(|k| (a.hi[k] - b.lo[k]).min(b.hi[k] - a.lo[k]) + g).fold(FAR, f64::min); let ok = 1e-5; let n = self.things.len(); let solid: Vec<Span> = (0..n).map(|i| all(i, &self.things[i].span)).collect();
        for k in 0..3 { if p.size[k] > self.most[k] + ok { return Some(Bad::Big(k, p.size[k])); } }
        for i in 0..n { let t = &self.things[i]; for k in 0..3 { if solid[i].lo[k] < self.wall + self.gap - ok || solid[i].hi[k] > p.size[k] - self.wall - self.gap + ok { return Some(Bad::Clash(i, i, 0.0)); } }
            for (q, w) in t.windows.iter().enumerate() { let (at, out) = (p.at[i] + p.turn[i] * V3::from(&w.at), p.turn[i] * V3::from(&w.out)); let mut far = FAR; for k in 0..3 { if out.at(k) > 0.5 { far = p.size[k] - at.at(k); } else if out.at(k) < -0.5 { far = at.at(k); } } if far > w.reach + ok { return Some(Bad::Hidden(i, q, far)); } }
            // Every room has to fit between the walls too, but for where it goes out by a window.
            for r in &t.rooms { let s = all(i, &r.span); let mut free = [[false; 2]; 3]; for w in &t.windows { let (at, out) = (p.at[i] + p.turn[i] * V3::from(&w.at), p.turn[i] * V3::from(&w.out)); let k = (0..3).find(|k| out.at(*k).abs() > 0.5).unwrap_or(2); let up = out.at(k) > 0.0; if (0..3).any(|j| j != k && (s.lo[j] > at.at(j) + ok || s.hi[j] < at.at(j) - ok)) { continue; } let (from, to) = if up { (s.lo[k] - at.at(k), s.hi[k] - at.at(k)) } else { (at.at(k) - s.hi[k], at.at(k) - s.lo[k]) }; if to <= 0.0 || from > 1.0 { continue; } if from >= -1.0 - ok { free = [[true; 2]; 3]; } else { free[k][up as usize] = true; } }
                for k in 0..3 { if (!free[k][0] && s.lo[k] > -1e8 && s.lo[k] < self.wall - ok) || (!free[k][1] && s.hi[k] < 1e8 && s.hi[k] > p.size[k] - self.wall + ok) { return Some(Bad::Clash(i, i, (self.wall - s.lo[k]).max(s.hi[k] - p.size[k] + self.wall))); } } }
            for j in 0..n { if j == i { continue; } let least = self.near.iter().filter(|w| (w.a == i && w.b == j) || (w.a == j && w.b == i)).fold(self.gap, |g, w| g.max(w.least)); let d = into(&solid[i], &solid[j], least); if d > ok { return Some(Bad::Clash(i, j, d)); }
                for r in &t.rooms { let s = all(i, &r.span); let d = into(&s, &solid[j], 0.0); if d > ok { return Some(Bad::Clash(i, j, d)); } for q in &self.things[j].rooms { if !(r.share && q.share) { let d = into(&s, &all(j, &q.span), 0.0); if d > ok { return Some(Bad::Clash(i, j, d)); } } } }
                for (q, w) in t.windows.iter().enumerate() { let (at, out) = (p.at[i] + p.turn[i] * V3::from(&w.at), p.turn[i] * V3::from(&w.out)); let s = Span { lo: std::array::from_fn(|k| if out.at(k) > 0.5 { at.at(k) } else if out.at(k) < -0.5 { -1e9 } else { at.at(k) - w.half }), hi: std::array::from_fn(|k| if out.at(k) > 0.5 { 1e9 } else if out.at(k) < -0.5 { at.at(k) } else { at.at(k) + w.half }) }; if into(&s, &solid[j], 0.0) > ok { return Some(Bad::Hidden(i, q, into(&s, &solid[j], 0.0))); } } } }
        for w in &self.near { if w.most.is_finite() { let (a, b) = (&solid[w.a], &solid[w.b]); for k in 0..3 { let d = (a.lo[k] - b.hi[k]).max(b.lo[k] - a.hi[k]); if d > w.most + ok { return Some(Bad::Far(w.a, w.b, d)); } } } } None
    }
}

// ---- what the page calls ----
use crate::abi::{give, list, oops};
struct Read<'a>(&'a [f64]);
impl Read<'_> { fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let n = self.n(); if n.is_finite() && n >= 0.0 { n as usize } else { 0 } } fn a(&mut self) -> A3 { [self.n(), self.n(), self.n()] } fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() } }
/// One long list in: wall, gap, seed, the biggest outside; each thing's two corners, how it may turn, its windows and rooms; the wires. One list back: 1, the size, the wire, the tries, and each thing's place and turn. Or 0, why not, which two and by how much.
#[no_mangle] pub extern "C" fn place_best(p: *const f64, n: usize) -> usize {
    let mut r = Read(list(p, n)); let (wall, gap, seed, most) = (r.n(), r.n(), r.n() as i64 as u64, r.a());
    let things = r.many(|r| Thing { span: Span { lo: r.a(), hi: r.a() }, turn: match r.k() { 0 => Turn::Any, 1 => Turn::Flat, _ => Turn::Fixed }, windows: r.many(|r| Window { at: r.a(), out: r.a(), reach: r.n(), half: r.n() }), rooms: r.many(|r| Room { span: Span { lo: r.a(), hi: r.a() }, share: r.n() != 0.0 }) }); let near = r.many(|r| Near { a: r.k(), b: r.k(), weight: r.n(), from: r.a(), to: r.a(), most: r.n(), least: r.n() }); if r.n() != 7.0 { return oops("The list of things to place stops short.".into()); }
    match (Ask { things, near, wall, gap, seed, most }).best() {
        Ok(m) => { let mut o = vec![1.0, m.size[0], m.size[1], m.size[2], m.wire, m.tries as f64]; for (p, t) in m.at.iter().zip(&m.turn) { o.extend([p.x, p.y, p.z, t.0.x, t.0.y, t.0.z, t.1.x, t.1.y, t.1.z, t.2.x, t.2.y, t.2.z]); } give(o) }
        Err(b) => { let (k, i, j, by) = match b { Bad::Empty => (0, 0, 0, 0.0), Bad::Deep(i, w, d) => (1, i, w, d), Bad::Big(k, d) => (2, k, 0, d), Bad::Clash(i, j, d) => (3, i, j, d), Bad::Hidden(i, w, d) => (4, i, w, d), Bad::Far(i, j, d) => (5, i, j, d) }; give(vec![0.0, k as f64, i as f64, j as f64, by]) }
    }
}
