mod common; use common::known; use engine::{cx::*, math::*, wires::*}; use std::f64::consts::PI;
const F: f64 = 299_792_458.0; // one metre to a wave
fn rod(x: f64, long: f64, r: f64) -> Wire { Wire { a: v3(x, 0.0, -long / 2.0), b: v3(x, 0.0, long / 2.0), r, sigma: 0.0 } }
fn mid(wire: usize) -> Spot { Spot { wire, at: 0.5 } }
fn ohms(l: &Lit) -> Cx { l.ports[0].0 / l.ports[0].1 }
fn dbi(n: &Net, l: &Lit) -> (f64, f64) { let half = n.ground != Ground::None; let (sum, top, ..) = total(|t, p| n.far(l, t, p), half, 90, 72); (10.0 * (4.0 * PI * top / l.put).log10(), sum / l.put) }
fn dipole(long: f64, r: f64, seg: f64) -> (Net, Lit) { let n = Net::new(&[rod(0.0, long, r)], &[mid(0)], &[], Ground::None, seg).unwrap(); let l = n.light(F, &[Cx::ONE]).unwrap(); (n, l) }
/// The length that rings, as a share of a wave.
fn rings(r: f64) -> f64 { let (mut lo, mut hi) = (0.42, 0.5); for _ in 0..30 { let m = (lo + hi) / 2.0; if ohms(&dipole(m, r, 0.0125).1).im < 0.0 { lo = m } else { hi = m } } lo }

