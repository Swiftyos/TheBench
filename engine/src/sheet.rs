//! Flat parts that carry loads: one sheet, or several stacked and joined by blocks, the way two carbon plates hold a drone's arms between them.
//! Each sheet stretches and bends (four-corner membrane, twelve-freedom thin plate), on one grid of squares. A round hole takes away the share of each square it covers.
//! `lighten` finds how big each hole may be: they all start as big as there's room for, and the ones in hard-worked places shrink until everything holds.
use crate::sym::Sky;

/// One flat piece. Its rectangle is `x0..x1` by `y0..y1`, at height `z` (its middle), `t` thick. Metres and pascals.
#[derive(Clone, Copy, Debug)]
pub struct Sheet { pub x0: f64, pub x1: f64, pub y0: f64, pub y1: f64, pub z: f64, pub t: f64, pub e: f64, pub nu: f64, pub rho: f64, /** Most stress it may carry, and beside a cut hole. */ pub ok: f64, pub near: f64 }
/// A stiff block bolted between two sheets, over this patch.
#[derive(Clone, Copy, Debug)]
pub struct Tie { pub a: usize, pub b: usize, pub x: f64, pub y: f64, pub wx: f64, pub wy: f64 }
/// A push spread over a patch of one sheet: force, then turning force about x and y.
#[derive(Clone, Copy, Debug)]
pub struct Push { pub on: usize, pub x: f64, pub y: f64, pub wx: f64, pub wy: f64, pub f: [f64; 5] }
#[derive(Clone, Copy, Debug)]
pub struct Hole { pub on: usize, pub x: f64, pub y: f64, pub r: f64 }
#[derive(Clone, Debug, Default)]
pub struct Sheets { pub h: f64, /** Both halves are the same either side of y = 0, so only one is worked out. */ pub mirror: bool, pub sheets: Vec<Sheet>, pub ties: Vec<Tie>, pub cases: Vec<Vec<Push>>, pub holes: Vec<Hole>, /** Patches held still, for a thing that stands on something. With none it floats, and its loads must balance. */ pub held: Vec<Tie> }
#[derive(Clone, Debug, Default)]
pub struct Felt { /** Hardest-worked spot in each case, as a share of what it may carry, its stress, sheet and place. */ pub worst: Vec<(f64, f64, usize, f64, f64)>, /** Farthest it moves in each case. */ pub far: Vec<f64>, /** Work the loads do, which is how much it gives overall. */ pub give: Vec<f64>, share: Vec<f64>, busy: Vec<f64>, pub moves: Vec<Vec<f64>> }

