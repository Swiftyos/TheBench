//! How a rectangular tube with square corners shares a sideways push, and how hard it is to twist, worked out over its whole section.
//! A quarter of it is a square block at the corner, one wall wide, and two legs. In each of the three the flow is a plain sum of waves. What's not known is the flow across the two joins. Both joins start at the sharp corner inside, where the flow grows without end, as one over the cube root of how near it is. The curves used for it have that built in, so eight at each join do.
//! The pushing is Saint-Venant's (Love, The Mathematical Theory of Elasticity, chapter 15), and turning it into one share for a line is Hutchinson's (Shear Coefficients for Timoshenko Beam Theory, 2001).
use crate::hum::gauss;
use std::{cell::RefCell, collections::HashMap, f64::consts::PI, sync::OnceLock};

/// How many curves for the flow at each join, how many plain powers go with them, how many waves are added up, and how many things there can be to find, with one more for what's known.
const K: usize = 8; const B: usize = K + 4; const N: usize = 128; const M: usize = 2 * K;
type Row = [f64; M]; type Flow = [Row; B]; type Square = [[f64; B]; B];
/// The part of the sums that's the same for every tube: `far` is a leg that never ends, `block` the corner by itself, `shut` across it, and `round` and `wall` from one side of it to the next.
struct Table { cos: Vec<[f64; B]>, power: [[f64; B]; 4], far: Square, block: Square, shut: Square, round: Square, wall: Square }
fn table() -> &'static Table {
    static T: OnceLock<Table> = OnceLock::new(); T.get_or_init(|| {
        // Points along a join, bunched up at the sharp corner.
        let points: Vec<(f64, f64, [f64; B])> = gauss(200).into_iter().map(|(s, w)| { let (x, w) = (s * s * s, 3.0 * s * s * w); let y = 1.0 - x; let sharp = (x * (2.0 - x)).cbrt().recip(); let a = 1.0 / 6.0; let mut g = [0.0; 2 * K]; g[0] = 1.0; g[1] = 2.0 * a * y; for n in 2..2 * K { let k = n as f64; g[n] = (2.0 * y * (k + a - 1.0) * g[n - 1] - (k + 2.0 * a - 2.0) * g[n - 2]) / k; } (x, w, std::array::from_fn(|i| if i < K { sharp * g[2 * i] } else { x.powi((i - K) as i32) })) }).collect();
        let over = |f: &dyn Fn(f64) -> f64| -> [f64; B] { let mut o = [0.0; B]; for (x, w, b) in &points { let k = w * f(*x); for (o, b) in o.iter_mut().zip(b) { *o += k * b; } } o };
        let p = |n: usize| n as f64 * PI; let cos: Vec<[f64; B]> = (1..=N).map(|n| over(&|x| 2.0 * (p(n) * x).cos())).collect(); let near: Vec<[f64; B]> = (1..=N).map(|n| over(&|x| ((-p(n) * x).exp() + (-p(n) * (2.0 - x)).exp()) / (1.0 - (-2.0 * p(n)).exp()))).collect(); let away: Vec<[f64; B]> = (1..=N).map(|n| over(&|x| ((-p(n) * (1.0 - x)).exp() + (-p(n) * (1.0 + x)).exp()) / (1.0 - (-2.0 * p(n)).exp()))).collect();
        // The terms die away slowly, as powers of n that go down by thirds. Five of them, matched to the last terms worked out, say what the rest come to.
        let to = [7.0 / 3.0, 8.0 / 3.0, 3.0, 10.0 / 3.0, 11.0 / 3.0]; let at = [N, N * 4 / 5, N * 3 / 5, N * 9 / 20, N / 3]; let rest: Vec<f64> = { let mut a = vec![vec![0.0; 6]; 5]; for (r, e) in to.iter().enumerate() { for (c, n) in at.iter().enumerate() { a[r][c] = (*n as f64).powf(-e); } let m = N as f64; a[r][5] = m.powf(1.0 - e) / (e - 1.0) - m.powf(-e) / 2.0 + e * m.powf(-e - 1.0) / 12.0; } clear(&mut a) };
        let sum = |a: &[[f64; B]], b: &[[f64; B]]| -> Square { std::array::from_fn(|i| std::array::from_fn(|j| { let term = |n: usize| a[n - 1][i] * b[n - 1][j] / p(n); (1..=N).map(term).sum::<f64>() + at.iter().zip(&rest).map(|(n, w)| w * term(*n)).sum::<f64>() })) };
        let add = |f: &dyn Fn(f64) -> f64| -> Square { std::array::from_fn(|i| std::array::from_fn(|j| (1..=12).map(|n| cos[n - 1][i] * cos[n - 1][j] / p(n) * f(p(n)) / 2.0).sum())) };
        let far = sum(&cos, &cos).map(|r| r.map(|x| x / 2.0)); let more = add(&|x| 1.0 / x.tanh() - 1.0); let x = sum(&cos, &near); let block = std::array::from_fn(|i| std::array::from_fn(|j| far[i][j] + more[i][j])); let (shut, round, wall) = (add(&|x| 1.0 / x.sinh()), std::array::from_fn(|i| std::array::from_fn(|j| (x[i][j] + x[j][i]) / 2.0)), sum(&cos, &away));
        Table { power: std::array::from_fn(|m| over(&|x| x.powi(m as i32))), cos, far, block, shut, round, wall }
    })
}
/// The answers to a few sums at once, each row ending in what it comes to.
fn clear(a: &mut [Vec<f64>]) -> Vec<f64> { let n = a.len(); for c in 0..n { let p = (c..n).max_by(|&i, &j| a[i][c].abs().total_cmp(&a[j][c].abs())).unwrap_or(c); a.swap(c, p); for r in 0..n { if r != c { let k = a[r][c] / a[c][c]; for x in c..=n { a[r][x] -= k * a[c][x]; } } } } (0..n).map(|i| a[i][n] / a[i][i]).collect() }
fn plus(a: Row, b: Row) -> Row { std::array::from_fn(|i| a[i] + b[i]) }
fn times(k: f64, a: Row) -> Row { a.map(|x| k * x) }

