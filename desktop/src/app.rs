//! The app a person sees: a window with the page in it, an item in the top bar, and a small panel under that. Closing the window leaves the rest running, and takes the Dock icon with it.
use crate::{brain::{Brain, Host}, cocoa::{self, after, later, Ask, Awake, Did, Ears, Item, Rect, Reply, Task, View, Way, Window}, desk::{self, arg}, door::Door, lend::{folder, put, quote, Room}, pipe, port, resources, site, tunnel::Shelf, update};
use std::{cell::{Cell, RefCell}, collections::HashMap, fs::{self, File, OpenOptions}, io::Write, path::{Path, PathBuf}, rc::Rc, sync::{mpsc::{channel, Sender}, Arc, Mutex}, time::{Duration, Instant}};

/// The copy that tests drive stays out of the person's way: no Dock icon, nothing on the screen, nothing taken to the front, and nothing kept for next time.
const TEST: bool = cfg!(feature = "probe");
/** The colour of the page's own top edge, so that the title bar looks like part of it. */ const BACK: u32 = 0x1a1b1d; const HOME: &str = "app://localhost/bench.html"; const PANEL: &str = "app://localhost/panel.html"; const WIDE: f64 = 348.;
/// How long a page is kept after its window has gone, so that coming back is instant. After that its memory is given back.
const LINGER: Duration = Duration::from_secs(600); const BRIEFLY: Duration = Duration::from_secs(120);

/// A window with a web view in it.
struct Pane { w: Window, v: View, /** Its page has loaded. */ up: Cell<bool>, /** When it was put away. */ gone: Cell<Option<Instant>>, /** How often its page has fallen over lately. */ falls: Cell<u32> }
/// Work for the wind tunnel's thread, and the number of whoever's waiting.
enum Sum { Do(u64, String, String, Vec<u8>), Clear }