/// How many thicknesses across a spot is, when saying how hard it works.
pub const SPOT: f64 = 5.0;
type K<const N: usize> = [[f64; N]; N];
const G2: [f64; 2] = [-0.577350269189625764509, 0.577350269189625764509]; const G3: [(f64, f64); 3] = [(-0.774596669241483377036, 5.0 / 9.0), (0.0, 8.0 / 9.0), (0.774596669241483377036, 5.0 / 9.0)]; const C: [(f64, f64); 4] = [(-1.0, -1.0), (1.0, -1.0), (1.0, 1.0), (-1.0, 1.0)];
/// Stretch in a square of side `h` from its corners' moves: along x, along y, and the shear.
fn stretch(h: f64, s: f64, n: f64) -> [[f64; 8]; 3] { let mut b = [[0.0; 8]; 3]; for (i, (cx, cy)) in C.iter().enumerate() { let (dx, dy) = (cx * (1.0 + n * cy) / 4.0 * 2.0 / h, cy * (1.0 + s * cx) / 4.0 * 2.0 / h); b[0][i * 2] = dx; b[1][i * 2 + 1] = dy; b[2][i * 2] = dy; b[2][i * 2 + 1] = dx; } b }
/// How a corner's height and its two tilts (dw/dy and -dw/dx) shape the square.
fn shape(h: f64, i: usize, k: usize, s: f64, n: f64) -> f64 { let (cx, cy) = C[i]; let (a, p, q) = (h / 2.0, s * cx, n * cy); match k { 0 => (1.0 + p) * (1.0 + q) * (2.0 + p + q - s * s - n * n) / 8.0, 1 => a * cy * (1.0 + p) * (q - 1.0) * (1.0 + q) * (1.0 + q) / 8.0, _ => -a * cx * (p - 1.0) * (1.0 + q) * (1.0 + p) * (1.0 + p) / 8.0 } }
/// Curves from those: -w,xx  -w,yy  -2w,xy. Straight differences are exact here, as nothing goes higher than a cube.
fn curve(h: f64, s: f64, n: f64) -> [[f64; 12]; 3] { let mut b = [[0.0; 12]; 3]; let k2 = (2.0 / h) * (2.0 / h); for i in 0..4 { for k in 0..3 { let f = |x: f64, y: f64| shape(h, i, k, x, y); let (d, m) = (0.5, 1e-4); let c = i * 3 + k; b[0][c] = -(f(s + d, n) - 2.0 * f(s, n) + f(s - d, n)) / (d * d) * k2; b[1][c] = -(f(s, n + d) - 2.0 * f(s, n) + f(s, n - d)) / (d * d) * k2; b[2][c] = -2.0 * (f(s + m, n + m) - f(s + m, n - m) - f(s - m, n + m) + f(s - m, n - m)) / (4.0 * m * m) * k2; } } b }
fn add<const N: usize>(k: &mut K<N>, b: &[[f64; N]; 3], d: [[f64; 3]; 3], w: f64) { for p in 0..3 { for q in 0..3 { let c = d[p][q] * w; if c != 0.0 { for i in 0..N { for j in 0..N { k[i][j] += b[p][i] * c * b[q][j]; } } } } } }
fn plane(nu: f64) -> [[f64; 3]; 3] { let c = 1.0 / (1.0 - nu * nu); [[c, c * nu, 0.0], [c * nu, c, 0.0], [0.0, 0.0, 0.5 / (1.0 + nu)]] }

struct Grid { nx: usize, ny: usize, x0: f64, y0: f64, hx: f64, l: usize, /** Which squares each sheet has. */ on: Vec<bool>, eq: Vec<i32>, n: usize }
impl Grid {
    fn node(&self, i: usize, j: usize, s: usize) -> usize { (i * (self.ny + 1) + j) * self.l + s }
    fn cell(&self, i: usize, j: usize, s: usize) -> usize { (i * self.ny + j) * self.l + s }
    fn mid(&self, i: usize, j: usize) -> (f64, f64) { (self.x0 + (i as f64 + 0.5) * self.hx, self.y0 + (j as f64 + 0.5) * self.hx) }
    /// Corners round a point with how much each one gets of what's there. The point is moved onto the sheet if it's off it.
    fn near(&self, s: usize, x: f64, y: f64) -> Vec<(usize, f64)> {
        let (fx, fy) = ((x - self.x0) / self.hx, (y - self.y0) / self.hx); let mut best = (f64::MAX, 0, 0); for i in 0..self.nx { for j in 0..self.ny { if self.on[self.cell(i, j, s)] { let out = |v: f64, k: usize| (k as f64 - v).max(v - k as f64 - 1.0).max(0.0); let d = out(fx, i).hypot(out(fy, j)); if d < best.0 - 1e-12 { best = (d, i, j); } } } }
        let (_, i, j) = best; let (a, b) = ((fx - i as f64).clamp(0.0, 1.0), (fy - j as f64).clamp(0.0, 1.0)); vec![(self.node(i, j, s), (1.0 - a) * (1.0 - b)), (self.node(i + 1, j, s), a * (1.0 - b)), (self.node(i + 1, j + 1, s), a * b), (self.node(i, j + 1, s), (1.0 - a) * b)] }
}
/// Points spread evenly over a patch, each with its share.
fn dots(x: f64, y: f64, wx: f64, wy: f64, h: f64) -> Vec<(f64, f64, f64)> { let n = |w: f64| ((w / h * 2.0).ceil() as usize).clamp(1, 24); let (a, b) = (n(wx), n(wy)); (0..a).flat_map(|i| (0..b).map(move |j| (x + ((i as f64 + 0.5) / a as f64 - 0.5) * wx, y + ((j as f64 + 0.5) / b as f64 - 0.5) * wy, 1.0 / (a * b) as f64))).collect() }

