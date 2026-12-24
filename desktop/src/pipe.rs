//! What an AI app starts: this same program with --mcp. It passes lines between its own input and output and the Bench that's running, and starts one quietly in the top bar if there isn't any. It never opens a window or shows in the Dock.
use crate::{cocoa::{me, peer}, lend::{folder, hex, Room}};
use std::{io::{self, BufRead, BufReader, Read, Write}, net::Shutdown, os::{fd::AsRawFd, unix::{fs::PermissionsExt, net::{UnixListener, UnixStream}, process::CommandExt}}, path::{Path, PathBuf}, process::{Command, Stdio}, thread, time::{Duration, Instant}};

/// The first words on the socket file. The number goes up when what follows changes, so an old copy and a new one never misunderstand each other.
pub const HELLO: &str = "bench 1 ";
/// Where the socket file is. The system allows about 100 letters, so a longer way there gets a short name in this person's own temporary folder.
pub fn path(bench: &Path) -> PathBuf { let p = bench.join("door"); if p.as_os_str().len() < 100 { p } else { std::env::temp_dir().join(format!("bench-{}", &hex(&crate::cocoa::sha256(bench.as_os_str().as_encoded_bytes()))[..12])) } }
/// Opens the door's end of it. A file left behind by a Bench that didn't get to tidy up is taken away first, which is safe because only one runs at a time.
pub fn open(bench: &Path) -> io::Result<UnixListener> { folder(bench)?; let p = path(bench); let _ = std::fs::remove_file(&p); let l = UnixListener::bind(&p)?; std::fs::set_permissions(&p, std::fs::Permissions::from_mode(0o600))?; Ok(l) }
/// Somebody's there, and it's this person.
pub fn call(bench: &Path) -> Option<UnixStream> { let s = UnixStream::connect(path(bench)).ok()?; (peer(s.as_raw_fd()) == Some(me())).then_some(s) }

/// Asks the Bench that's running to show its window. False if there's nobody to ask.
pub fn show(bench: &Path) -> bool { call(bench).is_some_and(|mut s| s.set_read_timeout(Some(Duration::from_secs(10))).is_ok() && s.write_all(format!("{HELLO}{SHOW}\n").as_bytes()).is_ok() && s.read(&mut [0]).is_ok()) }
/// What to send for that, in place of the options.
pub const SHOW: &str = "show";

const HELP: &str = "Bench --mcp lets an AI app use the Bench's tools. The app starts it by itself and talks over its input and output.

