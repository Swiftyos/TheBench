//! Known answers for the room air kernel (room_air): uniform air, a well-mixed heater, the stack pressure,
//! a mirrored room and grid refinement. Design: hardware/container-chopshop/A/design/03-air-and-thermal.md T8.
mod common;
use common::known;
use engine::room::Room;

#[derive(Clone)]
struct Problem {
    n: [usize; 3], h: [f64; 3], u_wall: f64, out_c: f64, cap: usize, zones: usize,
    zone: Vec<f64>, heat: Vec<f64>, supply: Vec<[f64; 4]>, extract: Vec<[f64; 3]>, leak: Vec<[f64; 4]>,
    rho: f64, cp: f64, mu: f64, alpha: f64, g: f64, beta: f64, tref: f64, tol: f64,
}

impl Problem {
    fn new(n: [usize; 3], l: [f64; 3]) -> Problem {
        let nc = n[0] * n[1] * n[2];
        Problem {
            n, h: [l[0] / n[0] as f64, l[1] / n[1] as f64, l[2] / n[2] as f64], u_wall: 0.0, out_c: 20.0, cap: 6000, zones: 1,
            zone: vec![0.0; nc], heat: vec![0.0; nc], supply: vec![], extract: vec![], leak: vec![],
            rho: 1.2, cp: 1006.0, mu: 0.05, alpha: 0.02, g: 9.81, beta: 1.0 / 294.0, tref: 20.0, tol: 0.01,
        }
    }
    fn cell(&self, i: usize, j: usize, k: usize) -> f64 { (i + self.n[0] * (j + self.n[1] * k)) as f64 }
    fn tape(&self) -> Vec<f64> {
        let mut p = vec![self.n[0] as f64, self.n[1] as f64, self.n[2] as f64, self.h[0], self.h[1], self.h[2],
            self.u_wall, self.out_c, self.cap as f64, self.zones as f64, self.supply.len() as f64, self.extract.len() as f64, self.leak.len() as f64,
            self.rho, self.cp, self.mu, self.alpha, self.g, self.beta, self.tref, self.tol];
        p.extend_from_slice(&self.zone); p.extend_from_slice(&self.heat);
        for s in &self.supply { p.extend_from_slice(s); }
        for e in &self.extract { p.extend_from_slice(e); }
        for l in &self.leak { p.extend_from_slice(l); }
        p
    }
}

struct Out { t: Vec<f64>, zone_t: Vec<f64>, zone_p: Vec<f64>, layer_t: Vec<f64>, top_bottom: f64, mass: f64, heat: f64, steps: f64, converged: bool, pressure_ok: bool, pressure_err: f64 }

fn solve(p: &Problem) -> Out {
    let mut r = Room::new(&p.tape()).expect("room built");
    let o = r.run().expect("room ran");
    let nc = p.n[0] * p.n[1] * p.n[2]; let nz = p.n[2]; let nzones = p.zones;
    let mut at = 0;
    let t = o[at..at + nc].to_vec(); at += nc + nc * 3; // T, uc, vc, wc
    let zone_t = o[at..at + nzones].to_vec(); at += nzones;
    let zone_p = o[at..at + nzones].to_vec(); at += nzones;
    let layer_t = o[at..at + nz].to_vec(); at += nz;
    let top_bottom = o[at]; at += 1;
    at += 2 * nzones;
    let mass = o[at]; let heat = o[at + 1]; let steps = o[at + 2]; let converged = o[at + 3] > 0.5; let pressure_ok = o[at + 4] > 0.5; let pressure_err = o[at + 5];
    Out { t, zone_t, zone_p, layer_t, top_bottom, mass, heat, steps, converged, pressure_ok, pressure_err }
}

fn mean(v: &[f64]) -> f64 { v.iter().sum::<f64>() / v.len() as f64 }

#[test]
fn uniform_air_at_room_temperature() {
    // No heat and every supply draws at room temperature: nothing can warm or cool the air.
    let mut p = Problem::new([8, 4, 4], [4.0, 2.0, 1.6]);
    p.tref = 20.0; p.out_c = 20.0;
    let (s0, e0) = (p.cell(0, 1, 0), p.cell(7, 2, 3));
    p.supply.push([s0, 0.1, 20.0, 0.0]);
    p.extract.push([e0, 0.1, 0.0]);
    let o = solve(&p);
    let worst = o.t.iter().fold(0.0f64, |m, x| m.max((x - 20.0).abs()));
    known("room_air", "uniform temperature at supply", worst, 0.0, 1e-6, "T8 known answer");
    assert!(o.converged && o.mass < 0.01 && o.heat < 0.02, "closed: mass {:.4} heat {:.4} steps {}", o.mass, o.heat, o.steps);
}

