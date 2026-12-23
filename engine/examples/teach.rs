// Teaches the test robots to walk and prints what they learned: cargo run --release --example teach [rounds]
#[path = "../tests/common/robots.rs"] mod robots; use engine::walk::*; use robots::*;
fn main() {
    let rounds: usize = std::env::args().nth(1).and_then(|x| x.parse().ok()).unwrap_or(12); let names = ["duck", "bigger duck", "heavy duck", "person", "dog"]; let fast = [0.18, 0.22, 0.18, 0.35, 0.5];
    let make = |k: usize| match k { 0 => duck(0.107, 0.825, 4.0, 0.45, 10.8, false), 1 => duck(0.15, 1.6, 9.0, 1.2, 10.0, false), 2 => duck(0.107, 1.2, 6.0, 0.6, 10.8, false), 3 => duck(0.3, 5.0, 90.0, 9.0, 9.0, true), _ => dog(0.16, 3.0, 30.0, 3.0, 9.0) };
    // One set of starting numbers for every two-legged robot without sideways ankles, as multiples of the plain guess.
    if rounds == 0 {
        let lo = [0.7, 0.9, 0.6, 0.8, 0.0, 0.0, 0.0, 0.0, -0.1, -0.4, 0.5, 0.3, 0.8, 0.0, -0.01, -0.1, 0.0]; let hi = [1.4, 1.04, 2.5, 1.4, 0.3, 2.5, 0.8, 0.12, 0.1, 0.4, 1.4, 1.3, 1.0, 0.08, 0.02, 0.1, 0.12]; let start = [1.0, 0.97, 1.1, 1.2, 0.04, 1.7, 0.1, 0.06, 0.0, 0.0, 1.0, 0.6, 0.98, 0.05, 0.003, 0.0, 0.03];
        let put = |g: Gait, x: &[f64]| Gait { period: g.period * x[0], height: g.height * x[1], lift: g.lift * x[2], wide: g.wide * x[3], both: x[4], press: x[5], tilt: x[6], rate: x[7], trim: x[8], lean: x[9], along: x[10], across: x[11], early: x[12], dig: x[13], look: x[14], duck: x[15], drive: x[16], ..g };
        let mark = |x: &[f64]| (0..3).map(|k| { let (mut s, mut w) = make(k); w.gait = put(w.gait, x); course(&mut s, &mut w, fast[k], 0.001).cost }).sum::<f64>() / 3.0;
        let mut t = engine::tune::Tune::new(&start, &lo, &hi, 0.12, 24, 1); let at = std::time::Instant::now();
        while at.elapsed().as_secs_f64() < 40.0 { let g = t.ask(); let v: Vec<f64> = std::thread::scope(|sc| { let hs: Vec<_> = g.chunks(3).map(|c| sc.spawn(move || c.iter().map(|x| mark(x)).collect::<Vec<_>>())).collect(); hs.into_iter().flat_map(|h| h.join().unwrap()).collect() }); t.tell(&v); }
        println!("rounds {} best {:.3}\n{:?}\nmiddle {:.3} {:?}", t.round, t.best.0, t.best.1.iter().map(|x| (x * 1000.0).round() / 1000.0).collect::<Vec<_>>(), mark(&t.middle()), t.middle().iter().map(|x| (x * 1000.0).round() / 1000.0).collect::<Vec<_>>());
        for k in 0..3 { let (mut s, mut w) = make(k); w.gait = put(w.gait, &t.middle()); println!("{}: {:?}", names[k], course(&mut s, &mut w, fast[k], 0.001)); } return;
    }
    std::thread::scope(|sc| { let hs: Vec<_> = (0..names.len()).map(|k| sc.spawn(move || { let (mut s, mut w) = make(k); (course(&mut s, &mut w, fast[k], 0.001), teach(|| make(k), fast[k], rounds, 12, 1)) })).collect(); for (k, h) in hs.into_iter().enumerate() { let (a, (g, m)) = h.join().unwrap(); println!("{} before {a:?}\n  after {m:?}\n  {g:?}", names[k]); } });
}