--level guided   suits a small model: a few tools and short answers. Or tuned for a middling one, or full for a very capable one, which can also write scripts. The options below win over it
--room 16000     the most characters in one answer, or 0 for no limit. Try 3000 for a small model
--pictures off   leaves pictures out, for models that can't see
--data off       leaves the numbers for programs out, for clients that show the model nothing else
--only a,b       offers only these tools
";
fn escape(t: &str) -> String { t.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.,".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect() }
/// The options, written the way they'd be in an address. What they mean is decided by the same code as for HTTP.
pub fn asks(args: &[String]) -> Result<String, String> {
    let mut out: Vec<String> = vec![]; let mut l = args.iter(); while let Some(a) = l.next() { let Some(a) = a.strip_prefix("--") else { return Err(format!("There's no {a}.")) }; let (k, v) = a.split_once('=').map_or((a, None), |(k, v)| (k, Some(v.to_string()))); if !["room", "pictures", "data", "only", "level"].contains(&k) { return Err(format!("There's no --{k}.")) } let v = v.or_else(|| l.next().cloned()).ok_or(format!("--{k} needs a value."))?; out.push(format!("{k}={}", escape(&v))) } Ok(out.join("&"))
}
/// Starts the app without taking the screen. The system's own launcher does it, so that it's an app of its own and not a part of whatever asked for it. With a home of its own, which is for tests, it's started directly unless BENCH_OPEN says otherwise.
fn start() -> io::Result<()> {
    let me = std::env::current_exe()?; let bundle = me.ancestors().nth(3).filter(|b| b.extension().is_some_and(|e| e == "app")); let home = std::env::var("BENCH_HOME").ok(); let mut c = match bundle { Some(b) if home.is_none() || std::env::var_os("BENCH_OPEN").is_some() => { let mut c = Command::new("/usr/bin/open"); c.arg("-g"); if let Some(h) = home { c.args(["--env", &format!("BENCH_HOME={h}"), "--env", &format!("BENCH_PORT={}", crate::port())]); } c.arg("-a").arg(b).args(["--args", "--quiet"]); c } _ => { let mut c = Command::new(&me); c.arg("--quiet").process_group(0); c } };
    c.stdin(Stdio::null()).stdout(Stdio::null()).stderr(Stdio::null()).spawn().map(|_| ())
}
/// Gives the number the program should end with.
pub fn run(args: &[String]) -> i32 {
    if args.iter().any(|a| a == "--help" || a == "-h") { print!("{HELP}"); return 0 } let asks = match asks(args) { Ok(a) => a, Err(e) => { eprintln!("{e}\nBench --mcp --help lists what it takes."); return 2 } };
    let bench = Room::here().bench; let _ = folder(&bench); let mut sock = call(&bench); if sock.is_none() { if let Err(e) = start() { eprintln!("The Bench couldn't be started: {e}"); return 1 } let from = Instant::now(); while sock.is_none() && from.elapsed() < Duration::from_secs(20) { thread::sleep(Duration::from_millis(15)); sock = call(&bench) } }
    let Some(sock) = sock else { eprintln!("The Bench was started but didn't answer. Open it from the Applications folder, then try again."); return 1 }; let (Ok(mut to), Ok(from)) = (sock.try_clone(), sock.try_clone()) else { return 1 }; if to.write_all(format!("{HELLO}{asks}\n").as_bytes()).is_err() { return 1 }
    thread::spawn(move || { let mut b = vec![0; 64 << 10]; let mut i = io::stdin().lock(); while let Ok(n) = i.read(&mut b) { if n == 0 || to.write_all(&b[..n]).is_err() { break } } let _ = to.shutdown(Shutdown::Write); });
    // Every line says where it goes: 1 for messages, 2 for words meant for whoever is looking into a problem.
    let (mut from, mut row, mut code) = (BufReader::new(from), vec![], 0); let mut out = io::stdout().lock(); loop { row.clear(); match from.read_until(b'\n', &mut row) { Ok(0) | Err(_) => return code, Ok(_) => {} } match row[0] { b'1' => if out.write_all(&row[1..]).and_then(|_| out.flush()).is_err() { return 0 }, b'2' => { code = 1; let _ = io::stderr().write_all(&row[1..]); } b'3' => { let _ = io::stderr().write_all(&row[1..]); } _ => {} } }
}
#[cfg(test)] mod tests {
    use super::*;
    #[test] fn takes_its_options() { let a = |l: &[&str]| asks(&l.iter().map(|x| x.to_string()).collect::<Vec<_>>()); assert_eq!(a(&["--room", "3000", "--data=off"]).unwrap(), "room=3000&data=off"); assert_eq!(a(&["--level", "tuned", "--room=0"]).unwrap(), "level=tuned&room=0"); assert_eq!(a(&["--only", "a b,c&d"]).unwrap(), "only=a%20b,c%26d"); assert!(a(&["--room"]).unwrap_err().contains("needs a value")); assert!(a(&["--nope", "1"]).is_err()); assert!(a(&["word"]).is_err()) }
    #[test] fn keeps_the_socket_path_short() { assert_eq!(path(Path::new("/Users/a/Library/Application Support/Bench")), Path::new("/Users/a/Library/Application Support/Bench/door")); assert!(path(Path::new(&format!("/{}", "x".repeat(150)))).as_os_str().len() < 100) }
}
