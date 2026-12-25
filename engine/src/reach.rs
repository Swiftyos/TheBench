//! Reaching into a container shop's bays, carrying trays between them and timing the moves.
//! The layout and rules are in hardware/container-chopshop/A/design/01-layout-and-reach.md.
//! Numbers go in and come out as flat lists, so the page can pass them straight through WebAssembly.

pub const HDR: usize = 38;
/// Arm links are capsules this thick, m.
const CAP: f64 = 0.06;
const TWO_DEG: f64 = std::f64::consts::PI / 90.0;

#[derive(Clone, Copy)]
struct Bay { x0: f64, x1: f64, y0: f64, y1: f64, z0: f64, z1: f64, side: f64 }
#[derive(Clone, Copy)]
struct Ob { lo: [f64; 3], hi: [f64; 3] }
#[derive(Clone, Copy)]
struct Pt { bay: i32, x: f64, y: f64, z: f64, role: i32 }
#[derive(Clone, Copy)]
struct Tray { w: f64, d: f64, h: f64 }

struct Job {
    x0: f64, x1: f64, rv: f64, ra: f64,
    z0: f64, z1: f64, lv: f64, la: f64,
    yv: f64, ya: f64,
    reach: f64, rmin: f64, l1: f64, l2: f64,
    clear: f64, inset: f64,
    tp: f64, ts: f64, td: f64, tpl: f64, tt: f64,
    ref_dx: f64, ref_dz: f64, ref_yaw: f64,
    step: f64, cycle_max: f64,
    bays: Vec<Bay>, obs: Vec<Ob>, pts: Vec<Pt>, loads: Vec<Tray>, moves: Vec<[f64; 4]>,
}

struct Pose { s: [f64; 3], e: [f64; 3], t: [f64; 3], blo: [f64; 3], bhi: [f64; 3], lo: [f64; 3], hi: [f64; 3], at: f64, sw: [f64; 3] }
struct Clear { verified: bool, clear: f64, at: f64, part: i32, obs: i32 }
struct Outcome { idx: usize, time: f64, tx: f64, tz: f64, tr: f64, handling: f64, tool: f64, clear: f64, blocked: bool, verified: bool, part: i32, obs: i32, at: f64 }

/// Time for one axis to go distance d at top speed v and speed-up a. The usual trapezoid, or a triangle when it never gets up to speed.
/// Source: basic kinematics, d = v t - v^2/a for a trapezoid and d = a t^2 / 4 for a triangle.
pub fn trapezoid(d: f64, v: f64, a: f64) -> f64 {
    if d <= 0.0 { return 0.0; }
    let peak = if a > 0.0 { v * v / a } else { f64::INFINITY };
    if d >= peak { d / v + if a > 0.0 { v / a } else { 0.0 } } else { 2.0 * (d / a).sqrt() }
}

/// Signed distance between two boxes: positive apart (Euclidean), negative when they overlap (least push out along one axis).
#[inline]
fn sep(alo: &[f64; 3], ahi: &[f64; 3], blo: &[f64; 3], bhi: &[f64; 3]) -> f64 {
    let mut sum = 0.0; let mut worst = f64::NEG_INFINITY;
    for k in 0..3 {
        let g = (alo[k] - bhi[k]).max(blo[k] - ahi[k]);
        if g > 0.0 { sum += g * g; }
        worst = worst.max(g);
    }
    if sum > 0.0 { sum.sqrt() } else { worst }
}

#[inline]
fn point_box(p: [f64; 3], lo: &[f64; 3], hi: &[f64; 3]) -> f64 {
    let mut s = 0.0;
    for k in 0..3 {
        let g = (lo[k] - p[k]).max(p[k] - hi[k]);
        if g > 0.0 { s += g * g; }
    }
    s.sqrt()
}

