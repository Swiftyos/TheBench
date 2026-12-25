//! Strength, stiffness, buckling and vibration of anything made of long members: arms, legs, spars, rails, shelves, tubes.
use crate::{hum::Note, math::*, sym::*};

#[derive(Clone, Copy, Debug)]
pub struct Section { pub a: f64, pub iy: f64, pub iz: f64, pub j: f64, /** Twist over this is the shear at its worst spot. */ pub wt: f64, pub cy: f64, pub cz: f64, pub ks: f64, /** Peak shear from a sideways push over its average. */ pub sh: f64, /** Round: two bends at once add up like the sides of a right angle, not end to end. */ pub round: bool, pub e: f64, pub g: f64, pub rho: f64 }
/// How much a stuff gets thinner when it's pulled, from how stiff it is and how stiff to twist. Wood and the like are far softer to twist than any even stuff: for those this can't be told, and counts as nothing.
pub(crate) fn thins(e: f64, g: f64) -> f64 { let v = e / (2.0 * g) - 1.0; if v > 0.0 && v < 0.6 { v.min(0.5) } else { 0.0 } }
/// How evenly a solid rectangle shares a sideways push when it's bent along `h`: 1 would be all the same, 5/6 is the usual figure. This is the one that makes a line swing the way the solid does (Hutchinson, Shear coefficients for Timoshenko beam theory, 2001). A wide flat one curls across as it bends, which makes it stiffer; past some width no figure does that justice, so it stops at 5.
fn slides(b: f64, h: f64, v: f64) -> f64 {
    let (a, w) = (h / 2.0, b / 2.0); if v == 0.0 { return 5.0 / 6.0; } let pi = std::f64::consts::PI; /* Stops at the first term that's too small to change the sum: the ones after it are smaller still. */ let mut late = 0.0; for n in 1..=40 { let n = n as f64; let was = late; late += (1.0 - (n * pi * a / w).tanh()) / n.powi(5); if late == was { break; } } let sum = 16.0 * v * v * w.powi(5) / (1.0 + v) * (a / 90.0 - w / pi.powi(5) * (1.03692775514337 - late));
    let c = 4.0 / 45.0 * a.powi(3) * w * (-12.0 * a * a - 15.0 * v * a * a + 5.0 * v * w * w) + sum; 1.0 / (-(9.0 / (4.0 * a.powi(5) * w) * c + v * (1.0 - w * w / a / a)) / (2.0 * (1.0 + v))).max(0.2)
}
impl Section {
    /// A solid rectangle by the handbook's short sums for how stiff it is to twist and how well it bears twisting (Roark, tables 10.1 and 10.7), and 5/6 for how evenly it shares a sideways push. For twisting they're within half a percent of `bar`. The searches in struts.rs and sticks.rs ask for this at every step. Any other figures, even ones a thousandth away, can lead them somewhere else. What they find is proved with the exact sums, or on cubes.
    pub fn quick(b: f64, h: f64, e: f64, g: f64, rho: f64) -> Section {
        let (s, l) = (b.min(h), b.max(h)); let j = l * s.powi(3) * (1.0 / 3.0 - 0.21 * s / l * (1.0 - (s / l).powi(4) / 12.0)); let r = s / l; let wt = l * s * s / (3.0 * (1.0 + 0.6095 * r + 0.8865 * r * r - 1.8023 * r.powi(3) + 0.91 * r.powi(4)));
        Section { a: b * h, iy: b * h.powi(3) / 12.0, iz: h * b.powi(3) / 12.0, j, wt, cy: b / 2.0, cz: h / 2.0, ks: 5.0 / 6.0, sh: 1.5, round: false, e, g, rho }
    }
    /// Solid rectangle, `b` across local y and `h` along local z. Twisting is Saint-Venant's exact sum (Timoshenko and Goodier, Theory of Elasticity, article 109).
    pub fn bar(b: f64, h: f64, e: f64, g: f64, rho: f64) -> Section {
        let (s, l) = (b.min(h), b.max(h)); let pi = std::f64::consts::PI; let (mut stiff, mut hard) = (31.0 / 32.0 * 1.03692775514337, 0.0); for n in (1..40).step_by(2) { let n = n as f64; let x = n * pi * l / (2.0 * s); let was = (stiff, hard); stiff -= (1.0 - x.tanh()) / n.powi(5); hard += 1.0 / (n * n * x.cosh()); if was == (stiff, hard) { break; } }
        let j = l * s.powi(3) * (1.0 / 3.0 - 64.0 / pi.powi(5) * s / l * stiff); /* The middle of the wide face works hardest. */ let wt = j / (s * (1.0 - 8.0 / (pi * pi) * hard)); Section { a: b * h, iy: b * h.powi(3) / 12.0, iz: h * b.powi(3) / 12.0, j, wt, cy: b / 2.0, cz: h / 2.0, ks: slides(b, h, thins(e, g)), sh: 1.5, round: false, e, g, rho }
    }
    /// Round tube, or a rod when `wall` reaches the middle.
    pub fn tube(d: f64, wall: f64, e: f64, g: f64, rho: f64) -> Section { let di = (d - 2.0 * wall).max(0.0); let pi = std::f64::consts::PI; let i = pi * (d.powi(4) - di.powi(4)) / 64.0; let (v, p, q) = (thins(e, g), d * d, di * di); /* Hutchinson 2001, as for the rectangle. */ let ks = 6.0 * ((p + q) * (1.0 + v)).powi(2) / (7.0 * p * p + 34.0 * p * q + 7.0 * q * q + v * (12.0 * p * p + 48.0 * p * q + 12.0 * q * q) + v * v * (4.0 * p * p + 16.0 * p * q + 4.0 * q * q)); Section { a: pi * (d * d - di * di) / 4.0, iy: i, iz: i, j: 2.0 * i, wt: 4.0 * i / d, cy: d / 2.0, cz: d / 2.0, ks, sh: 4.0 / 3.0 * (d * d + d * di + di * di) / (d * d + di * di), round: true, e, g, rho } }
    /// Rectangular tube with square corners. Along its walls the twist runs as it would in a long flat strip, and each corner adds the same small amount however big the box is: 0.558729, 0.144834 and 0.202912, for walls one thick (the first is 1 - 2 ln 2 / pi). Once the hole is less than two walls wide the corners feel each other, and it's worked out over the whole section (hollow.rs).
    pub fn boxed(b: f64, h: f64, t: f64, e: f64, g: f64, rho: f64) -> Section {
        let (bi, hi) = (b - 2.0 * t, h - 2.0 * t); if bi <= 0.0 || hi <= 0.0 { return Section::bar(b, h, e, g, rho); } let peak = |b: f64, h: f64, bi: f64, hi: f64| { let i = (b * h.powi(3) - bi * hi.powi(3)) / 12.0; (b * h * h - bi * hi * hi) / 8.0 / (i * 2.0 * t) * (b * h - bi * hi) }; let sh = peak(b, h, bi, hi).max(peak(h, b, hi, bi)); let long = 2.0 * (bi + hi);
        let (flow, hole) = (long / t + 4.0 * 0.5587287996947, bi * hi + long * t / 2.0 + 4.0 * 0.14483391 * t * t); let j = if bi.min(hi) < 2.0 * t { crate::hollow::twist(b, h, t) } else { 4.0 * hole * hole / flow + 2.0 * (long * t.powi(3) / 6.0 + 4.0 * 0.20291198 * t.powi(4)) }; /* The outside of a wall works a little harder than its middle. */ let wt = j / (2.0 * hole / flow / t + t); Section { a: b * h - bi * hi, iy: (b * h.powi(3) - bi * hi.powi(3)) / 12.0, iz: (h * b.powi(3) - hi * bi.powi(3)) / 12.0, j, wt, cy: b / 2.0, cz: h / 2.0, ks: 1.0 / crate::hollow::slide(b, h, t, thins(e, g)).max(0.2), sh, round: false, e, g, rho }
    }
    /// `ks` is for bending along local z. Bent the other way, a rectangle shares the push differently: this works that out from its sizes. One that was given a `ks` of its own keeps it both ways. Gives local y's, then local z's.
    pub fn shares(&self) -> (f64, f64) {
        if self.round || !(self.ks > 0.0) || self.cy == self.cz { return (self.ks, self.ks); } let (b, h) = (2.0 * self.cy, 2.0 * self.cz); let v = thins(self.e, self.g); let t = self.wall();
        let of = |b: f64, h: f64| match t { None => slides(b, h, v), Some(t) => 1.0 / crate::hollow::slide(b, h, t, v).max(0.2) }; if (of(b, h) / self.ks - 1.0).abs() < 1e-9 { (of(h, b), self.ks) } else { (self.ks, self.ks) }
    }
    /// How thick its walls are, if it's a rectangular tube.
    pub(crate) fn wall(&self) -> Option<f64> { let (b, h) = (2.0 * self.cy, 2.0 * self.cz); if self.round || self.a > b * h * (1.0 - 1e-9) { None } else { Some((b + h - ((b + h).powi(2) - 4.0 * self.a).max(0.0).sqrt()) / 4.0) } }
    /// What's wrong with it, if anything is.
    fn odd(&self) -> bool { ![self.a, self.iy, self.iz, self.j, self.wt, self.e, self.g].iter().all(|x| *x > 0.0 && x.is_finite()) || !(self.rho >= 0.0 && self.rho.is_finite()) }
}
#[derive(Clone, Debug)]
pub struct Member { pub a: usize, pub b: usize, pub sec: Section, pub up: V3 }
#[derive(Clone, Default)]
pub struct Frame { pub nodes: Vec<V3>, pub members: Vec<Member>, pub fixed: Vec<[bool; 6]>, pub lumps: Vec<(usize, f64, f64)>, /** Places that rest on something that gives a little: N/m each way, then Nm for each radian about each axis. */ pub rests: Vec<(usize, [f64; 6])> }
/// Holds two places together and gives a little: a screw through two sticks, a glued face, a foot on the floor (the floor being a place that's held). It sits at `at`, and arms that don't bend reach it from both places.
/// `turn` has its three ways in its rows. `k` is how hard it resists being moved along each, N/m, then turned about each, Nm for each radian. Nought means it's free that way.
#[derive(Clone, Copy, Debug)]
pub struct Tie { pub a: usize, pub b: usize, pub at: V3, pub turn: M3, pub k: [f64; 6] }
impl Tie {
    /// How far each of its six ways opens for each of the twelve moves of its two places: three along and three about for the first, then the same for the second.
    fn opens(&self, nodes: &[V3]) -> [[f64; 12]; 6] {
        let (ra, rb) = (self.at - nodes[self.a], self.at - nodes[self.b]); let mut g = [[0.0; 12]; 6];
        for (c, w) in [self.turn.0, self.turn.1, self.turn.2].into_iter().enumerate() { let (ta, tb) = (ra.cross(w), rb.cross(w)); for d in 0..3 { g[c][d] = -w.at(d); g[c][3 + d] = -ta.at(d); g[c][6 + d] = w.at(d); g[c][9 + d] = tb.at(d); g[3 + c][3 + d] = -w.at(d); g[3 + c][9 + d] = w.at(d); } }
        g
    }
    fn stiff(&self, nodes: &[V3]) -> K12 { let g = self.opens(nodes); let mut k = [[0.0; 12]; 12]; for (g, s) in g.iter().zip(self.k) { if s > 0.0 { for i in 0..12 { if g[i] != 0.0 { let x = s * g[i]; for j in 0..12 { k[i][j] += x * g[j]; } } } } } k }
    /// What goes through it: the push along each of its ways, then the twist about each, that it passes from the second place to the first.
    pub fn carries(&self, nodes: &[V3], moved: &[[f64; 6]]) -> [f64; 6] { let g = self.opens(nodes); std::array::from_fn(|c| self.k[c] * (0..6).map(|i| g[c][i] * moved[self.a][i] + g[c][6 + i] * moved[self.b][i]).sum::<f64>()) }
}
/// One set of loads: forces and moments on nodes, plus an acceleration felt by all mass.
#[derive(Clone, Default)]
pub struct Case { pub loads: Vec<(usize, V3, V3)>, pub felt: V3 }
#[derive(Clone, Debug, Default)]
pub struct Answer { pub move_: Vec<[f64; 6]>, pub stress: Vec<f64>, pub axial: Vec<f64>, /** Bending in each member, start and end: the pull on its fibres times how far up they are, then how far across. */ pub bend: Vec<[f64; 4]>, pub reaction: Vec<(usize, V3, V3)>, /** What goes through each tie. */ pub tied: Vec<[f64; 6]> }