/// The most the flow can store, for a tube `b` by `h` with walls one thick, over a quarter of it: pushed along `h`, or twisted. `v` is how much thinner it gets when pulled.
fn quarter(b: f64, h: f64, v: f64, twist: bool) -> f64 {
    let t = table(); let (w, d) = (b / 2.0, h / 2.0); let (yi, zi) = (w - 1.0, d - 1.0); let s = zi + d; let unit = |i: usize| -> Row { let mut o = [0.0; M]; o[i] = 1.0; o }; let one = |x: f64| -> Row { let mut o = [0.0; M]; o[0] = x; o }; let e = 2.0 * (1.0 + v);
    let (area, tall, broad) = (w * d - yi * zi, (w * d.powi(3) - yi * zi.powi(3)) / 3.0, (d * w.powi(3) - zi * yi.powi(3)) / 3.0); let c = v * (tall - broad) / (2.0 * area);
    // At each join, and at the block's outside wall: the plain flow, and what it's the slope of, in powers of how far along. How much crosses each join in all comes first.
    let mean = |p: &[Row; 4]| (0..4).fold([0.0; M], |a, i| plus(a, times(1.0 / (i + 1) as f64, p[i]))); let known = |p: [f64; 4]| p.map(one); let (over, down, leg): (Row, Row, Row); let (f1, p1, f2, p2, mut fa, mut pa, mut fb, mut pb, mut fw, mut pw): ([Row; 4], [Row; 4], [Row; 4], [Row; 4], [Row; 4], [Row; 4], [Row; 4], [Row; 4], [Row; 4], [Row; 4]);
    if twist {
        over = unit(M - 1); down = times(-1.0, over); let top = plus(over, one(s)); leg = plus(down, one(-(yi + w)));
        f1 = [plus(top, one(-2.0 * zi)), one(-2.0), one(0.0), one(0.0)]; p1 = [plus(times(yi, top), one(-yi * zi)), one(-yi), one(0.0), one(0.0)]; f2 = [plus(leg, one(2.0 * yi)), one(2.0), one(0.0), one(0.0)]; p2 = [plus(times(zi, leg), one(yi * zi)), one(zi), one(0.0), one(0.0)];
        fa = known([-2.0 * zi, -2.0, 0.0, 0.0]); pa = known([-yi * zi, -yi, 0.0, 0.0]); fb = known([0.0; 4]); pb = known([-yi * zi, -zi, 0.0, 0.0]); fw = known([-2.0 * zi, -2.0, 0.0, 0.0]); pw = known([-w * zi, -w, 0.0, 0.0]);
    } else {
        over = one(yi * s * (1.0 + v)); down = one(-(1.0 + v) * (d * d - zi * zi) * w); let cube = |a: f64, b: f64, c: f64, k: f64| -> [f64; 4] { [k + c * zi + b * zi * zi + a * zi.powi(3), c + 2.0 * b * zi + 3.0 * a * zi * zi, b + 3.0 * a * zi, a] }; // a z3 + b z2 + c z + k, from the join up
        f1 = known([2.0 * v * yi * zi + s * yi, 2.0 * v * yi, 0.0, 0.0]); p1 = known(cube((2.0 - v) / 6.0, -s / 2.0, v * yi * yi / 2.0 + c + zi * d, s * yi * yi / 2.0));
        let g = [(1.0 + v) * zi * zi - c - v * yi * yi, -2.0 * v * yi, -v, 0.0]; let al = down[0] - mean(&known(g))[0]; leg = one(al); f2 = known([g[0] + al, g[1], g[2], 0.0]); p2 = known([(2.0 + v) * zi.powi(3) / 6.0 + al * zi - v * yi * yi * zi / 2.0, -v * yi * zi, -v * zi / 2.0, 0.0]);
        let plain = |y: f64| cube((2.0 - v) / 6.0, 0.0, v * y * y / 2.0 + c - d * d, 0.0); fa = known([2.0 * v * yi * zi, 2.0 * v * yi, 0.0, 0.0]); pa = known(plain(yi)); fb = known([zi * zi - d * d, 0.0, 0.0, 0.0]); pb = known([plain(yi)[0], v * yi * zi, v * zi / 2.0, 0.0]); fw = known([2.0 * v * w * zi, 2.0 * v * w, 0.0, 0.0]); pw = known(plain(w));
    }
    // A plain flow round the block's corner takes up what crosses it in all, so the waves only have to do the rest.
    let g2 = plus(over, times(-1.0, mean(&fa))); let g1 = times(-0.5, plus(mean(&fw), g2)); let g3 = times(2.0, g1); let less = times(-1.0, g1);
    fa[0] = plus(fa[0], g2); pa[1] = plus(pa[1], g3); pa[2] = plus(pa[2], less); fb[0] = plus(fb[0], g3); pb[1] = plus(pb[1], g2); pb[2] = plus(pb[2], g1); fw[0] = plus(fw[0], plus(g3, g2)); pw[0] = plus(pw[0], plus(g1, g2)); pw[1] = plus(pw[1], g3); pw[2] = plus(pw[2], less);
    let all = t.power[0][0]; let flow = |from: usize, all_: Row, plain: &[Row; 4]| -> Flow { std::array::from_fn(|i| if i == 0 { times(1.0 / all, all_) } else if i < K { if from > 0 { unit(from + i - 1) } else { [0.0; M] } } else { times(-1.0, plain[i - K]) }) }; let (a, bb) = (1, K);
    let (q1, q2, qa, qb, qw) = (flow(a, over, &f1), flow(bb, down, &f2), flow(a, over, &fa), flow(bb, down, &fb), flow(0, [0.0; M], &fw));
    let mut q = [[0.0; M]; M]; let mut both = |x: &Flow, s: &Square, y: &Flow, k: f64| { for i in 0..B { let r: Row = (0..B).fold([0.0; M], |r, j| plus(r, times(s[i][j], y[j]))); for m in 0..M { if x[i][m] != 0.0 { for n in 0..M { q[m][n] += k * x[i][m] * r[n]; } } } } };
    // A leg that ends: its far end holds the flow back a little, or lets it through a little more easily.
    let end = |l: f64, odd: bool| -> Square { let mut o = t.far; for n in 1..=N { let x = (-2.0 * n as f64 * PI * l).exp(); if x < 1e-13 { break; } let k = if odd { -x / (1.0 + x) } else { x / (1.0 - x) } / (n as f64 * PI); let c = &t.cos[n - 1]; for i in 0..B { for j in 0..B { o[i][j] += k * c[i] * c[j]; } } } o };
    both(&q1, &end(yi, twist), &q1, -1.0); both(&q2, &end(zi, true), &q2, -1.0); for x in [&qa, &qb, &qw] { both(x, &t.block, x, -1.0); } both(&qa, &t.shut, &qw, 2.0); both(&qb, &t.round, &qa, -2.0); both(&qw, &t.wall, &qb, 2.0);
    for (x, p, k) in [(&q1, &p1, -2.0), (&q2, &p2, -2.0), (&qa, &pa, 2.0), (&qb, &pb, 2.0), (&qw, &pw, -2.0)] { for i in 0..B { for (j, p) in p.iter().enumerate() { let g = k * t.power[j][i]; for m in 0..M { if p[m] != 0.0 { for n in 0..M { q[m][n] += g * p[m] * x[i][n]; } } } } } }
    // What the plain flows do by themselves, over each of the three.
    let g = gauss(5); let mut part = |y0: f64, y1: f64, z0: f64, z1: f64, f: &dyn Fn(f64, f64) -> (Row, Row)| { for &(a, wa) in &g { for &(b, wb) in &g { let (y, z, k) = (y0 + (y1 - y0) * a, z0 + (z1 - z0) * b, wa * wb * (y1 - y0) * (z1 - z0)); let (gy, gz) = if twist { (-z, y) } else { (v * y * z, v / 2.0 * (z * z - y * y) - c) }; let (fy, fz) = f(y, z); for m in 0..M { q[0][m] += 2.0 * k * (fy[m] * gy + fz[m] * gz); for n in 0..M { q[m][n] -= k * (fy[m] * fy[n] + fz[m] * fz[n]); } } } } };
    if twist { let top = plus(over, one(s)); part(0.0, yi, zi, d, &|_, z| (plus(top, one(-2.0 * z)), one(0.0))); part(yi, w, 0.0, zi, &|y, _| (one(0.0), plus(leg, one(2.0 * y)))); part(yi, w, zi, d, &|y, z| (plus(plus(g2, times(y - yi, g3)), one(-2.0 * z)), plus(g3, times(-(z - zi), g3)))); }
    else { part(0.0, yi, zi, d, &|y, z| (one(2.0 * v * y * z + s * y), one(z * z - s * z + zi * d))); part(yi, w, 0.0, zi, &|y, z| (one(0.0), plus(leg, one((1.0 + v) * z * z - v * y * y - c)))); part(yi, w, zi, d, &|y, z| (plus(plus(g2, times(y - yi, g3)), one(2.0 * v * y * z)), plus(plus(g3, times(-(z - zi), g3)), one(z * z - d * d)))); }
    // The flow settles where it stores the most.
    let n = if twist { M - 1 } else { M - 2 }; let r = |i: usize| (q[i][0] + q[0][i]) / 2.0; let mut a: Vec<Vec<f64>> = (1..=n).map(|i| (1..=n).map(|j| (q[i][j] + q[j][i]) / 2.0).chain([r(i)]).collect()).collect(); let x = clear(&mut a); let best = q[0][0] - x.iter().enumerate().map(|(i, x)| x * r(i + 1)).sum::<f64>();
    if twist { 4.0 * best } else { -(e * tall).powi(2) * 4.0 / best / (4.0 * area) }
}
/// Works each size out once.
fn kept(b: f64, h: f64, v: f64, twist: bool) -> f64 {
    thread_local! { static DONE: RefCell<HashMap<[u64; 4], f64>> = RefCell::new(HashMap::new()); }
    let key = [b.to_bits(), h.to_bits(), v.to_bits(), twist as u64]; if let Some(x) = DONE.with(|d| d.borrow().get(&key).copied()) { return x; } let x = quarter(b, h, v, twist); DONE.with(|d| { let mut d = d.borrow_mut(); if d.len() >= 1000 { d.clear(); } d.insert(key, x); }); x
}
/// One over the share: how much more a tube `b` across and `h` deep, with walls `t` thick, slides than if the push were spread evenly. It's bent along `h`.
pub fn slide(b: f64, h: f64, t: f64, v: f64) -> f64 { 1.0 / kept(b / t, h / t, v, false) }
/// How hard it is to twist, before what it's made of comes in.
pub fn twist(b: f64, h: f64, t: f64) -> f64 { let (b, h) = (b.max(h), b.min(h)); kept(b / t, h / t, 0.0, true) * t.powi(4) }