/// Closest approach of a segment to a box. The squared distance along the segment is convex and piecewise
/// quadratic, with breaks where the line crosses a box face plane, so each piece is solved exactly.
fn seg_box(p: &[f64; 3], q: &[f64; 3], lo: &[f64; 3], hi: &[f64; 3]) -> f64 {
    let d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    let mut ts = [0.0f64; 6]; let mut n = 0;
    for k in 0..3 {
        if d[k] != 0.0 {
            for b in [lo[k], hi[k]] {
                let t = (b - p[k]) / d[k];
                if t > 0.0 && t < 1.0 { ts[n] = t; n += 1; }
            }
        }
    }
    for i in 1..n {
        let v = ts[i]; let mut j = i;
        while j > 0 && ts[j - 1] > v { ts[j] = ts[j - 1]; j -= 1; }
        ts[j] = v;
    }
    let mut bounds = [0.0f64; 8]; let mut m = 1;
    for i in 0..n { if ts[i] > bounds[m - 1] + 1e-15 { bounds[m] = ts[i]; m += 1; } }
    bounds[m] = 1.0; m += 1;
    let sq = |t: f64| -> f64 {
        let mut s = 0.0;
        for k in 0..3 { let x = p[k] + d[k] * t; let g = (lo[k] - x).max(x - hi[k]); if g > 0.0 { s += g * g; } }
        s
    };
    let mut best = f64::INFINITY;
    for i in 0..m - 1 {
        let (a, b) = (bounds[i], bounds[i + 1]);
        let mid = 0.5 * (a + b);
        let (mut qa, mut qb) = (0.0, 0.0);
        for k in 0..3 {
            let xm = p[k] + d[k] * mid;
            if xm < lo[k] { qa += d[k] * d[k]; qb += d[k] * (p[k] - lo[k]); }
            else if xm > hi[k] { qa += d[k] * d[k]; qb += d[k] * (p[k] - hi[k]); }
        }
        for t in [a, b] { let v = sq(t); if v < best { best = v; } }
        if qa > 0.0 {
            let t = -qb / qa;
            if t > a && t < b { let v = sq(t); if v < best { best = v; } }
        }
    }
    best.sqrt()
}

impl Job {
    fn read(t: &[f64]) -> Result<Job, String> {
        if t.len() < HDR { return Err("the reach job is too short".into()); }
        if t[..HDR].iter().any(|v| !v.is_finite()) { return Err("the reach job has a value that isn't a number".into()); }
        let mut counts = [0usize; 5];
        for (k, name) in ["bays", "obstacles", "points", "loads", "transfers"].iter().enumerate() {
            let v = t[31 + k];
            if !(v >= 0.0) || v.fract() != 0.0 || v > 1e7 { return Err(format!("the reach job has a bad count of {name}")); }
            counts[k] = v as usize;
        }
        let [nb, no, np, nl, nm] = counts;
        let want = HDR + nb * 9 + no * 6 + np * 5 + nl * 4 + nm * 4;
        if t.len() != want { return Err("the reach job is not the length its counts say".into()); }
        if t[HDR..].iter().any(|v| !v.is_finite()) { return Err("the reach job has a value that isn't a number".into()); }
        if !(t[11] > 0.0) || !(t[13] > 0.0) || !(t[14] > 0.0) { return Err("the arm needs a reach and two links longer than zero".into()); }
        if !(t[36] > 0.0) { return Err("the step must be longer than zero".into()); }
        let mut at = HDR;
        let mut bays = Vec::with_capacity(nb);
        for _ in 0..nb { let b = &t[at..at + 9]; at += 9; bays.push(Bay { x0: b[0], x1: b[1], y0: b[2], y1: b[3], z0: b[4], z1: b[5], side: b[6] }); }
        let mut obs = Vec::with_capacity(no);
        for _ in 0..no { let b = &t[at..at + 6]; at += 6; obs.push(Ob { lo: [b[0], b[1], b[2]], hi: [b[3], b[4], b[5]] }); }
        let mut pts = Vec::with_capacity(np);
        for _ in 0..np {
            let b = &t[at..at + 5]; at += 5;
            if b[0] < 0.0 || b[0] >= nb as f64 { return Err(format!("point {}: no bay {}", pts.len(), b[0] as i64)); }
            pts.push(Pt { bay: b[0] as i32, x: b[1], y: b[2], z: b[3], role: b[4] as i32 });
        }
        let mut loads = Vec::with_capacity(nl);
        for _ in 0..nl { let b = &t[at..at + 4]; at += 4; loads.push(Tray { w: b[0], d: b[1], h: b[2] }); }
        let mut moves = Vec::with_capacity(nm);
        for i in 0..nm {
            let b = &t[at..at + 4]; at += 4;
            if b[0] < 0.0 || b[0] >= nb as f64 { return Err(format!("transfer {i}: no bay {}", b[0] as i64)); }
            if b[1] < 0.0 || b[1] >= nb as f64 { return Err(format!("transfer {i}: no bay {}", b[1] as i64)); }
            if b[2] < 0.0 || b[2] >= nl as f64 { return Err(format!("transfer {i}: no load {}", b[2] as i64)); }
            moves.push([b[0], b[1], b[2], b[3]]);
        }
        Ok(Job {
            x0: t[0], x1: t[1], rv: t[2], ra: t[3], z0: t[4], z1: t[5], lv: t[6], la: t[7], yv: t[9], ya: t[10],
            reach: t[11], rmin: t[12], l1: t[13], l2: t[14], clear: t[21], inset: t[22],
            tp: t[23], ts: t[24], td: t[25], tpl: t[26], tt: t[27],
            ref_dx: t[28], ref_dz: t[29], ref_yaw: t[30], step: t[36], cycle_max: t[37],
            bays, obs, pts, loads, moves,
        })
    }

