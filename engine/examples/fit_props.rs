// Tries fitting the blade-section constants and says what comes out. Nothing is changed unless a person copies them into aero.rs. Only even-numbered propellers in tests/data/uiuc_apc.txt are fitted to,
// with three others measured by UIUC (14, 4.2 and 5 inches). The odd numbers are kept unseen: `examples/score_props.rs` marks them.
use engine::{aero::*, tune::Tune};
struct Run { p: Prop, wide: bool, rpm: f64, j: f64, ct: f64, cp: f64, weight: f64 }
fn main() {
    let text = include_str!("../tests/data/uiuc_apc.txt");
    let mut all: Vec<(u32, String, f64, f64, Vec<[f64; 3]>, Vec<[f64; 3]>)> = vec![];
    for l in text.lines().filter(|l| !l.starts_with('#')) {
        let w: Vec<&str> = l.split_whitespace().collect();
        let n: Vec<f64> = w.iter().skip(1).filter_map(|x| x.parse().ok()).collect();
        match w[0] {
            "P" => all.push((w[1].parse().unwrap(), w[2].into(), w[3].parse().unwrap(), w[4].parse().unwrap(), vec![], vec![])),
            "S" => all.last_mut().unwrap().4.push([n[0], n[1], n[2]]),
            _ => all.last_mut().unwrap().5 = n.chunks(3).map(|c| [c[0], c[1], c[2].to_radians()]).collect(),
        }
    }
    let inch = 0.0254;
    let mut runs = vec![];
    for (id, fam, d, pitch, stat, geom) in &all {
        if id % 2 == 1 { continue; }
        let wide = fam == "sf"; let label = Prop::typical(d * inch, pitch * inch, 2.0, wide);
        // With its real blade, and as it would be guessed from its label.
        let mut shapes = vec![label.clone()]; if !geom.is_empty() { shapes.push(Prop { at: geom.clone(), ..label }); }
        let w = 1.0 / (shapes.len() * stat.len()) as f64;
        for p in shapes { for s in stat { runs.push(Run { p: p.clone(), wide, rpm: s[0], j: 0.0, ct: s[1], cp: s[2], weight: w }); } }
        // The 10x4.7 slow flyer, flying.
        if *id == 6 && !geom.is_empty() { for f in [[6020.0, 0.408, 0.0624, 0.0397], [6020.0, 0.458, 0.0519, 0.0366], [6020.0, 0.507, 0.0405, 0.0331], [6020.0, 0.551, 0.0296, 0.0297], [6020.0, 0.601, 0.0160, 0.0254], [6020.0, 0.652, 0.0017, 0.0207]] { runs.push(Run { p: Prop { d: d * inch, blades: 2.0, at: geom.clone(), camber: 0.0, foil: BLADE }, wide, rpm: f[0], j: f[1], ct: f[2], cp: f[3], weight: 0.17 }); } }
    }
    let others: [(f64, Vec<[f64; 3]>, [[f64; 3]; 3]); 3] = [
        (14.0, vec![[0.15, 0.109, 53.88f64.to_radians()], [0.20, 0.127, 54.6f64.to_radians()], [0.25, 0.142, 49.63f64.to_radians()], [0.30, 0.153, 43.66f64.to_radians()], [0.35, 0.16, 38.79f64.to_radians()], [0.40, 0.162, 34.7f64.to_radians()], [0.45, 0.161, 31.36f64.to_radians()], [0.50, 0.156, 28.62f64.to_radians()], [0.55, 0.149, 26.21f64.to_radians()], [0.60, 0.139, 24.26f64.to_radians()], [0.65, 0.128, 22.64f64.to_radians()], [0.70, 0.116, 21.07f64.to_radians()], [0.75, 0.103, 19.55f64.to_radians()], [0.80, 0.09, 18.27f64.to_radians()], [0.85, 0.077, 17.21f64.to_radians()], [0.90, 0.066, 16.54f64.to_radians()], [0.95, 0.051, 14.29f64.to_radians()], [1.00, 0.036, 11.88f64.to_radians()]], [[1496.0, 0.0868, 0.0623], [2574.0, 0.0898, 0.0626], [3506.0, 0.0929, 0.0638]]),
        (4.2, vec![[0.15, 0.214, 35.78f64.to_radians()], [0.20, 0.1994, 36.563f64.to_radians()], [0.25, 0.1907, 34.738f64.to_radians()], [0.30, 0.1851, 30.893f64.to_radians()], [0.35, 0.1831, 27.687f64.to_radians()], [0.40, 0.1848, 25.23f64.to_radians()], [0.45, 0.1887, 23.071f64.to_radians()], [0.50, 0.1921, 21.292f64.to_radians()], [0.55, 0.1926, 19.791f64.to_radians()], [0.60, 0.1904, 18.511f64.to_radians()], [0.65, 0.185, 17.392f64.to_radians()], [0.70, 0.1767, 16.467f64.to_radians()], [0.75, 0.1654, 15.593f64.to_radians()], [0.80, 0.1515, 14.841f64.to_radians()], [0.85, 0.1345, 14.136f64.to_radians()], [0.90, 0.1141, 13.437f64.to_radians()], [0.95, 0.0817, 11.919f64.to_radians()], [1.00, 0.0032, 7.128f64.to_radians()]], [[4947.0, 0.0780, 0.0478], [9950.0, 0.0840, 0.0429], [15000.0, 0.0903, 0.0417]]),
        (5.0, vec![[0.15, 0.1253, 41.466f64.to_radians()], [0.20, 0.1121, 44.054f64.to_radians()], [0.25, 0.1384, 40.139f64.to_radians()], [0.30, 0.1594, 36.43f64.to_radians()], [0.35, 0.1705, 33.121f64.to_radians()], [0.40, 0.176, 30.108f64.to_radians()], [0.45, 0.178, 27.726f64.to_radians()], [0.50, 0.1783, 25.858f64.to_radians()], [0.55, 0.1778, 24.093f64.to_radians()], [0.60, 0.1788, 22.396f64.to_radians()], [0.65, 0.1801, 20.921f64.to_radians()], [0.70, 0.1797, 19.817f64.to_radians()], [0.75, 0.1804, 18.933f64.to_radians()], [0.80, 0.181, 18.173f64.to_radians()], [0.85, 0.1796, 17.534f64.to_radians()], [0.90, 0.1793, 16.84f64.to_radians()], [0.95, 0.1555, 14.427f64.to_radians()], [1.00, 0.0226, 15.523f64.to_radians()]], [[3060.0, 0.1225, 0.0934], [4967.0, 0.1248, 0.0905], [7440.0, 0.1290, 0.0926]])];
    for (d, at, rows) in others { for r in rows { runs.push(Run { p: Prop { d: d * inch, blades: 2.0, at: at.clone(), camber: 0.0, foil: BLADE }, wide: false, rpm: r[0], j: 0.0, ct: r[1], cp: r[2], weight: 1.0 / 3.0 }); } }
    // How far out, leaning on the worst ones. Flying numbers get small, so they're held to no less than a third of a usual one.
    let score = |x: &[f64]| { let foil = Foil { slope: x[0], top: x[1], grow: x[2], rub: x[3], base: x[4], bend: x[5], spin: x[6], soft: x[9], small: x[10] }; let (mut e, mut n) = (0.0, 0.0);
        for r in &runs { let mut p = r.p.clone(); p.foil = foil; p.camber = if r.wide { x[7] } else { x[8] }; let rps = r.rpm / 60.0; let s = p.run(rps, r.j * rps * p.d, 1.225);
            e += r.weight * (((s.ct - r.ct) / r.ct.max(0.035)).powi(4) + ((s.cp - r.cp) / r.cp.max(0.015)).powi(4)); n += 2.0 * r.weight; }
        (e / n).powf(0.25) };
    //        slope top grow rub base bend spin wide thin soft small
    let lo = [4.5, 0.6, 0.0, 1.0, 0.0, 0.0, 0.0, 0.02, 0.01, 0.1, 0.0]; let hi = [6.6, 1.8, 0.6, 6.0, 0.03, 0.05, 4.0, 0.09, 0.06, 1.2, 0.5];
    let best = std::thread::scope(|s| { let hs: Vec<_> = (0..10u64).map(|t| { let (score, lo, hi) = (&score, &lo, &hi); s.spawn(move || { let mut r = engine::math::Rng::new(t + 5); let start: Vec<f64> = (0..11).map(|i| lo[i] + (hi[i] - lo[i]) * r.uni()).collect(); let mut m = Tune::new(&start, lo, hi, 0.3, 14, t); for _ in 0..220 { let g = m.ask(); let v: Vec<f64> = g.iter().map(|x| score(x)).collect(); m.tell(&v); } m.best }) }).collect(); let mut v: Vec<_> = hs.into_iter().map(|h| h.join().unwrap()).collect(); v.sort_by(|a, b| a.0.total_cmp(&b.0)); println!("ends: {:?}", v.iter().map(|x| (x.0 * 1000.0).round() / 1000.0).collect::<Vec<_>>()); v[0].clone() });
    println!("fit error {:.3}  slope {:.3} top {:.3} grow {:.3} rub {:.3} base {:.4} bend {:.4} spin {:.3} | wide {:.4} thin {:.4} soft {:.3} small {:.3}", best.0, best.1[0], best.1[1], best.1[2], best.1[3], best.1[4], best.1[5], best.1[6], best.1[7], best.1[8], best.1[9], best.1[10]);
}
