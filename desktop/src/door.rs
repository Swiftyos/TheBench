//! The two doors: HTTP on 127.0.0.1 for programs and web pages, and a socket file for copies of this program started with --mcp. One thread watches every connection.
//! It reads, limits and carries, and hands out the page's own files. Who may use the tools is decided in src/bench/mcp, which gets the head of each request before any of its body has been read.
use crate::{cocoa::{peer, me, wait, Watch}, site::{rules, Files}};
use std::{collections::{HashMap, VecDeque}, fs::File, io::{self, ErrorKind, Read, Write}, net::{Ipv4Addr, TcpListener, TcpStream}, os::{fd::{AsRawFd, RawFd}, unix::net::{UnixListener, UnixStream}}, sync::{mpsc::{sync_channel, SyncSender}, Arc, Mutex}, time::{Duration, Instant}};

/// Longest head of a request, most visitors at once, most copies of --mcp at once, and how much a visitor may leave unread.
const HEAD: usize = 16 << 10; const MOST: usize = 200; const PIPES: usize = 60; const UNREAD: usize = 32 << 20;
/// How long a head may take to arrive, a whole request, a quiet connection, and an answer nobody is reading.
const HEAD_IN: Duration = Duration::from_secs(10); const ALL_IN: Duration = Duration::from_secs(30); const QUIET: Duration = Duration::from_secs(65); const STUCK: Duration = Duration::from_secs(30); const LAST: Duration = Duration::from_secs(2);

/// What the door has to tell. Requests and pipes have a number each, never used twice.
#[derive(Debug, PartialEq)] pub enum In { Head { id: u64, method: String, url: String, heads: String }, Data(u64, Vec<u8>), End(u64), Gone(u64), Pipe(u64, String), Text(u64, String), Over(u64), /** A copy started with --mcp went away without saying so. */ Lost(u64) }
enum Do { Listen(u16, SyncSender<Result<u16, String>>), Unlisten(SyncSender<()>), Hangup(bool), Want(u64), Reply(u64, u16, String, Vec<u8>), Start(u64, u16, String), More(u64, Vec<u8>), Finish(u64), Bye(u64) }

struct Orders { list: Mutex<VecDeque<Do>>, bell: UnixStream }
#[derive(Clone)] pub struct Door(Arc<Orders>);
impl Door {
    /// `files` are the page's own, by the address each is at. Nothing else on the disk can be asked for, because only these names are known.
    pub fn open(files: Files, socket: Option<UnixListener>, tell: impl Fn(In) + Send + 'static) -> io::Result<Door> {
        let (bell, heard) = UnixStream::pair()?; bell.set_nonblocking(true)?; heard.set_nonblocking(true)?; if let Some(s) = &socket { s.set_nonblocking(true)?; } let orders = Arc::new(Orders { list: Mutex::new(VecDeque::new()), bell }); let mine = orders.clone();
        std::thread::Builder::new().name("door".into()).spawn(move || Watcher { orders: mine, heard, http: None, socket, files, tell: Box::new(tell), all: HashMap::new(), whose: HashMap::new(), last: 0, full: Instant::now() }.run())?; Ok(Door(orders))
    }
    fn put(&self, d: Do) { self.0.list.lock().unwrap().push_back(d); let _ = (&self.0.bell).write(&[1]); }
    /// Starts answering on 127.0.0.1. 0 picks any free port.
    pub fn listen(&self, port: u16) -> Result<u16, String> { let (t, r) = sync_channel(1); self.put(Do::Listen(port, t)); r.recv().unwrap_or(Err("EIO: the door is shut".into())) }
    pub fn unlisten(&self) { let (t, r) = sync_channel(1); self.put(Do::Unlisten(t)); let _ = r.recv(); }
    /// Ends connections: the idle ones, or all.
    pub fn hangup(&self, all: bool) { self.put(Do::Hangup(all)) }
    /// Asks for the next piece of what was sent along with a request, or the next words from a pipe.
    pub fn want(&self, id: u64) { self.put(Do::Want(id)) }
    pub fn reply(&self, id: u64, status: u16, heads: &str, body: Vec<u8>) { self.put(Do::Reply(id, status, heads.into(), body)) }
    pub fn start(&self, id: u64, status: u16, heads: &str) { self.put(Do::Start(id, status, heads.into())) }
    pub fn more(&self, id: u64, d: Vec<u8>) { self.put(Do::More(id, d)) }
    pub fn finish(&self, id: u64) { self.put(Do::Finish(id)) }
    pub fn bye(&self, id: u64) { self.put(Do::Bye(id)) }
}

