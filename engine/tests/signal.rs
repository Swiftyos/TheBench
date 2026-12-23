mod common; use common::known; use engine::{cx::*, signal::*}; use std::f64::consts::PI;
fn sort(kind: Kind, rate: f64) -> Sort { Sort { kind, rate, dev: match kind { Kind::Fsk => rate / 2.0, Kind::Fm => 2500.0, _ => rate / 4.0 }, soft: 0.35, sf: 7, wide: 125e3, room: match kind { Kind::Ofdm => rate * 0.65, Kind::Msk => 1.2 * rate, Kind::Gfsk | Kind::Fsk => 2.0 * rate, _ => rate } } }
fn wrong(s: Sort, count: usize, ebn0: f64) -> f64 { let mut b = burst(s, count, 3, 8); b.noisy(ebn0, 5); b.hear().wrong }
/// How much of a bell's area lies past x, by Simpson's rule.
fn tail(x: f64) -> f64 { let (n, h) = (2000, 8.0 / 2000.0); (0..=n).map(|i| { let t = x + i as f64 * h; (if i == 0 || i == n { 1.0 } else if i % 2 == 1 { 4.0 } else { 2.0 }) * (-t * t / 2.0).exp() }).sum::<f64>() * h / 3.0 / (2.0 * PI).sqrt() }

#[test] fn the_transform_is_the_plain_sum() {
    let n = 64; let mut r = Dice::new(1); let x: Vec<Cx> = (0..n).map(|_| cx(r.bell(), r.bell())).collect(); let mut a = x.clone(); let f = Fft::new(n); f.run(&mut a);
    let off = (0..n).map(|k| (a[k] - x.iter().enumerate().fold(Cx::ZERO, |s, (i, v)| s + *v * Cx::turn(-2.0 * PI * (i * k) as f64 / n as f64))).abs()).fold(0.0, f64::max); known("signals", "fast transform against the plain sum, most it's out", off, 0.0, 1e-11, "The definition");
    f.back(&mut a); assert!(a.iter().zip(&x).all(|(p, q)| (*p * (1.0 / n as f64) - *q).abs() < 1e-12));
}
#[test] fn errors_in_noise_match_the_textbook() {
    // The allowance is three times the spread that chance alone gives with this many bits.
    let g = |d: f64| undb(d); let src = "Proakis, Digital Communications, ch. 4"; let check = |name: &str, kind, bits: f64, count: usize, at: f64, want: f64| { let got = wrong(sort(kind, 1e6), count, at); let tol = 3.0 * ((1.0 - want) / (want * bits * count as f64)).sqrt(); known("signals", name, got, want, tol, src); };
    check("bits wrong, two phases at 4 dB", Kind::Bpsk, 1.0, 60000, 4.0, tail((2.0 * g(4.0)).sqrt())); check("bits wrong, four phases at 4 dB", Kind::Qpsk, 2.0, 40000, 4.0, tail((2.0 * g(4.0)).sqrt()));
    check("bits wrong, sixteen points at 8 dB", Kind::Qam16, 4.0, 30000, 8.0, 0.75 * tail((0.8 * g(8.0)).sqrt()) + 0.5 * tail(3.0 * (0.8 * g(8.0)).sqrt())); check("bits wrong, two tones a rate apart at 7 dB", Kind::Fsk, 1.0, 60000, 7.0, 0.5 * (-g(7.0) / 2.0).exp());
}
#[test] fn every_kind_reads_back_what_was_sent() { for k in KINDS { let h = burst(sort(k, 1e6), 200, 3, 8).hear(); assert!(h.wrong < 0.002, "{k:?} {}", h.wrong); if ![Kind::Cw, Kind::Am, Kind::Fm, Kind::Ssb].contains(&k) { assert!(h.of > 0, "{k:?}"); } } }
#[test] fn lora_is_heard_under_the_noise() {
    // The SX1276 sheet reads it at -7.5 dB against the noise at SF7 and -12.5 at SF9.
    for (sf, least) in [(7u32, -7.5), (9, -12.5)] { let s = Sort { sf, ..sort(Kind::Lora, 1.0) }; let eb = |snr: f64| snr + db((1u32 << sf) as f64 / sf as f64); assert!(wrong(s, 60, eb(least + 1.0)) < 0.05); assert!(wrong(s, 60, eb(least - 6.0)) > 0.3); }
}
#[test] fn peaks_and_bends() {
    let two = burst(sort(Kind::Ssb, 0.0), 0, 3, 8); known("signals", "peak over average of two equal tones, dB", two.peaks(), 2.0 * 1.505150, 0.002, "Twice the average power: 3.01 dB"); assert!(burst(sort(Kind::Gfsk, 1e6), 400, 3, 8).peaks() < 0.01);
    // Asked for exactly what it can just manage, Rapp's curve gives 2^(-1/p) of it.
    let mut b = burst(sort(Kind::Gfsk, 1e6), 400, 3, 8); b.bend(0.0, 2.0, 0.0); let left = b.v.iter().map(|x| x.sq()).sum::<f64>() / b.v.len() as f64; known("signals", "power left at an amplifier's limit, Rapp with p of 2", left, 0.5f64.sqrt(), 1e-9, "Rapp 1991");
}
#[test] fn power_and_width() {
    let b = burst(sort(Kind::Qpsk, 2e6), 4000, 3, 8); let p = b.spectrum(1024); let all: f64 = p.iter().sum(); let hz = |i: usize| (i as f64 - 512.0) * b.fs / 1024.0;
    // A root raised cosine ends at (1 + soft) / 2 of the symbol rate either side.
    let inside: f64 = p.iter().enumerate().filter(|(i, _)| hz(*i).abs() < 0.5 * 1.35 * 1e6 + 3.0 * b.fs / 1024.0).map(|(_, v)| v).sum(); known("signals", "share of four phases inside 1.35 times its symbol rate", inside / all, 1.0, 0.001, "Root raised cosine, 0.35");
}
