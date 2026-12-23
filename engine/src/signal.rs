//! What a transmitter sends, made sample by sample, spoiled by what's in its way, and read back again.
use crate::cx::*;
use std::f64::consts::{PI, SQRT_2, TAU};

#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Kind { Cw, Ook, Fsk, Gfsk, Msk, Bpsk, Qpsk, Psk8, Qam16, Qam64, Ofdm, Lora, Am, Fm, Ssb }
use Kind::*;
/// In the order the page numbers them.
pub const KINDS: [Kind; 15] = [Cw, Ook, Fsk, Gfsk, Msk, Bpsk, Qpsk, Psk8, Qam16, Qam64, Ofdm, Lora, Am, Fm, Ssb];
/// Bits a second, hertz either side for frequency shift, how gently phases change, LoRa's spreading and band, and the hertz it takes up.
#[derive(Clone, Copy, Debug)]
pub struct Sort { pub kind: Kind, pub rate: f64, pub dev: f64, pub soft: f64, pub sf: u32, pub wide: f64, pub room: f64 }
/// The signal itself, `fs` samples a second, with what was sent and the samples for each symbol.
#[derive(Clone, Debug)]
pub struct Burst { pub v: Vec<Cx>, pub fs: f64, pub sent: Vec<usize>, pub each: usize, pub sort: Sort }
/// Share of bits wrong, or of symbols for LoRa, and of how many. Then where each landed and how far out that is, for those read by phase and strength.
#[derive(Clone, Debug, Default)]
pub struct Heard { pub wrong: f64, pub of: usize, pub dots: Vec<Cx>, pub evm: Option<f64> }

pub fn db(x: f64) -> f64 { 10.0 * x.max(1e-30).log10() }
pub fn undb(x: f64) -> f64 { 10f64.powf(x / 10.0) }

/// The same numbers in the same order every time, so an answer never changes between runs.
pub struct Dice(u32);
impl Dice {
    pub fn new(seed: u32) -> Dice { Dice(seed) }
    pub fn one(&mut self) -> f64 { self.0 = self.0.wrapping_add(0x6d2b79f5); let a = self.0; let mut t = (a ^ (a >> 15)).wrapping_mul(a | 1); t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61)); (t ^ (t >> 14)) as f64 / 4294967296.0 }
    /// Spread like a bell, one unit wide.
    pub fn bell(&mut self) -> f64 { let r = (-2.0 * (1.0 - self.one()).ln()).sqrt(); r * (TAU * self.one()).cos() }
    pub fn bit(&mut self) -> usize { (self.one() >= 0.5) as usize }
}

/// A fast Fourier transform of one size, a power of two, with its turns worked out once.
pub struct Fft { n: usize, w: Vec<Cx> }
impl Fft {
    pub fn new(n: usize) -> Fft { assert!(n.is_power_of_two()); Fft { n, w: (0..n / 2).map(|k| Cx::turn(-TAU * k as f64 / n as f64)).collect() } }
    pub fn run(&self, v: &mut [Cx]) {
        let n = self.n; assert_eq!(v.len(), n); let mut j = 0; for i in 1..n { let mut b = n >> 1; while j & b != 0 { j ^= b; b >>= 1; } j ^= b; if i < j { v.swap(i, j); } }
        let mut half = 1; while half < n { let skip = n / (2 * half); for part in v.chunks_exact_mut(2 * half) { let (lo, hi) = part.split_at_mut(half); for (k, (p, q)) in lo.iter_mut().zip(hi).enumerate() { let t = *q * self.w[k * skip]; *q = *p - t; *p += t; } } half *= 2; }
    }
    /// Backwards, and not divided by the length.
    pub fn back(&self, v: &mut [Cx]) { for x in v.iter_mut() { *x = x.conj(); } self.run(v); for x in v.iter_mut() { *x = x.conj(); } }
}