pub(crate) type K12 = [[f64; 12]; 12];
pub(crate) fn axes(m: &Member, nodes: &[V3]) -> (M3, f64) {
    let d = nodes[m.b] - nodes[m.a]; let l = d.norm(); let x = d * (1.0 / l);
    let z = m.up - x * m.up.dot(x); let z = if z.norm() > 1e-6 { z.unit() } else { x.side() }; (M3(x, z.cross(x), z), l)
}
pub(crate) fn stiff(s: &Section, l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let mut set = |i: usize, j: usize, x: f64| { k[i][j] = x; k[j][i] = x; };
    let ea = s.e * s.a / l; let gj = s.g * s.j / l;
    set(0, 0, ea); set(6, 6, ea); set(0, 6, -ea); set(3, 3, gj); set(9, 9, gj); set(3, 9, -gj);
    let (ky, kz) = s.shares(); for (i, ks, v, t, w, u, f) in [(s.iz, ky, 1, 5, 7, 11, 1.0), (s.iy, kz, 2, 4, 8, 10, -1.0)] {
        let p = if ks > 0.0 { 12.0 * s.e * i / (s.g * s.a * ks * l * l) } else { 0.0 }; let q = s.e * i / (1.0 + p);
        let (a, b, c, d) = (12.0 * q / l.powi(3), f * 6.0 * q / (l * l), (4.0 + p) * q / l, (2.0 - p) * q / l);
        set(v, v, a); set(v, t, b); set(v, w, -a); set(v, u, b); set(t, t, c); set(t, w, -b); set(t, u, d); set(w, w, a); set(w, u, -b); set(u, u, c);
    }
    k
}
/// Extra stiffness from pulling on a member. Pushing on it takes the same amount away, which is what buckling is.
fn string(n: f64, l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let mut set = |i: usize, j: usize, x: f64| { k[i][j] = x; k[j][i] = x; }; let c = n / l;
    for (v, t, w, u, f) in [(1, 5, 7, 11, 1.0), (2, 4, 8, 10, -1.0)] { set(v, v, 1.2 * c); set(v, t, f * 0.1 * l * c); set(v, w, -1.2 * c); set(v, u, f * 0.1 * l * c); set(t, t, 2.0 * l * l / 15.0 * c); set(t, w, f * -0.1 * l * c); set(t, u, -l * l / 30.0 * c); set(w, w, 1.2 * c); set(w, u, f * -0.1 * l * c); set(u, u, 2.0 * l * l / 15.0 * c); }
    k
}
/// How bending softens a member against rolling over sideways, which is how a deep thin beam gives way, and how pushing softens it against twisting.
/// The pull on each fibre does work when the section turns by t while the member curves: U = integral of (Pz t v'' - Py t w'') + N (Iy + Iz) / 2A t'^2.
/// A section as stiff one way as the other has no easier way to go, so bending can't roll it: the root is the usual correction for the curve it already has.
fn roll(s: &Section, n: f64, b: &[f64; 4], l: f64) -> K12 {
    let mut k = [[0.0; 12]; 12]; let (gj, ey, ez) = (s.g * s.j, s.e * s.iy, s.e * s.iz);
    let ease = |strong: f64, weak: f64| ((1.0 - weak / strong).max(0.0) * (1.0 - gj / strong).max(0.0)).sqrt(); let (cz, cy) = (ease(ey, ez), ease(ez, ey));
    for x in [0.5 - 0.5 / 3f64.sqrt(), 0.5 + 0.5 / 3f64.sqrt()] {
        let (pz, py) = ((b[0] + (b[1] - b[0]) * x) * cz, (b[2] + (b[3] - b[2]) * x) * cy); let c = [(-6.0 + 12.0 * x) / l, -4.0 + 6.0 * x, (6.0 - 12.0 * x) / l, -2.0 + 6.0 * x];
        for (t, nt) in [(3, 1.0 - x), (9, x)] { for (m, (v, w)) in [(1, 2), (5, 4), (7, 8), (11, 10)].into_iter().enumerate() { let f = if m % 2 == 1 { -1.0 } else { 1.0 }; let (a, d) = (0.5 * nt * pz * c[m], -0.5 * nt * py * c[m] * f); k[t][v] += a; k[v][t] += a; k[t][w] += d; k[w][t] += d; } }
    }
    let p = n * (s.iy + s.iz) / s.a / l; k[3][3] += p; k[9][9] += p; k[3][9] -= p; k[9][3] -= p; k
}
pub(crate) fn turned(k: &K12, r: M3) -> K12 {
    let t = [[r.0.x, r.0.y, r.0.z], [r.1.x, r.1.y, r.1.z], [r.2.x, r.2.y, r.2.z]]; let mut a = [[0.0; 12]; 12]; let mut o = [[0.0; 12]; 12];
    for i in 0..12 { for b in 0..4 { for j in 0..3 { a[i][b * 3 + j] = (0..3).map(|m| k[i][b * 3 + m] * t[m][j]).sum(); } } }
    for b in 0..4 { for i in 0..3 { for j in 0..12 { o[b * 3 + i][j] = (0..3).map(|m| t[m][i] * a[b * 3 + m][j]).sum(); } } }
    o
}