enum Sock { Web(TcpStream), File(UnixStream) }
impl Sock {
    fn fd(&self) -> RawFd { match self { Sock::Web(s) => s.as_raw_fd(), Sock::File(s) => s.as_raw_fd() } } fn read(&mut self, b: &mut [u8]) -> io::Result<usize> { match self { Sock::Web(s) => s.read(b), Sock::File(s) => s.read(b) } } fn write(&mut self, b: &[u8]) -> io::Result<usize> { match self { Sock::Web(s) => s.write(b), Sock::File(s) => s.write(b) } }
    fn done_writing(&self) { let w = std::net::Shutdown::Write; let _ = match self { Sock::Web(s) => s.shutdown(w), Sock::File(s) => s.shutdown(w) }; }
}
/// What's still to come of a request's body.
#[derive(Clone, Copy, Debug, PartialEq)] enum Left { Bytes(u64), Size, Chunk(u64), Gap, Tail, Nothing }
struct Req { id: u64, left: Left, /** Somebody asked for the next piece. */ wanted: bool, /** The door has been told that's all of it. */ told: bool, keep: bool, /** HTTP/1.0, which doesn't know about chunks. */ old: bool, polite: bool, began: Instant, chunks: bool, /** It asked for the head alone. */ bare: bool, answered: bool, /** How much more may be thrown away to keep the connection. */ spare: usize }
struct Pipe { id: u64, hello: bool, wanted: bool, over: bool, half: Vec<u8> }
struct Conn { key: u64, sock: Sock, got: Vec<u8>, out: Vec<u8>, file: Option<File>, req: Option<Req>, pipe: Option<Pipe>, since: Instant, moved: Instant, /** It has had its last answer. What it's still sending is read and dropped, or the answer would be lost with it. */ last: Option<Instant>, /** Its side has nothing more to say. */ eof: bool }