// ---- making it ----
const TAPS: usize = 10;
/// Root raised cosine: half of the smoothing at each end.
fn rrc(each: usize, a: f64) -> Vec<f64> {
    let n = TAPS * each; let mut h: Vec<f64> = (0..=n).map(|i| { let t = (i as f64 - n as f64 / 2.0) / each as f64; let k = 4.0 * a * t;
        if t.abs() < 1e-9 { 1.0 - a + 4.0 * a / PI } else if (k.abs() - 1.0).abs() < 1e-6 { let q = PI / (4.0 * a); a / SQRT_2 * ((1.0 + 2.0 / PI) * q.sin() + (1.0 - 2.0 / PI) * q.cos()) }
        else { ((PI * t * (1.0 - a)).sin() + k * (PI * t * (1.0 + a)).cos()) / (PI * t * (1.0 - k * k)) } }).collect();
    let e = h.iter().map(|x| x * x).sum::<f64>().sqrt(); for x in &mut h { *x /= e; } h
}
/// Smooths by the weights `h`, centred, and as long as it was.
fn smooth(x: &[Cx], h: &[f64]) -> Vec<Cx> {
    let (n, m) = (x.len(), h.len()); let c = (m - 1) / 2; let turned: Vec<f64> = h.iter().rev().copied().collect();
    (0..n).map(|i| { let from = (i + c + 1).saturating_sub(m); let to = (i + c + 1).min(n); let skip = from + m - (i + c + 1); x[from..to].iter().zip(&turned[skip..]).fold(Cx::ZERO, |s, (v, &w)| cx(s.re + v.re * w, s.im + v.im * w)) }).collect()
}
/// Where each value sits, for the ones that are read by phase and strength. Neighbours differ by one bit.
pub fn points(kind: Kind) -> Vec<Cx> {
    match kind {
        Bpsk => vec![cx(1.0, 0.0), cx(-1.0, 0.0)], Qpsk | Ofdm => (0..4).map(|k| cx(if k & 1 > 0 { -1.0 } else { 1.0 } / SQRT_2, if k & 2 > 0 { -1.0 } else { 1.0 } / SQRT_2)).collect(),
        Psk8 => { let mut o = vec![Cx::ZERO; 8]; for k in 0..8usize { o[k ^ (k >> 1)] = Cx::turn(k as f64 * PI / 4.0); } o }
        _ => { let n: usize = if kind == Qam64 { 8 } else { 4 }; let size = (2.0 * (n * n - 1) as f64 / 3.0).sqrt(); let at = |a: usize| (2.0 * a as f64 - n as f64 + 1.0) / size; let mut o = vec![Cx::ZERO; n * n]; for a in 0..n { for b in 0..n { o[((a ^ (a >> 1)) * n) | (b ^ (b >> 1))] = cx(at(a), at(b)); } } o }
    }
}
/// Many tones at once: 52 of 64 used, four samples to each, and a quarter of each symbol sent twice so echoes don't matter.
const LEN: usize = 256; const GUARD: usize = 64;
fn tones() -> impl Iterator<Item = usize> { (0..52).map(|i| if i < 26 { i + 1 } else { LEN - 52 + i }) }
/// Where a steady sweep has got to by sample `k` of a symbol, in turns a sample.
fn sweep(k: f64, m: f64) -> f64 { (k % m) / m - 0.5 }
/// Makes so many symbols of it, one watt on average, always the same ones.
pub fn burst(sort: Sort, count: usize, seed: u32, each: usize) -> Burst {
    let mut r = Dice::new(seed); let mut sent = vec![]; let mut each = each; let mut ph = 0.0; let fs; let mut v: Vec<Cx>;
    match sort.kind {
        Lora => { let m = 1usize << sort.sf; let over = 2; each = m * over; fs = sort.wide * over as f64; let n = count.min((40000 / each).max(4)); v = Vec::with_capacity(n * each);
            for _ in 0..n { let s = (r.one() * m as f64) as usize; sent.push(s); for k in 0..each { v.push(Cx::turn(ph)); ph += TAU * sweep(s as f64 + k as f64 / over as f64, m as f64) / over as f64; } } }
        Ofdm => { let p = points(Qpsk); let f = Fft::new(LEN); each = LEN + GUARD; fs = sort.room / (52.0 / 64.0) * 4.0; v = vec![];
            for _ in 0..count.min(60) { let mut a = vec![Cx::ZERO; LEN]; for k in tones() { let s = (r.one() * 4.0) as usize; sent.push(s); a[k] = p[s]; } f.back(&mut a); v.extend_from_slice(&a[LEN - GUARD..]); v.extend_from_slice(&a); } }
        Cw | Am | Fm | Ssb => { fs = if sort.kind == Cw { 8000.0 } else { 48000.0 }; each = 1;
            v = (0..16384).map(|i| { let t = i as f64 / fs; let (a, b) = (Cx::turn(TAU * 703.125 * t), Cx::turn(TAU * 1898.4375 * t)); let said = (a.im + b.im) / 2.0; match sort.kind { Am => cx(1.0 + 0.9 * said, 0.0), Ssb => cx(said, -(a.re + b.re) / 2.0), Fm => { ph += TAU * sort.dev * said / fs; Cx::turn(ph) } _ => Cx::ONE } }).collect(); }
        Fsk | Gfsk | Msk => { fs = sort.rate * each as f64; let mut f = vec![]; for _ in 0..count { let s = r.bit(); sent.push(s); f.extend(std::iter::repeat_n(cx(if s > 0 { 1.0 } else { -1.0 }, 0.0), each)); }
            if sort.kind == Gfsk { let w = (each as f64 * 1.5).round() as i32; let g = 2f64.ln().sqrt() / (TAU * 0.5) * each as f64; let mut h: Vec<f64> = (-w..=w).map(|i| (-((i * i) as f64) / (2.0 * g * g)).exp()).collect(); let t: f64 = h.iter().sum(); for x in &mut h { *x /= t; } f = smooth(&f, &h); }
            v = f.iter().map(|x| { ph += TAU * sort.dev * x.re / fs; Cx::turn(ph) }).collect(); }
        Ook => { fs = sort.rate * each as f64; v = vec![]; for _ in 0..count { let s = r.bit(); sent.push(s); for k in 0..each { v.push(cx(s as f64 * ((k.min(each - 1 - k) + 1) as f64 / 2.0).min(1.0), 0.0)); } } }
        _ => { let p = points(sort.kind); fs = sort.rate / p.len().ilog2() as f64 * each as f64; let mut a = vec![Cx::ZERO; count * each]; for s in 0..count { let k = (r.one() * p.len() as f64) as usize; sent.push(k); a[s * each] = p[k]; } v = smooth(&a, &rrc(each, sort.soft)); }
    }
    let e = v.iter().map(|x| x.sq()).sum::<f64>() / v.len().max(1) as f64; let k = if e > 0.0 { 1.0 / e.sqrt() } else { 1.0 }; for x in &mut v { *x = *x * k; } Burst { v, fs, sent, each, sort }
}

