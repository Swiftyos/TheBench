//! The wind tunnel of `engine/src/fluid.rs` on several cores, for when the graphics chip (chip.rs) can't or needn't do it. The sums are the same ones in the same order, so the answers are the same to the last bit, and the tests hold it to that.
//! The tunnel is cut into slabs from bottom to top, one for each core. Each core only touches its own slab, and after every step it sends its neighbours the layer of air that's about to blow into them.
use crate::{chip, cocoa::{fast_cores, four::L, hurry, V}};
use engine::{fluid::{bump, faces, mirror, resolved, shove, slid, still, stirred, Around, Edge, EASED, HOP}, math::V3};
use std::{array::from_fn, cell::{Cell, RefCell}, collections::HashMap, sync::mpsc::{channel, Receiver, Sender}, thread};

const fn back(i: usize) -> usize { if i == 0 { 0 } else if i % 2 == 1 { i + 1 } else { i - 1 } }
/// The five hops that go up a layer, and the five that go down.
fn crossing(up: bool) -> [usize; 5] { let mut l = (1..19).filter(|i| HOP[*i][2] == if up { 1 } else { -1 }); from_fn(|_| l.next().unwrap()) }

/// The numbers every slab needs.
#[derive(Clone, Copy)] struct Air { nx: usize, ny: usize, sx: usize, sxy: usize, speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge }
/// Layers of cells with a spare one below and above. `f` is the air now and `g` the air next.
struct Slab { air: Air, nz: usize, first: bool, last: bool, s: usize, f: Vec<f32>, g: Vec<f32>, /** Where air next to the shape bounces: its cell, the solid cell it would have come from, and the hop. */ links: Vec<(u32, u32, u8)>, /** Which way the surface faces beside each of those cells. */ faces: Vec<[f32; 3]>, slip: f32, /** Cells round the outside, where they are, and what blows in from each. */ rim: Vec<(u32, [i32; 3], [f32; 19])>, cells: Vec<u32> }
impl Slab {
    /// The air that bounces off the shape, and what the sliding surface adds to it, for each link in order.
    fn bounce(&mut self) -> Vec<(f32, f32)> {
        let s = self.s; let (mut last, mut k, mut slide) = (u32::MAX, 0, [0f32; 3]); let mut o = Vec::with_capacity(self.links.len());
        for &(c, from, i) in &self.links { let c_ = c as usize; if c != last { last = c; slide = slid(self.faces[k], self.slip, |j| self.f[j * s + c_]); k += 1; } let i = i as usize; let v = self.f[back(i) * s + c_]; let push = shove(i, slide); self.f[i * s + from as usize] = v + push; o.push((v, push)); } o
    }
    fn edges(&mut self) {
        let Air { nx, ny, sx, sxy, sides, floor, .. } = self.air; let (nz, s) = (self.nz, self.s);
        for i in 0..19 { let f = &mut self.f[i * s..(i + 1) * s]; for (c, _, v) in &self.rim { f[*c as usize] = v[i]; }
            for z in 0..nz + 2 { for y in 0..ny + 2 { let c = sx * y + sxy * z; f[c + nx + 1] = f[c + nx]; } }
            if sides == Edge::Wrap { for z in 0..nz + 2 { let (a, b) = (sxy * z, sx * (ny + 1) + sxy * z); f.copy_within(b - sx..b, a); f.copy_within(a + sx..a + 2 * sx, b); } } }
        if floor == Edge::Road && self.first { for i in crossing(true) { let from = mirror(i) * s + sxy; self.f.copy_within(from..from + sxy, i * s); } }
    }
    fn blow(&mut self) {
        let Air { nx, ny, sx, sxy, speed, thick, eddy, .. } = self.air; let s = self.s; let tau0 = L::all(3.0 * thick + 0.5); let eddy = stirred(thick, speed, eddy); let c18 = L::all(18.0 * std::f32::consts::SQRT_2 * eddy * eddy); let sure = resolved(thick, speed); let (share, rough) = (L::all(sure), L::all(1.0 - sure)); let (one, half, magic) = (L::all(1.0), L::all(0.5), L::all(3.0 / 16.0)); let (k0, k1, k2) = (L::all(1.0 / 3.0), L::all(1.0 / 18.0), L::all(1.0 / 36.0)); let (c3, c45, c15, two) = (L::all(3.0), L::all(4.5), L::all(1.5), L::all(2.0));
        let off: [isize; 19] = from_fn(|i| (i * s) as isize - HOP[i][0] as isize - HOP[i][1] as isize * sx as isize - HOP[i][2] as isize * sxy as isize); let f = &self.f; let mut hops = self.g.chunks_mut(s); let mut g: [&mut [f32]; 19] = from_fn(|_| hops.next().unwrap());
        for z in 1..=self.nz { for y in 1..=ny {
            let row = 1 + sx * y + sxy * z; let q_: [&[[f32; 4]]; 19] = from_fn(|i| { let a = (row as isize + off[i]) as usize; f[a..a + nx].as_chunks().0 }); let g_: [&mut [[f32; 4]]; 19] = g.each_mut().map(|h| h[row..row + nx].as_chunks_mut().0);
            let eased = L::get(&EASED);
            for x in 0..nx / 4 {
                let q: [L; 19] = from_fn(|i| L::get(&q_[i][x]));
                // From here to the end of the loop this is fluid.rs, line for line.
                let (s1, m1, s3, m3, s5, m5) = (q[1] + q[2], q[1] - q[2], q[3] + q[4], q[3] - q[4], q[5] + q[6], q[5] - q[6]); let (s7, m7, s9, m9, sb, mb) = (q[7] + q[8], q[7] - q[8], q[9] + q[10], q[9] - q[10], q[11] + q[12], q[11] - q[12]); let (sd, md, sf, mf, sh, mh) = (q[13] + q[14], q[13] - q[14], q[15] + q[16], q[15] - q[16], q[17] + q[18], q[17] - q[18]);
                let dr = q[0] + s1 + s3 + s5 + s7 + s9 + sb + sd + sf + sh;
                let ux = m1 + m7 + m9 + mb + md; let uy = m3 + m7 - m9 + mf + mh; let uz = m5 + mb - md + mf - mh; let dr = if x + 1 == nx / 4 { dr * eased } else { dr }; let base = dr - c15 * (ux * ux + uy * uy + uz * uz);
                // Even and odd halves of the balanced state for each pair.
                let even = |w: L, cu: L| w * (base + c45 * cu * cu); let odd = |w: L, cu: L| w * (c3 * cu);
                let (xpy, xmy, xpz, xmz, ypz, ymz) = (ux + uy, ux - uy, ux + uz, ux - uz, uy + uz, uy - uz);
                let e = [even(k1, ux), even(k1, uy), even(k1, uz), even(k2, xpy), even(k2, xmy), even(k2, xpz), even(k2, xmz), even(k2, ypz), even(k2, ymz)]; let o = [odd(k1, ux), odd(k1, uy), odd(k1, uz), odd(k2, xpy), odd(k2, xmy), odd(k2, xpz), odd(k2, xmz), odd(k2, ypz), odd(k2, ymz)];
                let n = [s1 - two * e[0], s3 - two * e[1], s5 - two * e[2], s7 - two * e[3], s9 - two * e[4], sb - two * e[5], sd - two * e[6], sf - two * e[7], sh - two * e[8]];
                let (xy, xz, yz) = (n[3] - n[4], n[5] - n[6], n[7] - n[8]); let (a, b, c) = (n[3] + n[4], n[5] + n[6], n[7] + n[8]); let (xx, yy, zz) = (n[0] + a + b, n[1] + a + c, n[2] + b + c);
                // Ripples that carry no stress are dropped, which keeps thin air steady round odd shapes (Latt and Chopard 2006).
                let third = (xx + yy + zz) * k0; let (xx, yy, zz) = (xx - third, yy - third, zz - third); let quart = half * half; let (axy, axz, ayz) = (two * xy, two * xz, two * yz); let (pxy, pxz, pyz) = (xx + yy, xx + zz, yy + zz); let m = [half * xx, half * yy, half * zz, quart * (pxy + axy), quart * (pxy - axy), quart * (pxz + axz), quart * (pxz - axz), quart * (pyz + ayz), quart * (pyz - ayz)];
                let mag = (xx * xx + yy * yy + zz * zz + two * (xy * xy + xz * xz + yz * yz)).root(); let tau = half * (tau0 + (tau0 * tau0 + c18 * mag).root()); let om = one / tau; let keep = one - om; let on = share * (one / (half + magic / (tau - half))) + rough;
                (k0 * base).put(&mut g_[0][x]);
                macro_rules! pair { ($($k:tt)*) => { $( { let i = 1 + 2 * $k; let d = q[i] - q[i + 1]; let a = e[$k] + half * keep * m[$k]; let b = half * d - half * on * (d - two * o[$k]); (a + b).put(&mut g_[i][x]); (a - b).put(&mut g_[i + 1][x]); } )* } }
                pair!(0 1 2 3 4 5 6 7 8);
            }
        } }
        for &c in &self.cells { for h in g.iter_mut() { h[c as usize] = 0.0; } } std::mem::swap(&mut self.f, &mut self.g);
    }
    /// The layer that's about to blow out, upwards or downwards, and where one that blows in goes.
    fn out(&self, up: bool, mut to: Vec<f32>) -> Vec<f32> { let (s, sxy) = (self.s, self.air.sxy); let z = if up { self.nz } else { 1 } * sxy; to.clear(); for i in crossing(up) { to.extend_from_slice(&self.f[i * s + z..i * s + z + sxy]) } to }
    fn take(&mut self, up: bool, d: &[f32]) { let (s, sxy) = (self.s, self.air.sxy); let z = if up { 0 } else { self.nz + 1 } * sxy; for (k, i) in crossing(up).into_iter().enumerate() { self.f[i * s + z..i * s + z + sxy].copy_from_slice(&d[k * sxy..(k + 1) * sxy]) } }
}