    /// The shoulder is at y = 0 on the gantry, at the clamped rail and lift position. When that is inside the inner
    /// dead zone it slides sideways, the way with more rail to spare first, and then up or down, so the point stays
    /// outside the inner radius. The choice is continuous along a path because the chosen side never runs out of rail.
    fn shoulder(&self, x: f64, y: f64, z: f64) -> (f64, f64, f64) {
        let xs0 = x.clamp(self.x0, self.x1);
        let zs0 = z.clamp(self.z0, self.z1);
        let d0 = ((x - xs0).powi(2) + y * y + (z - zs0).powi(2)).sqrt();
        if d0 >= self.rmin { return (xs0, zs0, d0); }
        let r2 = self.rmin * self.rmin;
        let need_x = (r2 - y * y - (z - zs0).powi(2)).max(0.0).sqrt();
        let dir = if self.x1 - x >= x - self.x0 { 1.0 } else { -1.0 };
        let (mut xs, mut zs) = (xs0, zs0);
        let a = x + dir * need_x; let b = x - dir * need_x;
        if need_x > 0.0 && a >= self.x0 - 1e-12 && a <= self.x1 + 1e-12 { xs = a; }
        else if need_x > 0.0 && b >= self.x0 - 1e-12 && b <= self.x1 + 1e-12 { xs = b; }
        else {
            let need_z = (r2 - y * y - (x - xs0).powi(2)).max(0.0).sqrt();
            let dz = if self.z1 - z >= z - self.z0 { 1.0 } else { -1.0 };
            let c = z + dz * need_z; let e = z - dz * need_z;
            if c >= self.z0 - 1e-12 && c <= self.z1 + 1e-12 { zs = c; }
            else if e >= self.z0 - 1e-12 && e <= self.z1 + 1e-12 { zs = e; }
            else { xs = a.clamp(self.x0, self.x1); zs = c.clamp(self.z0, self.z1); }
        }
        let d = ((x - xs).powi(2) + y * y + (z - zs).powi(2)).sqrt();
        (xs, zs, d)
    }

    /// Distance, margin, reachable, which limit blocks (0 none, 1 reach, 2 lift top, 3 lift bottom, 4 inner dead zone, 5 bay opening) and which side of the opening.
    fn point(&self, pt: &Pt) -> (f64, f64, bool, i32, i32) {
        let bay = &self.bays[pt.bay as usize];
        let (xs, zs, d) = self.shoulder(pt.x, pt.y, pt.z);
        let mut ok = true; let mut by = 0; let mut info = 0;
        if d > self.reach + 1e-12 {
            ok = false; by = 1;
            if pt.z > self.z1 + 1e-12 || pt.z < self.z0 - 1e-12 {
                let xh = pt.x.clamp(self.x0, self.x1);
                let dh = ((pt.x - xh).powi(2) + pt.y * pt.y).sqrt();
                if dh <= self.reach { by = if pt.z > self.z1 { 2 } else { 3 }; }
            }
        } else if d < self.rmin - 1e-12 { ok = false; by = 4; }
        if ok {
            let face = if bay.y1 < 0.0 { bay.y1 } else { bay.y0 };
            if pt.y.abs() > face.abs() + 1e-12 {
                let t = face / pt.y;
                let xc = xs + t * (pt.x - xs);
                let zc = zs + t * (pt.z - zs);
                let e = 1e-9;
                if xc < bay.x0 + self.inset - e { ok = false; by = 5; info = 1; }
                else if xc > bay.x1 - self.inset + e { ok = false; by = 5; info = 2; }
                else if zc < bay.z0 + self.inset - e { ok = false; by = 5; info = 3; }
                else if zc > bay.z1 - self.inset + e { ok = false; by = 5; info = 4; }
            }
        }
        (d, self.reach - d, ok, by, info)
    }

