//! What the app's own pages may ask it for, beyond what a page can do by itself: designs as files, folders, Finder, and the wind tunnel on several cores. src/bench/desk holds the page's side.
//! Only the app's two web views can ask. A page in a browser has no way to reach these: they aren't on the network, and the listener doesn't know them.
use crate::{cocoa::{small, trash, V}, lend::{base64, folder, put, Room}, tunnel::Shelf};
use std::{collections::HashMap, fs, io::Write, os::unix::fs::OpenOptionsExt, path::{Component, Path, PathBuf}, sync::Mutex, time::UNIX_EPOCH};

/// The part after the ? of an address, by name.
pub fn arg(query: &str, name: &str) -> String { query.split('&').find_map(|p| p.split_once('=').filter(|(k, _)| *k == name).map(|(_, v)| plain(v))).unwrap_or_default() }
fn plain(t: &str) -> String { let (b, mut out, mut i) = (t.as_bytes(), vec![], 0); while i < b.len() { match (b[i], b.get(i + 1..i + 3).and_then(|h| std::str::from_utf8(h).ok()).and_then(|h| u8::from_str_radix(h, 16).ok())) { (b'%', Some(x)) => { out.push(x); i += 3 } (b'+', _) => { out.push(b' '); i += 1 } (x, _) => { out.push(x); i += 1 } } } String::from_utf8_lossy(&out).into_owned() }

// ---- designs. disk.ts in src/bench/mcp decides what's in these files, and the page and the AI tools read the same ones. ----
/// The names disk.ts allows, so nothing else can be asked for. A gadget's has an ending of its own, because the AI tools don't know gadgets and have to leave them alone.
pub fn named(id: &str) -> bool { let b = id.strip_suffix(".gadget").unwrap_or(id).as_bytes(); !b.is_empty() && b.len() <= 41 && b[0] != b'-' && b.iter().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == b'-') }
/// The longest a design's file may be, in bytes, the same as in disk.ts. One that was worked out from its jobs carries every printed part's shape with it.
const LONGEST: usize = 3 << 20;
/// Small pictures that have been made already, with the time their big one was.
pub type Shrunk = Mutex<HashMap<String, (f64, String)>>;
/// The newest first. A line of its own can't be told from the design's text, so parts are kept apart with the two characters ASCII has for just that.
pub fn designs(dir: &Path, most: usize, shrunk: &Shrunk) -> String {
    let when = |p: &Path| fs::metadata(p).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(UNIX_EPOCH).ok()).map(|d| d.as_secs_f64() * 1e3); let mut l: Vec<(f64, String)> = fs::read_dir(dir).into_iter().flatten().flatten().filter_map(|e| { let n = e.file_name().into_string().ok()?; let id = n.strip_suffix(".json").filter(|i| named(i))?.to_string(); Some((when(&e.path())?, id)) }).collect(); l.sort_by(|a, b| b.0.total_cmp(&a.0)); l.truncate(most);
    let one = |(at, id): &(f64, String)| -> Option<String> { let text = fs::read(dir.join(format!("{id}.json"))).ok().filter(|t| t.len() <= LONGEST).and_then(|t| String::from_utf8(t).ok()).filter(|t| !t.contains(['\u{1e}', '\u{1f}']))?; let big = dir.join(format!("{id}.png")); let pic = when(&big).map_or(String::new(), |t| { if let Some((was, p)) = shrunk.lock().unwrap().get(id) { if *was == t { return p.clone() } } let p = fs::read(&big).ok().and_then(|d| small(&d, 480)).map_or(String::new(), |d| base64(&d)); shrunk.lock().unwrap().insert(id.clone(), (t, p.clone())); p }); Some(format!("{id}\u{1f}{at}\u{1f}{pic}\u{1f}{text}")) };
    // Shrinking a couple of hundred pictures takes a while one at a time.
    let part = l.len().div_ceil(6).max(1); let out: Vec<Option<String>> = std::thread::scope(|s| { let hands: Vec<_> = l.chunks(part).map(|c| s.spawn(move || c.iter().map(one).collect::<Vec<_>>())).collect(); hands.into_iter().flat_map(|h| h.join().unwrap_or_default()).collect() }); out.into_iter().flatten().collect::<Vec<_>>().join("\u{1e}")
}
/// Keeps a design or its picture, or puts both in the Trash. A new one has a name that nothing should have yet. If something does, it's a design that this version can't read, and it's moved aside.
pub fn keep(dir: &Path, what: &str, id: &str, d: &[u8]) -> Result<(), String> {
    if !named(id) { return Err("That can't be a design's name.".into()) } let at = |end: &str| dir.join(format!("{id}.{end}")); let r = match what { "put" | "new" if d.len() <= LONGEST && d.first() == Some(&b'{') => folder(dir).and_then(|_| { if what == "new" && at("json").exists() { fs::rename(at("json"), free(dir, &format!("{id}.old.json")))? } put(&at("json"), d) }), "pic" if d.len() <= 8 << 20 && d.starts_with(b"\x89PNG\r\n\x1a\n") => folder(dir).and_then(|_| put(&at("png"), d)), "gone" => { let away = |p: PathBuf| if !p.exists() || (!cfg!(any(test, feature = "probe")) && trash(&p)) { Ok(()) } else { fs::remove_file(p) }; let _ = away(at("png")); away(at("json")) } _ => return Err("That isn't a design.".into()) }; r.map_err(|e| e.to_string())
}