pub struct Tunnel { air: Air, nz: usize, slabs: Vec<Slab>, /** The hops of each slab's links, in order. */ kinds: Vec<Vec<u8>>, solid: Vec<bool>, around: Around, steps: usize }
impl Tunnel {
    /// The same arguments as the engine's own, and how many cores to share it between.
    #[allow(clippy::too_many_arguments)] pub fn new(nx: usize, ny: usize, nz: usize, solid: &[bool], speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge, cores: usize) -> Tunnel {
        let given = nx; let nx = nx.next_multiple_of(4); let (sx, sxy) = (nx + 2, (nx + 2) * (ny + 2)); let air = Air { nx, ny, sx, sxy, speed, thick, eddy, sides, floor }; let mut full = vec![false; nx * ny * nz]; for z in 0..nz { for y in 0..ny { for x in 0..given { full[x + nx * (y + ny * z)] = solid[x + given * (y + ny * z)]; } } }
        let many = cores.clamp(1, (nz / 4).max(1)); let rest = still(speed); let hard = |x: i32, y: i32, z: i32| x >= 0 && x < nx as i32 && y >= 0 && y < ny as i32 && z >= 0 && z < nz as i32 && full[x as usize + nx * (y as usize + ny * z as usize)]; let (mut slabs, mut kinds) = (vec![], vec![]);
        for t in 0..many { let (a, b) = (nz * t / many, nz * (t + 1) / many); let n = sxy * (b - a + 2); let s = n + 4096 - n % 4096 + 108; let air_at_rest = |spare: usize| { let mut v = vec![0.0; 19 * s + spare]; for i in 0..19 { v[i * s..i * s + n].fill(rest[i]); } v }; let (mut links, mut cells) = (vec![], vec![]);
            for z in a..b { for y in 0..ny { for x in 0..nx { let c = x + 1 + sx * (y + 1) + sxy * (z - a + 1); if hard(x as i32, y as i32, z as i32) { cells.push(c as u32); continue }
                for (i, h) in HOP.iter().enumerate().skip(1) { let (px, mut py, pz) = (x as i32 - h[0], y as i32 - h[1], z as i32 - h[2]); if sides == Edge::Wrap { py = py.rem_euclid(ny as i32) } let wz = if floor == Edge::Wrap { pz.rem_euclid(nz as i32) } else { pz }; if hard(px, py, wz) { links.push((c as u32, ((px + 1) + sx as i32 * (py + 1) + sxy as i32 * (pz - a as i32 + 1)) as u32, i as u8)) } } } } }
            kinds.push(links.iter().map(|l| l.2).collect()); slabs.push(Slab { air, nz: b - a, first: t == 0, last: t + 1 == many, s, f: air_at_rest(0), g: air_at_rest(52), links, faces: vec![], slip: 0.0, rim: vec![], cells }); }
        // Corners and smooth places are judged on the whole shape, and then shared out.
        let around = Around::new([nx, ny, nz], &full, speed, sides, floor); let slip = around.slides(thick); let place = |c: usize, a: usize| [(c % sx) as i32 - 1, (c % sxy / sx) as i32 - 1, (c / sxy) as i32 - 1 + a as i32]; let mut low = 0; let mut many = vec![]; let mut spots = vec![];
        for s in &slabs { let mut l: Vec<u32> = s.links.iter().map(|l| l.0).collect(); l.dedup(); many.push(l.len()); spots.extend(l.iter().map(|c| place(*c as usize, low))); low += s.nz; }
        let all = faces([nx, ny, nz], &full, sides, floor, &spots); let (mut low, mut at) = (0, 0);
        for (s, n) in slabs.iter_mut().zip(many) { s.slip = slip; s.faces = all[at..at + n].to_vec(); at += n;
            for z in 0..s.nz + 2 { for y in 0..ny + 2 { for x in 0..nx + 1 { if x == 0 || (sides != Edge::Wrap && (y == 0 || y == ny + 1)) || (floor != Edge::Wrap && ((s.first && z == 0) || (s.last && z == s.nz + 1))) { let c = x + sx * y + sxy * z; let p = place(c, low); s.rim.push((c as u32, p, around.blows(p))); } } } } low += s.nz; }
        Tunnel { air, nz, slabs, kinds, solid: full, around, steps: 0 }
    }
    /// Steps so far, then the force averaged over these steps, and how much it swings. The same seven numbers as the engine's `tunnel_run`.
    pub fn run(&mut self, n: usize) -> [f64; 7] {
        let (k, round, sxy) = (self.slabs.len(), self.air.floor == Edge::Wrap, self.air.sxy); let (mut a, mut b) = ([0f64; 3], [0f64; 3]); let kinds = &self.kinds; let (from, around) = (self.steps, &mut self.around);
        // Between each slab and the one above it: a way up and a way down. The top one's leads round to the bottom when the tunnel wraps.
        type Way = (Sender<Vec<f32>>, Receiver<Vec<f32>>); let (mut ups, mut downs): (Vec<Option<Way>>, Vec<Option<Way>>) = (0..k).map(|_| (Some(channel()), Some(channel()))).unzip(); let mut ends: Vec<[Option<Sender<Vec<f32>>>; 2]> = (0..k).map(|_| [None, None]).collect(); let mut hears: Vec<[Option<Receiver<Vec<f32>>>; 2]> = (0..k).map(|_| [None, None]).collect();
        for t in 0..k { let above = (t + 1) % k; if above == 0 && !round { continue } let ((us, ur), (ds, dr)) = (ups[t].take().unwrap(), downs[t].take().unwrap()); ends[t][0] = Some(us); hears[above][0] = Some(ur); ends[above][1] = Some(ds); hears[t][1] = Some(dr); }
        thread::scope(|scope| {
            let (mut felt, mut tells) = (vec![], vec![]); for ((slab, end), hear) in self.slabs.iter_mut().zip(ends).zip(hears) { let (tx, rx) = channel(); felt.push(rx); let (tell, told) = channel::<Around>(); tells.push(tell); scope.spawn(move || { hurry(); let mut spare = [Vec::with_capacity(5 * sxy), Vec::with_capacity(5 * sxy)];
                for t in from..from + n { let _ = tx.send(slab.bounce()); if t % 16 == 0 { if let Ok(a) = told.recv() { for (_, p, v) in &mut slab.rim { *v = a.blows(*p); } } } slab.edges(); slab.blow(); for (way, up) in [(0, true), (1, false)] { if let Some(to) = &end[way] { let _ = to.send(slab.out(up, std::mem::take(&mut spare[way]))); } } for (way, up) in [(0, true), (1, false)] { if let Some(d) = hear[way].as_ref().and_then(|r| r.recv().ok()) { slab.take(up, &d); spare[1 - way] = d; } } } }); }
            // Adding in another order would change the last figure, so it's done here, from the bottom up, just as one core would.
            for t in from..from + n { let mut fo = [0f64; 3]; for (rx, kinds) in felt.iter().zip(kinds) { for ((v, push), i) in rx.recv().unwrap_or_default().into_iter().zip(kinds) { bump(&mut fo, *i as usize, v, push); } } for j in 0..3 { a[j] += fo[j]; b[j] += fo[j] * fo[j]; } around.feel(V3 { x: fo[0], y: fo[1], z: fo[2] }, t); if t % 16 == 0 { for to in &tells { let _ = to.send(around.clone()); } } }
        });
        self.steps += n; let k = 1.0 / n as f64; let m = a.map(|x| x * k); let s: [f64; 3] = from_fn(|j| (b[j] * k - m[j] * m[j]).max(0.0).sqrt()); [self.steps as f64, m[0], m[1], m[2], s[0], s[1], s[2]]
    }
    /// The slab a layer is in, and the cell's place in it.
    fn find(&self, x: usize, y: usize, z: usize) -> (&Slab, usize) { let mut low = 0; for s in &self.slabs { if z < low + s.nz { return (s, x + 1 + self.air.sx * (y + 1) + self.air.sxy * (z - low + 1)) } low += s.nz } unreachable!("no such layer") }
    /// Air speed, three numbers as a share of the wind, on every `skip`th cell.
    pub fn wind(&self, skip: usize) -> Vec<f64> { let (Air { nx, ny, speed, .. }, skip) = (self.air, skip.max(1)); let k = 1.0 / speed as f64; let mut o = Vec::with_capacity(3 * nx.div_ceil(skip) * ny.div_ceil(skip) * self.nz.div_ceil(skip)); for z in (0..self.nz).step_by(skip) { for y in (0..ny).step_by(skip) { for x in (0..nx).step_by(skip) { if self.solid[x + nx * (y + ny * z)] { o.extend([0.0; 3]); continue } let (s, c) = self.find(x, y, z); let mut u = [0f64; 3]; for (i, h) in HOP.iter().enumerate() { let v = s.f[i * s.s + c] as f64; for j in 0..3 { u[j] += h[j] as f64 * v } } o.extend(u.map(|v| v * k)) } } } o }
    /// Pressure of the air touching the shape: cell x, y, z, and the pressure as a share of the wind's own.
    pub fn skin(&self) -> Vec<f64> { let (Air { sx, sxy, speed, .. }, mut low, mut o) = (self.air, 0, vec![]); for s in &self.slabs { let mut last = u32::MAX; for &(c, _, _) in &s.links { if c == last { continue } last = c; let c = c as usize; let r: f64 = (0..19).map(|i| s.f[i * s.s + c] as f64).sum(); o.extend([(c % sx - 1) as f64, (c % sxy / sx - 1) as f64, (c / sxy - 1 + low) as f64, r / 3.0 / (0.5 * (speed as f64).powi(2))]) } low += s.nz } o }
}

