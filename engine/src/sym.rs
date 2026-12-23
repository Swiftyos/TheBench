//! Symmetric matrices: a sparse one stored by rows from the first entry to the diagonal, and small dense eigenproblems.
#[derive(Clone)]
pub struct Sky { pub n: usize, start: Vec<usize>, ptr: Vec<usize>, a: Vec<f64> }
/// Two rows multiplied and added up, eight at a time so the processor can work on several at once.
#[inline] fn dot(a: &[f64], b: &[f64]) -> f64 {
    let (mut s, n) = ([0.0; 8], a.len().min(b.len())); let (a, b) = (&a[..n], &b[..n]); let (p, q) = (a.chunks_exact(8), b.chunks_exact(8)); let rest: f64 = p.remainder().iter().zip(q.remainder()).map(|(x, y)| x * y).sum();
    for (x, y) in p.zip(q) { for i in 0..8 { s[i] += x[i] * y[i]; } } rest + s.iter().sum::<f64>()
}
impl Sky {
    /// `start[i]` is the first column row `i` ever touches.
    pub fn new(start: Vec<usize>) -> Sky { let n = start.len(); let mut ptr = vec![0; n + 1]; for i in 0..n { ptr[i + 1] = ptr[i] + i - start[i] + 1; } let len = ptr[n]; Sky { n, start, ptr, a: vec![0.0; len] } }
    #[inline] fn ix(&self, i: usize, j: usize) -> usize { self.ptr[i] + j - self.start[i] }
    pub fn add(&mut self, i: usize, j: usize, x: f64) { let (i, j) = if i >= j { (i, j) } else { (j, i) }; let k = self.ix(i, j); self.a[k] += x; }
    pub fn mul(&self, x: &[f64]) -> Vec<f64> {
        let mut y = vec![0.0; self.n];
        for i in 0..self.n { let row = &self.a[self.ptr[i]..self.ptr[i + 1]]; let s = self.start[i]; let mut t = 0.0; for (k, a) in row[..i - s].iter().enumerate() { t += a * x[s + k]; y[s + k] += a * x[i]; } y[i] += t + row[i - s] * x[i]; }
        y
    }
    pub fn plus(&self, o: &Sky, k: f64) -> Sky { let mut s = self.clone(); for (a, b) in s.a.iter_mut().zip(&o.a) { *a += k * b; } s }
    /// Cholesky in place. Fails with the row that has nothing holding it.
    pub fn factor(&mut self) -> Result<(), usize> {
        let big = (0..self.n).map(|i| self.a[self.ptr[i + 1] - 1].abs()).fold(0.0, f64::max);
        for i in 0..self.n {
            let si = self.start[i];
            for j in si..=i {
                let sj = self.start[j]; let s = si.max(sj); let (pi, pj) = (self.ptr[i] + s - si, self.ptr[j] + s - sj); let len = j - s;
                let mut x = self.a[self.ptr[i] + j - si];
                x -= dot(&self.a[pi..pi + len], &self.a[pj..pj + len]);
                let k = self.ptr[i] + j - si;
                if i == j { if !(x >= big * 1e-13) { return Err(i); } self.a[k] = x.sqrt(); } else { self.a[k] = x / self.a[self.ptr[j + 1] - 1]; }
            }
        }
        Ok(())
    }
    /// Every number without its sign.
    pub fn sizes(&self) -> Sky { let mut s = self.clone(); s.a.iter_mut().for_each(|x| *x = x.abs()); s }
    /// How many of its eigenvalues are below zero: as many as there are minus signs when it's split into L D L' (Sylvester).
    pub fn minus(mut self) -> usize {
        let mut d = vec![0.0; self.n]; let mut count = 0; let big = (0..self.n).map(|i| self.a[self.ptr[i + 1] - 1].abs()).fold(0.0, f64::max).max(1e-300);
        for i in 0..self.n {
            let si = self.start[i]; // row i holds L times D until the row is done
            for j in si..i { let sj = self.start[j]; let s = si.max(sj); let (pi, pj) = (self.ptr[i] + s - si, self.ptr[j] + s - sj); let mut x = self.a[self.ptr[i] + j - si]; for k in 0..j - s { x -= self.a[pi + k] * self.a[pj + k]; } let k = self.ptr[i] + j - si; self.a[k] = x; }
            let at = self.ptr[i]; let mut x = self.a[self.ptr[i + 1] - 1]; for j in si..i { let v = self.a[at + j - si]; let l = v / d[j]; x -= v * l; self.a[at + j - si] = l; }
            if x.abs() < big * 1e-300 { x = big * 1e-16; } d[i] = x; if x < 0.0 { count += 1; }
        } count
    }
    pub fn solve(&self, x: &mut [f64]) {
        for i in 0..self.n { let s = self.start[i]; let row = &self.a[self.ptr[i]..self.ptr[i + 1]]; let mut t = x[i]; for k in 0..i - s { t -= row[k] * x[s + k]; } x[i] = t / row[i - s]; }
        for i in (0..self.n).rev() { let s = self.start[i]; let row = &self.a[self.ptr[i]..self.ptr[i + 1]]; let t = x[i] / row[i - s]; x[i] = t; for k in 0..i - s { x[s + k] -= row[k] * t; } }
    }
}

