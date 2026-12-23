//! Finds the sizes that cost least and still keep inside every limit: the method of moving asymptotes (Svanberg 1987).
//! Each round swaps the real sums for simple curves that err on the safe side, finds the best answer to those exactly, and starts again from there.
//! For smooth sums with up to a few hundred sizes and limits. For sums that jump about, use `tune`.

/// What going over a limit costs next to everything else: so much that it only happens when nothing else is possible.
const OVER: f64 = 1e3;

pub struct Settle { pub lo: Vec<f64>, pub hi: Vec<f64>, /** Most a size may change in one round, as a share of its range. */ pub stride: f64, pub round: usize, span: Vec<f64>, was: [Vec<f64>; 2] }
impl Settle {
    pub fn new(lo: &[f64], hi: &[f64]) -> Settle { Settle { lo: lo.to_vec(), hi: hi.to_vec(), stride: 0.3, round: 0, span: lo.iter().zip(hi).map(|(a, b)| 0.5 * (b - a).max(1e-12)).collect(), was: [vec![], vec![]] } }
    /// Where to go next. `x` is where it stands, `df` how the cost changes with each size, `g` how far over each limit it is (below nought is inside), and `dg` how that changes, a row for each limit.
    pub fn next(&mut self, x: &[f64], df: &[f64], g: &[f64], dg: &[f64]) -> Vec<f64> {
        let (n, m) = (x.len(), g.len()); self.round += 1; let wide: Vec<f64> = (0..n).map(|j| (self.hi[j] - self.lo[j]).max(1e-12)).collect();
        // The curves' walls close in on a size that swings to and fro, and open up for one that keeps going the same way.
        if self.round > 2 { for j in 0..n { let s = (x[j] - self.was[0][j]) * (self.was[0][j] - self.was[1][j]); self.span[j] = (self.span[j] * if s < 0.0 { 0.7 } else if s > 0.0 { 1.2 } else { 1.0 }).clamp(1e-4 * wide[j], 10.0 * wide[j]); } }
        self.was = [x.to_vec(), std::mem::take(&mut self.was[0])];
        let (l, u): (Vec<f64>, Vec<f64>) = (0..n).map(|j| (x[j] - self.span[j], x[j] + self.span[j])).unzip();
        let (a, b): (Vec<f64>, Vec<f64>) = (0..n).map(|j| { let (k, s) = (0.9 * self.span[j], self.stride * wide[j]); (self.lo[j].max(x[j] - k).max(x[j] - s).min(self.hi[j]), self.hi[j].min(x[j] + k).min(x[j] + s).max(self.lo[j])) }).unzip();
        let big = (0..n).map(|j| (df[j] * wide[j]).abs()).fold(0.0, f64::max); let big = if big > 0.0 { big } else { 1.0 };
        // Row 0 is the cost, the rest are the limits.
        let (mut p, mut q, mut r) = (vec![0.0; (m + 1) * n], vec![0.0; (m + 1) * n], vec![0.0; m]);
        for i in 0..=m { for j in 0..n { let d = if i == 0 { df[j] / big } else { dg[(i - 1) * n + j] }; let (up, dn, s) = (d.max(0.0), (-d).max(0.0), self.span[j]); let (a, b) = (s * s * (1.001 * up + 0.001 * dn + 1e-5 / wide[j]), s * s * (0.001 * up + 1.001 * dn + 1e-5 / wide[j])); p[i * n + j] = a; q[i * n + j] = b; if i > 0 { r[i - 1] -= (a + b) / s; } } if i > 0 { r[i - 1] += g[i - 1]; } }
        // For any prices put on the limits, the best sizes: each one has an answer of its own. Then how far over each limit that is, and what it all comes to.
        let best = |t: &[f64]| { let mut o = vec![0.0; n]; let mut all = 0.0; for j in 0..n { let (mut a_, mut b_) = (p[j], q[j]); for i in 0..m { if t[i] > 0.0 { a_ += t[i] * p[(i + 1) * n + j]; b_ += t[i] * q[(i + 1) * n + j]; } } let (sa, sb) = (a_.sqrt(), b_.sqrt()); let y = ((l[j] * sa + u[j] * sb) / (sa + sb)).clamp(a[j], b[j]); o[j] = y; all += a_ / (u[j] - y) + b_ / (y - l[j]); }
            let over: Vec<f64> = (0..m).map(|i| r[i] + (0..n).map(|j| p[(i + 1) * n + j] / (u[j] - o[j]) + q[(i + 1) * n + j] / (o[j] - l[j])).sum::<f64>()).collect(); let all = all + t.iter().zip(&r).map(|(t, r)| t * r).sum::<f64>(); (o, over, all) };
        // Raise the price of a limit that's broken, lower one that has room to spare, until nothing changes.
        let mut t = vec![0.0; m]; let (mut y, mut over, mut all) = best(&t);
        for _ in 0..120 {
            let go: Vec<usize> = (0..m).filter(|&i| (t[i] > 0.0 && over[i] < 0.0) || (t[i] < OVER && over[i] > 0.0)).collect(); let left = go.iter().map(|&i| if over[i] > 0.0 { over[i] } else { (-over[i]).min(t[i]) }).fold(0.0, f64::max); if left < 1e-9 { break; }
            let k = go.len(); let mut h = vec![0.0; k * k]; for j in 0..n { if y[j] <= a[j] || y[j] >= b[j] { continue; } let (du, dl) = (u[j] - y[j], y[j] - l[j]); let (mut a_, mut b_) = (p[j], q[j]); for i in 0..m { a_ += t[i] * p[(i + 1) * n + j]; b_ += t[i] * q[(i + 1) * n + j]; } let bow = 2.0 * (a_ / du.powi(3) + b_ / dl.powi(3)); let s: Vec<f64> = go.iter().map(|&i| p[(i + 1) * n + j] / (du * du) - q[(i + 1) * n + j] / (dl * dl)).collect(); for c in 0..k { for d in 0..=c { h[c * k + d] += s[c] * s[d] / bow; } } }
            let top = (0..k).map(|c| h[c * k + c]).fold(0.0, f64::max); let mut moved = false;
            for soft in [1e-9, 1e-4, 1.0] {
                let mut l_ = h.clone(); for c in 0..k { l_[c * k + c] += soft * top + 1e-12; } let mut d: Vec<f64> = go.iter().map(|&i| over[i]).collect();
                for c in 0..k { for e in 0..=c { let mut s = l_[c * k + e]; for f in 0..e { s -= l_[c * k + f] * l_[e * k + f]; } l_[c * k + e] = if c == e { s.max(1e-18).sqrt() } else { s / l_[e * k + e] }; } }
                for c in 0..k { let mut s = d[c]; for f in 0..c { s -= l_[c * k + f] * d[f]; } d[c] = s / l_[c * k + c]; } for c in (0..k).rev() { let mut s = d[c]; for f in c + 1..k { s -= l_[f * k + c] * d[f]; } d[c] = s / l_[c * k + c]; }
                let long = d.iter().fold(0.0f64, |a, b| a.max(b.abs())); let mut far = (OVER / long.max(1e-300)).min(1.0); for _ in 0..40 { let mut z = t.clone(); for (c, &i) in go.iter().enumerate() { z[i] = (t[i] + far * d[c]).clamp(0.0, OVER); } let (y_, o_, v) = best(&z); if v > all + 1e-15 * all.abs() { t = z; y = y_; over = o_; all = v; moved = true; break; } far *= 0.3; }
                if moved { break; }
            }
            if !moved { break; }
        }
        y
    }
}

