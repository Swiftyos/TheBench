//! A block of cubes that can be held, pushed, solved, and made lighter.
use super::*;

/// A block of cubes made ready to be solved again and again as the material in it changes. Metres, newtons, pascals. Good to about one part in a million.
pub struct Press { pub n: [usize; 3], pub h: f64, pub(super) e: f64, pub(super) nu: f64, pub(super) cube: Cube, pub(super) ls: Vec<Grid>, pub(super) low: usize, pub(super) small: Sky, pub(super) x: Vec<f64>, pub(super) b: Vec<f64>, pub(super) size: f64, pub(super) set: bool, /** How much of each cube there is, where that isn't how stiff it is: a part-empty print is soft for the room it takes up. */ pub(super) share: Vec<f32>, /** The stress at every point, kept until something changes. */ pub(super) seen: std::cell::OnceCell<Vec<[f32; 7]>> }
/// The hardest-worked material, for each way the layers could lie (across x, y or z), and the farthest anything moves. `at` is where, for each of the three.
#[derive(Clone, Copy, Debug, Default)] pub struct Hurt { pub worst: [f64; 3], pub peak: [f64; 3], pub far: f64, pub give: f64, pub at: [V3; 3], /** The layers would let go there before the material itself gives. Only `hurt_across` says. */ pub layers: bool }
impl Press {
    pub fn new(n: [usize; 3], h: f64, e: f64, nu: f64, fill: &[f32]) -> Press { let top = Grid::new(n); let len = top.len * 3; let mut p = Press { n, h, e, nu, cube: Cube::new(nu), ls: vec![top], low: 0, small: Sky::default(), x: vec![0.0; len], b: vec![0.0; len], size: 0.0, set: false, share: vec![], seen: Default::default() }; p.stuff(fill); p }
    /// Says how much of each cube is there, 0 to 1, when `stuff` was told how stiff they are.
    pub fn there(&mut self, share: &[f32]) { self.share = share.to_vec(); }
    /// How many cubes' worth of the part meet at each point. Less than one and it's only a sliver at the edge, whose stress means nothing.
    pub(super) fn body(&self, s: &[[f32; 7]]) -> Vec<f32> {
        if self.share.is_empty() { return s.iter().map(|v| v[6]).collect(); } let g = &self.ls[0]; let cs = g.corners(); let [nx, ny, nz] = self.n; let mut o = vec![0.0f32; g.len];
        for k in 0..nz { for j in 0..ny { for i in 0..nx { let q = g.at(i, j, k); if g.e[q] > 0.0 { let v = self.share[(k * ny + j) * nx + i]; for c in cs { o[q + c] += v; } } } } } o
    }
    /// Takes new amounts of material, 0 to 1 for each cube.
    pub fn stuff(&mut self, fill: &[f32]) { let e = (self.e * self.h) as f32; let [nx, ny, nz] = self.n; let g = &mut self.ls[0]; for k in 0..nz { for j in 0..ny { let (o, q) = (g.at(0, j, k), (k * ny + j) * nx); for (e_, f) in g.e[o..o + nx].iter_mut().zip(&fill[q..q + nx]) { *e_ = f * e; } } } self.set = false; self.seen.take(); }
    /// Points in a box that belong to something solid, and how much of it they carry. A box that falls between points reaches half a cube further.
    pub(super) fn near(&self, lo: V3, hi: V3) -> Vec<(usize, f64)> {
        let g = &self.ls[0]; let cs = g.corners(); let mut out = vec![]; for more in [1e-3, 0.5001, 1.0] { let r = |a: usize| (((lo.at(a) / self.h - more).ceil().max(0.0)) as i64, (hi.at(a) / self.h + more).floor().min(g.n[a] as f64) as i64); let ((x0, x1), (y0, y1), (z0, z1)) = (r(0), r(1), r(2)); for k in z0..=z1 { for j in y0..=y1 { for i in x0..=x1 { let q = g.at(i as usize, j as usize, k as usize); let w: f32 = cs.iter().map(|c| g.e[q - c]).sum(); if w > 0.0 { out.push((q, w as f64)); } } } } if !out.is_empty() { break; } } out
    }
    /// Holds everything solid in a box, or moves it `by` that much and holds it there.
    pub fn hold(&mut self, lo: V3, hi: V3, ways: [bool; 3], by: V3) -> usize { let n = self.near(lo, hi); let g = &mut self.ls[0]; for (q, _) in &n { for d in 0..3 { if ways[d] { g.held[d * g.len + q] = true; self.x[d * g.len + q] = by.at(d); } } } self.ls.truncate(1); self.set = false; self.seen.take(); n.len() }
    pub fn push(&mut self, lo: V3, hi: V3, f: V3) -> usize { let n = self.near(lo, hi); let len = self.ls[0].len; let t: f64 = n.iter().map(|x| x.1).sum(); for (q, w) in &n { for d in 0..3 { self.b[d * len + q] += f.at(d) * w / t; } } self.set = false; n.len() }
    /// Throws away cubes that no chain of touching faces joins to a held point. Gives back how many went.
    pub fn loose(&mut self) -> usize {
        let g = &mut self.ls[0]; let cs = g.corners(); let step = [1isize, -1, g.sx as isize, -(g.sx as isize), g.sy as isize, -(g.sy as isize)]; let mut seen = vec![false; g.len]; let mut todo = vec![]; for (i, h) in g.held.iter().enumerate() { if *h { let q = i % g.len; for c in cs { let o = q - c; if g.e[o] > 0.0 && !seen[o] { seen[o] = true; todo.push(o); } } } }
        while let Some(q) = todo.pop() { for s in step { let o = (q as isize + s) as usize; if g.e[o] > 0.0 && !seen[o] { seen[o] = true; todo.push(o); } } } let mut n = 0; for (e, s) in g.e.iter_mut().zip(&seen) { if *e > 0.0 && !s { *e = 0.0; n += 1; } } self.set = false; self.seen.take(); n
    }
    pub(super) fn ready(&mut self) {
        if self.set { return; } self.set = true;
        while self.ls.len() < 9 { let f = self.ls.last().unwrap(); if f.n.iter().map(|v| v + 1).product::<usize>() <= 90 { break; } let mut c = Grid::new(f.n.map(|v| v.div_ceil(2))); if c.n == f.n { break; } c.tied = vec![0.0; c.len * 3]; self.ls.push(c); }
        // An eighth of the volume and twice the edge for the amount, then how far off centre and how widely spread.
        for l in 1..self.ls.len() { let (a, b) = self.ls.split_at_mut(l); let (f, c) = (&a[l - 1], &mut b[0]); c.e.fill(0.0); c.lie.resize(7, vec![]); for v in &mut c.lie { v.clear(); v.resize(c.len, 0.0); } for k in 0..f.n[2] { for j in 0..f.n[1] { let (o, q) = (f.at(0, j, k), c.at(0, j / 2, k / 2)); for i in 0..f.n[0] { let e = f.e[o + i] * 0.25; if e == 0.0 { continue; } let q = q + i / 2; c.e[q] += e; for (d, odd) in [i % 2, j % 2, k % 2].into_iter().enumerate() { let s = if odd == 1 { 0.5f32 } else { -0.5 }; let (a, b) = if f.lie.is_empty() { (0.0, e / 3.0) } else { (f.lie[d][o + i] * 0.25, f.lie[3 + d][o + i] * 0.25) }; c.lie[d][q] += s * e + 0.5 * a; c.lie[3 + d][q] += 0.25 * e + s * a + 0.25 * b; } } } } }
        for c in &mut self.ls[1..] { for q in 0..c.len { let e = c.e[q]; if e == 0.0 { continue; } let b: [f32; 3] = std::array::from_fn(|d| c.lie[3 + d][q]); let t: f32 = (0..3).map(|d| c.lie[d][q] * c.lie[d][q] / b[d]).sum(); if t > 0.998 * e { let k = (0.998 * e / t).sqrt(); for d in 0..3 { c.lie[d][q] *= k; } } c.lie[6][q] = 3.0 * (b[0] * b[1] + b[1] * b[2] + b[2] * b[0]) / e; } } // never let the three together outweigh what's there
        // A held point rarely lands on a point of the coarser grids. There it becomes a spring to the ground, as stiff as the cubes between it and whatever is free.
        for l in 0..self.ls.len() { self.ls[l].ready(&self.cube); let (a, b) = self.ls.split_at_mut(l + 1); let (g, Some(c)) = (&mut a[l], b.first_mut()) else { break }; if l == 0 { g.t.fill(0.0); let cs = g.corners(); let mut near: Vec<usize> = g.stuck.iter().flat_map(|q| cs.map(|c| *q as usize % g.len - c)).filter(|q| g.e[*q] != 0.0).collect(); near.sort_unstable(); near.dedup(); for q in near { for d in 0..3 { let o = d * g.len + q; let n = cs.iter().filter(|c| g.held[o + *c]).count(); if n > 0 && n < 8 { let k = g.e[q] * self.cube.diag as f32 * (8 - n) as f32 / 8.0 * 3.0; for c in cs { if g.held[o + c] { g.t[o + c] += k; } } } } } } else { g.t.copy_from_slice(&g.tied); }
            c.rows = vec![(0, c.len as u32)]; g.swap(c, false); c.tied.copy_from_slice(&c.r); }
        // The finest grid that can be solved outright for about the price of one round takes over from there down. Slender parts need it: cubes fatter than the part make it look far too stiff.
        let room = (self.live() as u64 * 600).max(3_000_000); self.low = self.ls.len() - 1; for l in 1..self.ls.len() { if let Some(s) = Sky::new(&self.ls[l], &self.cube, if l + 1 == self.ls.len() { u64::MAX } else { room }) { self.low = l; self.small = s; break; } }
        let g = &self.ls[0]; let mut s = 0.0; for i in 0..g.len * 3 { if g.inv[i] != 0.0 { s += self.b[i] * self.b[i]; } else if !g.held[i] { self.x[i] = 0.0; } } self.size = s.sqrt();
    }
    /// One round of the multigrid helper: what's left over in `ls[l].r`, the answer in `ls[l].x`.
    pub(super) fn cycle(&mut self, l: usize) {
        if l == self.low { self.small.solve(&mut self.ls[l]); return; }
        let m = [2, 2, 6, 14][l.min(3)]; // on the small grids a cube is fatter than a thin wall, which then settles slowly; pushes cost next to nothing there
        let (a, b) = self.ls.split_at_mut(l + 1); let (g, c) = (&mut a[l], &mut b[0]); g.settle(&self.cube, m, true); g.feel(&self.cube); { let Grid { r, t, rows, len, .. } = g; for d in 0..3 { for &(a, b) in rows.iter() { let s = d * *len + a as usize..d * *len + b as usize; for (t, r) in t[s.clone()].iter_mut().zip(&r[s]) { *t = r - *t; } } } }
        g.swap(c, false); if l == 1 { self.dwell(2) } else { self.cycle(l + 1) } let (a, b) = self.ls.split_at_mut(l + 1); let g = &mut a[l]; g.swap(&mut b[0], true); g.settle(&self.cube, m, false);
    }
    /// The same for the third grid, which thin walls lean on most: it goes round up to eight times, each time straight towards what is still missing (conjugate gradients), until a tenth is left.
    pub(super) fn dwell(&mut self, l: usize) {
        if l >= self.low { return self.cycle(l); } let mut r = self.ls[l].r.clone(); let n = r.len(); let (mut x, mut p, mut w) = (vec![0.0f32; n], vec![0.0f32; n], vec![0.0f32; n]); let (mut rz, mut a) = (1.0f32, 0.0f32); let spans: Vec<_> = self.ls[l].spans().collect();
        let dot = |a: &[f32], b: &[f32]| -> f32 { spans.iter().map(|s| a[s.clone()].iter().zip(&b[s.clone()]).map(|(a, b)| a * b).sum::<f32>()).sum() }; let first = dot(&r, &r);
        for it in 0..8 { self.cycle(l); let g = &mut self.ls[l]; let k = if it == 0 { 0.0 } else { -a * dot(&g.x, &w) / rz }; rz = dot(&r, &g.x); for s in &spans { for (p, z) in p[s.clone()].iter_mut().zip(&g.x[s.clone()]) { *p = z + k * *p; } } std::mem::swap(&mut g.x, &mut p); g.feel(&self.cube); std::mem::swap(&mut g.x, &mut p); w.copy_from_slice(&g.t); let pw = dot(&p, &w); if !(pw > 0.0 && rz > 0.0) { break; } a = rz / pw;
            for s in &spans { for (x, p) in x[s.clone()].iter_mut().zip(&p[s.clone()]) { *x += a * p; } for (r, w) in r[s.clone()].iter_mut().zip(&w[s.clone()]) { *r -= a * w; } } if dot(&r, &r) < 0.01 * first { break; } g.r.copy_from_slice(&r); }
        self.ls[l].x.copy_from_slice(&x);
    }
    /// Works out how far everything moves, starting from the last answer, until no more than a `tol` share of the strain energy is thought to be missing. Gives back the rounds it took and that share.
    /// Each round wins back a known bit of energy (Hestenes and Stiefel, 1952). How fast those bits shrink says how much is still to come, which is what stress and movement depend on.
    pub fn solve(&mut self, tol: f64, most: usize) -> (usize, f64) {
        self.seen.take();
        self.ready(); let n = self.x.len(); let spans: Vec<_> = self.ls[0].spans().collect(); let (mut p, mut w) = (vec![0.0f64; n], vec![0.0f32; n]); let mut wide = vec![0.0f64; n]; let (mut rz, mut left, mut was, mut since) = (1.0f64, 1.0f64, f64::INFINITY, 0); let mut won = vec![0.0f64]; let (mut whole, mut short) = (0.0f64, 1.0f64);
        let dot = |a: &[f32], b: &[f32]| -> f64 { spans.iter().map(|s| { let mut t = [0.0f32; 4]; for (a, b) in a[s.clone()].chunks_exact(4).zip(b[s.clone()].chunks_exact(4)) { for i in 0..4 { t[i] += a[i] * b[i]; } } t.iter().sum::<f32>() as f64 }).sum() };
        // Quick sums drift, so every so often what's left over is worked out afresh with careful ones.
        let (mut fresh, mut start, mut back) = (true, true, 0.0f64);
        loop { let it = won.len() - 1;
            if fresh { self.ls[0].mul(&self.cube, &self.x, &mut wide); let g = &mut self.ls[0]; let mut t = 0.0; for s in &spans { for i in s.clone() { wide[i] = if g.inv[i] != 0.0 { self.b[i] - wide[i] } else { 0.0 }; t += wide[i] * wide[i]; } } if self.size == 0.0 { self.size = t.sqrt(); } if t == 0.0 { return (0, 0.0); } let k = 1.0 / self.size; for s in &spans { for i in s.clone() { g.r[i] = (wide[i] * k) as f32; } } start = t.sqrt() * k > left * 2.0 || it == 0; left = t.sqrt() * k; since = 0; if left > was * 0.5 && left < 1e-5 { break; } was = left; }
            self.cycle(0); let new = dot(&self.ls[0].r, &self.ls[0].x); let k = if start { 0.0 } else { -back * dot(&w, &self.ls[0].x) / rz }; rz = new; start = false; { let z = &self.ls[0].x; for s in &spans { for (p, z) in p[s.clone()].iter_mut().zip(&z[s.clone()]) { *p = *z as f64 + k * *p; } } }
            self.ls[0].mul(&self.cube, &p, &mut w); let a = rz / spans.iter().map(|s| { let mut t = [0.0f64; 4]; for (a, b) in p[s.clone()].chunks_exact(4).zip(w[s.clone()].chunks_exact(4)) { for i in 0..4 { t[i] += a[i] * b[i] as f64; } } t.iter().sum::<f64>() }).sum::<f64>(); if !a.is_finite() { break; }
            let go = a * self.size; back = a; let g = &mut self.ls[0]; for s in &spans { for (x, p) in self.x[s.clone()].iter_mut().zip(&p[s.clone()]) { *x += go * p; } for (r, w) in g.r[s.clone()].iter_mut().zip(&w[s.clone()]) { *r -= a as f32 * w; } }
            won.push(won[it] + a * rz * self.size * self.size); let it = it + 1; since += 1; left = dot(&self.ls[0].r, &self.ls[0].r).sqrt();
            let d = (it / 3).max(1); if it >= 3 { let (new, old) = (won[it] - won[it - d], won[it - d] - won[it.saturating_sub(2 * d)]); let k = new / old; let more = if k < 0.95 { new * k / (1.0 - k) } else { new * 20.0 }; if more < tol * whole.max(won[it]) || it >= most { whole = self.energy(); short = more / whole.max(1e-300); if short < tol || it >= most { break; } } } else if it >= most { break; }
            fresh = since >= 40;
        }
        // Something that can swing or slide freely never settles, whatever the energy says. Then what's still pushing on it is no small thing.
        { self.ls[0].mul(&self.cube, &self.x, &mut wide); let g = &self.ls[0]; let mut t = 0.0f64; for s in &spans { for i in s.clone() { if g.inv[i] != 0.0 { let r = self.b[i] - wide[i]; t += r * r; } } } let off = t.sqrt() / self.size; if !(whole > 0.0) || !off.is_finite() { short = 1.0; } else if off > 1e3 { short = short.max(off); } }
        (won.len() - 1, short)
    }
    /// Energy stored in the bent material, twice over: force times movement.
    pub(super) fn energy(&self) -> f64 { self.work().iter().zip(&self.ls[0].e).map(|(w, e)| (w * e) as f64).sum() }
    pub fn live(&self) -> usize { self.ls[0].e.iter().filter(|v| **v != 0.0).count() }
    /// How each point moves, in the same order as `solid::Block`.
    pub fn moves(&self) -> Vec<f64> { let g = &self.ls[0]; let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity((nx + 1) * (ny + 1) * (nz + 1) * 3); for k in 0..=nz { for j in 0..=ny { for i in 0..=nx { for c in 0..3 { let q = c * g.len + g.at(i, j, k); o.push(if g.inv.get(q).is_some_and(|v| *v != 0.0) || g.held[q] { self.x[q] } else { 0.0 }); } } } } o }
    /// What a held box has to push back with.
    pub fn pull(&mut self, lo: V3, hi: V3) -> V3 { let at = self.near(lo, hi); let g = &mut self.ls[0]; let stuck = std::mem::take(&mut g.stuck); let mut y = vec![0.0f64; self.x.len()]; g.mul(&self.cube, &self.x, &mut y); g.stuck = stuck; let s = |d: usize| at.iter().map(|(q, _)| y[d * g.len + q] - self.b[d * g.len + q]).sum::<f64>(); v3(s(0), s(1), s(2)) }
    /// How hard each cube would work for one unit of stiffness, indexed like the grid.
    pub(super) fn work(&self) -> Vec<f32> { let g = &self.ls[0]; let cs = g.corners(); let k = self.cube.k.map(<f32 as Num>::W::all); let mut o = vec![0.0f32; g.len]; for &p in &g.runs { let p = p as usize; unsafe { let u = Cube::read::<f64, f32>(self.x.as_ptr().add(p), g.len, &cs); let f = Cube::push::<f32>(&k, &u); let mut s = <f32 as Num>::W::all(0.0); for c in 0..3 { for q in 1..8 { s = s.add(u[c][q].mul(f[c][q])); } } s.put(o.as_mut_ptr().add(p)); } } o }
    /// Stress in the material at every point, averaged over the cubes that meet there: xx yy zz xy xz yz, and how many cubes' worth of material that was.
    pub(super) fn stress(&self) -> &[[f32; 7]] { self.seen.get_or_init(|| self.stresses()) }
    pub(super) fn stresses(&self) -> Vec<[f32; 7]> {
        let g = &self.ls[0]; let cs = g.corners(); let mut o = vec![[0.0f32; 7]; g.len]; let nu = self.nu as f32; let r = nu / (1.0 - nu); let l = nu / ((1.0 + nu) * (1.0 - 2.0 * nu)) * self.e as f32; let m = 0.5 / (1.0 + nu) * self.e as f32; let scale = (1.0 / (4.0 * self.h)) as f32; let whole = (1.0 / (self.e * self.h)) as f32;
        for &p in &g.runs { let p = p as usize; let mut a = [[[0.0f32; 4]; 8]; 3]; unsafe { let u = Cube::read::<f64, f32>(self.x.as_ptr().add(p), g.len, &cs); for c in 0..3 { for q in 1..8 { u[c][q].put(a[c][q].as_mut_ptr()); } } }
            for w in 0..4 { let f = g.e[p + w] * whole; if f == 0.0 { continue; } let [x, y, z] = [0, 1, 2].map(|c| [0, 1, 2, 3, 4, 5, 6, 7].map(|q| a[c][q][w] * scale));
                for (i, c) in cs.iter().enumerate() { let s = |b: usize| if i >> b & 1 == 1 { 1.0f32 } else { -1.0 }; let (u, v, w_) = (s(0), s(1), s(2));
                    let e = [x[1] + x[3] * v + x[5] * w_ + x[7] * v * w_ - r * (y[3] + z[5]) * u, y[2] + y[3] * u + y[6] * w_ + y[7] * u * w_ - r * (x[3] + z[6]) * v, z[4] + z[5] * u + z[6] * v + z[7] * u * v - r * (x[5] + y[6]) * w_]; let t = l * (e[0] + e[1] + e[2]);
                    let k = [t + 2.0 * m * e[0], t + 2.0 * m * e[1], t + 2.0 * m * e[2], m * (x[2] + y[1] + (x[6] + y[5]) * w_ + (x[7] * u + y[7] * v) * w_), m * (x[4] + z[1] + (x[6] + z[3]) * v + (x[7] * u + z[7] * w_) * v), m * (y[4] + z[2] + (y[5] + z[3]) * u + (y[7] * v + z[7] * w_) * u)];
                    let n = &mut o[p + w + c]; for j in 0..6 { n[j] += f * k[j]; } n[6] += f; } } }
        for n in &mut o { if n[6] > 0.0 { let k = 1.0 / n[6]; for j in 0..6 { n[j] *= k; } } } o
    }
    /// One number for how close a point is to its limit. Layers hold on to each other with only `bond` of the strength they have along themselves, so pulling them apart or sliding them counts for more.
    pub(super) fn felt(s: &[f32; 7], bond: f32) -> [f32; 3] {
        let [a, b, c, d, e, f, _] = *s; let mises = (0.5 * ((a - b) * (a - b) + (b - c) * (b - c) + (c - a) * (c - a)) + 3.0 * (d * d + e * e + f * f)).sqrt(); let k = 1.0 / bond; let part = |n: f32, t: f32| mises.max((n.max(0.0) * n.max(0.0) + 3.0 * t).sqrt() * k); if bond >= 1.0 { [mises; 3] } else { [part(a, d * d + e * e), part(b, d * d + f * f), part(c, e * e + f * f)] }
    }
    /// How hard the hardest-worked material is working. A sharp corner reads higher the finer you look, so the worst half per cent of points is left out, unless
    /// it covers more ground than a `spread`-wide box (metres): then the average over that box counts, so a thin neck can't hide.
    pub fn hurt(&self, bond: f64, spread: f64) -> Hurt {
        let g = &self.ls[0]; let s = self.stress(); let mut out = Hurt { far: self.far(), give: self.x.iter().zip(&self.b).map(|(x, b)| x * b).sum(), ..Default::default() }; let body = self.body(&s); let ids = self.counts(&body); if ids.is_empty() { return out; } let r = ((spread / self.h - 1.0) * 0.5).max(0.0);
        let all: Vec<[f32; 3]> = ids.iter().map(|&i| Press::felt(&s[i], bond as f32)).collect(); let mut w = vec![0.0f32; g.len]; for &i in &ids { w[i] = body[i]; } let w = g.blur(w, r);
        for a in 0..if bond >= 1.0 { 1 } else { 3 } { (out.peak[a], out.worst[a], out.at[a]) = self.top(&ids, all.iter().map(|x| x[a]).collect(), &body, &w, r); }
        if bond >= 1.0 { out.worst = [out.worst[0]; 3]; out.peak = [out.peak[0]; 3]; out.at = [out.at[0]; 3]; } out
    }
    /// The points whose stress means something: those with a whole cube's worth of the part round them, and those in a neck or a web thinner than a cube.
    /// A sliver at the edge of something solid has solid beside it. A neck carries on both ways along itself with nothing solid to either side.
    fn counts(&self, body: &[f32]) -> Vec<usize> { (0..self.ls[0].len).filter(|&i| body[i] >= 0.99 || self.neck(body, i)).collect() }
    fn neck(&self, body: &[f32], i: usize) -> bool {
        if !(body[i] > 0.0 && body[i] < 0.99) { return false; } let g = &self.ls[0]; let s = [1isize, g.sx as isize, g.sy as isize]; let at = |o: isize| { let q = i as isize + o; if q < 0 || q as usize >= body.len() { 0.0 } else { body[q as usize] } };
        (0..3).any(|d| { let (a, b) = (s[(d + 1) % 3], s[(d + 2) % 3]); at(s[d]) > 0.0 && at(-s[d]) > 0.0 && (-1..=1isize).all(|j| (-1..=1isize).all(|k| at(j * a + k * b) < 0.99)) })
    }
    /// How many cubes thick the part is at a point, the thinnest way through, up to `most`.
    fn slim(&self, body: &[f32], i: usize, most: usize) -> usize { let g = &self.ls[0]; [1, g.sx, g.sy].into_iter().map(|s| { let up = (1..=most).take_while(|k| body.get(i + k * s).is_some_and(|b| *b > 0.0)).count(); let down = (1..=most).take_while(|k| i >= k * s && body[i - k * s] > 0.0).count(); up + down }).min().unwrap() }
    /// The very most of `all` (one number for each point in `ids`), the most that counts, and where that is.
    pub(super) fn top(&self, ids: &[usize], all: Vec<f32>, body: &[f32], w: &[f32], r: f64) -> (f64, f64, V3) {
        let g = &self.ls[0]; let mut e = vec![0.0f32; g.len]; for (&i, x) in ids.iter().zip(&all) { e[i] = x * body[i]; } let e = g.blur(e, r); let (at, wide) = ids.iter().map(|&i| (i, e[i] / w[i])).fold((ids[0], 0.0f32), |m, x| if x.1 > m.1 { x } else { m });
        // Averaging over a box wider than the part is thick would hide how hard its skin works when it bends, so there the box shrinks: to a quarter of the thickness where the part is no thicker than the box, and less and less up to twice that. In a neck thinner than a cube nothing's averaged.
        let (mut at, mut wide) = (at, wide); let across = 2.0 * r + 1.0; let most = (2.0 * across).ceil() as usize; let mut tough = vec![0.0f32; if r > 0.0 { g.len } else { 0 }]; if r > 0.0 { for (&i, x) in ids.iter().zip(&all) { tough[i] = *x; } }
        for (&i, x) in ids.iter().zip(&all) { if *x <= wide { continue; } let mean = if body[i] < 0.99 { *x } else if r > 0.0 { let t = self.slim(body, i, most) as f64; if t >= 2.0 * across { continue; } let wide = if t <= across { 0.25 * t } else { 0.25 * across + 0.75 * (t - across) }; let r = ((wide - 1.0) * 0.5).max(0.0); let n = r.ceil() as isize; let reach = |k: isize| (r - (k.abs() - 1) as f64).clamp(0.0, 1.0) as f32;
                let (mut top, mut all) = (0.0f32, 0.0f32); for a in -n..=n { for b in -n..=n { for c in -n..=n { let q = i as isize + a + b * g.sx as isize + c * g.sy as isize; if q < 0 || q as usize >= g.len { continue; } let q = q as usize; if tough[q] > 0.0 { let k = reach(a) * reach(b) * reach(c) * body[q]; top += k * tough[q]; all += k; } } } } top / all.max(1e-30) } else { continue }; if mean > wide { wide = mean; at = i; } }
        let mut v = all; let n = v.len(); let most = v.iter().copied().fold(0.0, f32::max); let k = ((n as f64 * 0.995) as usize).min(n - 1); let q = *v.select_nth_unstable_by(k, |a, b| a.total_cmp(b)).1; let p = at - g.at(0, 0, 0); (most as f64, q.max(wide) as f64, v3((p % g.sy % g.sx) as f64, (p % g.sy / g.sx) as f64, (p / g.sy) as f64) * self.h)
    }
    /// The same as `felt`, for layers that lie across any direction `n` (of length one).
    pub(super) fn across(s: &[f32; 7], k: f32, n: [f32; 3]) -> f32 {
        let [a, b, c, d, e, f, _] = *s; let mises = (0.5 * ((a - b) * (a - b) + (b - c) * (b - c) + (c - a) * (c - a)) + 3.0 * (d * d + e * e + f * f)).sqrt(); if k <= 1.0 { return mises; }
        let t = [a * n[0] + d * n[1] + e * n[2], d * n[0] + b * n[1] + f * n[2], e * n[0] + f * n[1] + c * n[2]]; let p = t[0] * n[0] + t[1] * n[1] + t[2] * n[2]; let q = (t[0] * t[0] + t[1] * t[1] + t[2] * t[2] - p * p).max(0.0); mises.max((p.max(0.0) * p.max(0.0) + 3.0 * q).sqrt() * k)
    }
    /// `hurt` for a part whose layers lie across `n`, whichever way that points. All three of each are the same.
    pub fn hurt_across(&self, bond: f64, spread: f64, n: V3) -> Hurt {
        let g = &self.ls[0]; let s = self.stress(); let mut out = Hurt { far: self.far(), give: self.x.iter().zip(&self.b).map(|(x, b)| x * b).sum(), ..Default::default() }; let body = self.body(&s); let ids = self.counts(&body); if ids.is_empty() { return out; }
        let (k, n) = ((1.0 / bond) as f32, [n.x as f32, n.y as f32, n.z as f32]); let r = ((spread / self.h - 1.0) * 0.5).max(0.0); let mut w = vec![0.0f32; g.len]; for &i in &ids { w[i] = body[i]; } let w = g.blur(w, r); let (most, worst, at) = self.top(&ids, ids.iter().map(|&i| Press::across(&s[i], k, n)).collect(), &body, &w, r); out.peak = [most; 3]; out.worst = [worst; 3]; out.at = [at; 3];
        let q = &s[g.at((at.x / self.h).round() as usize, (at.y / self.h).round() as usize, (at.z / self.h).round() as usize)]; out.layers = Press::across(q, k, n) > 1.02 * Press::across(q, 1.0, n); out
    }
    /// `points` for layers that lie across `n`.
    pub fn points_across(&self, bond: f64, n: V3) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let body = self.body(&s); let (m, k, n) = (self.n, (1.0 / bond) as f32, [n.x as f32, n.y as f32, n.z as f32]); let mut o = Vec::with_capacity((m[0] + 1) * (m[1] + 1) * (m[2] + 1)); for z in 0..=m[2] { for y in 0..=m[1] { for x in 0..=m[0] { let q = g.at(x, y, z); o.push(if body[q] >= 0.99 { Press::across(&s[q], k, n) } else { 0.0 }); } } } o }
    /// How hard the material at every point is working, as `hurt` counts it, with the layers lying across axis `up`. In the same order as `solid::Block`. Nothing where there's no more than a sliver.
    pub fn points(&self, bond: f64, up: usize) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let body = self.body(&s); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity((nx + 1) * (ny + 1) * (nz + 1)); for k in 0..=nz { for j in 0..=ny { for i in 0..=nx { let q = g.at(i, j, k); o.push(if body[q] >= 0.99 { Press::felt(&s[q], bond as f32)[up] } else { 0.0 }); } } } o }
    /// Plain von Mises stress at every point, in the same order as `solid::Block`.
    pub fn mises(&self) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity((nx + 1) * (ny + 1) * (nz + 1)); for k in 0..=nz { for j in 0..=ny { for i in 0..=nx { o.push(Press::felt(&s[g.at(i, j, k)], 1.0)[0]); } } } o }
    /// The farthest any solid point moves.
    pub fn far(&self) -> f64 { let g = &self.ls[0]; let l = g.len; g.rows.iter().flat_map(|&(a, b)| a as usize..b as usize).map(|i| self.x[i] * self.x[i] + self.x[l + i] * self.x[l + i] + self.x[2 * l + i] * self.x[2 * l + i]).fold(0.0, f64::max).sqrt() }
    /// Keeps the `keep` share of material that does the most work (density cubed for stiffness, as in solid.rs). `there` is how much of each cube there was to begin with, `stay` marks the ones that can't go. `from` is an earlier answer to carry on from.
    /// `deep` says how far under the surface each cube lies: those less than `thin` down follow the ones below them, so cuts run square to the outside and leave no skin thinner than that. Tells how stiff it is after each round.
    pub fn lighten(&mut self, there: &[f32], stay: &[u8], deep: &[f32], thin: f32, keep: f64, rounds: usize, from: Option<&[f32]>, mut tell: impl FnMut(usize, f64)) -> Result<Vec<f32>, String> {
        let g = &self.ls[0]; let [nx, ny, nz] = self.n; let mut live: Vec<(usize, usize, f32, bool)> = vec![]; for k in 0..nz { for j in 0..ny { for i in 0..nx { let c = (k * ny + j) * nx + i; if there[c] > 0.0 { live.push((c, g.at(i, j, k), there[c], stay[c] != 0)); } } } }
        let (all, fixed) = live.iter().fold((0.0f64, 0.0f64), |(a, b), l| (a + l.2 as f64, b + if l.3 { l.2 as f64 } else { 0.0 })); if all <= fixed { return Err("there is nothing it may take away".into()); } let start = ((keep * all - fixed) / (all - fixed)).max(0.02) as f32;
        // Who follows whom, the deepest first, and how much material each leader answers for.
        let mut place = vec![u32::MAX; there.len()]; for (i, l) in live.iter().enumerate() { place[l.0] = i as u32; } let mut follow: Vec<(f32, usize, [(usize, f32); 3])> = vec![]; for (i, l) in live.iter().enumerate() { if l.3 || deep[l.0] >= thin { continue; } let (x, y, z) = (l.0 % nx, l.0 / nx % ny, l.0 / nx / ny); let mut to = [(0usize, 0.0f32); 3]; for (t, (i, n, step)) in to.iter_mut().zip([(x, nx, 1), (y, ny, nx), (z, nz, nx * ny)]) { for o in [(i > 0).then(|| l.0 - step), (i + 1 < n).then(|| l.0 + step)].into_iter().flatten() { let w = deep[o] - deep[l.0]; if place[o] != u32::MAX && w > t.1 { *t = (place[o] as usize, w); } } } let s = to[0].1 + to[1].1 + to[2].1; if s > 0.0 { follow.push((deep[l.0], i, to.map(|(o, w)| (o, w / s)))); } }
        follow.sort_unstable_by(|a, b| b.0.total_cmp(&a.0)); let mut load: Vec<f32> = live.iter().map(|l| l.2).collect(); for (_, i, to) in follow.iter().rev() { let v = std::mem::take(&mut load[*i]); for (o, w) in to { load[*o] += v * w; } } let fixed: f64 = live.iter().zip(&load).map(|(l, w)| if l.3 { *w as f64 } else { 0.0 }).sum(); let want = (keep * all - fixed).max(0.02 * (all - fixed));
        let (len, sx, sy) = (g.len, g.sx as isize, g.sy as isize); let mut d = vec![0.0f32; len]; for l in &live { d[l.1] = if l.3 { 1.0 } else { from.map_or(start, |f| f[l.0].clamp(0.001, 1.0)) }; }
        let near: Vec<(isize, f32)> = (-1..=1isize).flat_map(|a| (-1..=1isize).flat_map(move |b| (-1..=1isize).map(move |c| (a + b * sx + c * sy, 1.6 - ((a * a + b * b + c * c) as f32).sqrt())))).filter(|x| x.1 > 0.0).collect(); let mut around = vec![0.0f32; live.len()]; for (l, w) in live.iter().zip(&mut around) { *w = near.iter().map(|(o, w)| if d[(l.1 as isize + o) as usize] > 0.0 { *w } else { 0.0 }).sum(); }
        let k = (self.e * self.h) as f32; let mut gain = vec![0.0f32; len]; let mut pull = vec![0.0f32; live.len()]; let lead = |d: &mut [f32]| for (_, i, to) in &follow { d[live[*i].1] = to.iter().map(|(o, w)| d[live[*o].1] * w).sum(); }; lead(&mut d);
        for it in 0..rounds {
            let g = &mut self.ls[0]; for l in &live { let x = d[l.1]; g.e[l.1] = k * l.2 * (x * x * x).max(1e-3); } self.set = false; let (_, left) = self.solve(1e-3, 60); if left > 0.3 { return Err("a piece of it is floating loose".into()); }
            let w = self.work(); let mut stiff = 0.0f64; for l in &live { let x = d[l.1]; stiff += (l.2 * (x * x * x).max(1e-3) * w[l.1]) as f64; gain[l.1] = x * 3.0 * x * x * w[l.1]; } tell(it, stiff * self.e * self.h);
            for ((l, w), p) in live.iter().zip(&around).zip(&mut pull) { let s: f32 = near.iter().map(|(o, w)| w * gain[(l.1 as isize + o) as usize]).sum(); *p = s / (w * d[l.1].max(1e-3)) * l.2; }
            for (_, i, to) in follow.iter().rev() { let v = std::mem::take(&mut pull[*i]); for (o, w) in to { pull[*o] += v * w; } } for ((l, p), w) in live.iter().zip(&mut pull).zip(&load) { *p = if *w > 0.0 { (*p / w).sqrt() * d[l.1] } else { 0.0 }; }
            let top = pull.iter().copied().fold(0.0f32, f32::max).max(1e-30); let (mut lo, mut hi) = (0.0f32, 1e6 / top); let step = if it < rounds * 2 / 3 { 0.2f32 } else { 0.1 }; let next = |x: f32, p: f32, m: f32| (p * m).clamp((x - step).max(0.001), (x + step).min(1.0));
            for _ in 0..44 { let m = 0.5 * (lo + hi); let s: f64 = live.iter().zip(&pull).zip(&load).map(|((l, p), w)| if l.3 || *w == 0.0 { 0.0 } else { (w * next(d[l.1], *p, m)) as f64 }).sum(); if s < want { lo = m } else { hi = m } }
            let mut moved = 0.0f32; for ((l, p), w) in live.iter().zip(&pull).zip(&load) { if !l.3 && *w > 0.0 { let x = next(d[l.1], *p, hi); moved = moved.max((x - d[l.1]).abs()); d[l.1] = x; } } lead(&mut d); if moved < 0.02 { break; }
        }
        let mut out = vec![f32::NAN; there.len()]; for l in &live { out[l.0] = d[l.1]; } Ok(out)
    }
    /// How many times this load it could take before it buckles (infinite if nothing in it is being squashed), where it would bow out most, and the steps it took to find out.
    /// Pulling on something makes it stiffer against moving sideways and squashing makes it softer. It buckles when some shape has no stiffness left: K x = s G x, with G from the stress that `solve` found.
    /// Each step takes the best mix of where it is, what's still wrong with that sent through the multigrid helper, and the step before (LOBPCG, Knyazev 2001). So the answer comes down from above, and stops when a step gains less than a `tol` share, or less strictly if it's far above the `need` that matters.
    pub fn bow(&mut self, need: f64, tol: f64, most: usize) -> (f64, V3, usize) {
        self.ready(); let spans: Vec<_> = self.ls[0].spans().collect(); let nu = self.nu; let (l, m, k) = ((nu / ((1.0 + nu) * (1.0 - 2.0 * nu))) as f32, (0.5 / (1.0 + nu)) as f32, (-1.0 / (64.0 * self.h)) as f32);
        let s: Vec<[[f32; 4]; 6]> = { let g = &self.ls[0]; let cs = g.corners(); g.runs.iter().map(|&p| { let p = p as usize; let mut u = [[[0.0f32; 4]; 8]; 3]; unsafe { let r = Cube::read::<f64, f32>(self.x.as_ptr().add(p), g.len, &cs); for c in 0..3 { for q in 0..8 { r[c][q].put(u[c][q].as_mut_ptr()); } } } let [x, y, z] = &u; let mut o = [[0.0f32; 4]; 6]; for w in 0..4 { let e = g.e[p + w] * k; let t = l * (x[1][w] + y[2][w] + z[4][w]); let s = [t + 2.0 * m * x[1][w], t + 2.0 * m * y[2][w], t + 2.0 * m * z[4][w], m * (x[2][w] + y[1][w]), m * (x[4][w] + z[1][w]), m * (y[4][w] + z[2][w])]; for i in 0..6 { o[i][w] = e * s[i]; } } o }).collect() };
        // One direction: where every point goes, and what K and G make of that. Kept without the empty room.
        struct Way { x: Vec<f64>, k: Vec<f32>, g: Vec<f32> } let n: usize = spans.iter().map(|s| s.len()).sum(); let mut wide = vec![0.0f64; self.x.len()]; let mut out = vec![0.0f32; self.x.len()]; let keep = |v: &[f32]| { let mut o = Vec::with_capacity(n); for s in &spans { o.extend_from_slice(&v[s.clone()]); } o };
        let mut look = |p: &Press| { let g = &p.ls[0]; for s in &spans { for (w, x) in wide[s.clone()].iter_mut().zip(&g.x[s.clone()]) { *w = *x as f64; } } g.mul(&p.cube, &wide, &mut out); let k = keep(&out); g.sway(&s, &wide, &mut out); Way { x: keep(&g.x).iter().map(|v| *v as f64).collect(), k, g: keep(&out) } };
        fn dot(a: &[f64], b: &[f32]) -> f64 { let mut t = [0.0f64; 4]; let (p, q) = (a.chunks_exact(4), b.chunks_exact(4)); for (a, b) in p.zip(q) { for i in 0..4 { t[i] += a[i] * b[i] as f64; } } t.iter().sum() } // spans are always whole fours
        impl Way { fn add(&mut self, a: f64, o: &Way, b: f64) { for (x, y) in self.x.iter_mut().zip(&o.x) { *x = a * *x + b * y; } let (a, b) = (a as f32, b as f32); for (x, y) in self.k.iter_mut().zip(&o.k) { *x = a * *x + b * y; } for (x, y) in self.g.iter_mut().zip(&o.g) { *x = a * *x + b * y; } }
            fn unit(&mut self) -> bool { let s = dot(&self.x, &self.k).sqrt(); if !(s > 0.0 && s.is_finite()) { return false; } let k = 1.0 / s; for x in &mut self.x { *x *= k; } for x in self.k.iter_mut().chain(&mut self.g) { *x *= k as f32; } true } fn part(&mut self, o: &Way) { let c = dot(&self.x, &o.k); self.add(1.0, o, -c); } }
        { let g = &mut self.ls[0]; let mut rng = Rng::new(7); for s in &spans { for i in s.clone() { let v = rng.uni() as f32 - 0.5; g.r[i] = if g.inv[i] != 0.0 { v } else { 0.0 }; } } } self.cycle(0); let mut a = look(self); if !a.unit() { return (f64::INFINITY, V3::ZERO, 0); } let mut last: Option<Way> = None; let mut top = dot(&a.x, &a.g); let (mut calm, mut it) = (0, 0);
        while it < most && (calm < 2 || it < 6) { it += 1; // a small soft spot takes a few steps to show itself
            { let g = &mut self.ls[0]; let mut q = 0; let mut big = 0.0f32; for s in &spans { for i in s.clone() { let v = a.g[q] - top as f32 * a.k[q]; g.r[i] = v; big = big.max(v.abs()); q += 1; } } if big == 0.0 { break; } let k = 1.0 / big; for s in &spans { for v in &mut g.r[s.clone()] { *v *= k; } } } self.cycle(0); let mut w = look(self);
            w.part(&a); if let Some(p) = &mut last { p.part(&a); if !p.unit() { last = None; } } if let Some(p) = &last { w.part(p); w.part(&a); } if !w.unit() { break; }
            let mut all = vec![&a, &w]; all.extend(&last); let n = all.len(); let mut m = vec![0.0; n * n]; for i in 0..n { for j in 0..=i { let v = dot(&all[i].x, &all[j].g); m[i * n + j] = v; m[j * n + i] = v; } } let (val, vec) = crate::sym::eigen(&m, n); let c = |i: usize| vec[i * n + n - 1];
            let mut p = w; p.add(c(1), last.as_ref().unwrap_or(&a), if last.is_some() { c(2) } else { 0.0 }); a.add(c(0), &p, 1.0); last = Some(p); let new = val[n - 1]; calm = if new - top < tol * new.abs().max(1.0 / need) { calm + 1 } else { 0 }; top = new;
        }
        let g = &self.ls[0]; let (mut at, mut far) = (0, 0.0f64); let mut q = 0; let n = a.x.len() / 3; for &(p, e) in &g.rows { for i in p as usize..e as usize { let d = (0..3).map(|c| a.x[c * n + q].powi(2)).sum::<f64>(); if d > far { far = d; at = i; } q += 1; } }
        let q = at.max(g.at(0, 0, 0)) - g.at(0, 0, 0); (if top > 1e-9 { 1.0 / top } else { f64::INFINITY }, v3((q % g.sy % g.sx) as f64, (q % g.sy / g.sx) as f64, (q / g.sy) as f64) * self.h, it)
    }
    /// How hard each cube is being squashed, averaged over a box reaching `reach` cubes each way.
    pub fn squeeze(&self, reach: f64) -> Vec<f32> {
        let g = &self.ls[0]; let s = self.stress(); let cs = g.corners(); let least = |s: &[f32; 7]| { let [a, b, c, d, e, f, _] = *s; let m = (a + b + c) / 3.0; let (x, y, z) = (a - m, b - m, c - m); let q = d * d + e * e + f * f; let p = ((x * x + y * y + z * z + 2.0 * q) / 6.0).sqrt(); if p < 1e-9 { return m; } let r = (x * (y * z - f * f) - d * (d * z - f * e) + e * (d * f - y * e)) / (2.0 * p * p * p); m + 2.0 * p * (r.clamp(-1.0, 1.0).acos() / 3.0 + 2.094_395_1).cos() }; // smallest of the three main stresses
        let v: Vec<f32> = s.iter().map(|s| if s[6] > 0.0 { (-least(s)).max(0.0) } else { 0.0 }).collect(); let mut a = vec![0.0f32; g.len]; for &p in &g.runs { for q in p as usize..p as usize + 4 { if g.e[q] > 0.0 { a[q] = g.e[q] * cs.iter().map(|c| v[q + c]).sum::<f32>() * 0.125; } } } let (a, b) = (g.blur(a, reach), g.blur(g.e.clone(), reach)); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity(nx * ny * nz); for k in 0..nz { for j in 0..ny { for i in 0..nx { let q = g.at(i, j, k); o.push(if g.e[q] > 0.0 { a[q] / b[q] } else { 0.0 }); } } } o
    }
    /// How hard the material in each cube is working, as `hurt` counts it, with the layers lying across axis `up`. The worst of its corners.
    pub fn felt_by(&self, bond: f64, up: usize) -> Vec<f32> { let g = &self.ls[0]; let s = self.stress(); let cs = g.corners(); let f: Vec<f32> = s.iter().map(|s| if s[6] > 0.0 { Press::felt(s, bond as f32)[up] } else { 0.0 }).collect(); let [nx, ny, nz] = self.n; let mut o = Vec::with_capacity(nx * ny * nz); for k in 0..nz { for j in 0..ny { for i in 0..nx { let q = g.at(i, j, k); o.push(if g.e[q] > 0.0 { cs.iter().map(|c| f[q + c]).fold(0.0, f32::max) } else { 0.0 }); } } } o }
}

