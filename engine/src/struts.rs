//! Which struts a part should have, where they go and how wide they are. Works in one plane: a plate cut from a sheet, a frame of sawn sticks, the ribs of a print.
//! First a web of every strut that could be there is pulled and pushed, and each is thinned to what it carries, over and over. For one load that settles on the lightest web there is
//! (Michell 1904; Gilbert and Tyas 2003). Each strut also costs a bit for being there, so a part gets a few good ones and not a hundred threads.
//! Then those few are worked out as what they are, stiff bars that bend as well: how wide, and where the free joints go, with every limit kept. One that isn't earning its keep is left out.
use crate::{frame::*, math::*, settle::settle, sym::Sky};
pub type P = [f64; 2];

#[derive(Clone, Copy, Debug, PartialEq)] pub enum Cut { /** Strips of one sheet or board this thick, all lying flat in it. */ Sheet(f64), /** Round rods. */ Rod, /** Bars that only pull and push, sized by area. For known answers. */ Pin }
#[derive(Clone, Copy, Debug)] pub struct Stuff { pub e: f64, pub g: f64, pub rho: f64, /** The hardest it may be worked, Pa. */ pub ok: f64 }
/// What a part costs, in whatever counts: money, minutes, grams.
#[derive(Clone, Copy, Debug, Default)] pub struct Price { pub kg: f64, /** A metre of strut, for sawing and sanding its edges. */ pub m: f64, /** One more strut. */ pub each: f64, /** One more joint that nothing asked for. */ pub joint: f64, /** One more size to buy or set up for. */ pub sort: f64 }
/// Where struts may go, in the plane.
#[derive(Clone, Debug, Default)] pub struct Room { /** Its edge, corner by corner. Empty: anywhere. */ pub edge: Vec<P>, /** What it has to stay clear of, corner by corner. */ pub out: Vec<Vec<P>>, /** By how much. */ pub gap: f64 }
/// Level ground it may stand on, anywhere from one x to the other. Feet only push, and grip no more than this share of how hard they're pushed. They give a little sideways, so a tie between two feet takes its share. Whatever it's joined to keeps it from falling flat.
#[derive(Clone, Copy, Debug)] pub struct Ground { pub y: f64, pub from: f64, pub to: f64, pub grip: f64 }
/// How much a foot gives sideways before it slides, N/m. Our own figure, about right for wood or rubber on a floor: it only decides how a push is shared between feet and ties.
const GIVE: f64 = 1e5;
#[derive(Clone)] pub struct Ask {
    /** The places it has to reach. All in the plane z = 0. */ pub at: Vec<V3>, pub held: Vec<[bool; 6]>, pub cases: Vec<Case>, /** A place, a way, and how far it may move that way, m. */ pub still: Vec<(usize, V3, f64)>,
    pub cut: Cut, /** Thinnest and widest a strut may be. */ pub lo: f64, pub hi: f64, /** The sizes a shop sells, smallest first. Empty: any will do. */ pub sold: Vec<f64>,
    pub stuff: Stuff, pub price: Price, /** How many times the load it has to stand before it buckles. */ pub steady: f64, pub room: Room, pub ground: Option<Ground>, /** How far apart the places a new joint could go are to start with, m. Nought: no new joints. */ pub web: f64,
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
impl Room {
    /// How far a point is outside the edge. Below nought inside.
    fn beyond(&self, p: P) -> f64 { if self.edge.is_empty() { return -1e9; } let d = sides(&self.edge).map(|(a, b)| off(p, a, b)).fold(f64::INFINITY, f64::min); if within(p, &self.edge) { -d } else { d } }
    /// How far a strut's middle line strays outside the edge.
    fn strays(&self, a: P, b: P) -> f64 { if self.edge.is_empty() { return -1e9; } (0..=12).map(|i| { let t = i as f64 / 12.0; self.beyond([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]) }).fold(f64::NEG_INFINITY, f64::max) }
    /// The widest a strut from here to there can be without touching what it has to stay clear of.
    pub fn wide(&self, a: P, b: P) -> f64 { let mut d = f64::INFINITY; for o in &self.out { if within(a, o) || within(b, o) { return -1.0; } for (c, e) in sides(o) { d = d.min(apart(a, b, c, e)); } } 2.0 * (d - self.gap) }
}