type Heads = Vec<(String, String)>;
#[derive(Debug, PartialEq)] pub struct Asked { pub method: String, pub url: String, pub old: bool, pub heads: Heads, pub keep: bool, left: Left, polite: bool }
/// Reads the head of a request, rows and all but not the empty one after them. It's strict: two programs that read the same bytes differently is how requests get smuggled past a check. Errors are the status to answer with.
pub fn parse(head: &[u8]) -> Result<Asked, u16> {
    let mut rows = head.strip_suffix(b"\n").ok_or(400u16)?.split(|b| *b == b'\n').map(|r| r.strip_suffix(b"\r").ok_or(400u16)); let first = rows.next().ok_or(400u16)??; let mut w = first.split(|b| *b == b' '); let (m, u, v, None) = (w.next().unwrap_or(b""), w.next().unwrap_or(b""), w.next().unwrap_or(b""), w.next()) else { return Err(400) };
    if m.is_empty() || m.len() > 20 || !m.iter().all(u8::is_ascii_uppercase) || u.is_empty() || !u.iter().all(u8::is_ascii_graphic) { return Err(400) } let old = match v { b"HTTP/1.1" => false, b"HTTP/1.0" => true, _ => return Err(if v.starts_with(b"HTTP/") { 505 } else { 400 }) };
    let mut heads: Heads = vec![]; for r in rows { let r = r?; let i = r.iter().position(|b| *b == b':').ok_or(400u16)?; let (k, v) = (&r[..i], &r[i + 1..]); if k.is_empty() || !k.iter().all(|b| b.is_ascii_alphanumeric() || b"!#$%&'*+-.^_`|~".contains(b)) || !v.iter().all(|b| *b == b'\t' || (*b >= 32 && *b != 127)) || heads.len() >= 100 { return Err(400) }
        let (k, v) = (String::from_utf8_lossy(k).to_ascii_lowercase(), v.iter().map(|b| *b as char).collect::<String>().trim_matches([' ', '\t']).to_string());
        match heads.iter_mut().find(|h| h.0 == k) { None => heads.push((k, v)), Some(_) if ["host", "origin", "authorization", "content-length", "transfer-encoding", "content-type", "mcp-session-id", "mcp-protocol-version", "mcp-method", "mcp-name", "expect"].contains(&k.as_str()) => return Err(400), Some(h) => { h.1.push_str(", "); h.1.push_str(&v) } } }
    let get = |k: &str| heads.iter().find(|h| h.0 == k).map(|h| h.1.as_str()); if !old && get("host").is_none() { return Err(400) }
    let left = match (get("content-length"), get("transfer-encoding")) { (None, None) => Left::Nothing, (Some(n), None) if !n.is_empty() && n.len() < 16 && n.bytes().all(|b| b.is_ascii_digit()) => match n.parse().unwrap_or(0) { 0 => Left::Nothing, n => Left::Bytes(n) }, (None, Some(t)) if t.eq_ignore_ascii_case("chunked") && !old => Left::Size, _ => return Err(400) };
    let link = get("connection").unwrap_or("").to_ascii_lowercase(); let says = |t: &str| link.split(',').any(|x| x.trim() == t); let keep = if old { says("keep-alive") } else { !says("close") }; let polite = match get("expect") { None => false, Some(e) if e.eq_ignore_ascii_case("100-continue") => true, _ => return Err(417) };
    Ok(Asked { method: String::from_utf8_lossy(m).into(), url: String::from_utf8_lossy(u).into(), old, keep, left, polite, heads })
}
fn end_of_head(b: &[u8]) -> Option<usize> { b.windows(4).position(|w| w == b"\r\n\r\n").map(|i| i + 4) }
/// Takes what it can of a body out of `got`. Gives the piece, or an error if the chunks make no sense.
fn piece(left: &mut Left, got: &mut Vec<u8>) -> Result<Vec<u8>, ()> {
    const MOST: usize = 64 << 10; loop { match *left {
        Left::Nothing => return Ok(vec![]), Left::Bytes(n) | Left::Chunk(n) => { let k = got.len().min(MOST).min(n.min(MOST as u64) as usize); let d: Vec<u8> = got.drain(..k).collect(); let n = n - k as u64; *left = match (*left, n) { (Left::Bytes(_), 0) => Left::Nothing, (Left::Bytes(_), n) => Left::Bytes(n), (_, 0) => Left::Gap, (_, n) => Left::Chunk(n) }; return Ok(d) }
        Left::Gap => { if got.len() < 2 { return Ok(vec![]) } if &got[..2] != b"\r\n" { return Err(()) } got.drain(..2); *left = Left::Size }
        Left::Size | Left::Tail => { let Some(i) = got.iter().position(|b| *b == b'\n') else { return if got.len() > 1000 { Err(()) } else { Ok(vec![]) } }; let row: Vec<u8> = got.drain(..=i).collect(); let row = row.strip_suffix(b"\r\n").ok_or(())?; if *left == Left::Tail { if row.is_empty() { *left = Left::Nothing } continue }
            let n = row.split(|b| *b == b';').next().unwrap_or(b""); if n.is_empty() || n.len() > 12 || !n.iter().all(u8::is_ascii_hexdigit) { return Err(()) } let n = u64::from_str_radix(&String::from_utf8_lossy(n), 16).map_err(|_| ())?; *left = if n == 0 { Left::Tail } else { Left::Chunk(n) } }
    } }
}
/// Adds bytes to what was left over from last time, and gives back the whole letters in it.
fn letters(half: &mut Vec<u8>, new: &[u8]) -> String { half.extend_from_slice(new); let mut out = String::new(); loop { match std::str::from_utf8(half) { Ok(t) => { out.push_str(t); half.clear(); return out } Err(e) => { let n = e.valid_up_to(); out.push_str(&String::from_utf8_lossy(&half[..n])); match e.error_len() { Some(k) => { out.push('\u{fffd}'); half.drain(..n + k); } None => { half.drain(..n); return out } } } } } }
fn reason(s: u16) -> &'static str { match s { 100 => "Continue", 200 => "OK", 202 => "Accepted", 204 => "No Content", 400 => "Bad Request", 401 => "Unauthorized", 403 => "Forbidden", 404 => "Not Found", 405 => "Method Not Allowed", 406 => "Not Acceptable", 408 => "Request Timeout", 410 => "Gone", 413 => "Content Too Large", 415 => "Unsupported Media Type", 417 => "Expectation Failed", 429 => "Too Many Requests", 431 => "Request Header Fields Too Large", 500 => "Internal Server Error", 505 => "HTTP Version Not Supported", _ => "Status" } }

