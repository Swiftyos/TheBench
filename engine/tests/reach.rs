//! Known answers for the container shop's reach and transfer solver, from
//! hardware/container-chopshop/A/design/01-layout-and-reach.md (test plan T2, T4, T5, T7g).
mod common;
use common::known;
use engine::reach::{shop_reach, trapezoid, HDR};

const STEP: f64 = 0.02;

#[derive(Clone)]
struct Job { h: [f64; HDR], bays: Vec<[f64; 9]>, obs: Vec<[f64; 6]>, pts: Vec<[f64; 5]>, loads: Vec<[f64; 4]>, moves: Vec<[f64; 4]> }
impl Job {
    fn bare() -> Job {
        let mut h = [0.0; HDR];
        h[0] = 0.95; h[1] = 10.95; h[2] = 1.5; h[3] = 2.0; h[4] = 0.60; h[5] = 2.00; h[6] = 0.5; h[7] = 1.0;
        h[8] = 180.0; h[9] = 120.0; h[10] = 240.0; h[11] = 1.30; h[12] = 0.25; h[13] = 0.65; h[14] = 0.65;
        h[15] = 0.0; h[16] = 11.9; h[17] = -1.1; h[18] = 1.1; h[19] = 0.0; h[20] = 2.55; h[21] = 0.03; h[22] = 0.05;
        h[23] = 4.0; h[24] = 2.0; h[25] = 2.0; h[26] = 4.0; h[27] = 8.0; h[28] = 6.0; h[29] = 0.80; h[30] = 180.0; h[36] = STEP; h[37] = 20.0;
        Job { h, bays: vec![], obs: vec![], pts: vec![], loads: vec![], moves: vec![] }
    }
    fn tape(&self) -> Vec<f64> {
        let mut t: Vec<f64> = self.h.to_vec();
        t[31] = self.bays.len() as f64; t[32] = self.obs.len() as f64; t[33] = self.pts.len() as f64; t[34] = self.loads.len() as f64; t[35] = self.moves.len() as f64;
        for b in &self.bays { t.extend_from_slice(b); }
        for o in &self.obs { t.extend_from_slice(o); }
        for p in &self.pts { t.extend_from_slice(p); }
        for l in &self.loads { t.extend_from_slice(l); }
        for m in &self.moves { t.extend_from_slice(m); }
        t
    }
    fn run(&self) -> Out { Out::read(&shop_reach(&self.tape()).expect("the job should run")) }
    /// The 52-bay double-rack grid of the design, with its hand-off and corner points.
    fn shop() -> Job {
        let mut j = Job::bare();
        for &(side, tier) in &[(1.0, 0.0), (1.0, 1.0), (-1.0, 0.0), (-1.0, 1.0)] {
            for k in 0..13 {
                let x0 = 1.075 + 0.75 * k as f64; let x1 = x0 + 0.75;
                let (y0, y1) = if side > 0.0 { (0.45, 1.10) } else { (-1.10, -0.45) };
                let (z0, z1) = if tier == 0.0 { (0.10, 1.15) } else { (1.20, 2.50) };
                let merged = if k == 1 && side > 0.0 { 1.0 } else { 0.0 };
                j.bays.push([x0, x1, y0, y1, z0, z1, side, tier, merged]);
            }
        }
        for i in 0..52 {
            let b = j.bays[i]; let cx = 0.5 * (b[0] + b[1]); let z = if b[7] == 0.0 { 0.30 } else { 1.40 };
            j.pts.push([i as f64, cx, b[6] * 0.695, z, 3.0]);
        }
        for i in 0..52 {
            let b = j.bays[i]; let yb = b[6] * 1.05;
            for &(x, z) in &[(b[0] + 0.05, b[4] + 0.05), (b[1] - 0.05, b[4] + 0.05), (b[0] + 0.05, b[5] - 0.05), (b[1] - 0.05, b[5] - 0.05)] {
                j.pts.push([i as f64, x, yb, z, 4.0]);
            }
        }
        j
    }
}