/// Books give ohms for a wire with no thickness. How far off a real one is goes as one over the logarithm of its thinness, so two very thin ones point at it.
fn thin(f: impl Fn(f64) -> Cx) -> Cx { let (a, b) = (1e-30, 1e-60); let o = |r: f64| 1.0 / (2.0 * (0.5 / r as f64).ln()); let (p, q) = (f(a), f(b)); q + (q - p) * (o(b) / (o(a) - o(b))) }
#[test] fn a_plain_dipole() {
    let (n, l) = dipole(0.5, 1e-5, 0.0125); let z = ohms(&l); let (g, all) = dbi(&n, &l); println!("z {z:?}");
    known("wire antennas", "gain of a half-wave dipole, dBi", g, 2.15, 0.02, "Balanis, Antenna Theory, 4.6: 1.643 times"); known("wire antennas", "watts out over watts in, no losses", all, 1.0, 0.005, "Energy has to balance");
    let t = thin(|r| ohms(&dipole(0.5, r, 0.0125).1)); known("wire antennas", "ohms of an infinitely thin half-wave dipole", t.re, 73.1, 0.01, "Balanis 4.6: 73 + 42.5j"); known("wire antennas", "the part a quarter turn ahead, 25000 times as long as thick", z.im, 42.5, 0.05, "Balanis 4.6, for no thickness at all");
    known("wire antennas", "length that rings, 50 times as long as thick", rings(0.0047), 0.475, 0.025, "Balanis, table 4.2: 5% short, a rule of thumb"); known("wire antennas", "length that rings, 5000 times as long as thick", rings(0.0000486), 0.49, 0.01, "Balanis, table 4.2: 2% short");
}
#[test] fn finer_pieces_change_little() { let z = |s| ohms(&dipole(0.47, 0.001, s).1); let (a, b, c) = (z(0.05), z(0.025), z(0.0125)); println!("{a:?} {b:?} {c:?}"); assert!((b - c).abs() < 0.6 * (a - b).abs() && (b - c).abs() < 1.5); }
#[test] fn a_whip_on_a_metal_roof() {
    let w = Wire { a: V3::ZERO, b: v3(0.0, 0.0, 0.235), r: 0.001, sigma: 0.0 }; let n = Net::new(&[w], &[Spot { wire: 0, at: 0.0 }], &[], Ground::Perfect, 0.0125).unwrap(); let l = n.light(F, &[Cx::ONE]).unwrap(); let whole = ohms(&dipole(0.47, 0.001, 0.0125).1); let (g, all) = dbi(&n, &l);
    known("wire antennas", "ohms of a whip on metal, against half a dipole", ohms(&l).re, whole.re / 2.0, 0.002, "Image theory"); known("wire antennas", "gain of a quarter-wave whip on metal, dBi", g, 5.15, 0.012, "Balanis 4.7: a dipole's and 3 dB"); known("wire antennas", "watts out over watts in, over metal", all, 1.0, 0.005, "Energy has to balance");
}
#[test] fn two_dipoles_feel_each_other() {
    // Driven together and then against each other, half the difference is what one does to the other.
    let m = thin(|r| { let n = Net::new(&[rod(0.0, 0.5, r), rod(0.5, 0.5, r)], &[mid(0), mid(1)], &[], Ground::None, 0.0125).unwrap(); let z = |v| ohms(&n.light(F, &[Cx::ONE, v]).unwrap()); (z(Cx::ONE) - z(-Cx::ONE)) * 0.5 }); known("wire antennas", "ohms one dipole puts in another, half a wave away", m.re, -12.5, 0.03, "Balanis, fig 8.21: -12.5 - 29.9j"); known("wire antennas", "the part of that a quarter turn behind", m.im, -29.9, 0.02, "Balanis, fig 8.21");
}
#[test] fn folded_and_looped() {
    let (h, s, r) = (0.2325, 0.01, 0.0008); let p = [v3(0.0, 0.0, -h), v3(0.0, 0.0, h), v3(s, 0.0, h), v3(s, 0.0, -h)]; let w: Vec<Wire> = (0..4).map(|i| Wire { a: p[i], b: p[(i + 1) % 4], r, sigma: 0.0 }).collect();
    let (mut lo, mut hi) = (0.9, 1.1); let at = |k: f64| { let w: Vec<Wire> = w.iter().map(|w| Wire { a: w.a * k, b: w.b * k, ..*w }).collect(); let n = Net::new(&w, &[mid(0)], &[], Ground::None, 0.0125).unwrap(); ohms(&n.light(F, &[Cx::ONE]).unwrap()) }; for _ in 0..30 { let m = (lo + hi) / 2.0; if at(m).im < 0.0 { lo = m } else { hi = m } }
    known("wire antennas", "ohms of a folded dipole when it rings", at(lo).re, 288.0, 0.06, "Balanis 9.5: four times a dipole's 72");
    // A small loop, 24 sides.
    let c = 0.03; let rad = c / (2.0 * PI); let p = |i: usize| { let a = 2.0 * PI * i as f64 / 24.0; v3(rad * a.cos(), rad * a.sin(), 0.0) }; let w: Vec<Wire> = (0..24).map(|i| Wire { a: p(i), b: p((i + 1) % 24), r: 0.00005, sigma: 0.0 }).collect(); let n = Net::new(&w, &[Spot { wire: 0, at: 0.0 }], &[], Ground::None, 0.01).unwrap(); let l = n.light(F, &[Cx::ONE]).unwrap(); let area = 0.5 * 24.0 * rad * rad * (2.0 * PI / 24.0).sin();
    println!("loop {:?}", ohms(&l)); known("wire antennas", "gain of a small loop, dBi", dbi(&n, &l).0, 1.76, 0.03, "Balanis 5.2: 1.5 times"); known("wire antennas", "ohms a small loop sends out with", ohms(&l).re, 31171.0 * area * area, 0.06, "Balanis 5-24: 31171 (S/λ²)²");
}
#[test] fn a_yagi_from_the_book() {
    let (r, f) = (0.00425, 0.2); let n = Net::new(&[rod(0.0, 0.482, r), rod(f, 0.46, r), rod(2.0 * f, 0.442, r)], &[mid(1)], &[], Ground::None, 0.02).unwrap(); let l = n.light(F, &[Cx::ONE]).unwrap(); let (g, all) = dbi(&n, &l);
    let back = |ph: f64| { let e = n.far(&l, PI / 2.0, ph); e[0].sq() + e[1].sq() }; println!("front to back {:.1} dB, {:?} ohm", 10.0 * (back(0.0) / back(PI)).log10(), ohms(&l)); assert!((all - 1.0).abs() < 0.005); known("wire antennas", "gain of a 3-element Yagi, 0.4 waves long, dBi", g, 9.25, 0.05, "Viezbicke, NBS Technical Note 688, measured: 7.1 dB over a dipole");
}
#[test] fn a_long_helix() {
    // Six turns at 13 degrees over metal, at the size where King and Wong found the most gain: 1.135 waves round.
    let (turns, sides, round) = (6, 16, 1.135); let rad = round / (2.0 * PI); let rise = round * 13f64.to_radians().tan(); let p = |i: usize| { let a = 2.0 * PI * i as f64 / sides as f64; v3(rad * a.cos(), rad * a.sin(), 0.03 + rise * i as f64 / sides as f64) }; let mut w = vec![Wire { a: v3(rad, 0.0, 0.0), b: p(0), r: 0.004, sigma: 0.0 }]; for i in 0..turns * sides { w.push(Wire { a: p(i), b: p(i + 1), r: 0.004, sigma: 0.0 }); }
    let n = Net::new(&w, &[Spot { wire: 0, at: 0.0 }], &[], Ground::Perfect, 0.05).unwrap(); let l = n.light(F, &[Cx::ONE]).unwrap(); let (g, all) = dbi(&n, &l); let e = n.far(&l, 0.0, 0.0); let (a, b) = ((e[0] + e[1] * Cx::J).abs(), (e[0] - e[1] * Cx::J).abs()); println!("helix {:?} ohm, twist {:.2}", ohms(&l), (a.max(b) + a.min(b)) / (a.max(b) - a.min(b))); assert!((all - 1.0).abs() < 0.01);
    let nt = turns as f64; let book = 8.3 * f64::powf(round, (nt + 2.0).sqrt() - 1.0) * (nt * rise).powf(0.8) * (12.5f64.to_radians().tan() / 13f64.to_radians().tan()).powf(nt.sqrt() / 2.0); known("wire antennas", "gain of a 6-turn helix over metal, dBi", g, 10.0 * book.log10(), 0.08, "King and Wong 1980, fitted to what they measured");
}
#[test] fn copper_gets_warm() {
    let (r, sigma, long) = (0.0001, 5.8e7, 0.48); let n = Net::new(&[Wire { sigma, ..rod(0.0, long, r) }], &[mid(0)], &[], Ground::None, 0.0125).unwrap(); let l = n.light(F, &[Cx::ONE]).unwrap(); let rs = (PI * F * MU0 / sigma).sqrt(); let lost = 2.0 * l.wire / l.ports[0].1.sq(); let (_, all) = dbi(&n, &l);
    known("wire antennas", "ohms lost in the copper of a thin dipole", lost, rs * long / (4.0 * PI * r), 0.05, "Balanis 2-90b: half the skin's ohms"); known("wire antennas", "watts out and lost, over watts in", all + l.wire / l.put, 1.0, 0.005, "Energy has to balance"); known("wire antennas", "ohms a metre of 1 mm copper at 10 MHz", skin(1e7, 0.0005, 5.8e7).re, 0.27, 0.03, "Terman: 0.0166√f / d"); known("wire antennas", "ohms a metre of 1 mm copper at 50 Hz", skin(50.0, 0.0005, 5.8e7).re, 0.02195, 0.002, "Its length over its area");
}
#[test] fn a_coil_shortens_a_whip() {
    // A coil at the foot that cancels the whip's own reactance leaves only its ohms.
    let w = Wire { a: V3::ZERO, b: v3(0.0, 0.0, 0.1), r: 0.001, sigma: 0.0 }; let foot = Spot { wire: 0, at: 0.0 }; let go = |l: &[Load]| { let n = Net::new(&[w], &[foot], l, Ground::Perfect, 0.01).unwrap(); ohms(&n.light(F, &[Cx::ONE]).unwrap()) }; let bare = go(&[]); let z = go(&[Load { spot: foot, r: 2.0, l: -bare.im / (2.0 * PI * F), c: 0.0, side: false }]); println!("{bare:?} {z:?}"); assert!(z.im.abs() < 1e-6 && (z.re - bare.re - 2.0).abs() < 1e-6);
}
#[test] fn over_soil() {
    // High up, the ground hardly matters to the ohms. A whip on soil sends nothing along it.
    let up = |z: f64, g| { let w = Wire { a: v3(-0.235, 0.0, z), b: v3(0.235, 0.0, z), r: 0.001, sigma: 0.0 }; let n = Net::new(&[w], &[mid(0)], &[], g, 0.02).unwrap(); let l = n.light(F, &[Cx::ONE]).unwrap(); (ohms(&l), dbi(&n, &l)) }; let s = Ground::Soil(13.0, 0.005); let (z, (g, all)) = up(0.5, s); let (zp, (gp, ap)) = up(0.5, Ground::Perfect); let far = up(6.0, s).0; let free = ohms(&dipole(0.47, 0.001, 0.02).1);
    println!("soil {z:?} {g:.2} {all:.3}, metal {zp:?} {gp:.2} {ap:.3}, far {far:?} {free:?}"); assert!((far - free).abs() < 1.0); assert!(all < 0.95 && all > 0.6 && g < gp); known("wire antennas", "gain of a dipole half a wave over metal, dBi", gp, 8.4, 0.03, "ARRL Antenna Book: about 8.4");
}
#[test] fn close_to_a_dipole() {
    // Far enough out, the near field is the far field.
    let (n, l) = dipole(0.48, 0.001, 0.0125); let d = 20.0; let (e, h) = n.near(&l, v3(d, 0.0, 0.0)); let f = n.far(&l, PI / 2.0, 0.0); known("wire antennas", "volts a metre 20 waves out, near sums over far", e, (0.5 * (f[0].sq() + f[1].sq())).sqrt() / d, 0.002, "The two have to agree"); known("wire antennas", "volts over amps in a wave", e / h, 376.73, 0.002, "The resistance of empty space");
}
#[test] fn says_what_is_wrong() { let bad = |w: &[Wire], f: &[Spot], g| Net::new(w, f, &[], g, 0.02).err().unwrap_or_default(); assert!(bad(&[], &[mid(0)], Ground::None).contains("no wire")); assert!(bad(&[rod(0.0, 0.5, 0.001)], &[], Ground::None).contains("feeds")); assert!(bad(&[rod(0.0, 0.5, 0.001)], &[mid(0)], Ground::Perfect).contains("under")); assert!(bad(&[rod(0.0, 0.5, 0.001)], &[Spot { wire: 0, at: 0.0 }], Ground::None).contains("loose end")); assert!(bad(&[rod(0.0, 0.5, 0.001)], &[mid(3)], Ground::None).contains("isn't there")); }

