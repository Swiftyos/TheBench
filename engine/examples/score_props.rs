// Scores the propeller model against every propeller in tests/data/uiuc_apc.txt, standing still.
use engine::aero::*;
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
    let mut worst = [[0.0f64; 4]; 2];
    let mut mean = [[(0.0, 0.0); 4]; 2];
    for (id, fam, d, pitch, stat, geom) in &all {
        let (d, pitch) = (d * 0.0254, pitch * 0.0254);
        let label = Prop::typical(d, pitch, 2.0, fam == "sf");
        let real = (!geom.is_empty()).then(|| Prop { d, blades: 2.0, at: geom.clone(), camber: label.camber, foil: BLADE });
        let held = (*id % 2) as usize;
        let mut line = format!("{id:2} {fam:2} {:4}x{:<4}{}", (d / 0.0254).round(), pitch / 0.0254, if held == 1 { " unseen" } else { "       " });
        for (k, p) in [(0, Some(&label)), (2, real.as_ref())] {
            let Some(p) = p else { continue };
            let (mut wt, mut wp) = (0.0f64, 0.0f64);
            for s in stat {
                let r = p.run(s[0] / 60.0, 0.0, 1.225);
                let e = [r.ct / s[1] - 1.0, r.cp / s[2] - 1.0];
                for j in 0..2 { mean[held][k + j].0 += e[j].abs(); mean[held][k + j].1 += 1.0; worst[held][k + j] = worst[held][k + j].max(e[j].abs()); }
                if e[0].abs() > wt.abs() { wt = e[0] }
                if e[1].abs() > wp.abs() { wp = e[1] }
            }
            line += &format!("   {}: thrust {:+5.1}% power {:+5.1}%", if k == 0 { "label" } else { "blade" }, wt * 100.0, wp * 100.0);
        }
        println!("{line}");
    }
    for h in 0..2 {
        print!("{}:", ["fitted-to set", "unseen set"][h]);
        for (k, name) in ["label thrust", "label power", "blade thrust", "blade power"].iter().enumerate() {
            print!("  {name} mean {:.1}% worst {:.1}%", 100.0 * mean[h][k].0 / mean[h][k].1, 100.0 * worst[h][k]);
        }
        println!();
    }
}