// ---- the web ----
#[derive(Clone, Copy, PartialEq, Debug)] enum Free { Stays, Roams, Walks }
#[derive(Clone, Debug)] struct Way { at: Vec<V3>, held: Vec<[bool; 6]>, free: Vec<Free>, bars: Vec<(usize, usize)>, w: Vec<f64> }
const TINY: f64 = 1e-9;
impl Ask {
    fn span(&self) -> f64 { let mut d = self.at.iter().flat_map(|a| self.at.iter().map(move |b| (*a - *b).norm())).fold(0.0, f64::max); if let Some(g) = &self.ground { d = self.at.iter().map(|p| p.y - g.y).fold(d, f64::max); } d.max(TINY) }
    fn section(&self, w: f64) -> Section { let s = &self.stuff; match self.cut { Cut::Sheet(t) => Section::bar(t, w, s.e, s.g, s.rho), Cut::Rod => Section::tube(w, w / 2.0, s.e, s.g, s.rho), Cut::Pin => { let (i, c) = (1e-9 * w * w, 1e-7 * w.sqrt()); Section { a: w, iy: i, iz: i, j: 2.0 * i, wt: w * w.sqrt(), cy: c, cz: c, ks: 0.0, sh: 0.0, round: true, e: s.e, g: s.g, rho: s.rho } } } }
    /// Every place a joint could go, and every straight strut between two of them that's clear all the way.
    fn web(&self) -> Way {
        let mut at = self.at.clone(); let mut held = self.held.clone(); let mut free = vec![Free::Stays; at.len()]; let s = self.web;
        if s > 0.0 {
            let mut put = |p: P, h: [bool; 6], f: Free, at: &mut Vec<V3>| { if at.iter().all(|q| (*q - v3(p[0], p[1], 0.0)).norm() > 0.45 * s) { at.push(v3(p[0], p[1], 0.0)); held.push(h); free.push(f); } };
            if let Some(g) = &self.ground { let n = ((g.to - g.from) / s).round().max(1.0) as usize; for i in 0..=n { put([g.from + (g.to - g.from) * i as f64 / n as f64, g.y], [false, true, true, true, true, false], Free::Walks, &mut at); } }
            let all: Vec<P> = self.room.edge.iter().copied().chain(self.at.iter().map(|p| flat(*p))).collect(); let (lo, hi) = all.iter().fold(([f64::INFINITY; 2], [f64::NEG_INFINITY; 2]), |(l, h), p| ([l[0].min(p[0]), l[1].min(p[1])], [h[0].max(p[0]), h[1].max(p[1])])); let n = [((hi[0] - lo[0]) / s).round() as usize, ((hi[1] - lo[1]) / s).round() as usize]; let step = [(hi[0] - lo[0]) / n[0].max(1) as f64, (hi[1] - lo[1]) / n[1].max(1) as f64];
            for j in 0..=n[1] { for i in 0..=n[0] { let p = [lo[0] + i as f64 * step[0], lo[1] + j as f64 * step[1]]; if self.room.beyond(p) <= TINY && self.room.wide(p, p) >= self.lo { put(p, [false; 6], Free::Roams, &mut at); } } }
        }
        let n = at.len(); let mut bars = vec![]; for a in 0..n { for b in a + 1..n { if held[a][..2] == [true; 2] && held[b][..2] == [true; 2] { continue; } let (p, q) = (flat(at[a]), flat(at[b])); if (0..n).any(|c| c != a && c != b && off(flat(at[c]), p, q) < 1e-6 * self.span()) { continue; } if self.room.wide(p, q) < self.lo || self.room.strays(p, q) > TINY { continue; } bars.push((a, b)); } }
        let w = vec![self.lo; bars.len()]; Way { at, held, free, bars, w }
    }
    /// Thins every strut to what it carries until nothing changes. `extra` is the length each strut costs on top of its own. Gives how hard each is pulled or pushed at worst, and what they weigh together: length times pull, added up.
    fn thin(&self, y: &Way, extra: f64, rounds: usize) -> (Vec<f64>, f64) {
        let n = y.at.len(); let mut eq = vec![usize::MAX; n * 2]; let mut c = 0;
        // On the ground every foot stands up by itself, but only the middle one stops the lot from sliding: feet can't be counted on to hold each other apart.
        let stays = self.ground.and_then(|g| (0..n).filter(|&i| y.free[i] == Free::Walks).min_by(|&a, &b| { let d = |i: usize| (y.at[i].x - 0.5 * (g.from + g.to)).abs(); d(a).total_cmp(&d(b)) }));
        for i in 0..n { for d in 0..2 { if !y.held[i][d] && !(d == 0 && stays == Some(i)) { eq[i * 2 + d] = c; c += 1; } } }
        let len: Vec<(P, f64)> = y.bars.iter().map(|&(a, b)| { let d = y.at[b] - y.at[a]; let l = d.norm(); ([d.x / l, d.y / l], l) }).collect(); let mut area: Vec<f64> = vec![1.0; y.bars.len()]; let mut pull = vec![0.0; y.bars.len()]; let mut was = f64::INFINITY; let mut all = 0.0;
        let loads: Vec<Vec<f64>> = self.cases.iter().map(|k| { let mut f = vec![0.0; c]; for (i, p, _) in &k.loads { for d in 0..2 { if eq[i * 2 + d] < usize::MAX { f[eq[i * 2 + d]] += p.at(d); } } } f }).filter(|f| f.iter().any(|x| *x != 0.0)).collect(); if loads.is_empty() { return (pull, 0.0); }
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
    fn few(&self, y: &Way, pull: &[f64], least: f64) -> Way {
        let top = pull.iter().fold(0.0f64, |a, b| a.max(*b)); let mut keep: Vec<(usize, usize, f64)> = y.bars.iter().zip(pull).filter(|(_, p)| **p > least * top).map(|(b, p)| (b.0, b.1, *p)).collect(); let n = y.at.len(); let mut into: Vec<usize> = (0..n).collect(); let near = 0.75 * self.web;
        let mut order: Vec<usize> = (0..n).filter(|i| keep.iter().any(|k| k.0 == *i || k.1 == *i)).collect(); let sum = |i: usize, keep: &[(usize, usize, f64)]| keep.iter().filter(|k| k.0 == i || k.1 == i).map(|k| k.2).sum::<f64>(); order.sort_by(|a, b| { let r = |i: usize| match y.free[i] { Free::Stays => 0, Free::Walks => 1, Free::Roams => 2 }; r(*a).cmp(&r(*b)).then(sum(*b, &keep).total_cmp(&sum(*a, &keep))) });
        for (k, &i) in order.iter().enumerate() { if y.free[i] == Free::Stays { continue; } if let Some(&j) = order[..k].iter().find(|&&j| into[j] == j && (y.at[i] - y.at[j]).norm() < near && (y.free[i] == Free::Roams || y.free[j] != Free::Roams)) { into[i] = j; } }
        for k in &mut keep { (k.0, k.1) = (into[k.0].min(into[k.1]), into[k.0].max(into[k.1])); } keep.retain(|k| k.0 != k.1); keep.sort_by_key(|k| (k.0, k.1)); keep.dedup_by(|a, b| if (a.0, a.1) == (b.0, b.1) { b.2 += a.2; true } else { false });
        let size = |p: f64| match self.cut { Cut::Sheet(t) => p / (self.stuff.ok * t), Cut::Rod => (4.0 * p / (std::f64::consts::PI * self.stuff.ok)).sqrt(), Cut::Pin => p / self.stuff.ok }; self.neat(Way { at: y.at.clone(), held: y.held.clone(), free: y.free.clone(), w: keep.iter().map(|k| (1.5 * size(k.2)).clamp(self.lo, self.hi)).collect(), bars: keep.iter().map(|k| (k.0, k.1)).collect() })
    }
    /// Leaves out joints nothing meets at any more, and turns two struts in line, or a dangling one, into what they really are.
    fn neat(&self, mut y: Way) -> Way {
        loop { let n = y.at.len(); let mut hit = None; for i in self.at.len()..n { let l: Vec<usize> = (0..y.bars.len()).filter(|&k| y.bars[k].0 == i || y.bars[k].1 == i).collect(); let other = |k: usize| if y.bars[k].0 == i { y.bars[k].1 } else { y.bars[k].0 };
                if l.len() == 1 && y.free[i] == Free::Roams { hit = Some((l, None)); break; } if l.len() == 2 && y.free[i] == Free::Roams { let (a, b) = (other(l[0]), other(l[1])); let w = y.w[l[0]].max(y.w[l[1]]); let (p, q) = (flat(y.at[a]), flat(y.at[b])); if self.room.wide(p, q) >= self.lo && self.room.strays(p, q) <= TINY { hit = Some((l, Some((a.min(b), a.max(b), w)))); break; } } }
            let Some((gone, new)) = hit else { break }; let keep = |k: &usize| !gone.contains(k); (y.bars, y.w) = (0..y.bars.len()).filter(keep).map(|k| (y.bars[k], y.w[k])).unzip(); if let Some((a, b, w)) = new { if let Some(k) = y.bars.iter().position(|x| *x == (a, b)) { y.w[k] = y.w[k].max(w); } else { y.bars.push((a, b)); y.w.push(w); } } }
        let used: Vec<bool> = (0..y.at.len()).map(|i| i < self.at.len() || y.bars.iter().any(|b| b.0 == i || b.1 == i)).collect(); let mut to = vec![0; y.at.len()]; let mut c = 0; for i in 0..y.at.len() { to[i] = c; if used[i] { c += 1; } }
        let pick = |i: &usize| used[*i]; Way { at: (0..used.len()).filter(pick).map(|i| y.at[i]).collect(), held: (0..used.len()).filter(pick).map(|i| y.held[i]).collect(), free: (0..used.len()).filter(pick).map(|i| y.free[i]).collect(), bars: y.bars.iter().map(|b| (to[b.0], to[b.1])).collect(), w: y.w }
    }

    // ---- the few, as they really are ----
    fn frame(&self, y: &Way, at: &[V3], w: &[f64]) -> Frame { let (held, bars) = (&y.held, &y.bars);
        let mut on = vec![false; at.len()]; for b in bars { on[b.0] = true; on[b.1] = true; } let mut f = Frame::default(); for (i, p) in at.iter().enumerate() { f.nodes.push(*p); f.fixed.push(if !on[i] { [true; 6] } else if self.cut == Cut::Pin { [held[i][0], held[i][1], true, true, true, true] } else { held[i] }); }
        for (b, w) in bars.iter().zip(w) { let d = at[b.1] - at[b.0]; f.member(b.0, b.1, self.section(*w), V3::Z.cross(d)); } for i in 0..at.len() { if on[i] && y.free[i] == Free::Walks { f.rests.push((i, [GIVE, 0.0, 0.0, 0.0, 0.0, 0.0])); } } f
    }
    fn weighs(&self, at: &[V3], bars: &[(usize, usize)], w: &[f64]) -> (f64, f64) { bars.iter().zip(w).fold((0.0, 0.0), |(kg, m), (b, w)| { let l = (at[b.1] - at[b.0]).norm(); (kg + self.stuff.rho * self.section(*w).a * l, m + l) }) }
    /// How near each limit it is, 1 being all the way: how hard every strut works, how near each is to buckling by itself, how far each place moves, and whether its feet stay put. Nothing if it falls over or a load has nowhere to go.
    fn uses(&self, y: &Way, at: &[V3], w: &[f64], firm: f64) -> Option<[Vec<f64>; 4]> {
        let f = self.frame(y, at, w); if self.cases.iter().any(|c| c.loads.iter().any(|l| !y.bars.iter().any(|b| b.0 == l.0 || b.1 == l.0) && !(0..3).all(|d| y.held[l.0][d]))) { return None; } let s = f.solve().ok()?; let n = y.bars.len(); let (mut hard, mut bow, mut far, mut feet) = (vec![0.0f64; n], vec![0.0f64; n], vec![0.0f64; self.still.len()], vec![]);
        for c in &self.cases { let mut a = f.load(&s, c);
            // The foot that's pressed harder grips harder, so a sideways push is shared out that way. What's left is the feet pushing each other apart.
            let mut lean = 0.0; if self.ground.is_some() { let (h, n) = a.reaction.iter().filter(|r| y.free[r.0] == Free::Walks).fold((0.0, 0.0), |(h, n), r| (h + r.1.x, n + r.1.y.max(0.0))); if n > 0.0 { lean = h / n; let mut c = c.clone(); c.loads.extend(a.reaction.iter().filter(|r| y.free[r.0] == Free::Walks).map(|r| (r.0, v3(lean * r.1.y.max(0.0), 0.0, 0.0), V3::ZERO))); a = f.load(&s, &c); } }
            if a.stress.iter().any(|x| !x.is_finite()) { return None; }
            for i in 0..n { hard[i] = hard[i].max(a.stress[i] / self.stuff.ok); let m = &f.members[i].sec; if self.cut != Cut::Pin && a.axial[i] < 0.0 { let l = (at[y.bars[i].1] - at[y.bars[i].0]).norm(); bow[i] = bow[i].max(-a.axial[i] * self.steady * firm * l * l / (std::f64::consts::PI.powi(2) * m.e * m.iy.min(m.iz))); } }
            for (k, (i, d, most)) in self.still.iter().enumerate() { let u = a.move_[*i]; far[k] = far[k].max((u[0] * d.x + u[1] * d.y + u[2] * d.z).abs() / most); }
            if let Some(g) = &self.ground { let feel = c.loads.iter().map(|l| l.1.norm()).sum::<f64>().max(1e-9); for (i, r, _) in &a.reaction { if y.free[*i] != Free::Walks { continue; } let (n, t) = (r.y, (lean * r.y).abs() + r.x.abs()); feet.push(1.0 - n / (0.2 * feel)); feet.push(1.0 + (t - g.grip * n) / (0.2 * feel)); } } }
        Some([hard, far, bow, feet])
    }
    /// The best widths and places for one set of struts. `firm` makes up for struts that buckle together before any would alone.
    fn fit(&self, y: &Way, rounds: usize, firm: f64, tries: &mut usize) -> Option<(Way, f64)> {
        let nb = y.bars.len(); if nb == 0 { return None; } let walk: Vec<usize> = (0..y.at.len()).filter(|&i| y.free[i] != Free::Stays).collect(); let far = 0.35 * self.span();
        let (mut x, mut lo, mut hi) = (y.w.clone(), vec![self.lo; nb], vec![self.hi; nb]); let mut keys = vec![]; // a free joint has two numbers, a foot has one
        for &i in &walk { let p = flat(y.at[i]); if y.free[i] == Free::Walks { let g = self.ground.unwrap(); keys.push((i, 0)); x.push(p[0]); lo.push((p[0] - far).max(g.from)); hi.push((p[0] + far).min(g.to)); } else { for d in 0..2 { keys.push((i, d)); x.push(p[d]); lo.push(p[d] - far); hi.push(p[d] + far); } } }
        let place = |x: &[f64]| { let mut at = y.at.clone(); for (k, (i, d)) in keys.iter().enumerate() { let v = x[nb + k]; if *d == 0 { at[*i].x = v } else { at[*i].y = v } } at };
        let scale = self.weighs(&y.at, &y.bars, &y.w); let scale = (self.price.kg * scale.0 + self.price.m * scale.1).max(1e-12); let mut n = 0;
        let sums = |x: &[f64]| -> Option<(f64, Vec<f64>)> { n += 1; let at = place(x); let w = &x[..nb]; let (kg, m) = self.weighs(&at, &y.bars, w); let u = self.uses(y, &at, w, firm)?; let mut g: Vec<f64> = u.iter().flatten().map(|v| v - 1.0).collect();
            if !self.room.out.is_empty() { for (b, w) in y.bars.iter().zip(w) { g.push((w - self.room.wide(flat(at[b.0]), flat(at[b.1])).min(4.0 * w)) / (0.5 * (self.lo + self.hi))); } } if !self.room.edge.is_empty() { for &i in &walk { g.push(self.room.beyond(flat(at[i])) / self.span()); } }
            // Struts can't be shorter than they're wide, or it's a lump and not a strut.
            for (b, w) in y.bars.iter().zip(w) { let l = (at[b.1] - at[b.0]).norm(); if b.0 >= self.at.len() || b.1 >= self.at.len() { g.push(if self.cut == Cut::Pin { 0.02 * self.span() / l - 1.0 } else { w / l - 1.0 }); } } Some(((self.price.kg * kg + self.price.m * m) / scale, g)) };
        let b = settle(&x, &lo, &hi, rounds, sums)?; *tries += n; if b.over > 2e-3 { return None; } Some((Way { at: place(&b.x), w: b.x[..nb].to_vec(), ..y.clone() }, b.cost * scale))
    }
    fn bill(&self, y: &Way, run: f64) -> f64 { let mut l: Vec<i64> = y.w.iter().map(|w| (w * 1e5).round() as i64).collect(); l.sort(); l.dedup(); run + self.price.each * y.bars.len() as f64 + self.price.joint * (y.at.len() - self.at.len()) as f64 + if self.sold.is_empty() { 0.0 } else { self.price.sort * l.len() as f64 } }
    /// Takes struts out one at a time for as long as that makes it cheaper.
    fn prune(&self, mut y: Way, mut cost: f64, tries: &mut usize, most: usize) -> (Way, f64) {
        loop { let mut l: Vec<usize> = (0..y.bars.len()).collect(); let len = |k: usize| (y.at[y.bars[k].1] - y.at[y.bars[k].0]).norm(); l.sort_by(|a, b| (y.w[*a] * 1.0 / len(*a).max(1e-9)).total_cmp(&(y.w[*b] / len(*b).max(1e-9)))); let mut done = true;
            for k in l { if *tries > most { return (y, cost); } let mut z = y.clone(); z.bars.remove(k); z.w.remove(k); let z = self.neat(z); if z.bars.is_empty() { continue; } if let Some((z, c)) = self.fit(&z, 14, 1.0, tries) { let c = self.bill(&z, c); if c < cost * (1.0 - 1e-6) { y = z; cost = c; done = false; break; } } }
            if done { return (y, cost); } }
    }
    /// Swaps widths for ones a shop sells: up to the next, then down one at a time wherever it still holds, dearest first.
    fn shop(&self, y: &mut Way, firm: f64) -> bool {
        if self.sold.is_empty() { return true; } let l = &self.sold; let ok = |w: &[f64]| self.uses(y, &y.at, w, firm).is_some_and(|u| u.iter().flatten().all(|v| *v <= 1.0 + 1e-6)); let mut at: Vec<usize> = y.w.iter().map(|w| l.iter().position(|s| *s >= *w - 1e-9).unwrap_or(l.len() - 1)).collect(); let w = |at: &[usize]| at.iter().map(|i| l[*i]).collect::<Vec<_>>();
        for _ in 0..l.len() * at.len() { if ok(&w(&at)) { break; } let Some(u) = self.uses(y, &y.at, &w(&at), firm) else { return false }; let k = (0..at.len()).filter(|&i| at[i] + 1 < l.len()).max_by(|&a, &b| u[0][a].max(u[2][a]).total_cmp(&u[0][b].max(u[2][b]))); let Some(k) = k else { return false }; at[k] += 1; } if !ok(&w(&at)) { return false; }
        let price = |at: &[usize]| { let w = w(at); let (kg, m) = self.weighs(&y.at, &y.bars, &w); self.bill(&Way { w, ..y.clone() }, self.price.kg * kg + self.price.m * m) }; let mut now = price(&at);
        loop { let mut best: Option<(Vec<usize>, f64)> = None; let mut look = |t: Vec<usize>| { let c = price(&t); if c < now - 1e-12 && best.as_ref().map_or(true, |b| c < b.1) && ok(&w(&t)) { best = Some((t, c)); } }; for i in 0..at.len() { if at[i] > 0 { let mut t = at.clone(); t[i] -= 1; look(t); } for j in 0..at.len() { if at[j] != at[i] { let mut t = at.clone(); t[i] = at[j]; look(t); } } } let Some((t, c)) = best else { break }; at = t; now = c; }
        y.w = w(&at); true
    }
    /// The cheapest set of struts that does what's asked, or why there isn't one.
    pub fn best(&self) -> Result<Made, String> {
        if self.at.len() < 2 && self.ground.is_none() { return Err("It needs two places to join.".into()); } if self.cases.iter().all(|c| c.loads.is_empty() && c.felt == V3::ZERO) { return Err("Nothing pushes on it, so there's nothing to work out.".into()); }
        let mut tries = 0; let y = self.web(); let mut starts: Vec<Way> = vec![]; let same = |a: &Way, b: &Way| a.bars == b.bars && a.at.len() == b.at.len() && a.at.iter().zip(&b.at).all(|(p, q)| (*p - *q).norm() < 1e-6);
        for extra in [0.02, 0.1, 0.35, 1.0] { let (pull, _) = self.thin(&y, extra * self.span(), 90); if pull.iter().all(|p| *p == 0.0) { break; } for least in [0.12, 0.03, 0.004] { let z = self.few(&y, &pull, least); if z.bars.len() <= 24 && !starts.iter().any(|s| same(s, &z)) { starts.push(z); } } }
        // And the plain way: every asked place joined straight to every other, with nothing between.
        let n = self.at.len(); if n <= 7 { let bars: Vec<(usize, usize)> = y.bars.iter().copied().filter(|b| b.0 < n && b.1 < n).collect(); if !bars.is_empty() { starts.push(Way { at: self.at.clone(), held: self.held.clone(), free: vec![Free::Stays; n], w: vec![(self.lo * self.hi).sqrt(); bars.len()], bars }); } }
        let mut l: Vec<(Way, f64)> = starts.iter().filter_map(|s| self.fit(s, 25, 1.0, &mut tries).map(|(y, c)| { let c = self.bill(&y, c); (y, c) })).collect(); l.sort_by(|a, b| a.1.total_cmp(&b.1)); if l.is_empty() { return Err(if starts.is_empty() { "No strut fits in the room there is.".into() } else { "No set of struts this size is strong and stiff enough.".into() }); }
        l.truncate(3); let mut l: Vec<(Way, f64)> = l.into_iter().map(|(y, c)| { let most = tries + 40_000; self.prune(y, c, &mut tries, most) }).collect(); l.sort_by(|a, b| a.1.total_cmp(&b.1));
        for (y, _) in l { let mut firm = 1.0; let mut y = y; for _ in 0..5 { let Some((mut z, _)) = self.fit(&y, 60, firm, &mut tries) else { break }; if !self.shop(&mut z, firm) { break; } let f = self.frame(&z, &z.at, &z.w); let Ok(s) = f.solve() else { break }; let times = if self.cut == Cut::Pin { f64::INFINITY } else { self.cases.iter().filter_map(|c| f.buckle(&s, &f.load(&s, c)).map(|b| b.0)).fold(f64::INFINITY, f64::min) };
                if times < self.steady * 0.999 { firm *= (self.steady / times).min(4.0) * 1.02; y = z; continue; }
                let u = self.uses(&z, &z.at, &z.w, 1.0).ok_or("It fell over.")?; let top = |l: &[f64]| l.iter().fold(0.0f64, |a, b| a.max(*b)); let (kg, m) = self.weighs(&z.at, &z.bars, &z.w); let cost = self.bill(&z, self.price.kg * kg + self.price.m * m);
                return Ok(Made { at: z.at, held: z.held, struts: z.bars.iter().zip(&z.w).map(|(b, w)| Strut { a: b.0, b: b.1, w: *w }).collect(), cost, kg, used: [top(&u[0]), top(&u[1]), if times.is_finite() { self.steady / times } else { 0.0 }, top(&u[3])], tries }); } }
        Err("Every set of struts it tried gave way.".into())
    }
    /// The best widths for struts somebody has already chosen, with nothing moved, added or left out.
    pub fn sized(&self, bars: &[(usize, usize)]) -> Result<Made, String> {
        let y = Way { at: self.at.clone(), held: self.held.clone(), free: vec![Free::Stays; self.at.len()], w: vec![(self.lo * self.hi).sqrt(); bars.len()], bars: bars.to_vec() }; let mut tries = 0; let (y, _) = self.fit(&y, 200, 1.0, &mut tries).ok_or("They can't be made strong and stiff enough.")?;
        let u = self.uses(&y, &y.at, &y.w, 1.0).ok_or("It fell over.")?; let top = |l: &[f64]| l.iter().fold(0.0f64, |a, b| a.max(*b)); let (kg, m) = self.weighs(&y.at, &y.bars, &y.w); Ok(Made { cost: self.bill(&y, self.price.kg * kg + self.price.m * m), kg, used: [top(&u[0]), top(&u[1]), top(&u[2]), top(&u[3])], struts: y.bars.iter().zip(&y.w).map(|(b, w)| Strut { a: b.0, b: b.1, w: *w }).collect(), at: y.at, held: y.held, tries })
    }
    /// The lightest web there could be for one load, as length times pull added up. For known answers.
    pub fn lightest(&self) -> f64 { self.thin(&self.web(), 0.0, 400).1 }
}

// ---- what the page calls ----
use crate::abi::{give, list, oops};
struct Read<'a>(&'a [f64]);
impl Read<'_> { fn n(&mut self) -> f64 { let Some((a, b)) = self.0.split_first() else { return f64::NAN }; self.0 = b; *a } fn k(&mut self) -> usize { let n = self.n(); if n.is_finite() && n >= 0.0 { n as usize } else { 0 } } fn v(&mut self) -> V3 { v3(self.n(), self.n(), self.n()) } fn p(&mut self) -> P { [self.n(), self.n()] } fn many<T>(&mut self, mut f: impl FnMut(&mut Self) -> T) -> Vec<T> { let n = self.k().min(self.0.len()); (0..n).map(|_| f(self)).collect() } }
fn flags(k: usize) -> [bool; 6] { std::array::from_fn(|i| k >> i & 1 == 1) }
/// One long list in, metres and pascals: how many places, then x, y and what holds each; the loads; how far places may move; how it's cut; the stuff; the prices; the room; the ground. One list back: cost, weight, how near its four limits it is, tries, every place, every strut.
#[no_mangle] pub extern "C" fn struts_best(p: *const f64, n: usize) -> usize {
    let mut r = Read(list(p, n)); let (at, held): (Vec<V3>, Vec<[bool; 6]>) = r.many(|r| (v3(r.n(), r.n(), 0.0), flags(r.k()))).into_iter().unzip(); let places = at.len();
    let cases = r.many(|r| Case { felt: r.v(), loads: r.many(|r| (r.k(), r.v(), r.v())) }); let still = r.many(|r| (r.k(), r.v(), r.n())); let (kind, t, lo, hi) = (r.k(), r.n(), r.n(), r.n()); let sold = r.many(|r| r.n()); let stuff = Stuff { e: r.n(), g: r.n(), rho: r.n(), ok: r.n() }; let price = Price { kg: r.n(), m: r.n(), each: r.n(), joint: r.n(), sort: r.n() }; let steady = r.n();
    let room = Room { edge: r.many(|r| r.p()), out: r.many(|r| r.many(|r| r.p())), gap: r.n() }; let ground = if r.k() == 1 { Some(Ground { y: r.n(), from: r.n(), to: r.n(), grip: r.n() }) } else { None }; let web = r.n();
    if !web.is_finite() || cases.iter().flat_map(|c| &c.loads).any(|l| l.0 >= places) || still.iter().any(|s| s.0 >= places) { return oops("The list of places, loads and limits stops short.".into()); }
    match (Ask { at, held, cases, still, cut: if kind == 1 { Cut::Rod } else { Cut::Sheet(t) }, lo, hi, sold, stuff, price, steady, room, ground, web }).best() { Err(e) => oops(e), Ok(m) => { let mut o = vec![m.cost, m.kg, m.used[0], m.used[1], m.used[2], m.used[3], m.tries as f64, m.at.len() as f64]; for p in &m.at { o.extend([p.x, p.y]); } o.push(m.struts.len() as f64); for s in &m.struts { o.extend([s.a as f64, s.b as f64, s.w]); } give(o) } }
}
