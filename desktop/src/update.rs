//! Looks on GitHub for a newer version, fetches it, checks who signed it, and puts it in this copy's place. It asks nothing of anyone: app.rs does that.
//! Only tools that come with macOS are used: curl to fetch, hdiutil and ditto to unpack, codesign to check.
use crate::cocoa::{self, Js};
use std::{fs, os::unix::process::CommandExt, path::{Path, PathBuf}, process::Command};

const FEED: &str = "https://api.github.com/repos/Swiftyos/TheBench/releases?per_page=20";
/// Downloads have to come from here, whatever the list says.
const FROM: &str = "https://github.com/Swiftyos/TheBench/releases/download/";
/// A new copy is only taken if it's signed by this Apple team and calls itself the Bench. Somebody who hands out their own copies puts their own team here.
const OURS: &str = "=anchor apple generic and certificate leaf[subject.OU] = \"KWSUSB547X\"";
const NAME: &str = " and identifier \"io.github.swiftyos.thebench\"";

/// Where to look, where files may come from, and whether signatures are checked. Only the copy the tests drive can be told otherwise.
pub struct Source { pub feed: String, pub from: String, pub signed: bool }
impl Source {
    /// `None` means don't look: the tests' copy never goes out to the network by itself.
    pub fn new() -> Option<Source> {
        if !cfg!(feature = "probe") { return Some(Source { feed: FEED.into(), from: FROM.into(), signed: true }) }
        let dir = std::env::var("BENCH_UPDATES").ok()?; Some(Source { feed: format!("file://{dir}/releases.json"), from: format!("file://{dir}/"), signed: false })
    }
}

/// A version newer than this one, and where its disk image is.
#[derive(Debug, PartialEq)] pub struct New { pub version: String, url: String }
/// A new copy that has been fetched and checked, waiting for a yes.
pub struct Ready { pub version: String, app: PathBuf }

fn numbers(v: &str) -> Option<[u32; 3]> { let mut n = v.strip_prefix('v').unwrap_or(v).split('.').map(|p| p.parse().ok()); let out = [n.next()??, n.next()??, n.next()??]; n.next().is_none().then_some(out) }
pub fn newer(than: &str, v: &str) -> bool { numbers(v).zip(numbers(than)).is_some_and(|(a, b)| a > b) }

/// The newest release in GitHub's list that's newer than `current` and has a disk image. Early releases count: the Bench has no other kind yet.
fn pick(list: &str, current: &str, from: &str) -> Result<Option<New>, String> {
    // JavaScript reads the list, since there's an engine for it in the system and no reader for JSON in here.
    let js = Js::new(|_, _| Err("Nothing answers here.".into()));
    js.read("function pick(list, from) { return JSON.parse(list).filter((r) => !r.draft).flatMap((r) => r.assets.filter((a) => a.name.endsWith('.dmg') && a.browser_download_url.startsWith(from)).map((a) => r.tag_name + ' ' + a.browser_download_url)).join('\\n') }", "pick")?;
    let found = js.call("pick", &[list.into(), from.into()]).map_err(|_| "GitHub's answer couldn't be read.".to_string())?;
    let mut best: Option<New> = None;
    for (tag, url) in found.text().lines().filter_map(|l| l.split_once(' ')) { let at = best.as_ref().map_or(current, |b| &b.version); if newer(at, tag) { best = Some(New { version: tag.trim_start_matches('v').into(), url: url.into() }) } }
    Ok(best)
}

fn run(program: &str, args: &[&str]) -> Result<Vec<u8>, String> {
    let o = Command::new(program).args(args).output().map_err(|e| format!("{program}: {e}"))?;
    if o.status.success() { Ok(o.stdout) } else { Err(format!("{program}: {}", String::from_utf8_lossy(&o.stderr).trim())) }
}
fn curl(url: &str, more: &[&str]) -> Result<Vec<u8>, String> {
    let only = if url.starts_with("file:") && cfg!(feature = "probe") { "=file" } else { "=https" };
    run("/usr/bin/curl", &[&["-fsSL", "--proto", only, "--proto-redir", only, "--connect-timeout", "20", "-A", "TheBench"], more, &[url]].concat())
}

pub fn find(from: &Source, current: &str) -> Result<Option<New>, String> {
    let list = curl(&from.feed, &["--max-time", "30"])?; pick(&String::from_utf8_lossy(&list), current, &from.from)
}

/// Whether that's a whole app, signed by us, and the version it was said to be. The version is under the signature, so an old copy can't pass for a new one.
fn check(app: &Path, version: &str, signed: bool) -> Result<(), String> {
    let at = app.to_string_lossy();
    if signed { run("/usr/bin/codesign", &["--verify", "--strict", "--deep", "-R", &format!("{OURS}{NAME}"), &at]).map_err(|_| "The new copy isn't signed by the Bench's maker, so it was left alone.".to_string())?; }
    let says = run("/usr/bin/plutil", &["-extract", "CFBundleShortVersionString", "raw", "-o", "-", &app.join("Contents/Info.plist").to_string_lossy()])?;
    if String::from_utf8_lossy(&says).trim() == version { Ok(()) } else { Err("The new copy isn't the version it was said to be.".into()) }
}

