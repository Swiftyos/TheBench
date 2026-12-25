//! The wind tunnel of `fluid.rs` written out for a graphics chip: the sums as text, and every number the chip needs to start.
//! There's one text. It's written in the browser's language (WGSL), and `Talk::Metal` swaps a few words to make it the Mac's, so the two can't drift apart.
//! A step is: `bounce`, `feel`, `blow` when it's `due`, `collide`, then `clear` over a road. After that `f` and `g` change places. Everything stays on the chip: it even keeps its own count of the steps.
//! The edges need no copying. Where a tunnel wraps, past the end or in the ground, the air is read from the cell it would have been copied from.
use crate::fluid::{faces, mirror, resolved, still, stirred, Around, Edge, EASED, HOP, W};

#[derive(Clone, Copy, PartialEq, Debug)] pub enum Talk { /** For browsers. */ Wgsl, /** For the Mac app. */ Metal }
/// The jobs, in the order of `NAMES`. Each is one entry in the text.
#[derive(Clone, Copy, PartialEq, Debug)] pub enum Job { /** Once, first: still air everywhere. */ Fill, /** Air bounces off the shape, and its push is added up. */ Bounce, /** Writes down the push of this step, and evens it out. */ Feel, /** Works out afresh what blows in round the outside. */ Blow, /** Every cell takes in its neighbours' air and settles it. */ Collide, /** Empties the solid cells. */ Clear, /** Writes the wind and pressure at every cell into `seen`. Clear every solid cell first. */ Look }
pub const NAMES: [&str; 7] = ["fill", "bounce", "feel", "blow", "collide", "clear", "look"];
/// The buffers, by number. `f` is the air now and `g` the air next: swap those two after every step.
pub const BUFFERS: [&str; 7] = ["f", "g", "links", "spots", "part", "notes", "seen"];
/// How many threads are in a group, for every job.
pub const GROUP: usize = 64;
/// How many steps of push are kept before the first is written over. Step `t` is at `notes[1 + t % LOG]`, and `notes[0]` is the evened-out push and the count of steps.
pub const LOG: usize = 4096;
/// Links in one group's share of `bounce`.
const SHARE: usize = GROUP * 16;