/// The tools somebody has ticked, in a file beside the designs, so that the AI tools go by them too. disk.ts reads it. It's a list of names and nothing else.
pub fn tick(bench: &Path, d: &[u8]) -> Result<(), String> { if d.len() > 8192 || d.first() != Some(&b'[') || d.last() != Some(&b']') || !d.iter().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || b"[]\", ".contains(c)) { return Err("That isn't a list of tools.".into()) } folder(bench).and_then(|_| put(&bench.join("workshop.json"), d)).map_err(|e| e.to_string()) }

// ---- a design's files, in a folder of their own ----
/// Makes a new folder with this name, never using one that's already there. The same names as `save` in disk.ts makes.
pub fn fresh(root: &Path, name: &str) -> Result<PathBuf, String> {
    let base: String = name.chars().filter(|c| c.is_alphanumeric() || " _-".contains(*c)).collect::<String>().trim().chars().take(40).collect(); let base = if base.trim().is_empty() { "Design" } else { base.trim() }; fs::create_dir_all(root).map_err(|e| e.to_string())?;
    for n in 1..1000 { let to = root.join(if n > 1 { format!("{base} {n}") } else { base.to_string() }); match fs::create_dir(&to) { Ok(()) => return Ok(to), Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => {} Err(e) => return Err(e.to_string()) } } Err("There are too many folders with that name.".into())
}
/// Puts one file in such a folder. It may be in a folder inside that, but not outside it, hidden, or over something else.
pub fn drop_in(to: &Path, name: &str, d: &[u8]) -> Result<PathBuf, String> { let p = Path::new(name); if name.is_empty() || name.len() > 200 || !p.components().all(|c| matches!(c, Component::Normal(n) if !n.to_string_lossy().starts_with('.'))) || name.contains(['\0', '\\', ':']) { return Err(format!("\"{name}\" can't be a file name.")) } let full = to.join(p); if let Some(up) = full.parent() { fs::create_dir_all(up).map_err(|e| e.to_string())? } fs::OpenOptions::new().write(true).create_new(true).mode(0o644).open(&full).and_then(|mut f| f.write_all(d)).map_err(|e| format!("{name}: {e}"))?; Ok(full) }
/// Where a download goes: the name it was given, or the next free one.
pub fn free(dir: &Path, name: &str) -> PathBuf { let _ = fs::create_dir_all(dir); let name: String = name.chars().map(|c| if c == '/' || c == ':' || c.is_control() { '-' } else { c }).collect(); let name = name.trim_start_matches('.'); let name = if name.is_empty() { "Bench file" } else { name }; let (a, b) = name.rsplit_once('.').filter(|(a, _)| !a.is_empty()).map_or((name, String::new()), |(a, b)| (a, format!(".{b}"))); (1..10000).map(|n| dir.join(if n > 1 { format!("{a} {n}{b}") } else { name.to_string() })).find(|p| !p.exists()).unwrap_or_else(|| dir.join(name)) }
/// Where a design's files go unless somebody chose otherwise.
pub fn usual(room: &Room) -> PathBuf { room.home.join("Documents/Bench") }

/// One call to the wind tunnel, as the page's worker writes it: numbers after the ?, with the shape in the body.
pub fn tunnel(shelf: &Shelf, what: &str, query: &str, body: Vec<u8>) -> Result<Vec<u8>, String> { let mut a: Vec<V> = query.split(',').filter(|x| !x.is_empty()).map(|x| x.parse::<f64>().map(V::Num).map_err(|_| "That isn't a number.".to_string())).collect::<Result<_, _>>()?; if what == "tunnel.new" { a.insert(a.len().min(3), V::Bytes(body)); } match shelf.lend(what, &a) { None => Err(format!("There's no {what}.")), Some(r) => r.map(|v| match v { V::Num(n) => n.to_le_bytes().to_vec(), V::Bytes(b) => b, _ => vec![] }) } }

