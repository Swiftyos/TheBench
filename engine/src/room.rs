//! Room air: a coarse, steady, buoyant, incompressible air-and-heat solver for one container chopshop.
//! Design: hardware/container-chopshop/A/design/03-air-and-thermal.md §6.3. Called room_air.
//!
//! Tape in (f64): nx, ny, nz, hx, hy, hz, U, outC, cap, nzones, nsupply, nextract, nleak,
//! rho, cp, mu, alpha, g, beta, Tref, tol; then zone[nc], heat[nc] W; supply[ns*4] = cell,
//! flow m3/s, temperature C, kind; extract[ne*3] = cell, flow m3/s, kind; leak[nl*4] = zoneA,
//! zoneB (-1 = outside), area m2, cd.
//! Tape out (f64): T[nc], uc[nc], vc[nc], wc[nc], zoneT[nz], zoneP[nz], layerT[nk], topMinusBottom,
//! flowIn[nz], flowOut[nz], massError, heatError, steps, converged, pressureOk.

pub struct Room {
    nx: usize, ny: usize, nz: usize,
    hx: f64, hy: f64, hz: f64,
    u_wall: f64, out_c: f64, cap: usize,
    nzones: usize,
    rho: f64, cp: f64, mu: f64, alpha: f64, g: f64, beta: f64, tref: f64, tol: f64,
    nc: usize,
    ax: f64, ay: f64, az: f64, vcell: f64,
    zone: Vec<usize>, heat: Vec<f64>,
    supply: Vec<(usize, f64, f64)>, extract: Vec<(usize, f64)>,
    leak: Vec<(usize, isize, f64, f64)>,
    t: Vec<f64>, u: Vec<f64>, v: Vec<f64>, w: Vec<f64>,
    phi: Vec<f64>, div: Vec<f64>, svol: Vec<f64>, rhs: Vec<f64>,
    u2: Vec<f64>, v2: Vec<f64>, w2: Vec<f64>, t2: Vec<f64>,
    area: Vec<f64>, // envelope area of each cell, m2
    // pressure network results
    zone_p: Vec<f64>, leak_flow: Vec<f64>, flow_in: Vec<f64>, flow_out: Vec<f64>,
    pressure_err: f64,
    steps: usize, converged: bool, checkpoint: Option<Vec<f64>>, max_sweeps: usize,
    cx: Vec<f64>, cy: Vec<f64>, cz: Vec<f64>, ix: Vec<f64>, iy: Vec<f64>, iz: Vec<f64>, ex: Vec<f64>, ey: Vec<f64>, ez: Vec<f64>, line: Vec<f64>,
}

fn vindex(i: usize, j: usize, k: usize, nx: usize, ny: usize) -> usize { i + (nx + 1) * (j + ny * k) }
fn windex(i: usize, j: usize, k: usize, nx: usize, ny: usize) -> usize { i + nx * (j + (ny + 1) * k) }
fn widx(i: usize, j: usize, k: usize, nx: usize, ny: usize) -> usize { i + nx * (j + ny * k) }
fn cindex(i: usize, j: usize, k: usize, nx: usize, ny: usize) -> usize { i + nx * (j + ny * k) }

// Cosine transforms using the mirror symmetry of the cosine tables: a table row k pairs columns i and n-1-i with sign (-1)^k.
fn cosine_forward(mat: &[f64], n: usize, x: &[f64], y: &mut [f64]) {
    let half = n / 2;
    for k in 0..n {
        let row = &mat[k * n..k * n + n];
        let mut acc = 0.0f64;
        if k & 1 == 0 {
            for i in 0..half { acc += row[i] * (x[i] + x[n - 1 - i]); }
        } else {
            for i in 0..half { acc += row[i] * (x[i] - x[n - 1 - i]); }
        }
        if n & 1 == 1 { acc += row[half] * x[half]; }
        y[k] = acc;
    }
}

// The inverse table pairs output rows p and n-1-p with sign (-1)^i on the even and odd input columns.
fn cosine_inverse(mat: &[f64], n: usize, x: &[f64], y: &mut [f64]) {
    let half = n / 2;
    for p in 0..half {
        let row = &mat[p * n..p * n + n];
        let mut se = 0.0f64;
        let mut so = 0.0f64;
        let mut i = 0;
        while i + 1 < n { se += row[i] * x[i]; so += row[i + 1] * x[i + 1]; i += 2; }
        if i < n { se += row[i] * x[i]; }
        y[p] = se + so;
        y[n - 1 - p] = se - so;
    }
    if n & 1 == 1 {
        let row = &mat[half * n..half * n + n];
        let mut acc = 0.0f64;
        for i in 0..n { acc += row[i] * x[i]; }
        y[half] = acc;
    }
}

