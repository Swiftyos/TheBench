//! The Bench as a Mac app. One program with a few ways to start: by itself it's the app, `--mcp` is what AI apps run to reach it, `--hands` is the part of it that does the tools' work, and `--mind` keeps hold of a model it started.
mod app; mod brain; mod chip; mod cocoa; mod desk; mod door; mod hands; mod lend; mod mind; mod pipe; #[cfg(feature = "probe")] mod probe; mod site; mod tunnel; mod update;
use std::{path::PathBuf, process::exit};

/// Where docs/mcp.md says the tools are.
pub fn port() -> u16 { std::env::var("BENCH_PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(23624) }
/// The app's own folder of files, next to the program inside the bundle.
pub fn resources() -> PathBuf { let me = std::env::current_exe().and_then(|p| p.canonicalize()).unwrap_or_default(); me.ancestors().nth(2).map(|c| c.join("Resources")).unwrap_or_default() }

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect(); let done = |r: Result<(), String>| match r { Ok(()) => exit(0), Err(e) => { eprintln!("{e}"); exit(1) } };
    match args.first().map_or("", |a| a.as_str()) {
        "--mcp" => exit(pipe::run(&args[1..])), "--hands" => done(hands::run(false)), "--tools" => done(hands::run(true)), "--mind" => done(mind::guard(&args[1..])), #[cfg(feature = "probe")] "--door" => probe::door(),
        #[cfg(feature = "probe")] "--probe" => { app::drive(); done(app::run(args.iter().any(|a| a == "--quiet"))) }
        a => done(app::run(a == "--quiet")),
    }
}
