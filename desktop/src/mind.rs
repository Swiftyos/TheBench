//! A small model for somebody who hasn't started one by hand. This finds the program that runs models and the files it could run, asks this Mac's own ports who's there, and holds on to the one server it starts. What to offer, and what to say about it, is decided in src/bench/desk/mind.ts.
use crate::{brain::Note, cocoa::{self, V}, lend::{hex, Room}};
use std::{collections::{HashSet, VecDeque}, env, ffi::OsString, fs::{self, File}, io::{self, BufRead, BufReader, Read, Write}, net::{Ipv4Addr, TcpStream}, os::unix::{fs::PermissionsExt, process::CommandExt}, path::{Path, PathBuf}, process::{exit, Child, ChildStdin, Command, Stdio}, sync::{mpsc::{channel, Sender}, Arc, Mutex}, thread, time::{Duration, Instant}};

/// Where Homebrew, MacPorts and people who build it themselves put the program, in the order they're tried. An app that was opened from the Dock has almost nothing in its PATH. Tests give a folder of their own, so they never find the real one.
fn programs(home: &Path) -> Vec<PathBuf> {
    let dirs: Vec<PathBuf> = match env::var_os("BENCH_LLAMA").filter(|_| cfg!(feature = "probe")) { Some(d) => vec![d.into()], None => ["/opt/homebrew/bin", "/usr/local/bin", "/opt/local/bin"].iter().map(PathBuf::from).chain([home.join(".local/bin")]).chain(env::split_paths(&env::var_os("PATH").unwrap_or_default())).collect() };
    let mut out = vec![]; for p in dirs.iter().filter(|d| d.is_absolute()).map(|d| d.join("llama-server")) { if !out.contains(&p) && fs::metadata(&p).is_ok_and(|m| m.is_file() && m.permissions().mode() & 0o111 != 0) { out.push(p) } } out
}
/// Files under a folder whose name passes. It doesn't follow links to folders, and gives up on a folder with no end to it.
fn walk(dir: &Path, deep: u32, left: &mut u32, wanted: &dyn Fn(&str) -> bool, out: &mut Vec<PathBuf>) {
    for e in fs::read_dir(dir).into_iter().flatten().flatten() { if *left == 0 { return } *left -= 1; let n = e.file_name().to_string_lossy().into_owned(); let Ok(t) = e.file_type() else { continue }; if n.starts_with('.') { continue } if t.is_dir() { if deep > 0 && n != "blobs" { walk(&e.path(), deep - 1, left, wanted, out) } } else if wanted(&n) { out.push(e.path()) } }
}
/// What sort of model a file has in it, such as "llama" or "bert", from its own first lines, or nothing if it isn't one. The layout is the one in ggml's docs/gguf.md: four letters, a version and two counts, then names with their values.
fn kind(file: &Path) -> Option<String> {
    let mut d = vec![]; File::open(file).ok()?.take(4096).read_to_end(&mut d).ok()?; if !d.starts_with(b"GGUF") { return None }
    let long = |at: usize| Some(u64::from_le_bytes(d.get(at..at + 8)?.try_into().ok()?) as usize); let words = |at: usize| { let n = long(at).filter(|n| *n < 4096)?; Some((String::from_utf8_lossy(d.get(at + 8..at + 8 + n)?).into_owned(), at + 8 + n)) }; let mut at = 24;
    let mut next = || { let (name, a) = words(at)?; let t = u32::from_le_bytes(d.get(a..a + 4)?.try_into().ok()?); at = a + 4; if t == 8 { let (v, b) = words(at)?; at = b; return Some((name, v)) } at += match t { 0 | 1 | 7 => 1, 2 | 3 => 2, 4..=6 => 4, 10..=12 => 8, _ => return None }; Some((name, String::new())) };
    while let Some((name, v)) = next() { if name == "general.architecture" { return Some(v) } } Some(String::new())
}
/// Everything there is to go by, one thing a line.
fn look(room: &Room) -> String {
    let (h, mut out, mut left, mut seen) = (&room.home, vec![format!("memory\x1f{}", cocoa::memory())], 50_000u32, HashSet::new()); for p in programs(h) { out.push(format!("program\x1f{}", p.display())) }
    for (name, at) in [("Homebrew", "/opt/homebrew/bin/brew"), ("Homebrew", "/usr/local/bin/brew"), ("LM Studio", "/Applications/LM Studio.app"), ("Ollama", "/Applications/Ollama.app")] { if Path::new(at).exists() { out.push(format!("app\x1f{name}")) } }
    let mut add = |name: &str, p: &Path| { let Ok(real) = p.canonicalize() else { return }; if name.contains(['\n', '\x1f']) || p.to_string_lossy().contains(['\n', '\x1f']) || seen.contains(&real) { return } if let (Some(k), Ok(m)) = (kind(&real), fs::metadata(&real)) { let p = p.to_string_lossy(); out.push(format!("file\x1f{}\x1f{p}\x1f{name}\x1f{}\x1f{k}", &hex(&cocoa::sha256(p.as_bytes()))[..12], m.len())); seen.insert(real); } };
    // The Bench's own folder, then where llama.cpp, Hugging Face's tools and LM Studio keep what they've downloaded.
    for dir in [room.bench.join("models"), h.join(".cache/huggingface"), h.join("Library/Caches/llama.cpp"), h.join(".lmstudio/models"), h.join(".cache/lm-studio/models")] { let mut l = vec![]; walk(&dir, 8, &mut left, &|n| n.to_lowercase().ends_with(".gguf"), &mut l); l.sort(); for p in l { add(&p.file_name().unwrap_or_default().to_string_lossy(), &p) } }
    // Ollama names its files by their contents, and keeps a list of what's in each model.
    let ollama = h.join(".ollama/models"); let mut l = vec![]; walk(&ollama.join("manifests"), 5, &mut left, &|_| true, &mut l); l.sort(); for p in l { let Some(sum) = fs::read_to_string(&p).ok().and_then(|t| model_layer(&t)) else { continue }; let part = |p: Option<&Path>| p.and_then(|p| p.file_name()).unwrap_or_default().to_string_lossy().into_owned(); add(&format!("{}:{}", part(p.parent()), part(Some(&p))), &ollama.join(format!("blobs/sha256-{sum}"))) }
    out.join("\n")
}
/// Which of a manifest's layers is the model itself.
fn model_layer(t: &str) -> Option<String> { let l = t.split('{').find(|l| l.contains("\"application/vnd.ollama.image.model\""))?; let sum: String = l.split_once("\"sha256:")?.1.chars().take_while(|c| c.is_ascii_hexdigit()).collect(); (sum.len() == 64).then_some(sum) }

