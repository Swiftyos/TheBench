//! The page's own files, and what a page that was served from here may do.
use std::{collections::HashMap, fs, path::{Path, PathBuf}};

pub type Files = HashMap<String, (PathBuf, &'static str)>;
fn kind(name: &str) -> &'static str { match name.rsplit('.').next().unwrap_or("") { "html" => "text/html; charset=utf-8", "js" | "mjs" => "text/javascript; charset=utf-8", "css" => "text/css; charset=utf-8", "wasm" => "application/wasm", "json" | "map" => "application/json", "webmanifest" => "application/manifest+json", "png" => "image/png", "svg" => "image/svg+xml", "jpg" | "jpeg" => "image/jpeg", "webp" => "image/webp", "ttf" => "font/ttf", "woff2" => "font/woff2", _ => "application/octet-stream" } }
/// Every file in the folder by the address it's at. Whatever isn't in this list can't be asked for, so there's no path to play tricks with.
pub fn files(dir: &Path) -> Files {
    let mut out = Files::new(); let mut left = vec![(dir.to_path_buf(), String::new())]; while let Some((d, at)) = left.pop() { for e in fs::read_dir(&d).into_iter().flatten().flatten() { let name = e.file_name().to_string_lossy().into_owned(); let (path, to) = (e.path(), format!("{at}/{name}")); if name.starts_with('.') { continue } match e.file_type() { Ok(t) if t.is_dir() => left.push((path, to)), Ok(t) if t.is_file() => { out.insert(to, (path, kind(&name))); } _ => {} } } }
    if let Some(f) = out.get("/bench.html").cloned() { out.insert("/".into(), f); } out
}
/// What the page may reach: itself, a model running on this machine, and secure addresses, which it only uses when the person asks for a model or a shared design from there. It can't be put in a frame or hold one, and no script runs that didn't come with it.
const POLICY: &str = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob:; connect-src 'self' data: blob: http://127.0.0.1:* http://localhost:* https:; worker-src 'self' blob:; manifest-src 'self'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
/// What goes with a file of this kind. A script gets the page's rules as well, because one that runs beside the page goes by the rules it came with. Anything else may do nothing at all, if somebody opens it by itself.
pub fn rules(kind: &str) -> &'static str { if kind.starts_with("text/html") || kind.starts_with("text/javascript") { POLICY } else { "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" } }