impl Burst {
    fn mean(&self) -> f64 { self.v.iter().map(|x| x.sq()).sum::<f64>() / self.v.len() as f64 }
    /// Decibels between its highest peak and its average.
    pub fn peaks(&self) -> f64 { db(self.v.iter().fold(0.0, |a: f64, x| a.max(x.sq())) / self.mean()) }

    // ---- what gets in its way ----
    /// An amplifier running out of room: Rapp's curve, with the wave slipping as it does. `drive` is the average watts asked for over what it can just manage, in decibels, and `slip` is radians at full power.
    pub fn bend(&mut self, drive: f64, sharp: f64, slip: f64) { let k = undb(drive); for v in &mut self.v { let x = v.sq() * k; *v = *v * Cx::turn(slip * x.min(1.5)) * (1.0 + x.powf(sharp)).powf(-0.5 / sharp); } }
    /// An oscillator that wanders: `noise` is dBc in a hertz, `off` hertz from the carrier.
    pub fn wander(&mut self, noise: f64, off: f64, seed: u32) { let mut r = Dice::new(seed); let step = (TAU * TAU * off * off * undb(noise) / self.fs).sqrt(); let keep = 1.0 - (TAU * 3e4 / self.fs / 8.0).min(0.5); let mut t = 0.0; for v in &mut self.v { t = t * keep + step * r.bell(); *v = *v * Cx::turn(t); } }
    /// Noise, so that each bit has this many decibels over what's in one hertz.
    pub fn noisy(&mut self, ebn0: f64, seed: u32) {
        let s = self.sort; let rate = match s.kind { Lora => s.sf as f64 * s.wide / (1u32 << s.sf) as f64, Ofdm => 104.0 * self.fs / self.each as f64, _ => s.rate };
        let k = (self.mean() / rate / undb(ebn0) * self.fs / 2.0).sqrt(); let mut r = Dice::new(seed); for v in &mut self.v { v.re += k * r.bell(); v.im += k * r.bell(); }
    }