struct Watcher { orders: Arc<Orders>, heard: UnixStream, http: Option<TcpListener>, socket: Option<UnixListener>, files: Files, tell: Box<dyn Fn(In) + Send>, all: HashMap<u64, Conn>, /** Which connection a request or a pipe is on. */ whose: HashMap<u64, u64>, last: u64, full: Instant }
impl Watcher {
    fn next(&mut self) -> u64 { self.last += 1; self.last }
    fn run(mut self) {
        let mut b = vec![0u8; 64 << 10]; loop {
            loop { let d = self.orders.list.lock().unwrap().pop_front(); match d { Some(d) => self.obey(d), None => break } } if Arc::strong_count(&self.orders) == 1 { return }
            let now = Instant::now(); let mut keys = vec![0, 0, 0]; let mut l = vec![Watch { fd: self.heard.as_raw_fd(), read: true, write: false, gone: false }, Watch { fd: self.http.as_ref().map_or(-1, |h| h.as_raw_fd()), read: now >= self.full, write: false, gone: false }, Watch { fd: self.socket.as_ref().map_or(-1, |h| h.as_raw_fd()), read: now >= self.full, write: false, gone: false }]; let mut soon = now + Duration::from_secs(3600); if self.full > now { soon = self.full }
            for (k, c) in &self.all { keys.push(*k); l.push(Watch { fd: c.sock.fd(), read: c.reads(), write: c.busy(), gone: false }); soon = soon.min(c.until()); }
            wait(&mut l, (soon.saturating_duration_since(now).as_millis() as i32).saturating_add(1));
            if l[0].read { while self.heard.read(&mut b).is_ok_and(|n| n > 0) {} } if l[1].read { self.greet_web() } if l[2].read { self.greet_file() }
            for (k, w) in keys.iter().zip(&l).skip(3) { let Some(mut c) = self.all.remove(k) else { continue }; if self.serve(&mut c, *w, &mut b) { self.all.insert(*k, c); } else { self.lose(c) } }
        }
    }
    /// A connection is over: whoever was waiting on it hears so.
    fn lose(&mut self, c: Conn) { if let Some(r) = &c.req { if self.whose.remove(&r.id).is_some() && !r.answered { (self.tell)(In::Gone(r.id)) } } if let Some(p) = &c.pipe { if self.whose.remove(&p.id).is_some() && p.hello { (self.tell)(In::Lost(p.id)) } } }
    fn welcome(&mut self, sock: Sock, pipe: bool) { let k = self.next(); let pipe = pipe.then(|| { let id = self.next(); self.whose.insert(id, k); Pipe { id, hello: false, wanted: false, over: false, half: vec![] } }); let now = Instant::now(); self.all.insert(k, Conn { key: k, sock, got: vec![], out: vec![], file: None, req: None, pipe, since: now, moved: now, last: None, eof: false }); }
    fn count(&self, pipes: bool) -> usize { self.all.values().filter(|c| c.pipe.is_some() == pipes).count() }
    fn greet_web(&mut self) { for _ in 0..64 { let Some(h) = &self.http else { return }; match h.accept() { Ok((s, from)) => if from.ip().is_loopback() && self.count(false) < MOST && s.set_nonblocking(true).is_ok() { let _ = s.set_nodelay(true); self.welcome(Sock::Web(s), false) }, Err(e) => { if e.kind() != ErrorKind::WouldBlock { self.full = Instant::now() + Duration::from_millis(200) } return } } } }
    /// Only this person's own programs get past here, whatever the file's permissions say.
    fn greet_file(&mut self) { for _ in 0..64 { let Some(h) = &self.socket else { return }; match h.accept() { Ok((s, _)) => if peer(s.as_raw_fd()) == Some(me()) && self.count(true) < PIPES && s.set_nonblocking(true).is_ok() { self.welcome(Sock::File(s), true) }, Err(e) => { if e.kind() != ErrorKind::WouldBlock { self.full = Instant::now() + Duration::from_millis(200) } return } } } }