/// Eigenvalues (rising) and vectors (columns) of a small dense symmetric matrix, by Jacobi rotations.
pub fn eigen(a: &[f64], n: usize) -> (Vec<f64>, Vec<f64>) {
    let mut a = a.to_vec(); let mut v = vec![0.0; n * n]; for i in 0..n { v[i * n + i] = 1.0; }
    for _ in 0..60 {
        let mut off = 0.0; let mut on = 0.0; for i in 0..n { on += a[i * n + i] * a[i * n + i]; for j in 0..i { off += a[i * n + j] * a[i * n + j]; } }
        if off <= on * 1e-26 { break; }
        for p in 0..n { for q in p + 1..n {
            let x = a[p * n + q]; if x == 0.0 { continue; }
            let t = (a[q * n + q] - a[p * n + p]) / (2.0 * x); let t = t.signum() / (t.abs() + (t * t + 1.0).sqrt()); let t = if t == 0.0 { 1.0 } else { t };
            let c = 1.0 / (t * t + 1.0).sqrt(); let s = t * c;
            for k in 0..n { let (x, y) = (a[k * n + p], a[k * n + q]); a[k * n + p] = c * x - s * y; a[k * n + q] = s * x + c * y; }
            for k in 0..n { let (x, y) = (a[p * n + k], a[q * n + k]); a[p * n + k] = c * x - s * y; a[q * n + k] = s * x + c * y; }
            for k in 0..n { let (x, y) = (v[k * n + p], v[k * n + q]); v[k * n + p] = c * x - s * y; v[k * n + q] = s * x + c * y; }
        } }
    }
    let mut ix: Vec<usize> = (0..n).collect(); ix.sort_by(|&i, &j| a[i * n + i].total_cmp(&a[j * n + j]));
    let vals = ix.iter().map(|&i| a[i * n + i]).collect(); let mut out = vec![0.0; n * n];
    for (k, &i) in ix.iter().enumerate() { for r in 0..n { out[r * n + k] = v[r * n + i]; } }
    (vals, out)
}

/// Smallest `want` eigenpairs of K x = w M x. `solve` applies K inverse, `mass` applies M (which may be indefinite if `flip`,
/// where the answer is the largest eigenvalues of M x = u K x).
pub fn modes(n: usize, want: usize, solve: impl Fn(&mut [f64]), stiff: impl Fn(&[f64]) -> Vec<f64>, mass: impl Fn(&[f64]) -> Vec<f64>) -> Vec<(f64, Vec<f64>)> {
    let p = (want * 2).max(want + 6).min(n); let mut rng = crate::math::Rng::new(3);
    let mut x: Vec<Vec<f64>> = (0..p).map(|_| (0..n).map(|_| rng.uni() - 0.5).collect()).collect(); let mut last = vec![0.0; p];
    for it in 0..80 {
        for v in &mut x { let mut y = mass(v); solve(&mut y); let s = y.iter().fold(0.0f64, |m, a| m.max(a.abs())).max(1e-300); y.iter_mut().for_each(|a| *a /= s); *v = y; }
        // Project, then turn the block so its vectors are the best guesses available.
        let kx: Vec<Vec<f64>> = x.iter().map(|v| stiff(v)).collect(); let mx: Vec<Vec<f64>> = x.iter().map(|v| mass(v)).collect();
        let dot = |a: &[f64], b: &[f64]| a.iter().zip(b).map(|(x, y)| x * y).sum::<f64>();
        let (mut k, mut m) = (vec![0.0; p * p], vec![0.0; p * p]);
        for i in 0..p { for j in 0..p { k[i * p + j] = dot(&x[i], &kx[j]); m[i * p + j] = dot(&x[i], &mx[j]); } }
        let (ev, evec) = eigen(&k, p); let big = ev[p - 1].max(1e-300);
        let w: Vec<f64> = (0..p * p).map(|ij| { let (i, j) = (ij / p, ij % p); if ev[j] > big * 1e-13 { evec[i * p + j] / ev[j].sqrt() } else { 0.0 } }).collect(); // K-orthonormal basis
        let mut a = vec![0.0; p * p]; let mut mw = vec![0.0; p * p];
        for i in 0..p { for j in 0..p { mw[i * p + j] = (0..p).map(|l| m[i * p + l] * w[l * p + j]).sum(); } }
        for i in 0..p { for j in 0..p { a[i * p + j] = (0..p).map(|l| w[l * p + i] * mw[l * p + j]).sum(); } }
        let (u, z) = eigen(&a, p); // u = 1/lambda, largest last
        let turn: Vec<Vec<f64>> = (0..p).map(|c| { let c = p - 1 - c; let co: Vec<f64> = (0..p).map(|i| (0..p).map(|l| w[i * p + l] * z[l * p + c]).sum()).collect(); let mut v = vec![0.0; n]; for i in 0..p { if co[i] != 0.0 { for r in 0..n { v[r] += co[i] * x[i][r]; } } } v }).collect();
        x = turn; let now: Vec<f64> = (0..p).map(|c| u[p - 1 - c]).collect();
        let done = it > 2 && (0..want.min(p)).all(|i| (now[i] - last[i]).abs() <= 1e-9 * now[i].abs().max(1e-300)); last = now; if done { break; }
    }
    (0..want.min(p)).filter(|&i| last[i] > 0.0).map(|i| (1.0 / last[i], x[i].clone())).collect()
}
