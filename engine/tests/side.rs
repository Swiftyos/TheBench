//! The same rounded shapes solved in CalculiX 2.24 with 20-corner bricks, made finer until the answer stopped moving. `side.py` beside this file makes and solves them.
mod common; use common::known; use engine::{field::*, math::*};
fn cut(n: [usize; 3], h: f64, inside: impl Fn(f64, f64) -> bool) -> Vec<f32> {
    let s = 8; let mut one = vec![0f32; n[0] * n[1]]; for j in 0..n[1] { for i in 0..n[0] { let mut c = 0; for a in 0..s { for b in 0..s { let g = |i: usize, a: usize| (i as f64 + (a as f64 + 0.5) / s as f64) * h; if inside(g(i, a), g(j, b)) { c += 1; } } } one[j * n[0] + i] = c as f32 / (s * s) as f32; } }
    one.repeat(n[2])
}
const BY: &str = "CalculiX 2.24, same part";
// The peak is what the solver finds. What a part is judged by is averaged over 2 mm, so it reads lower at a small round corner. The limits are what cubes half a millimetre wide reach today: tighten them as it gets better.
#[test] fn a_plate_with_a_hole() {
    let h = 0.5; let n = [120, 40, 8]; let f = cut(n, h, |x, y| (x - 30.0).powi(2) + (y - 10.0).powi(2) > 16.0); let mut p = Press::new(n, h * 1e-3, 2e9, 0.35, &f); let (w, t) = (0.02, 0.004);
    p.hold(V3::ZERO, v3(0.0, w, t), [true, false, false], V3::ZERO); p.hold(V3::ZERO, V3::ZERO, [true; 3], V3::ZERO); p.hold(v3(0.0, w, 0.0), v3(0.0, w, 0.0), [true, false, true], V3::ZERO); p.push(v3(0.06, 0.0, 0.0), v3(0.06, w, t), v3(800.0, 0.0, 0.0)); p.solve(1e-6, 600); let a = p.hurt(1.0, 0.002);
    known("side by side", "stretch of a plate with an 8 mm hole, mm", p.far() * 1e3, 0.34907, 0.005, BY); known("side by side", "stress beside that hole, MPa", a.peak[0] / 1e6, 37.85, 0.04, BY);
}
#[test] fn a_bracket_with_a_round_corner() {
    let h = 0.5; let n = [80, 80, 20]; let f = cut(n, h, |x, y| x < 8.0 || y < 8.0 || (x < 11.0 && y < 11.0 && (x - 11.0).powi(2) + (y - 11.0).powi(2) > 9.0)); let mut p = Press::new(n, h * 1e-3, 2e9, 0.35, &f);
    p.hold(v3(0.0, 0.04, 0.0), v3(0.008, 0.04, 0.01), [true; 3], V3::ZERO); p.push(v3(0.04, 0.0, 0.0), v3(0.04, 0.008, 0.01), v3(0.0, -20.0, 0.0)); p.solve(1e-6, 600); let a = p.hurt(1.0, 0.002);
    known("side by side", "sag of an L-shaped bracket, mm", p.far() * 1e3, 1.4904, 0.002, BY); known("side by side", "stress in its corner, rounded 3 mm, MPa", a.peak[0] / 1e6, 10.75, 0.13, BY);
}