    /// Samples a straight move of the tool point, turning the base, with shoulder and elbow solved at every sample.
    /// Returns the pose path or the first pose that cannot be reached (part, distance along the path).
    fn phase_poses(&self, a: [f64; 3], b: [f64; 3], yaw: f64, load: Tray, at0: f64, w: &mut Option<[f64; 3]>) -> Result<Vec<Pose>, (i32, f64)> {
        let dv = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        let len = (dv[0] * dv[0] + dv[1] * dv[1] + dv[2] * dv[2]).sqrt();
        let n_t = (len / self.step).ceil();
        let n_y = (yaw.abs() / TWO_DEG).ceil();
        let n = n_t.max(n_y).max(1.0) as usize;
        if n > 4_000_000 { return Err((3, at0)); }
        let rot = self.reach * (yaw.abs() / n as f64) * 0.5;
        let (hw, hd, hh) = (load.w * 0.5, load.d * 0.5, load.h * 0.5);
        let mut out: Vec<Pose> = Vec::with_capacity(n + 1);
        let mut prev: Option<([f64; 3], [f64; 3], [f64; 3])> = None;
        let mv = |p: [f64; 3], q: [f64; 3]| ((p[0] - q[0]).powi(2) + (p[1] - q[1]).powi(2) + (p[2] - q[2]).powi(2)).sqrt();
        for i in 0..=n {
            let u = i as f64 / n as f64;
            let tcp = [a[0] + dv[0] * u, a[1] + dv[1] * u, a[2] + dv[2] * u];
            let at = at0 + len * u;
            let (xs, zs, d) = self.shoulder(tcp[0], tcp[1], tcp[2]);
            let lsum = self.l1 + self.l2; let ldiff = (self.l1 - self.l2).abs();
            if d < self.rmin - 1e-9 || d > lsum + 1e-9 || d < ldiff - 1e-9 || d < 1e-12 { return Err((1, at)); }
            let s = [xs, 0.0, zs];
            let (ux, uy, uz) = ((tcp[0] - xs) / d, tcp[1] / d, (tcp[2] - zs) / d);
            let aa = (self.l1 * self.l1 - self.l2 * self.l2 + d * d) / (2.0 * d);
            let hh2 = (self.l1 * self.l1 - aa * aa).max(0.0).sqrt();
            // The elbow stays on the same side it was on at the last sample (up over the shoulder first), so the arm bends through a continuous path.
            let bend = |r: [f64; 3]| -> Option<[f64; 3]> {
                let d = r[0] * ux + r[1] * uy + r[2] * uz;
                let q = [r[0] - ux * d, r[1] - uy * d, r[2] - uz * d];
                let l = (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]).sqrt();
                if l > 1e-9 { Some([q[0] / l, q[1] / l, q[2] / l]) } else { None }
            };
            let wv = w.and_then(bend).or_else(|| bend([0.0, 0.0, 1.0])).or_else(|| bend([1.0, 0.0, 0.0])).unwrap_or([1.0, 0.0, 0.0]);
            *w = Some(wv);
            let e = [xs + ux * aa + wv[0] * hh2, uy * aa + wv[1] * hh2, zs + uz * aa + wv[2] * hh2];
            let blo = [tcp[0] - hw, tcp[1] - hd, tcp[2] - hh];
            let bhi = [tcp[0] + hw, tcp[1] + hd, tcp[2] + hh];
            let mut lo = blo; let mut hi = bhi;
            for p in [s, e, tcp] { for k in 0..3 { lo[k] = lo[k].min(p[k] - CAP); hi[k] = hi[k].max(p[k] + CAP); } }
            // Each sample stands for half a step either side. Sweep the tray by half its travel, and the links by half
            // the larger end's move plus the arc a turning base sweeps them through.
            let (mut sb, mut su, mut sf) = (0.0, rot, rot);
            if let Some((ps, pe, pt)) = prev {
                sb = 0.5 * mv(pt, tcp);
                su = 0.5 * mv(ps, s).max(mv(pe, e)) + rot;
                sf = 0.5 * mv(pe, e).max(mv(pt, tcp)) + rot;
            }
            prev = Some((s, e, tcp));
            out.push(Pose { s, e, t: tcp, blo, bhi, lo, hi, at, sw: [sb, su, sf] });
        }
        Ok(out)
    }

    /// The load must keep the clearance gap to the bay's side walls while any part of it is inside the bay.
    /// A block here is named by a code below -1: bay index = -(obs + 10).
    fn check_open(&self, poses: &[Pose], bay: &Bay, idx: usize, st: &mut Clear) {
        for p in poses {
            if p.blo[1] >= bay.y1 || p.bhi[1] <= bay.y0 || p.bhi[0] <= bay.x0 || p.blo[0] >= bay.x1 { continue; }
            let g = (p.blo[0] - bay.x0).min(bay.x1 - p.bhi[0]) - p.sw[0];
            if g < st.clear { st.clear = g; st.at = p.at; st.part = 0; st.obs = -10 - idx as i32; }
        }
    }

    /// Tests the tray box and the two arm capsules of one straight move against every solid they could meet.
    fn check_phase(&self, poses: &[Pose], st: &mut Clear) {
        if poses.is_empty() || self.obs.is_empty() { return; }
        let mut lo = [f64::INFINITY; 3]; let mut hi = [f64::NEG_INFINITY; 3];
        let mut mx = [0.0f64; 3];
        for p in poses {
            for k in 0..3 { lo[k] = lo[k].min(p.lo[k]); hi[k] = hi[k].max(p.hi[k]); }
            for k in 0..3 { mx[k] = mx[k].max(p.sw[k]); }
        }
        let slack = (CAP + mx[1].max(mx[2])).max(mx[0]);
        let active: Vec<usize> = (0..self.obs.len()).filter(|&i| sep(&lo, &hi, &self.obs[i].lo, &self.obs[i].hi) < st.clear + slack).collect();
        if active.is_empty() { return; }
        for p in poses {
            for &oi in &active {
                let o = &self.obs[oi];
                if sep(&p.lo, &p.hi, &o.lo, &o.hi) >= st.clear + slack { continue; }
                let c = sep(&p.blo, &p.bhi, &o.lo, &o.hi) - p.sw[0];
                if c < st.clear { st.clear = c; st.at = p.at; st.part = 0; st.obs = oi as i32; }
                let c = seg_box(&p.s, &p.e, &o.lo, &o.hi) - CAP - p.sw[1];
                if c < st.clear { st.clear = c; st.at = p.at; st.part = 1; st.obs = oi as i32; }
                let c = seg_box(&p.e, &p.t, &o.lo, &o.hi) - CAP - p.sw[2];
                if c < st.clear { st.clear = c; st.at = p.at; st.part = 2; st.obs = oi as i32; }
            }
        }
    }

    fn transfer(&self, idx: usize, m: &[f64; 4]) -> Outcome {
        let from = m[0] as usize; let to = m[1] as usize; let load = self.loads[m[2] as usize]; let tool = m[3] > 0.5;
        let bf = &self.bays[from]; let bt = &self.bays[to];
        let dx = (((bt.x0 + bt.x1) - (bf.x0 + bf.x1)) * 0.5).abs();
        let pick = self.pts.iter().find(|p| p.bay == from as i32 && (p.role == 0 || p.role == 3));
        let place = self.pts.iter().find(|p| p.bay == to as i32 && (p.role == 1 || p.role == 3));
        let zf = pick.map(|p| p.z).unwrap_or(bf.z0 + 0.2);
        let zt = place.map(|p| p.z).unwrap_or(bt.z0 + 0.2);
        let dz = (zt.clamp(self.z0, self.z1) - zf.clamp(self.z0, self.z1)).abs();
        let yaw_deg: f64 = if (bf.side - bt.side).abs() > 0.5 { 180.0 } else { 0.0 };
        let yaw = yaw_deg.to_radians();
        let tx = trapezoid(dx, self.rv, self.ra);
        let tz = trapezoid(dz, self.lv, self.la);
        let tr = trapezoid(yaw_deg, self.yv, self.ya);
        let handling = self.tp + self.ts + self.td + self.tpl;
        let travel = tx.max(tz).max(tr);
        let tool_t = if tool { self.tt } else { 0.0 };
        let time = handling + travel + tool_t;
        let mut st = Clear { verified: true, clear: f64::INFINITY, at: 0.0, part: 3, obs: -1 };
        match (pick, place) {
            (Some(p), Some(q)) => {
                let phases = [
                    ([p.x, p.y, p.z], [p.x, 0.0, p.z], 0.0),
                    ([p.x, 0.0, p.z], [q.x, 0.0, q.z], yaw),
                    ([q.x, 0.0, q.z], [q.x, q.y, q.z], 0.0),
                ];
                let mut at0 = 0.0;
                let mut w: Option<[f64; 3]> = None;
                for (a, b, yw) in phases {
                    match self.phase_poses(a, b, yw, load, at0, &mut w) {
                        Err((part, at)) => { st.verified = false; st.clear = -1.0; st.part = part; st.obs = -1; st.at = at; break; }
                        Ok(poses) => { self.check_phase(&poses, &mut st); self.check_open(&poses, bf, from, &mut st); self.check_open(&poses, bt, to, &mut st); }
                    }
                    at0 += ((b[0] - a[0]).powi(2) + (b[1] - a[1]).powi(2) + (b[2] - a[2]).powi(2)).sqrt();
                }
            }
            _ => { st.verified = false; st.clear = -1.0; st.part = 3; st.obs = -1; st.at = 0.0; }
        }
        let clear = if st.clear.is_finite() { st.clear } else { 1e9 };
        Outcome { idx, time, tx, tz, tr, handling, tool: tool_t, clear, blocked: clear < self.clear || !st.verified, verified: st.verified, part: st.part, obs: st.obs, at: st.at }
    }

    fn solve(&self) -> Vec<f64> {
        let raw: Vec<(usize, f64, f64, bool, i32, i32)> = (0..self.pts.len()).map(|i| { let (d, m, ok, by, info) = self.point(&self.pts[i]); (i, d, m, ok, by, info) }).collect();
        let n_unreach = raw.iter().filter(|p| !p.3).count();
        let mut sorted = raw; sorted.sort_by(|a, b| a.2.total_cmp(&b.2).then(a.0.cmp(&b.0)));
        let outs: Vec<Outcome> = self.moves.iter().enumerate().map(|(i, m)| self.transfer(i, m)).collect();
        let n_blocked = outs.iter().filter(|t| t.blocked).count();
        let n_over = outs.iter().filter(|t| t.time > self.cycle_max).count();
        let mut order: Vec<usize> = (0..outs.len()).collect();
        order.sort_by(|&a, &b| outs[a].clear.total_cmp(&outs[b].clear).then(a.cmp(&b)));
        let tight = order.len().min(20);
        let mut o: Vec<f64> = Vec::with_capacity(6 + sorted.len() * 6 + outs.len() * 13 + tight + 7);
        o.extend_from_slice(&[self.pts.len() as f64, n_unreach as f64, outs.len() as f64, n_blocked as f64, n_over as f64, tight as f64]);
        for p in &sorted { o.extend_from_slice(&[p.0 as f64, p.1, p.2, if p.3 { 1.0 } else { 0.0 }, p.4 as f64, p.5 as f64]); }
        for t in &outs {
            o.extend_from_slice(&[t.idx as f64, t.time, t.tx, t.tz, t.tr, t.handling, t.tool, t.clear, if t.blocked { 1.0 } else { 0.0 }, if t.verified { 1.0 } else { 0.0 }, t.part as f64, t.obs as f64, t.at]);
        }
        for &i in &order[..tight] { o.push(i as f64); }
        let rtx = trapezoid(self.ref_dx, self.rv, self.ra);
        let rtz = trapezoid(self.ref_dz, self.lv, self.la);
        let rtr = trapezoid(self.ref_yaw, self.yv, self.ya);
        let handling = self.tp + self.ts + self.td + self.tpl;
        let travel = rtx.max(rtz).max(rtr);
        o.extend_from_slice(&[handling + travel, handling + travel + self.tt, rtx, rtz, rtr, handling, travel]);
        o
    }
}

/// The whole reach and transfer answer for one job, or why it couldn't be read.
pub fn shop_reach(t: &[f64]) -> Result<Vec<f64>, String> {
    let job = Job::read(t)?;
    Ok(job.solve())
}
