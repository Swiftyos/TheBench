mod common; use common::known; use engine::stage::*; use std::f64::consts::PI;
#[test] fn a_perfect_switch_does_what_the_books_say() {
    // A sharp tank, a big feed coil and a switch with next to no resistance come close to the ideal, which Raab worked out exactly.
    let (s, k) = design(5.0, 12.0, 7.1e6, 1e-3, 20.0, 300.0, 0.0); let w = 2.0 * PI * 7.1e6; println!("{s:?} {k:?}"); let raab = "Raab 1977, Idealized operation of the class E tuned power amplifier";
    known("output stage", "watts times ohms over volts squared", k.p * s.r / 144.0, 0.5768 * (1.001245 - 0.451759 / 20.0 - 0.402444 / 400.0), 0.02, "Sokal 2001, equation 5"); known("output stage", "highest volts over the supply", k.peak / 12.0, 3.562, 0.02, raab); known("output stage", "transistor's capacitor times turns a second times ohms", s.across * w * s.r, 0.1836, 0.06, raab);
    known("output stage", "share of the power that comes out, no losses", k.good, 1.0, 0.002, "Energy has to balance"); assert!((k.slam / 12.0).abs() < 0.02, "turns on with nothing across it: {}", k.slam);
}
#[test] fn it_settles_where_stepping_through_it_ends_up() {
    // The same circuit stepped along slowly from cold, a thousand cycles of small Runge-Kutta steps.
    let s = design(5.0, 12.0, 7.1e6, 0.2, 6.0, 30.0, 150.0).0; let n = 400; let h = 1.0 / s.hz / n as f64; let mut x = [0.0f64; 4]; let slope = |x: [f64; 4], g: f64| [(s.volts - x[1]) / s.feed, (x[0] - x[2] - g * x[1]) / s.across, (x[1] - x[3] - (s.r + s.lossy) * x[2]) / s.coil, x[2] / s.cap];
    let add = |a: [f64; 4], b: [f64; 4], k: f64| [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k, a[3] + b[3] * k]; let (mut out, mut peak) = (0.0, 0.0f64); let cycles = 1000;
    for c in 0..cycles { out = 0.0; peak = 0.0; for i in 0..n { let g = if i < n / 2 { 1.0 / s.on } else { 1e-9 }; let small = 8; for _ in 0..small { let h = h / small as f64; let a = slope(x, g); let b = slope(add(x, a, h / 2.0), g); let d = slope(add(x, b, h / 2.0), g); let e = slope(add(x, d, h), g); for j in 0..4 { x[j] += h / 6.0 * (a[j] + 2.0 * b[j] + 2.0 * d[j] + e[j]); } } if c == cycles - 1 { out += x[2] * x[2] * s.r / n as f64; peak = peak.max(x[1]); } } }
    let k = s.settled(); known("output stage", "watts, against stepping through it from cold", k.p, out, 0.002, "Runge-Kutta, fourth order"); known("output stage", "highest volts, against stepping through it", k.peak, peak, 0.005, "Runge-Kutta, fourth order");
}