#[allow(dead_code)]
struct Out { n_pts: usize, n_unreach: usize, n_moves: usize, n_blocked: usize, n_over: usize, pts: Vec<(usize, f64, f64, bool, i32, i32)>, moves: Vec<Move>, refs: [f64; 7] }
#[allow(dead_code)]
#[derive(Clone, Copy)]
struct Move { idx: usize, time: f64, tx: f64, tz: f64, tr: f64, clear: f64, blocked: bool, verified: bool, part: i32, obs: i32, at: f64 }
impl Out {
    fn read(o: &[f64]) -> Out {
        let n_pts = o[0] as usize; let n_moves = o[2] as usize; let n_tight = o[5] as usize;
        let mut i = 6;
        let mut pts = vec![];
        for _ in 0..n_pts { pts.push((o[i] as usize, o[i + 1], o[i + 2], o[i + 3] > 0.5, o[i + 4] as i32, o[i + 5] as i32)); i += 6; }
        let mut moves = vec![];
        for _ in 0..n_moves {
            moves.push(Move { idx: o[i] as usize, time: o[i + 1], tx: o[i + 2], tz: o[i + 3], tr: o[i + 4], clear: o[i + 7], blocked: o[i + 8] > 0.5, verified: o[i + 9] > 0.5, part: o[i + 10] as i32, obs: o[i + 11] as i32, at: o[i + 12] });
            i += 13;
        }
        i += n_tight;
        let mut refs = [0.0; 7]; refs.copy_from_slice(&o[i..i + 7]);
        Out { n_pts, n_unreach: o[1] as usize, n_moves, n_blocked: o[3] as usize, n_over: o[4] as usize, pts, moves, refs }
    }
    fn find(&self, idx: usize) -> (usize, f64, f64, bool, i32, i32) { *self.pts.iter().find(|p| p.0 == idx).unwrap() }
}

/// T4 closed forms and the reference move's sums, before any display rounding.
#[test]
fn transfer_times_and_reference_move() {
    let mut j = Job::shop();
    j.loads.push([0.60, 0.45, 0.35, 12.0]);
    j.moves.push([2.0, 49.0, 0.0, 0.0]);
    j.moves.push([2.0, 49.0, 0.0, 1.0]);
    let o = j.run();
    let m = o.moves[0]; let t = o.moves[1];
    known("reach", "trapezoid: 6 m rail at 1.5 m/s and 2.0 m/s2", m.tx, 4.75, 1e-9, "d/v + v/a");
    known("reach", "trapezoid: 0.80 m lift at 0.5 m/s and 1.0 m/s2", m.tz, 2.1, 1e-9, "d/v + v/a");
    known("reach", "trapezoid: 180 deg base at 120 deg/s and 240 deg/s2", m.tr, 2.0, 1e-9, "d/v + v/a");
    known("reach", "reference move AL02 to BU10, time", m.time, 16.75, 1e-9, "12 s handling + max(tX, tZ, tR)");
    known("reach", "reference move with tool change", t.time, 24.75, 1e-9, "16.75 s + 8 s");
    known("reach", "reference block time", o.refs[0], 16.75, 1e-9, "12 s + max(tX, tZ, tR)");
    known("reach", "reference block with tool change", o.refs[1], 24.75, 1e-9, "16.75 s + 8 s");
    known("reach", "short lift triangle: 0.1 m at 0.5 m/s and 1.0 m/s2", trapezoid(0.1, 0.5, 1.0), 2.0 * (0.1_f64).sqrt(), 1e-9, "2 sqrt(d/a)");
    known("reach", "over-time count", o.n_over as f64, 1.0, 0.0, "24.75 s > 20 s");
}

/// T2 radial screen on the 52-bay grid: worst corner, hand-off points, dead-zone distance.
#[test]
fn radial_screen_on_the_grid() {
    let o = Job::shop().run();
    let worst = o.pts[0];
    known("reach", "AL00 back corner, lower tier: distance 1.142366 m", worst.1, (1.05_f64.powi(2) + 0.45_f64.powi(2)).sqrt(), 1e-9, "sqrt(y^2 + dz^2) with shoulder at liftZ0");
    known("reach", "AL00 corner margin", worst.2, 1.30 - (1.05_f64.powi(2) + 0.45_f64.powi(2)).sqrt(), 1e-9, "reach - distance");
    assert!(worst.3, "the worst corner is still reachable");
    assert_eq!(o.n_pts, 260, "52 hand-offs and 4 corners for each bay");
    assert_eq!(o.n_unreach, 0);
    let lo = o.find(0); let up = o.find(13);
    known("reach", "lower hand-off distance", lo.1, (0.695_f64.powi(2) + 0.30_f64.powi(2)).sqrt(), 1e-9, "shoulder at 0.60 m");
    known("reach", "lower hand-off margin (closest hand-off)", lo.2, 1.30 - (0.695_f64.powi(2) + 0.30_f64.powi(2)).sqrt(), 1e-9, "R - d");
    known("reach", "upper hand-off distance (nearest to shoulder)", up.1, 0.695, 1e-9, "same height as shoulder");
}

