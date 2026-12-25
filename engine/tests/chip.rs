//! The graphics version of the wind tunnel, as far as it can be tested with no graphics chip: what it starts from is the same as `Tunnel`'s, and both languages say the same thing. scripts/check-chip.mjs runs it on a real one.
use engine::{chip::*, fluid::*};
fn ball(n: [usize; 3], mid: [f64; 3], r: f64) -> Vec<bool> { (0..n[0] * n[1] * n[2]).map(|c| { let p = [c % n[0], c / n[0] % n[1], c / n[0] / n[1]]; (0..3).map(|k| (p[k] as f64 + 0.5 - mid[k]).powi(2)).sum::<f64>() < r * r }).collect() }
const EDGES: [(Edge, Edge); 5] = [(Edge::Open, Edge::Open), (Edge::Wrap, Edge::Open), (Edge::Open, Edge::Wrap), (Edge::Open, Edge::Road), (Edge::Wrap, Edge::Road)];
#[test] fn it_starts_from_the_same_tunnel() {
    for (sides, floor) in EDGES { // 22 long, so two cells are added at the end; low and to one side, so it touches the ground and wraps
        let n = [22, 14, 12]; let s = ball(n, [9.0, 1.5, 2.0], 3.4); let (t, c) = (Tunnel::new(n[0], n[1], n[2], &s, 0.08, 2e-5, 0.12, sides, floor), Chip::new(n[0], n[1], n[2], &s, 0.08, 2e-5, 0.12, sides, floor)); let (links, faces, cells, rim) = t.laid();
        assert_eq!((c.nx, c.linked, c.rim, c.solid), (24, links.len(), rim.len(), cells.len())); assert_eq!(&c.spots[..c.rim], &rim[..]); assert_eq!(&c.spots[c.rim..], cells);
        let (mut k, mut last) = (0, u32::MAX); for (l, w) in links.iter().zip(c.links.chunks_exact(8)) { if last != u32::MAX && l.0 != last { k += 1; } last = l.0; assert_eq!((l.0, l.1, l.2 as u32), (w[0], w[1], w[2])); assert_eq!(faces[k], [w[4], w[5], w[6]].map(f32::from_bits)); }
        // No two links may write the same number, since a chip does them all at once.
        let mut to: Vec<_> = c.links.chunks_exact(8).map(|w| (w[1], w[2])).collect(); to.sort(); to.dedup(); assert_eq!(to.len(), c.linked); assert!(c.low > 0 && c.clears() == (floor == Edge::Road));
    }
}
#[test] fn both_languages_have_the_same_jobs_and_buffers() {
    let n = [24, 14, 12]; for (sides, floor) in EDGES { let c = Chip::new(n[0], n[1], n[2], &ball(n, [9.0, 6.0, 6.0], 3.4), 0.08, 2e-5, 0.12, sides, floor); let (w, m) = (c.text(Talk::Wgsl), c.text(Talk::Metal));
        for name in NAMES { assert_eq!(w.matches(&format!("fn {name}(")).count(), 1); assert_eq!(m.matches(&format!("kernel void {name}(")).count(), 1); }
        for (k, b) in BUFFERS.iter().enumerate() { assert_eq!(w.matches(&format!("@binding({k}) ")).count(), 1); assert!(w.lines().any(|l| l.contains(&format!("@binding({k}) ")) && l.contains(&format!("> {b}: ")))); assert_eq!(m.matches(&format!(" {b} [[buffer({k})]]")).count(), NAMES.len()); }
        for old in ["let ", "var ", "vec3f", "vec4f", "f32", "u32", "workgroup"] { assert!(!m.contains(old), "{old} is left in the Mac's text"); } assert!(!w.contains("inf") && !w.contains("NaN")); }
}
#[test] fn an_empty_tunnel_is_fine() { let c = Chip::new(16, 8, 8, &[false; 1024], 0.08, 0.01, 0.0, Edge::Open, Edge::Open); assert!(!c.due(0) && !c.clears() && c.bytes().iter().all(|b| *b >= 16)); assert_eq!(c.groups(Job::Bounce)[0], 0); assert!(!c.text(Talk::Wgsl).contains("NaN")); }