pub struct Solved { eq: Vec<i32>, start: Vec<usize>, k: Sky, raw: Sky, ties: Vec<Tie> }
impl Frame {
    pub fn node(&mut self, p: V3) -> usize { self.nodes.push(p); self.fixed.push([false; 6]); self.nodes.len() - 1 }
    pub fn member(&mut self, a: usize, b: usize, sec: Section, up: V3) { self.members.push(Member { a, b, sec, up }); }
    /// Splits a straight member into `n` pieces and returns all its nodes, ends included.
    pub fn run(&mut self, a: usize, b: usize, sec: Section, up: V3, n: usize) -> Vec<usize> { let (pa, pb) = (self.nodes[a], self.nodes[b]); let mut out = vec![a]; for i in 1..n { let p = pa + (pb - pa) * (i as f64 / n as f64); let k = self.node(p); out.push(k); } out.push(b); for w in out.windows(2) { self.member(w[0], w[1], sec, up); } out }

    pub(crate) fn number(&self, ties: &[Tie]) -> (Vec<i32>, Vec<usize>) {
        // Neighbours get nearby numbers, so the matrix stays thin.
        let n = self.nodes.len(); let mut near = vec![vec![]; n]; for m in &self.members { near[m.a].push(m.b); near[m.b].push(m.a); } for t in ties { near[t.a].push(t.b); near[t.b].push(t.a); }
        let mut seen = vec![false; n]; let mut order = vec![]; let mut by: Vec<usize> = (0..n).collect(); by.sort_by_key(|&i| near[i].len());
        for s in by { if seen[s] { continue; } seen[s] = true; let mut at = order.len(); order.push(s); while at < order.len() { let i = order[at]; at += 1; let mut l = near[i].clone(); l.sort_by_key(|&j| near[j].len()); for j in l { if !seen[j] { seen[j] = true; order.push(j); } } } }
        order.reverse(); let mut eq = vec![-1; n * 6]; let mut c = 0; for &i in &order { for d in 0..6 { if !self.fixed[i][d] { eq[i * 6 + d] = c; c += 1; } } }
        let mut start: Vec<usize> = (0..c as usize).collect();
        let mut tie = |nodes: &[usize]| { let e: Vec<usize> = nodes.iter().flat_map(|&i| (0..6).map(move |d| i * 6 + d)).filter_map(|k| if eq[k] >= 0 { Some(eq[k] as usize) } else { None }).collect(); if let Some(&lo) = e.iter().min() { for i in e { start[i] = start[i].min(lo); } } };
        for m in &self.members { tie(&[m.a, m.b]); } for t in ties { tie(&[t.a, t.b]); } for i in 0..n { tie(&[i]); }
        (eq, start)
    }
    fn gather(&self, eq: &[i32], start: &[usize], f: impl Fn(usize, &Member, f64) -> K12) -> Sky {
        let mut k = Sky::new(start.to_vec());
        for (i, m) in self.members.iter().enumerate() { let (r, l) = axes(m, &self.nodes); let g = turned(&f(i, m, l), r); let d: Vec<i32> = (0..12).map(|c| eq[if c < 6 { m.a * 6 + c } else { m.b * 6 + c - 6 }]).collect(); for a in 0..12 { for b in 0..=a { if d[a] >= 0 && d[b] >= 0 { k.add(d[a] as usize, d[b] as usize, g[a][b]); } } } }
        k
    }
    pub(crate) fn rest(&self, eq: &[i32], k: &mut Sky, ties: &[Tie]) {
        for (n, s) in &self.rests { for d in 0..6 { let e = eq[n * 6 + d]; if e >= 0 && s[d] > 0.0 { k.add(e as usize, e as usize, s[d]); } } }
        for t in ties { let g = t.stiff(&self.nodes); let d: [i32; 12] = std::array::from_fn(|c| eq[if c < 6 { t.a * 6 + c } else { t.b * 6 + c - 6 }]); for a in 0..12 { for b in 0..=a { if d[a] >= 0 && d[b] >= 0 { k.add(d[a] as usize, d[b] as usize, g[a][b]); } } } }
    }
    fn sound(&self) -> Result<(), String> {
        for m in &self.members { let l = (self.nodes[m.b] - self.nodes[m.a]).norm(); if !(l > 1e-9 && l.is_finite()) { return Err(format!("the member between nodes {} and {} has no length", m.a, m.b)); } if m.sec.odd() { return Err(format!("the member between nodes {} and {} has a size or a material that can't be real", m.a, m.b)); } } Ok(())
    }
    pub fn solve(&self) -> Result<Solved, String> { self.solve_tied(&[]) }
    /// The same with some of its places tied to each other by things that give.
    pub fn solve_tied(&self, ties: &[Tie]) -> Result<Solved, String> {
        self.sound()?; if let Some(t) = ties.iter().find(|t| t.a == t.b || t.a.max(t.b) >= self.nodes.len() || t.k.iter().any(|x| !(*x >= 0.0 && x.is_finite()))) { return Err(format!("the tie between nodes {} and {} can't be real", t.a, t.b)); }
        let (eq, start) = self.number(ties); let mut raw = self.gather(&eq, &start, |_, m, l| stiff(&m.sec, l)); self.rest(&eq, &mut raw, ties); let mut k = raw.clone();
        k.factor().map_err(|i| { let d = eq.iter().position(|&e| e == i as i32).unwrap_or(0); format!("nothing stops node {} from moving", d / 6) })?;
        Ok(Solved { eq, start, k, raw, ties: ties.to_vec() })
    }
    pub fn load(&self, s: &Solved, c: &Case) -> Answer {
        let mut f = vec![0.0; self.nodes.len() * 6];
        for (n, p, m) in &c.loads { for d in 0..3 { f[n * 6 + d] += p.at(d); f[n * 6 + 3 + d] += m.at(d); } }
        let mut ends = vec![[0.0; 12]; self.members.len()];
        if c.felt != V3::ZERO {
            for (i, m) in self.members.iter().enumerate() { let (r, l) = axes(m, &self.nodes); let w = r * c.felt * (m.sec.rho * m.sec.a); let e = &mut ends[i]; // evenly spread load, held at both ends
                for (b, s) in [(0, 1.0), (6, -1.0)] { e[b] = w.x * l / 2.0; e[b + 1] = w.y * l / 2.0; e[b + 2] = w.z * l / 2.0; e[b + 5] = s * w.y * l * l / 12.0; e[b + 4] = -s * w.z * l * l / 12.0; }
                for b in 0..4 { let g = r.inv(v3(e[b * 3], e[b * 3 + 1], e[b * 3 + 2])); let n = if b < 2 { m.a } else { m.b }; for d in 0..3 { f[n * 6 + (b % 2) * 3 + d] += g.at(d); } } }
            for &(n, m, _) in &self.lumps { for d in 0..3 { f[n * 6 + d] += m * c.felt.at(d); } }
        }
        let mut x = vec![0.0; s.k.n]; for (i, &e) in s.eq.iter().enumerate() { if e >= 0 { x[e as usize] = f[i]; } }
        s.k.solve(&mut x);
        let u: Vec<f64> = s.eq.iter().map(|&e| if e >= 0 { x[e as usize] } else { 0.0 }).collect();
        let mut a = Answer { move_: u.chunks(6).map(|c| [c[0], c[1], c[2], c[3], c[4], c[5]]).collect(), ..Default::default() }; let mut back = f.iter().map(|x| -x).collect::<Vec<_>>();
        for (i, m) in self.members.iter().enumerate() {
            let (r, l) = axes(m, &self.nodes); let k = stiff(&m.sec, l); let mut d = [0.0; 12];
            for b in 0..4 { let n = if b < 2 { m.a } else { m.b }; let g = r * V3::from(&u[n * 6 + (b % 2) * 3..]); for c in 0..3 { d[b * 3 + c] = g.at(c); } }
            let raw: Vec<f64> = (0..12).map(|a| (0..12).map(|b| k[a][b] * d[b]).sum::<f64>()).collect(); let q: Vec<f64> = (0..12).map(|a| raw[a] - ends[i][a]).collect();
            for b in 0..4 { let g = r.inv(v3(raw[b * 3], raw[b * 3 + 1], raw[b * 3 + 2])); let n = if b < 2 { m.a } else { m.b }; for d in 0..3 { back[n * 6 + (b % 2) * 3 + d] += g.at(d); } }
            let s = &m.sec; let hard = |n: f64, v: f64, t: f64, my: f64, mz: f64| { let (y, z) = (my.abs() * s.cz / s.iy, mz.abs() * s.cy / s.iz); let bend = n.abs() / s.a + if s.round { y.hypot(z) } else { y + z }; let shear = t.abs() / s.wt + s.sh * v / s.a; (bend * bend, 3.0 * shear * shear) };
            let at = |o: usize| hard(q[o], q[o + 1].hypot(q[o + 2]), q[o + 3], q[o + 4], q[o + 5]);
            // Its own weight bends it most somewhere between its ends.
            let mut worst = 0.0f64; if c.felt != V3::ZERO { let w = r * c.felt * (s.rho * s.a); for i in 1..16 { let x = l * i as f64 / 16.0; let (b, t) = hard(q[0] + w.x * x, (q[1] + w.y * x).hypot(q[2] + w.z * x), q[3], q[4] + x * q[2] + w.z * x * x / 2.0, -q[5] + x * q[1] + w.y * x * x / 2.0); worst = worst.max(b + t); } }
            let ((b0, t0), (b1, t1)) = (at(0), at(6)); a.stress.push((b0 + t0).max(b1 + t1).max(worst).sqrt()); a.axial.push((q[6] - q[0]) / 2.0); a.bend.push([-q[4], q[10], q[5], -q[11]]);
        }
        for t in &s.ties { let (g, q) = (t.opens(&self.nodes), t.carries(&self.nodes, &a.move_)); for (g, q) in g.iter().zip(q) { for d in 0..6 { back[t.a * 6 + d] += g[d] * q; back[t.b * 6 + d] += g[6 + d] * q; } } a.tied.push(q); }
        for n in 0..self.nodes.len() { if self.fixed[n].iter().any(|x| *x) || self.rests.iter().any(|r| r.0 == n) { a.reaction.push((n, V3::from(&back[n * 6..]), V3::from(&back[n * 6 + 3..]))); } }
        a
    }
    /// Natural frequencies in Hz with their shapes, and how far out each may be. Works for things that fly too: moving without bending is left out. The sums are in hum.rs, and are the same however many pieces a member comes in.
    pub fn ring(&self, want: usize) -> Result<Vec<Note>, String> { self.ring_tied(&[], want) }
    /// The same with some of its places tied to each other by things that give.
    pub fn ring_tied(&self, ties: &[Tie], want: usize) -> Result<Vec<Note>, String> { self.sound()?; crate::hum::ring(self, ties, want) }
    /// How many times over this load could grow before something buckles or rolls over sideways. None if it could grow a million times.
    pub fn buckle(&self, s: &Solved, a: &Answer) -> Option<(f64, Vec<[f64; 6]>)> {
        let g = self.gather(&s.eq, &s.start, |i, m, l| { let (mut k, r) = (string(-a.axial[i], l), roll(&m.sec, a.axial[i], &a.bend[i], l)); for x in 0..12 { for y in 0..12 { k[x][y] -= r[x][y]; } } k });
        // Every way it could give way below some load shows up as one minus sign when the softened stiffness is factored, so counting them can't miss any.
        let safe = |x: f64| s.raw.plus(&g, -x).minus() == 0; let near = |at: f64| { let k = s.raw.plus(&g, -at); let mut f = k.clone(); f.factor().ok()?; modes(s.k.n, 1, |x| f.solve(x), |x| k.mul(x), |x| g.mul(x)).into_iter().next().map(|(l, x)| (at + l, x)) };
        const MOST: f64 = 1e6; let quick = modes(s.k.n, 1, |x| s.k.solve(x), |x| s.raw.mul(x), |x| g.mul(x)).into_iter().next().filter(|(l, _)| *l > 0.0 && l.is_finite());
        let (l, x) = match quick { Some((l, x)) if safe(l * (1.0 - 1e-4)) => (l, x), _ => {
            if safe(MOST) { return None; } let (mut lo, mut hi) = (0.0, MOST); let mut at = 1.0; for _ in 0..200 { if safe(at) { lo = at; at *= 8.0; if at >= hi { break; } } else { hi = at; if lo > 0.0 { break; } at /= 8.0; } }
            while hi > lo * 1.002 { let m = if lo > 0.0 { (lo * hi).sqrt() } else { hi / 2.0 }; if hi < 1e-12 { break; } if safe(m) { lo = m } else { hi = m } }
            near(lo * 0.999).filter(|(l, _)| *l <= hi * 1.01).unwrap_or((lo, vec![0.0; s.k.n])) } };
        if l > MOST { return None; }
        let big = x.iter().fold(0.0f64, |m, a| m.max(a.abs())).max(1e-300); Some((l, (0..self.nodes.len()).map(|n| { let mut o = [0.0; 6]; for d in 0..6 { let e = s.eq[n * 6 + d]; if e >= 0 { o[d] = x[e as usize] / big; } } o }).collect()))
    }
    pub fn weight(&self) -> f64 { self.members.iter().map(|m| m.sec.rho * m.sec.a * (self.nodes[m.a] - self.nodes[m.b]).norm()).sum::<f64>() + self.lumps.iter().map(|l| l.1).sum::<f64>() }
}