impl Room {
    pub fn new(p: &[f64]) -> Result<Room, String> {
        if p.len() < 21 { return Err("The room air problem is too short.".into()); }
        let nx = p[0] as usize; let ny = p[1] as usize; let nz = p[2] as usize;
        if nx < 2 || ny < 2 || nz < 2 || nx > 200 || ny > 120 || nz > 120 { return Err("The room air grid has a bad shape.".into()); }
        let (hx, hy, hz) = (p[3], p[4], p[5]);
        if !(hx > 0.0 && hy > 0.0 && hz > 0.0) { return Err("The room air cells need a size.".into()); }
        let cap = p[8] as usize; let nzones = p[9] as usize;
        let ns = p[10] as usize; let ne = p[11] as usize; let nl = p[12] as usize;
        let nc = nx * ny * nz;
        let need = 21 + nc * 2 + ns * 4 + ne * 3 + nl * 4;
        if p.len() < need { return Err("The room air problem is missing its lists.".into()); }
        if nzones == 0 || nzones > 24 { return Err("The room air problem needs 1 to 24 zones.".into()); }
        let mut at = 21;
        let mut zone = Vec::with_capacity(nc);
        for _ in 0..nc { let z = p[at]; at += 1; zone.push(if z >= 0.0 && (z as usize) < nzones { z as usize } else { 0 }); }
        let mut heat = Vec::with_capacity(nc);
        for _ in 0..nc { heat.push(p[at]); at += 1; }
        let mut supply = Vec::with_capacity(ns);
        for _ in 0..ns { let c = p[at] as usize; let q = p[at + 1]; let ts = p[at + 2]; at += 4; if c < nc && q > 0.0 { supply.push((c, q, ts)); } }
        let mut extract = Vec::with_capacity(ne);
        for _ in 0..ne { let c = p[at] as usize; let q = p[at + 1]; at += 3; if c < nc && q > 0.0 { extract.push((c, q)); } }
        let mut leak = Vec::with_capacity(nl);
        for _ in 0..nl { let a = p[at] as usize; let b = p[at + 1]; let area = p[at + 2]; let cd = p[at + 3]; at += 4; leak.push((a.min(nzones - 1), if b < 0.0 { -1isize } else { ((b as usize).min(nzones - 1)) as isize }, area, cd)); }
        let (ax, ay, az) = (hy * hz, hx * hz, hx * hy);
        let vcell = hx * hy * hz;
        let mut area = vec![0.0; nc];
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            let mut a = 0.0;
            if i == 0 { a += ay; } if i == nx - 1 { a += ay; }
            if j == 0 { a += ax; } if j == ny - 1 { a += ax; }
            if k == 0 { a += ax; } if k == nz - 1 { a += ax; }
            area[cindex(i, j, k, nx, ny)] = a;
        }}}
        let tref = p[19];
        let nu = (nx + 1) * ny * nz; let nv = nx * (ny + 1) * nz; let nw = nx * ny * (nz + 1);
        let mut r = Room {
            nx, ny, nz, hx, hy, hz, u_wall: p[6], out_c: p[7], cap: if cap == 0 { 6000 } else { cap }, nzones,
            rho: p[13], cp: p[14], mu: p[15], alpha: p[16], g: p[17], beta: p[18], tref, tol: p[20].max(1e-9),
            nc, ax, ay, az, vcell, zone, heat, supply, extract, leak,
            t: vec![tref; nc], u: vec![0.0; nu], v: vec![0.0; nv], w: vec![0.0; nw],
            phi: vec![0.0; nc], div: vec![0.0; nc], svol: vec![0.0; nc], rhs: vec![0.0; nc],
            u2: vec![0.0; nu], v2: vec![0.0; nv], w2: vec![0.0; nw], t2: vec![0.0; nc],
            area,
            zone_p: vec![0.0; nzones], leak_flow: vec![0.0; nl], flow_in: vec![0.0; nzones], flow_out: vec![0.0; nzones],
            pressure_err: 0.0, steps: 0, converged: false, checkpoint: None, max_sweeps: 0,
            cx: vec![], cy: vec![], cz: vec![], ix: vec![], iy: vec![], iz: vec![], ex: vec![], ey: vec![], ez: vec![], line: vec![],
        };
        let table = |n: usize| {
            let mut m = vec![0.0; n * n];
            for k in 0..n { for i in 0..n { m[k * n + i] = (std::f64::consts::PI * k as f64 * (i as f64 + 0.5) / n as f64).cos(); } }
            m
        };
        let inv = |n: usize, c: &[f64]| {
            let mut m = vec![0.0; n * n];
            for i in 0..n { for k in 0..n { m[i * n + k] = c[k * n + i] * if k == 0 { 1.0 / n as f64 } else { 2.0 / n as f64 }; } }
            m
        };
        let cx = table(nx); let cy = table(ny); let cz = table(nz);
        let ix = inv(nx, &cx); let iy = inv(ny, &cy); let iz = inv(nz, &cz);
        let eig = |n: usize, h: f64| { (0..n).map(|p| (2.0 * (std::f64::consts::PI * p as f64 / n as f64).cos() - 2.0) / (h * h)).collect::<Vec<f64>>() };
        let ex = eig(nx, hx); let ey = eig(ny, hy); let ez = eig(nz, hz);
        let line = vec![0.0; nx.max(ny).max(nz)];
        r.cx = cx; r.cy = cy; r.cz = cz; r.ix = ix; r.iy = iy; r.iz = iz; r.ex = ex; r.ey = ey; r.ez = ez; r.line = line;
        r.build_sources();
        Ok(r)
    }

    /// Solve the coupled opening balances for zone pressure (Pa above outside) and leak flows (m3/s, positive a to b).
    fn pressure_network(&mut self) {
        let n = self.nzones;
        let mut s_in = vec![0.0; n]; let mut s_out = vec![0.0; n];
        for &(c, q, _) in &self.supply { s_in[self.zone[c]] += q; }
        for &(c, q) in &self.extract { s_out[self.zone[c]] += q; }
        let mut p = vec![0.0; n];
        let scale: f64 = s_in.iter().sum::<f64>() + s_out.iter().sum::<f64>() + 1e-12;
        let nl = self.leak.len();
        if nl == 0 {
            let mut worst = 0.0f64;
            for z in 0..n { worst = worst.max((s_in[z] - s_out[z]).abs()); }
            self.zone_p = p; self.leak_flow = vec![0.0; 0]; self.pressure_err = worst;
            self.flow_in = s_in; self.flow_out = s_out;
            return;
        }
        let kq = |cd: f64, a: f64| cd * a * (2.0 / self.rho).sqrt();
        let mut flows = vec![0.0; nl];
        let mut f = vec![0.0; n];
        let mut iters = 0usize;
        loop {
            for z in 0..n { f[z] = s_in[z] - s_out[z]; }
            for e in 0..nl {
                let (a, b, area, cd) = self.leak[e];
                let pb = if b < 0 { 0.0 } else { p[b as usize] };
                let d = p[a] - pb;
                let fl = kq(cd, area) * d.signum() * d.abs().sqrt();
                flows[e] = fl;
                f[a] -= fl;
                if b >= 0 { f[b as usize] += fl; }
            }
            let worst = f.iter().fold(0.0f64, |m, x| m.max(x.abs()));
            self.pressure_err = worst;
            if worst < 1e-8 * scale.max(1.0) || iters >= 200 { break; }
            // Jacobian of the residual.
            let mut jac = vec![vec![0.0; n]; n];
            for z in 0..n { jac[z][z] = 0.0; }
            for e in 0..nl {
                let (a, b, area, cd) = self.leak[e];
                let pb = if b < 0 { 0.0 } else { p[b as usize] };
                let d = (p[a] - pb).abs().max(1e-6);
                let dd = kq(cd, area) / (2.0 * d.sqrt());
                jac[a][a] += dd;
                if b >= 0 {
                    let bb = b as usize;
                    jac[a][bb] -= dd; jac[bb][a] -= dd; jac[bb][bb] += dd;
                }
            }
            // Solve J dp = f by Gaussian elimination with partial pivoting.
            let mut a = jac.clone(); let mut bvec: Vec<f64> = f.clone();
            let mut ok = true;
            for col in 0..n {
                let mut piv = col;
                for row in col + 1..n { if a[row][col].abs() > a[piv][col].abs() { piv = row; } }
                if a[piv][col].abs() < 1e-30 { ok = false; break; }
                a.swap(col, piv); bvec.swap(col, piv);
                for row in col + 1..n {
                    let fct = a[row][col] / a[col][col];
                    for c2 in col..n { a[row][c2] -= fct * a[col][c2]; }
                    bvec[row] -= fct * bvec[col];
                }
            }
            if !ok { break; }
            let mut dp = vec![0.0; n];
            for row in (0..n).rev() {
                let mut s = bvec[row];
                for c2 in row + 1..n { s -= a[row][c2] * dp[c2]; }
                dp[row] = s / a[row][row];
            }
            if dp.iter().any(|x| !x.is_finite()) { break; }
            // Damping: keep the step from overshooting a fresh opening's square-root flow.
            let mut lam = 1.0;
            let old = {
                let mut w = 0.0f64;
                for z in 0..n { w = w.max(f[z].abs()); }
                w
            };
            let mut best = (old, p.clone());
            for _ in 0..12 {
                let mut trial = p.clone();
                for z in 0..n { trial[z] += lam * dp[z]; }
                let mut ff = vec![0.0; n];
                for z in 0..n { ff[z] = s_in[z] - s_out[z]; }
                for e in 0..nl {
                    let (aa, bb, area, cd) = self.leak[e];
                    let pb = if bb < 0 { 0.0 } else { trial[bb as usize] };
                    let d = trial[aa] - pb;
                    let fl = kq(cd, area) * d.signum() * d.abs().sqrt();
                    ff[aa] -= fl; if bb >= 0 { ff[bb as usize] += fl; }
                }
                let w2 = ff.iter().fold(0.0f64, |m, x| m.max(x.abs()));
                if w2 < best.0 { best = (w2, trial); }
                if w2 < old * 0.99 || w2 < 1e-9 { break; }
                lam *= 0.5;
            }
            p = best.1;
            iters += 1;
            if best.0 == old && lam < 1e-3 { break; }
        }
        // Final flows at the settled pressures.
        for z in 0..n { f[z] = s_in[z] - s_out[z]; }
        for e in 0..nl {
            let (a, b, area, cd) = self.leak[e];
            let pb = if b < 0 { 0.0 } else { p[b as usize] };
            let d = p[a] - pb;
            let fl = kq(cd, area) * d.signum() * d.abs().sqrt();
            flows[e] = fl;
            f[a] -= fl; if b >= 0 { f[b as usize] += fl; }
        }
        self.pressure_err = f.iter().fold(0.0f64, |m, x| m.max(x.abs()));
        // Report zone flows: supply plus openings in, extract plus openings out.
        let mut fi = s_in.clone(); let mut fo = s_out.clone();
        for e in 0..nl {
            let (a, b, _, _) = self.leak[e];
            let fl = flows[e];
            if fl >= 0.0 { fo[a] += fl; if b >= 0 { fi[b as usize] += fl; } }
            else { fi[a] += -fl; if b >= 0 { fo[b as usize] += -fl; } }
        }
        self.zone_p = p; self.leak_flow = flows; self.flow_in = fi; self.flow_out = fo;
    }

    /// Net volume source per cell (m3/s), from supplies, extracts and the solved opening flows.
    fn build_sources(&mut self) {
        self.pressure_network();
        let nc = self.nc;
        let mut q = vec![0.0; nc];
        for &(c, f, _) in &self.supply { q[c] += f; }
        for &(c, f) in &self.extract { q[c] -= f; }
        let mut count = vec![0usize; self.nzones];
        for &z in &self.zone { count[z] += 1; }
        for e in 0..self.leak.len() {
            let (a, b, _, _) = self.leak[e];
            let fl = self.leak_flow[e];
            let ca = count[a].max(1) as f64;
            for c in 0..nc { if self.zone[c] == a { q[c] -= fl / ca; } }
            if b >= 0 {
                let cb = count[b as usize].max(1) as f64;
                for c in 0..nc { if self.zone[c] == b as usize { q[c] += fl / cb; } }
            }
        }
        for c in 0..nc { self.svol[c] = q[c] / self.vcell; }
    }

    fn step_momentum(&mut self, dt: f64) {
        let (nx, ny, nz) = (self.nx, self.ny, self.nz);
        let (hx, hy, hz) = (self.hx, self.hy, self.hz);
        let (hx2, hy2, hz2) = (1.0 / (hx * hx), 1.0 / (hy * hy), 1.0 / (hz * hz));
        let mu = self.mu;
        // u faces: interior i = 1..nx
        for k in 0..nz { for j in 0..ny { for i in 1..nx {
            let f = vindex(i, j, k, nx, ny);
            let us = self.u[f];
            let uw = self.u[vindex(i - 1, j, k, nx, ny)];
            let ue = self.u[vindex(i + 1, j, k, nx, ny)];
            let dudx = if us > 0.0 { (us - uw) / hx } else { (ue - us) / hx };
            let mut uu = us * dudx;
            let mut visc = 0.0; let mut coeff = 0.0;
            // x diffusion
            visc += (uw + ue) * hx2; coeff += 2.0 * hx2;
            // y
            let vn = 0.25 * (self.v[windex(i - 1, j, k, nx, ny)] + self.v[windex(i, j, k, nx, ny)] + self.v[windex(i - 1, j + 1, k, nx, ny)] + self.v[windex(i, j + 1, k, nx, ny)]);
            if vn > 0.0 {
                if j > 0 { let d = (us - self.u[vindex(i, j - 1, k, nx, ny)]) / hy; uu += vn * d; }
            } else if vn < 0.0 {
                if j + 1 < ny { let d = (self.u[vindex(i, j + 1, k, nx, ny)] - us) / hy; uu += vn * d; }
            }
            if j > 0 { visc += self.u[vindex(i, j - 1, k, nx, ny)] * hy2; coeff += hy2; }
            if j + 1 < ny { visc += self.u[vindex(i, j + 1, k, nx, ny)] * hy2; coeff += hy2; }
            // z
            let wn = 0.5 * (self.w[widx(i - 1, j, k, nx, ny)] + self.w[widx(i, j, k, nx, ny)]);
            if wn > 0.0 {
                if k > 0 { let d = (us - self.u[vindex(i, j, k - 1, nx, ny)]) / hz; uu += wn * d; }
            } else if wn < 0.0 {
                if k + 1 < nz { let d = (self.u[vindex(i, j, k + 1, nx, ny)] - us) / hz; uu += wn * d; }
            }
            if k > 0 { visc += self.u[vindex(i, j, k - 1, nx, ny)] * hz2; coeff += hz2; }
            if k + 1 < nz { visc += self.u[vindex(i, j, k + 1, nx, ny)] * hz2; coeff += hz2; }
            self.u2[f] = (us - dt * uu + dt * mu * visc) / (1.0 + dt * mu * coeff);
        }}}
        // boundaries of u stay 0
        for k in 0..nz { for j in 0..ny { self.u2[vindex(0, j, k, nx, ny)] = 0.0; self.u2[vindex(nx, j, k, nx, ny)] = 0.0; } }
        // v faces: interior j = 1..ny
        for k in 0..nz { for j in 1..ny { for i in 0..nx {
            let f = windex(i, j, k, nx, ny);
            let vs = self.v[f];
            let vw = self.v[windex(i, j - 1, k, nx, ny)];
            let ve = self.v[windex(i, j + 1, k, nx, ny)];
            let dvdy = if vs > 0.0 { (vs - vw) / hy } else { (ve - vs) / hy };
            let mut vv = vs * dvdy;
            let mut visc = 0.0; let mut coeff = 0.0;
            visc += (vw + ve) * hy2; coeff += 2.0 * hy2;
            let un = 0.25 * (self.u[vindex(i, j - 1, k, nx, ny)] + self.u[vindex(i + 1, j - 1, k, nx, ny)] + self.u[vindex(i, j, k, nx, ny)] + self.u[vindex(i + 1, j, k, nx, ny)]);
            if un > 0.0 {
                if i > 0 { let d = (vs - self.v[windex(i - 1, j, k, nx, ny)]) / hx; vv += un * d; }
            } else if un < 0.0 {
                if i + 1 < nx { let d = (self.v[windex(i + 1, j, k, nx, ny)] - vs) / hx; vv += un * d; }
            }
            if i > 0 { visc += self.v[windex(i - 1, j, k, nx, ny)] * hx2; coeff += hx2; }
            if i + 1 < nx { visc += self.v[windex(i + 1, j, k, nx, ny)] * hx2; coeff += hx2; }
            let wn = 0.5 * (self.w[widx(i, j - 1, k, nx, ny)] + self.w[widx(i, j, k, nx, ny)]);
            if wn > 0.0 {
                if k > 0 { let d = (vs - self.v[windex(i, j, k - 1, nx, ny)]) / hz; vv += wn * d; }
            } else if wn < 0.0 {
                if k + 1 < nz { let d = (self.v[windex(i, j, k + 1, nx, ny)] - vs) / hz; vv += wn * d; }
            }
            if k > 0 { visc += self.v[windex(i, j, k - 1, nx, ny)] * hz2; coeff += hz2; }
            if k + 1 < nz { visc += self.v[windex(i, j, k + 1, nx, ny)] * hz2; coeff += hz2; }
            self.v2[f] = (vs - dt * vv + dt * mu * visc) / (1.0 + dt * mu * coeff);
        }}}
        for k in 0..nz { for i in 0..nx { self.v2[windex(i, 0, k, nx, ny)] = 0.0; self.v2[windex(i, ny, k, nx, ny)] = 0.0; } }
        // w faces: interior k = 1..nz
        for k in 1..nz { for j in 0..ny { for i in 0..nx {
            let f = widx(i, j, k, nx, ny);
            let ws = self.w[f];
            let wb = self.w[widx(i, j, k - 1, nx, ny)];
            let wt = self.w[widx(i, j, k + 1, nx, ny)];
            let dwdz = if ws > 0.0 { (ws - wb) / hz } else { (wt - ws) / hz };
            let mut ww = ws * dwdz;
            let mut visc = 0.0; let mut coeff = 0.0;
            visc += (wb + wt) * hz2; coeff += 2.0 * hz2;
            // horizontal transport from cell means below and above the face
            let c0 = cindex(i, j, k - 1, nx, ny); let c1 = cindex(i, j, k, nx, ny);
            let uc = 0.25 * (self.u[vindex(i, j, k - 1, nx, ny)] + self.u[vindex(i + 1, j, k - 1, nx, ny)] + self.u[vindex(i, j, k, nx, ny)] + self.u[vindex(i + 1, j, k, nx, ny)]);
            if uc > 0.0 {
                if i > 0 { let d = (ws - self.w[widx(i - 1, j, k, nx, ny)]) / hx; ww += uc * d; }
            } else if uc < 0.0 {
                if i + 1 < nx { let d = (self.w[widx(i + 1, j, k, nx, ny)] - ws) / hx; ww += uc * d; }
            }
            if i > 0 { visc += self.w[widx(i - 1, j, k, nx, ny)] * hx2; coeff += hx2; }
            if i + 1 < nx { visc += self.w[widx(i + 1, j, k, nx, ny)] * hx2; coeff += hx2; }
            let vc = 0.25 * (self.v[windex(i, j, k - 1, nx, ny)] + self.v[windex(i, j + 1, k - 1, nx, ny)] + self.v[windex(i, j, k, nx, ny)] + self.v[windex(i, j + 1, k, nx, ny)]);
            if vc > 0.0 {
                if j > 0 { let d = (ws - self.w[widx(i, j - 1, k, nx, ny)]) / hy; ww += vc * d; }
            } else if vc < 0.0 {
                if j + 1 < ny { let d = (self.w[widx(i, j + 1, k, nx, ny)] - ws) / hy; ww += vc * d; }
            }
            if j > 0 { visc += self.w[widx(i, j - 1, k, nx, ny)] * hy2; coeff += hy2; }
            if j + 1 < ny { visc += self.w[widx(i, j + 1, k, nx, ny)] * hy2; coeff += hy2; }
            let buoy = self.g * self.beta * (0.5 * (self.t[c0] + self.t[c1]) - self.tref);
            self.w2[f] = (ws - dt * ww + dt * buoy + dt * mu * visc) / (1.0 + dt * mu * coeff);
        }}}
        for j in 0..ny { for i in 0..nx { self.w2[widx(i, j, 0, nx, ny)] = 0.0; self.w2[widx(i, j, nz, nx, ny)] = 0.0; } }
        std::mem::swap(&mut self.u, &mut self.u2);
        std::mem::swap(&mut self.v, &mut self.v2);
        std::mem::swap(&mut self.w, &mut self.w2);
    }

    fn project(&mut self, dt: f64) -> f64 {
        let (nx, ny, nz) = (self.nx, self.ny, self.nz);
        let (hx, hy, hz) = (self.hx, self.hy, self.hz);
        let (hx2, hy2, hz2) = (1.0 / (hx * hx), 1.0 / (hy * hy), 1.0 / (hz * hz));
        let inv_dt = 1.0 / dt;
        let mut maxdiv = 0.0f64;
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            let c = cindex(i, j, k, nx, ny);
            let d = (self.u[vindex(i + 1, j, k, nx, ny)] - self.u[vindex(i, j, k, nx, ny)]) / hx
                + (self.v[windex(i, j + 1, k, nx, ny)] - self.v[windex(i, j, k, nx, ny)]) / hy
                + (self.w[widx(i, j, k + 1, nx, ny)] - self.w[widx(i, j, k, nx, ny)]) / hz;
            self.div[c] = d;
            self.rhs[c] = (d - self.svol[c]) * inv_dt;
            maxdiv = maxdiv.max((d - self.svol[c]).abs());
        }}}
        // Exact solve on the cosine basis (Neumann sides): transform, divide by the eigenvalues, transform back.
        let nxy = nx * ny;
        self.phi.copy_from_slice(&self.rhs);
        let mut xs = vec![0.0f64; nx.max(ny).max(nz)];
        let mut ys = vec![0.0f64; xs.len()];
        for k in 0..nz { for j in 0..ny {
            let base = nx * (j + ny * k);
            xs[..nx].copy_from_slice(&self.phi[base..base + nx]);
            cosine_forward(&self.cx, nx, &xs[..nx], &mut ys[..nx]);
            self.phi[base..base + nx].copy_from_slice(&ys[..nx]);
        }}
        for k in 0..nz { for i in 0..nx {
            for j in 0..ny { xs[j] = self.phi[i + nx * (j + ny * k)]; }
            cosine_forward(&self.cy, ny, &xs[..ny], &mut ys[..ny]);
            for q in 0..ny { self.phi[i + nx * (q + ny * k)] = ys[q]; }
        }}
        for j in 0..ny { for i in 0..nx {
            for k in 0..nz { xs[k] = self.phi[i + nx * (j + ny * k)]; }
            cosine_forward(&self.cz, nz, &xs[..nz], &mut ys[..nz]);
            for q in 0..nz { self.phi[i + nx * (j + ny * q)] = ys[q]; }
        }}
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            let c = cindex(i, j, k, nx, ny);
            let lam = self.ex[i] + self.ey[j] + self.ez[k];
            self.phi[c] = if lam.abs() > 1e-12 { self.phi[c] / lam } else { 0.0 };
        }}}
        for j in 0..ny { for i in 0..nx {
            for k in 0..nz { xs[k] = self.phi[i + nx * (j + ny * k)]; }
            cosine_inverse(&self.iz, nz, &xs[..nz], &mut ys[..nz]);
            for q in 0..nz { self.phi[i + nx * (j + ny * q)] = ys[q]; }
        }}
        for k in 0..nz { for i in 0..nx {
            for j in 0..ny { xs[j] = self.phi[i + nx * (j + ny * k)]; }
            cosine_inverse(&self.iy, ny, &xs[..ny], &mut ys[..ny]);
            for q in 0..ny { self.phi[i + nx * (q + ny * k)] = ys[q]; }
        }}
        for k in 0..nz { for j in 0..ny {
            let base = nx * (j + ny * k);
            xs[..nx].copy_from_slice(&self.phi[base..base + nx]);
            cosine_inverse(&self.ix, nx, &xs[..nx], &mut ys[..nx]);
            self.phi[base..base + nx].copy_from_slice(&ys[..nx]);
        }}
        // Keep the potential's mean at zero so a warm start cannot drift.
        let mean = self.phi.iter().sum::<f64>() / self.nc as f64;
        for x in self.phi.iter_mut() { *x -= mean; }
        for k in 0..nz { for j in 0..ny {
            for i in 1..nx {
                let f = vindex(i, j, k, nx, ny);
                let g = dt * (self.phi[cindex(i, j, k, nx, ny)] - self.phi[cindex(i - 1, j, k, nx, ny)]) / hx;
                self.u[f] -= g;
            }
        }}
        for k in 0..nz { for j in 1..ny { for i in 0..nx {
            let f = windex(i, j, k, nx, ny);
            let g = dt * (self.phi[cindex(i, j, k, nx, ny)] - self.phi[cindex(i, j - 1, k, nx, ny)]) / hy;
            self.v[f] -= g;
        }}}
        for k in 1..nz { for j in 0..ny { for i in 0..nx {
            let f = widx(i, j, k, nx, ny);
            let g = dt * (self.phi[cindex(i, j, k, nx, ny)] - self.phi[cindex(i, j, k - 1, nx, ny)]) / hz;
            self.w[f] -= g;
        }}}
        // Divergence left after the correction.
        let mut worst = 0.0f64;
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            let c = cindex(i, j, k, nx, ny);
            let d = (self.u[vindex(i + 1, j, k, nx, ny)] - self.u[vindex(i, j, k, nx, ny)]) / hx
                + (self.v[windex(i, j + 1, k, nx, ny)] - self.v[windex(i, j, k, nx, ny)]) / hy
                + (self.w[widx(i, j, k + 1, nx, ny)] - self.w[widx(i, j, k, nx, ny)]) / hz;
            worst = worst.max((d - self.svol[c]).abs() * self.vcell);
        }}}
        let _ = maxdiv;
        worst
    }

    fn step_temperature(&mut self, dt: f64) {
        let (nx, ny, nz) = (self.nx, self.ny, self.nz);
        let (hx, hy, hz) = (self.hx, self.hy, self.hz);
        let (rho, cp) = (self.rho, self.cp);
        let cw = rho * cp;
        let vcell = self.vcell;
        let gx = cw * self.alpha * self.ax / hx;
        let gy = cw * self.alpha * self.ay / hy;
        let gz = cw * self.alpha * self.az / hz;
        let cap = cw * vcell;
        // Zone mean temperatures before this step (for opening inflow enthalpy).
        let mut zsum = vec![0.0; self.nzones]; let mut zcount = vec![0usize; self.nzones];
        for c in 0..self.nc { let z = self.zone[c]; zsum[z] += self.t[c]; zcount[z] += 1; }
        let zmean: Vec<f64> = (0..self.nzones).map(|z| if zcount[z] > 0 { zsum[z] / zcount[z] as f64 } else { self.tref }).collect();
        let mut n = vec![0.0; self.nc]; let mut d = vec![0.0; self.nc];
        for c in 0..self.nc { n[c] = cap * self.t[c] / dt; d[c] = cap / dt; }
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            let c = cindex(i, j, k, nx, ny);
            if i > 0 { n[c] += gx * self.t[c - 1]; d[c] += gx; }
            if i + 1 < nx { n[c] += gx * self.t[c + 1]; d[c] += gx; }
            if j > 0 { n[c] += gy * self.t[c - nx]; d[c] += gy; }
            if j + 1 < ny { n[c] += gy * self.t[c + nx]; d[c] += gy; }
            if k > 0 { n[c] += gz * self.t[c - nx * ny]; d[c] += gz; }
            if k + 1 < nz { n[c] += gz * self.t[c + nx * ny]; d[c] += gz; }
        }}}
        // Upwind advection through interior faces.
        for k in 0..nz { for j in 0..ny {
            for i in 1..nx {
                let ca = cindex(i - 1, j, k, nx, ny); let cb = cindex(i, j, k, nx, ny);
                let flux = self.u[vindex(i, j, k, nx, ny)] * self.ax * cw;
                if flux > 0.0 { d[ca] += flux; n[cb] += flux * self.t[ca]; }
                else if flux < 0.0 { let q = -flux; d[cb] += q; n[ca] += q * self.t[cb]; }
            }
        }}
        for k in 0..nz { for j in 1..ny { for i in 0..nx {
            let ca = cindex(i, j - 1, k, nx, ny); let cb = cindex(i, j, k, nx, ny);
            let flux = self.v[windex(i, j, k, nx, ny)] * self.ay * cw;
            if flux > 0.0 { d[ca] += flux; n[cb] += flux * self.t[ca]; }
            else if flux < 0.0 { let q = -flux; d[cb] += q; n[ca] += q * self.t[cb]; }
        }}}
        for k in 1..nz { for j in 0..ny { for i in 0..nx {
            let ca = cindex(i, j, k - 1, nx, ny); let cb = cindex(i, j, k, nx, ny);
            let flux = self.w[widx(i, j, k, nx, ny)] * self.az * cw;
            if flux > 0.0 { d[ca] += flux; n[cb] += flux * self.t[ca]; }
            else if flux < 0.0 { let q = -flux; d[cb] += q; n[ca] += q * self.t[cb]; }
        }}}
        // Supply and extract.
        for &(c, q, ts) in &self.supply { n[c] += cw * q * ts; }
        for &(c, q) in &self.extract { d[c] += cw * q; }
        // Opening flows spread over each zone's cells.
        let mut count = vec![0usize; self.nzones];
        for &z in &self.zone { count[z] += 1; }
        for e in 0..self.leak.len() {
            let (a, b, _, _) = self.leak[e];
            let f = self.leak_flow[e];
            let ca = count[a].max(1) as f64;
            if f >= 0.0 {
                let m = cw * f;
                for c in 0..self.nc { if self.zone[c] == a { d[c] += m / ca; } }
                if b >= 0 {
                    let cb = count[b as usize].max(1) as f64;
                    for c in 0..self.nc { if self.zone[c] == b as usize { n[c] += m * zmean[a] / cb; } }
                }
            } else {
                let q = -f; let m = cw * q;
                let tc = if b < 0 { self.out_c } else { zmean[b as usize] };
                for c in 0..self.nc { if self.zone[c] == a { n[c] += m * tc / ca; } }
                if b >= 0 {
                    let cb = count[b as usize].max(1) as f64;
                    for c in 0..self.nc { if self.zone[c] == b as usize { d[c] += m / cb; } }
                }
            }
        }
        // Heat and envelope.
        for c in 0..self.nc { n[c] += self.heat[c]; }
        if self.u_wall > 0.0 {
            for c in 0..self.nc {
                let gw = self.u_wall * self.area[c];
                n[c] += gw * self.out_c; d[c] += gw;
            }
        }
        for c in 0..self.nc { self.t2[c] = n[c] / d[c]; }
        std::mem::swap(&mut self.t, &mut self.t2);
    }

    fn mass_error(&self) -> f64 {
        let (nx, ny, nz) = (self.nx, self.ny, self.nz);
        let (hx, hy, hz) = (self.hx, self.hy, self.hz);
        let mut worst = 0.0f64;
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            let c = cindex(i, j, k, nx, ny);
            let d = (self.u[vindex(i + 1, j, k, nx, ny)] - self.u[vindex(i, j, k, nx, ny)]) / hx
                + (self.v[windex(i, j + 1, k, nx, ny)] - self.v[windex(i, j, k, nx, ny)]) / hy
                + (self.w[widx(i, j, k + 1, nx, ny)] - self.w[widx(i, j, k, nx, ny)]) / hz;
            worst = worst.max((d - self.svol[c]).abs() * self.vcell);
        }}}
        let t: f64 = self.supply.iter().map(|x| x.1).sum::<f64>() + self.extract.iter().map(|x| x.1).sum::<f64>()
            + self.leak_flow.iter().map(|x| x.abs()).sum::<f64>();
        let circ = t + (self.u.iter().map(|x| x.abs()).sum::<f64>() * self.ax / self.vcell) * self.vcell
            + self.v.iter().map(|x| x.abs()).sum::<f64>() * self.ay + self.w.iter().map(|x| x.abs()).sum::<f64>() * self.az;
        worst / circ.max(1e-12)
    }

    fn heat_error(&self) -> f64 {
        // Net energy into the air summed over its boundary terms; zero at steady state.
        let cw = self.rho * self.cp;
        let mut net = 0.0f64; let mut scale = 0.0f64;
        for c in 0..self.nc { net += self.heat[c]; scale += self.heat[c].abs(); }
        if self.u_wall > 0.0 {
            for c in 0..self.nc { let f = self.u_wall * self.area[c] * (self.out_c - self.t[c]); net += f; scale += f.abs(); }
        }
        for &(c, q, ts) in &self.supply { let f = cw * q * ts; net += f; scale += f.abs(); }
        for &(c, q) in &self.extract { let f = cw * q * self.t[c]; net -= f; scale += f.abs(); }
        let mut zsum = vec![0.0; self.nzones]; let mut zcount = vec![0usize; self.nzones];
        for c in 0..self.nc { let z = self.zone[c]; zsum[z] += self.t[c]; zcount[z] += 1; }
        let zmean: Vec<f64> = (0..self.nzones).map(|z| if zcount[z] > 0 { zsum[z] / zcount[z] as f64 } else { self.tref }).collect();
        for e in 0..self.leak.len() {
            let (a, b, _, _) = self.leak[e];
            let f = self.leak_flow[e];
            if f >= 0.0 {
                let m = cw * f;
                net -= m * zmean[a]; scale += m * zmean[a].abs();
                if b >= 0 { net += m * zmean[a]; scale += m * zmean[a].abs(); }
            } else {
                let m = cw * -f;
                let tin = if b < 0 { self.out_c } else { zmean[b as usize] };
                net += m * tin; scale += m * tin.abs();
                if b >= 0 { net -= m * zmean[b as usize]; scale += m * zmean[b as usize].abs(); }
            }
        }
        net.abs() / scale.max(1e-9)
    }

    pub fn run(&mut self) -> Result<Vec<f64>, String> {
        // Advection scales with the room air speed; start with a gentle step.
        let mut dt = 0.5f64.min(0.2 * self.hx.min(self.hy).min(self.hz) / (self.mu.max(self.alpha).sqrt().max(1e-6)));
        for _ in 0..self.cap {
            self.step_momentum(dt);
            let div = self.project(dt);
            self.step_temperature(dt);
            self.steps += 1;
            if self.steps % 100 == 0 {
                // Largest temperature change over the last 100 steps is measured against the checkpoint kept below.
                let worst = self.t.iter().fold(0.0f64, |m, x| m.max(x.abs()));
                if !worst.is_finite() { return Err("The room air sums ran away.".into()); }
            }
            if self.steps % 25 == 0 {
                let prev = self.checkpoint.take();
                if let Some(p) = prev {
                    let d = self.t.iter().zip(p.iter()).fold(0.0f64, |m, (a, b)| m.max((a - b).abs()));
                    if d < self.tol * 0.25 { // tol is the largest allowed change over 100 steps
                        let me = self.mass_error();
                        let _ = div;
                        if me < 0.01 {
                            self.converged = true;
                            break;
                        }
                    }
                }
                self.checkpoint = Some(self.t.clone());
            }
            if self.steps % 500 == 0 && std::env::var("ROOM_DEBUG").is_ok() {
                let mut tlo = f64::INFINITY; let mut thi = f64::NEG_INFINITY;
                for x in self.t.iter() { if *x < tlo { tlo = *x; } if *x > thi { thi = *x; } }
                let mut vmax = 0.0f64;
                for x in self.u.iter().chain(self.v.iter()).chain(self.w.iter()) { vmax = vmax.max(x.abs()); }
                eprintln!("room step {} dt {:.4} T [{:.2},{:.2}] vmax {:.3} mass {:.2e} divres {:.2e} sweeps {} conv {}", self.steps, dt, tlo, thi, vmax, self.mass_error(), div, self.max_sweeps, self.converged);
            }
            // CFL: fastest cell crossing time for the new velocities.
            let mut rate = 0.0f64;
            for k in 0..self.nz { for j in 0..self.ny { for i in 0..self.nx {
                let uc = 0.5 * (self.u[vindex(i, j, k, self.nx, self.ny)] + self.u[vindex(i + 1, j, k, self.nx, self.ny)]);
                let vc = 0.5 * (self.v[windex(i, j, k, self.nx, self.ny)] + self.v[windex(i, j + 1, k, self.nx, self.ny)]);
                let wc = 0.5 * (self.w[widx(i, j, k, self.nx, self.ny)] + self.w[widx(i, j, k + 1, self.nx, self.ny)]);
                rate = rate.max(uc.abs() / self.hx + vc.abs() / self.hy + wc.abs() / self.hz);
            }}}
            let (mut tlo, mut thi) = (f64::INFINITY, f64::NEG_INFINITY);
            for x in self.t.iter() { if *x < tlo { tlo = *x; } if *x > thi { thi = *x; } }
            let nt2 = self.g * self.beta * (thi - tlo).max(0.0) / ((self.nz as f64) * self.hz);
            let dt_b = if nt2 > 1e-12 { 0.5 / nt2.sqrt() } else { 2.5 };
            dt = (if rate > 1e-9 { (0.8 / rate).min(2.5) } else { 2.5 }).min(dt_b).max(1e-4);
        }
        Ok(self.out())
    }

    pub fn max_sweeps_used(&self) -> usize { self.max_sweeps }

    fn out(&self) -> Vec<f64> {
        let nc = self.nc;
        let (nx, ny, nz) = (self.nx, self.ny, self.nz);
        let mut o = Vec::with_capacity(4 * nc + 4 * self.nzones + nz + 8);
        o.extend_from_slice(&self.t);
        // Cell-centred velocities.
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            o.push(0.5 * (self.u[vindex(i, j, k, nx, ny)] + self.u[vindex(i + 1, j, k, nx, ny)]));
        }}}
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            o.push(0.5 * (self.v[windex(i, j, k, nx, ny)] + self.v[windex(i, j + 1, k, nx, ny)]));
        }}}
        for k in 0..nz { for j in 0..ny { for i in 0..nx {
            o.push(0.5 * (self.w[widx(i, j, k, nx, ny)] + self.w[widx(i, j, k + 1, nx, ny)]));
        }}}
        let mut zsum = vec![0.0; self.nzones]; let mut zcount = vec![0usize; self.nzones];
        for c in 0..nc { let z = self.zone[c]; zsum[z] += self.t[c]; zcount[z] += 1; }
        for z in 0..self.nzones { o.push(if zcount[z] > 0 { zsum[z] / zcount[z] as f64 } else { self.tref }); }
        for z in 0..self.nzones { o.push(self.zone_p[z]); }
        let mut layer = Vec::with_capacity(nz);
        let nxy = (nx * ny) as f64;
        for k in 0..nz {
            let mut s = 0.0;
            for j in 0..ny { for i in 0..nx { s += self.t[cindex(i, j, k, nx, ny)]; } }
            layer.push(s / nxy);
        }
        o.extend_from_slice(&layer);
        o.push(layer[nz - 1] - layer[0]);
        for z in 0..self.nzones { o.push(self.flow_in[z]); }
        for z in 0..self.nzones { o.push(self.flow_out[z]); }
        o.push(self.mass_error());
        o.push(self.heat_error());
        o.push(self.steps as f64);
        o.push(if self.converged { 1.0 } else { 0.0 });
        o.push(if self.pressure_err < 1e-4 * (self.supply.iter().map(|x| x.1).sum::<f64>().max(1e-9)) || self.leak.is_empty() && self.pressure_err < 1e-6 { 1.0 } else { 0.0 });
        o.push(self.pressure_err);
        o
    }
}