pub struct App { wire: Arc<Wire>, room: Room, files: site::Files, brain: Brain, item: RefCell<Option<Item>>, main: RefCell<Option<Rc<Pane>>>, panel: RefCell<Option<Rc<Pane>>>, /** Height the panel's page asked for. */ tall: Cell<f64>, /** The panel opened by itself, so a click elsewhere doesn't close it. */ held: Cell<bool>, /** What the panel should start on. */ first: Cell<&'static str>, waiting: RefCell<HashMap<u64, Task>>, last: Cell<u64>, busy: Cell<(usize, usize)>, awake: RefCell<Option<Awake>>, sums: Sender<Sum>, shrunk: Arc<desk::Shrunk>, /** Folders files may go in, because the person chose them or they were made just now. */ mine: RefCell<Vec<PathBuf>>, zoom: Cell<f64>, unfull: Cell<bool>, /** Started for an AI app, in the top bar only. */ quiet: bool, born: Instant, /** It has started, so it can open windows. */ up: Cell<bool>, /** What to open as soon as it can. */ wish: RefCell<Option<String>>, /** A newer copy, fetched and checked. */ next: RefCell<Option<update::Ready>>, /** It's being looked for. */ seeking: Cell<bool>, /** They've been asked about it already, so it isn't brought up again by itself. */ offered: Cell<bool> }
thread_local! { static APP: RefCell<Option<Rc<App>>> = const { RefCell::new(None) }; }
fn here() -> Option<Rc<App>> { APP.with(|a| a.borrow().clone()) }
/// Does something with the app on its own thread, from any other.
fn with(f: impl FnOnce(&Rc<App>) + Send + 'static) { later(move || if let Some(a) = here() { f(&a) }) }

/// The door's side of the app: what it has to say goes to the main thread, and into a file for looking into problems.
struct Wire(Mutex<Option<File>>);
impl Wire { fn new(room: &Room) -> Wire { let p = room.bench.join("log.txt"); let big = fs::metadata(&p).is_ok_and(|m| m.len() > 1 << 20); let mut o = OpenOptions::new(); o.create(true); if big { o.write(true).truncate(true); } else { o.append(true); } use std::os::unix::fs::OpenOptionsExt; Wire(Mutex::new(o.mode(0o600).open(p).ok())) } }
impl Host for Wire {
    fn log(&self, words: &str) { if let Some(f) = &mut *self.0.lock().unwrap() { let _ = writeln!(f, "{} {words}", cocoa::clock()); } }
    fn news(&self, busy: usize, clients: usize) { with(move |a| a.news(busy, clients)) } fn show(&self, _: &str) { with(|a| { if a.panel().is_none_or(|p| p.gone.get().is_some()) { a.first.set("code"); a.drop_down(true) } }) } fn copy(&self, text: &str, secret: bool) { let t = text.to_string(); with(move |a| if TEST { let _ = put(&a.room.bench.join("copied"), t.as_bytes()); } else { cocoa::copy(&t, secret) }) } fn answer(&self, n: u64, text: &str) { let t = text.to_string(); with(move |a| a.reply(n, Ok(t.into_bytes()))) } fn open(&self) { with(|a| a.open(None)) }
    fn mind(&self) { with(|a| if let Some(m) = a.main() { m.v.run("globalThis.benchDesk?.mind()") }) }
    fn visit(&self, to: &str) { let t = to.to_string(); with(move |a| a.visit(&t)) }
}

/// Somebody opened the app while it was running. If it's the same copy it only has to show its window. If it's another copy, such as a newer one, they're asked which they want, and this one takes over if they say so.
fn swap(room: &Room, lock: &File) -> bool {
    let (me, other) = (std::env::current_exe().and_then(|p| p.canonicalize()).unwrap_or_default(), fs::read_to_string(room.bench.join("lock")).ok().and_then(|n| { let n = n.trim().parse().ok()?; Some((n, cocoa::program(n)?)) }).filter(|o| o.1.ends_with("Contents/MacOS/Bench")));
    let Some((pid, at)) = other.filter(|o| o.1 != me) else { pipe::show(&room.bench); return false }; let ask = |words: &str, buttons: &[&str]| { if TEST { let _ = put(&room.bench.join("asked"), words.as_bytes()); if std::env::var_os("BENCH_ASK").is_none() { return std::env::var_os("BENCH_NO").is_none() } } else { cocoa::in_dock(true); cocoa::front() } let said = Rc::new(Cell::new(1)); let s = said.clone(); cocoa::ask(None, words, buttons, move |i| s.set(i)); said.get() == 0 };
    if !ask(&another(&at, &me, &room.home), &["Use This One", "Show the Other"]) { if !TEST { cocoa::in_dock(false) } pipe::show(&room.bench); return false }
    cocoa::ask_to_quit(pid); for _ in 0..200 { if lock.try_lock().is_ok() { return true } std::thread::sleep(Duration::from_millis(50)) } ask("The other copy didn't quit. Quit it from its face in the top bar, then open this one again.", &["OK"]); false
}
/// Before 0.6.0 the app went by another name, and the system keeps what a page stores under the app's name. It's copied across once, before any page opens. The old one is left where it is.
fn carry_over(home: &Path, id: &str) {
    let kept = home.join("Library/WebKit"); let (from, to, part) = (kept.join("local.bench.desktop"), kept.join(id), kept.join(format!("{id}.part")));
    if id != "io.github.swiftyos.thebench" || to.exists() || !from.is_dir() { return }
    // Copied beside it first, so a copy that stops halfway is never taken for a whole one.
    let _ = fs::remove_dir_all(&part); if std::process::Command::new("/usr/bin/ditto").arg(&from).arg(&part).status().is_ok_and(|s| s.success()) { let _ = fs::rename(&part, &to); }
}

/// Which copy is which: where the open one is, and whether this one is newer.
fn another(at: &Path, me: &Path, home: &Path) -> String {
    let made = |p: &Path| fs::metadata(p).and_then(|m| m.modified()).ok(); let age = match (made(at), made(me)) { (Some(a), Some(b)) if b > a + Duration::from_secs(2) => " This one is newer.", (Some(a), Some(b)) if a > b + Duration::from_secs(2) => " This one is older.", _ => "" }; let dir = at.ancestors().nth(4).unwrap_or(at); let dir = dir.strip_prefix(home).map_or(dir.to_string_lossy().into_owned(), |d| format!("~/{}", d.display()));
    format!("Use this copy of the Bench instead? Another one is open already, in {dir}.{age} Both have the same designs. An AI app that's connected now will have to connect again.")
}

/// Runs the app. `quiet` starts it in the top bar only, which is how --mcp starts it.
pub fn run(quiet: bool) -> Result<(), String> {
    let room = Room::here(); let bad = |e: std::io::Error| format!("The Bench's folder can't be used: {e}"); folder(&room.bench).map_err(bad)?; cocoa::more_files();
    // One at a time. The second one asks the first for its window and goes. The file has the number of the one that's running in it.
    let mut lock = OpenOptions::new().create(true).write(true).truncate(false).open(room.bench.join("lock")).map_err(bad)?; if lock.try_lock().is_err() && (quiet || !swap(&room, &lock)) { return Ok(()) } let _ = lock.set_len(0).and_then(|_| write!(lock, "{}", std::process::id()));
    carry_over(&room.home, &cocoa::identifier());
    let sock = pipe::open(&room.bench).map_err(bad)?; let files = site::files(&resources().join("page")); let seen = files.clone(); let wire = Arc::new(Wire::new(&room)); let tools = fs::read_to_string(resources().join("tools.json")).map_err(|e| format!("The app isn't whole: {e}"))?;
    let log = wire.clone(); let brain = Brain::start(resources().join("door.js"), room.clone(), wire, None, move |f| Door::open(seen, Some(sock), f)).map_err(bad)?; let me = std::env::current_exe().unwrap_or_default();
    let ports = std::env::var("BENCH_MODEL_PORTS").ok().filter(|p| TEST && p.bytes().all(|b| b.is_ascii_digit() || b == b',')).map_or(String::new(), |p| format!(",\"ports\":[{p}]"));
    brain.tell("begin", vec![format!("{{\"port\":{},\"app\":{},\"tools\":{tools},\"models\":{},\"rest\":{}{ports}}}", port(), quote(&me.to_string_lossy()), quote(&room.bench.join("models").to_string_lossy()), std::env::var("BENCH_REST").ok().and_then(|r| r.parse().ok()).unwrap_or(300_000u32)).into()]);
    let (sums, jobs) = channel::<Sum>(); std::thread::Builder::new().name("sums".into()).spawn(move || { let mut shelf = Shelf::default(); for j in jobs { match j { Sum::Clear => shelf = Shelf::default(), Sum::Do(n, what, query, body) => { let r = desk::tunnel(&shelf, &what, &query, body); with(move |a| a.reply(n, r)) } } } }).map_err(bad)?;
    let zoom = fs::read_to_string(room.bench.join("window")).ok().and_then(|t| t.lines().nth(1)?.parse().ok()).filter(|z| (0.5..=3.).contains(z)).unwrap_or(1.);
    let a = Rc::new(App { wire: log, room, files, brain, item: RefCell::new(None), main: RefCell::new(None), panel: RefCell::new(None), tall: Cell::new(300.), held: Cell::new(false), first: Cell::new(""), waiting: RefCell::default(), last: Cell::new(0), busy: Cell::new((0, 0)), awake: RefCell::new(None), sums, shrunk: Arc::default(), mine: RefCell::new(vec![]), zoom: Cell::new(zoom), unfull: Cell::new(false), quiet, born: Instant::now(), up: Cell::new(false), wish: RefCell::new(None), next: RefCell::new(None), seeking: Cell::new(false), offered: Cell::new(false) });
    APP.with(|x| *x.borrow_mut() = Some(a.clone())); cocoa::run(a); drop(lock); Ok(())
}

impl App {
    fn main(&self) -> Option<Rc<Pane>> { self.main.borrow().clone() } fn panel(&self) -> Option<Rc<Pane>> { self.panel.borrow().clone() }
    fn pane(&self, wide: (f64, f64), url: &str, w: Window, eager: bool, round: f64) -> Rc<Pane> { let v = View::new(wide, !eager && (!TEST || std::env::var_os("BENCH_KEEP").is_some()), eager, BACK); w.hold(&v, round); v.load(url); Rc::new(Pane { w, v, up: Cell::new(false), gone: Cell::new(None), falls: Cell::new(0) }) }

    // ---- the window ----
    /// Opens the window, on a design if there's one to open: `d=` and its file's name, or a whole one that came in an address. It's shown when its page has something to show.
    pub fn open(self: &Rc<Self>, design: Option<&str>) {
        if !TEST { cocoa::in_dock(true) } if let Some(m) = self.main() { m.gone.set(None); if let Some(d) = design { if m.up.get() { m.v.run(&format!("(function f(n) {{ if (globalThis.benchDesk) benchDesk.go({}); else if (n) setTimeout(() => f(n - 1), 50) }})(200)", quote(d))) } else { m.v.load(&format!("{HOME}#{d}")) } } if m.up.get() { /* The Dock needs a moment to take in that there's an app to bring forward. */ after(40, || if let Some(a) = here() { if let Some(m) = a.main().filter(|m| m.gone.get().is_none()) { a.show(&m) } }) } return }
        let size = (1280., 840.); let w = Window::new("The Bench", size, (800., 560.), BACK); let place = fs::read_to_string(self.room.bench.join("window")).ok().and_then(|t| t.lines().next().map(str::to_string)).unwrap_or_default(); if !place.is_empty() { w.put(&place) }
        let m = self.pane(size, &design.map_or(HOME.into(), |d| format!("{HOME}#{d}")), w, false, 0.); m.v.zoom(self.zoom.get()); *self.main.borrow_mut() = Some(m); after(2000, || if let Some(a) = here() { if let Some(m) = a.main() { if !m.up.replace(true) && m.gone.get().is_none() { a.show(&m) } } });
    }
    fn show(&self, m: &Pane) { if TEST { return } m.w.raise(); m.w.show(true); cocoa::front() }
    /// Puts the window away. Its page is kept for a while, in case it's wanted again.
    fn shut(&self) {
        let Some(m) = self.main() else { return }; if m.w.full() { self.unfull.set(true); return m.w.unfull() } self.remember(); m.w.hide(); m.gone.set(Some(Instant::now())); if !TEST { cocoa::in_dock(false) } self.let_go(&self.main, LINGER);
        // The first time, it says where it went.
        let told = self.room.bench.join("told"); if !told.exists() { let _ = put(&told, b"The window has been closed once, so the person knows about the top bar.\n"); self.first.set("closed"); if let Some(a) = here() { a.drop_down(true) } }
    }
    fn let_go(&self, _: &RefCell<Option<Rc<Pane>>>, wait: Duration) { let wait = std::env::var("BENCH_LINGER").ok().filter(|_| TEST).and_then(|w| w.parse().ok()).map_or(wait, Duration::from_millis); after(wait.as_millis() as u64 + 50, move || if let Some(a) = here() { for p in [&a.main, &a.panel] { let old = p.borrow().as_ref().is_some_and(|p| p.gone.get().is_some_and(|t| t.elapsed() >= wait)); if old { let x = p.borrow_mut().take(); drop(x) } } }) }
    fn remember(&self) { if let Some(m) = self.main() { let _ = put(&self.room.bench.join("window"), format!("{}\n{}\n", m.w.place(), self.zoom.get()).as_bytes()); } }
    fn grow(&self, k: f64) { let z = if k == 0. { 1. } else { (self.zoom.get() * k).clamp(0.5, 3.) }; self.zoom.set(z); if let Some(m) = self.main() { m.v.zoom(z) } self.remember() }

    // ---- the panel ----
    /// Opens the panel under the item in the top bar. `held` means it opened by itself, so it leaves the keyboard alone and stays until it's dealt with.
    pub fn drop_down(self: &Rc<Self>, held: bool) {
        self.held.set(held); if let Some(p) = self.panel() { p.gone.set(None); if p.up.get() { p.v.run(&format!("globalThis.news?.({})", quote(self.first.take()))); self.hang(&p, !held) } return }
        let size = (WIDE, self.tall.get()); let first = self.first.take(); let p = self.pane(size, &format!("{PANEL}#{first}"), Window::panel(size, BACK), true, 14.); *self.panel.borrow_mut() = Some(p); after(2000, || if let Some(a) = here() { if let Some(p) = a.panel() { if !p.up.replace(true) && p.gone.get().is_none() { a.hang(&p, !a.held.get()) } } });
    }
    fn fit(&self, p: &Pane) { let item = self.item.borrow().as_ref().map_or(Rect::default(), |i| i.at()); p.w.set(under(item, &cocoa::screens(), WIDE, self.tall.get())) }
    fn hang(&self, p: &Pane, typing: bool) { self.fit(p); if TEST { return } p.w.show(typing); if let Some(i) = &*self.item.borrow() { i.lit(true) } }
    fn put_away(&self) { if let Some(p) = self.panel() { if p.gone.get().is_some() { return } p.w.hide(); p.gone.set(Some(Instant::now())); self.held.set(false); if let Some(i) = &*self.item.borrow() { i.lit(false) } self.let_go(&self.panel, BRIEFLY) } }

    // ---- newer versions ----
    /// Looks for one and fetches it, on a thread of its own. `asked` means a person is waiting to hear, even that there's nothing.
    fn seek(&self, asked: bool) {
        if self.next.borrow().is_some() { if asked { self.offer() } return }
        let Some(from) = update::Source::new() else { return }; if self.seeking.replace(true) { return } let (dir, now) = (self.room.bench.join("update"), version());
        std::thread::spawn(move || { let found = update::find(&from, now).and_then(|n| n.map(|n| update::fetch(&from, &dir, n)).transpose()); with(move |a| { a.seeking.set(false); match found {
            Ok(Some(r)) => { a.wire.log(&format!("version {} is ready to install", r.version)); *a.next.borrow_mut() = Some(r); if let Some(m) = a.main() { m.v.run("globalThis.benchDesk?.update()") } if asked || a.showing() { a.offer() } }
            Ok(None) => if asked { a.say(&format!("You have the newest version. It's {now}.")) }
            Err(why) => { a.wire.log(&format!("looking for a newer version: {why}")); if asked { a.say(&format!("Couldn't get a newer version. {why}")) } }
        } }) });
    }
    /// Now, and every six hours after.
    fn keep_seeking(&self) { self.seek(false); after(6 * 3600 * 1000, || if let Some(a) = here() { a.keep_seeking() }) }
    fn showing(&self) -> bool { self.main().is_some_and(|m| m.up.get() && m.gone.get().is_none()) }
    fn say(&self, words: &str) { if TEST { let _ = put(&self.room.bench.join("said"), words.as_bytes()); return } cocoa::front(); let m = self.main(); cocoa::ask(m.as_ref().map(|m| &m.w), words, &["OK"], |_| {}) }
    /// Asks whether to put the new one in now.
    fn offer(&self) {
        let Some(v) = self.next.borrow().as_ref().map(|r| r.version.clone()) else { return }; self.offered.set(true);
        let (busy, clients) = self.busy.get(); let ai = if busy + clients == 0 { "" } else { " A connected AI app will have to connect again." };
        let words = format!("Update the Bench to version {v}? It's downloaded and checked. The Bench will close and open again. Your designs stay as they are.{ai}");
        if TEST { let _ = put(&self.room.bench.join("offered"), words.as_bytes()); if std::env::var_os("BENCH_NO").is_none() { after(50, || if let Some(a) = here() { a.update() }) } return }
        cocoa::front(); let m = self.main(); cocoa::ask(m.as_ref().map(|m| &m.w), &words, &["Update and Restart", "Later"], |i| if i == 0 { if let Some(a) = here() { a.update() } })
    }
    fn update(&self) {
        let done = std::env::current_exe().and_then(|p| p.canonicalize()).map_err(|e| e.to_string()).and_then(|exe| { let app = update::own(&exe)?.to_path_buf(); let next = self.next.borrow(); let r = next.as_ref().ok_or("There's nothing to install.")?; update::place(r, &app, update::Source::new().is_none_or(|s| s.signed))?; Ok(app) });
        match done { Ok(app) => { self.wire.log("updated, and starting again"); if !TEST { update::reopen(&app) } cocoa::quit() } Err(why) => { self.wire.log(&format!("the update didn't go in: {why}")); self.say(&format!("The update didn't go in. {why}")) } }
    }

    // ---- what the door says ----
    fn news(&self, busy: usize, clients: usize) {
        let was = self.busy.replace((busy, clients)); let mut held = self.awake.borrow_mut(); if busy > 0 && held.is_none() { *held = Some(Awake::new("An AI app is using the Bench's tools")) } else if busy == 0 { *held = None } if (was.0 > 0) != (busy > 0) { if let Some(i) = &*self.item.borrow() { i.face(if busy > 0 { "busy" } else { "bar" }) } }
        if let Some(p) = self.panel().filter(|p| p.gone.get().is_none()) { p.v.run("globalThis.news?.()") } if busy < was.0 { self.look() }
    }
    /// Something may have changed on the disk, so the page should look again.
    fn look(&self) { if let Some(m) = self.main().filter(|m| m.gone.get().is_none()) { m.v.run("globalThis.benchDesk?.look()") } }

    /// Hands over an address that makes some other app add the Bench, or the file that does the same for Claude, or the page to the browser. Nothing else is opened this way.
    fn visit(&self, to: &str) {
        let file = Path::new(to); let ours = file.parent() == Some(self.room.bench.as_path()) && to.ends_with(".mcpb"); let page = to.strip_prefix("http://127.0.0.1:").and_then(|r| r.split_once('/')).is_some_and(|(p, rest)| p.bytes().all(|b| b.is_ascii_digit()) && rest == "bench.html");
        if !ours && !page && !["vscode:", "cursor:", "lmstudio:"].iter().any(|s| to.starts_with(s)) { return } if TEST { let _ = put(&self.room.bench.join("browsed"), to.as_bytes()); } else if ours { cocoa::open_file(file) } else { cocoa::browse(to) }
    }
    /// What only the system can say, for the panel: which apps here can be asked to add the Bench by themselves, and whether it starts at login.
    fn around(&self) -> String {
        let can: Vec<String> = if TEST { std::env::var("BENCH_CAN").unwrap_or_default().split(',').filter(|c| !c.is_empty()).map(quote).collect() } else { able().iter().map(|c| quote(c)).collect() };
        format!("{{\"can\":[{}],\"login\":{}}}", can.join(","), quote(self.login(None).as_deref().unwrap_or("off")))
    }
    /// Whether it starts at login: "on", "off", or "ask" while the system waits for the person to allow it. Tests only pretend.
    fn login(&self, set: Option<bool>) -> Result<String, String> {
        let pretend = self.room.bench.join("login"); if TEST { if let Some(y) = set { let _ = if y { put(&pretend, b"on") } else { fs::remove_file(&pretend) }; } return Ok(if pretend.exists() { "on" } else { "off" }.into()) }
        if let Some(y) = set { if cocoa::at_login() != Some(y) { cocoa::set_at_login(y)? } } Ok(match cocoa::at_login() { Some(true) => "on", Some(false) => "off", None => "ask" }.into())
    }

    // ---- what the pages ask ----
    fn wait(&self, t: Task) -> u64 { let n = self.last.get() + 1; self.last.set(n); self.waiting.borrow_mut().insert(n, t); n }
    fn reply(&self, n: u64, r: Result<Vec<u8>, String>) { let t = self.waiting.borrow_mut().remove(&n); if let Some(t) = t { done(t, r) } }
    fn designs(&self) -> PathBuf { self.room.bench.join("designs") }
    /// Things either page may ask. The rest belongs to one of them.
    fn verb(self: &Rc<Self>, main: bool, verb: &str, q: &str, body: Vec<u8>, t: Task) {
        let text = |t: String| Ok(t.into_bytes()); let ok = || Ok(vec![]); let r: Result<Vec<u8>, String> = match (verb, main) {
            ("designs", _) => { let (n, dir, most, s) = (self.wait(t), self.designs(), arg(q, "most").parse().unwrap_or(200), self.shrunk.clone()); std::thread::spawn(move || { let l = desk::designs(&dir, most, &s); with(move |a| a.reply(n, Ok(l.into_bytes()))) }); return }
            ("about", _) => text(format!("{{\"version\":\"{}\",\"folder\":{}}}", version(), quote(&desk::usual(&self.room).to_string_lossy()))),
            /* The version that's waiting, if one is. */ ("update", true) => text(self.next.borrow().as_ref().map_or(String::new(), |r| r.version.clone())), ("update/offer", true) => { self.offer(); ok() }
            ("design/put" | "design/pic" | "design/gone", true) => desk::keep(&self.designs(), if verb == "design/put" && !arg(q, "fresh").is_empty() { "new" } else { &verb[7..] }, &arg(q, "id"), &body).map(|_| vec![]),
            ("tools", true) => Ok(fs::read(self.room.bench.join("workshop.json")).unwrap_or_default()), ("tools/put", true) => desk::tick(&self.room.bench, &body).map(|_| vec![]),
            ("save/new", true) => { let to = arg(q, "in"); let root = if to.is_empty() { Ok(desk::usual(&self.room)) } else if self.mine.borrow().iter().any(|m| m.as_path() == Path::new(&to)) { Ok(PathBuf::from(to)) } else { Err("Nobody chose that folder.".to_string()) }; root.and_then(|r| desk::fresh(&r, &arg(q, "name"))).map(|p| { let s = p.to_string_lossy().into_owned(); self.mine.borrow_mut().push(p); s.into_bytes() }) }
            ("save/file", true) => { let to = PathBuf::from(arg(q, "in")); if self.mine.borrow().contains(&to) { desk::drop_in(&to, &arg(q, "name"), &body).map(|p| p.to_string_lossy().into_owned().into_bytes()) } else { Err("That folder isn't one of ours.".into()) } }
            ("choose", true) => { let n = self.wait(t); if TEST { let c = std::env::var("BENCH_CHOICE").unwrap_or_default(); if !c.is_empty() { self.mine.borrow_mut().push((&c).into()) } return self.reply(n, text(c)) } cocoa::choose(self.main().as_ref().map(|m| &m.w), move |p| if let Some(a) = here() { if let Some(p) = &p { a.mine.borrow_mut().push(p.clone()) } a.reply(n, text(p.map_or(String::new(), |p| p.to_string_lossy().into_owned()))) }); return }
            ("reveal", true) => { let p = PathBuf::from(arg(q, "path")); if self.mine.borrow().iter().any(|m| p.starts_with(m)) && p.components().all(|c| c != std::path::Component::ParentDir) { if !TEST { cocoa::reveal(&p) } ok() } else { Err("That isn't something the Bench saved.".into()) } }
            ("connect", true) => { self.first.set("connect"); self.drop_down(false); ok() }
            (v, true) if v.starts_with("tunnel.") => { let _ = self.sums.send(Sum::Do(self.wait(t), v.into(), q.into(), body)); return }
            ("open", false) => { let d = arg(q, "id"); self.put_away(); self.open(Some(format!("d={d}")).filter(|_| desk::named(&d)).as_deref()); ok() } ("folder", false) => { let _ = folder(&self.designs()); if !TEST { cocoa::reveal(&self.designs()) } self.put_away(); ok() } ("hide", false) => { self.put_away(); ok() } ("quit", false) => { after(50, cocoa::quit); ok() }
            ("tall", false) => { self.tall.set(arg(q, "h").parse().unwrap_or(300.0f64).clamp(120., 900.)); if let Some(p) = self.panel() { let new = !p.up.replace(true); if p.gone.get().is_none() { if new { self.hang(&p, !self.held.get()) } else { self.fit(&p) } } } ok() }
            ("mind/folder", _) => { let d = self.room.bench.join("models"); let _ = folder(&d); if !TEST { cocoa::reveal(&d) } if !main { self.put_away() } ok() }
            // The panel may ask the door anything, and the page only about the model.
            (v, m) if v.starts_with("panel/") && (!m || v.starts_with("panel/mind/")) => { let body = if v == "panel/now" { self.around() } else { String::from_utf8_lossy(&body).into_owned() }; let n = self.wait(t); return self.brain.tell("panel", vec![(n as f64).into(), v[6..].into(), body.into()]) }
            ("login", false) => self.login(Some(arg(q, "on") == "1")).map(|s| s.into_bytes()),
            _ => Err(format!("There's no {verb}.")),
        }; done(t, r)
    }
    /// Quitting takes the tools away from whoever is using them, so it asks first when somebody is.
    fn quit(&self) { let (busy, clients) = self.busy.get(); if busy + clients == 0 || TEST { return cocoa::quit() } let m = self.main(); cocoa::front(); cocoa::ask(m.as_ref().map(|m| &m.w), if busy > 0 { "Quit the Bench? An AI app is running one of its tools, and that will stop." } else { "Quit the Bench? An AI app is connected, and will lose its tools. Closing the window leaves them running in the top bar." }, &["Quit", "Cancel"], |i| if i == 0 { cocoa::quit() }) }
}
/// The apps here that can be asked to add the Bench by themselves.
fn able() -> Vec<&'static str> { [("claude-desktop", cocoa::file_opener("mcpb")), ("vs-code", cocoa::opener("vscode:")), ("cursor", cocoa::opener("cursor:")), ("lm-studio", cocoa::opener("lmstudio:"))].into_iter().filter(|c| c.1.as_deref().is_some_and(installed)).map(|c| c.0).collect() }
/// The design inside an address made for the app, such as bench-design:m=…, if that's all there is in it.
fn shared(url: &str) -> Option<&str> { let to = url.strip_prefix("bench-design:")?.trim_start_matches(['/', '#']); let (kind, code) = to.split_once('=')?; (["m", "c", "b"].contains(&kind) && (8..100_000).contains(&code.len()) && code.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')).then_some(to) }
/// Whether that's an app somebody installed. The system also knows of copies that an updater left in a cache, or that are on a disk image.
fn installed(app: &Path) -> bool { app.components().any(|c| c.as_os_str() == "Applications") }
/// This copy's version, from when it was built.
fn version() -> &'static str { option_env!("BENCH_VERSION").unwrap_or("0") }
fn done(t: Task, r: Result<Vec<u8>, String>) { let (s, k, d) = match r { Ok(d) => (200, "application/octet-stream", d), Err(e) => (400, "text/plain; charset=utf-8", e.into_bytes()) }; t.answer(s, &[("Content-Type", k), ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff")], &d) }
/// Where a panel of this size goes: just under the item, and never off the side or the bottom of its screen. Heights are measured from the bottom, the way the system does it.
fn under(item: Rect, screens: &[Rect], w: f64, h: f64) -> Rect { let mid = item.x + item.w / 2.; let s = screens.iter().find(|s| item.w > 0. && mid >= s.x && mid <= s.x + s.w && item.y >= s.y && item.y <= s.y + s.h + 60.).or(screens.first()).copied().unwrap_or(Rect { x: 0., y: 0., w: 1440., h: 860. }); let mid = if item.w > 0. { mid } else { s.x + s.w }; let top = if item.w > 0. { item.y.min(s.y + s.h) } else { s.y + s.h } - 4.; let h = h.min(top - s.y - 8.); Rect { x: (mid - w / 2.).clamp(s.x + 8., (s.x + s.w - w - 8.).max(s.x + 8.)).round(), y: (top - h).round(), w, h: h.round() } }

impl Ears for App {
    fn ready(&self) {
        const GAP: cocoa::Line = ("", "", ""); cocoa::menus(&[
            ("Bench", &[("About The Bench", "orderFrontStandardAboutPanel:", ""), ("Check for Updates…", "app.update", ""), GAP, ("Connect an AI…", "panel.connect", ""), GAP, ("Hide The Bench", "hide:", "h"), ("Hide Others", "hideOtherApplications:", "~h"), ("Show All", "unhideAllApplications:", ""), GAP, ("Quit The Bench", "app.quit", "q")]),
            ("File", &[("Show Designs in Finder", "app.folder", ""), GAP, ("Close", "performClose:", "w")]),
            ("Edit", &[("Undo", "undo:", "z"), ("Redo", "redo:", "Z"), GAP, ("Cut", "cut:", "x"), ("Copy", "copy:", "c"), ("Paste", "paste:", "v"), ("Select All", "selectAll:", "a")]),
            ("View", &[("Reload", "page.reload", "r"), GAP, ("Actual Size", "zoom.none", "0"), ("Zoom In", "zoom.in", "+"), (".Zoom In", "zoom.in", "="), ("Zoom Out", "zoom.out", "-"), GAP, ("Enter Full Screen", "toggleFullScreen:", "^f")]),
            ("Window", &[("Minimise", "performMiniaturize:", "m"), ("Zoom", "performZoom:", ""), GAP, ("Bring All to Front", "arrangeInFront:", "")]),
        ]); if !TEST { let i = Item::new("bar", "The Bench"); i.face("bar"); *self.item.borrow_mut() = Some(i) }
        // At login it stays in the top bar, the same as when an AI app starts it.
        self.up.set(true); let to = self.wish.take(); if to.is_some() || (!self.quiet && !cocoa::from_login()) { if let Some(a) = here() { a.open(to.as_deref()) } }
        // A few seconds in, so that opening isn't held up.
        after(if TEST { 500 } else { 8000 }, || if let Some(a) = here() { if let Ok(exe) = std::env::current_exe().and_then(|p| p.canonicalize()) { if let Ok(app) = update::own(&exe) { update::tidy(app, &a.room.bench.join("update")) } } a.keep_seeking() });
    }
    /// Two AI apps that start the Bench at the same moment come out here as well, because the system then asks the first copy to show itself. Nobody asked for a window, so none opens.
    fn again(&self) { if self.quiet && self.born.elapsed() < Duration::from_secs(5) { return } if let Some(a) = here() { a.open(None) } }
    /// It's opened the way a shared link is in a browser, where the page looks at every part of it first. The link that started the app comes before the app is ready for it.
    fn link(&self, url: &str) { if let (Some(to), Some(a)) = (shared(url), here()) { if self.up.get() { a.open(Some(to)) } else { *self.wish.borrow_mut() = Some(to.into()) } } }
    fn leaving(&self) { self.remember(); let _ = fs::remove_file(pipe::path(&self.room.bench)); }
    fn chose(&self, what: &str) { let Some(a) = here() else { return }; let p = self.panel(); match what {
        // A click on the item takes the keyboard from the panel, which closes it. The same click mustn't open it again.
        "bar" if cocoa::right_click() => { self.put_away(); if let Some(i) = &*self.item.borrow() { i.menu(&[("Open The Bench", "app.open"), ("Quit The Bench", "app.quit")]) } }
        "app.open" => a.open(None),
        "bar" => match p.and_then(|p| p.gone.get().map(|t| t.elapsed()).or(Some(Duration::MAX))) { Some(Duration::MAX) => self.put_away(), Some(t) if t < Duration::from_millis(250) => {} _ => a.drop_down(false) },
        "app.update" => self.seek(true), "panel.hide" => self.put_away(), "panel.connect" => { self.first.set("connect"); a.drop_down(false) } "app.quit" => self.quit(), "app.folder" => { let _ = folder(&self.designs()); if !TEST { cocoa::reveal(&self.designs()) } } "page.reload" => if let Some(m) = self.main() { m.v.reload() }, "zoom.none" => self.grow(0.), "zoom.in" => self.grow(1.1), "zoom.out" => self.grow(1. / 1.1), _ => {}
    } }
    fn window(&self, w: usize, did: Did) { if self.main().is_some_and(|m| m.w.id() == w) { match did { Did::Close => self.shut(), Did::LeaveFull if self.unfull.take() => self.shut(), Did::Front => { self.look(); /* Found while the window was away. */ if !self.offered.get() { self.offer() } } _ => {} } } else if did == Did::Back && !self.held.get() && self.panel().is_some_and(|p| p.w.id() == w) { self.put_away() } }
    fn asked(&self, a: Ask) {
        #[cfg(feature = "probe")] if std::env::var_os("BENCH_TRACE").is_some() { eprintln!("{} {} from {} mark {:?} {} bytes", a.method, a.url, a.from, a.mark, a.body.len()) }
        let rest = a.url.strip_prefix("app://localhost").unwrap_or("").split('#').next().unwrap_or(""); let (path, q) = rest.split_once('?').unwrap_or((rest, "")); let main = self.main().is_some_and(|m| m.v.id() == a.view); let known = main || self.panel().is_some_and(|p| p.v.id() == a.view);
        let Some(verb) = path.strip_prefix("/~/") else { let f = self.files.get(path).filter(|_| known && a.method == "GET").and_then(|(p, k)| Some((fs::read(p).ok()?, *k))); return match f { Some((d, k)) => a.task.answer(200, &[("Content-Type", k), ("Content-Security-Policy", site::rules(k)), ("X-Content-Type-Options", "nosniff")], &d), None => a.task.answer(404, &[], b"") } };
        // A picture is the one thing that may be asked for without the header, because an image can't send one.
        if a.method == "GET" { let p = verb.strip_prefix("designs/").and_then(|n| n.strip_suffix(".png")).filter(|n| known && desk::named(n)).and_then(|n| fs::read(self.designs().join(format!("{n}.png"))).ok()); return match p { Some(d) => a.task.answer(200, &[("Content-Type", "image/png"), ("Cache-Control", "no-store")], &d), None => a.task.answer(404, &[], b"") } }
        if !known || a.method != "POST" || a.mark != "1" || !a.from.starts_with("app://localhost/") { return a.task.answer(403, &[], b"") } if let Some(me) = here() { me.verb(main, verb, q, a.body, a.task) }
    }
    /// The window never leaves the app. A link to somewhere else opens in the person's own browser, and only if they clicked it.
    fn way(&self, view: usize, to: &str, main: bool, clicked: bool) -> Way { let page = to.split(['?', '#']).next().unwrap_or(""); let own = if self.panel().is_some_and(|p| p.v.id() == view) { page == PANEL } else { page == HOME || page == "app://localhost/" }; if main && own { Way::Here } else if to.starts_with("blob:app://localhost/") || to.starts_with("data:") { if main { Way::Save } else { Way::Nowhere } } else { if clicked && ["http://", "https://", "mailto:"].iter().any(|s| to.starts_with(s)) { if TEST { let _ = put(&self.room.bench.join("browsed"), to.as_bytes()); } else { cocoa::browse(to) } } Way::Nowhere } }
    fn loaded(&self, view: usize) { if let Some(m) = self.main().filter(|m| m.v.id() == view) { let _ = self.sums.send(Sum::Clear); if !m.up.replace(true) && m.gone.get().is_none() { self.show(&m) } } }
    /* The panel is shown once its page has said how tall it is, which it does when there's something in it. */
    /// The system can end a page that uses too much memory. It's started again, a little later each time.
    fn died(&self, view: usize) { for p in [self.main(), self.panel()].into_iter().flatten().filter(|p| p.v.id() == view) { let n = p.falls.get() + 1; p.falls.set(n); if n > 5 { return } after(200 * n as u64, move || p.v.reload()) } }
    fn question(&self, _: usize, words: &str, reply: Reply) { if TEST { return reply.say(std::env::var_os("BENCH_NO").is_none()) } let first = words.split(' ').next().unwrap_or(""); let yes = if ["Remove", "Delete", "Replace", "Discard", "Stop"].contains(&first) { first } else { "OK" }; let m = self.main(); cocoa::ask(m.as_ref().map(|m| &m.w), words, &[yes, "Cancel"], move |i| reply.say(i == 0)) }
    fn place(&self, name: &str) -> PathBuf { desk::free(&self.room.home.join("Downloads"), name) }
    fn saved(&self, path: Option<&Path>) { if let Some(p) = path { self.mine.borrow_mut().push(p.into()) } if let Some(m) = self.main() { m.v.run(&format!("globalThis.benchDesk?.saved({})", path.map_or("null".into(), |p| quote(&p.to_string_lossy())))) } }
    fn pick(&self) -> Option<PathBuf> { std::env::var_os("BENCH_PICK").filter(|_| TEST).map(PathBuf::from) }
}

/// Lets a test drive the app through its input and output, one line at a time. `js` runs a line of script in a page, `shot` takes its picture, and the rest are things a person would do.
#[cfg(feature = "probe")] pub fn drive() {
    std::thread::spawn(|| { for line in std::io::stdin().lines().map_while(Result::ok) { with(move |a| { let (what, rest) = line.split_once(' ').unwrap_or((&line, "")); let (which, more) = rest.split_once(' ').unwrap_or((rest, "")); let pane = if which == "main" { a.main() } else { a.panel() }; match what {
        "js" => match pane { Some(p) => p.v.hear(more, |t| println!("js {}", quote(&t))), None => println!("js \"! There's no such page.\"") }, "shot" => match pane { Some(p) => { let to = more.to_string(); p.v.picture(move |d| println!("shot {}", if fs::write(&to, &d).is_ok() { d.len() } else { 0 })) } None => println!("shot 0") },
        "ghost" => { if let Some(p) = pane { p.w.ghost(&p.v); println!("ghost {:?}", p.w.at()) } else { println!("ghost none") } } "size" => { if let (Some(p), Some((w, h))) = (pane, more.split_once('x')) { let r = p.w.at(); p.w.set(Rect { w: w.parse().unwrap_or(r.w), h: h.parse().unwrap_or(r.h), ..r }) } println!("size") } "open" => { a.open(Some(format!("d={rest}")).filter(|_| !rest.is_empty()).as_deref()); println!("open") } "link" => { a.link(rest); println!("link") } "close" => { a.shut(); println!("close") } "dock" => { cocoa::in_dock(rest == "yes"); println!("dock") } "opens" => println!("opens {:?} login {:?}", able(), cocoa::at_login()), "again" => { a.again(); println!("again") } "chose" => { a.chose(rest); println!("chose") } "blur" => { if let Some(p) = a.panel() { a.window(p.w.id(), Did::Back) } println!("blur") }
        "state" => { let s = |p: Option<Rc<Pane>>| p.map_or("none", |p| if p.gone.get().is_some() { "away" } else if p.up.get() { "up" } else { "coming" }); println!("state main={} panel={} busy={:?} place={:?}", s(a.main()), s(a.panel()), a.busy.get(), a.main().map(|m| m.w.place())) } "item" => { /* The system takes a moment to find it a place. */ let i = Item::new("bar", "The Bench"); i.face("bar"); after(900, move || println!("item {:?} screens {:?}", i.at(), cocoa::screens())) } _ => println!("? {what}"),
    } }) } /* A copy that the system opened has no input, so it's told how long to stay. */ if let Some(ms) = std::env::var("BENCH_STAY").ok().and_then(|m| m.parse().ok()) { std::thread::sleep(Duration::from_millis(ms)) } later(cocoa::quit) });
}

#[cfg(test)] mod tests {
    use super::*;
    #[test] fn takes_only_a_design_from_an_address() { let code = "eJw-_09azAZ"; for k in ["m", "c", "b"] { let to = format!("{k}={code}"); for form in ["", "//", "#"] { assert_eq!(shared(&format!("bench-design:{form}{to}")), Some(to.as_str())) } } for no in ["bench-design:", "bench-design:d=zip-the-drone", "bench-design:m=short", "bench-design:m=eJwabcdefg');alert(1)//", "bench-design:m=eJwabcdefg&d=zip", "https://x/#m=eJwabcdefg", &format!("bench-design:m={}", "a".repeat(100_000))] { assert_eq!(shared(no), None, "{}", &no[..40.min(no.len())]) } }
    #[test] fn only_asks_apps_that_are_installed() { for (p, y) in [("/Applications/Claude.app", true), ("/Users/a/Applications/Setapp/Cursor.app", true), ("/Users/a/Library/Caches/com.x.ShipIt/update.1/Cursor.app", false), ("/Volumes/LM Studio/LM Studio.app", false)] { assert_eq!(installed(Path::new(p)), y, "{p}") } }
    #[test] fn says_which_copy_is_which() {
        let dir = std::env::temp_dir().join(format!("bench-copies-{}", std::process::id())); let make = |n: &str, old: u64| { let p = dir.join(n).join("Bench.app/Contents/MacOS/Bench"); fs::create_dir_all(p.parent().unwrap()).unwrap(); File::create(&p).unwrap().set_modified(std::time::SystemTime::now() - Duration::from_secs(old)).unwrap(); p }; let (a, b) = (make("Applications", 90), make("dev/out", 0));
        let w = another(&a, &b, &dir); assert!(w.contains("in ~/Applications. This one is newer. Both"), "{w}"); let w = another(&b, &a, Path::new("/Users/x")); assert!(w.contains(&format!("in {}/dev/out. This one is older.", dir.display())), "{w}"); assert!(another(&a, &a, &dir).contains("~/Applications. Both")); fs::remove_dir_all(&dir).unwrap();
    }
    #[test] fn brings_what_the_old_name_had_stored() {
        let home = std::env::temp_dir().join(format!("bench-carry-{}", std::process::id())); let _ = fs::remove_dir_all(&home); let kept = home.join("Library/WebKit"); let (old, new) = (kept.join("local.bench.desktop"), kept.join("io.github.swiftyos.thebench"));
        fs::create_dir_all(old.join("WebsiteData")).unwrap(); fs::write(old.join("WebsiteData/a"), "old").unwrap();
        carry_over(&home, "local.bench.probe"); assert!(!new.exists()); carry_over(&home, "io.github.swiftyos.thebench"); assert_eq!(fs::read_to_string(new.join("WebsiteData/a")).unwrap(), "old"); assert!(old.exists());
        // Once only: what has been stored since isn't written over.
        fs::write(new.join("WebsiteData/a"), "new").unwrap(); carry_over(&home, "io.github.swiftyos.thebench"); assert_eq!(fs::read_to_string(new.join("WebsiteData/a")).unwrap(), "new"); fs::remove_dir_all(&home).unwrap();
    }
    #[test] fn hangs_the_panel_where_it_fits() {
        let one = [Rect { x: 0., y: 80., w: 1512., h: 870. }, Rect { x: -1920., y: 0., w: 1920., h: 1055. }]; let at = |x, y, w, h| under(Rect { x, y, w, h: 24. }, &one, 348., h);
        assert_eq!(at(1000., 950., 28., 400.), Rect { x: 840., y: 546., w: 348., h: 400. }); assert_eq!(at(1490., 950., 28., 400.).x, 1156.); /* Off the right edge. */ assert_eq!(at(2., 950., 28., 400.).x, 8.); assert_eq!(at(-500., 1055., 28., 400.), Rect { x: -660., y: 651., w: 348., h: 400. }); /* On the other screen. */ let tall = at(1000., 950., 28., 5000.); assert_eq!((tall.y, tall.y + tall.h), (88., 946.)); assert_eq!(at(0., 0., 0., 300.), Rect { x: 1156., y: 646., w: 348., h: 300. }); // No item to hang it from.
    }
}