#[test]
fn well_mixed_heater_raises_the_outlet_by_q_over_mdot_cp() {
    // One closed box, one heater, one through-flow: the air leaving carries all the heat.
    let mut p = Problem::new([6, 4, 4], [3.0, 2.0, 2.0]);
    p.alpha = 0.25; p.mu = 0.4; p.tref = 15.0; p.out_c = 15.0; p.tol = 0.01; p.cap = 12000;
    let (s0, e0, h1, h2, h3) = (p.cell(0, 0, 0), p.cell(5, 3, 3), p.cell(2, 2, 2) as usize, p.cell(3, 1, 2) as usize, p.cell(4, 2, 1) as usize);
    p.supply.push([s0, 0.05, 15.0, 0.0]);
    p.extract.push([e0, 0.05, 0.0]);
    p.heat[h1] = 300.0; p.heat[h2] = 300.0; p.heat[h3] = 400.0;
    let o = solve(&p);
    let want = 15.0 + 1000.0 / (1.2 * 1006.0 * 0.05);
    let outlet = o.t[e0 as usize];
    known("room_air", "well-mixed outlet rise Q/(mdot cp)", outlet - 15.0, want - 15.0, 0.02, "T8 known answer");
    assert!(o.converged && o.mass < 0.01 && o.heat < 0.02, "closed: mass {:.4} heat {:.4} steps {} conv {}", o.mass, o.heat, o.steps, o.converged);
}

#[test]
fn stack_pressure_of_four_kelvin_over_the_box() {
    // rho g H dT / T_abs, the small pressure a warm room pushes up its own walls.
    let dp = 1.2 * 9.81 * 2.55 * 4.0 / 294.0;
    known("room_air", "stack pressure at 4 K over 2.55 m, Pa", dp, 0.41, 0.02, "03-air §6.2");
}

#[test]
fn mirrored_room_gives_a_mirrored_field() {
    // Heat set out the same on both sides of the centre line must leave the room mirrored in y.
    let mut p = Problem::new([8, 4, 4], [4.0, 2.0, 2.0]);
    p.u_wall = 2.0; p.out_c = 0.0; p.tref = 20.0; p.tol = 0.01; p.cap = 12000;
    for k in 0..4 { for i in 2..6 {
        let a = p.cell(i, 0, k) as usize; let b = p.cell(i, 3, k) as usize;
        p.heat[a] += 60.0; p.heat[b] += 60.0;
    }}
    let o = solve(&p);
    let mut worst = 0.0f64;
    for k in 0..4 { for i in 0..8 { for j in 0..4 {
        let a = p.t_ix(&o, i, j, k); let b = p.t_ix(&o, i, 3 - j, k);
        worst = worst.max((a - b).abs());
    }}}
    known("room_air", "mirror symmetry: worst side-to-side gap, K", worst, 0.0, 0.01, "T8 known answer");
    assert!(o.converged && o.mass < 0.01 && o.heat < 0.02, "closed: mass {:.4} heat {:.4} steps {} conv {}", o.mass, o.heat, o.steps, o.converged);
}

impl Problem {
    fn t_ix(&self, o: &Out, i: usize, j: usize, k: usize) -> f64 { o.t[i + self.n[0] * (j + self.n[1] * k)] }
}

/// Layer temperature at a physical height z, straight between the two layer centres that hold it.
fn at_height(layer_t: &[f64], hz: f64, z: f64) -> f64 {
    let q = (z / hz - 0.5).clamp(0.0, (layer_t.len() - 1) as f64 - 1e-9);
    let k = q.floor() as usize; let f = q - k as f64;
    layer_t[k] * (1.0 - f) + layer_t[k + 1] * f
}

#[test]
fn halving_the_cells_moves_the_gradient_by_under_a_tenth() {
    // A warm floor and a cool roof in a ventilated box: the top-to-bottom gap must not depend on cell size.
    let run = |m: [usize; 3]| {
        let mut p = Problem::new(m, [6.0, 2.0, 2.55]);
        p.u_wall = 0.45; p.out_c = 0.0; p.tref = 20.0; p.tol = 0.01; p.cap = 40000; p.alpha = 0.14; p.mu = 0.3;
        let (s0, e0) = (p.cell(0, 0, 0), p.cell(m[0] - 1, m[1] - 1, m[2] - 1));
        p.supply.push([s0, 0.1, 17.0, 0.0]);
        p.extract.push([e0, 0.1, 0.0]);
        // Smooth heating: warm low down, cool high up, zero net, total 6 kW, same shape on either grid.
        let mut w = vec![0.0; p.heat.len()]; let mut pos = 0.0;
        for k in 0..m[2] { for j in 0..m[1] { for i in 0..m[0] {
            let c = p.cell(i, j, k) as usize;
            let z = (k as f64 + 0.5) * p.h[2];
            w[c] = (std::f64::consts::PI * z / 2.55).cos();
            if w[c] > 0.0 { pos += w[c]; }
        }}}
        for c in 0..w.len() { p.heat[c] = 20000.0 * w[c] / pos; }
        let o = solve(&p);
        assert!(o.converged, "refinement run did not settle: steps {} mass {:.4} heat {:.4}", o.steps, o.mass, o.heat);
        assert!(o.mass < 0.01 && o.heat < 0.02, "closed: mass {:.4} heat {:.4}", o.mass, o.heat);
        (o.layer_t, p.h[2])
    };
    let (ct, ch) = run([12, 4, 8]);
    let (ft, fh) = run([24, 8, 16]);
    let z0 = ch * 0.5; let z1 = 2.55 - ch * 0.5;
    let coarse = at_height(&ct, ch, z1) - at_height(&ct, ch, z0);
    let fine = at_height(&ft, fh, z1) - at_height(&ft, fh, z0);
    let off = ((fine - coarse) / coarse).abs();
    known("room_air", "refinement: top-to-bottom change at matched heights", off, 0.0, 0.10, "T8 known answer");
    assert!(coarse.abs() > 0.2, "the test needs a real gradient, got {:.3} K", coarse);
}