/// Fetches the disk image and takes the app out of it, into `dir`.
pub fn fetch(from: &Source, dir: &Path, new: New) -> Result<Ready, String> {
    let (dmg, mount, app) = (dir.join("download.dmg"), dir.join("mount"), dir.join("Bench.app"));
    let _ = run("/usr/bin/hdiutil", &["detach", "-force", "-quiet", &mount.to_string_lossy()]); let _ = fs::remove_dir_all(dir); fs::create_dir_all(&mount).map_err(|e| e.to_string())?;
    curl(&new.url, &["--max-time", "1800", "--max-filesize", "500000000", "-o", &dmg.to_string_lossy()])?;
    // The image is checked before it's opened.
    if from.signed { run("/usr/bin/codesign", &["--verify", "-R", OURS, &dmg.to_string_lossy()]).map_err(|_| "The download isn't signed by the Bench's maker, so it was left alone.".to_string())?; }
    run("/usr/bin/hdiutil", &["attach", "-nobrowse", "-readonly", "-noautoopen", "-quiet", "-mountpoint", &mount.to_string_lossy(), &dmg.to_string_lossy()])?;
    let copied = run("/usr/bin/ditto", &[&mount.join("Bench.app").to_string_lossy(), &app.to_string_lossy()]);
    let _ = run("/usr/bin/hdiutil", &["detach", "-force", "-quiet", &mount.to_string_lossy()]); let _ = fs::remove_file(&dmg);
    copied?; check(&app, &new.version, from.signed)?; Ok(Ready { version: new.version, app })
}

/// The app this program is inside, if it's one that can be replaced.
pub fn own(exe: &Path) -> Result<&Path, String> {
    let app = exe.ancestors().nth(3).filter(|a| a.extension().is_some_and(|e| e == "app")).ok_or("The Bench isn't running from an app.")?;
    if app.components().any(|c| c.as_os_str() == "AppTranslocation" || c.as_os_str() == "Volumes") { return Err("Move the Bench to your Applications folder first, then open it from there.".into()) }
    Ok(app)
}

/// What the old copy is called while the new one hasn't opened yet.
const OLD: &str = "Bench (before update).app";

/// Puts the new copy where the old one is. The old one stays beside it until the new one has opened. If anything fails, it stays where it was.
pub fn place(ready: &Ready, app: &Path, signed: bool) -> Result<(), String> {
    let folder = app.parent().ok_or("That app isn't in a folder.")?; let (next, old) = (folder.join(".Bench-new.app"), folder.join(OLD));
    let cant = |_| "The Bench's folder can't be changed. Download the new version and drag it there yourself.".to_string();
    let _ = fs::remove_dir_all(&next); run("/usr/bin/ditto", &[&ready.app.to_string_lossy(), &next.to_string_lossy()]).map_err(cant)?;
    // Checked again where it now is, in case it changed while it waited.
    if let Err(why) = check(&next, &ready.version, signed) { let _ = fs::remove_dir_all(&next); return Err(why) }
    if old.exists() && !cocoa::trash(&old) { return Err("An older copy is in the way, beside the Bench. Put it in the Trash, then try again.".into()) }
    fs::rename(app, &old).map_err(|e| cant(e.to_string()))?;
    if let Err(e) = fs::rename(&next, app) { let _ = fs::rename(&old, app); return Err(cant(e.to_string())) }
    Ok(())
}

/// Called once a copy is up: the one it replaced goes to the Trash, and so does what was downloaded.
pub fn tidy(app: &Path, downloads: &Path) {
    let old = app.with_file_name(OLD); if old == app || !old.exists() { return }
    // The tests don't put things in the person's Trash.
    if cfg!(any(test, feature = "probe")) { let _ = fs::remove_dir_all(&old); } else { cocoa::trash(&old); }
    let _ = fs::remove_dir_all(downloads);
}

/// Opens the app again once this copy has gone.
pub fn reopen(app: &Path) {
    let _ = Command::new("/bin/sh").args(["-c", "while /bin/kill -0 \"$0\" 2>/dev/null; do /bin/sleep 0.2; done; /usr/bin/open -n \"$1\""]).arg(std::process::id().to_string()).arg(app).process_group(0).spawn();
}