    // ---- reading it back ----
    /// Everything outside a band taken away.
    fn only(&self, wide: f64) -> Vec<Cx> {
        let n = self.v.len().next_power_of_two(); let f = Fft::new(n); let mut a = self.v.clone(); a.resize(n, Cx::ZERO); f.run(&mut a);
        for (i, x) in a.iter_mut().enumerate() { let hz = (if i < n / 2 { i as f64 } else { i as f64 - n as f64 }) * self.fs / n as f64; *x = if hz.abs() > wide / 2.0 { Cx::ZERO } else { *x * (1.0 / n as f64) }; } f.back(&mut a); a.truncate(self.v.len()); a
    }
    /// Turned and sized to fit what was sent as well as it can, then each read as the nearest place it could be.
    fn spot(&self, mut dots: Vec<Cx>, p: &[Cx]) -> Heard {
        let bits = p.len().ilog2() as usize; let (mut g, mut q) = (Cx::ZERO, 0.0); for (d, &s) in dots.iter().zip(&self.sent) { g += *d * p[s].conj(); q += p[s].sq(); } g = g * (1.0 / q); let fix = if g.sq() > 0.0 { g.inv() } else { Cx::ZERO };
        let (mut bad, mut e) = (0u32, 0.0); for (d, &s) in dots.iter_mut().zip(&self.sent) { *d = *d * fix; let near = (0..p.len()).min_by(|&a, &b| (*d - p[a]).sq().total_cmp(&(*d - p[b]).sq())).unwrap(); bad += (near ^ s).count_ones(); e += (*d - p[s]).sq(); }
        let of = dots.len() * bits; Heard { wrong: bad as f64 / of as f64, of, dots, evm: Some((e / q).sqrt()) }
    }
    pub fn hear(&self) -> Heard {
        let (s, each, n) = (self.sort, self.each, self.sent.len()); let count = |bad: usize| Heard { wrong: bad as f64 / n.max(1) as f64, of: n, ..Default::default() }; let symbol = |k: usize| &self.v[k * each..(k + 1) * each];
        match s.kind {
            Cw | Am | Fm | Ssb => Heard::default(),
            Lora => { // Keep only its own band, as a receiver does, then turn each sweep into one steady note and see which.
                let m = 1usize << s.sf; let over = each / m; let v = self.only(s.wide); let f = Fft::new(m); let mut ph = 0.0; let mut undo = Vec::with_capacity(m); for k in 0..each { if k % over == 0 { undo.push(Cx::turn(-ph)); } ph += TAU * (k as f64 / over as f64 / m as f64 - 0.5) / over as f64; }
                let mut a = vec![Cx::ZERO; m]; count((0..n).filter(|&i| { for k in 0..m { a[k] = v[i * each + k * over] * undo[k]; } f.run(&mut a); (0..m).max_by(|&x, &y| a[x].sq().total_cmp(&a[y].sq())).unwrap() != self.sent[i] }).count()) }
            Ofdm => { let f = Fft::new(LEN); let mut dots = Vec::with_capacity(n); for c in self.v.chunks_exact(each) { let mut a = c[GUARD..].to_vec(); f.run(&mut a); dots.extend(tones().map(|k| a[k])); } self.spot(dots, &points(Qpsk)) }
            Fsk | Gfsk | Msk if 2.0 * s.dev / s.rate > 0.9 => { // Far enough apart to listen for each on its own.
                let listen = |v: &[Cx], d: f64| v.iter().enumerate().fold(Cx::ZERO, |a, (k, x)| a + *x * Cx::turn(-TAU * d * s.dev * (k as f64 + 0.5) / self.fs)).sq(); count((0..n).filter(|&i| (listen(symbol(i), 1.0) > listen(symbol(i), -1.0)) as usize != self.sent[i]).count()) }
            Fsk | Gfsk | Msk => { // Too close for that, so see which way the wave turns.
                let w = ((each as f64 * s.rate / (s.room * 1.05)).round() as usize).max(2) / 2 * 2 + 1; let v = smooth(&self.v, &vec![1.0 / w as f64; w]); count((0..n).filter(|&i| { let t: f64 = v[i * each..(i + 1) * each].windows(2).map(|p| { let d = p[1] * p[0].conj(); d.im.atan2(d.re) }).sum(); (t > 0.0) as usize != self.sent[i] }).count()) }
            Ook => { let e: Vec<f64> = (0..n).map(|i| symbol(i).iter().fold(Cx::ZERO, |a, x| a + *x).abs()).collect(); let ones = self.sent.iter().sum::<usize>().max(1) as f64; let high = e.iter().zip(&self.sent).map(|(v, &s)| v * s as f64).sum::<f64>() / ones; count((0..n).filter(|&i| (e[i] > high * 0.5) as usize != self.sent[i]).count()) }
            _ => { let v = smooth(&self.v, &rrc(each, s.soft)); let mut h = self.spot((0..n).map(|i| v[i * each]).collect(), &points(s.kind)); let skip = TAPS / 2; if h.dots.len() > 2 * skip { h.dots.truncate(n - skip); h.dots.drain(..skip); } else { h.dots.clear(); } h }
        }
    }
    /// How its power is spread over frequency, from half the samples a second below the carrier to half above. Averaged over overlapping pieces.
    pub fn spectrum(&self, size: usize) -> Vec<f64> {
        let n = size.min(1 << self.v.len().ilog2()); let f = Fft::new(n); let w: Vec<f64> = (0..n).map(|i| { let t = TAU * i as f64 / n as f64; 0.35875 - 0.48829 * t.cos() + 0.14128 * (2.0 * t).cos() - 0.01168 * (3.0 * t).cos() }).collect(); let mut p = vec![0.0; n]; let mut a = vec![Cx::ZERO; n];
        for s in (0..=self.v.len() - n).step_by((n / 2).max(1)) { for (x, (v, w)) in a.iter_mut().zip(self.v[s..].iter().zip(&w)) { *x = *v * *w; } f.run(&mut a); for (i, x) in a.iter().enumerate() { p[(i + n / 2) % n] += x.sq(); } } p
    }
}