/// The best answer found: the sizes, what they cost, how far over its worst limit it is, and how many rounds it took.
#[derive(Clone, Debug)] pub struct Found { pub x: Vec<f64>, pub cost: f64, pub over: f64, pub rounds: usize }
/// Runs it to the end. `sums` gives the cost and how far over each limit some sizes are, or nothing if they make no sense. How each changes is found by taking small steps.
pub fn settle(start: &[f64], lo: &[f64], hi: &[f64], most: usize, mut sums: impl FnMut(&[f64]) -> Option<(f64, Vec<f64>)>) -> Option<Found> {
    let n = start.len(); let mut x: Vec<f64> = (0..n).map(|j| start[j].clamp(lo[j], hi[j])).collect(); let (mut f, mut g) = sums(&x)?; let m = g.len(); let worst = |g: &[f64]| g.iter().fold(0.0f64, |a, b| a.max(*b));
    let better = |c: f64, o: f64, b: &Found| if o <= 1e-6 { b.over > 1e-6 || c < b.cost } else { o < b.over }; let mut best = Found { x: x.clone(), cost: f, over: worst(&g), rounds: 0 }; let mut s = Settle::new(lo, hi); let mut calm = 0;
    for round in 0..most {
        let (mut df, mut dg) = (vec![0.0; n], vec![0.0; m * n]);
        for j in 0..n { let h = 1e-5 * (hi[j] - lo[j]); if h <= 0.0 { continue; } let was = x[j]; for h in if was + h <= hi[j] { [h, -h] } else { [-h, h] } { x[j] = was + h; if let Some((f1, g1)) = sums(&x) { df[j] = (f1 - f) / h; for i in 0..m { dg[i * n + j] = (g1[i] - g[i]) / h; } break; } } x[j] = was; }
        let mut to = s.next(&x, &df, &g, &dg); let mut now = sums(&to); for _ in 0..8 { if now.is_some() { break; } for j in 0..n { to[j] = 0.5 * (to[j] + x[j]); } now = sums(&to); } let (f1, g1) = now?;
        let far = (0..n).map(|j| (to[j] - x[j]).abs() / (hi[j] - lo[j]).max(1e-12)).fold(0.0, f64::max); x = to; f = f1; g = g1; let o = worst(&g); if better(f, o, &best) { best = Found { x: x.clone(), cost: f, over: o, rounds: round + 1 }; }
        calm = if far < 1e-4 { calm + 1 } else { 0 }; if calm > 1 { break; }
    }
    Some(best)
}