#[cfg(test)] mod tests {
    use super::*;
    fn release(tag: &str, url: &str, draft: bool) -> String { format!("{{\"tag_name\":\"{tag}\",\"draft\":{draft},\"prerelease\":true,\"assets\":[{{\"name\":\"a.dmg\",\"browser_download_url\":\"{url}\"}}]}}") }
    #[test] fn compares_versions_by_number() { assert!(newer("0.5.9", "v0.5.10")); assert!(newer("0.5.2", "0.6.0")); for v in ["0.5.2", "v0.5.1", "0.5", "1.0.0-beta", "", "0.5.3.1"] { assert!(!newer("0.5.2", v), "{v}") } }
    #[test] fn picks_the_newest_that_came_from_us() {
        let ok = |v: &str| format!("{FROM}v{v}/a.dmg");
        let list = format!("[{}]", [release("v0.5.3", &ok("0.5.3"), false), release("v0.6.0", &ok("0.6.0"), false), release("v0.9.0", &ok("0.9.0"), true), release("v1.0.0", "https://example.com/a.dmg", false), release("v0.5.0", &ok("0.5.0"), false)].join(","));
        assert_eq!(pick(&list, "0.5.2", FROM).unwrap(), Some(New { version: "0.6.0".into(), url: ok("0.6.0") })); assert_eq!(pick(&list, "0.6.0", FROM).unwrap(), None); assert_eq!(pick("[]", "0.5.2", FROM).unwrap(), None); assert!(pick("{\"message\":\"rate limit\"}", "0.5.2", FROM).is_err());
    }
    #[test] fn only_replaces_an_installed_app() {
        assert_eq!(own(Path::new("/Applications/Bench.app/Contents/MacOS/Bench")), Ok(Path::new("/Applications/Bench.app")));
        for no in ["/Volumes/The Bench/Bench.app/Contents/MacOS/Bench", "/private/var/folders/x/AppTranslocation/1/d/Bench.app/Contents/MacOS/Bench", "/Users/a/target/release/Bench"] { assert!(own(Path::new(no)).is_err(), "{no}") }
    }
    #[test] fn keeps_the_old_copy_until_the_new_one_has_opened() {
        let dir = std::env::temp_dir().join(format!("bench-place-{}", std::process::id())); let _ = fs::remove_dir_all(&dir);
        let make = |at: &str, v: &str| { let app = dir.join(at); fs::create_dir_all(app.join("Contents")).unwrap(); fs::write(app.join("Contents/Info.plist"), format!("<plist version=\"1.0\"><dict><key>CFBundleShortVersionString</key><string>{v}</string></dict></plist>")).unwrap(); app };
        let (app, fresh) = (make("Applications/Bench.app", "0.5.2"), make("update/Bench.app", "0.6.0")); let old = dir.join("Applications").join(OLD);
        assert!(place(&Ready { version: "0.7.0".into(), app: fresh.clone() }, &app, false).is_err()); assert!(!old.exists()); check(&app, "0.5.2", false).unwrap(); // Not what it was said to be.
        place(&Ready { version: "0.6.0".into(), app: fresh }, &app, false).unwrap(); check(&app, "0.6.0", false).unwrap(); check(&old, "0.5.2", false).unwrap();
        tidy(&old, &dir.join("update")); assert!(old.exists()); // The old one, opened again, leaves itself alone.
        tidy(&app, &dir.join("update")); assert!(!old.exists() && !dir.join("update").exists()); fs::remove_dir_all(&dir).unwrap();
    }
    /// Run by hand with a released disk image: BENCH_DMG=/path/TheBench.dmg BENCH_DMG_VERSION=0.5.2 cargo test -- --ignored
    #[test] #[ignore] fn takes_a_signed_image_and_nothing_else() {
        let (dmg, v) = (std::env::var("BENCH_DMG").unwrap(), std::env::var("BENCH_DMG_VERSION").unwrap()); let dir = std::env::temp_dir().join(format!("bench-update-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap(); fs::copy(&dmg, dir.join("from.dmg")).unwrap();
        // curl reads files only in the tests' copy, so the steps after it are walked here.
        let (mount, app) = (dir.join("mount"), dir.join("Bench.app")); run("/usr/bin/codesign", &["--verify", "-R", OURS, &dir.join("from.dmg").to_string_lossy()]).unwrap();
        fs::create_dir_all(&mount).unwrap(); run("/usr/bin/hdiutil", &["attach", "-nobrowse", "-readonly", "-noautoopen", "-quiet", "-mountpoint", &mount.to_string_lossy(), &dir.join("from.dmg").to_string_lossy()]).unwrap();
        run("/usr/bin/ditto", &[&mount.join("Bench.app").to_string_lossy(), &app.to_string_lossy()]).unwrap(); run("/usr/bin/hdiutil", &["detach", "-force", "-quiet", &mount.to_string_lossy()]).unwrap();
        check(&app, &v, true).unwrap(); assert!(check(&app, "99.0.0", true).is_err());
        // A copy that somebody changed and signed again for themselves is turned away.
        fs::write(app.join("Contents/Resources/extra"), b"x").unwrap(); assert!(check(&app, &v, true).is_err());
        run("/usr/bin/codesign", &["--force", "--sign", "-", &app.to_string_lossy()]).unwrap(); assert!(check(&app, &v, true).is_err()); check(&app, &v, false).unwrap(); fs::remove_dir_all(&dir).unwrap();
    }
}