#[cfg(test)] mod tests {
    use super::*;
    fn temp(n: &str) -> PathBuf { let d = std::env::temp_dir().join(format!("bench-desk-{n}-{}", crate::lend::hex(&crate::cocoa::random(4)))); fs::create_dir_all(&d).unwrap(); d }
    #[test] fn reads_addresses() { assert_eq!(arg("id=a&name=Caf%C3%A9%20%2F+x&b", "name"), "Café / x"); assert_eq!(arg("id=a", "name"), ""); assert_eq!(arg("name=100%", "name"), "100%"); assert_eq!(arg("name=%zz%4", "name"), "%zz%4") }
    #[test] fn only_knows_designs_by_their_names() { for ok in ["zip", "a", "550e8400-e29b-41d4-a716-446655440000", "duck-2", "lamp.gadget"] { assert!(named(ok), "{ok}") } for no in ["", "-a", "A", "a.b", "../a", "a/b", "a b", "é", ".gadget", "a.gadget.gadget", "../a.gadget", &"a".repeat(42)] { assert!(!named(no), "{no}") } }
    #[test] fn keeps_designs_and_lists_them() {
        let d = temp("keep"); let s = Shrunk::default(); assert_eq!(designs(&d.join("none"), 9, &s), ""); keep(&d, "put", "duck", b"{\"plan\":1}").unwrap(); fs::write(d.join("Not one.json"), "{}").unwrap(); fs::write(d.join("odd.json"), "a\u{1e}b").unwrap(); assert!(keep(&d, "put", "../x", b"{}").is_err()); assert!(keep(&d, "put", "x", b"[]").is_err()); assert!(keep(&d, "pic", "duck", b"<svg>").is_err()); assert!(keep(&d, "burn", "duck", b"").is_err());
        let l = designs(&d, 9, &s); let f: Vec<&str> = l.split('\u{1f}').collect(); assert_eq!((f.len(), f[0], f[2], f[3]), (4, "duck", "", "{\"plan\":1}")); keep(&d, "new", "duck", b"{\"plan\":2}").unwrap(); assert_eq!((fs::read(d.join("duck.old.json")).unwrap(), fs::read(d.join("duck.json")).unwrap()), (b"{\"plan\":1}".to_vec(), b"{\"plan\":2}".to_vec())); keep(&d, "gone", "duck", b"").unwrap(); keep(&d, "gone", "duck", b"").unwrap(); assert_eq!(designs(&d, 9, &s), ""); fs::remove_dir_all(d).unwrap();
    }
    #[test] fn keeps_a_list_of_tools_and_nothing_else() {
        let d = temp("tick"); tick(&d.join("new"), br#"["rule","tape","diodelaser"]"#).unwrap(); assert_eq!(fs::read(d.join("new/workshop.json")).unwrap(), br#"["rule","tape","diodelaser"]"#); tick(&d.join("new"), b"[]").unwrap(); assert_eq!(fs::read(d.join("new/workshop.json")).unwrap(), b"[]");
        for no in [&b""[..], b"{}", b"[{\"a\":1}]", b"[\"../x\"]", b"[\"<b>\"]", b"[1", &[b'['; 9000]] { assert!(tick(&d, no).is_err()) } assert!(!d.join("workshop.json").exists());
    }
    #[test] fn never_writes_over_or_outside() {
        let d = temp("save"); let a = fresh(&d, "Robot: duck!").unwrap(); assert!(a.ends_with("Robot duck")); assert!(fresh(&d, "Robot duck").unwrap().ends_with("Robot duck 2")); assert!(fresh(&d, "../..").unwrap().ends_with("Design")); drop_in(&a, "code/main.py", b"x").unwrap(); assert!(drop_in(&a, "code/main.py", b"y").is_err()); assert_eq!(fs::read(a.join("code/main.py")).unwrap(), b"x");
        for no in ["", "/etc/x", "../x", "a/../../x", ".zshrc", "a/.b", "a\\b", "a:b"] { assert!(drop_in(&a, no, b"").is_err(), "{no}") } fs::write(d.join("duck.zip"), "").unwrap(); assert!(free(&d, "duck.zip").ends_with("duck 2.zip")); assert!(free(&d, "../../x/.y").ends_with("-..-x-.y")); assert!(free(&d, "...").ends_with("Bench file")); assert!(free(&d, "plain").ends_with("plain")); fs::remove_dir_all(d).unwrap();
    }
}