/// What a program started from here gets to know about its surroundings. Settings meant for some other server, such as LLAMA_ARG_HOST, stay out of it.
fn plain() -> Vec<(&'static str, OsString)> { ["HOME", "TMPDIR", "USER", "LOGNAME", "LANG"].into_iter().filter_map(|k| Some((k, env::var_os(k)?))).chain([("PATH", "/usr/bin:/bin:/usr/sbin:/sbin".into())]).collect() }
/// What the program says it can do. Older ones don't know every option.
fn help(program: &Path) -> String {
    let Ok(mut c) = Command::new(program).arg("--help").env_clear().envs(plain()).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::null()).spawn() else { return String::new() }; let (tx, rx) = channel(); if let Some(o) = c.stdout.take() { thread::spawn(move || { let mut b = vec![]; let _ = o.take(1 << 20).read_to_end(&mut b); let _ = tx.send(b); }); }
    let b = rx.recv_timeout(Duration::from_secs(8)).unwrap_or_default(); let _ = c.kill(); let _ = c.wait(); String::from_utf8_lossy(&b).into_owned()
}
/// The headers and what came after them, once both have started to arrive.
fn split(b: &[u8]) -> Option<(String, &[u8])> { let i = b.windows(4).position(|w| w == b"\r\n\r\n")?; Some((String::from_utf8_lossy(&b[..i]).into_owned(), &b[i + 4..])) }
fn head(h: &str, name: &str) -> Option<String> { h.lines().skip(1).filter_map(|l| l.split_once(':')).find(|(k, _)| k.trim().eq_ignore_ascii_case(name)).map(|(_, v)| v.trim().to_string()) }
/// Asks a port on this Mac for something. With an `origin` it asks the way that page would, and says whether the page would be let in. A status of 0 means nobody's there.
fn dial(port: u16, path: &str, origin: &str) -> (u16, bool, String) {
    let ask = || -> io::Result<Vec<u8>> {
        let mut s = TcpStream::connect_timeout(&(Ipv4Addr::LOCALHOST, port).into(), Duration::from_millis(600))?; s.set_write_timeout(Some(Duration::from_secs(1)))?; let from = if origin.is_empty() { String::new() } else { format!("Origin: {origin}\r\n") }; s.write_all(format!("GET {path} HTTP/1.0\r\nHost: 127.0.0.1:{port}\r\n{from}Accept: application/json\r\nConnection: close\r\n\r\n").as_bytes())?;
        let (mut b, mut part, end) = (vec![], [0; 16 << 10], Instant::now() + Duration::from_secs(3)); while b.len() < 1 << 20 { let left = end.saturating_duration_since(Instant::now()); if left.is_zero() { break } s.set_read_timeout(Some(left))?; match s.read(&mut part) { Ok(0) | Err(_) => break, Ok(n) => b.extend_from_slice(&part[..n]) } if split(&b).is_some_and(|(h, rest)| head(&h, "content-length").and_then(|n| n.parse().ok()).is_some_and(|n: usize| rest.len() >= n)) { break } } Ok(b)
    };
    let b = ask().unwrap_or_default(); let Some((h, rest)) = split(&b) else { return (0, false, String::new()) }; let lets = head(&h, "access-control-allow-origin").is_some_and(|o| o == "*" || (!origin.is_empty() && o == origin)); (h.split(' ').nth(1).and_then(|s| s.parse().ok()).unwrap_or(0), lets, String::from_utf8_lossy(rest).into_owned())
}

