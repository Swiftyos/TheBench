//! Runs the Bench's own TypeScript in the system's JavaScript engine. The door's rules run here in the app, on a thread of their own; the tools run in a program of theirs (hands.rs). Both use this loop.
use crate::{cocoa::{Js, V}, door::{Door, In}, hands::Hands, lend::{lend, Room}, mind::Minds};
use std::{path::Path, sync::{mpsc::{channel, Receiver, RecvTimeoutError, Sender}, Arc, Mutex}, time::Duration};

/// Something the TypeScript should hear about: what it is, and the rest.
pub type Note = (&'static str, Vec<V>);
/// What the door asks of the app around it. All of it comes from the door's thread.
pub trait Host: Send + Sync { fn log(&self, words: &str); /** Something the panel shows has changed. `busy` is how many tools are running. */ fn news(&self, busy: usize, clients: usize); /** A page wants in: put the panel, with its code, in front of the person. */ fn show(&self, asks: &str); fn copy(&self, text: &str, secret: bool); /** The answer to something the panel asked. */ fn answer(&self, n: u64, text: &str); /** Another copy was started, so the window should come up. */ fn open(&self) {} /** Something about the model on this Mac has changed. */ fn mind(&self) {} /** Hands an address or a file to the app that opens it, because the person asked for that in the panel. */ fn visit(&self, _: &str) {} fn now(&self) -> Option<f64> { None } }

/// Hands over what has come in, then runs whatever timer is due, and sleeps until there's more. Ends when nobody is left to send anything.
pub fn turn(js: &Js, notes: &Receiver<Note>, log: &dyn Fn(&str)) {
    let hear = |(what, rest): Note| { let mut a = vec![V::from(what)]; a.extend(rest); if let Err(e) = js.call("hear", &a) { log(&e) } };
    loop {
        while let Ok(n) = notes.try_recv() { hear(n) } match js.call("run", &[]) { Ok(V::Yes(true)) => continue, Ok(_) => {} Err(e) => log(&e) }
        let due = js.call("due", &[]).map_or(-1., |v| v.num()); let got = if due < 0. { notes.recv().map_err(|_| RecvTimeoutError::Disconnected) } else { notes.recv_timeout(Duration::from_secs_f64(due / 1e3)) };
        match got { Ok(n) => hear(n), Err(RecvTimeoutError::Timeout) => {} Err(RecvTimeoutError::Disconnected) => return }
    }
}
/// Reads one of the bundle's scripts into a new engine.
pub fn read(js: &Js, file: &Path) -> Result<(), String> { let code = std::fs::read_to_string(file).map_err(|e| format!("{} couldn't be read: {e}", file.display()))?; js.read(&code, &file.file_name().unwrap_or_default().to_string_lossy()).map(|_| ()) }

/// The door's side of the conversation, for the rest of the app.
#[derive(Clone)] pub struct Brain(Sender<Note>);
impl Brain {
    /// Starts the door's thread. `own` starts the tools; without it, whoever is at the other end of `tell` does the work.
    pub fn start(script: std::path::PathBuf, room: Room, host: Arc<dyn Host>, tell: Option<Arc<dyn Fn(u64, &str) + Send + Sync>>, door: impl FnOnce(Box<dyn Fn(In) + Send>) -> std::io::Result<Door>) -> std::io::Result<Brain> {
        let (tx, rx) = channel::<Note>(); let t = tx.clone(); let num = |n: u64| V::from(n as f64);
        let door = door(Box::new(move |i| { let _ = t.send(match i { In::Head { id, method, url, heads } => ("head", vec![num(id), method.into(), url.into(), heads.into()]), In::Data(id, b) => ("data", vec![num(id), b.into()]), In::End(id) => ("end", vec![num(id)]), In::Gone(id) => ("gone", vec![num(id)]), In::Pipe(id, t) => ("pipe", vec![num(id), t.into()]), In::Text(id, t) => ("words", vec![num(id), t.into()]), In::Over(id) => ("over", vec![num(id)]), In::Lost(id) => ("lost", vec![num(id)]) }); }))?;
        let me = tx.clone(); std::thread::Builder::new().name("brain".into()).spawn(move || {
            let (h, hired, count, minds) = (host.clone(), Mutex::new(None::<(u64, Hands)>), Mutex::new(0u64), Minds::new(room.clone(), me.clone()));
            let js = Js::new(move |what, a| {
                if let Some(r) = lend(&room, what, a) { return r } if let Some(w) = what.strip_prefix("mind.") { return minds.lend(w, a) } let n = |i: usize| a.get(i).map_or(0., |v| v.num()); let id = n(0) as u64; let t = |i: usize| a.get(i).map_or("", |v| v.text());
                match what {
                    "listen" => return door.listen(n(0) as u16).map(|p| (p as f64).into()), "unlisten" => door.unlisten(), "hangup" => door.hangup(a.first().is_some_and(|v| v.yes())), "want" => door.want(id), "reply" => door.reply(id, n(1) as u16, t(2), t(3).as_bytes().to_vec()), "start" => door.start(id, n(1) as u16, t(2)), "more" => door.more(id, t(1).as_bytes().to_vec()), "finish" => door.finish(id), "bye" => door.bye(id), "open" => host.open(), "mind" => host.mind(), "visit" => host.visit(t(0)),
                    "hire" => { let mut c = count.lock().unwrap(); *c += 1; if tell.is_none() { let hands = Hands::hire(*c, me.clone(), host.clone()).map_err(|e| format!("EIO: the tools couldn't be started: {e}"))?; *hired.lock().unwrap() = Some((*c, hands)); } return Ok((*c as f64).into()) }
                    "tell" => if let Some(f) = &tell { f(id, t(1)) } else if let Some((k, h)) = &mut *hired.lock().unwrap() { if *k == id { h.tell(t(1)) } }, "fire" => { let mut h = hired.lock().unwrap(); if h.as_ref().is_some_and(|x| x.0 == id) { *h = None } else if tell.is_some() { let _ = me.send(("left", vec![V::from(id as f64)])); } }
                    "log" => host.log(t(0)), "news" => host.news(n(0) as usize, n(1) as usize), "show" => host.show(t(0)), "copy" => host.copy(t(0), a.get(1).is_some_and(|v| v.yes())), "answer" => host.answer(id, t(1)), "clock" => return Ok(host.now().map_or(V::Nil, V::from)),
                    _ => return Err(format!("Nothing answers to {what}.")),
                } Ok(V::Nil)
            });
            if let Err(e) = read(&js, &script) { h.log(&e); return } turn(&js, &rx, &|w| h.log(w));
        })?; Ok(Brain(tx))
    }
    pub fn tell(&self, what: &'static str, rest: Vec<V>) { let _ = self.0.send((what, rest)); }
}