/// A tunnel ready to go on a chip. Lists are never empty, since a chip won't take an empty one.
pub struct Chip {
    pub nx: usize, pub ny: usize, pub nz: usize, /** A row and a layer, with the spare cells round the outside. */ pub sx: usize, pub sxy: usize, /** Every cell, spare ones too. */ pub n: usize,
    /** Eight words for each: the cell, the solid cell it would have come from, the hop, nothing, then which way the surface faces as four `f32`. */ pub links: Vec<u32>, pub linked: usize,
    /** Cells round the outside, then the solid ones, from the ground up. */ pub spots: Vec<u32>, pub rim: usize, pub solid: usize, /** Solid cells in the bottom layer. */ pub low: usize,
    /** What `notes` starts with. The rest of it is nought. */ pub start: [f32; 4],
    speed: f32, thick: f32, eddy: f32, slip: f32, sides: Edge, floor: Edge, around: Around,
}
impl Chip {
    /// Takes what `Tunnel::new` takes.
    pub fn new(nx: usize, ny: usize, nz: usize, solid: &[bool], speed: f32, thick: f32, eddy: f32, sides: Edge, floor: Edge) -> Chip {
        let given = nx; let nx = nx.next_multiple_of(4); let (sx, sxy) = (nx + 2, (nx + 2) * (ny + 2)); let mut full = vec![false; nx * ny * nz]; for (k, row) in solid.chunks_exact(given).enumerate() { full[k * nx..k * nx + given].copy_from_slice(row); }
        let at = |p: [i32; 3]| (p[0] + 1) as usize + sx * (p[1] + 1) as usize + sxy * (p[2] + 1) as usize; let around = Around::new([nx, ny, nz], &full, speed, sides, floor);
        let (mut hops, mut near, mut cells, mut low) = (vec![], vec![], vec![], 0);
        for z in 0..nz as i32 { for y in 0..ny as i32 { for x in 0..nx as i32 { let c = [x, y, z]; let is = |p: [i32; 3]| full[p[0] as usize + nx * (p[1] as usize + ny * p[2] as usize)]; if is(c) { cells.push(at(c) as u32); if z == 0 { low += 1; } continue; }
            let was = hops.len(); for i in 1..19 { let h = HOP[i]; let mut p = [x - h[0], y - h[1], z - h[2]]; if sides == Edge::Wrap { p[1] = p[1].rem_euclid(ny as i32); } if floor == Edge::Wrap { p[2] = p[2].rem_euclid(nz as i32); } if p[0] < 0 || p[1] < 0 || p[2] < 0 || p[0] >= nx as i32 || p[1] >= ny as i32 || p[2] >= nz as i32 || !is(p) { continue; } hops.push((at(c), at(p), i, near.len())); } if hops.len() > was { near.push(c); } } } }
        let face = faces([nx, ny, nz], &full, sides, floor, &near); let linked = hops.len(); let mut links: Vec<u32> = hops.iter().flat_map(|&(c, from, i, k)| { let a = face[k].map(f32::to_bits); [c as u32, from as u32, i as u32, 0, a[0], a[1], a[2], 0] }).collect(); if links.is_empty() { links = vec![0; 8]; }
        let mut spots = vec![]; for z in 0..nz + 2 { for y in 0..ny + 2 { for x in 0..nx + 1 { if x == 0 || (sides != Edge::Wrap && (y == 0 || y == ny + 1)) || (floor != Edge::Wrap && (z == 0 || z == nz + 1)) { spots.push((x + sx * y + sxy * z) as u32); } } } }
        let (rim, solid) = (spots.len(), cells.len()); spots.append(&mut cells); let slow = around.numbers().slow; Chip { nx, ny, nz, sx, sxy, n: sxy * (nz + 2), links, linked, spots, rim, solid, low, start: [slow.x as f32, slow.y as f32, slow.z as f32, 0.0], speed, thick, eddy, slip: around.slides(thick), sides, floor, around }
    }
    /// How many bytes each buffer takes, in the order of `BUFFERS`. The two of air are the biggest.
    pub fn bytes(&self) -> [usize; 7] { let air = self.n * 19 * 4; [air, air, self.links.len() * 4, self.spots.len() * 4, self.linked.div_ceil(SHARE).max(1) * 16, (1 + LOG) * 16, self.nx * self.ny * self.nz * 16] }
    /// How many groups of threads a job takes, along x, y and z. `Clear` is for the bottom layer only, which is all a step needs. See `clear_all`.
    pub fn groups(&self, job: Job) -> [usize; 3] { let line = |n: usize| [n.div_ceil(GROUP), 1, 1]; match job { Job::Fill => [self.sx.div_ceil(GROUP), self.ny + 2, self.nz + 2], Job::Bounce => [self.linked.div_ceil(SHARE), 1, 1], Job::Feel => [1, 1, 1], Job::Blow => line(self.rim), Job::Clear => line(self.low), Job::Collide | Job::Look => [self.nx.div_ceil(GROUP), self.ny, self.nz] } }
    /// Groups for emptying every solid cell, which goes just before `Look`.
    pub fn clear_all(&self) -> [usize; 3] { [self.solid.div_ceil(GROUP), 1, 1] }
    /// Whether what blows in is worked out afresh at this step, counted from nought.
    pub fn due(&self, step: usize) -> bool { step % 16 == 0 && self.solid > 0 }
    /// Whether solid cells must be emptied after every step. A road is a mirror, and it reads them.
    pub fn clears(&self) -> bool { self.floor == Edge::Road && self.low > 0 }

