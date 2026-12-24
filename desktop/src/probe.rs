//! For tests only, and left out of the copy people get. `--door` runs the listener and the door's rules with a test at the other end of its input and output: the test runs the tools and keeps the clock, so the very checks that the Node server passes can be put to this one.
use crate::{brain::{Brain, Host}, door::Door, lend::{quote, Room}, pipe, resources, site};
use std::{io::{self, BufRead, Write}, sync::{mpsc::{channel, Receiver, Sender}, Arc, Mutex}};

fn say(what: &str, rest: &str) { let mut o = io::stdout().lock(); if writeln!(o, "{what} {rest}").and_then(|_| o.flush()).is_err() { std::process::exit(0) } }
struct Test { clock: Mutex<Receiver<f64>> }
impl Host for Test {
    fn log(&self, words: &str) { say("log", &quote(words)) } fn news(&self, _: usize, _: usize) {} fn show(&self, asks: &str) { say("show", asks) } fn copy(&self, text: &str, _: bool) { say("copy", &quote(text)) } fn answer(&self, n: u64, text: &str) { say(if n == 0 { "ready" } else { "answer" }, text) }
    fn now(&self) -> Option<f64> { let c = self.clock.lock().unwrap(); say("clock", ""); c.recv().ok() }
}
pub fn door() {
    let (tick, clock): (Sender<f64>, _) = channel(); let host = Arc::new(Test { clock: Mutex::new(clock) }); let room = Room::here(); let sock = pipe::open(&room.bench).ok();
    let tell = move |n: u64, line: &str| say("job", &format!("{n} {line}")); let brain = Brain::start(resources().join("door.js"), room, host, Some(Arc::new(tell)), |f| Door::open(site::files(&resources().join("page")), sock, f)).unwrap();
    for line in io::stdin().lock().lines().map_while(Result::ok) { let (what, rest) = line.split_once(' ').unwrap_or((&line, "")); match what { "begin" => brain.tell("begin", vec![rest.into()]), "clock" => { let _ = tick.send(rest.parse().unwrap_or(0.)); } "back" => if let Some((n, l)) = rest.split_once(' ') { brain.tell("back", vec![n.parse::<f64>().unwrap_or(0.).into(), l.into()]) }, "panel" => { let (verb, body) = rest.split_once(' ').unwrap_or((rest, "")); brain.tell("panel", vec![1f64.into(), verb.into(), body.into()]) } _ => {} } }
}
