//! What the TypeScript borrows from the machine: bytes and text, random numbers, the sums that keep secrets, and files. It can only touch files where `may` allows it, whatever it asks for.
use crate::cocoa::{self, V};
use std::{fs::{self, DirBuilder, OpenOptions, Permissions}, io::{self, Write}, os::unix::fs::{DirBuilderExt, MetadataExt, OpenOptionsExt, PermissionsExt}, path::{Component, Path, PathBuf}, sync::OnceLock, time::{Instant, UNIX_EPOCH}};

/// Where files may be touched. `wide` also allows normal folders inside the person's home, for a design's files.
#[derive(Clone)] pub struct Room { pub home: PathBuf, pub bench: PathBuf, pub wide: bool }
impl Room {
    pub fn here() -> Room { let home = PathBuf::from(std::env::var_os("HOME").unwrap_or_default()); let bench = std::env::var_os("BENCH_HOME").filter(|h| !h.is_empty()).map(PathBuf::from).unwrap_or_else(|| home.join("Library/Application Support/Bench")); Room { home, bench, wide: false } }
    pub fn may(&self, path: &Path) -> bool { plain(path) && (path.starts_with(&self.bench) || (self.wide && self.normal(path))) }
    /// Inside the home folder, and nowhere hidden or in Library, where a file could change how other programs behave.
    pub fn normal(&self, path: &Path) -> bool { plain(path) && !self.home.as_os_str().is_empty() && path.strip_prefix(&self.home).is_ok_and(|p| p.components().next().is_some() && p.components().all(|c| { let t = c.as_os_str().to_string_lossy(); !t.starts_with('.') && t != "Library" })) }
}
fn plain(path: &Path) -> bool { path.is_absolute() && path.components().all(|c| matches!(c, Component::RootDir | Component::Normal(_))) }
/// An error with the name Node has for it in front.
fn oops(e: io::Error, path: &str) -> String { use io::ErrorKind::*; let code = match e.kind() { NotFound => "ENOENT", AlreadyExists => "EEXIST", PermissionDenied => "EACCES", NotADirectory => "ENOTDIR", IsADirectory => "EISDIR", _ => "EIO" }; format!("{code}: {path}: {e}") }

/// Writes a file so that it's either the old one or the whole new one, even if the power goes.
pub fn put(path: &Path, d: &[u8]) -> io::Result<()> { let part = path.with_extension(format!("{}.part", hex(&cocoa::random(4)))); let r = OpenOptions::new().write(true).create_new(true).mode(0o600).open(&part).and_then(|mut f| f.write_all(d)).and_then(|_| fs::rename(&part, path)); if r.is_err() { let _ = fs::remove_file(&part); } r }
pub fn folder(path: &Path) -> io::Result<()> { DirBuilder::new().recursive(true).mode(0o700).create(path) }
pub fn hex(b: &[u8]) -> String { b.iter().map(|x| format!("{x:02x}")).collect() }
/// Text as JSON writes it.
pub fn quote(t: &str) -> String { let mut o = String::from("\""); for c in t.chars() { match c { '"' => o.push_str("\\\""), '\\' => o.push_str("\\\\"), '\n' => o.push_str("\\n"), c if (c as u32) < 32 || c == '\u{2028}' || c == '\u{2029}' => o.push_str(&format!("\\u{:04x}", c as u32)), c => o.push(c) } } o.push('"'); o }

const LETTERS: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
pub fn base64(d: &[u8]) -> String { let mut o = String::with_capacity(d.len().div_ceil(3) * 4); for c in d.chunks(3) { let n = (c[0] as usize) << 16 | (*c.get(1).unwrap_or(&0) as usize) << 8 | *c.get(2).unwrap_or(&0) as usize; for i in 0..4 { o.push(if i > c.len() { '=' } else { LETTERS[n >> (18 - 6 * i) & 63] as char }); } } o }
/// Either alphabet, and it steps over anything that belongs to neither.
pub fn unbase64(t: &str) -> Vec<u8> { let mut o = Vec::with_capacity(t.len() / 4 * 3); let (mut acc, mut n) = (0u32, 0); for b in t.bytes() { let v = match b { b'A'..=b'Z' => b - b'A', b'a'..=b'z' => b - b'a' + 26, b'0'..=b'9' => b - b'0' + 52, b'+' | b'-' => 62, b'/' | b'_' => 63, b'=' => break, _ => continue }; acc = acc << 6 | v as u32; n += 6; if n >= 8 { n -= 8; o.push((acc >> n) as u8); acc &= (1 << n) - 1; } } o }
pub fn now() -> f64 { static FROM: OnceLock<Instant> = OnceLock::new(); FROM.get_or_init(Instant::now).elapsed().as_secs_f64() * 1e3 }