    fn obey(&mut self, d: Do) {
        match d {
            Do::Listen(port, back) => { let r = TcpListener::bind((Ipv4Addr::LOCALHOST, port)).and_then(|l| { l.set_nonblocking(true)?; let p = l.local_addr()?.port(); Ok((l, p)) }); let _ = back.send(match r { Ok((l, p)) => { self.http = Some(l); Ok(p) } Err(e) if e.kind() == ErrorKind::AddrInUse => Err(format!("EADDRINUSE: port {port} is taken")), Err(e) => Err(format!("EIO: {e}")) }); }
            Do::Unlisten(back) => { self.http = None; let _ = back.send(()); } Do::Hangup(every) => { let go: Vec<u64> = self.all.iter().filter(|(_, c)| c.pipe.is_none() && (every || (c.req.is_none() && !c.busy()))).map(|(k, _)| *k).collect(); for k in go { if let Some(c) = self.all.remove(&k) { self.lose(c) } } }
            Do::Want(id) => self.with(id, |c| { if let Some(p) = &mut c.pipe { p.wanted = true } else if let Some(r) = &mut c.req { r.wanted = true; if r.polite && c.got.is_empty() && r.left != Left::Nothing { c.out.extend_from_slice(b"HTTP/1.1 100 Continue\r\n\r\n") } r.polite = false } true }),
            Do::Reply(id, status, heads, body) => self.with(id, |c| { if let Some(r) = &mut c.req { if !r.answered { c.out.extend(answer(r, status, &heads, Some(body.len()))); if status != 204 && !r.bare { c.out.extend(body) } r.answered = true } } true }),
            Do::Start(id, status, heads) => self.with(id, |c| { if let Some(r) = &mut c.req { if !r.answered { r.chunks = !r.old; if r.old { r.keep = false } c.out.extend(answer(r, status, &heads, None)) } } true }),
            Do::More(id, d) => self.with(id, |c| { if c.pipe.is_some() { c.out.extend(d) } else if let Some(r) = &c.req { if !d.is_empty() && !r.answered { if r.chunks { c.out.extend(format!("{:x}\r\n", d.len()).bytes()); c.out.extend(d); c.out.extend_from_slice(b"\r\n") } else { c.out.extend(d) } } } c.out.len() <= UNREAD }),
            Do::Finish(id) => self.with(id, |c| { if let Some(r) = &mut c.req { if !r.answered { if r.chunks { c.out.extend_from_slice(b"0\r\n\r\n") } r.answered = true } } true }),
            Do::Bye(id) => self.with(id, |c| { c.last = Some(Instant::now()); true }),
        }
    }
    fn with(&mut self, id: u64, f: impl FnOnce(&mut Conn) -> bool) { let Some(k) = self.whose.get(&id).copied() else { return }; let Some(mut c) = self.all.remove(&k) else { return }; if c.out.is_empty() { c.moved = Instant::now() } if f(&mut c) && self.go(&mut c) { self.all.insert(k, c); } else { self.lose(c) } }