/// What a tunnel was asked to be, kept in case it has to be made again.
struct Asked { n: [usize; 3], on: Vec<bool>, speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge }
impl Asked { fn cores(&self) -> Tunnel { Tunnel::new(self.n[0], self.n[1], self.n[2], &self.on, self.speed, self.thick, self.eddy, self.sides, self.floor, fast_cores()) } }
/// Fewer cells than this go to the cores. Handing the graphics chip a step takes it about 28 millionths of a second however small the tunnel, and eight idle cores should do this many cells in that time.
const SMALL: usize = 20_000;
enum Where { Chip(chip::Tunnel), Cores(Tunnel) }
/// A tunnel on the graphics chip if there is one and it has room, and otherwise on several cores. If the chip fails part way, the cores start again from the beginning, so the answer comes later but it comes.
struct Lent { asked: Asked, on: Where }
thread_local! { /** Set when the chip fails. After that it's left alone until the app is opened again. */ static SPOILT: Cell<bool> = const { Cell::new(false) }; }
impl Lent {
    fn new(asked: Asked) -> Lent {
        let a = &asked; let off = a.on.len() < SMALL || SPOILT.get() || std::env::var("BENCH_METAL").is_ok_and(|v| v == "0"); let on = if off { None } else { chip::Tunnel::new(a.n[0], a.n[1], a.n[2], &a.on, a.speed, a.thick, a.eddy, a.sides, a.floor).ok() }.map_or_else(|| Where::Cores(a.cores()), Where::Chip);
        #[cfg(feature = "probe")] eprintln!("wind tunnel: {} cells on the {}", a.on.len(), if matches!(on, Where::Chip(_)) { "graphics chip" } else { "cores" }); Lent { asked, on }
    }
    /// Moves it to the cores, as it was after so many steps.
    fn move_over(&mut self, steps: usize, why: &str) -> &mut Tunnel { eprintln!("The wind tunnel left the graphics chip: {why}"); if why != chip::LOST { SPOILT.set(true) } let mut t = self.asked.cores(); if steps > 0 { t.run(steps); } self.on = Where::Cores(t); match &mut self.on { Where::Cores(t) => t, _ => unreachable!() } }
    fn run(&mut self, n: usize) -> [f64; 7] { let (was, why) = match &mut self.on { Where::Cores(t) => return t.run(n), Where::Chip(t) => { let was = t.steps(); match t.run(n) { Ok(r) => return r, Err(e) => (was, e) } } }; self.move_over(was, &why).run(n) }
    fn wind(&mut self, skip: usize) -> Vec<f64> { let (was, why) = match &self.on { Where::Cores(t) => return t.wind(skip), Where::Chip(t) => match t.wind(skip) { Ok(r) => return r, Err(e) => (t.steps(), e) } }; self.move_over(was, &why).wind(skip) }
    fn skin(&mut self) -> Vec<f64> { let (was, why) = match &self.on { Where::Cores(t) => return t.skin(), Where::Chip(t) => match t.skin() { Ok(r) => return r, Err(e) => (t.steps(), e) } }; self.move_over(was, &why).skin() }
}

