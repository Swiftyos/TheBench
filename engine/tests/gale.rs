//! Wind, held to EN 1991-1-4:2005 and to what is known about turbulence.
mod common;
use common::known;
use engine::{gale::*, math::*, motion::*};
const GRASS: f64 = 0.05; // terrain category II
/// The air at some places, over and over, as the wind blows past them.
fn blown(seed: u64, wind: f64, wander: f64, jolt: f64, secs: f64, dt: f64, at: &[V3]) -> Vec<Vec<V3>> { let w = v3(wind, 0.0, 0.0); let mut g = Gale::new(GRASS, seed); let mut out = vec![vec![]; at.len()]; for _ in 0..(secs / dt) as usize { g.step(w, dt); for (o, x) in out.iter_mut().zip(at) { o.push(g.at(*x, x.z, w, wander, jolt)); } } out }
fn mean(v: impl Iterator<Item = f64> + Clone) -> (f64, f64) { let n = v.clone().count() as f64; let m = v.clone().sum::<f64>() / n; (m, (v.map(|x| (x - m) * (x - m)).sum::<f64>() / n).sqrt()) }

#[test] fn slower_near_the_ground() {
    let g = Gale::new(GRASS, 1); known("gale", "wind 40 m up over grass, against 10 m up", g.share(40.0), (40.0f64 / 0.05).ln() / (10.0f64 / 0.05).ln(), 0.01, "EN 1991-1-4 (4.4)");
    known("gale", "wind 2 m up over grass, against 10 m up", g.share(2.0), (2.0f64 / 0.05).ln() / (10.0f64 / 0.05).ln(), 0.01, "EN 1991-1-4 (4.4)"); assert_eq!(g.share(0.0), 0.0);
}
#[test] fn wanders_as_much_as_it_should() {
    let (wind, sd) = (10.0, 10.0 / (10.0f64 / GRASS).ln()); let (mut along, mut across, mut up) = (0.0, 0.0, 0.0); let n = 12;
    for s in 0..n { let l = &blown(s + 1, wind, sd, 0.0, 1800.0, 0.1, &[v3(0.0, 0.0, 10.0)])[0]; along += mean(l.iter().map(|v| v.x)).1.powi(2); across += mean(l.iter().map(|v| v.y)).1.powi(2); up += mean(l.iter().map(|v| v.z)).1.powi(2); }
    let r = |x: f64| (x / n as f64).sqrt(); known("gale", "how much a 10 m/s wind wanders 10 m over grass", r(along) / wind, 1.0 / (10.0f64 / GRASS).ln(), 0.08, "EN 1991-1-4 (4.7)");
    known("gale", "across the wind against along it", r(across) / r(along), 1.0, 0.1, "MIL-F-8785C"); known("gale", "up and down against along the wind", r(up) / r(along), 0.177f64.powf(0.4), 0.1, "MIL-F-8785C");
}
/// The share of the wander that comes from gusts between two frequencies, against the standard's curve added up over the same stretch.
#[test] fn gusts_of_every_size() {
    let (wind, sd, dt) = (10.0, 1.887, 0.05); let n = 1usize << 14; let l = size(GRASS); let bands = [(0.05, 0.2), (0.2, 0.8), (0.8, 3.2)]; let mut got = [0.0; 3]; let seeds = 40;
    for s in 0..seeds {
        let u: Vec<f64> = blown(s + 1, wind, sd, 0.0, n as f64 * dt + 0.01, dt, &[v3(0.0, 0.0, 10.0)])[0].iter().take(n).map(|v| v.x - wind).collect(); let m = u.iter().sum::<f64>() / n as f64;
        // A smooth window, so slow swirls don't leak into the quick ones.
        let mut re: Vec<f64> = u.iter().enumerate().map(|(i, x)| (x - m) * (1.0 - (std::f64::consts::TAU * i as f64 / n as f64).cos()) * (2.0f64 / 3.0).sqrt()).collect(); let mut im = vec![0.0; n]; fft(&mut re, &mut im);
        for (k, (lo, hi)) in bands.iter().enumerate() { got[k] += (1..n / 2).filter(|i| { let f = *i as f64 / (n as f64 * dt); f >= *lo && f < *hi }).map(|i| 2.0 * (re[i] * re[i] + im[i] * im[i]) / (n * n) as f64).sum::<f64>() / (sd * sd * seeds as f64); }
    }
    for (k, (lo, hi)) in bands.iter().enumerate() { let m = 4000; let want: f64 = (0..m).map(|i| { let f = lo * (hi / lo).powf((i as f64 + 0.5) / m as f64); let x = f * l / wind; /* The two curves part company for slow swirls, von Karman's being a fifth higher, so those are held to his own. */ let y = 0.73 * x; (if k == 0 { 4.0 * y / (1.0 + 70.8 * y * y).powf(5.0 / 6.0) } else { 6.8 * x / (1.0 + 10.2 * x).powf(5.0 / 3.0) }) * (hi / lo).ln() / m as f64 }).sum(); known("gale", &format!("share of the wander from gusts of {lo} to {hi} a second"), got[k], want, 0.12, if k == 0 { "von Karman 1948" } else { "EN 1991-1-4 (B.2)" }); }
}
fn fft(re: &mut [f64], im: &mut [f64]) { let n = re.len(); let mut j = 0; for i in 1..n { let mut b = n >> 1; while j & b != 0 { j ^= b; b >>= 1; } j |= b; if i < j { re.swap(i, j); im.swap(i, j); } } let mut len = 2; while len <= n { let a = -std::f64::consts::TAU / len as f64; for i in (0..n).step_by(len) { for k in 0..len / 2 { let (s, c) = (a * k as f64).sin_cos(); let (p, q) = (i + k, i + k + len / 2); let (x, y) = (re[q] * c - im[q] * s, re[q] * s + im[q] * c); re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } } len <<= 1; } }
/// Two sides of a machine don't meet the same air. Between places a little way apart, the difference across the line joining them is four thirds of the difference along it, squared, whatever the wind.
#[test] fn two_places_differ() {
    let r = 2.5; let (mut far, mut wide) = (0.0, 0.0); for s in 0..60 { let l = blown(s + 1, 10.0, 1.887, 0.0, 200.0, 0.2, &[v3(0.0, 0.0, 30.0), v3(r, 0.0, 30.0), v3(0.0, r, 30.0)]); far += l[0].iter().zip(&l[1]).map(|(a, b)| (a.x - b.x).powi(2)).sum::<f64>(); wide += l[0].iter().zip(&l[2]).map(|(a, b)| (a.x - b.x).powi(2)).sum::<f64>(); }
    known("gale", "difference across against along, 2.5 m apart", wide / far, 4.0 / 3.0, 0.12, "Kolmogorov 1941, isotropic turbulence");
}
#[test] fn the_worst_gust_in_ten_minutes() { let n = 30; let sum: f64 = (0..n).map(|s| { let l = &blown(s + 1, 10.0, 1.887, 0.0, 600.0, 0.1, &[v3(0.0, 0.0, 10.0)])[0]; let (m, sd) = mean(l.iter().map(|v| v.x)); (l.iter().map(|v| v.x).fold(0.0, f64::max) - m) / sd }).sum(); known("gale", "worst gust in ten minutes, in standard deviations", sum / n as f64, 3.5, 0.15, "peak factor, EN 1991-1-4 4.5 note 3"); }
#[test] fn sudden_gusts_come_on_fast_and_meet_one_side_first() {
    let l = blown(3, 6.0, 0.0, 5.0, 300.0, 0.02, &[v3(0.0, 0.0, 10.0), v3(1.5, 0.0, 10.0)]); let size = |v: &V3| (*v - v3(6.0, 0.0, 0.0)).norm(); let top = l[0].iter().map(size).fold(0.0, f64::max); assert!(top > 4.0 && top < 5.4, "{top}");
    let quick = l[0].windows(50).map(|w| size(&w[49]) - size(&w[0])).fold(0.0, f64::max); assert!(quick > 2.5, "rises {quick} m/s in a second"); let apart = l[0].iter().zip(&l[1]).map(|(a, b)| (*a - *b).norm()).fold(0.0, f64::max); assert!(apart > 0.5, "{apart}");
}
#[test] fn the_same_weather_again() { let f = |s| blown(s, 8.0, 1.5, 3.0, 5.0, 0.01, &[v3(1.0, 2.0, 3.0)]).remove(0).pop().unwrap(); assert_eq!(f(4).x, f(4).x); assert!((f(4).x - f(5).x).abs() > 1e-6); }
/// Weather came later than everything else that flies. Without it, a box tumbling in calm air, or in the old kind of gusts, has to end up exactly where it did before there was any. The numbers are what the engine gave at commit 2f41949.
fn tumbled(wind: V3, gust: f64) -> Vec<f64> {
    let mut s = Sim::new(); s.env.ground = false; s.env.wind = wind; s.env.gust = gust; s.seed(11); let b = s.add(Body::new(-1, Kind::Free, V3::Z, v3(0.0, 0.0, 50.0), 0.8, V3::ZERO, M3::diag(0.004, 0.006, 0.009)));
    s.drags.push(Drag { body: b, p: v3(0.03, -0.02, 0.05), cda: v3(0.02, 0.03, 0.05) }); s.v[3] = 1.0; s.v[4] = -2.0; for _ in 0..3000 { s.step(0.001); } s.q[..7].to_vec()
}
fn same(got: Vec<f64>, was: [f64; 7]) { for (i, (g, w)) in got.iter().zip(was).enumerate() { assert!((g - w).abs() <= 1e-12 * w.abs().max(1.0), "{i}: {g:?} {w:?}"); } }
#[test] fn without_weather_nothing_changed() {
    same(tumbled(v3(5.0, -2.0, 0.5), 3.0), [3.531744837426068, -1.9995250154885433, 15.514112822758625, -0.31505824724852655, 0.6150678538377106, 0.045659090932606526, 0.7213494877182398]);
    same(tumbled(V3::ZERO, 0.0), [-0.9413424120925736, -1.1639312567226965, 15.72240874045946, 0.2890937980210178, 0.34078940470467056, -0.32267841623382365, 0.834365625660388]);
}