/// The server the app started. Letting go of it ends it, and the guard it runs under.
struct Kept { child: Arc<Mutex<Option<Child>>>, /** The guard watches the other end of this. */ _hold: Option<ChildStdin> }
impl Drop for Kept { fn drop(&mut self) { /* While it's being waited for it has ended already. */ if let Ok(c) = self.child.try_lock() { if let Some(c) = &*c { cocoa::end(c.id()) } } } }
fn keep(n: f64, program: &str, args: &str, notes: Sender<Note>) -> io::Result<Kept> {
    let (out, to) = io::pipe()?; let mut c = Command::new(env::current_exe()?); c.arg("--mind").arg(program).args(args.split('\n')).stdin(Stdio::piped()).stdout(to.try_clone()?).stderr(to).process_group(0); let mut child = c.spawn()?; drop(c); let hold = child.stdin.take(); let child = Arc::new(Mutex::new(Some(child))); let mine = child.clone();
    // Everything it says is read, or it would stop when nobody listened. Only the end of it is kept, for saying what went wrong.
    thread::spawn(move || { let (mut r, mut b, mut last) = (BufReader::new(out), vec![], VecDeque::<String>::new()); while r.read_until(b'\n', &mut b).is_ok_and(|n| n > 0) { last.push_back(String::from_utf8_lossy(&b).trim_end().chars().take(400).collect()); if last.len() > 40 { last.pop_front(); } b.clear(); } if let Ok(mut c) = mine.lock() { if let Some(c) = &mut *c { let _ = c.wait(); } *c = None; } let _ = notes.send(("mind.over", vec![n.into(), Vec::from(last).join("\n").into()])); });
    Ok(Kept { child, _hold: hold })
}
/// `Bench --mind program …` runs the program and ends it when the app goes, however that happens. The app holds the other end of this one's input, and the system lets go of that even for an app that was killed.
pub fn guard(args: &[String]) -> Result<(), String> {
    let (program, rest) = args.split_first().ok_or("There's nothing to run.")?; let mut c = Command::new(program).args(rest).env_clear().envs(plain()).stdin(Stdio::null()).spawn().map_err(|e| format!("{program} couldn't be started: {e}"))?;
    thread::spawn(move || { let code = c.wait().ok().and_then(|s| s.code()).unwrap_or(1); exit(code) }); let _ = io::copy(&mut io::stdin().lock(), &mut io::sink()); cocoa::end(std::process::id()); Ok(())
}

