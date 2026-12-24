//! The tools run in a copy of this program of their own, started when they're first needed. A sum that never pauses can't hold up the door there, it can be ended at any moment, and all the memory it used goes with it.
use crate::{brain::{read, turn, Host, Note}, cocoa::{self, Js, V}, lend::{lend, now, Room}, resources, tunnel};
use std::{collections::HashSet, io::{self, BufRead, BufReader, Write}, process::{Child, ChildStdin, Command, Stdio}, sync::{mpsc::{channel, Sender}, Arc, Mutex}, thread};

/// The app's hold on them. Letting go of it ends them.
pub struct Hands { child: Arc<Mutex<Child>>, to: Option<ChildStdin> }
impl Hands {
    pub fn hire(n: u64, notes: Sender<Note>, host: Arc<dyn Host>) -> io::Result<Hands> {
        let mut child = Command::new(std::env::current_exe()?).arg("--hands").stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped()).spawn()?; let (to, out, err) = (child.stdin.take(), child.stdout.take(), child.stderr.take()); let child = Arc::new(Mutex::new(child)); let c = child.clone(); let id = V::from(n as f64);
        thread::spawn(move || { for line in BufReader::new(out.unwrap()).lines().map_while(Result::ok) { if notes.send(("back", vec![id.clone(), line.into()])).is_err() { break } } let _ = c.lock().unwrap().wait(); let _ = notes.send(("left", vec![id])); });
        thread::spawn(move || for line in BufReader::new(err.unwrap()).lines().map_while(Result::ok) { host.log(&line) }); Ok(Hands { child, to })
    }
    /// They always listen, even in the middle of a sum, so this never waits.
    pub fn tell(&mut self, line: &str) { if let Some(t) = &mut self.to { let _ = t.write_all(format!("{line}\n").as_bytes()); } }
}
impl Drop for Hands { fn drop(&mut self) { self.to = None; if let Ok(mut c) = self.child.try_lock() { let _ = c.kill(); } } }

/// Their side: `Bench --hands`. It takes one job a line and answers the same way. When the app goes, so does this.
pub fn run(list: bool) -> Result<(), String> {
    cocoa::hurry(); let (tx, rx) = channel::<Note>(); let stops: Arc<Mutex<HashSet<u64>>> = Arc::default(); let (room, seen) = (Room { wide: true, ..Room::here() }, stops.clone()); let site = std::env::var("BENCH_SITE").unwrap_or_else(|_| format!("http://127.0.0.1:{}/bench.html", crate::port())); let sums = tunnel::Shelf::default(); /* What Python scripts use to reach these tools. */ let script = Some(resources().join("bench.py")).filter(|p| p.is_file()).map(|p| p.to_string_lossy().into_owned()).unwrap_or_default();
    let js = Js::new(move |what, a| { if let Some(r) = lend(&room, what, a) { return r } if let Some(r) = sums.lend(what, a) { return r } let t = a.first().map_or("", |v| v.text()); match what { "say" => { let mut o = io::stdout().lock(); if o.write_all(format!("{t}\n").as_bytes()).and_then(|_| o.flush()).is_err() { std::process::exit(0) } } "stopped" => return Ok(seen.lock().unwrap().contains(&(a[0].num() as u64)).into()), "site" => return Ok(site.as_str().into()), "script" => return Ok(script.as_str().into()), "log" => eprintln!("{t}"), _ => return Err(format!("Nothing answers to {what}.")) } Ok(V::Nil) });
    read(&js, &resources().join("hands.js"))?; if list { println!("{}", js.call("list", &[])?.text()); return Ok(()) } let _ = now();
    thread::spawn(move || { for line in io::stdin().lock().lines().map_while(Result::ok) { if let Some(n) = line.strip_prefix("{\"stop\":").and_then(|r| r.trim_end_matches('}').parse().ok()) { stops.lock().unwrap().insert(n); } if tx.send(("call", vec![line.into()])).is_err() { break } } std::process::exit(0) });
    turn(&js, &rx, &|w| eprintln!("{w}")); Ok(())
}
