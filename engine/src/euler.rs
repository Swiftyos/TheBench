//! Air as a gas with no stickiness (the Euler equations), blowing steadily round wings and bodies, from slow flight to past the speed of sound.
//! The air is a block of boxes, small near the aircraft and growing away from it. A wing is a sheet of closed box faces, and the air next to one is made to follow the wing's real slope there: its thickness, camber, twist and flaps.
//! So bending a wing or moving a flap only changes slopes, and the boxes never move. Bodies are blocks of closed boxes with the real slope of their skin.
//! Fluxes are Jameson's: central, with a little smoothing that wakes up at shocks. Steps are Yoon and Jameson's sweeps (LU-SGS), which let every box take a huge step.
//! x is ahead, y is left, z is up, and the air comes from ahead. Lengths are metres. Inside, density, speed of sound and gamma times pressure are all 1 far away.
use crate::math::*;
const GA: f32 = 1.4; const G1: f32 = GA - 1.0;
/// How strongly shocks and small wiggles are smoothed.
const K2: f32 = 0.7; const K4: f32 = 1.0 / 50.0;

/// One half of a wing, a tailplane or a fin.
#[derive(Clone, Debug)]
pub struct Sheet { /** Front edge at the root and at the tip. */ pub a: V3, pub b: V3, pub chord: [f64; 2], /** Nose up, radians. */ pub twist: [f64; 2], pub thick: [f64; 2], pub camber: f64, /** From, to (shares of the span), share of the chord, which control, and which way. */ pub flap: Option<(f64, f64, f64, usize, f64)>, /** Across the span, square to the wind. */ pub up: V3, /** Extra nose up for each strip. */ pub bend: Vec<f64>, /** A section shaped for speed: fattest further back, and a camber that spreads its lift evenly, so shocks come later and weaker. */ pub swift: bool }
impl Sheet {
    /// Height of the middle line. The usual one is NACA's four-digit kind. The one for speed is their a = 1 line, scaled to rise just as high.
    fn camber_at(&self, x: f64) -> f64 { let c = self.camber; if self.swift { let l = |v: f64| if v > 1e-9 { v * v.ln() } else { 0.0 }; -c * (l(1.0 - x) + l(x)) / std::f64::consts::LN_2 } else if x < 0.4 { c / 0.16 * (0.8 * x - x * x) } else { c / 0.36 * (0.2 + 0.8 * x - x * x) } }
    /// Half its thickness. The one for speed is NACA's 64 change to the four-digit shape: fattest at 40% instead of 30%, a cubic behind that and the same round nose in front.
    fn half(&self, f: f64, x: f64) -> f64 {
        let t = self.thick[0] + (self.thick[1] - self.thick[0]) * f; if !self.swift { return 5.0 * t * (0.2969 * x.sqrt() - 0.126 * x - 0.3516 * x * x + 0.2843 * x.powi(3) - 0.1036 * x.powi(4)); }
        let (m, d1, a0) = (0.4f64, 0.315, 0.296904); let b = 1.0 - m; let d2 = (0.294 - 2.0 * b * d1) / (b * b); let d3 = (b * d1 - 0.196) / (b * b * b); if x > m { let u = 1.0 - x; return 5.0 * t * (0.002 + d1 * u + d2 * u * u + d3 * u * u * u) * if u < 0.0 { 0.0 } else { 1.0 }; }
        let bend = 2.0 * d2 + 6.0 * d3 * b; let a3 = { let (p, q, r) = (0.1 - a0 * m.sqrt(), -0.5 * a0 / m.sqrt(), bend + 0.25 * a0 / m.powf(1.5)); /* a1 m + a2 m² + a3 m³ = p, a1 + 2 a2 m + 3 a3 m² = q, 2 a2 + 6 a3 m = r */ (p / m - q + 0.5 * r * m) / (m * m) }; let a2 = 0.5 * (bend + 0.25 * a0 / m.powf(1.5)) - 3.0 * a3 * m; let a1 = -0.5 * a0 / m.sqrt() - 2.0 * a2 * m - 3.0 * a3 * m * m; 5.0 * t * (a0 * x.sqrt() + a1 * x + a2 * x * x + a3 * x * x * x)
    }
    pub fn chord_at(&self, f: f64) -> f64 { self.chord[0] + (self.chord[1] - self.chord[0]) * f }
    /// How fast the top and the bottom rise on the way back, averaged between two places along the chord.
    fn slopes(&self, f: f64, x0: f64, x1: f64, ctrl: &[f64; 4]) -> (f64, f64) {
        let d = (x1 - x0).max(1e-9); let line = (self.camber_at(x1) - self.camber_at(x0)) / d; let fat = (self.half(f, x1) - self.half(f, x0)) / d; let n = self.bend.len(); let extra = if n == 0 { 0.0 } else { let s = (f * n as f64 - 0.5).clamp(0.0, n as f64 - 1.0); let i = (s as usize).min(n.saturating_sub(2)); if n == 1 { self.bend[0] } else { self.bend[i] + (self.bend[i + 1] - self.bend[i]) * (s - i as f64) } };
        let mut lean = (self.twist[0] + (self.twist[1] - self.twist[0]) * f + extra).tan(); if let Some((from, to, share, ch, way)) = self.flap { if f >= from && f <= to { let hinge = 1.0 - share; let on = ((x1 - hinge) / d).clamp(0.0, 1.0); lean += on * (ctrl[ch.min(3)] * way).tan(); } }
        (line + fat - lean, line - fat - lean)
    }
}
/// A round or square-ish body: [x, width, height, how high its middle is, how square] at each ring, front to back or back to front, `y` to one side.
#[derive(Clone, Debug)]
pub struct Hull { pub y: f64, pub rings: Vec<[f64; 5]> }
impl Hull {
    /// Below 1 inside, above 1 outside.
    fn deep(&self, p: V3) -> f64 {
        let r = &self.rings; let (lo, hi) = (r[0][0].min(r[r.len() - 1][0]), r[0][0].max(r[r.len() - 1][0])); if p.x < lo || p.x > hi { return 9.0; }
        for w in r.windows(2) { let (a, b) = (&w[0], &w[1]); let (x0, x1) = (a[0].min(b[0]), a[0].max(b[0])); if p.x < x0 || p.x > x1 { continue; } let f = if (b[0] - a[0]).abs() < 1e-12 { 0.0 } else { (p.x - a[0]) / (b[0] - a[0]) }; let m = |k: usize| a[k] + (b[k] - a[k]) * f; let n = m(4); return ((2.0 * (p.y - self.y).abs() / m(1).max(1e-9)).powf(n) + (2.0 * (p.z - m(3)).abs() / m(2).max(1e-9)).powf(n)).powf(1.0 / n); } 9.0
    }
    fn normal(&self, p: V3, h: f64) -> V3 {
        let r = &self.rings; let (lo, hi) = (r[0][0].min(r[r.len() - 1][0]), r[0][0].max(r[r.len() - 1][0])); let x = p.x.clamp(lo + h * 0.51, hi - h * 0.51); let at = |q: V3| self.deep(q).min(4.0); let (mut n, p) = (V3::ZERO, v3(x, p.y, p.z)); for k in 0..3 { let e = V3::axis(k) * (h * 0.5); let d = at(p + e) - at(p - e); if k == 0 { n.x = d } else if k == 1 { n.y = d } else { n.z = d } } n.unit()
    }
}
/// A propeller or rotor as a disc that pushes the air. `push` is thrust over the disc's area and the wind's pressure.
#[derive(Clone, Debug)]
pub struct Disc { pub at: V3, pub axis: V3, pub r: f64, pub push: f64 }
/// A closed box face. `lo` is the box on its low side and `hi` the one on its high side.
#[derive(Clone, Debug)]
struct Wall { lo: u32, hi: u32, d: u8, cover: f32, live: [bool; 2], n: [[f32; 3]; 2], /** Moves with the aircraft as it turns. */ v: [f32; 3], sheet: i32, /** From and to along the span, shares. */ span: [f32; 2], f: f32, xi: [f32; 2], area: f32, at: V3, /** Slopes of the side facing `lo` and the one facing `hi`. */ lean: [f32; 2] }
pub struct Euler {
    pub n: [usize; 3], sx: usize, sxy: usize, pub faces: [Vec<f64>; 3], pub mid: [Vec<f64>; 3], h: [Vec<f32>; 3], q: [Vec<f32>; 5], r: [Vec<f32>; 5], dq: [Vec<f32>; 5], p: Vec<f32>, a: Vec<f32>, /** How open each box's high face is, for each direction. */ open: [Vec<f32>; 3], pub solid: Vec<bool>, /** Extra smoothing for boxes that touch a staircase. */ rough: Vec<f32>, walls: Vec<Wall>, pub sheets: Vec<Sheet>, pub hulls: Vec<Hull>, pub discs: Vec<Disc>, push: Vec<(u32, [f32; 3])>,
    pub mach: f64, pub alpha: f64, pub beta: f64, /** Turning about x, y and z, radians for each metre flown, about `about`. */ pub spin: V3, pub about: V3, pub ctrl: [f64; 4], /** Only the left half, with a mirror at y = 0. One box wide means a flat slice, with a mirror on both sides. */ pub half: bool, pub steps: usize, pub cfl: f32, pub top: f32, pub hold: f32, /** How much is still changing, against the first step. */ pub left: f64, first: f64, /** How much of what a body took in it has to hand back, against what its slopes say. */ give: f32,
}
#[inline(always)] fn press(r: f32, u: f32, v: f32, w: f32, e: f32) -> f32 { G1 * (e - 0.5 * (u * u + v * v + w * w) / r) }
/// The same for boxes that touch a body, which is only a staircase to them.
const ROUGH: f32 = 0.25;
const GH: usize = 2;
impl Euler {
    /// `faces` are the edges of the boxes along x, y and z, smallest first.
    pub fn new(faces: [Vec<f64>; 3], mach: f64, half: bool, sheets: Vec<Sheet>, hulls: Vec<Hull>, discs: Vec<Disc>) -> Euler {
        let n = [faces[0].len() - 1, faces[1].len() - 1, faces[2].len() - 1]; let sx = n[0] + 2 * GH; let sxy = sx * (n[1] + 2 * GH); let all = sxy * (n[2] + 2 * GH); let mid = [0, 1, 2].map(|d| faces[d].windows(2).map(|w| 0.5 * (w[0] + w[1])).collect::<Vec<f64>>());
        let h = [0, 1, 2].map(|d| { let w: Vec<f32> = faces[d].windows(2).map(|w| (w[1] - w[0]) as f32).collect(); let mut o = vec![w[0]; GH]; o.extend(&w); o.extend(vec![w[w.len() - 1]; GH]); o });
        let z = || vec![0.0f32; all]; let five = || std::array::from_fn(|_| z());
        let mut e = Euler { n, sx, sxy, faces, mid, h, q: five(), r: five(), dq: five(), p: z(), a: z(), open: std::array::from_fn(|_| vec![1.0; all]), solid: vec![false; all], rough: vec![0.0; all], walls: vec![], sheets, hulls, discs, push: vec![], mach, alpha: 0.0, beta: 0.0, spin: V3::ZERO, about: V3::ZERO, ctrl: [0.0; 4], half, steps: 0, cfl: 0.0, top: 150.0, hold: 1.12, left: 1.0, first: 0.0, give: 1.0 };
        e.cut(); e.calm(); e
    }
    #[inline] fn at(&self, i: usize, j: usize, k: usize) -> usize { i + GH + self.sx * (j + GH) + self.sxy * (k + GH) }
    fn stride(&self, d: usize) -> usize { [1, self.sx, self.sxy][d] }
    /// The wind far away: density 1, speed of sound 1.
    pub fn far(&self) -> [f64; 5] { let (sa, ca) = self.alpha.sin_cos(); let (sb, cb) = self.beta.sin_cos(); let m = self.mach; [1.0, -m * ca * cb, -m * sb, m * sa * cb, 1.0 / (GA as f64 * G1 as f64) + 0.5 * m * m] }
    /// Fills everywhere with the undisturbed wind.
    pub fn calm(&mut self) { let f = self.far(); for k in 0..5 { self.q[k].fill(f[k] as f32); } self.steps = 0; self.first = 0.0; self.cfl = 0.0; }
    /// Finds which boxes are inside a body and which faces a wing or a skin closes.
    fn cut(&mut self) {
        let n = self.n; let mut skin: Vec<Wall> = vec![];
        for k in 0..n[2] { for j in 0..n[1] { for i in 0..n[0] { let p = v3(self.mid[0][i], self.mid[1][j], self.mid[2][k]); if self.hulls.iter().any(|h| h.deep(p) < 1.0) { let c = self.at(i, j, k); self.solid[c] = true; } } } }
        for d in 0..3 { let s = self.stride(d); for k in 0..n[2] { for j in 0..n[1] { for i in 0..n[0] {
            let ix = [i, j, k]; if ix[d] + 1 >= n[d] { continue; } let c = self.at(i, j, k); let (a, b) = (self.solid[c], self.solid[c + s]); if a == b { if a { self.open[d][c] = 0.0; } continue; }
            let mut p = v3(self.mid[0][i], self.mid[1][j], self.mid[2][k]); let f = self.faces[d][ix[d] + 1]; match d { 0 => p.x = f, 1 => p.y = f, _ => p.z = f } let area: f64 = (0..3).filter(|&o| o != d).map(|o| self.h[o][ix[o] + GH] as f64).product(); let size = (0..3).map(|o| self.h[o][ix[o] + GH] as f64).fold(1e9, f64::min).max(self.h[d][ix[d] + GH] as f64);
            let hull = self.hulls.iter().min_by(|x, y| (x.deep(p) - 1.0).abs().partial_cmp(&(y.deep(p) - 1.0).abs()).unwrap()).unwrap(); let m = hull.normal(p, size); let nn = [m.x as f32, m.y as f32, m.z as f32]; self.open[d][c] = 0.0;
            skin.push(Wall { lo: c as u32, hi: (c + s) as u32, d: d as u8, cover: 1.0, live: [!a, !b], n: [nn, nn], v: [0.0; 3], sheet: -1, span: [0.0; 2], f: 0.0, xi: [0.0; 2], area: area as f32, at: p, lean: [0.0; 2] });
        } } } }
        // A sheet runs along x, so where it crosses the boxes is worked out once in the y-z plane and then holds all the way along its chord.
        for (id, s) in self.sheets.clone().iter().enumerate() { /* A sloping sheet that runs exactly through the middles of boxes would be cut one side of them going up and the other going across, and air would leak through the steps. Lifted by next to nothing, it never does. */ let hair = 1e-7 * s.chord[0].max(s.chord[1]); for d in [2usize, 1] { let o = 3 - d; /* the other way across */ let (a, b) = ([s.a.y, s.a.z + hair], [s.b.y, s.b.z + hair]); let (ao, bo, ad, bd) = (a[o - 1], b[o - 1], a[d - 1], b[d - 1]); if (bo - ao).abs() < 1e-9 { continue; }
            for m in 0..n[o] { let (f0, f1) = ((self.faces[o][m] - ao) / (bo - ao), (self.faces[o][m + 1] - ao) / (bo - ao)); let (f0, f1) = (f0.min(f1), f0.max(f1)); let (g0, g1) = (f0.max(0.0), f1.min(1.0)); if g1 <= g0 + 1e-9 { continue; } let part = (g1 - g0) / (f1 - f0); let f = 0.5 * (g0 + g1); /* Judged at the middle of the box where the sheet gets that far, so that both cuts put a box on the same side of it. */ let place = ad + (bd - ad) * (0.5 * (f0 + f1)).clamp(g0, g1); let Some(l) = (0..n[d] - 1).find(|&l| self.mid[d][l] <= place && self.mid[d][l + 1] > place) else { continue };
                let (front, c) = (s.a.x + (s.b.x - s.a.x) * f, s.chord_at(f)); for i in 0..n[0] { let (x0, x1) = (self.faces[0][i].max(front - c), self.faces[0][i + 1].min(front)); if x1 <= x0 { continue; } let cover = part * (x1 - x0) / (self.faces[0][i + 1] - self.faces[0][i]); if cover < 0.02 { continue; }
                    let (j, k) = if d == 2 { (m, l) } else { (l, m) }; let cell = self.at(i, j, k); let st = self.stride(d); let live = [!self.solid[cell], !self.solid[cell + st]]; if !live[0] && !live[1] { continue; } if live[0] != live[1] || self.open[d][cell] < 1.0 { continue; } self.open[d][cell] = (1.0 - cover) as f32;
                    let mut p = v3(0.5 * (x0 + x1), self.mid[1][j], self.mid[2][k]); if d == 2 { p.z = self.faces[2][k + 1] } else { p.y = self.faces[1][j + 1] }
                    skin.push(Wall { lo: cell as u32, hi: (cell + st) as u32, d: d as u8, cover: cover as f32, live, n: [[0.0; 3]; 2], v: [0.0; 3], sheet: id as i32, span: [g0 as f32, g1 as f32], f: f as f32, xi: [((front - x1) / c) as f32, ((front - x0) / c) as f32], area: ((self.faces[0][i + 1] - self.faces[0][i]) * (self.faces[o][m + 1] - self.faces[o][m]) * cover) as f32, at: p, lean: [0.0; 2] }); } } } }
        // Discs push the boxes they pass through, shared by how close each is.
        let mut push = vec![]; for q in &self.discs { let ax = q.axis.unit(); let area = std::f64::consts::PI * q.r * q.r; let mut near: Vec<(usize, f64)> = vec![]; let mut sum = 0.0; for k in 0..n[2] { for j in 0..n[1] { for i in 0..n[0] { let p = v3(self.mid[0][i], self.mid[1][j], self.mid[2][k]) - q.at; let w = (self.h[0][i + GH] as f64 * ax.x.abs()).max(self.h[1][j + GH] as f64 * ax.y.abs()).max(self.h[2][k + GH] as f64 * ax.z.abs()) * 1.3; let along = p.dot(ax); let out = (p - ax * along).norm(); if along.abs() < w && out < q.r * 1.02 { let c = self.at(i, j, k); if self.solid[c] { continue; } let vol = self.h[0][i + GH] as f64 * self.h[1][j + GH] as f64 * self.h[2][k + GH] as f64; let g = 1.0 - along.abs() / w; near.push((c, g)); sum += g * vol; } } } }
            let whole = if self.half && q.at.y.abs() < 1e-6 { 0.5 } else { 1.0 }; if sum > 0.0 { let total = q.push * area * whole / sum; for (c, g) in near { let f = ax * (-total * g); push.push((c as u32, [f.x as f32, f.y as f32, f.z as f32])); } } }
        self.push = push; // The boxes right in the crease of two sheets, and those round them, get the same smoothing as those beside a body. A wall takes in more air the lower the pressure beside it, and with walls nearly all round nothing else would stop that running away.
        for w in &skin { if w.sheet < 0 { continue; } for (side, c) in [w.lo as usize, w.hi as usize].into_iter().enumerate() { if w.live[side] && self.pinched(c) { for o in [c, c - 1, c + 1, c - self.sx, c + self.sx, c - self.sxy, c + self.sxy] { self.rough[o] = ROUGH; } } } }
        // A box in the corner where two different sheets meet, such as a wing and the upright plate at its tip, has the same trouble: air rushing round the corner lowers the pressure, and that brings in more. Only the box in the corner needs smoothing. A wing that just bends up a little part way along has no corner there.
        let corner = |a: i32, b: i32| a != b && self.sheets[a as usize].up.unit().dot(self.sheets[b as usize].up.unit()).abs() < 0.94; let mut beside = vec![[-1i32; 3]; self.solid.len()]; for w in &skin { if w.sheet < 0 { continue; } for (side, c) in [w.lo as usize, w.hi as usize].into_iter().enumerate() { if !w.live[side] { continue; } let b = &mut beside[c]; let d = w.d as usize; if (1..3).any(|o| o != d && b[o] >= 0 && corner(b[o], w.sheet)) { self.rough[c] = ROUGH; } b[d] = w.sheet; } }
        for w in &skin { let blunt = w.sheet < 0 || self.sheets[w.sheet as usize].thick[0] > 0.17; if blunt { for (side, c) in [w.lo, w.hi].into_iter().enumerate() { if w.live[side] { self.rough[c as usize] = ROUGH; } } } } self.walls = skin; self.lean();
    }
    /// Whether a box sits right in the crease where two sheets meet: shut above or below, with at most two boxes from wall to wall across it, or the same turned on its side. The middle of a half model is a mirror, so what's beside it counts twice.
    fn pinched(&self, c: usize) -> bool {
        let shut = |d: usize, lo: usize| self.open[d][lo] < 0.5; let ix = [0, (c / self.sx) % (self.sxy / self.sx) - GH, c / self.sxy - GH];
        let gap = |d: usize| { let s = self.stride(d); if self.n[d] == 1 { return 9; } let (mut up, mut down, mut mirror) = (0, 0, false); while up < 3 && ix[d] + up + 1 < self.n[d] && !shut(d, c + up * s) { up += 1; } while down < 3 { if down == ix[d] { mirror = d == 1 && self.half; break; } if shut(d, c - (down + 1) * s) { break; } down += 1; } (up + down + 1) * if mirror { 2 } else { 1 } };
        let ends = |d: usize| shut(d, c) || shut(d, c - self.stride(d)); (gap(1) <= 2 && ends(2)) || (gap(2) <= 2 && ends(1))
    }
    /// Sets the slope of every sheet face again, after a control moved, the wing bent or the aircraft started to turn.
    pub fn lean(&mut self) {
        for w in &mut self.walls { let t = self.spin.cross(w.at - self.about) * self.mach; w.v = [t.x as f32, t.y as f32, t.z as f32]; if w.sheet < 0 { continue; } let s = &self.sheets[w.sheet as usize]; let (top, under) = s.slopes(w.f as f64, w.xi[0] as f64, w.xi[1] as f64, &self.ctrl); let up_hi = s.up.at(w.d as usize) > 0.0; let a = v3(top, 0.0, 0.0) + s.up; let b = -(v3(under, 0.0, 0.0) + s.up); let (a, b) = (a.unit(), b.unit()); let f = |v: V3| [v.x as f32, v.y as f32, v.z as f32]; if up_hi { w.n = [f(b), f(a)]; w.lean = [under as f32, top as f32]; } else { w.n = [f(a), f(b)]; w.lean = [top as f32, under as f32]; } }
    }
    /// Air at the edges: what leaves takes its own state with it, and what comes in is the wind.
    fn edges(&mut self) {
        let n = self.n; let far = self.far().map(|x| x as f32); let half = self.half; let pf = 1.0 / GA;
        for d in 0..3 { let s = self.stride(d); let (o1, o2) = ([1, 0, 0][d], [2, 2, 1][d]); for side in 0..2 { for b in 0..n[o2] { for a in 0..n[o1] {
            let mut ix = [0; 3]; ix[o1] = a; ix[o2] = b; ix[d] = if side == 0 { 0 } else { n[d] - 1 }; let c = self.at(ix[0], ix[1], ix[2]); let ghost = |g: usize| if side == 0 { c - g * s } else { c + g * s };
            if d == 1 && half && (side == 0 || n[1] == 1) { for g in 1..=GH { let from = if side == 0 { c + ((g - 1) * s).min((n[1] - 1) * s) } else { c }; let to = ghost(g); for k in 0..5 { self.q[k][to] = if k == 2 { -self.q[k][from] } else { self.q[k][from] }; } } continue; }
            let out = if side == 0 { -1.0f32 } else { 1.0 }; let r = self.q[0][c]; let v = [self.q[1][c] / r, self.q[2][c] / r, self.q[3][c] / r]; let p = press(r, self.q[1][c], self.q[2][c], self.q[3][c], self.q[4][c]).max(1e-4); let ci = (GA * p / r).sqrt(); let (vi, vf) = (v[d] * out, far[1 + d] * out);
            let state: [f32; 5] = if vi > ci { [r, self.q[1][c], self.q[2][c], self.q[3][c], self.q[4][c]] } else if -vf > 1.0 { far } else { let rp = vi + 2.0 * ci / G1; let rm = vf - 2.0 / G1; let vb = 0.5 * (rp + rm); let cb = 0.25 * G1 * (rp - rm); let (sb, from) = if vb > 0.0 { (p / r.powf(GA), v) } else { (pf, [far[1], far[2], far[3]]) }; let rb = (cb * cb / (GA * sb)).powf(1.0 / G1); let pb = rb * cb * cb / GA; let mut u = from; u[d] = vb * out; [rb, rb * u[0], rb * u[1], rb * u[2], pb / G1 + 0.5 * rb * (u[0] * u[0] + u[1] * u[1] + u[2] * u[2])] };
            for g in 1..=GH { let to = ghost(g); for k in 0..5 { self.q[k][to] = state[k]; } }
        } } } }
    }
    fn feel(&mut self) { let (q0, q1, q2, q3, q4) = (&self.q[0][..], &self.q[1][..], &self.q[2][..], &self.q[3][..], &self.q[4][..]); let m = q0.len(); let (p, a) = (&mut self.p[..m], &mut self.a[..m]); let (q1, q2, q3, q4) = (&q1[..m], &q2[..m], &q3[..m], &q4[..m]); for c in 0..m { let r = 1.0 / q0[c]; let v = (G1 * (q4[c] - 0.5 * (q1[c] * q1[c] + q2[c] * q2[c] + q3[c] * q3[c]) * r)).max(1e-5); p[c] = v; a[c] = (GA * v * r).sqrt(); } }
    /// What flows out of every box, less what flows in.
    fn flows(&mut self) {
        for r in &mut self.r { r.fill(0.0); } let n = self.n; let mut f: [Vec<f32>; 5] = std::array::from_fn(|_| vec![0.0; n[0] + 1]);
        for d in 0..3 { let s = self.stride(d); let (rows, cols) = match d { 0 => (n[2], n[1]), 1 => (n[2], n[1] + 1), _ => (n[2] + 1, n[1]) }; let len = if d == 0 { n[0] + 1 } else { n[0] };
            for k in 0..rows { for j in 0..cols {
                let own = self.at(0, j, k); let lo = own - s; self.across(d, lo, s, len, &mut f);
                if d == 0 { let h = &self.h[0][GH..]; for e in 0..5 { let (r, f) = (&mut self.r[e][own..own + n[0]], &f[e][..n[0] + 1]); for i in 0..n[0] { r[i] += (f[i + 1] - f[i]) / h[i]; } } }
                else { let at = if d == 1 { j } else { k }; let last = at == n[d]; if at > 0 { let k = 1.0 / self.h[d][GH + at - 1]; for e in 0..5 { let (r, f) = (&mut self.r[e][lo..lo + n[0]], &f[e][..n[0]]); for i in 0..n[0] { r[i] += f[i] * k; } } } if !last { let k = 1.0 / self.h[d][GH + at]; for e in 0..5 { let (r, f) = (&mut self.r[e][own..own + n[0]], &f[e][..n[0]]); for i in 0..n[0] { r[i] -= f[i] * k; } } } }
            } } }
        self.lean_on();
        for (c, f) in &self.push { let c = *c as usize; let q = 0.5 * (self.mach * self.mach) as f32; let r = 1.0 / self.q[0][c]; let mut work = 0.0; for k in 0..3 { let v = f[k] * q; self.r[1 + k][c] -= v; work += v * self.q[1 + k][c] * r; } self.r[4][c] -= work; }
    }
    /// The flow through a row of faces, each between box `lo + i` and the one `s` further on.
    #[inline(never)] fn across(&self, d: usize, lo: usize, s: usize, len: usize, f: &mut [Vec<f32>; 5]) {
        // Safe: there are two spare boxes on every side, so nothing here reads past the ends.
        unsafe {
            let q: [*const f32; 5] = std::array::from_fn(|k| self.q[k].as_ptr().add(lo)); let (p, a, o) = (self.p.as_ptr().add(lo), self.a.as_ptr().add(lo), self.open[d].as_ptr().add(lo)); let qn = q[1 + d]; let ro = self.rough.as_ptr().add(lo); let s = s as isize; /* Slow air moves far slower than sound does, and smoothing it at the speed of sound would smear it. */ let calm = (self.mach as f32 / 0.6).clamp(0.2, 1.0); let out: [*mut f32; 5] = std::array::from_fn(|k| f[k].as_mut_ptr());
            for i in 0..len as isize {
                let (l, r, ll, rr) = (i, i + s, i - s, i + 2 * s); let (m0, m1, m2) = (*o.offset(ll), *o.offset(l), *o.offset(r)); let (pl, pr, pll, prr) = (*p.offset(l), *p.offset(r), *p.offset(ll), *p.offset(rr));
                let (vl, vr) = (*qn.offset(l) / *q[0].offset(l), *qn.offset(r) / *q[0].offset(r)); let fast = 0.5 * (vl.abs() + *a.offset(l) + vr.abs() + *a.offset(r)); let (dl, dm, dr) = (pl - pll, pr - pl, prr - pr);
                let sl = (dm - dl).abs() * m0 * m1 / (pr + 2.0 * pl + pll); let sr = (dr - dm).abs() * m1 * m2 / (prr + 2.0 * pr + pl); let e2 = K2 * if sl > sr { sl } else { sr }; let rb = if *ro.offset(l) > *ro.offset(r) { *ro.offset(l) } else { *ro.offset(r) }; let e2 = if e2 > rb { e2 } else { rb }; let e2 = if e2 > 0.5 { 0.5 } else { e2 }; let e4 = K4 - e2; let e4 = if e4 > 0.0 { e4 } else { 0.0 };
                macro_rules! one { ($k:expr, $x:expr, $s:expr) => { { let g = |c: isize| -> f32 { *q[$k].offset(c) + if $k == 4 { *p.offset(c) } else { 0.0 } }; let (ql, qr) = (g(l), g(r)); let m = qr - ql; let b = m0 * (ql - g(ll)) + (1.0 - m0) * m; let t = m2 * (g(rr) - qr) + (1.0 - m2) * m; *out[$k].offset(i) = m1 * (0.5 * (ql * vl + qr * vr) + $x - $s * (e2 * m - e4 * (t - 2.0 * m + b))); } } }
                let pm = 0.5 * (pl + pr); let slow = fast * calm; one!(0, 0.0, fast); one!(1, if d == 0 { pm } else { 0.0 }, slow); one!(2, if d == 1 { pm } else { 0.0 }, slow); one!(3, if d == 2 { pm } else { 0.0 }, slow); one!(4, 0.0, fast);
            }
        }
    }
    /// Pressure right at a closed face, carried on from the two boxes beside it.
    #[inline] fn at_wall(&self, w: &Wall, side: usize) -> f32 { let d = w.d as usize; let s = self.stride(d); let (c, next, gate) = if side == 0 { let c = w.lo as usize; (c, c - s, self.open[d][c - s]) } else { let c = w.hi as usize; (c, c + s, self.open[d][c]) }; let (p, p2) = (self.p[c], self.p[next]); (p + 0.5 * (p - p2) * gate).clamp(0.4 * p, 1.6 * p) }
    /// What closed faces do to the boxes beside them: press on them, and turn the air to run along the real slope. A body's faces are a staircase, so some of the air that runs along its real skin goes into the steps at the front and has to come back out of them further on.
    /// What comes out is clean air at the pressure found there, not a copy of what's in the box, which would feed on itself. And a body gives back just as much as it took.
    fn lean_on(&mut self) {
        let walls = std::mem::take(&mut self.walls); let f = self.far(); let hh0 = ((f[4] + 1.0 / GA as f64) / f[0]) as f32; let fast = self.mach as f32; let slow = fast < 1.0; let give = self.give; let mut sum = [0.0f64; 2];
        for w in &walls { let d = w.d as usize; for side in 0..2 { if !w.live[side] { continue; } let c = if side == 0 { w.lo } else { w.hi } as usize; let r = self.q[0][c]; let v = [self.q[1][c] / r, self.q[2][c] / r, self.q[3][c] / r]; let n = &w.n[side]; let into = (v[0] - w.v[0]) * n[0] + (v[1] - w.v[1]) * n[1] + (v[2] - w.v[2]) * n[2]; let mut t = [v[0] - into * n[0], v[1] - into * n[1], v[2] - into * n[2]]; let pw = self.at_wall(w, side); let sign = if side == 0 { 1.0 } else { -1.0 }; let mut m = r * t[d]; let mut hh = (self.q[4][c] + self.p[c]) / r;
            if m * sign < 0.0 { hh = hh0; let len = (t[0] * t[0] + t[1] * t[1] + t[2] * t[2]).sqrt(); if len > 1e-6 { let ri = (GA * self.p[c]).powf(1.0 / GA); let ri = if slow { ri } else { r.clamp(0.4 * ri, ri) }; let vi = (2.0 * (hh0 - GA / G1 * self.p[c] / ri)).max(0.0).sqrt().min(1.6 * fast); let k = vi / len * (len / (0.2 * fast)).min(1.0); let k = k.min(3.0); for o in 0..3 { t[o] *= k; } m = ri * t[d]; } if w.sheet < 0 { sum[1] -= (m * sign * w.area) as f64; m *= give; } } else if w.sheet < 0 { sum[0] += (m * sign * w.area) as f64; }
            let x = c % self.sx; let y = (c / self.sx) % (self.sxy / self.sx); let z = c / self.sxy; let k = w.cover / self.h[d][[x, y, z][d]] * sign; self.r[0][c] += k * m; for o in 0..3 { self.r[1 + o][c] += k * (m * t[o] + if o == d { pw } else { 0.0 }); } self.r[4][c] += k * m * hh; } }
        self.walls = walls; if slow && sum[1] > 1e-12 { let want = ((sum[0] / sum[1]) as f32).clamp(0.4, 1.6); self.give += 0.1 * (want - self.give); }
    }
    /// One step towards steady flow for every box.
    pub fn step(&mut self) {
        self.edges(); self.feel(); self.flows(); let n = self.n; let want = if self.steps < 40 { 4.0 + self.steps as f32 * 1.0 } else { 44.0 + (self.steps as f32 - 40.0) * 2.0 }; self.cfl = want.min(self.top); let extra = 1.0 / self.cfl + self.hold;
        let (sx, sxy) = (self.sx, self.sxy); let mut sum = 0.0f64; let mut count = 0.0f64;
        for k in 0..n[2] { for j in 0..n[1] { let row = self.at(0, j, k); for c in row..row + n[0] { if self.solid[c] { for e in 0..5 { self.r[e][c] = 0.0; } continue; } let v = self.r[0][c] as f64; sum += v * v * (self.h[0][c - row + GH] as f64).powi(2); count += 1.0; } } }
        // Safe: spare boxes all round again, and their changes stay at nothing.
        unsafe {
            let q: [*const f32; 5] = std::array::from_fn(|e| self.q[e].as_ptr()); let r: [*const f32; 5] = std::array::from_fn(|e| self.r[e].as_ptr()); let dq: [*mut f32; 5] = std::array::from_fn(|e| self.dq[e].as_mut_ptr()); let (p, a) = (self.p.as_ptr(), self.a.as_ptr()); let open: [*const f32; 3] = std::array::from_fn(|d| self.open[d].as_ptr());
            // How the flow along `d` changes when a box changes by `dq`, half of it going each way.
            #[inline(always)] unsafe fn part(q: &[*const f32; 5], dq: &[*mut f32; 5], p: *const f32, a: *const f32, c: usize, d: usize, way: f32) -> [f32; 5] { unsafe {
                let g = |e: usize| *q[e].add(c); let x: [f32; 5] = [*dq[0].add(c), *dq[1].add(c), *dq[2].add(c), *dq[3].add(c), *dq[4].add(c)]; let ir = 1.0 / g(0); let v = [g(1) * ir, g(2) * ir, g(3) * ir]; let vn = v[d]; let dp = G1 * (x[4] - (v[0] * x[1] + v[1] * x[2] + v[2] * x[3]) + 0.5 * (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) * x[0]); let dvn = (x[1 + d] - vn * x[0]) * ir; let fast = (vn.abs() + *a.add(c)) * way; let hh = g(4) + *p.add(c);
                let mut o = [x[1 + d], g(1) * dvn + vn * x[1], g(2) * dvn + vn * x[2], g(3) * dvn + vn * x[3], hh * dvn + vn * (x[4] + dp)]; o[1 + d] += dp; for e in 0..5 { o[e] = 0.5 * (o[e] + fast * x[e]); } o } }
            let st = [1, sx, sxy];
            for k in 0..n[2] { let hz = 1.0 / self.h[2][k + GH]; for j in 0..n[1] { let hy = 1.0 / self.h[1][j + GH]; let row = self.at(0, j, k); for i in 0..n[0] { let c = row + i; if self.solid[c] { for e in 0..5 { *dq[e].add(c) = 0.0; } continue; } let h = [1.0 / self.h[0][i + GH], hy, hz]; let mut b: [f32; 5] = std::array::from_fn(|e| -*r[e].add(c)); let ir = 1.0 / *q[0].add(c); let mut diag = 0.0; for d in 0..3 { diag += ((*q[1 + d].add(c) * ir).abs() + *a.add(c)) * h[d]; let m = c - st[d]; let g = *open[d].add(m) * h[d]; if g > 0.0 { let f = part(&q, &dq, p, a, m, d, 1.0); for e in 0..5 { b[e] += g * f[e]; } } } let t = 1.0 / (diag * extra); for e in 0..5 { *dq[e].add(c) = b[e] * t; } } } }
            for k in (0..n[2]).rev() { let hz = 1.0 / self.h[2][k + GH]; for j in (0..n[1]).rev() { let hy = 1.0 / self.h[1][j + GH]; let row = self.at(0, j, k); for i in (0..n[0]).rev() { let c = row + i; if self.solid[c] { continue; } let h = [1.0 / self.h[0][i + GH], hy, hz]; let mut b = [0.0f32; 5]; let ir = 1.0 / *q[0].add(c); let mut diag = 0.0; for d in 0..3 { diag += ((*q[1 + d].add(c) * ir).abs() + *a.add(c)) * h[d]; let m = c + st[d]; let g = *open[d].add(c) * h[d]; if g > 0.0 { let f = part(&q, &dq, p, a, m, d, -1.0); for e in 0..5 { b[e] += g * f[e]; } } } let t = 1.0 / (diag * extra); for e in 0..5 { *dq[e].add(c) -= b[e] * t; } } } }
        }
        for k in 0..n[2] { for j in 0..n[1] { let row = self.at(0, j, k); for c in row..row + n[0] { if self.solid[c] { continue; } let r0 = self.q[0][c]; let d0 = self.dq[0][c]; let mut by = 1.0f32; if d0.abs() > 0.25 * r0 { by = 0.25 * r0 / d0.abs(); } let mut u: [f32; 5] = std::array::from_fn(|e| self.q[e][c] + by * self.dq[e][c]); let mut p = press(u[0], u[1], u[2], u[3], u[4]); if !(p > 0.35 * self.p[c]) { by *= 0.2; u = std::array::from_fn(|e| self.q[e][c] + by * self.dq[e][c]); p = press(u[0], u[1], u[2], u[3], u[4]); if !(p > 0.1 * self.p[c]) { continue; } } for e in 0..5 { self.q[e][c] = u[e]; } } } }
        let now = (sum / count.max(1.0)).sqrt(); if self.steps == 0 || self.first == 0.0 { self.first = now.max(1e-30); } if self.steps < 5 { self.first = self.first.max(now); } self.left = now / self.first; self.steps += 1;
    }
    /// Where the air is changing most, for finding out what's wrong: place, how much, what's round it.
    pub fn worst(&self) -> (V3, f32, [f32; 5]) { let mut b = (0.0f32, 0, [0; 3]); for k in 0..self.n[2] { for j in 0..self.n[1] { for i in 0..self.n[0] { let c = self.at(i, j, k); let v = self.dq[0][c].abs() / self.q[0][c]; if !self.solid[c] && v > b.0 { b = (v, c, [i, j, k]); } } } } let [i, j, k] = b.2; (v3(self.mid[0][i], self.mid[1][j], self.mid[2][k]), b.0, std::array::from_fn(|e| self.q[e][b.1])) }
    pub fn run(&mut self, steps: usize) { for _ in 0..steps { self.step(); } self.edges(); self.feel(); }
    /// Starts from what a coarser block of boxes already worked out.
    pub fn from(&mut self, o: &Euler) { let n = self.n; for k in 0..n[2] { for j in 0..n[1] { for i in 0..n[0] { let c = self.at(i, j, k); if self.solid[c] { continue; } let s = o.sample(v3(self.mid[0][i], self.mid[1][j], self.mid[2][k])); for e in 0..5 { self.q[e][c] = s[e]; } } } } self.steps = 20; self.first = 0.0; }
    /// The state of the air at any place, blended between boxes but never through a wall.
    pub fn sample(&self, p: V3) -> [f32; 5] {
        let mut at = [0usize; 3]; let mut w = [0.0f32; 3]; let mut near = [0usize; 3]; for d in 0..3 { let m = &self.mid[d]; let x = [p.x, p.y, p.z][d]; let i = m.partition_point(|v| *v <= x).clamp(1, m.len() - 1) - 1; at[d] = i; w[d] = (((x - m[i]) / (m[i + 1] - m[i])).clamp(0.0, 1.0)) as f32; near[d] = i + (w[d] > 0.5) as usize; }
        let home = self.at(near[0], near[1], near[2]); let mut o = [0.0f32; 5]; let mut sum = 0.0; for b in 0..8usize { let up = [b & 1, b >> 1 & 1, b >> 2 & 1]; let c = self.at(at[0] + up[0], at[1] + up[1], at[2] + up[2]); let mut g = 1.0; for d in 0..3 { g *= if up[d] == 1 { w[d] } else { 1.0 - w[d] }; } if g < 1e-6 || self.solid[c] || !self.sees(home, c) { continue; } for e in 0..5 { o[e] += g * self.q[e][c]; } sum += g; }
        if sum > 1e-4 { o.map(|x| x / sum) } else { std::array::from_fn(|e| self.q[e][home]) }
    }
    /// Whether two boxes next to each other have no wall between them.
    fn sees(&self, a: usize, b: usize) -> bool { if a == b { return true; } let ix = |c: usize| [c % self.sx, (c / self.sx) % (self.sxy / self.sx), c / self.sxy]; let (p, q) = (ix(a), ix(b)); let mut c = a; for d in [0, 1, 2] { if p[d] == q[d] { continue; } let s = self.stride(d); let (lo, to) = if q[d] > p[d] { (c, c + s) } else { (c - s, c - s) }; if self.open[d][lo] < 0.5 { return false; } c = to; } true }
    /// The wind's own pressure in these units.
    fn wind(&self) -> f64 { 0.5 * self.mach * self.mach }
    /// Push and twist about `about` on everything, over the wind's pressure: m² and m³. Then the same for bodies alone.
    pub fn force(&self) -> [V3; 4] { let k = 1.0 / self.wind(); let pf = 1.0 / GA; let mut o = [V3::ZERO; 4]; for w in &self.walls { let d = w.d as usize; let mut f = V3::ZERO; let up = if w.sheet >= 0 { self.sheets[w.sheet as usize].up } else { V3::ZERO }; for side in 0..2 { if !w.live[side] { continue; } let p = ((self.at_wall(w, side) - pf) * w.area) as f64 * if side == 0 { 1.0 } else { -1.0 }; f += V3::axis(d) * p; if w.sheet >= 0 { f.x += p * up.at(d) * w.lean[side] as f64; } } f = f * k; let t = (w.at - self.about).cross(f); o[0] += f; o[1] += t; if w.sheet < 0 { o[2] += f; o[3] += t; } }
        if self.half { for i in [0, 2] { o[i] = v3(2.0 * o[i].x, 0.0, 2.0 * o[i].z); o[i + 1] = v3(0.0, 2.0 * o[i + 1].y, 0.0); } } o }
    /// For each strip of a sheet: its middle, how much of it the air sees, push square to the sheet, push along it (forwards), and nose-up twist about its quarter chord. Over the wind's pressure.
    pub fn strips(&self, id: usize) -> Vec<[f64; 7]> { let s = &self.sheets[id]; let n = s.bend.len().max(1); let mut o: Vec<[f64; 7]> = (0..n).map(|i| { let f = (i as f64 + 0.5) / n as f64; let p = s.a + (s.b - s.a) * f; [p.x - 0.25 * s.chord_at(f), p.y, p.z, 0.0, 0.0, 0.0, 0.0] }).collect(); let k = 1.0 / self.wind(); let pf = 1.0 / GA; for w in &self.walls { if w.sheet != id as i32 { continue; } let up = s.up.at(w.d as usize); let (mut push, mut along) = (0.0, 0.0); for side in 0..2 { let p = ((self.at_wall(w, side) - pf) * w.area) as f64 * k * if side == 0 { 1.0 } else { -1.0 } * up; push += p; along += p * w.lean[side] as f64; } let c = s.chord_at(w.f as f64); let twist = push * (0.25 - 0.5 * (w.xi[0] + w.xi[1]) as f64) * c;
        let (a, b) = (w.span[0] as f64, w.span[1] as f64); for i in (a * n as f64) as usize..n { let over = b.min((i + 1) as f64 / n as f64) - a.max(i as f64 / n as f64); if over <= 0.0 { break; } let g = over / (b - a); let q = &mut o[i]; q[3] += g * w.area as f64 * up.abs(); q[4] += g * push; q[5] += g * along; q[6] += g * twist; } } o }
    /// Drag of the swirls left behind (from the spread of lift, far downstream) and of shock waves (from the heat they leave in the air). Over the wind's pressure, m².
    pub fn drags(&self) -> [f64; 2] {
        // Every strip leaves a pair of trailing swirls. What they do to the air at each strip, far behind, gives the drag.
        let mut v: Vec<(V3, V3, V3, f64)> = vec![]; for (id, s) in self.sheets.iter().enumerate() { let n = s.bend.len().max(1); let st = self.strips(id); let mut g: Vec<Option<f64>> = st.iter().enumerate().map(|(i, q)| { let whole = s.chord_at((i as f64 + 0.5) / n as f64) * (s.b - s.a).norm_yz() / n as f64; if q[3] > 0.45 * whole { Some(0.5 * q[4] / ((s.b - s.a).norm_yz() / n as f64)) } else { None } }).collect(); if let Some(first) = g.iter().position(|x| x.is_some()) { for i in 0..first { g[i] = g[first]; } } for i in 0..n { let e = |f: f64| { let p = s.a + (s.b - s.a) * f; v3(0.0, p.y, p.z) }; let (a, b) = (e(i as f64 / n as f64), e((i + 1) as f64 / n as f64)); let x = g[i].unwrap_or(0.0); v.push((a, b, s.up, x)); if self.half { let m = |p: V3| v3(0.0, -p.y, p.z); v.push((m(b), m(a), v3(0.0, -s.up.y, s.up.z), x)); } } }
        let core = v.iter().map(|q| (q.1 - q.0).norm()).fold(0.0, f64::max) * 0.02; let mut down = 0.0; for p in &v { let m = (p.0 + p.1) * 0.5; let mut w = 0.0; for q in &v { let way = if (q.1 - q.0).cross(q.2).x > 0.0 { 1.0 } else { -1.0 }; for (end, s) in [(q.0, 1.0), (q.1, -1.0)] { let r = m - end; let r2 = r.dot(r) + core * core; let u = v3(0.0, -r.z, r.y) * (s * way * q.3 / (2.0 * std::f64::consts::PI * r2)); w += u.dot(p.2); } } down += p.3 * w * (p.1 - p.0).norm(); }
        // Shocks: going downstream along each line of boxes, find where pressure jumps, how fast the air ran into it, and so how much a shock that strong must slow it (Lock's way). This leaves out smearing at front edges.
        let n = self.n; let ga = GA as f64; let mut w = 0.0f64; let sort = |c: usize, i: usize, j: usize, k: usize| { let mut g = v3(0.0, 0.0, 0.0); for a in 0..3 { let s = self.stride(a); let (o1, o0) = (self.open[a][c], self.open[a][c - s]); let h = self.h[a][[i, j, k][a] + GH]; let x = ((if o1 > 0.5 { self.p[c + s] } else { self.p[c] }) - (if o0 > 0.5 { self.p[c - s] } else { self.p[c] })) as f64 / h as f64; match a { 0 => g.x = x, 1 => g.y = x, _ => g.z = x } } g };
        let vel = |c: usize| v3(self.q[1][c] as f64, self.q[2][c] as f64, self.q[3][c] as f64) * (1.0 / self.q[0][c] as f64);
        for k in 0..n[2] { for j in 0..n[1] { let area = (self.h[1][j + GH] * self.h[2][k + GH]) as f64; let mut i = n[0] - 4; while i > 3 { let c = self.at(i, j, k); let rough = |i: usize| -> Option<V3> { let c = self.at(i, j, k); if self.solid[c] { return None; } let g = sort(c, i, j, k); if g.norm() * self.h[0][i + GH] as f64 > 0.05 * self.p[c] as f64 && g.dot(vel(c)) > 0.0 { Some(g) } else { None } }; let Some(mut best) = rough(i) else { i -= 1; continue; }; let top = i; while i > 3 { i -= 1; match rough(i) { Some(g) => if g.norm() > best.norm() { best = g }, None => break } } let _ = c;
            let u = best.unit(); if u.x.abs() < 0.15 { continue; } let speed = |i: usize| { let c = self.at(i, j, k); if self.solid[c] { None } else { Some((vel(c).dot(u) / self.a[c] as f64, c)) } }; let before = (top..=(top + 2).min(n[0] - 1)).chain(i..top).filter_map(speed).fold((0.0, 0), |a, b| if b.0 > a.0 { b } else { a }); let after = (i.saturating_sub(2)..=top).filter_map(speed).fold(9.0f64, |a, b| a.min(b.0)); let m = before.0; if m <= 1.0 || after >= 1.0 { continue; }
            let m2 = m * m; let jump = ((1.0 + 2.0 * ga / (ga + 1.0) * (m2 - 1.0)) * ((2.0 + (ga - 1.0) * m2) / ((ga + 1.0) * m2)).powf(ga)).ln() / (ga - 1.0); let c = before.1; w += self.q[0][c] as f64 * m * self.a[c] as f64 * area / u.x.abs() * jump; } } }
        let k = if self.half { 2.0 } else { 1.0 }; [down, (w * k / (ga * self.mach) / self.wind()).max(0.0)]
    }
    /// Speed over the speed of sound, and pressure over the wind's own, at a place. Nothing inside a body.
    pub fn look(&self, p: V3) -> Option<(f64, f64)> { let q = if self.half && p.y < 0.0 { v3(p.x, -p.y, p.z) } else { p }; if self.hulls.iter().any(|h| h.deep(q) < 1.0) { return None; } let s = self.sample(q); let pr = press(s[0], s[1], s[2], s[3], s[4]).max(1e-5); let v = (s[1] * s[1] + s[2] * s[2] + s[3] * s[3]).sqrt() / s[0]; Some(((v / (GA * pr / s[0]).sqrt()) as f64, (pr - 1.0 / GA) as f64 / self.wind())) }
    /// Follows the air from a place, both ways if `back`, and gives [x, y, z, speed over the wind's] at each step.
    pub fn line(&self, from: V3, step: f64, most: usize) -> Vec<[f64; 4]> { let m = self.mach; let vel = |p: V3| { let mirror = self.half && p.y < 0.0; let s = self.sample(if mirror { v3(p.x, -p.y, p.z) } else { p }); let r = s[0]; v3((s[1] / r) as f64, (s[2] / r) as f64 * if mirror { -1.0 } else { 1.0 }, (s[3] / r) as f64) }; let mut p = from; let mut o = vec![]; let lim = |d: usize, x: f64| { let f = &self.faces[d]; x > f[0] && x < f[f.len() - 1] }; for _ in 0..most { let v = vel(p); let n = v.norm(); o.push([p.x, p.y, p.z, n / m]); if n < 0.02 * m { break; } let mid = p + v * (0.5 * step / n); let v = vel(mid); let n = v.norm().max(1e-9); let next = p + v * (step / n); let q = if self.half { v3(next.x, next.y.abs(), next.z) } else { next }; if !lim(0, q.x) || !lim(2, q.z) || !(lim(1, q.y) || self.half && q.y == 0.0) || self.hulls.iter().any(|h| h.deep(q) < 0.98) { break; } p = next; } o }
    /// Every closed face the air touches: place, which way it faces, area, pressure over the wind's own, and which sheet (-1 for a body).
    pub fn skin(&self) -> Vec<[f64; 9]> { let k = 1.0 / self.wind(); let pf = 1.0 / GA; let mut o = vec![]; for w in &self.walls { for side in 0..2 { if w.live[side] { let n = w.n[side]; o.push([w.at.x, w.at.y, w.at.z, n[0] as f64, n[1] as f64, n[2] as f64, w.area as f64, (self.at_wall(w, side) - pf) as f64 * k, w.sheet as f64]); } } } o }
    /// Pressure along the chord of a sheet at a share of its span: [share of the chord, on top, underneath].
    pub fn section(&self, id: usize, f: f64) -> Vec<[f64; 3]> { let k = 1.0 / self.wind(); let pf = 1.0 / GA; let up = self.sheets[id].up; let mut best = 9.0f32; for w in &self.walls { if w.sheet == id as i32 && up.at(w.d as usize).abs() > 0.5 { best = best.min((w.f - f as f32).abs()); } } let mut o: Vec<[f64; 3]> = self.walls.iter().filter(|w| w.sheet == id as i32 && up.at(w.d as usize).abs() > 0.5 && ((w.f - f as f32).abs() - best).abs() < 1e-4).map(|w| { let c = |s: usize| (self.at_wall(w, s) - pf) as f64 * k; let (t, u) = if up.at(w.d as usize) > 0.0 { (c(1), c(0)) } else { (c(0), c(1)) }; [0.5 * (w.xi[0] + w.xi[1]) as f64, t, u] }).collect(); o.sort_by(|a, b| a[0].partial_cmp(&b[0]).unwrap()); o }
}
trait Yz { fn norm_yz(&self) -> f64; }
impl Yz for V3 { fn norm_yz(&self) -> f64 { self.y.hypot(self.z) } }
/// Box edges along one direction: `fine` lists where they have to be small, as (from, to, size). Away from those they grow by `grow` each, at least out to `lo` and `hi`. One edge sits exactly at `pin`.
pub fn spread(fine: &[(f64, f64, f64)], lo: f64, hi: f64, grow: f64, pin: f64) -> Vec<f64> {
    let want = |x: f64| fine.iter().map(|&(a, b, h)| h + (grow - 1.0) * (a - x).max(x - b).max(0.0)).fold(f64::INFINITY, f64::min); let march = |way: f64, end: f64| { let mut o = vec![]; let mut x = pin; while (end - x) * way > 1e-9 { let mut h = want(x); for _ in 0..4 { h = want(x + 0.5 * h * way); } x += h * way; o.push(x); } o };
    let mut o = march(-1.0, lo); o.reverse(); o.push(pin); o.extend(march(1.0, hi)); o
}