    /// The whole program, for this tunnel only: its sizes and constants are written into it.
    pub fn text(&self, talk: Talk) -> String {
        let a = self.around.numbers(); let sure = resolved(self.thick, self.speed); let eddy = stirred(self.thick, self.speed, self.eddy); let wraps = (self.sides == Edge::Wrap, self.floor == Edge::Wrap); let flat = wraps.0 || wraps.1;
        let mut t = String::new(); if talk == Talk::Metal { t += "#include <metal_stdlib>\nusing namespace metal;\n"; }
        for (k, v) in [("NX", self.nx), ("NY", self.ny), ("NZ", self.nz), ("SX", self.sx), ("SXY", self.sxy), ("N", self.n), ("LINKS", self.linked), ("RIM", self.rim), ("SPOTS", self.rim + self.solid), ("MANY", self.linked.div_ceil(SHARE)), ("LOG", LOG), ("IMAGES", if self.solid == 0 || (wraps.0 && wraps.1) { 0 } else if self.floor == Edge::Road { 2 } else { 1 })] { t += &constant(talk, k, "u32", &format!("{v}u")); }
        for (k, v) in [("WRAPY", wraps.0), ("WRAPZ", wraps.1), ("ROAD", self.floor == Edge::Road), ("FLAT", flat)] { t += &constant(talk, k, "bool", if v { "true" } else { "false" }); }
        for (k, v) in [("SPEED", self.speed as f64), ("EASED", EASED[3] as f64), ("SLIP", self.slip as f64), ("TAU0", (3.0 * self.thick + 0.5) as f64), ("C18", (18.0 * std::f32::consts::SQRT_2 * eddy * eddy) as f64), ("SURE", sure as f64), ("DEEP", a.deep), ("BULK", a.bulk), ("MIDX", a.mid.x), ("MIDY", a.mid.y), ("MIDZ", a.mid.z), ("RATE", if a.bulk > 0.0 { (self.speed as f64 / a.wide / 5.0).min(1.0) } else { 0.0 }), ("PI", std::f64::consts::PI)] { t += &constant(talk, k, "f32", &number(v)); }
        let hops = HOP.map(|h| format!("vec3f({}.0, {}.0, {}.0)", h[0], h[1], h[2])).join(", "); let (weights, rest) = (W.map(|w| number(w as f64)).join(", "), still(self.speed).map(|v| number(v as f64)).join(", "));
        for (k, kind, v) in [("H", "vec3f", hops), ("W", "f32", weights), ("REST", "f32", rest)] { t += &match talk { Talk::Wgsl => format!("const {k} = array<{kind}, 19>({v});\n"), Talk::Metal => format!("constant {} {k}[19] = {{{}}};\n", said(kind), said(&v)) }; }
        t += match talk { Talk::Wgsl => HEAD, Talk::Metal => "struct Link { uint c; uint to; uint i; uint none; float4 face; };\n" };
        for (name, body) in [("fill", FILL.to_string()), ("bounce", BOUNCE.into()), ("feel", FEEL.into()), ("blow", BLOW.into()), ("collide", collide()), ("clear", CLEAR.into()), ("look", LOOK.into())] { t += &job(talk, name, &body); } t
    }
}
/// A number a chip reads back as the same `f32`. Ones too small for a chip to hold are nought.
fn number(v: f64) -> String { let v = if (v as f32).is_normal() { v as f32 } else { 0.0 }; let s = format!("{v:?}"); if s.starts_with('-') { format!("({s})") } else { s } }
fn constant(talk: Talk, name: &str, kind: &str, v: &str) -> String { match talk { Talk::Wgsl => format!("const {name}: {kind} = {v};\n"), Talk::Metal => format!("constant {} {name} = {v};\n", said(kind)) } }
/// The few words that differ between the two languages.
fn said(t: &str) -> String { let mut t = t.to_string(); for (a, b) in [("workgroupBarrier()", "threadgroup_barrier(mem_flags::mem_threadgroup)"), ("let ", "const auto "), ("var ", "auto "), ("vec3f", "float3"), ("vec4f", "float4"), ("f32", "float"), ("u32", "uint")] { t = t.replace(a, b); } t }
/// Wraps a job's sums in what its language wants round them.
fn job(talk: Talk, name: &str, body: &str) -> String {
    match talk {
        Talk::Wgsl => format!("@compute @workgroup_size({GROUP}) fn {name}(@builtin(global_invocation_id) id: vec3u, @builtin(workgroup_id) team: vec3u, @builtin(local_invocation_index) me: u32) {{{body}}}\n"),
        Talk::Metal => format!("kernel void {name}(device float* f [[buffer(0)]], device float* g [[buffer(1)]], device const Link* links [[buffer(2)]], device const uint* spots [[buffer(3)]], device float4* part [[buffer(4)]], device float4* notes [[buffer(5)]], device float4* seen [[buffer(6)]], uint3 id [[thread_position_in_grid]], uint3 team [[threadgroup_position_in_grid]], uint me [[thread_index_in_threadgroup]]) {{{}{}}}\n", if name == "bounce" { "\nthreadgroup float3 ours[64];" } else { "" }, said(body)),
    }
}
const HEAD: &str = "struct Link { c: u32, to: u32, i: u32, none: u32, face: vec4f };
@group(0) @binding(0) var<storage, read_write> f: array<f32>;
@group(0) @binding(1) var<storage, read_write> g: array<f32>;
@group(0) @binding(2) var<storage, read> links: array<Link>;
@group(0) @binding(3) var<storage, read> spots: array<u32>;
@group(0) @binding(4) var<storage, read_write> part: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> notes: array<vec4f>;
@group(0) @binding(6) var<storage, read_write> seen: array<vec4f>;
var<workgroup> ours: array<vec3f, 64>;
";
const FILL: &str = "
if (id.x >= SX) { return; }
let c = id.x + SX * id.y + SXY * id.z;
for (var i = 0u; i < 19u; i++) { f[i * N + c] = REST[i]; g[i * N + c] = REST[i]; }
";
/// The same as `slid`, `shove` and `bump` in `fluid.rs`.
const BOUNCE: &str = "
var push = vec3f(0.0);
for (var k = 0u; k < 16u; k++) {
  let q = (team.x * 64u + me) * 16u + k;
  if (q >= LINKS) { break; }
  let c = links[q].c;
  let i = links[q].i;
  let face = links[q].face.xyz;
  var slide = vec3f(0.0);
  if (SLIP > 0.0 && dot(face, face) > 0.0) {
    for (var j = 1u; j < 19u; j++) { slide += f[j * N + c] * H[j]; }
    slide = SLIP * (slide - dot(slide, face) * face);
  }
  let v = f[select(i - 1u, i + 1u, (i & 1u) == 1u) * N + c];
  let more = 6.0 * W[i] * dot(slide, H[i]);
  f[i * N + links[q].to] = v + more;
  push -= (2.0 * v + more) * H[i];
}
ours[me] = push;
workgroupBarrier();
if (me == 0u) {
  var all = vec3f(0.0);
  for (var k = 0u; k < 64u; k++) { all += ours[k]; }
  part[team.x] = vec4f(all, 0.0);
}
";
const FEEL: &str = "
if (id.x > 0u) { return; }
var push = vec3f(0.0);
for (var k = 0u; k < MANY; k++) { push += part[k].xyz; }
let slow = notes[0].xyz;
let count = notes[0].w;
notes[1u + u32(count) % LOG] = vec4f(push, 0.0);
notes[0] = vec4f(slow + (push - slow) * RATE, count + 1.0);
";
/// The same as `Around::blows` and `far` in `fluid.rs`. Over a road there's a second shape below it, upside down.
const BLOW: &str = "
if (id.x >= RIM) { return; }
let c = spots[id.x];
let p = vec3f(f32(c % SX) - 1.0, f32((c % SXY) / SX) - 1.0, f32(c / SXY) - 1.0);
let slow = notes[0].xyz;
var d = vec3f(0.0);
for (var k = 0u; k < IMAGES; k++) {
  let under = k == 1u;
  let push = vec3f(slow.x, slow.y, select(slow.z, -slow.z, under));
  let a = p - vec3f(MIDX, MIDY, select(MIDZ, -1.0 - MIDZ, under));
  if (FLAT) {
    let h = select(a.z, a.y, WRAPZ);
    let lift = select(push.z, push.y, WRAPZ);
    let r2 = max(a.x * a.x + h * h, 1.0);
    let m = push.x / DEEP / SPEED / (2.0 * PI);
    let twice = SPEED * 2.0 * BULK / DEEP / (2.0 * PI);
    let spin = lift / DEEP / SPEED / (2.0 * PI);
    let along = m * a.x / r2 - twice * (a.x * a.x - h * h) / (r2 * r2) + spin * h / r2;
    let over = m * h / r2 - twice * 2.0 * a.x * h / (r2 * r2) - spin * a.x / r2;
    d += vec3f(along, select(0.0, over, WRAPZ), select(over, 0.0, WRAPZ));
  } else {
    let r = max(length(a), 1.0);
    let r3 = r * r * r;
    let twice = SPEED * 1.5 * BULK / (4.0 * PI);
    d += a * (push.x / SPEED / (4.0 * PI) / r3 - 3.0 * twice * a.x / (r3 * r * r));
    d.x += twice / r3;
    let s = max(a.y * a.y + a.z * a.z, 1.0);
    let near = (1.0 + a.x / r) / s;
    let bend = -2.0 * (1.0 + a.x / r) / (s * s) - a.x / (r3 * s);
    let l = (push.y * a.y + push.z * a.z) / SPEED / (4.0 * PI);
    d += vec3f(l / r3, l * a.y * bend + push.y / SPEED / (4.0 * PI) * near, l * a.z * bend + push.z / SPEED / (4.0 * PI) * near);
  }
}
d = d * (0.5 * SPEED / max(length(d), 0.5 * SPEED));
let u = vec3f(SPEED + d.x, d.y, d.z);
let base = -3.0 * SPEED * d.x - 1.5 * dot(u, u);
for (var i = 0u; i < 19u; i++) {
  let cu = dot(H[i], u);
  let v = W[i] * (base + 3.0 * cu + 4.5 * cu * cu);
  f[i * N + c] = v;
  g[i * N + c] = v;
}
";
const CLEAR: &str = "
if (RIM + id.x >= SPOTS) { return; }
let c = spots[RIM + id.x];
for (var i = 0u; i < 19u; i++) { f[i * N + c] = 0.0; g[i * N + c] = 0.0; }
";
/// Wind as a share of the wind far off, then the pressure as `Tunnel::push` gives it.
const LOOK: &str = "
if (id.x >= NX) { return; }
let c = id.x + 1u + SX * (id.y + 1u) + SXY * (id.z + 1u);
var u = vec3f(0.0);
var r = f[c];
for (var i = 1u; i < 19u; i++) { let v = f[i * N + c]; u += v * H[i]; r += v; }
seen[id.x + NX * (id.y + NY * id.z)] = vec4f(u / SPEED, r / 1.5 / (SPEED * SPEED));
";
/// The same as the middle of `Tunnel::step`, one cell at a time. The hops that come in are picked by where the cell sits.
fn collide() -> String {
    let mut t = String::from("
if (id.x >= NX) { return; }
let x = id.x + 1u;
let xl = id.x;
let xr = min(x + 1u, NX);
let y = SX * (id.y + 1u);
let yl = select(y - SX, SX * NY, WRAPY && id.y == 0u);
let yr = select(y + SX, SX, WRAPY && id.y == NY - 1u);
let z = SXY * (id.z + 1u);
let zl = select(z - SXY, SXY * NZ, WRAPZ && id.z == 0u);
let zr = select(z + SXY, SXY, WRAPZ && id.z == NZ - 1u);
let low = ROAD && id.z == 0u;
"); let side = |h: i32, l: &str| match h { 1 => format!("{l}l"), -1 => format!("{l}r"), _ => l.to_string() };
    for (i, h) in HOP.iter().enumerate() { let from = format!("{} + {}", side(h[0], "x"), side(h[1], "y")); t += &if h[2] == 1 { format!("let q{i} = f[{from} + select({i}u * N + zl, {}u * N + z, low)];\n", mirror(i)) } else { format!("let q{i} = f[{from} + {i}u * N + {}];\n", side(h[2], "z")) }; }
    let pairs = [(1, "ux", 18), (3, "uy", 18), (5, "uz", 18), (7, "(ux + uy)", 36), (9, "(ux - uy)", 36), (11, "(ux + uz)", 36), (13, "(ux - uz)", 36), (15, "(uy + uz)", 36), (17, "(uy - uz)", 36)];
    for (i, _, _) in pairs { t += &format!("let s{i} = q{i} + q{};\nlet m{i} = q{i} - q{};\n", i + 1, i + 1); }
    t += "let all = q0 + s1 + s3 + s5 + s7 + s9 + s11 + s13 + s15 + s17;
let dr = select(all, all * EASED, id.x == NX - 1u);
let ux = m1 + m7 + m9 + m11 + m13;
let uy = m3 + m7 - m9 + m15 + m17;
let uz = m5 + m11 - m13 + m15 - m17;
let base = dr - 1.5 * (ux * ux + uy * uy + uz * uz);
";
    for (i, cu, w) in pairs { t += &format!("let e{i} = (base + 4.5 * {cu} * {cu}) / {w}.0;\nlet o{i} = {cu} / {}.0;\nlet n{i} = s{i} - 2.0 * e{i};\n", w / 3); }
    t += "let xy = n7 - n9;
let xz = n11 - n13;
let yz = n15 - n17;
let sx = n1 + n7 + n9 + n11 + n13;
let sy = n3 + n7 + n9 + n15 + n17;
let sz = n5 + n11 + n13 + n15 + n17;
let third = (sx + sy + sz) / 3.0;
let xx = sx - third;
let yy = sy - third;
let zz = sz - third;
let t1 = 0.5 * xx;
let t3 = 0.5 * yy;
let t5 = 0.5 * zz;
let t7 = 0.25 * (xx + yy + 2.0 * xy);
let t9 = 0.25 * (xx + yy - 2.0 * xy);
let t11 = 0.25 * (xx + zz + 2.0 * xz);
let t13 = 0.25 * (xx + zz - 2.0 * xz);
let t15 = 0.25 * (yy + zz + 2.0 * yz);
let t17 = 0.25 * (yy + zz - 2.0 * yz);
let mag = sqrt(xx * xx + yy * yy + zz * zz + 2.0 * (xy * xy + xz * xz + yz * yz));
let tau = 0.5 * (TAU0 + sqrt(TAU0 * TAU0 + C18 * mag));
let keep = 1.0 - 1.0 / tau;
let on = SURE / (0.5 + 0.1875 / (tau - 0.5)) + 1.0 - SURE;
let c = x + y + z;
g[c] = base / 3.0;
";
    for (i, _, _) in pairs { t += &format!("let a{i} = e{i} + 0.5 * keep * t{i};\nlet b{i} = 0.5 * m{i} - 0.5 * on * (m{i} - 2.0 * o{i});\ng[{i}u * N + c] = a{i} + b{i};\ng[{}u * N + c] = a{i} - b{i};\n", i + 1); } t
}

// ---- the page's side ----
/// A tunnel and its text, held for the page while it copies them to the chip.
pub struct Held { chip: Chip, text: String }
#[no_mangle] pub extern "C" fn chip_new(nx: usize, ny: usize, nz: usize, shape: *const u8, speed: f64, thick: f64, eddy: f64, sides: i32, floor: i32) -> *mut Held { let s: Vec<bool> = crate::abi::raw(shape, nx * ny * nz).iter().map(|x| *x > 0).collect(); let e = |k: i32| match k { 1 => Edge::Wrap, 2 => Edge::Road, _ => Edge::Open }; let chip = Chip::new(nx, ny, nz, &s, speed as f32, thick as f32, eddy as f32, e(sides), e(floor)); let text = chip.text(Talk::Wgsl); crate::abi::own(Held { chip, text }) }
#[no_mangle] pub extern "C" fn chip_free(h: *mut Held) { unsafe { drop(Box::from_raw(h)) } }
/// The numbers the page needs: the bytes of each buffer, the groups of each job, the groups that clear everything, then how long the text is, the log, whether anything is in the wind, and whether a step ends with a clear.
#[no_mangle] pub extern "C" fn chip_numbers(h: &Held) -> usize { let c = &h.chip; let mut o: Vec<f64> = c.bytes().iter().map(|v| *v as f64).collect(); for j in [Job::Fill, Job::Bounce, Job::Feel, Job::Blow, Job::Collide, Job::Clear, Job::Look] { o.extend(c.groups(j).map(|v| v as f64)); } o.extend(c.clear_all().map(|v| v as f64)); o.extend([h.text.len() as f64, LOG as f64, (c.solid > 0) as u8 as f64, c.clears() as u8 as f64]); crate::abi::give(o) }
/// Where the links, the spots, the start of the notes and the text are.
#[no_mangle] pub extern "C" fn chip_at(h: &Held, what: i32) -> *const u8 { match what { 0 => h.chip.links.as_ptr() as *const u8, 1 => h.chip.spots.as_ptr() as *const u8, 2 => h.chip.start.as_ptr() as *const u8, _ => h.text.as_ptr() } }