/// Tunnels somebody is using, by number. A page that goes away takes its shelf with it.
#[derive(Default)] pub struct Shelf { all: RefCell<HashMap<u64, Lent>>, last: Cell<u64> }
impl Shelf {
    const MOST: usize = 60_000_000;
    fn bytes(l: &[f64]) -> V { V::Bytes(l.iter().flat_map(|x| x.to_le_bytes()).collect()) }
    /// `tunnel.new`, `.run`, `.wind`, `.skin` and `.free`. Anything else isn't one of these.
    pub fn lend(&self, what: &str, a: &[V]) -> Option<Result<V, String>> {
        let what = what.strip_prefix("tunnel.")?; let n = |i: usize| a.get(i).map_or(0., |v| v.num()); let id = n(0) as u64; let mut all = self.all.borrow_mut(); let gone = || Err("That wind tunnel has gone.".to_string());
        Some(match what {
            "new" => { let d = [n(0), n(1), n(2)].map(|x| x as usize); let on = a.get(3).map_or(&[][..], |v| v.bytes()); let Some(cells) = d[0].checked_mul(d[1]).and_then(|x| x.checked_mul(d[2])) else { return Some(Err("That's too big.".into())) }; let used: usize = all.values().map(|t| t.asked.on.len()).sum(); let edge = |x: f64| match x as i32 { 1 => Edge::Wrap, 2 => Edge::Road, _ => Edge::Open };
                if fast_cores() == 0 { Err("It has been turned off.".into()) } else if d.contains(&0) || on.len() != cells { Err("The shape doesn't fit the tunnel.".into()) } else if used + cells > Self::MOST || all.len() >= 8 { Err("There's no room for another wind tunnel. Free one first.".into()) } else { self.last.set(self.last.get() + 1); all.insert(self.last.get(), Lent::new(Asked { n: d, on: on.iter().map(|x| *x > 0).collect(), speed: n(4) as f32, thick: n(5) as f32, eddy: n(6) as f32, sides: edge(n(7)), floor: edge(n(8)) })); Ok((self.last.get() as f64).into()) } }
            "run" => all.get_mut(&id).map_or_else(gone, |t| Ok(Self::bytes(&t.run((n(1) as usize).clamp(1, 100_000))))), "wind" => all.get_mut(&id).map_or_else(gone, |t| Ok(Self::bytes(&t.wind(n(1) as usize)))), "skin" => all.get_mut(&id).map_or_else(gone, |t| Ok(Self::bytes(&t.skin()))), "free" => { all.remove(&id); Ok(V::Nil) } _ => return None,
        })
    }
}