#[test] fn crossed_wires_are_joined() {
    let ghz = 0.3e9; let w = |a: V3, b: V3| Wire { a, b, r: 0.001, sigma: 0.0 }; let up = v3(0.0, 0.0, 0.235); let (l, r) = (v3(0.0, -0.1, 0.1), v3(0.0, 0.1, 0.1)); let mid = v3(0.0, 0.0, 0.1); let feed = [Spot { wire: 0, at: 0.5 }];
    let z = |ws: &[Wire]| { let n = Net::new(ws, &feed, &[], Ground::None, 0.025).unwrap(); let l = n.light(ghz, &[Cx::ONE]).unwrap(); l.ports[0].0 * (Cx::ONE / l.ports[0].1) };
    let (whole, split) = (z(&[w(-up, up), w(l, r)]), z(&[w(-up, up), w(l, mid), w(mid, r)])); assert!((whole - split).sq().sqrt() < 0.02 * split.sq().sqrt(), "{whole:?} {split:?}");
    let bad = |b: Wire| Net::new(&[w(-up, up), b], &feed, &[], Ground::None, 0.025).err().expect("they overlap"); bad(w(-up, up)); bad(w(v3(0.0001, 0.0, -0.2), v3(0.0001, 0.0, 0.2))); bad(w(v3(0.0015, -0.1, 0.05), v3(0.0015, 0.1, 0.05)));
    assert!(Net::new(&[w(-up, up), w(v3(0.01, 0.0, -0.2), v3(0.01, 0.0, 0.2))], &feed, &[], Ground::None, 0.025).is_ok(), "a centimetre apart is fine");
}
