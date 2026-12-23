mod common;
use common::known;
use engine::settle::settle;

// Svanberg's own two examples (Int. J. Numer. Methods Eng. 24, 359-373, 1987).
#[test] fn stepped_cantilever() {
    let b = settle(&[5.0; 5], &[1.0; 5], &[10.0; 5], 60, |x| Some((0.0624 * x.iter().sum::<f64>(), vec![61.0 / x[0].powi(3) + 37.0 / x[1].powi(3) + 19.0 / x[2].powi(3) + 7.0 / x[3].powi(3) + 1.0 / x[4].powi(3) - 1.0]))).unwrap();
    assert!(b.over < 1e-6, "over by {}", b.over); known("sizes", "lightest stepped cantilever, weight", b.cost, 1.340, 5e-4, "Svanberg 1987, cantilever beam");
    for (i, w) in [6.016, 5.309, 4.494, 3.502, 2.153].iter().enumerate() { known("sizes", &format!("step {} of that cantilever", i + 1), b.x[i], *w, 3e-3, "Svanberg 1987, cantilever beam"); }
}
#[test] fn two_bars() {
    let b = settle(&[1.5, 0.5], &[0.2, 0.1], &[4.0, 1.6], 60, |x| { let s = (1.0 + x[1] * x[1]).sqrt(); Some((x[0] * s, vec![0.124 * s * (8.0 / x[0] + 1.0 / (x[0] * x[1])) - 1.0, 0.124 * s * (8.0 / x[0] - 1.0 / (x[0] * x[1])) - 1.0])) }).unwrap();
    assert!(b.over < 1e-6); known("sizes", "lightest two-bar truss, weight", b.cost, 1.51, 4e-3, "Svanberg 1987, two-bar truss"); known("sizes", "its bars", b.x[0], 1.41, 6e-3, "Svanberg 1987"); known("sizes", "how wide it stands", b.x[1], 0.38, 2e-2, "Svanberg 1987");
}
/// A closed tank of a given volume: the least tin when it's as tall as it is wide.
#[test] fn tin() {
    let pi = std::f64::consts::PI; let v = 1.0; let b = settle(&[0.3, 0.5], &[0.05, 0.05], &[2.0, 5.0], 80, |x| Some((2.0 * pi * x[0] * x[0] + 2.0 * pi * x[0] * x[1], vec![1.0 - pi * x[0] * x[0] * x[1] / v]))).unwrap();
    let r = (v / (2.0 * pi)).powf(1.0 / 3.0); assert!(b.over < 1e-6); known("sizes", "radius of the tin that takes least metal", b.x[0], r, 1e-3, "calculus: height equals width"); known("sizes", "metal in it", b.cost, 6.0 * pi * r * r, 1e-5, "calculus");
}
/// A start that breaks the limits has to find its way back, and limits that can't all be kept are said to be broken.
#[test] fn bad_starts() {
    let b = settle(&[1.0; 5], &[1.0; 5], &[10.0; 5], 80, |x| Some((0.0624 * x.iter().sum::<f64>(), vec![61.0 / x[0].powi(3) + 37.0 / x[1].powi(3) + 19.0 / x[2].powi(3) + 7.0 / x[3].powi(3) + 1.0 / x[4].powi(3) - 1.0]))).unwrap(); assert!(b.over < 1e-6 && (b.cost - 1.34).abs() < 2e-3, "{b:?}");
    let b = settle(&[2.0], &[0.0], &[4.0], 40, |x| Some((x[0], vec![3.0 - x[0], x[0] - 1.0]))).unwrap(); assert!(b.over > 0.9, "{b:?}");
}