/// What the door's script borrows for this. Anything that takes time is done on a thread of its own, and the answer comes back as a note with the same number.
pub struct Minds { room: Room, notes: Sender<Note>, kept: Mutex<Option<Kept>> }
impl Minds {
    pub fn new(room: Room, notes: Sender<Note>) -> Minds { Minds { room, notes, kept: Mutex::new(None) } }
    pub fn lend(&self, what: &str, a: &[V]) -> Result<V, String> {
        let t = |i: usize| a.get(i).map_or("", |v| v.text()).to_string(); let n = a.first().map_or(0., |v| v.num()); let later = |f: Box<dyn FnOnce() -> Vec<V> + Send>| { let notes = self.notes.clone(); thread::spawn(move || { let mut all = vec![V::from(n)]; all.extend(f()); let _ = notes.send(("mind.said", all)); }); }; let known = |p: &str| if programs(&self.room.home).iter().any(|x| x.as_os_str() == p) { Ok(()) } else { Err(format!("{p} isn't a program that runs models.")) };
        match what {
            "look" => { let room = self.room.clone(); later(Box::new(move || vec![look(&room).into()])) } "help" => { let p = t(1); known(&p)?; later(Box::new(move || vec![help(Path::new(&p)).into()])) }
            "dial" => { let (port, path, origin) = (a.get(1).map_or(0., |v| v.num()) as u16, t(2), t(3)); later(Box::new(move || { let (s, lets, body) = dial(port, &path, &origin); vec![(s as f64).into(), lets.into(), body.into()] })) }
            "start" => { let p = t(1); known(&p)?; let mut kept = self.kept.lock().unwrap(); *kept = None; *kept = Some(keep(n, &p, &t(2), self.notes.clone()).map_err(|e| format!("It couldn't be started: {e}"))?); } "stop" => *self.kept.lock().unwrap() = None,
            _ => return Err(format!("Nothing answers to mind.{what}.")),
        } Ok(V::Nil)
    }
}

#[cfg(test)] mod tests {
    use super::*;
    /// A file the way ggml's docs/gguf.md lays it out, with something in front of the part that's looked for.
    #[test] fn reads_what_sort_of_model_it_is() {
        let text = |t: &str| [&(t.len() as u64).to_le_bytes()[..], t.as_bytes()].concat(); let file = |d: &[u8]| { let p = env::temp_dir().join(format!("bench-kind-{}", hex(&cocoa::random(6)))); fs::write(&p, d).unwrap(); let k = kind(&p); let _ = fs::remove_file(&p); k };
        let whole = [&b"GGUF"[..], &3u32.to_le_bytes(), &0u64.to_le_bytes(), &3u64.to_le_bytes(), &text("general.alignment"), &4u32.to_le_bytes(), &32u32.to_le_bytes(), &text("general.architecture"), &8u32.to_le_bytes(), &text("bert")].concat();
        assert_eq!(file(&whole).as_deref(), Some("bert")); assert_eq!(file(&whole[..60]).as_deref(), Some("")); assert_eq!(file(b"GGML and more"), None); assert_eq!(file(b""), None); let mut long = whole.clone(); long[24..32].fill(255); assert_eq!(file(&long).as_deref(), Some(""));
    }
    #[test] fn finds_the_model_in_a_manifest() {
        let sum = "a".repeat(64); let l = |kind: &str, s: &str| format!("{{\"mediaType\":\"application/vnd.ollama.image.{kind}\",\"digest\":\"sha256:{s}\",\"size\":5}}"); let t = format!("{{\"schemaVersion\":2,\"config\":{},\"layers\":[{},{}]}}", l("config", &"b".repeat(64)), l("model", &sum), l("license", &"c".repeat(64)));
        assert_eq!(model_layer(&t), Some(sum)); assert_eq!(model_layer("{\"layers\":[]}"), None); assert_eq!(model_layer(&l("model", "../../x")), None);
    }
    #[test] fn tells_who_would_be_let_in() {
        let once = |answer: &'static str| { let l = std::net::TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).unwrap(); let port = l.local_addr().unwrap().port(); thread::spawn(move || { let (mut s, _) = l.accept().unwrap(); let _ = s.read(&mut [0; 2048]); let _ = s.write_all(answer.as_bytes()); }); port };
        let me = "app://localhost"; assert_eq!(dial(once("HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: app://localhost\r\nContent-Length: 2\r\n\r\n{}"), "/v1/models", me), (200, true, "{}".into())); assert!(dial(once("HTTP/1.1 200 OK\r\naccess-control-allow-origin: *\r\n\r\n{}"), "/", me).1);
        assert!(!dial(once("HTTP/1.1 200 OK\r\nAccess-Control-Allow-Origin: http://localhost\r\n\r\n{}"), "/", me).1); assert_eq!(dial(once("HTTP/1.1 503 Service Unavailable\r\n\r\n"), "/", me).0, 503); let shut = once(""); assert_eq!(dial(shut, "/", me).0, 0); assert_eq!(dial(shut, "/", me).0, 0);
    }
}