#[cfg(test)] mod tests {
    use super::*;
    /// A ball with a slab through it, so that every kind of edge and corner turns up. Off centre, so nothing cancels.
    fn shape(nx: usize, ny: usize, nz: usize) -> Vec<bool> { (0..nx * ny * nz).map(|c| { let (x, y, z) = ((c % nx) as f64 - nx as f64 * 0.31, (c / nx % ny) as f64 - ny as f64 * 0.47, (c / nx / ny) as f64 - nz as f64 * 0.52); let r = ny.min(nz) as f64 * 0.24; x * x + y * y + z * z < r * r || (x.abs() < 1.5 && y > 0.0 && z.abs() < 2.0) }).collect() }
    fn same(a: &[f64], b: &[f64]) -> bool { a.len() == b.len() && a.iter().zip(b).all(|(x, y)| x.to_bits() == y.to_bits() || (*x == 0.0 && *y == 0.0)) }
    #[test] fn gives_what_the_engine_gives_to_the_last_bit() {
        for (nx, ny, nz) in [(37, 22, 21), (24, 16, 9)] { let s = shape(nx, ny, nz); for thick in [2e-5, 5e-3] { for (sides, floor) in [(Edge::Open, Edge::Open), (Edge::Wrap, Edge::Open), (Edge::Wrap, Edge::Wrap), (Edge::Open, Edge::Road)] { for cores in [1, 2, 3, 4] {
            let (mut a, mut b) = (engine::fluid::Tunnel::new(nx, ny, nz, &s, 0.08, thick, 0.12, sides, floor), Tunnel::new(nx, ny, nz, &s, 0.08, thick, 0.12, sides, floor, cores)); let what = format!("{nx}x{ny}x{nz} thick {thick} {sides:?} {floor:?} on {cores}");
            for (k, n) in [1usize, 40, 9].into_iter().enumerate() { let mut f = [0f64; 3]; for _ in 0..n { a.step(); f[0] += a.force.x; f[1] += a.force.y; f[2] += a.force.z; } let r = b.run(n); let m = f.map(|x| x * (1.0 / n as f64)); assert!(same(&r[1..4], &m), "{what}, run {k}: {:?} and {m:?}", &r[1..4]); assert_eq!(r[0] as usize, a.steps); }
            let k = 1.0 / a.speed as f64; let mut w = vec![]; for z in 0..nz { for y in 0..ny { for x in 0..a.nx { let u = a.wind(x, y, z) * k; w.extend([u.x, u.y, u.z]); } } } assert!(same(&b.wind(1), &w), "{what}: the wind"); let skin: Vec<f64> = a.skin().into_iter().flat_map(|(x, y, z, p)| [x as f64, y as f64, z as f64, p]).collect(); assert!(same(&b.skin(), &skin), "{what}: the skin"); assert!(w.iter().any(|x| *x > 0.5) && !skin.is_empty());
        } } } }
    }
    #[test] fn keeps_its_shelf_tidy() { let s = Shelf::default(); let go = |what: &str, a: &[V]| s.lend(what, a).unwrap(); let new = |n: f64, on: usize| go("tunnel.new", &[n.into(), 8f64.into(), 8f64.into(), vec![0u8; on].into(), 0.08.into(), 2e-5.into(), 0.12.into()]); assert!(new(8., 5).is_err()); assert!(new(0., 0).is_err()); assert!(new(1e18, 5).is_err()); let id = new(8., 512).unwrap(); assert!(go("tunnel.run", &[id.clone(), 3f64.into()]).is_ok_and(|v| v.bytes().len() == 56)); go("tunnel.free", std::slice::from_ref(&id)).unwrap(); assert!(go("tunnel.run", &[id, 1f64.into()]).is_err()); assert!(s.lend("read", &[]).is_none()) }
    fn asked() -> Asked { let n = [45, 26, 24]; Asked { n, on: shape(n[0], n[1], n[2]), speed: 0.08, thick: 2e-5, eddy: 0.12, sides: Edge::Open, floor: Edge::Road } }
    #[test] fn moves_to_the_cores_when_the_chip_fails() {
        // Whenever it fails, the answers are then the cores' own to the last bit.
        for breaks in [0, 30, 95] { SPOILT.set(false); let mut l = Lent::new(asked()); let Where::Chip(t) = &mut l.on else { println!("  passed over: there's no graphics chip"); return }; t.breaks = breaks; let mut c = asked().cores(); let (mut a, mut b) = ([0.0; 7], [0.0; 7]); for n in [25, 40, 35] { a = l.run(n); b = c.run(n); } assert!(matches!(l.on, Where::Cores(_)) && SPOILT.get()); assert!(same(&a, &b), "{a:?} {b:?}"); assert!(same(&l.wind(2), &c.wind(2)) && same(&l.skin(), &c.skin())); assert!(matches!(Lent::new(asked()).on, Where::Cores(_)), "the chip is left alone after that"); } SPOILT.set(false);
    }
    #[test] fn gives_the_same_on_either() { SPOILT.set(false); let (mut l, mut c) = (Lent::new(asked()), asked().cores()); if !matches!(l.on, Where::Chip(_)) { println!("  passed over: there's no graphics chip"); return } let (a, b) = (l.run(100), c.run(100)); assert_eq!(a[0], b[0]); for j in 1..7 { assert!((a[j] - b[j]).abs() < 1e-5 * b[4].max(b[1].abs()), "{a:?} {b:?}"); } let (a, b) = (l.wind(3), c.wind(3)); assert!(a.len() == b.len() && a.iter().zip(&b).all(|(x, y)| (x - y).abs() < 1e-4)); }
}
