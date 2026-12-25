//! Everything unsafe in the app is in this one file: the Objective-C runtime, AppKit, WebKit, Metal, JavaScriptCore and a few calls to the C library. Nothing here decides anything.
//! What it offers is safe to call. Handles hold bare pointers, so the compiler won't let them leave the thread they were made on, and what comes back is plain Rust.
use std::{cell::RefCell, collections::HashSet, ffi::{c_char, c_int, c_void, CStr, CString}, os::fd::RawFd, panic::{catch_unwind, AssertUnwindSafe}, path::{Path, PathBuf}, ptr::{null, null_mut}, rc::Rc};

#[cfg(not(all(target_os = "macos", target_arch = "aarch64")))]
compile_error!("This is written for Apple silicon. An Intel Mac hands back rectangles another way (objc_msgSend_stret), and nobody has tried it.");

type P = *mut c_void;

// ---- the C library ----
#[repr(C)] struct PollFd { fd: c_int, events: i16, revents: i16 }
#[repr(C)] struct Tm { n: [c_int; 9], away: i64, zone: P }
extern "C" {
    fn poll(fds: *mut PollFd, n: u32, ms: c_int) -> c_int; fn localtime_r(t: *const i64, out: *mut Tm) -> P; fn getpeereid(fd: c_int, uid: *mut u32, gid: *mut u32) -> c_int; fn getuid() -> u32; fn arc4random_buf(at: *mut c_void, n: usize); fn pthread_main_np() -> c_int; fn pthread_set_qos_class_self_np(class: u32, relative: c_int) -> c_int; fn getrlimit(what: c_int, l: *mut [u64; 2]) -> c_int; fn setrlimit(what: c_int, l: *const [u64; 2]) -> c_int; fn sysctlbyname(name: *const c_char, out: *mut c_void, n: *mut usize, new: *const c_void, m: usize) -> c_int; fn kill(pid: c_int, sign: c_int) -> c_int; fn proc_pidpath(pid: c_int, out: *mut c_void, n: u32) -> c_int;
    fn CC_SHA256(d: *const c_void, n: u32, out: *mut u8) -> *mut u8; fn CCHmac(kind: u32, key: *const c_void, kn: usize, d: *const c_void, n: usize, out: *mut c_void);
}
/// What a socket is being watched for, and afterwards what happened to it.
#[derive(Clone, Copy)] pub struct Watch { pub fd: RawFd, pub read: bool, pub write: bool, /** The other side has gone altogether. */ pub gone: bool }
/// Sleeps until something happens to one of these, or the time is up. A socket that broke counts as readable, so that reading it says why.
pub fn wait(all: &mut [Watch], ms: i32) { let mut l: Vec<PollFd> = all.iter().map(|w| PollFd { fd: w.fd, events: if w.read { 1 } else { 0 } | if w.write { 4 } else { 0 }, revents: 0 }).collect(); let n = unsafe { poll(l.as_mut_ptr(), l.len() as u32, ms) }; for (w, p) in all.iter_mut().zip(&l) { let hit = if n > 0 { p.revents } else { 0 }; w.gone = hit & (8 | 16 | 32) != 0; w.read = w.gone || hit & 1 != 0; w.write = hit & 4 != 0; } }
/// The day and time where the person is, such as 2026-05-01 09:30:00.
pub fn clock() -> String { let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64); let mut d = Tm { n: [0; 9], away: 0, zone: null_mut() }; unsafe { localtime_r(&t, &mut d) }; let n = d.n; format!("{}-{:02}-{:02} {:02}:{:02}:{:02}", n[5] + 1900, n[4] + 1, n[3], n[2], n[1], n[0]) }
/// The person on the other end of a local socket.
pub fn peer(fd: RawFd) -> Option<u32> { let (mut u, mut g) = (0, 0); (unsafe { getpeereid(fd, &mut u, &mut g) } == 0).then_some(u) }
pub fn me() -> u32 { unsafe { getuid() } }
/// How many fast cores to share a big sum between. The slow ones would only keep the rest waiting. BENCH_CORES says otherwise, and with 0 the sum is left to WebAssembly.
pub fn fast_cores() -> usize { if let Some(n) = std::env::var("BENCH_CORES").ok().and_then(|n| n.parse().ok()) { return n } let (mut n, mut k) = (0u32, 4usize); if unsafe { sysctlbyname(c"hw.perflevel0.physicalcpu".as_ptr(), &mut n as *mut u32 as P, &mut k, null(), 0) } != 0 || n == 0 { n = 4 } (n as usize).min(8) }
/// How much memory this Mac has, in bytes.
pub fn memory() -> u64 { let (mut n, mut k) = (0u64, 8usize); if unsafe { sysctlbyname(c"hw.memsize".as_ptr(), &mut n as *mut u64 as P, &mut k, null(), 0) } != 0 { n = 0 } n }
/// Where the program with this number is. Nothing if it has gone, or belongs to somebody else.
pub fn program(pid: u32) -> Option<PathBuf> { let mut b = vec![0u8; 4096]; let n = unsafe { proc_pidpath(pid as c_int, b.as_mut_ptr() as P, b.len() as u32) }; if n <= 0 { return None } b.truncate(n as usize); String::from_utf8(b).ok().map(PathBuf::from) }
/// Ends a program and everything it started, at once. It has to be the first of a group of its own.
pub fn end(pid: u32) { if pid > 1 { unsafe { kill(-(pid as c_int), 9); } } }
/// An app may only have 256 files and sockets open unless it asks for more, and 200 of them could be visitors.
pub fn more_files() { unsafe { let mut l = [0u64; 2]; if getrlimit(8, &mut l) == 0 && l[0] < 2048 { l[0] = l[1].min(2048); setrlimit(8, &l); } } }
pub fn random(n: usize) -> Vec<u8> { let mut b = vec![0u8; n]; unsafe { arc4random_buf(b.as_mut_ptr() as P, n) }; b }
pub fn sha256(d: &[u8]) -> Vec<u8> { let mut out = vec![0u8; 32]; unsafe { CC_SHA256(d.as_ptr() as P, d.len() as u32, out.as_mut_ptr()) }; out }
pub fn hmac(key: &[u8], d: &[u8]) -> Vec<u8> { let mut out = vec![0u8; 32]; unsafe { CCHmac(2, key.as_ptr() as P, key.len(), d.as_ptr() as P, d.len(), out.as_mut_ptr() as P) }; out }
/// How many seconds of work this program's cores have done, all together.
#[cfg(test)] pub fn worked() -> f64 { extern "C" { fn clock() -> u64; } unsafe { clock() as f64 / 1e6 } }
/// Tells the system that somebody is waiting for this thread, so it isn't put on a slow core.
pub fn hurry() { unsafe { pthread_set_qos_class_self_np(0x19, 0); } }

