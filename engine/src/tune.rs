//! Finds good settings by trying many: a cloud of guesses that learns which way is better (CMA-ES, Hansen's tutorial 2016).
use crate::{math::Rng, sym::eigen};

pub struct Tune { pub lo: Vec<f64>, pub hi: Vec<f64>, pub step: f64, pub best: (f64, Vec<f64>), pub round: usize, mean: Vec<f64>, c: Vec<f64>, pc: Vec<f64>, ps: Vec<f64>, b: Vec<f64>, d: Vec<f64>, w: Vec<f64>, mueff: f64, pop: Vec<Vec<f64>>, pub size: usize, rng: Rng }
impl Tune {
    /// Settings are searched between `lo` and `hi`; `step` is the first spread as a share of that range.
    pub fn new(start: &[f64], lo: &[f64], hi: &[f64], step: f64, size: usize, seed: u64) -> Tune {
        let n = start.len(); let size = if size == 0 { 4 + (3.0 * (n as f64).ln()) as usize } else { size }; let mu = size / 2;
        let mut w: Vec<f64> = (0..mu).map(|i| (mu as f64 + 0.5).ln() - (i as f64 + 1.0).ln()).collect(); let s: f64 = w.iter().sum(); w.iter_mut().for_each(|x| *x /= s); let mueff = 1.0 / w.iter().map(|x| x * x).sum::<f64>();
        let mut c = vec![0.0; n * n]; for i in 0..n { c[i * n + i] = 1.0; }
        Tune { lo: lo.to_vec(), hi: hi.to_vec(), step, best: (f64::INFINITY, start.to_vec()), round: 0, mean: (0..n).map(|i| ((start[i] - lo[i]) / (hi[i] - lo[i]).max(1e-12)).clamp(0.0, 1.0)).collect(), b: c.clone(), c, pc: vec![0.0; n], ps: vec![0.0; n], d: vec![1.0; n], w, mueff, pop: vec![], size, rng: Rng::new(seed) }
    }
    fn real(&self, x: &[f64]) -> Vec<f64> { x.iter().enumerate().map(|(i, v)| self.lo[i] + (self.hi[i] - self.lo[i]) * v.clamp(0.0, 1.0)).collect() }
    /// The next round of guesses.
    pub fn ask(&mut self) -> Vec<Vec<f64>> {
        let n = self.mean.len(); self.pop = (0..self.size).map(|_| { let z: Vec<f64> = (0..n).map(|i| self.d[i] * self.rng.normal()).collect(); (0..n).map(|r| self.mean[r] + self.step * (0..n).map(|k| self.b[r * n + k] * z[k]).sum::<f64>()).collect() }).collect();
        self.pop.iter().map(|x| self.real(x)).collect()
    }
    /// How each guess did, lower is better.
    pub fn tell(&mut self, score: &[f64]) {
        let n = self.mean.len(); let nf = n as f64; let m = self.mueff; self.round += 1;
        // A guess outside the range is pulled back to be tried, and marked down for how far out it was.
        let cost: Vec<f64> = self.pop.iter().zip(score).map(|(x, s)| { let out: f64 = x.iter().map(|v| (v - v.clamp(0.0, 1.0)).powi(2)).sum(); if s.is_finite() { s + out * (1.0 + s.abs()) } else { 1e30 } }).collect();
        let mut ix: Vec<usize> = (0..self.pop.len()).collect(); ix.sort_by(|&a, &b| cost[a].total_cmp(&cost[b]));
        if score[ix[0]] < self.best.0 { self.best = (score[ix[0]], self.real(&self.pop[ix[0]])); }
        let old = self.mean.clone(); for r in 0..n { self.mean[r] = self.w.iter().enumerate().map(|(k, w)| w * self.pop[ix[k]][r]).sum(); }
        let y: Vec<f64> = (0..n).map(|r| (self.mean[r] - old[r]) / self.step).collect();
        let (cc, cs) = ((4.0 + m / nf) / (nf + 4.0 + 2.0 * m / nf), (m + 2.0) / (nf + m + 5.0)); let c1 = 2.0 / ((nf + 1.3).powi(2) + m); let cmu = (1.0 - c1).min(2.0 * (m - 2.0 + 1.0 / m) / ((nf + 2.0).powi(2) + m)); let damp = 1.0 + 2.0 * (((m - 1.0) / (nf + 1.0)).sqrt() - 1.0).max(0.0) + cs;
        let white: Vec<f64> = { let t: Vec<f64> = (0..n).map(|k| (0..n).map(|r| self.b[r * n + k] * y[r]).sum::<f64>() / self.d[k].max(1e-12)).collect(); (0..n).map(|r| (0..n).map(|k| self.b[r * n + k] * t[k]).sum()).collect() };
        for r in 0..n { self.ps[r] = (1.0 - cs) * self.ps[r] + (cs * (2.0 - cs) * m).sqrt() * white[r]; }
        let len = self.ps.iter().map(|x| x * x).sum::<f64>().sqrt(); let chi = nf.sqrt() * (1.0 - 1.0 / (4.0 * nf) + 1.0 / (21.0 * nf * nf));
        let go = len / (1.0 - (1.0 - cs).powi(2 * self.round as i32)).sqrt() / chi < 1.4 + 2.0 / (nf + 1.0); let g = if go { 1.0 } else { 0.0 };
        for r in 0..n { self.pc[r] = (1.0 - cc) * self.pc[r] + g * (cc * (2.0 - cc) * m).sqrt() * y[r]; }
        for i in 0..n { for j in 0..n { let rank: f64 = self.w.iter().enumerate().map(|(k, w)| { let p = &self.pop[ix[k]]; w * (p[i] - old[i]) * (p[j] - old[j]) }).sum::<f64>() / (self.step * self.step); let c = &mut self.c[i * n + j]; *c = (1.0 - c1 - cmu) * *c + c1 * (self.pc[i] * self.pc[j] + (1.0 - g) * cc * (2.0 - cc) * *c) + cmu * rank; } }
        self.step = (self.step * ((cs / damp) * (len / chi - 1.0)).exp()).clamp(1e-9, 2.0);
        for i in 0..n { for j in 0..i { let a = 0.5 * (self.c[i * n + j] + self.c[j * n + i]); self.c[i * n + j] = a; self.c[j * n + i] = a; } }
        let (e, v) = eigen(&self.c, n); self.b = v; self.d = e.iter().map(|x| x.max(1e-20).sqrt()).collect();
    }
    pub fn middle(&self) -> Vec<f64> { self.real(&self.mean) }
}