/// T7g: a reach of 0.80 m with 0.40 m links gives no covered bay and a negative corner margin.
#[test]
fn short_arm_bypassing_the_ui_range() {
    let mut j = Job::shop(); j.h[11] = 0.80; j.h[13] = 0.40; j.h[14] = 0.40;
    let o = j.run();
    let worst = o.pts[0];
    known("reach", "R 0.80 worst corner margin", worst.2, 0.80 - (1.05_f64.powi(2) + 0.45_f64.powi(2)).sqrt(), 1e-9, "R - d");
    let covered = (0..52).filter(|&i| o.find(i).2 >= 0.20 && o.find(i).3).count();
    known("reach", "covered bays with R 0.80", covered as f64, 0.0, 0.0, "hand-off margins 0.043 and 0.105 are under 0.20 m");
    known("reach", "lower hand-off margin with R 0.80", o.find(0).2, 0.80 - (0.695_f64.powi(2) + 0.30_f64.powi(2)).sqrt(), 1e-9, "R - d");
}

/// A two-bay, one-tier job for T5: the tray, the bay floor, and an open front.
fn two_bays(rise: f64, tray_w: f64) -> Job {
    let mut j = Job::bare();
    for k in 0..2 {
        let x0 = 1.075 + 0.75 * k as f64; let x1 = x0 + 0.75;
        j.bays.push([x0, x1, 0.45, 1.10, 0.10, 1.15, 1.0, 0.0, 0.0]);
    }
    // 0 bottom shelf. Bay side walls are not solids: the kernel checks the load's gap to the bay opening sides itself.
    j.obs.push([1.0, 0.45, 0.0, 2.70, 1.10, 0.10]);
    let z = 0.10 + rise;
    j.pts.push([0.0, 1.45, 0.695, z, 3.0]);
    j.pts.push([1.0, 2.20, 0.695, z, 3.0]);
    j.loads.push([tray_w, 0.45, 0.35, 12.0]);
    j.moves.push([0.0, 1.0, 0.0, 0.0]);
    j
}

/// T5: the 0.60 m tray with a 0.20 m rise leaves 0.025 m under it and blocks; a 0.25 m rise clears by 0.075 m.
#[test]
fn tray_bottom_and_side_clearance() {
    let low = two_bays(0.20, 0.60).run(); let m = low.moves[0];
    assert!(m.verified, "the path is checked"); assert!(m.blocked, "0.025 m under the tray is below the 0.030 m gap");
    let sweep = 0.5 * 0.695 / (0.695_f64 / STEP).ceil(); // half of each equal step on the 0.695 m straight retract
    known("reach", "tray bottom gap 0.025 less half-step sweep", m.clear, 0.025 - sweep, 1e-9, "0.30 - 0.175 - 0.10 - 0.5 * 0.695/35");
    assert_eq!(m.part, 0, "the load blocks it"); assert_eq!(m.obs, 0, "the bottom shelf blocks it");
    let ok = two_bays(0.25, 0.60).run(); let c = ok.moves[0];
    assert!(c.verified && !c.blocked, "a 0.075 m gap clears the 0.030 m ask");
    known("reach", "tray bottom gap 0.075 less half-step sweep", c.clear, 0.075 - sweep, 1e-9, "0.35 - 0.175 - 0.10 - 0.5 * 0.695/35");
    let wide = two_bays(0.20, 0.72).run(); let w = wide.moves[0];
    assert!(w.verified && w.blocked, "a 0.015 m side gap blocks");
    known("reach", "0.72 m tray side gap 0.015 less sweep", w.clear, 0.015 - sweep, 1e-9, "(0.75 - 0.72)/2 - 0.5 * 0.695/35");
    assert_eq!(w.part, 0); assert_eq!(w.obs, -10, "the bay side wall of bay 0 blocks it");
}

/// T5: a solid front overlaps the tray and is named; a missing pick point never passes; timing survives a blocked move.
#[test]
fn solid_front_and_missing_paths() {
    let mut j = two_bays(0.20, 0.60);
    j.obs.push([1.075, 0.45, 0.10, 1.825, 1.10, 1.15]); // index 1: a module filling the front of bay 0
    let o = j.run(); let m = o.moves[0];
    assert!(m.blocked && !m.clear.is_sign_positive(), "overlap gives a negative clearance");
    assert_eq!(m.part, 0); assert_eq!(m.obs, 1, "the solid front is named");
    known("reach", "blocked transfer keeps its time", m.time, 12.0 + 2.0 * (0.75_f64 / 2.0).sqrt(), 1e-9, "12 s handling + triangle move 2 sqrt(0.75 m / 2.0 m/s2)");
    let mut gap = two_bays(0.25, 0.60); gap.pts.remove(1); // no place point for bay 1
    let g = gap.run(); assert!(!g.moves[0].verified && g.moves[0].blocked, "a missing path never passes");
    assert_eq!(g.moves[0].obs, -1);
}