    /// Something happened on a connection, or its time is up. Says whether to keep it.
    fn serve(&mut self, c: &mut Conn, w: Watch, b: &mut [u8]) -> bool {
        if w.gone && !c.reads() { return false }
        if w.read && c.reads() { match c.sock.read(b) { Ok(0) => { c.eof = true; if c.last.is_some() || (c.pipe.is_none() && !(c.busy() && c.req.as_ref().is_some_and(|r| r.answered))) { return false } } Ok(n) => if c.last.is_none() { if c.got.is_empty() && c.req.is_none() && c.pipe.is_none() { c.since = Instant::now() } c.got.extend_from_slice(&b[..n]) }, Err(e) if e.kind() == ErrorKind::WouldBlock || e.kind() == ErrorKind::Interrupted => {} Err(_) => return false } }
        if !self.go(c) { return false } if Instant::now() < c.until() { return true }
        // Too slow. Somebody who's half way through asking is told so.
        if c.last.is_some() || c.busy() || c.pipe.is_some() || (c.req.is_none() && c.got.is_empty()) { return false } if let Some(r) = &mut c.req { if self.whose.remove(&r.id).is_some() { (self.tell)(In::Gone(r.id)) } r.answered = true } c.refuse(408); c.flush()
    }
    /// Sends what's waiting and takes in what has come, turn by turn, until there's nothing more to do for now.
    fn go(&mut self, c: &mut Conn) -> bool { loop { if !c.flush() || !self.turn(c) { return false } if !c.busy() { return true } if !c.flush() { return false } if c.busy() { return true } } }
    /// Takes a connection as far as it can go with what has come in.
    fn turn(&mut self, c: &mut Conn) -> bool {
        if let Some(p) = &mut c.pipe {
            if c.last.is_some() { return !c.out.is_empty() && !c.eof }
            if !p.hello { let Some(i) = c.got.iter().position(|b| *b == b'\n') else { return c.got.len() < 4000 && !c.eof }; let row: Vec<u8> = c.got.drain(..=i).collect(); let row = String::from_utf8_lossy(&row).into_owned(); let Some(asks) = row.strip_prefix(crate::pipe::HELLO) else { c.out.extend_from_slice(b"2This Bench is another version. Quit it from the top bar, then try again.\n"); c.last = Some(Instant::now()); return true }; p.hello = true; (self.tell)(In::Pipe(p.id, asks.trim().into())) }
            if p.wanted && !c.got.is_empty() { p.wanted = false; let n = c.got.len().min(64 << 10); let d: Vec<u8> = c.got.drain(..n).collect(); (self.tell)(In::Text(p.id, letters(&mut p.half, &d))) } else if c.eof && c.got.is_empty() && !p.over { p.over = true; (self.tell)(In::Over(p.id)) } return true
        }
        loop {
            if c.last.is_some() { c.got.clear(); return true } if c.eof && !c.busy() { return false }
            let Some(r) = &mut c.req else {
                let Some(n) = end_of_head(&c.got) else { if c.got.len() > HEAD { c.refuse(431) } return true }; if n > HEAD { c.refuse(431); return true } let head: Vec<u8> = c.got.drain(..n).collect(); let a = match parse(&head[..n - 2]) { Ok(a) => a, Err(s) => { c.refuse(s); return true } }; let id = self.next();
                let mut r = Req { id, left: a.left, wanted: false, told: false, keep: a.keep, old: a.old, polite: a.polite, began: Instant::now(), chunks: false, bare: a.method == "HEAD", answered: false, spare: 256 << 10 };
                if a.method == "GET" || a.method == "HEAD" { if let Some((path, kind)) = self.files.get(a.url.split('?').next().unwrap_or("")) { let local = a.heads.iter().find(|h| h.0 == "host").is_some_and(|h| { let h = h.1.to_ascii_lowercase(); let name = h.rsplit_once(':').map_or(h.as_str(), |(n, p)| if p.bytes().all(|b| b.is_ascii_digit()) { n } else { h.as_str() }); matches!(name, "127.0.0.1" | "localhost" | "[::1]") });
                    let heads = format!("Content-Type\n{kind}\nCache-Control\n{}\nX-Content-Type-Options\nnosniff\nCross-Origin-Resource-Policy\nsame-origin\nReferrer-Policy\nno-referrer\nX-Frame-Options\nDENY\nContent-Security-Policy\n{}", if a.url.starts_with("/build/") { "max-age=31536000, immutable" } else { "no-cache" }, rules(kind));
                    match (local, File::open(path).and_then(|f| { let n = f.metadata()?.len(); Ok((f, n)) })) { (true, Ok((f, n))) => { c.out.extend(answer(&r, 200, &heads, Some(n as usize))); if !r.bare { c.file = Some(f) } } (false, _) => c.out.extend(answer(&r, 403, "", Some(0))), _ => c.out.extend(answer(&r, 404, "", Some(0))) } r.answered = true; c.req = Some(r); return true } }
                self.whose.insert(id, c.key); let heads = a.heads.iter().map(|(k, v)| format!("{k}\n{v}")).collect::<Vec<_>>().join("\n"); c.req = Some(r); (self.tell)(In::Head { id, method: a.method, url: a.url, heads }); return true
            };
            if !r.answered { // Its body goes over a piece at a time, each when the last has been dealt with.
                if r.wanted && !r.told { match piece(&mut r.left, &mut c.got) { Err(()) => { self.whose.remove(&r.id); (self.tell)(In::Gone(r.id)); r.answered = true; c.refuse(400) } Ok(d) => { if !d.is_empty() { r.wanted = false; (self.tell)(In::Data(r.id, d)) } else if r.left == Left::Nothing { r.told = true; (self.tell)(In::End(r.id)) } } } } return true
            }
            let id = r.id; if !c.out.is_empty() || c.file.is_some() { return true } self.whose.remove(&id);
            // It has its answer. What's left of a small body is thrown away, so the connection can be used again. A big one isn't worth it.
            if r.keep { match piece(&mut r.left, &mut c.got) { Ok(d) if d.is_empty() && r.left == Left::Nothing => { c.req = None; c.since = Instant::now(); continue } Ok(d) if d.is_empty() => return true, Ok(d) if d.len() <= r.spare => { r.spare -= d.len(); continue } _ => {} } }
            c.sock.done_writing(); c.last = Some(Instant::now()); return true
        }
    }
}
/// The start of an answer. How long it is and how the connection goes on is settled here, whatever the door says.
fn answer(r: &Req, status: u16, heads: &str, length: Option<usize>) -> Vec<u8> {
    let mut o = format!("HTTP/1.1 {status} {}\r\n", reason(status)); let mut h = heads.split('\n'); while let (Some(k), Some(v)) = (h.next(), h.next()) { let l = k.to_ascii_lowercase(); if !["content-length", "transfer-encoding", "connection"].contains(&l.as_str()) && !v.contains(['\r', '\0']) && !k.contains(['\r', '\0']) { o.push_str(&format!("{k}: {v}\r\n")) } }
    match length { Some(n) if status != 204 => o.push_str(&format!("Content-Length: {n}\r\n")), None if r.chunks => o.push_str("Transfer-Encoding: chunked\r\n"), _ => {} } if !r.keep { o.push_str("Connection: close\r\n") } else if r.old { o.push_str("Connection: keep-alive\r\n") } o.push_str("\r\n"); o.into_bytes()
}
impl Conn {
    /// Whether it still has something to be sent.
    fn busy(&self) -> bool { !self.out.is_empty() || self.file.is_some() }
    /// Whether there's any point in listening to it now. Once enough has come in, it waits its turn.
    fn reads(&self) -> bool { if self.eof { return false } if self.last.is_some() { return true } if let Some(p) = &self.pipe { return !p.hello || self.got.len() < 64 << 10 } match &self.req { None => self.got.len() <= HEAD, Some(r) => self.got.len() < if r.wanted { 256 << 10 } else { HEAD } } }
    /// When to stop waiting for it.
    fn until(&self) -> Instant { if let Some(t) = self.last { return t + LAST } if self.busy() { return self.moved + STUCK } if let Some(p) = &self.pipe { return if p.hello { self.since + Duration::from_secs(1 << 30) } else { self.since + HEAD_IN } } match &self.req { None if self.got.is_empty() => self.since + QUIET, None => self.since + HEAD_IN, Some(r) if r.answered => self.moved + STUCK, Some(r) if r.left != Left::Nothing => r.began + ALL_IN, _ => self.since + Duration::from_secs(1 << 30) } }
    fn refuse(&mut self, status: u16) { self.out.extend(format!("HTTP/1.1 {status} {}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n", reason(status)).bytes()); if self.flush() { self.sock.done_writing() } self.last = Some(Instant::now()) }
    /// Sends what it can. False if there's nobody there.
    fn flush(&mut self) -> bool {
        loop {
            if self.out.is_empty() { let Some(f) = &mut self.file else { return true }; let mut b = vec![0; 256 << 10]; match f.read(&mut b) { Ok(0) => self.file = None, Ok(n) => { b.truncate(n); self.out = b } Err(_) => return false } if self.out.is_empty() { return true } }
            match self.sock.write(&self.out) { Ok(0) => return false, Ok(n) => { self.out.drain(..n); self.moved = Instant::now() } Err(e) if e.kind() == ErrorKind::WouldBlock => return true, Err(e) if e.kind() == ErrorKind::Interrupted => {} Err(_) => return false }
        }
    }
}