/// What a wall-sizing job is given for every cube: how deep it lies, how far it is from a pad, how much of it there is, and (for a hollow part) how wide the flat face it backs is.
pub struct Job<'a> { pub deep: &'a [f32], pub pad: &'a [f32], pub there: &'a [f32], pub wide: Option<&'a [f32]>, pub h: f32, pub kind: Option<Kind>, pub cell: f32, pub tall: f32, pub wall: [f32; 2], pub skin: [f32; 2], pub limit: f32, pub bond: f64, pub up: usize, /** How many times harder a flat wall could be squashed before it bows. */ pub spare: f32 }
impl Press {
    /// Thickens walls and skin wherever they work harder than `limit` and leaves them at their thinnest elsewhere, going round until it settles. Lengths are in the shape's own units. Gives back wall and skin for every cube.
    pub fn walls(&mut self, j: &Job, rounds: usize) -> Result<(Vec<f32>, Vec<f32>), String> {
        let n = j.deep.len(); let law = j.kind.map(|k| k.law()); let mut wall = vec![j.wall[0]; n]; let mut skin = vec![j.skin[0]; n]; let ramp = |d: f32| (0.5 - d / j.h).clamp(0.0, 1.0);
        for it in 0..rounds {
            let mut solid = vec![0.0f32; n]; let mut core = vec![0.0f32; n]; let mut fill = vec![0.0f32; n]; for c in 0..n { if j.there[c] <= 0.0 { continue; } let a = (if j.skin[1] > 0.0 { ramp(j.deep[c] - skin[c]) } else { 0.0 }).max(ramp(j.pad[c])); solid[c] = a; if let (Some(k), Some(l)) = (j.kind, law) { core[c] = k.share(wall[c] / j.cell, j.tall); fill[c] = j.there[c] * (a + (1.0 - a) * l.c * core[c].powf(l.n)); } else { fill[c] = j.there[c] * a; } if fill[c] < 0.004 { fill[c] = 0.0; } }
            self.stuff(&fill); self.loose(); let (_, left) = self.solve(1e-3, 80); if left > 0.3 { return Err("a piece of it is floating loose".into()); } if it + 1 == rounds { break; }
            let felt = self.felt_by(j.bond, j.up); let g = &self.ls[0]; let [nx, ny, nz] = self.n; let grid = |v: &dyn Fn(usize) -> f32| { let mut o = vec![0.0f32; g.len]; for k in 0..nz { for y in 0..ny { for x in 0..nx { o[g.at(x, y, k)] = v((k * ny + y) * nx + x); } } } o };
            // Each spot looks about for the hardest-worked material near it, so a wall is as thick all through as its worst face needs.
            let smooth = |want: &dyn Fn(usize) -> f32, sure: &dyn Fn(usize) -> f32, reach: f64| { let a = g.blur(grid(&|c| want(c).powi(6) * sure(c)), reach); let b = g.blur(grid(sure), reach); let mut o = vec![0.0f32; n]; for k in 0..nz { for y in 0..ny { for x in 0..nx { let q = g.at(x, y, k); o[(k * ny + y) * nx + x] = if b[q] > 0.0 { (a[q] / b[q]).powf(1.0 / 6.0) } else { 0.0 }; } } } o };
            if j.skin[1] > j.skin[0] { let r = ((j.skin[1] / j.h) as f64).clamp(1.0, 4.0); let next = smooth(&|c| skin[c] * felt[c] / j.limit, &|c| if solid[c] > 0.3 && ramp(j.pad[c]) < 0.5 { solid[c] } else { 0.0 }, r); for c in 0..n { let t = next[c].clamp(j.skin[0], j.skin[1]); skin[c] = skin[c] * 0.3 + t * 0.7; }
                if let Some(b) = j.wide { let s = self.squeeze((5.0 / j.h as f64).clamp(1.0, 8.0)); for c in 0..n { skin[c] = skin[c].max((b[c] * (j.spare * s[c] / (BOW * self.e as f32)).sqrt()).min(j.skin[1])); } } }
            if let Some(l) = law { let r = ((j.cell / j.h) as f64 * 0.35).clamp(1.0, 5.0); let next = smooth(&|c| { let s = core[c].max(0.02); let hard = l.peak * l.c * s.powf(l.n - 1.0) * felt[c]; wall[c] * (hard / j.limit) }, &|c| if j.there[c] > 0.3 && solid[c] < 0.7 { 1.0 - solid[c] } else { 0.0 }, r); for c in 0..n { let t = next[c].clamp(j.wall[0], j.wall[1]); wall[c] = wall[c] * 0.3 + t * 0.7; } }
        }
        for c in 0..n { if j.there[c] <= 0.0 { wall[c] = f32::NAN; skin[c] = f32::NAN; } } Ok((wall, skin))
    }
}