impl Sheets {
    fn grid(&self) -> Result<Grid, String> {
        let lo = |f: fn(&Sheet) -> f64| self.sheets.iter().map(f).fold(f64::MAX, f64::min); let hi = |f: fn(&Sheet) -> f64| self.sheets.iter().map(f).fold(f64::MIN, f64::max);
        if self.sheets.is_empty() || !(self.h > 0.0) || self.sheets.iter().any(|s| !(s.x1 > s.x0 && s.y1 > s.y0 && s.t > 0.0 && s.e > 0.0)) { return Err("there's no sheet to work out".into()); }
        let (x0, x1, y0, y1) = (lo(|s| s.x0), hi(|s| s.x1), if self.mirror { 0.0 } else { lo(|s| s.y0) }, hi(|s| s.y1)); let nx = ((x1 - x0) / self.h).round().max(2.0) as usize; let hx = (x1 - x0) / nx as f64; let ny = ((y1 - y0) / hx).round().max(1.0) as usize; let l = self.sheets.len(); if nx * ny * l > 60000 { return Err("that's too fine a grid for a sheet this big".into()); }
        let mut g = Grid { nx, ny, x0, y0, hx, l, on: vec![false; nx * ny * l], eq: vec![-1; (nx + 1) * (ny + 1) * l * 5], n: 0 };
        for (s, q) in self.sheets.iter().enumerate() { for i in 0..nx { for j in 0..ny { let (x, y) = g.mid(i, j); if x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1.max(y0 + hx * 0.51) { let c = g.cell(i, j, s); g.on[c] = true; for n in [g.node(i, j, s), g.node(i + 1, j, s), g.node(i + 1, j + 1, s), g.node(i, j + 1, s)] { for d in 0..5 { g.eq[n * 5 + d] = 0; } } } } } }
        if self.mirror { for i in 0..=nx { for s in 0..l { let n = g.node(i, 0, s); g.eq[n * 5 + 1] = -1; g.eq[n * 5 + 3] = -1; } } }
        for e in g.eq.iter_mut() { if *e == 0 { *e = g.n as i32; g.n += 1; } } Ok(g)
    }
    /// How much of each square is left once the holes are cut.
    fn left(&self, g: &Grid) -> Vec<f64> { let mut c = vec![1.0f64; g.on.len()]; const N: usize = 10; for q in &self.holes { if q.r <= 0.0 { continue; } for ys in if self.mirror && q.y > 0.0 && q.y - q.r < 0.0 { vec![q.y, -q.y] } else { vec![q.y] } { let (i0, i1) = ((((q.x - q.r - g.x0) / g.hx).floor().max(0.0)) as usize, (((q.x + q.r - g.x0) / g.hx).ceil().max(0.0) as usize).min(g.nx)); let (j0, j1) = ((((ys - q.r - g.y0) / g.hx).floor().max(0.0)) as usize, (((ys + q.r - g.y0) / g.hx).ceil().max(0.0) as usize).min(g.ny)); for i in i0..i1 { for j in j0..j1 { let mut n = 0; for a in 0..N { for b in 0..N { let (x, y) = (g.x0 + (i as f64 + (a as f64 + 0.5) / N as f64) * g.hx, g.y0 + (j as f64 + (b as f64 + 0.5) / N as f64) * g.hx); if (x - q.x).hypot(y - ys) < q.r { n += 1; } } } let k = g.cell(i, j, q.on); c[k] = (c[k] - n as f64 / (N * N) as f64).max(0.0); } } } } c }
    /// A square with a piece missing is weaker than its share of material: the square of the share is close for rows of round holes, and errs on the soft side once the grid can see each hole.
    fn soft(left: f64) -> f64 { (left * left).max(1e-3) }
    pub fn solve(&self) -> Result<Felt, String> { let g = self.grid()?; self.bend(&g, &self.left(&g)) }
    fn bend(&self, g: &Grid, left: &[f64]) -> Result<Felt, String> {
        let (h, l) = (g.hx, g.l); let mut start: Vec<usize> = (0..g.n).collect(); let mut touch = |v: &[i32]| { let m = v.iter().filter(|e| **e >= 0).min().map_or(0, |m| *m as usize); for &e in v { if e >= 0 { let e = e as usize; start[e] = start[e].min(m); } } };
        let around = |i: usize, j: usize, s: usize| [g.node(i, j, s), g.node(i + 1, j, s), g.node(i + 1, j + 1, s), g.node(i, j + 1, s)];
        let eqs = |n: usize| -> [i32; 5] { std::array::from_fn(|d| g.eq[n * 5 + d]) };
        for i in 0..g.nx { for j in 0..g.ny { for s in 0..l { if g.on[g.cell(i, j, s)] { touch(&around(i, j, s).iter().flat_map(|&n| eqs(n)).collect::<Vec<_>>()); } } } }
        // Corners inside a patch that's held still. A patch thinner than the grid still gets the nearest row.
        let spots = |t: &Tie| -> Vec<usize> { let mut v = vec![]; let pick = |c: f64, w: f64, o: f64, n: usize| -> Vec<usize> { let a: Vec<usize> = (0..=n).filter(|&k| (o + k as f64 * h - c).abs() <= w / 2.0 + 1e-9).collect(); if a.is_empty() { vec![(((c - o) / h).round().max(0.0) as usize).min(n)] } else { a } }; if self.mirror && t.y < -1e-9 { return v; } for i in pick(t.x, t.wx, g.x0, g.nx) { for j in pick(t.y, t.wy, g.y0, g.ny) { let a = g.node(i, j, t.a); if g.eq[a * 5] >= 0 { v.push(a); } } } v };
        // A block grips all over its patch, wherever the grid's corners happen to be, so it's pinned at points spread right out to its edges.
        type Pin = (f64, f64, Vec<(usize, f64)>, Vec<(usize, f64)>); let grip = |t: &Tie| -> Vec<(f64, f64)> { let n = |w: f64| if w < h * 0.05 { 1 } else { ((w / h).ceil() as usize + 1).clamp(2, 24) }; let (a, b) = (n(t.wx), n(t.wy)); let at = |i: usize, n: usize, w: f64| if n < 2 { 0.0 } else { (i as f64 / (n - 1) as f64 - 0.5) * w }; (0..a).flat_map(|i| (0..b).map(move |j| (t.x + at(i, a, t.wx), t.y + at(j, b, t.wy)))).filter(|p| !self.mirror || p.1 > -1e-9).collect() };
        let ties: Vec<Pin> = self.ties.iter().flat_map(|t| { let gap = self.sheets[t.b].z - self.sheets[t.a].z; let p = grip(t); let s = 60.0 * self.sheets[t.a].e.max(self.sheets[t.b].e) * self.sheets[t.a].t.max(self.sheets[t.b].t); p.into_iter().map(|(x, y)| (s, gap, g.near(t.a, x, y), g.near(t.b, x, y))).collect::<Vec<_>>() }).collect();
        for (_, _, a, b) in &ties { let v: Vec<i32> = a.iter().chain(b).flat_map(|p| eqs(p.0)).collect(); touch(&v); } drop(touch);
        let mut k = Sky::new(start);
        for (s, q) in self.sheets.iter().enumerate() {
            let d = plane(q.nu); let mut m = [[0.0; 8]; 8]; let mut p = [[0.0; 12]; 12]; let w = q.e * q.t * h * h / 4.0; let (mut dn, mut ds) = (d, d); dn[2][2] = 0.0; for r in 0..2 { for c in 0..2 { ds[r][c] = 0.0; } }
            for a in G2 { for b in G2 { add(&mut m, &stretch(h, a, b), dn, w); } } add(&mut m, &stretch(h, 0.0, 0.0), ds, w * 4.0); let mut db = d; db[2][2] = d[2][2]; let w = q.e * q.t.powi(3) / 12.0 * h * h / 4.0; for (a, wa) in G3 { for (b, wb) in G3 { add(&mut p, &curve(h, a, b), db, w * wa * wb); } }
            for i in 0..g.nx { for j in 0..g.ny { let c = g.cell(i, j, s); if !g.on[c] { continue; } let f = Self::soft(left[c]); let e: Vec<[i32; 5]> = around(i, j, s).iter().map(|&n| eqs(n)).collect(); let (mi, bi): (Vec<i32>, Vec<i32>) = (e.iter().flat_map(|e| [e[0], e[1]]).collect(), e.iter().flat_map(|e| [e[2], e[3], e[4]]).collect()); let mut put = |ix: &[i32], v: &dyn Fn(usize, usize) -> f64| { for r in 0..ix.len() { for c in 0..=r { if ix[r] >= 0 && ix[c] >= 0 { k.add(ix[r] as usize, ix[c] as usize, v(r, c) * f); } } } }; put(&mi, &|r, c| m[r][c]); put(&bi, &|r, c| p[r][c]); } }
        }
        let mut link = |c: &[(i32, f64)], s: f64| for (i, a) in c.iter().enumerate() { for b in &c[..=i] { if a.0 >= 0 && b.0 >= 0 { k.add(a.0 as usize, b.0 as usize, s * a.1 * b.1); } } };
        // A stiff block: both sheets go up and tilt together, and slide past each other only as far as the tilt takes them.
        for (s, gap, a, b) in &ties {
            let of = |v: &[(usize, f64)], d: usize, w: f64| -> Vec<(i32, f64)> { v.iter().map(|&(n, f)| (g.eq[n * 5 + d], f * w)).collect() }; let join = |l: [Vec<(i32, f64)>; 4]| -> Vec<(i32, f64)> { let mut o: Vec<(i32, f64)> = vec![]; for (e, w) in l.into_iter().flatten() { if e < 0 || w == 0.0 { continue; } match o.iter_mut().find(|q| q.0 == e) { Some(q) => q.1 += w, None => o.push((e, w)) } } o };
            link(&join([of(a, 2, 1.0), of(b, 2, -1.0), vec![], vec![]]), *s); for d in 3..5 { link(&join([of(a, d, 1.0), of(b, d, -1.0), vec![], vec![]]), s * h * h); }
            link(&join([of(b, 0, 1.0), of(a, 0, -1.0), of(a, 4, -gap / 2.0), of(b, 4, -gap / 2.0)]), *s); link(&join([of(b, 1, 1.0), of(a, 1, -1.0), of(a, 3, gap / 2.0), of(b, 3, gap / 2.0)]), *s);
        }
        for t in &self.held { let q = &self.sheets[t.a]; for n in spots(t) { for (d, e) in eqs(n).into_iter().enumerate() { if e >= 0 { k.add(e as usize, e as usize, 100.0 * q.e * q.t * if d > 2 { h * h } else { 1.0 }); } } } }
        // Nothing holds a thing that flies, so it rests on springs far too soft to carry any of the load.
        if self.held.is_empty() { let s = self.sheets.iter().map(|q| q.e * q.t.powi(3) / (h * h)).fold(0.0, f64::max) * 1e-7; for (i, e) in g.eq.iter().enumerate() { if *e >= 0 { k.add(*e as usize, *e as usize, s * if i % 5 > 2 { h * h } else { 1.0 }); } } }
        k.factor().map_err(|_| "a piece of it isn't held by anything".to_string())?;
        let mut o = Felt { share: vec![0.0; g.on.len()], busy: vec![0.0; g.on.len()], ..Default::default() }; let (bs, bc) = (stretch(h, 0.0, 0.0), curve(h, 0.0, 0.0));
        let cut: Vec<bool> = left.iter().map(|c| *c < 0.999).collect();
        for case in &self.cases {
            let mut f = vec![0.0; g.eq.len()]; for p in case { for (x, y, w) in dots(p.x, p.y, p.wx, p.wy, h) { let w = if self.mirror { if y < -1e-9 { continue; } else if y < 1e-9 { w / 2.0 } else { w } } else { w }; for (n, s) in g.near(p.on, x, y) { for d in 0..5 { f[n * 5 + d] += p.f[d] * w * s; } } } }
            let mut x = vec![0.0; g.n]; for (i, &e) in g.eq.iter().enumerate() { if e >= 0 { x[e as usize] = f[i]; } }
            if self.held.is_empty() { self.balance(g, &mut x, left); } let was = x.clone(); k.solve(&mut x); o.give.push(was.iter().zip(&x).map(|(a, b)| a * b).sum::<f64>());
            let u: Vec<f64> = g.eq.iter().map(|&e| if e >= 0 { x[e as usize] } else { 0.0 }).collect(); let mut worst = (0.0, 0.0, 0, 0.0, 0.0);
            for (s, q) in self.sheets.iter().enumerate() { let d = plane(q.nu); let mut raw = vec![[0.0f64; 6]; g.nx * g.ny];
                for i in 0..g.nx { for j in 0..g.ny { if !g.on[g.cell(i, j, s)] { continue; } let r6 = &mut raw[i * g.ny + j]; for (a, n) in around(i, j, s).iter().enumerate() { let v = &u[n * 5..n * 5 + 5]; for r in 0..3 { r6[r] += bs[r][a * 2] * v[0] + bs[r][a * 2 + 1] * v[1]; r6[r + 3] += bc[r][a * 3] * v[2] + bc[r][a * 3 + 1] * v[3] + bc[r][a * 3 + 2] * v[4]; } } } }
                // On paper the stress at the edge of a stiff block has no top. In a real plate it evens out over a few times its thickness, so that's how wide a spot is looked at.
                let half = SPOT * q.t / 2.0; let n = ((half / h - 0.5).max(0.0)).ceil() as i64; let part = |k: i64| ((half - (k.abs() as f64 - 0.5) * h) / h).clamp(0.0, 1.0);
                for i in 0..g.nx { for j in 0..g.ny { let c = g.cell(i, j, s); if !g.on[c] || left[c] < 0.08 { continue; }
                let mut m = [0.0; 6]; let mut sum = 0.0; for a in -n..=n { for b in -n..=n { let (x, mut y) = (i as i64 + a, j as i64 + b); let mut turn = 1.0; if y < 0 { if !self.mirror { continue; } y = -1 - y; turn = -1.0; } if x < 0 || x >= g.nx as i64 || y >= g.ny as i64 { continue; } let (x, y) = (x as usize, y as usize); let k = g.cell(x, y, s); if !g.on[k] || left[k] < 0.08 { continue; } let w = if n == 0 { 1.0 } else { part(a) * part(b) * left[k] }; let r = raw[x * g.ny + y]; for z in 0..6 { m[z] += w * r[z] * if z % 3 == 2 { turn } else { 1.0 }; } sum += w; } } if sum <= 0.0 { continue; } let (e, b): ([f64; 3], [f64; 3]) = (std::array::from_fn(|r| m[r] / sum), std::array::from_fn(|r| m[r + 3] / sum));
                let mut top = 0.0f64; for side in [1.0, -1.0] { let v: [f64; 3] = std::array::from_fn(|r| e[r] + side * q.t / 2.0 * b[r]); let p: [f64; 3] = std::array::from_fn(|r| q.e * (0..3).map(|c| d[r][c] * v[c]).sum::<f64>()); top = top.max((p[0] * p[0] + p[1] * p[1] - p[0] * p[1] + 3.0 * p[2] * p[2]).sqrt()); }
                // What's left of a cut square carries all that goes through it, and rather more beside the hole. The second part is what `near` is for.
                top *= left[c].max(0.25); let top = top / left[c].max(0.25); let may = if cut[c] { q.near } else { q.ok }; let r = top / may; o.share[c] = o.share[c].max(r); o.busy[c] = o.busy[c].max(top * top * left[c]); if r > worst.0 { let (x, y) = g.mid(i, j); worst = (r, top, s, x, y); } } } }
            o.worst.push(worst); let c: Vec<usize> = (0..u.len() / 5).filter(|n| g.eq[n * 5] >= 0).collect(); /* How far it bends out of shape, not how far it drifts. */ let mass = |q: usize| if self.mirror && q / l % (g.ny + 1) == 0 { 0.5 } else { 1.0 }; let (mut m, mut at) = ([[0.0; 4]; 3], [0.0; 3]); if self.held.is_empty() { for &q in &c { let (i, j) = (q / l / (g.ny + 1), q / l % (g.ny + 1)); let v = [1.0, i as f64 * h, j as f64 * h]; for r in 0..3 { for s in 0..3 { m[r][s] += mass(q) * v[r] * v[s]; } m[r][3] += mass(q) * v[r] * u[q * 5 + 2]; } } if self.mirror { m[2] = [0.0, 0.0, 1.0, 0.0]; for r in 0..2 { m[r][2] = 0.0; } } for r in 0..3 { let p = m[r][r]; if p.abs() < 1e-18 { m[r] = [0.0; 4]; m[r][r] = 1.0; continue; } for s in 0..3 { if s != r { let f = m[s][r] / p; for t in 0..4 { m[s][t] -= f * m[r][t]; } } } } for r in 0..3 { at[r] = m[r][3] / m[r][r]; } }
            o.far.push(c.iter().map(|&q| { let (i, j) = (q / l / (g.ny + 1), q / l % (g.ny + 1)); (u[q * 5 + 2] - at[0] - at[1] * i as f64 * h - at[2] * j as f64 * h).abs() }).fold(0.0, f64::max)); o.moves.push(u);
        } Ok(o)
    }
    /// A flying thing speeds up under whatever its loads leave over. That's spread over the sheets by weight, so what's left pulls on nothing.
    fn balance(&self, g: &Grid, x: &mut [f64], left: &[f64]) {
        let mut w = vec![0.0; g.eq.len() / 5]; for (s, q) in self.sheets.iter().enumerate() { for i in 0..g.nx { for j in 0..g.ny { let c = g.cell(i, j, s); if g.on[c] { for n in [g.node(i, j, s), g.node(i + 1, j, s), g.node(i + 1, j + 1, s), g.node(i, j + 1, s)] { w[n] += q.rho.max(1.0) * q.t * left[c].max(0.05); } } } } }
        let place = |n: usize| { let s = n % g.l; ((n / g.l / (g.ny + 1)) as f64 * g.hx + g.x0, (n / g.l % (g.ny + 1)) as f64 * g.hx + g.y0, self.sheets[s].z) };
        // The ways it can move as one piece. Half of a thing that's the same both sides can only go along x, up, and nod.
        let ways: Vec<Box<dyn Fn(usize) -> [f64; 5]>> = { let mut v: Vec<Box<dyn Fn(usize) -> [f64; 5]>> = vec![Box::new(|_| [1.0, 0.0, 0.0, 0.0, 0.0]), Box::new(|_| [0.0, 0.0, 1.0, 0.0, 0.0]), Box::new(move |n| { let (x, _, z) = place(n); [-z, 0.0, x, 0.0, -1.0] })]; if !self.mirror { v.push(Box::new(|_| [0.0, 1.0, 0.0, 0.0, 0.0])); v.push(Box::new(move |n| { let (_, y, z) = place(n); [0.0, -z, y, 1.0, 0.0] })); v.push(Box::new(move |n| { let (x, y, _) = place(n); [-y, x, 0.0, 0.0, 0.0] })); } v };
        let k = ways.len(); let mut a = vec![vec![0.0; k + 1]; k]; for n in 0..w.len() { let v: Vec<[f64; 5]> = ways.iter().map(|f| f(n)).collect(); for r in 0..k { for c in 0..k { a[r][c] += w[n] * (0..3).map(|d| v[r][d] * v[c][d]).sum::<f64>(); } for d in 0..5 { let e = g.eq[n * 5 + d]; if e >= 0 { a[r][k] += x[e as usize] * v[r][d]; } } } }
        for r in 0..k { let p = (r..k).max_by(|i, j| a[*i][r].abs().total_cmp(&a[*j][r].abs())).unwrap(); a.swap(r, p); let p = a[r][r]; if p.abs() < 1e-30 { continue; } for s in 0..k { if s != r { let f = a[s][r] / p; for c in r..=k { let v = a[r][c]; a[s][c] -= f * v; } } } }
        let by: Vec<f64> = (0..k).map(|r| if a[r][r].abs() < 1e-30 { 0.0 } else { a[r][k] / a[r][r] }).collect();
        for n in 0..w.len() { for (f, b) in ways.iter().zip(&by) { let v = f(n); for d in 0..3 { let e = g.eq[n * 5 + d]; if e >= 0 { x[e as usize] -= w[n] * b * v[d]; } } } }
    }
    pub fn weight(&self) -> f64 { self.sheets.iter().enumerate().map(|(s, q)| { let cut: f64 = self.holes.iter().filter(|o| o.on == s).map(|o| std::f64::consts::PI * o.r * o.r).sum(); ((q.x1 - q.x0) * (q.y1 - q.y0) - cut) * q.t * q.rho }).sum() }
    /// Shrinks holes until nothing is worked harder than it may be and it gives no more than `give` times what the solid one does. Radii come out in whole steps of `step`, and one smaller than `least` is left uncut.
    pub fn lighten(&mut self, give: f64, least: f64, step: f64, rounds: usize) -> Result<(Felt, Felt), String> {
        let g = self.grid()?; let whole = self.bend(&g, &vec![1.0; g.on.len()])?; let tidy = |r: f64| { let r = (r / step + 1e-9).floor() * step; if r < least { 0.0 } else { r } }; for o in &mut self.holes { o.r = tidy(o.r); }
        let mut got = self.bend(&g, &self.left(&g))?;
        for round in 0..rounds.max(1) {
            // Round each hole: how hard its worst neighbour works, and how busy the ground is on average.
            let look: Vec<(f64, f64)> = self.holes.iter().map(|q| { let (mut top, mut sum, mut n) = (0.0f64, 0.0, 0.0); let reach = q.r + g.hx * 0.8; for i in 0..g.nx { for j in 0..g.ny { let (x, y) = g.mid(i, j); let y2 = if self.mirror { q.y.abs() } else { q.y }; if (x - q.x).hypot(y - y2) < reach { let c = g.cell(i, j, q.on); if g.on[c] { top = top.max(got.share[c]); sum += got.busy[c]; n += 1.0; } } } } (top, if n > 0.0 { sum / n } else { 0.0 }) }).collect();
            let soft = got.give.iter().zip(&whole.give).any(|(a, b)| *a > b * give); let last = round + 1 >= rounds; let mut order: Vec<f64> = self.holes.iter().zip(&look).filter(|(q, _)| q.r > 0.0).map(|(_, l)| l.1).collect(); order.sort_by(|a, b| b.total_cmp(a)); let busy = order.get(order.len() / 5).copied().unwrap_or(f64::MAX);
            let mut any = false; for (q, (top, sum)) in self.holes.iter_mut().zip(&look) { if q.r <= 0.0 { continue; } if *top > 1.0 || (soft && *sum >= busy) { q.r = if last { 0.0 } else { tidy((q.r - step).min(q.r * if *top > 1.0 { (1.0 / top).clamp(0.5, 0.9) } else { 0.8 })) }; any = true; } }
            if !any { break; } got = self.bend(&g, &self.left(&g))?;
        }
        Ok((whole, got))
    }
}