#[cfg(test)] mod tests {
    use super::*;
    fn ask(t: &str) -> Result<Asked, u16> { let b = t.replace('\n', "\r\n").into_bytes(); let n = end_of_head(&b).unwrap(); parse(&b[..n - 2]) }
    #[test] fn reads_a_proper_head() { let a = ask("POST /mcp?room=3000 HTTP/1.1\nHost: 127.0.0.1\nX-A:  one \nx-a: two\nContent-Length: 12\n\n").unwrap(); assert_eq!((a.method.as_str(), a.url.as_str(), a.keep, a.left), ("POST", "/mcp?room=3000", true, Left::Bytes(12))); assert_eq!(a.heads[1], ("x-a".into(), "one, two".into())); assert!(!ask("GET / HTTP/1.0\n\n").unwrap().keep); assert_eq!(ask("POST / HTTP/1.1\nHost: a\nTransfer-Encoding: Chunked\n\n").unwrap().left, Left::Size) }
    #[test] fn refuses_what_two_readers_could_take_differently() {
        for t in ["GET / HTTP/1.1\n\n", "GET / HTTP/1.1\nHost: a\nHost: b\n\n", "POST / HTTP/1.1\nHost: a\nContent-Length: 5\nTransfer-Encoding: chunked\n\n", "POST / HTTP/1.1\nHost: a\nContent-Length: 5\nContent-Length: 6\n\n", "POST / HTTP/1.1\nHost: a\nContent-Length: +5\n\n", "POST / HTTP/1.1\nHost: a\nContent-Length: 5, 5\n\n", "POST / HTTP/1.1\nHost: a\nContent-Length: 0x5\n\n", "POST / HTTP/1.1\nHost: a\nContent-Length:\n\n", "POST / HTTP/1.1\nHost: a\nTransfer-Encoding: gzip, chunked\n\n", "POST / HTTP/1.0\nTransfer-Encoding: chunked\n\n",
            "GET / HTTP/1.1\nHost : a\n\n", "GET / HTTP/1.1\nHost: a\n folded: x\n\n", "GET / HTTP/1.1\nHost: a\nno colon\n\n", "GET  / HTTP/1.1\nHost: a\n\n", "GET / HTTP/1.1 x\nHost: a\n\n", "get / HTTP/1.1\nHost: a\n\n", "GET /\u{e9} HTTP/1.1\nHost: a\n\n", "GET / HTTP/1.1\nHost: a\nX: \u{1}\n\n", "GET / FTP/1.1\nHost: a\n\n", "GET / HTTP/1.1\nHost: a\nOrigin: https://a\nOrigin: https://b\n\n", "GET / HTTP/1.1\nHost: a\nAuthorization: x\nAuthorization: y\n\n"] { assert_eq!(ask(t), Err(400), "{t}"); }
        assert_eq!(ask("GET / HTTP/2.0\nHost: a\n\n"), Err(505)); assert_eq!(ask("GET / HTTP/1.1\nHost: a\nExpect: tea\n\n"), Err(417)); assert_eq!(parse(b"GET / HTTP/1.1\nHost: a\r\n"), Err(400)); // A line that ends without its \r.
        let many = format!("GET / HTTP/1.1\nHost: a\n{}\n", (0..120).map(|i| format!("x{i}: 1\n")).collect::<String>()); assert_eq!(ask(&many), Err(400));
    }
    #[test] fn joins_chunks_however_they_are_cut() {
        let whole = b"5;note=1\r\nhello\r\n1\r\n \r\n5\r\nworld\r\n0\r\nTrailer: x\r\n\r\nGET"; for cut in 1..whole.len() { let (mut left, mut got, mut out) = (Left::Size, vec![], vec![]); for part in whole.chunks(cut) { got.extend_from_slice(part); loop { let d = piece(&mut left, &mut got).unwrap(); if d.is_empty() { break } out.extend(d) } } assert_eq!((out.as_slice(), left, got.as_slice()), (&b"hello world"[..], Left::Nothing, &b"GET"[..]), "cut at {cut}") }
        for bad in ["\r\n", "g\r\n", "-1\r\n", "5\nhello", "2\r\nhello", "fffffffffffff\r\n"] { let (mut left, mut got) = (Left::Size, bad.as_bytes().to_vec()); let mut r = piece(&mut left, &mut got); if r.is_ok() { r = piece(&mut left, &mut got) } assert!(r.is_err(), "{bad:?}") }
    }
    #[test] fn never_splits_a_letter() { let t = "né 🤖 x".as_bytes(); for cut in 1..t.len() { let mut half = vec![]; assert_eq!(t.chunks(cut).map(|c| letters(&mut half, c)).collect::<String>(), "né 🤖 x") } let mut half = vec![]; assert_eq!(letters(&mut half, b"a\xffb"), "a\u{fffd}b") }
}