/// Answers one thing the TypeScript asked for, or gives `None` if it isn't one of these.
pub fn lend(room: &Room, what: &str, a: &[V]) -> Option<Result<V, String>> {
    let arg = |i: usize| a.get(i).unwrap_or(&V::Nil); let path = |i: usize| -> Result<PathBuf, String> { let p = PathBuf::from(arg(i).text()); if room.may(&p) { Ok(p) } else { Err(format!("EACCES: {} is somewhere the Bench doesn't go.", p.display())) } };
    let on = |f: &dyn Fn(&Path) -> io::Result<V>| path(0).and_then(|p| f(&p).map_err(|e| oops(e, &p.to_string_lossy())));
    Some(match what {
        "now" => Ok(now().into()), "bytes" => Ok(arg(0).text().as_bytes().to_vec().into()), "text" => Ok(String::from_utf8_lossy(arg(0).bytes()).into_owned().into()), "base64" => Ok(base64(arg(0).bytes()).into()), "unbase64" => Ok(unbase64(arg(0).text()).into()),
        "random" => Ok(cocoa::random(arg(0).num().clamp(0., 65536.) as usize).into()), "sha256" => Ok(cocoa::sha256(arg(0).bytes()).into()), "hmac" => Ok(cocoa::hmac(arg(0).bytes(), arg(1).bytes()).into()), "uid" => Ok((cocoa::me() as f64).into()),
        "env" => Ok(format!("{{\"HOME\":{},\"BENCH_HOME\":{}}}", quote(&room.home.to_string_lossy()), quote(&room.bench.to_string_lossy())).into()),
        "stat" => on(&|p| { let m = if arg(1).yes() { fs::metadata(p)? } else { fs::symlink_metadata(p)? }; let kind = if m.is_symlink() { "link" } else if m.is_dir() { "dir" } else { "file" }; let ms = m.modified()?.duration_since(UNIX_EPOCH).unwrap_or_default().as_secs_f64() * 1e3; Ok(format!("{kind} {} {} {} {ms} {}", m.mode(), m.uid(), m.len(), m.ino()).into()) }),
        "read" => on(&|p| fs::read(p).map(V::from)), "list" => on(&|p| Ok(fs::read_dir(p)?.flatten().map(|e| e.file_name().to_string_lossy().into_owned()).filter(|n| !n.contains('\n')).collect::<Vec<_>>().join("\n").into())),
        "write" => on(&|p| { let mut o = OpenOptions::new(); o.write(true).mode(arg(2).num() as u32); if arg(3).yes() { o.create_new(true); } else { o.create(true).truncate(true); } o.open(p)?.write_all(arg(1).bytes())?; Ok(V::Nil) }),
        "mkdir" => on(&|p| { DirBuilder::new().recursive(arg(1).yes()).mode(arg(2).num() as u32).create(p)?; Ok(V::Nil) }), "chmod" => on(&|p| { fs::set_permissions(p, Permissions::from_mode(arg(1).num() as u32))?; Ok(V::Nil) }),
        "rename" => path(1).and_then(|to| on(&|p| { fs::rename(p, &to)?; Ok(V::Nil) })),
        _ => return None,
    })
}

#[cfg(test)] mod tests {
    use super::*;
    #[test] fn goes_only_where_it_may() {
        let r = Room { home: "/Users/a".into(), bench: "/Users/a/Library/Application Support/Bench".into(), wide: true }; let may = |p: &str| r.may(Path::new(p));
        for p in ["/Users/a/Library/Application Support/Bench/token", "/Users/a/Library/Application Support/Bench", "/Users/a/Documents/Bench/Duck/case.stl", "/Users/a/Desktop"] { assert!(may(p), "{p}"); }
        for p in ["/Users/a", "/Users/a/.zshrc", "/Users/a/Library/LaunchAgents/x.plist", "/Users/a/Documents/.ssh/x", "/Users/a/Documents/../.ssh/x", "/Users/b/x", "/etc/passwd", "Documents/x", "", "/Users/a/Library/Application Support/Bench/../../x", "/Users/a/Library/Application Support/Benches"] { assert!(!may(p), "{p}"); }
        let narrow = Room { wide: false, ..r }; assert!(!narrow.may(Path::new("/Users/a/Documents/x"))); assert!(narrow.may(Path::new("/Users/a/Library/Application Support/Bench/designs/x.json")));
    }
    /// From RFC 4648, section 10, FIPS 180-2, appendix B.1, and RFC 4231, test case 2.
    #[test] fn sums_match_published_ones() {
        for (a, b) in [("", ""), ("f", "Zg=="), ("fo", "Zm8="), ("foo", "Zm9v"), ("foob", "Zm9vYg=="), ("fooba", "Zm9vYmE="), ("foobar", "Zm9vYmFy")] { assert_eq!(base64(a.as_bytes()), b); assert_eq!(unbase64(b), a.as_bytes()); } assert_eq!(unbase64("-_-_"), unbase64("+/+/"));
        assert_eq!(hex(&cocoa::sha256(b"abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"); assert_eq!(hex(&cocoa::hmac(b"Jefe", b"what do ya want for nothing?")), "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843");
    }
    #[test] fn quotes_as_json_does() { assert_eq!(quote("a\"b\\c\nd\u{1}é"), "\"a\\\"b\\\\c\\nd\\u0001é\""); }
}