// ---- the chip ----
/// Four numbers worked on at once. The compiler won't reliably do this by itself with something as long as a wind tunnel's step.
pub mod four {
    use std::{arch::aarch64::*, ops::{Add, Div, Mul, Sub}};
    #[derive(Clone, Copy)] pub struct L(float32x4_t);
    impl L { #[inline(always)] pub fn all(x: f32) -> L { L(unsafe { vdupq_n_f32(x) }) } #[inline(always)] pub fn get(from: &[f32; 4]) -> L { L(unsafe { vld1q_f32(from.as_ptr()) }) } #[inline(always)] pub fn put(self, to: &mut [f32; 4]) { unsafe { vst1q_f32(to.as_mut_ptr(), self.0) } } #[inline(always)] pub fn root(self) -> L { L(unsafe { vsqrtq_f32(self.0) }) } }
    macro_rules! op { ($t:ident, $f:ident, $o:ident) => { impl $t for L { type Output = L; #[inline(always)] fn $f(self, b: L) -> L { L(unsafe { $o(self.0, b.0) }) } } } }
    op!(Add, add, vaddq_f32); op!(Sub, sub, vsubq_f32); op!(Mul, mul, vmulq_f32); op!(Div, div, vdivq_f32);
}

// ---- JavaScriptCore ----
#[link(name = "JavaScriptCore", kind = "framework")] extern "C" {
    fn JSGlobalContextCreate(class: P) -> P; fn JSGlobalContextRelease(c: P); fn JSContextGetGlobalObject(c: P) -> P; fn JSStringCreateWithCharacters(p: *const u16, n: usize) -> P; fn JSStringGetLength(s: P) -> usize; fn JSStringGetCharactersPtr(s: P) -> *const u16; fn JSStringRelease(s: P);
    fn JSEvaluateScript(c: P, s: P, this: P, url: P, line: c_int, e: *mut P) -> P; fn JSObjectMakeFunctionWithCallback(c: P, name: P, f: extern "C" fn(P, P, P, usize, *const P, *mut P) -> P) -> P; fn JSObjectCallAsFunction(c: P, f: P, this: P, n: usize, a: *const P, e: *mut P) -> P; fn JSObjectGetProperty(c: P, o: P, name: P, e: *mut P) -> P; fn JSObjectSetProperty(c: P, o: P, name: P, v: P, how: u32, e: *mut P); fn JSObjectMakeError(c: P, n: usize, a: *const P, e: *mut P) -> P;
    fn JSValueGetType(c: P, v: P) -> c_int; fn JSValueToBoolean(c: P, v: P) -> bool; fn JSValueToNumber(c: P, v: P, e: *mut P) -> f64; fn JSValueToStringCopy(c: P, v: P, e: *mut P) -> P; fn JSValueMakeUndefined(c: P) -> P; fn JSValueMakeBoolean(c: P, b: bool) -> P; fn JSValueMakeNumber(c: P, n: f64) -> P; fn JSValueMakeString(c: P, s: P) -> P;
    fn JSValueGetTypedArrayType(c: P, v: P, e: *mut P) -> c_int; fn JSObjectMakeTypedArray(c: P, kind: c_int, n: usize, e: *mut P) -> P; fn JSObjectGetTypedArrayBytesPtr(c: P, o: P, e: *mut P) -> P; fn JSObjectGetTypedArrayByteOffset(c: P, o: P, e: *mut P) -> usize; fn JSObjectGetTypedArrayByteLength(c: P, o: P, e: *mut P) -> usize;
}
/// Something passed to or from JavaScript. Anything else that's handed over arrives as its text.
#[derive(Clone, Debug, PartialEq)] pub enum V { Nil, Yes(bool), Num(f64), Text(String), Bytes(Vec<u8>) }
impl V { pub fn text(&self) -> &str { if let V::Text(t) = self { t } else { "" } } pub fn num(&self) -> f64 { if let V::Num(n) = self { *n } else { 0. } } pub fn yes(&self) -> bool { matches!(self, V::Yes(true)) } pub fn bytes(&self) -> &[u8] { if let V::Bytes(b) = self { b } else { &[] } } }
impl From<&str> for V { fn from(t: &str) -> V { V::Text(t.into()) } } impl From<String> for V { fn from(t: String) -> V { V::Text(t) } } impl From<f64> for V { fn from(n: f64) -> V { V::Num(n) } } impl From<bool> for V { fn from(b: bool) -> V { V::Yes(b) } } impl From<Vec<u8>> for V { fn from(b: Vec<u8>) -> V { V::Bytes(b) } } impl From<()> for V { fn from(_: ()) -> V { V::Nil } }
type Native = Rc<dyn Fn(&str, &[V]) -> Result<V, String>>;
thread_local! { static NATIVE: RefCell<Option<Native>> = const { RefCell::new(None) }; }
unsafe fn js_str(t: &str) -> P { let u: Vec<u16> = t.encode_utf16().collect(); JSStringCreateWithCharacters(u.as_ptr(), u.len()) }
unsafe fn js_take(s: P) -> String { if s.is_null() { return String::new(); } let (p, n) = (JSStringGetCharactersPtr(s), JSStringGetLength(s)); let t = if n == 0 { String::new() } else { String::from_utf16_lossy(std::slice::from_raw_parts(p, n)) }; JSStringRelease(s); t }
unsafe fn js_in(c: P, v: P) -> V { match JSValueGetType(c, v) { 0 | 1 => V::Nil, 2 => V::Yes(JSValueToBoolean(c, v)), 3 => V::Num(JSValueToNumber(c, v, null_mut())), 5 if (0..=8).contains(&JSValueGetTypedArrayType(c, v, null_mut())) => { let (p, off, n) = (JSObjectGetTypedArrayBytesPtr(c, v, null_mut()) as *const u8, JSObjectGetTypedArrayByteOffset(c, v, null_mut()), JSObjectGetTypedArrayByteLength(c, v, null_mut())); V::Bytes(if p.is_null() || n == 0 { vec![] } else { std::slice::from_raw_parts(p.add(off), n).to_vec() }) } _ => V::Text(js_take(JSValueToStringCopy(c, v, null_mut()))) } }
unsafe fn js_out(c: P, v: &V) -> P { match v { V::Nil => JSValueMakeUndefined(c), V::Yes(b) => JSValueMakeBoolean(c, *b), V::Num(n) => JSValueMakeNumber(c, *n), V::Text(t) => { let s = js_str(t); let v = JSValueMakeString(c, s); JSStringRelease(s); v } V::Bytes(b) => { let o = JSObjectMakeTypedArray(c, 3, b.len(), null_mut()); let p = JSObjectGetTypedArrayBytesPtr(c, o, null_mut()) as *mut u8; if !p.is_null() && !b.is_empty() { std::ptr::copy_nonoverlapping(b.as_ptr(), p, b.len()); } o } } }
extern "C" fn js_native(c: P, _: P, _: P, n: usize, a: *const P, e: *mut P) -> P { unsafe {
    let mut args: Vec<V> = (0..n).map(|i| js_in(c, *a.add(i))).collect(); let what = if args.is_empty() { String::new() } else { args.remove(0).text().to_string() }; let f = NATIVE.with(|f| f.borrow().clone());
    let said = catch_unwind(AssertUnwindSafe(|| f.map_or(Err("Nothing answers here.".into()), |f| f(&what, &args)))).unwrap_or_else(|_| Err(format!("{what} broke.")));
    match said { Ok(v) => js_out(c, &v), Err(why) => { let w = js_out(c, &V::Text(why)); *e = JSObjectMakeError(c, 1, &w, null_mut()); JSValueMakeUndefined(c) } }
} }
/// A JavaScript engine with nothing in it but the language and one function, `native(what, ...rest)`. One to a thread.
pub struct Js(P);
impl Js {
    pub fn new(native: impl Fn(&str, &[V]) -> Result<V, String> + 'static) -> Js { NATIVE.with(|f| *f.borrow_mut() = Some(Rc::new(native))); unsafe { let c = JSGlobalContextCreate(null_mut()); let name = js_str("native"); JSObjectSetProperty(c, JSContextGetGlobalObject(c), name, JSObjectMakeFunctionWithCallback(c, name, js_native), 0, null_mut()); JSStringRelease(name); Js(c) } }
    unsafe fn told(&self, v: P, e: P) -> Result<V, String> { if e.is_null() { return Ok(js_in(self.0, v)); } let why = js_take(JSValueToStringCopy(self.0, e, null_mut())); let mut at = String::new(); if JSValueGetType(self.0, e) == 5 { let k = js_str("stack"); at = js_take(JSValueToStringCopy(self.0, JSObjectGetProperty(self.0, e, k, null_mut()), null_mut())); JSStringRelease(k); } Err(format!("{why}\n{at}")) }
    pub fn read(&self, code: &str, name: &str) -> Result<V, String> { unsafe { let (s, n, mut e) = (js_str(code), js_str(name), null_mut()); let v = JSEvaluateScript(self.0, s, null_mut(), n, 1, &mut e); JSStringRelease(s); JSStringRelease(n); self.told(v, e) } }
    /// Calls one of the page-wide functions the script made. Promises that can move on do so before this returns.
    pub fn call(&self, name: &str, args: &[V]) -> Result<V, String> { unsafe { let (k, mut e) = (js_str(name), null_mut()); let f = JSObjectGetProperty(self.0, JSContextGetGlobalObject(self.0), k, null_mut()); JSStringRelease(k); if JSValueGetType(self.0, f) != 5 { return Err(format!("There's no {name} in there.")); } let mut a = [null_mut(); 8]; /* On the stack, where the engine's garbage collector can see them. */ assert!(args.len() <= a.len()); for (to, v) in a.iter_mut().zip(args) { *to = js_out(self.0, v); } let v = JSObjectCallAsFunction(self.0, f, null_mut(), args.len(), a.as_ptr(), &mut e); self.told(v, e) } }
}
impl Drop for Js { fn drop(&mut self) { unsafe { JSGlobalContextRelease(self.0) } NATIVE.with(|f| f.borrow_mut().take()); } }

// ---- Objective-C ----
#[link(name = "objc")] extern "C" { fn objc_getClass(n: *const c_char) -> P; fn sel_registerName(n: *const c_char) -> P; fn objc_msgSend(); fn objc_retain(o: P) -> P; fn objc_release(o: P); fn objc_autoreleasePoolPush() -> P; fn objc_autoreleasePoolPop(p: P); fn objc_allocateClassPair(s: P, n: *const c_char, x: usize) -> P; fn objc_registerClassPair(c: P); fn class_addMethod(c: P, s: P, f: *const c_void, t: *const c_char) -> bool; }
#[link(name = "AppKit", kind = "framework")] extern "C" {} #[link(name = "WebKit", kind = "framework")] extern "C" {} #[link(name = "ServiceManagement", kind = "framework")] extern "C" {}
extern "C" { static _dispatch_main_q: c_void; fn dispatch_async_f(q: *const c_void, c: P, f: extern "C" fn(P)); fn dispatch_after_f(w: u64, q: *const c_void, c: P, f: extern "C" fn(P)); fn dispatch_time(w: u64, d: i64) -> u64; static _NSConcreteStackBlock: [P; 32]; fn _Block_copy(b: P) -> P; fn _Block_release(b: P); }
fn class(n: &str) -> P { let n = CString::new(n).unwrap_or_default(); unsafe { objc_getClass(n.as_ptr()) } } fn sel(n: &str) -> P { let n = CString::new(n).unwrap_or_default(); unsafe { sel_registerName(n.as_ptr()) } }
/// Every message has the shape of the method it's for, so the call is made through a function pointer of exactly that shape. Getting one wrong is the one thing in here the compiler can't catch.
trait Args { unsafe fn go<R>(self, o: P, s: P) -> R; }
macro_rules! args { ($($v:ident: $t:ident),*) => { impl<$($t),*> Args for ($($t,)*) { unsafe fn go<R>(self, o: P, s: P) -> R { let f: unsafe extern "C" fn(P, P $(, $t)*) -> R = std::mem::transmute(objc_msgSend as *const ()); let ($($v,)*) = self; f(o, s $(, $v)*) } } } }
args!(); args!(a: A); args!(a: A, b: B); args!(a: A, b: B, c: C); args!(a: A, b: B, c: C, d: D);
fn send<A: Args, R>(o: P, s: &str, a: A) -> R { unsafe { a.go(o, sel(s)) } }
fn tell<A: Args>(o: P, s: &str, a: A) { send::<A, ()>(o, s, a) } fn get(o: P, s: &str) -> P { send(o, s, ()) }
/// Something of the system's, kept alive for as long as it's held. The bare pointer in it keeps it on its own thread.
struct Obj(P);
impl Obj { /** Takes over something that was made for us. */ fn own(p: P) -> Obj { Obj(p) } /** Holds on to something that belongs to somebody else. */ fn of(p: P) -> Obj { Obj(unsafe { objc_retain(p) }) } fn new(c: &str) -> Obj { Obj(get(class(c), "new")) } }
impl Clone for Obj { fn clone(&self) -> Obj { Obj::of(self.0) } } impl Drop for Obj { fn drop(&mut self) { unsafe { objc_release(self.0) } } }
fn ns(t: &str) -> Obj { Obj::own(send(get(class("NSString"), "alloc"), "initWithBytes:length:encoding:", (t.as_ptr(), t.len(), 4usize))) }
fn text(o: P) -> String { if o.is_null() { return String::new() } let p: *const c_char = send(o, "UTF8String", ()); if p.is_null() { String::new() } else { unsafe { CStr::from_ptr(p) }.to_string_lossy().into_owned() } }
fn data(d: &[u8]) -> Obj { Obj::own(send(get(class("NSData"), "alloc"), "initWithBytes:length:", (d.as_ptr(), d.len()))) }
fn bytes(o: P) -> Vec<u8> { let n: usize = if o.is_null() { 0 } else { send(o, "length", ()) }; if n == 0 { return vec![] } let p: *const u8 = send(o, "bytes", ()); unsafe { std::slice::from_raw_parts(p, n) }.to_vec() }
fn dict(l: &[(P, P)]) -> Obj { let d = Obj::new("NSMutableDictionary"); for (k, v) in l { tell(d.0, "setObject:forKey:", (*v, *k)) } d }
fn file(p: &Path) -> Obj { Obj::of(send(class("NSURL"), "fileURLWithPath:", (ns(&p.to_string_lossy()).0,))) }
/// Tidies up what the system hands out for a moment. The main thread does this by itself.
fn pool<R>(f: impl FnOnce() -> R) -> R { let p = unsafe { objc_autoreleasePoolPush() }; let r = f(); unsafe { objc_autoreleasePoolPop(p) }; r }
fn main_only() { assert!(unsafe { pthread_main_np() } == 1, "windows belong to the main thread") }
/// Does something on the main thread, soon. It can be asked for from any thread.
pub fn later(f: impl FnOnce() + Send + 'static) { extern "C" fn run(c: P) { let f = unsafe { Box::from_raw(c as *mut Box<dyn FnOnce()>) }; f() } let b: Box<Box<dyn FnOnce()>> = Box::new(Box::new(f)); unsafe { dispatch_async_f(&_dispatch_main_q, Box::into_raw(b) as P, run) } }
/// Does something on the main thread after so many milliseconds. Only the main thread may ask.
pub fn after(ms: u64, f: impl FnOnce() + 'static) { main_only(); extern "C" fn run(c: P) { let f = unsafe { Box::from_raw(c as *mut Box<dyn FnOnce()>) }; f() } let b: Box<Box<dyn FnOnce()>> = Box::new(Box::new(f)); unsafe { dispatch_after_f(dispatch_time(0, ms as i64 * 1_000_000), &_dispatch_main_q, Box::into_raw(b) as P, run) } }

// ---- Metal ----
/// The graphics chip. It takes sums written as text, blocks of memory that the chip and the program both see, and a list of what to run on what. When it can't or won't, it says so in words. Only calls that macOS 14 has are used.
pub mod metal {
    use super::{get, ns, pool, send, tell, text, Obj, P}; use std::{cell::{Cell, RefCell}, collections::HashMap, marker::PhantomData, ptr::null_mut, rc::Rc};

    #[link(name = "Metal", kind = "framework")] extern "C" { fn MTLCreateSystemDefaultDevice() -> P; }
    /// How Metal takes three sizes at once.
    #[repr(C)] #[derive(Clone, Copy)] struct Size([usize; 3]);
    /// Plain numbers of four bytes, or rows of them. Any pattern of bits is one, so the chip can't hand back something that isn't.
    pub trait Plain: Copy {} impl Plain for f32 {} impl Plain for u32 {} impl<T: Plain, const N: usize> Plain for [T; N] {}

    /// The chip and the line of work waiting for it. It belongs to the thread that opened it.
    pub struct Chip { dev: Obj, queue: Obj, /** Pieces of work sent off and not waited for yet. */ busy: Rc<Cell<usize>>, /** Sums that have been made ready, by their text and whether they're quick. */ ready: RefCell<HashMap<(String, bool), Rc<Vec<Sum>>>> }
    /// One sum, ready to run.
    pub struct Sum { pipe: Obj, /** How many the chip does together. */ group: [usize; 3] }
    /// Memory that the chip and the program share.
    pub struct Block<T> { buf: Obj, n: usize, busy: Rc<Cell<usize>>, kind: PhantomData<T> }
    /// Anything the chip can be handed, whatever is in it.
    pub trait Held { fn at(&self) -> P; } impl<T> Held for Block<T> { fn at(&self) -> P { self.buf.0 } }
    /// A piece of work that has been sent off. Letting go of it waits for it.
    pub struct Sent { cmd: Obj, busy: Rc<Cell<usize>>, open: bool }
    /// What `busy` is while the program looks at the memory.
    const LOOKED_AT: usize = usize::MAX / 2;
    /// Work being written down. It's done in the order it's written, and each sum sees what the one before it wrote.
    pub struct List(P);

    /// What went wrong, in the system's words if it has any.
    fn why(e: P, or: &str) -> String { let t = if e.is_null() { String::new() } else { text(get(e, "localizedDescription")) }; if t.is_empty() { or.into() } else { t } }

    thread_local! { static OPEN: RefCell<Option<Result<Rc<Chip>, String>>> = const { RefCell::new(None) }; }
    impl Chip {
        /// This thread's hold on the chip. It's opened once and kept, so sums are only made ready once.
        pub fn open() -> Result<Rc<Chip>, String> { OPEN.with(|o| o.borrow_mut().get_or_insert_with(|| pool(|| {
            let dev = Obj::own(unsafe { MTLCreateSystemDefaultDevice() }); if dev.0.is_null() { return Err("There's no graphics chip that Metal can use.".into()) }
            // A chip with memory of its own would need everything copied across, and nobody has tried one.
            if !send::<_, bool>(dev.0, "hasUnifiedMemory", ()) { return Err("The graphics chip doesn't share the Mac's memory.".into()) }
            let queue = Obj::own(get(dev.0, "newCommandQueue")); if queue.0.is_null() { return Err("The graphics chip takes no more work.".into()) } Ok(Rc::new(Chip { dev, queue, busy: Rc::default(), ready: RefCell::default() }))
        })).clone()) }
        #[cfg(test)] pub fn name(&self) -> String { pool(|| text(get(self.dev.0, "name"))) }
        /// How many bytes this program has on the chip now.
        pub fn used(&self) -> usize { send(self.dev.0, "currentAllocatedSize", ()) }
        /// Whether blocks of these many bytes would fit, with what's there already.
        pub fn fits(&self, blocks: &[usize]) -> bool { let (good, most): (u64, usize) = (send(self.dev.0, "recommendedMaxWorkingSetSize", ()), send(self.dev.0, "maxBufferLength", ())); blocks.iter().all(|b| *b <= most) && (self.used() + blocks.iter().sum::<usize>()) as u64 <= good }
        /// Makes sums ready, by name, from the text they're written in. When that text comes along again they still are. `quick` lets Metal do the arithmetic in whatever order is fastest.
        pub fn sums(&self, code: &str, names: &[&str], group: [usize; 3], quick: bool) -> Result<Rc<Vec<Sum>>, String> {
            let key = (code.to_string(), quick); if let Some(s) = self.ready.borrow().get(&key) { return Ok(s.clone()) }
            let s = pool(|| {
                let how = Obj::new("MTLCompileOptions"); tell(how.0, "setFastMathEnabled:", (quick,)); let mut e: P = null_mut();
                let lib = Obj::own(send(self.dev.0, "newLibraryWithSource:options:error:", (ns(code).0, how.0, &mut e as *mut P))); if lib.0.is_null() { return Err(why(e, "Metal can't read the sums.")) }
                names.iter().map(|name| {
                    let f = Obj::own(send(lib.0, "newFunctionWithName:", (ns(name).0,))); if f.0.is_null() { return Err(format!("There's no {name} in the sums.")) }
                    let mut e: P = null_mut(); let pipe = Obj::own(send(self.dev.0, "newComputePipelineStateWithFunction:error:", (f.0, &mut e as *mut P))); if pipe.0.is_null() { return Err(why(e, "Metal can't make the sums ready.")) }
                    let most: usize = send(pipe.0, "maxTotalThreadsPerThreadgroup", ()); if group.iter().product::<usize>() > most { return Err(format!("The chip can only do {most} of {name} together.")) } Ok(Sum { pipe, group })
                }).collect::<Result<Vec<_>, _>>().map(Rc::new)
            })?;
            let mut all = self.ready.borrow_mut(); if all.len() >= 16 { all.clear() } all.insert(key, s.clone()); Ok(s)
        }
        /// Memory for so many of something, all nought.
        pub fn block<T: Plain>(&self, n: usize) -> Result<Block<T>, String> {
            let none = || "The graphics chip hasn't enough memory.".to_string(); let bytes = n.max(1).checked_mul(size_of::<T>()).ok_or_else(none)?.next_multiple_of(16); if !self.fits(&[bytes]) { return Err(none()) }
            let buf = Obj::own(pool(|| send(self.dev.0, "newBufferWithLength:options:", (bytes, 0usize)))); if buf.0.is_null() { return Err(none()) } Ok(Block { buf, n, busy: self.busy.clone(), kind: PhantomData })
        }
        pub fn copy<T: Plain>(&self, from: &[T]) -> Result<Block<T>, String> { let b = self.block(from.len())?; b.with(|to| to.copy_from_slice(from)); Ok(b) }
        /// Writes down a piece of work and sends it off, without waiting for it.
        pub fn work(&self, f: impl FnOnce(&List)) -> Result<Sent, String> { pool(|| {
            assert!(self.busy.get() < LOOKED_AT, "somebody is looking at the memory");
            let no = || "The graphics chip takes no more work.".to_string(); let cmd = get(self.queue.0, "commandBuffer"); if cmd.is_null() { return Err(no()) } let cmd = Obj::of(cmd); let enc = get(cmd.0, "computeCommandEncoder"); if enc.is_null() { return Err(no()) }
            f(&List(enc)); tell(enc, "endEncoding", ()); tell(cmd.0, "commit", ()); self.busy.set(self.busy.get() + 1); Ok(Sent { cmd, busy: self.busy.clone(), open: true })
        }) }
    }
    impl<T: Plain> Block<T> {
        /// Looks at the memory or changes it. Everything sent off has to have been waited for.
        pub fn with<R>(&self, f: impl FnOnce(&mut [T]) -> R) -> R {
            assert!(self.busy.get() == 0, "the chip may still be using this"); let p: *mut T = send(self.buf.0, "contents", ()); assert!(!p.is_null() && (p as usize).is_multiple_of(align_of::<T>()));
            // Safe: it's `n` of T long and any bits are a T. While `busy` is up no second look can start, and no work is under way.
            struct Up<'a>(&'a Cell<usize>); impl Drop for Up<'_> { fn drop(&mut self) { self.0.set(0) } } self.busy.set(LOOKED_AT); let _up = Up(&self.busy); f(unsafe { std::slice::from_raw_parts_mut(p, self.n) })
        }
    }
    impl List {
        /// Runs a sum on so many groups. The blocks go in the order the sum numbers them.
        pub fn run(&self, s: &Sum, blocks: &[&dyn Held], groups: [usize; 3]) {
            if groups.contains(&0) { return } tell(self.0, "setComputePipelineState:", (s.pipe.0,)); for (i, b) in blocks.iter().enumerate() { tell(self.0, "setBuffer:offset:atIndex:", (b.at(), 0usize, i)); }
            tell(self.0, "dispatchThreadgroups:threadsPerThreadgroup:", (Size(groups), Size(s.group)));
        }
    }
    impl Sent {
        /// Waits for it, and says how many seconds the chip took.
        pub fn wait(mut self) -> Result<f64, String> { self.close(); pool(|| if send::<_, usize>(self.cmd.0, "status", ()) != 4 { Err(why(get(self.cmd.0, "error"), "The graphics chip stopped part way.")) } else { Ok(send::<_, f64>(self.cmd.0, "GPUEndTime", ()) - send::<_, f64>(self.cmd.0, "GPUStartTime", ())) }) }
        fn close(&mut self) { if std::mem::take(&mut self.open) { tell(self.cmd.0, "waitUntilCompleted", ()); self.busy.set(self.busy.get() - 1); } }
    }
    impl Drop for Sent { fn drop(&mut self) { self.close() } }
    /// Metal counts the memory of the whole program, and other tests run beside this one. So a test that measures it starts again by itself, in a program of its own. True in there, where the measuring is done.
    #[cfg(test)] pub fn alone(name: &str) -> bool { if std::env::var("BENCH_ALONE").is_ok() { return true } let o = std::process::Command::new(std::env::current_exe().unwrap()).args([name, "--exact", "--nocapture"]).env("BENCH_ALONE", "1").output().unwrap(); let t = String::from_utf8_lossy(&o.stdout); println!("{t}"); assert!(o.status.success() && t.contains("1 passed"), "{t}\n{}", String::from_utf8_lossy(&o.stderr)); false }
    #[cfg(test)] mod tests {
        use super::*;
        /// The chip, or nothing on a Mac without one, said in plain words.
        pub fn chip() -> Option<Rc<Chip>> { Chip::open().map_err(|e| println!("  passed over: {e}")).ok() }
        const TRY: &str = "#include <metal_stdlib>\nusing namespace metal;\nkernel void grow(device float* a [[buffer(0)]], device uint* p [[buffer(1)]], uint i [[thread_position_in_grid]]) { if (i < 1000) { a[i] = a[i] * 2.0f + float(p[0]); } }";
        #[test] fn does_a_small_sum_in_order() { let Some(c) = chip() else { return }; println!("  {}", c.name());
            let s = c.sums(TRY, &["grow"], [64, 1, 1], false).unwrap(); assert!(Rc::ptr_eq(&s, &c.sums(TRY, &["grow"], [64, 1, 1], false).unwrap()), "made ready twice");
            let b = c.copy(&(0..1000).map(|x| x as f32).collect::<Vec<_>>()).unwrap(); let add: Vec<Block<u32>> = (0..6).map(|k| c.copy(&[k]).unwrap()).collect(); let sent: Vec<Sent> = (0..3).map(|k| c.work(|l| for n in &add[2 * k..2 * k + 2] { l.run(&s[0], &[&b, n], [16, 1, 1]); }).unwrap()).collect(); for w in sent { assert!(w.wait().unwrap() >= 0.0); }
            // Doubling six times and adding 0 to 5 on the way: 64x + 57.
            b.with(|v| for (x, y) in v.iter().enumerate() { assert_eq!(*y, 64.0 * x as f32 + 57.0) }); }
        #[test] fn says_what_went_wrong() { let Some(c) = chip() else { return };
            let e = c.sums("kernel void a( {", &["a"], [1; 3], false).err().unwrap(); assert!(e.contains("error"), "{e}"); assert!(c.sums(TRY, &["shrink"], [1; 3], false).is_err()); assert!(c.sums(TRY, &["grow"], [1 << 20, 1, 1], false).is_err()); assert!(c.block::<f32>(1 << 50).is_err()); assert!(c.block::<f32>(usize::MAX).is_err());
            // One that never ends is stopped by the system after a few seconds, and that has to come back as an error. It holds up the screen while it lasts, so it isn't tried here.
        }
        #[test] fn wont_look_while_the_chip_is_busy() { let Some(c) = chip() else { return }; let (s, b, one) = (c.sums(TRY, &["grow"], [64, 1, 1], false).unwrap(), c.block::<f32>(64).unwrap(), c.copy(&[1u32]).unwrap()); let w = c.work(|l| l.run(&s[0], &[&b, &one], [1, 1, 1])).unwrap(); assert!(std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| b.with(|v| v[0]))).is_err()); w.wait().unwrap(); assert_eq!(b.with(|v| v[63]), 1.0); }
        #[test] fn gives_its_memory_back() { if !alone("cocoa::metal::tests::gives_its_memory_back") { return } let Some(c) = chip() else { return }; let one = c.copy(&[1u32]).unwrap(); let was = c.used(); for _ in 0..100 { let b = c.block::<f32>(4_000_000).unwrap(); let s = c.sums(TRY, &["grow"], [64, 1, 1], false).unwrap(); c.work(|l| l.run(&s[0], &[&b, &one], [1, 1, 1])).unwrap().wait().unwrap(); } let now = c.used(); assert!(now <= was + 20_000_000, "{was} grew to {now}"); }
    }
}

// ---- blocks: how the system is told what to do afterwards ----
type Then = RefCell<Option<Box<dyn FnOnce(P, P)>>>;
#[repr(C)] struct Block { isa: *const c_void, flags: i32, spare: i32, run: extern "C" fn(*mut Block, P, P), about: *const About, f: *const Then }
#[repr(C)] struct About { spare: usize, size: usize, copy: extern "C" fn(*mut Block, *const Block), drop: extern "C" fn(*mut Block) }
static ABOUT: About = About { spare: 0, size: size_of::<Block>(), copy: block_copy, drop: block_drop };
extern "C" fn block_copy(to: *mut Block, _: *const Block) { unsafe { Rc::increment_strong_count((*to).f) } } extern "C" fn block_drop(b: *mut Block) { unsafe { Rc::decrement_strong_count((*b).f) } }
extern "C" fn block_run(b: *mut Block, x: P, y: P) { let f = unsafe { (*(*b).f).borrow_mut().take() }; if let Some(f) = f { f(x, y) } }
/// Makes one out of a closure, for the length of `give`. Whoever is given it takes a copy, which holds on to the closure. It's called at most once, with no more than two things that each fit in a register.
fn block<R>(f: impl FnOnce(P, P) + 'static, give: impl FnOnce(P) -> R) -> R { let f: Rc<Then> = Rc::new(RefCell::new(Some(Box::new(f)))); let mut b = Block { isa: unsafe { &_NSConcreteStackBlock as *const _ as P }, flags: 1 << 25, spare: 0, run: block_run, about: &ABOUT, f: Rc::as_ptr(&f) }; give(&mut b as *mut Block as P) }
/// One we were given, to be called when the answer's known. WebKit stops the program if that never happens, so letting go of it answers with nothing.
struct Given(P, bool);
impl Given { fn of(b: P) -> Given { Given(unsafe { _Block_copy(b) }, false) } fn call(mut self, x: P) { self.run(x) } fn run(&mut self, x: P) { self.1 = true; unsafe { let f: extern "C" fn(P, P) = std::mem::transmute(*(self.0 as *const P).add(2)); f(self.0, x) } } }
impl Drop for Given { fn drop(&mut self) { if !self.1 { self.run(null_mut()) } unsafe { _Block_release(self.0) } } }
/// The same for a question with a yes or a no.
pub struct Reply(Given); impl Reply { pub fn say(self, yes: bool) { self.0.call(yes as usize as P) } }

// ---- what the system tells the app ----
#[repr(C)] struct Size(f64, f64); #[repr(C)] #[derive(Clone, Copy, Debug, Default, PartialEq)] pub struct Rect { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }
/// Where a click may lead. `Save` is for a link that says it's a download, and nowhere for any other.
#[derive(Clone, Copy, PartialEq, Debug)] pub enum Way { Here, Nowhere, Save }
#[derive(Clone, Copy, PartialEq, Debug)] pub enum Did { Close, Front, Back, Move, LeaveFull }
/// Something a page asked the app for, over the app's own kind of address. `from` is the page's address and `mark` a header only a script of the page's own can add.
pub struct Ask { pub view: usize, pub method: String, pub url: String, pub from: String, pub mark: String, pub body: Vec<u8>, pub task: Task }
/// Everything the system has to say to the app. All of it on the main thread. Windows and views are told apart by their numbers.
pub trait Ears {
    fn ready(&self); /** The Dock icon was clicked, or the app opened again. */ fn again(&self); fn leaving(&self); /** An address made for the app was followed, in a browser or anywhere else. */ fn link(&self, url: &str); /** A menu line, a button or the item in the top bar, by its name. */ fn chose(&self, what: &str); fn window(&self, w: usize, did: Did);
    fn asked(&self, a: Ask); fn way(&self, view: usize, to: &str, main: bool, clicked: bool) -> Way; fn loaded(&self, view: usize); fn died(&self, view: usize);
    fn question(&self, view: usize, words: &str, reply: Reply); /** Where a download should go. */ fn place(&self, name: &str) -> PathBuf; fn saved(&self, path: Option<&Path>); /** A file a page wants, when a test answers for the person. */ fn pick(&self) -> Option<PathBuf> { None }
}
thread_local! { static EARS: RefCell<Option<Rc<dyn Ears>>> = const { RefCell::new(None) }; static TASKS: RefCell<HashSet<usize>> = RefCell::new(HashSet::new()); static HAND: RefCell<Option<Obj>> = const { RefCell::new(None) }; static SAVES: RefCell<Vec<(usize, PathBuf)>> = const { RefCell::new(vec![]) }; }
fn ears<R>(none: R, f: impl FnOnce(&dyn Ears) -> R) -> R { let e = EARS.with(|e| e.borrow().clone()); match e { None => none, Some(e) => catch_unwind(AssertUnwindSafe(|| f(&*e))).unwrap_or(none) } }

mod heard {
    use super::*;
    pub extern "C" fn ready(_: P, _: P, _: P) { ears((), |e| e.ready()) } pub extern "C" fn again(_: P, _: P, _: P, _: bool) -> bool { ears((), |e| e.again()); false } pub extern "C" fn leaving(_: P, _: P, _: P) { ears((), |e| e.leaving()) } pub extern "C" fn no(_: P, _: P, _: P) -> bool { false } pub extern "C" fn yes(_: P, _: P, _: P) -> bool { true } pub extern "C" fn yes_plain(_: P, _: P) -> bool { true }
    pub extern "C" fn links(_: P, _: P, _: P, l: P) { for i in 0..send::<_, usize>(l, "count", ()) { let u = text(get(send(l, "objectAtIndex:", (i,)), "absoluteString")); ears((), |e| e.link(&u)) } }
    pub extern "C" fn chose(_: P, _: P, from: P) { let n = text(get(from, "identifier")); ears((), |e| e.chose(&n)) } pub extern "C" fn escape(_: P, _: P, _: P) { ears((), |e| e.chose("panel.hide")) }
    pub extern "C" fn close(_: P, _: P, w: P) -> bool { ears((), |e| e.window(w as usize, Did::Close)); false }
    fn win(n: P, d: Did) { let w = get(n, "object") as usize; ears((), |e| e.window(w, d)) } pub extern "C" fn front(_: P, _: P, n: P) { win(n, Did::Front) } pub extern "C" fn back(_: P, _: P, n: P) { win(n, Did::Back) } pub extern "C" fn moved(_: P, _: P, n: P) { win(n, Did::Move) } pub extern "C" fn unfull(_: P, _: P, n: P) { win(n, Did::LeaveFull) }
    pub extern "C" fn start(_: P, _: P, v: P, t: P) { TASKS.with(|l| l.borrow_mut().insert(t as usize)); let r = get(t, "request"); let head = |k: &str| text(send(r, "valueForHTTPHeaderField:", (ns(k).0,))); let a = Ask { view: v as usize, method: text(get(r, "HTTPMethod")), url: text(get(get(r, "URL"), "absoluteString")), from: head("Referer"), mark: head("Bench"), body: bytes(get(r, "HTTPBody")), task: Task(Obj::of(t)) }; ears((), |e| e.asked(a)) }
    pub extern "C" fn stop(_: P, _: P, _: P, t: P) { TASKS.with(|l| l.borrow_mut().remove(&(t as usize))); }
    pub extern "C" fn way(_: P, _: P, v: P, a: P, b: P) { let u = text(get(get(get(a, "request"), "URL"), "absoluteString")); let f = get(a, "targetFrame"); let main = !f.is_null() && send::<_, bool>(f, "isMainFrame", ()); let clicked = send::<_, isize>(a, "navigationType", ()) == 0; let save: bool = send(a, "shouldPerformDownload", ()); let w = ears(Way::Nowhere, |e| e.way(v as usize, &u, main, clicked)); Given::of(b).call(match (w, save) { (Way::Nowhere, _) | (Way::Save, false) => 0, (_, true) => 2, (Way::Here, false) => 1 } as *mut c_void) }
    pub extern "C" fn kind(_: P, _: P, _: P, r: P, b: P) { let show: bool = send(r, "canShowMIMEType", ()); Given::of(b).call(if show { 1 } else { 2 } as *mut c_void) }
    pub extern "C" fn loaded(_: P, _: P, v: P, _: P) { ears((), |e| e.loaded(v as usize)) } pub extern "C" fn died(_: P, _: P, v: P) { ears((), |e| e.died(v as usize)) }
    /// A page may not open windows of its own. Where it wanted to go is treated like a click.
    pub extern "C" fn open(_: P, _: P, v: P, _: P, a: P, _: P) -> P { let u = text(get(get(get(a, "request"), "URL"), "absoluteString")); ears(Way::Nowhere, |e| e.way(v as usize, &u, false, true)); null_mut() }
    pub extern "C" fn alert(_: P, _: P, v: P, m: P, _: P, b: P) { let g = Given::of(b); let m = text(m); question(v, &m, &["OK"], move |_| g.call(null_mut())) }
    pub extern "C" fn confirm(_: P, _: P, v: P, m: P, _: P, b: P) { let (m, r) = (text(m), Reply(Given::of(b))); ears((), |e| e.question(v as usize, &m, r)) }
    pub extern "C" fn prompt(_: P, _: P, _: P, _: P, _: P, _: P, b: P) { Given::of(b).call(null_mut()) } pub extern "C" fn record(_: P, _: P, _: P, _: P, _: P, _: isize, b: P) { Given::of(b).call(2 as P) }
    pub extern "C" fn pick(_: P, _: P, v: P, how: P, _: P, b: P) {
        let g = Given::of(b); if let Some(f) = ears(None, |e| e.pick()) { let l: P = send(class("NSArray"), "arrayWithObject:", (file(&f).0,)); return g.call(l) }
        let p = get(class("NSOpenPanel"), "openPanel"); tell(p, "setAllowsMultipleSelection:", (send::<_, bool>(how, "allowsMultipleSelection", ()),)); tell(p, "setCanChooseDirectories:", (send::<_, bool>(how, "allowsDirectories", ()),)); let held = Obj::of(p); block(move |r, _| g.call(if r as usize == 1 { get(held.0, "URLs") } else { null_mut() }), |b| tell(p, "beginSheetModalForWindow:completionHandler:", (get(v, "window"), b)));
    }
    pub extern "C" fn download(_: P, _: P, _: P, _: P, d: P) { HAND.with(|h| if let Some(h) = &*h.borrow() { tell(d, "setDelegate:", (h.0,)) }) }
    pub extern "C" fn place(_: P, _: P, d: P, _: P, name: P, b: P) { let to = ears(None, |e| Some(e.place(&text(name)))); let g = Given::of(b); match to { Some(to) => { unsafe { objc_retain(d) }; let u = file(&to); SAVES.with(|s| s.borrow_mut().push((d as usize, to))); g.call(u.0) } None => g.call(null_mut()) } }
    fn over(d: P, ok: bool) { let to = SAVES.with(|s| { let mut s = s.borrow_mut(); s.iter().position(|x| x.0 == d as usize).map(|i| s.remove(i).1) }); if let Some(to) = to { unsafe { objc_release(d) }; ears((), |e| e.saved(ok.then_some(&to))) } }
    pub extern "C" fn done(_: P, _: P, d: P) { over(d, true) } pub extern "C" fn failed(_: P, _: P, d: P, _: P, _: P) { over(d, false) }
}
fn make(name: &str, from: &str, l: &[(&str, *const c_void, &str)]) -> P { let old = class(name); if !old.is_null() { return old } unsafe { let n = CString::new(name).unwrap_or_default(); let c = objc_allocateClassPair(class(from), n.as_ptr(), 0); for (s, f, t) in l { let t = CString::new(*t).unwrap_or_default(); class_addMethod(c, sel(s), *f, t.as_ptr()); } objc_registerClassPair(c); c } }
/// The one object that hears everything and passes it on.
fn hand() -> P { HAND.with(|h| h.borrow_mut().get_or_insert_with(|| { use heard::*; let c = make("BenchHand", "NSObject", &[
    ("applicationDidFinishLaunching:", ready as _, "v@:@"), ("applicationShouldHandleReopen:hasVisibleWindows:", again as _, "B@:@B"), ("applicationShouldTerminateAfterLastWindowClosed:", no as _, "B@:@"), ("applicationWillTerminate:", leaving as _, "v@:@"), ("application:openURLs:", links as _, "v@:@@"), ("applicationSupportsSecureRestorableState:", yes as _, "B@:@"), ("chose:", chose as _, "v@:@"),
    ("windowShouldClose:", close as _, "B@:@"), ("windowDidBecomeKey:", front as _, "v@:@"), ("windowDidResignKey:", back as _, "v@:@"), ("windowDidMove:", moved as _, "v@:@"), ("windowDidResize:", moved as _, "v@:@"), ("windowDidExitFullScreen:", unfull as _, "v@:@"),
    ("webView:startURLSchemeTask:", start as _, "v@:@@"), ("webView:stopURLSchemeTask:", stop as _, "v@:@@"), ("webView:decidePolicyForNavigationAction:decisionHandler:", way as _, "v@:@@@?"), ("webView:decidePolicyForNavigationResponse:decisionHandler:", kind as _, "v@:@@@?"), ("webView:didFinishNavigation:", loaded as _, "v@:@@"), ("webViewWebContentProcessDidTerminate:", died as _, "v@:@"),
    ("webView:navigationAction:didBecomeDownload:", download as _, "v@:@@@"), ("webView:navigationResponse:didBecomeDownload:", download as _, "v@:@@@"), ("download:decideDestinationUsingResponse:suggestedFilename:completionHandler:", place as _, "v@:@@@@?"), ("downloadDidFinish:", done as _, "v@:@"), ("download:didFailWithError:resumeData:", failed as _, "v@:@@@"),
    ("webView:createWebViewWithConfiguration:forNavigationAction:windowFeatures:", open as _, "@@:@@@@"), ("webView:runJavaScriptAlertPanelWithMessage:initiatedByFrame:completionHandler:", alert as _, "v@:@@@@?"), ("webView:runJavaScriptConfirmPanelWithMessage:initiatedByFrame:completionHandler:", confirm as _, "v@:@@@@?"), ("webView:runJavaScriptTextInputPanelWithPrompt:defaultText:initiatedByFrame:completionHandler:", prompt as _, "v@:@@@@@?"), ("webView:runOpenPanelWithParameters:initiatedByFrame:completionHandler:", pick as _, "v@:@@@@?"), ("webView:requestMediaCapturePermissionForOrigin:initiatedByFrame:type:decisionHandler:", record as _, "v@:@@@q@?"),
]); Obj::own(get(c, "new")) }).0) }

/// A request that's waiting for its answer. The page may give up on it first, and then there's nobody to answer.
pub struct Task(Obj);
impl Task { pub fn answer(self, status: u16, heads: &[(&str, &str)], body: &[u8]) { let t = self.0 .0; if !TASKS.with(|l| l.borrow_mut().remove(&(t as usize))) { return } let held: Vec<(Obj, Obj)> = heads.iter().map(|(k, v)| (ns(k), ns(v))).collect(); let h = dict(&held.iter().map(|(k, v)| (k.0, v.0)).collect::<Vec<_>>()); let r = Obj::own(send(get(class("NSHTTPURLResponse"), "alloc"), "initWithURL:statusCode:HTTPVersion:headerFields:", (get(get(t, "request"), "URL"), status as isize, ns("HTTP/1.1").0, h.0))); tell(t, "didReceiveResponse:", (r.0,)); if !body.is_empty() { tell(t, "didReceiveData:", (data(body).0,)) } tell(t, "didFinish", ()) } }

// ---- the app, its windows and its menus ----
fn app() -> P { get(class("NSApplication"), "sharedApplication") }
/// The name the system knows this app by.
pub fn identifier() -> String { pool(|| text(get(get(class("NSBundle"), "mainBundle"), "bundleIdentifier"))) }
/// Starts the app and never comes back. `ears.ready()` is the first thing it does.
pub fn run(e: Rc<dyn Ears>) { main_only(); EARS.with(|x| *x.borrow_mut() = Some(e)); tell(app(), "setDelegate:", (hand(),)); tell(app(), "run", ()) }
pub fn quit() { tell(app(), "terminate:", (null_mut::<c_void>(),)) }
/// Asks another app to quit, the way the Dock does. It may tidy up first.
pub fn ask_to_quit(pid: u32) { let a: P = send(class("NSRunningApplication"), "runningApplicationWithProcessIdentifier:", (pid as i32,)); if !a.is_null() { let _: bool = send(a, "terminate", ()); } }
/// In the Dock, with a menu bar, or only in the top bar.
pub fn in_dock(yes: bool) { let _: bool = send(app(), "setActivationPolicy:", (if yes { 0isize } else { 1 },)); }
/// Puts the app in front of the others.
pub fn front() { tell(app(), "activateIgnoringOtherApps:", (true,)) }
fn colour(c: u32) -> Obj { let f = |s: u32| (c >> s & 255) as f64 / 255.; Obj::of(send(class("NSColor"), "colorWithSRGBRed:green:blue:alpha:", (f(16), f(8), f(0), 1f64))) }
/// A line of a menu: its words, what it does, and its keys. What it does is either something every app knows, ending in a colon, or a name of ours.
pub type Line = (&'static str, &'static str, &'static str);
/// Capital letters mean Shift, and ^ and ~ in front mean Control and Option. An empty line is a gap, and one that starts with a dot isn't shown but its keys work.
pub fn menus(all: &[(&str, &[Line])]) {
    main_only(); let bar = Obj::new("NSMenu"); for (name, lines) in all { let m = Obj::own(send(get(class("NSMenu"), "alloc"), "initWithTitle:", (ns(name).0,)));
        for (words, does, key) in *lines { if words.is_empty() { tell(m.0, "addItem:", (get(class("NSMenuItem"), "separatorItem"),)); continue } let hidden = words.starts_with('.'); let ours = !does.ends_with(':'); let plain = key.trim_start_matches(['^', '~']); let i = Obj::own(send(get(class("NSMenuItem"), "alloc"), "initWithTitle:action:keyEquivalent:", (ns(words).0, sel(if ours { "chose:" } else { does }), ns(plain).0))); if key.len() > plain.len() { tell(i.0, "setKeyEquivalentModifierMask:", (1usize << 20 | if key.contains('^') { 1 << 18 } else { 0 } | if key.contains('~') { 1 << 19 } else { 0 },)) } if ours { tell(i.0, "setTarget:", (hand(),)); tell(i.0, "setIdentifier:", (ns(does).0,)) } if hidden { tell(i.0, "setHidden:", (true,)); tell(i.0, "setAllowsKeyEquivalentWhenHidden:", (true,)) } tell(m.0, "addItem:", (i.0,)) }
        let i = Obj::new("NSMenuItem"); tell(i.0, "setSubmenu:", (m.0,)); tell(bar.0, "addItem:", (i.0,)); if *name == "Window" { tell(app(), "setWindowsMenu:", (m.0,)) } } tell(app(), "setMainMenu:", (bar.0,))
}
/// Asks the person something, on the window it's about if that's showing. Gives the number of the button.
pub fn ask(w: Option<&Window>, words: &str, buttons: &[&str], then: impl FnOnce(usize) + 'static) { question(w.map_or(null_mut(), |w| get(w.0 .0, "contentView")), words, buttons, then) }
fn question(view: P, words: &str, buttons: &[&str], then: impl FnOnce(usize) + 'static) {
    let a = Obj::new("NSAlert"); let (first, rest) = words.split_once("? ").map_or((words.to_string(), ""), |(a, b)| (format!("{a}?"), b)); tell(a.0, "setMessageText:", (ns(&first).0,)); tell(a.0, "setInformativeText:", (ns(rest).0,)); for b in buttons { let _: P = send(a.0, "addButtonWithTitle:", (ns(b).0,)); }
    /* In a test the real one is answered by itself, and nobody sees it. */ #[cfg(feature = "probe")] { let w = get(a.0, "window"); tell(w, "setAlphaValue:", (0f64,)); tell(w, "setIgnoresMouseEvents:", (true,)); let b = Obj::of(send(get(a.0, "buttons"), "objectAtIndex:", (std::env::var_os("BENCH_NO").is_some() as usize,))); after(300, move || tell(b.0, "performClick:", (null_mut::<c_void>(),))) }
    let w = if view.is_null() { view } else { get(view, "window") }; if !w.is_null() && send::<_, bool>(w, "isVisible", ()) { let held = a.clone(); block(move |r, _| { drop(held); then((r as usize).saturating_sub(1000)) }, |b| tell(a.0, "beginSheetModalForWindow:completionHandler:", (w, b))) } else { let r: isize = send(a.0, "runModal", ()); then((r - 1000).max(0) as usize) }
}
/// Asks for a folder.
pub fn choose(w: Option<&Window>, then: impl FnOnce(Option<PathBuf>) + 'static) { let p = get(class("NSOpenPanel"), "openPanel"); tell(p, "setCanChooseDirectories:", (true,)); tell(p, "setCanChooseFiles:", (false,)); tell(p, "setCanCreateDirectories:", (true,)); tell(p, "setPrompt:", (ns("Choose").0,)); let held = Obj::of(p); let done = move |r: P, _: P| then((r as usize == 1).then(|| PathBuf::from(text(get(get(held.0, "URL"), "path"))))); match w { Some(w) => block(done, |b| tell(p, "beginSheetModalForWindow:completionHandler:", (w.0 .0, b))), None => { let r: isize = send(p, "runModal", ()); done(r as P, null_mut()) } } }
/// Opens an address in the person's own browser, or their mail program.
pub fn browse(url: &str) { let u: P = send(class("NSURL"), "URLWithString:", (ns(url).0,)); if !u.is_null() { let _: bool = send(get(class("NSWorkspace"), "sharedWorkspace"), "openURL:", (u,)); } }
/// The app that opens addresses like this one, if any does.
pub fn opener(url: &str) -> Option<PathBuf> { opens(send(class("NSURL"), "URLWithString:", (ns(url).0,)), "URLForApplicationToOpenURL:") }
/// The app that opens files with this ending, if any does.
pub fn file_opener(end: &str) -> Option<PathBuf> { opens(send(class("UTType"), "typeWithFilenameExtension:", (ns(end).0,)), "URLForApplicationToOpenContentType:") }
fn opens(what: P, ask: &str) -> Option<PathBuf> { if what.is_null() { return None } let u: P = send(get(class("NSWorkspace"), "sharedWorkspace"), ask, (what,)); (!u.is_null()).then(|| PathBuf::from(text(get(u, "path")))) }
/// Opens a file in whichever app opens files like it.
pub fn open_file(p: &Path) { let _: bool = send(get(class("NSWorkspace"), "sharedWorkspace"), "openURL:", (file(p).0,)); }
/// Whether the system starts the app when the person logs in. It's `None` while the system waits for them to allow it in its settings.
pub fn at_login() -> Option<bool> { match send::<_, isize>(get(class("SMAppService"), "mainAppService"), "status", ()) { 1 => Some(true), 2 => None, _ => Some(false) } }
/// Asks the system to start the app at login, or to stop doing that.
pub fn set_at_login(yes: bool) -> Result<(), String> { let mut e: P = null_mut(); let ok: bool = send(get(class("SMAppService"), "mainAppService"), if yes { "registerAndReturnError:" } else { "unregisterAndReturnError:" }, (&mut e as *mut P,)); if ok { Ok(()) } else { Err(if e.is_null() { "The system wouldn't say why.".into() } else { text(get(e, "localizedDescription")) }) } }
/// Whether the system has just started the app because the person logged in. It only knows while the app is being told that it has started.
pub fn from_login() -> bool { let e = get(get(class("NSAppleEventManager"), "sharedAppleEventManager"), "currentAppleEvent"); if e.is_null() || send::<_, u32>(e, "eventID", ()) != u32::from_be_bytes(*b"oapp") { return false } let d: P = send(e, "paramDescriptorForKeyword:", (u32::from_be_bytes(*b"prdt"),)); !d.is_null() && send::<_, u32>(d, "enumCodeValue", ()) == u32::from_be_bytes(*b"lgit") }
/// Shows a file or a folder in Finder.
pub fn reveal(p: &Path) { let l: P = send(class("NSArray"), "arrayWithObject:", (file(p).0,)); tell(get(class("NSWorkspace"), "sharedWorkspace"), "activateFileViewerSelectingURLs:", (l,)) }
/// Puts a file in the person's Trash. From any thread.
pub fn trash(p: &Path) -> bool { pool(|| send(get(class("NSFileManager"), "defaultManager"), "trashItemAtURL:resultingItemURL:error:", (file(p).0, null_mut::<c_void>(), null_mut::<c_void>()))) }
/// `secret` asks the programs that keep a history of what's copied to leave this one out.
pub fn copy(t: &str, secret: bool) { let b = get(class("NSPasteboard"), "generalPasteboard"); let _: isize = send(b, "clearContents", ()); let _: bool = send(b, "setString:forType:", (ns(t).0, ns("public.utf8-plain-text").0)); if secret { let _: bool = send(b, "setString:forType:", (ns("").0, ns("org.nspasteboard.ConcealedType").0)); } }
/// While this is held, the system doesn't slow the app down for having no window. The Mac can still go to sleep.
pub struct Awake(Obj);
impl Awake { pub fn new(why: &str) -> Awake { Awake(Obj::of(send(get(class("NSProcessInfo"), "processInfo"), "beginActivityWithOptions:reason:", (0x00ef_ffffu64, ns(why).0)))) } } impl Drop for Awake { fn drop(&mut self) { tell(get(class("NSProcessInfo"), "processInfo"), "endActivity:", (self.0 .0,)) } }

pub struct Window(Obj);
impl Window {
    fn dress(w: P, back: u32) { tell(w, "setReleasedWhenClosed:", (false,)); tell(w, "setDelegate:", (hand(),)); tell(w, "setAppearance:", (send::<_, P>(class("NSAppearance"), "appearanceNamed:", (ns("NSAppearanceNameDarkAqua").0,)),)); tell(w, "setBackgroundColor:", (colour(back).0,)) }
    /// An ordinary window, in the middle of the screen until `put` says otherwise.
    pub fn new(title: &str, size: (f64, f64), least: (f64, f64), back: u32) -> Window { main_only(); let w: P = send(get(class("NSWindow"), "alloc"), "initWithContentRect:styleMask:backing:defer:", (Rect { x: 0., y: 0., w: size.0, h: size.1 }, 1usize | 2 | 4 | 8, 2usize, false)); Self::dress(w, back); tell(w, "setTitle:", (ns(title).0,)); tell(w, "setTitlebarAppearsTransparent:", (true,)); tell(w, "setTitleVisibility:", (1isize,)); tell(w, "setContentMinSize:", (Size(least.0, least.1),)); tell(w, "setCollectionBehavior:", (1usize << 7,)); tell(w, "center", ()); Window(Obj::own(w)) }
    /// A small one with round corners that hangs under the top bar. It can be typed in without bringing the app to the front.
    pub fn panel(size: (f64, f64), back: u32) -> Window { main_only(); let c = make("BenchPanel", "NSPanel", &[("canBecomeKeyWindow", heard::yes_plain as _, "B@:"), ("cancelOperation:", heard::escape as _, "v@:@")]); let w: P = send(get(c, "alloc"), "initWithContentRect:styleMask:backing:defer:", (Rect { x: 0., y: 0., w: size.0, h: size.1 }, 1usize << 7, 2usize, false)); Self::dress(w, back); tell(w, "setBackgroundColor:", (get(class("NSColor"), "clearColor"),)); tell(w, "setOpaque:", (false,)); tell(w, "setHasShadow:", (true,)); tell(w, "setLevel:", (101isize,)); tell(w, "setHidesOnDeactivate:", (false,)); tell(w, "setCollectionBehavior:", (1usize | 1 << 3 | 1 << 6 | 1 << 8,)); tell(w, "setAnimationBehavior:", (2isize,)); Window(Obj::own(w)) }
    pub fn id(&self) -> usize { self.0 .0 as usize }
    pub fn hold(&self, v: &View, round: f64) { tell(self.0 .0, "setContentView:", (v.0 .0,)); if round > 0. { tell(v.0 .0, "setWantsLayer:", (true,)); let l = get(v.0 .0, "layer"); tell(l, "setCornerRadius:", (round,)); tell(l, "setMasksToBounds:", (true,)) } let _: bool = send(self.0 .0, "makeFirstResponder:", (v.0 .0,)); }
    /// `typing` gives it the keyboard too.
    pub fn show(&self, typing: bool) { if send::<_, bool>(app(), "isHidden", ()) { tell(app(), "unhideWithoutActivation", ()) } if typing { tell(self.0 .0, "makeKeyAndOrderFront:", (null_mut::<c_void>(),)) } else { tell(self.0 .0, "orderFrontRegardless", ()) } } pub fn hide(&self) { tell(self.0 .0, "orderOut:", (null_mut::<c_void>(),)) }
    pub fn full(&self) -> bool { send::<_, usize>(self.0 .0, "styleMask", ()) & 1 << 14 != 0 } pub fn unfull(&self) { tell(self.0 .0, "toggleFullScreen:", (null_mut::<c_void>(),)) } pub fn raise(&self) { tell(self.0 .0, "deminiaturize:", (null_mut::<c_void>(),)) }
    #[cfg(feature = "probe")] pub fn at(&self) -> Rect { send(self.0 .0, "frame", ()) }
    pub fn set(&self, r: Rect) { tell(self.0 .0, "setFrame:display:", (r, true)) }
    /// Where it is, in words the system can read back on another day and another screen.
    pub fn place(&self) -> String { text(get(self.0 .0, "stringWithSavedFrame")) } pub fn put(&self, place: &str) { tell(self.0 .0, "setFrameFromString:", (ns(place).0,)) }
}
/// For tests: the window counts as open, so that its page draws, but it's far off the screen, clear as glass and behind everything, and clicks go through it.
#[cfg(feature = "probe")] impl Window { pub fn ghost(&self, v: &View) { let (w, v) = (self.0 .0, v.0 .0); tell(w, "setAlphaValue:", (0f64,)); tell(w, "setIgnoresMouseEvents:", (true,)); tell(w, "setCollectionBehavior:", (1usize << 4 | 1 << 6,)); let s = "_setWindowOcclusionDetectionEnabled:"; if send::<_, bool>(v, "respondsToSelector:", (sel(s),)) { tell(v, s, (false,)) } tell(w, "orderBack:", (null_mut::<c_void>(),)); tell(w, "setFrameOrigin:", (Size(-9000., -9000.),)) } }
/// The part of each screen that's free of the Dock and the top bar.
pub fn screens() -> Vec<Rect> { let l = get(class("NSScreen"), "screens"); (0..send::<_, usize>(l, "count", ())).map(|i| send(send::<_, P>(l, "objectAtIndex:", (i,)), "visibleFrame", ())).collect() }

/// The item in the top bar.
/// Whether the click being handled is a right click, or a click with Control held, which means the same.
pub fn right_click() -> bool { let e = get(app(), "currentEvent"); if e.is_null() { return false } let kind: usize = send(e, "type", ()); kind == 3 || kind == 1 && send::<_, usize>(e, "modifierFlags", ()) & 1 << 18 != 0 }
pub struct Item(Obj);
impl Item {
    pub fn new(name: &str, words: &str) -> Item { main_only(); let i: P = send(get(class("NSStatusBar"), "systemStatusBar"), "statusItemWithLength:", (-2f64,)); let b = get(i, "button"); tell(b, "setTarget:", (hand(),)); tell(b, "setAction:", (sel("chose:"),)); tell(b, "setIdentifier:", (ns(name).0,)); tell(b, "setToolTip:", (ns(words).0,)); tell(b, "setAccessibilityLabel:", (ns(words).0,)); let _: isize = send(b, "sendActionOn:", (1usize << 1 | 1 << 3,)); Item(Obj::of(i)) }
    /// One of the pictures in the app's own folder. The system colours it to suit the bar.
    pub fn face(&self, name: &str) { let m: P = send(class("NSImage"), "imageNamed:", (ns(name).0,)); if !m.is_null() { tell(m, "setTemplate:", (true,)); tell(get(self.0 .0, "button"), "setImage:", (m,)) } }
    /// A short menu under the item, for a right click. Each line is the words and the name `chose` hears.
    pub fn menu(&self, lines: &[(&str, &str)]) {
        let m = Obj::new("NSMenu"); for (words, does) in lines { let i = Obj::own(send(get(class("NSMenuItem"), "alloc"), "initWithTitle:action:keyEquivalent:", (ns(words).0, sel("chose:"), ns("").0))); tell(i.0, "setTarget:", (hand(),)); tell(i.0, "setIdentifier:", (ns(does).0,)); tell(m.0, "addItem:", (i.0,)) }
        // The item shows a menu only while it has one, and a plain click must keep opening the panel.
        tell(self.0 .0, "setMenu:", (m.0,)); tell(get(self.0 .0, "button"), "performClick:", (null_mut::<c_void>(),)); tell(self.0 .0, "setMenu:", (null_mut::<c_void>(),))
    }
    pub fn lit(&self, yes: bool) { tell(get(self.0 .0, "button"), "highlight:", (yes,)) } pub fn at(&self) -> Rect { let w = get(get(self.0 .0, "button"), "window"); if w.is_null() { Rect::default() } else { send(w, "frame", ()) } }
}
impl Drop for Item { fn drop(&mut self) { tell(get(class("NSStatusBar"), "systemStatusBar"), "removeStatusItem:", (self.0 .0,)) } }

// ---- web views ----
pub struct View(Obj);
impl View {
    /// A view that knows one kind of address besides the web's: `app:`, which the app answers itself. `keep` lets its page store things for next time. `eager` counts the click that brings it to the front.
    pub fn new(size: (f64, f64), keep: bool, eager: bool, back: u32) -> View {
        main_only(); let c = Obj::new("WKWebViewConfiguration"); tell(get(c.0, "preferences"), "setJavaScriptCanOpenWindowsAutomatically:", (false,)); if !keep { tell(c.0, "setWebsiteDataStore:", (get(class("WKWebsiteDataStore"), "nonPersistentDataStore"),)) } tell(c.0, "setURLSchemeHandler:forURLScheme:", (hand(), ns("app").0)); /* Work goes on at full speed behind other windows. */ tell(get(c.0, "preferences"), "setInactiveSchedulingPolicy:", (2isize,)); let k = if eager { make("BenchEager", "WKWebView", &[("acceptsFirstMouse:", heard::yes as _, "B@:@")]) } else { class("WKWebView") };
        let v: P = send(get(k, "alloc"), "initWithFrame:configuration:", (Rect { x: 0., y: 0., w: size.0, h: size.1 }, c.0)); tell(v, "setNavigationDelegate:", (hand(),)); tell(v, "setUIDelegate:", (hand(),)); tell(v, "setUnderPageBackgroundColor:", (colour(back).0,)); tell(v, "setAllowsLinkPreview:", (false,)); if cfg!(feature = "probe") { tell(v, "setInspectable:", (true,)) } View(Obj::own(v))
    }
    pub fn id(&self) -> usize { self.0 .0 as usize } pub fn load(&self, url: &str) { let u: P = send(class("NSURL"), "URLWithString:", (ns(url).0,)); let _: P = send(self.0 .0, "loadRequest:", (send::<_, P>(class("NSURLRequest"), "requestWithURL:", (u,)),)); } pub fn reload(&self) { let _: P = send(self.0 .0, "reload", ()); } pub fn zoom(&self, k: f64) { tell(self.0 .0, "setPageZoom:", (k,)) }
    /// Runs a line of script in its page.
    pub fn run(&self, code: &str) { tell(self.0 .0, "evaluateJavaScript:completionHandler:", (ns(code).0, null_mut::<c_void>())) }
    /// The same, and gives back what it came to, as text. For tests.
    #[cfg(feature = "probe")] pub fn hear(&self, code: &str, then: impl FnOnce(String) + 'static) { block(move |v, e| then(if e.is_null() { text(get(v, "description")) } else { format!("! {}", text(get(e, "description"))) }), |b| tell(self.0 .0, "evaluateJavaScript:completionHandler:", (ns(code).0, b))) }
    /// A picture of it as a PNG, whether or not it's on the screen. For tests.
    #[cfg(feature = "probe")] pub fn picture(&self, then: impl FnOnce(Vec<u8>) + 'static) { block(move |i, _| { let t = if i.is_null() { null_mut() } else { get(i, "TIFFRepresentation") }; if t.is_null() { return then(vec![]) } let r: P = send(class("NSBitmapImageRep"), "imageRepWithData:", (t,)); then(bytes(send(r, "representationUsingType:properties:", (4usize, dict(&[]).0)))) }, |b| tell(self.0 .0, "takeSnapshotWithConfiguration:completionHandler:", (null_mut::<c_void>(), b))) }
}
impl Drop for View { fn drop(&mut self) { let v = self.0 .0; tell(v, "stopLoading", ()); tell(v, "setNavigationDelegate:", (null_mut::<c_void>(),)); tell(v, "setUIDelegate:", (null_mut::<c_void>(),)); tell(v, "removeFromSuperview", ()) } }

// ---- pictures ----
#[link(name = "ImageIO", kind = "framework")] #[link(name = "CoreGraphics", kind = "framework")] #[link(name = "CoreFoundation", kind = "framework")] extern "C" { fn CGImageSourceCreateWithData(d: P, o: P) -> P; fn CGImageSourceCreateThumbnailAtIndex(s: P, i: usize, o: P) -> P; fn CGImageDestinationCreateWithData(d: P, kind: P, n: usize, o: P) -> P; fn CGImageDestinationAddImage(d: P, i: P, o: P); fn CGImageDestinationFinalize(d: P) -> bool; static kCGImageSourceCreateThumbnailFromImageAlways: P; static kCGImageSourceThumbnailMaxPixelSize: P; fn CFRelease(o: P); }
/// A small JPEG of a picture, at most `most` dots across. From any thread.
pub fn small(d: &[u8], most: u32) -> Option<Vec<u8>> { pool(|| unsafe { let num = |n: u32| Obj::of(send(class("NSNumber"), "numberWithUnsignedInt:", (n,))); let from = CGImageSourceCreateWithData(data(d).0, null_mut()); if from.is_null() { return None } let (yes, size) = (Obj::of(send(class("NSNumber"), "numberWithBool:", (true,))), num(most)); let i = CGImageSourceCreateThumbnailAtIndex(from, 0, dict(&[(kCGImageSourceCreateThumbnailFromImageAlways, yes.0), (kCGImageSourceThumbnailMaxPixelSize, size.0)]).0); CFRelease(from); if i.is_null() { return None } let out = Obj::new("NSMutableData"); let to = CGImageDestinationCreateWithData(out.0, ns("public.jpeg").0, 1, null_mut()); let ok = !to.is_null() && { CGImageDestinationAddImage(to, i, null_mut()); let ok = CGImageDestinationFinalize(to); CFRelease(to); ok }; CFRelease(i); ok.then(|| bytes(out.0)) }) }
