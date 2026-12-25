# The Bench as a Mac app

The whole Bench in one app: a window, a face in the top bar, and the doors that AI apps come in by. It needs no browser, no Node and no network. When there is a network, it looks for newer versions of itself.

- [Open it](#open-it)
- [Updates](#updates)
- [Give it a model](#give-it-a-model)
- [Connect an AI app](#connect-an-ai-app)
- [Designs, kits and the browser](#designs-kits-and-the-browser)
- [On another Mac](#on-another-mac)
- [When something's wrong](#when-somethings-wrong)
- [What it keeps, and where](#what-it-keeps-and-where)
- [Make it](#make-it)
- [For whoever works on it](#for-whoever-works-on-it)
- [What it can't do yet](#what-it-cant-do-yet)

## Open it

1. Move `Bench.app` to your Applications folder first. Other apps remember where it is, so moving it later means connecting them again. If it was made on this Mac, it's in `dist-desktop`.
2. Open it. A window comes up, and a small face appears in the top bar.

If macOS refuses, it came from another Mac. See [On another Mac](#on-another-mac).

- **Closing the window doesn't quit.** The Dock icon goes and the face stays, so AI apps can go on using the Bench. Click the face to open the window again, or to quit. Right-click it (or Control-click) for a short menu: Open and Quit.
- **Opening it twice** brings up the window that's there. If the second one is another copy, such as a newer one, it asks which you want. Both have the same designs.
- **At login** it starts only if you ask it to: click the face, then Settings, then Start when I log in. It then waits in the top bar without opening its window.

## Updates

A few seconds after it opens, and every six hours, the app asks GitHub for the Bench's [releases](https://github.com/Swiftyos/TheBench/releases). Nothing about you or your designs is sent. GitHub sees your internet address, as it would for any visit.

If there's a newer version, the app downloads it and checks that it's signed by the Bench's maker. Then it asks whether to update. **Update and Restart** puts the new copy where the old one is and opens the Bench again. The old one goes to the Trash once the new one is running. **Later** changes nothing: **Update available** stays beside the version number, and you can press it when you like. The Bench menu has **Check for Updates…** too.

A copy that can't be replaced, such as one still running from the disk image, says so and stays as it is.

## Give it a model

A small model reads what you type and makes the choices. It runs on your Mac, and nothing you type leaves it unless you give the Bench the address of a model somewhere else. Without one you can still open a design, change it by hand, test it and get everything to make it.

Click the face, then Model. The model button at the top of the window shows the same. One of these comes up:

| It says | What that means |
| --- | --- |
| A name and "Running" | One was running already, in llama.cpp, LM Studio or Ollama. The Bench uses it, and won't stop it. |
| Start, and a name | The program and a model are on this Mac. Press it. A small model takes about ten seconds. |
| Something is missing | It says what, and where to get it. The Bench downloads nothing itself. |

What it needs:

1. **llama.cpp**, the program that runs models. With [Homebrew](https://brew.sh): `brew install llama.cpp`. [Other ways](https://github.com/ggml-org/llama.cpp/blob/master/docs/install.md).
2. **A model**, as a GGUF file. The Bench was tried most with [Nanbeige4.3 3B](https://huggingface.co/Nanbeige/Nanbeige4.3-3B). That page leads to its GGUF files. Take `Nanbeige4.3-3B-Q4_K_M.gguf`, 2.8 GB, and put it in `~/Library/Application Support/Bench/models`. "Show that folder" opens it.

It also finds models you already have: in Hugging Face's and llama.cpp's own folders, and in LM Studio's and Ollama's. It leaves out what can't write text and what won't fit. A file counts as fitting when it and about 1.2 GB for the model's notes take less than two thirds of the Mac's memory.

- A model the Bench started stops when you quit the Bench, however it ends. After twenty minutes without work it gives its memory back, and the next question then takes a few seconds longer.
- It answers only on this Mac. Of all web pages, only the Bench's own and ones you've [linked](mcp.md#link-the-web-page) can use it. An old llama.cpp can't be told that, and lets in any page. Link a page before you start the model if that page should use it too.
- LM Studio lets the page in once Enable CORS is on in its server settings. Ollama does once `OLLAMA_ORIGINS` has `app://localhost` in it. The Bench says so when it finds one of them closed.

## Connect an AI app

Click the face, then AI apps, and pick yours. It gets the Bench's tools: designing, checking, simulating, drawing, and writing the files to build something. What it makes shows up in the window, and what you change there is what it sees next.

For these there's one button, if the app is in an Applications folder. The app itself then asks you, and nothing is added until you say yes there.

| App | What happens |
| --- | --- |
| Claude Desktop | It opens a small file, `Bench.mcpb`, and asks whether to install it. If nothing opens, choose Settings, Extensions, Advanced settings, Install Extension, and pick that file. |
| VS Code | It shows what it would add, with an Install button. |
| Cursor | It asks whether to install it. |
| LM Studio | It asks whether to add it. The answers are kept short, which suits small models. |

For the others, and under "By hand" for those four, there's the exact text for this copy of the app and where it goes. All of them come down to one program with one word after it:

```
/Applications/Bench.app/Contents/MacOS/Bench --mcp
```

In Claude Code, for example:

```sh
claude mcp add --scope user bench -- /Applications/Bench.app/Contents/MacOS/Bench --mcp
```

The app doesn't have to be open. An AI app that needs it starts it, in the top bar only. The panel shows who's connected and what's running, with a way to stop it. What the tools do, and more about each app, is in [mcp.md](mcp.md).

None of these AI apps has been tried with it yet. The program was tested with clients written for that, the bundle by starting what's in it, and the addresses against what each app's own pages say.

## Designs, kits and the browser

- **Kits.** In the app, a finished kit goes into a folder you choose, unpacked, and Show in Finder takes you there. An AI app's files go to `~/Documents/Bench`, or another normal folder in your home folder if you name one.
- **Two at once.** If you and an AI change the same design at the same moment, both versions are kept.
- **In a browser.** The app gives the same page to a browser on this Mac, at `http://127.0.0.1:23624/bench.html`. Designs made there stay in that browser. To bring one over, download its project file in the page's Share window and open that on the app's front page.
- **From a link.** A share link has the whole design after its `#`. Put `bench-design:` in front of that part, and the address opens the design in the app: `bench-design:m=…`.
- **A code in the panel** means that a web page wants to use the tools on this Mac. If you didn't ask for it, do nothing. [More about that](mcp.md#link-the-web-page).

## On another Mac

The app is signed only by the Mac that made it, and Apple hasn't checked it. macOS says so and refuses to open it the first time. It needs Apple silicon and macOS 14 or later.

To send it, pack it so that it stays whole:

```sh
ditto -c -k --keepParent dist-desktop/Bench.app Bench.zip
```

On the other Mac, and only with a copy from somebody you trust:

1. Unpack it and move `Bench.app` to the Applications folder with Finder. macOS runs an app from a temporary place if it's opened where it landed.
2. Open it once. macOS says it can't check it. Close that.
3. Open System Settings, then Privacy & Security, and scroll down to Security. Press Open Anyway. The button is there for about an hour after you tried to open the app.
4. Give your login password, and open it. From then on it opens like any other.

Those steps are from Apple's pages, [Safely open apps on your Mac](https://support.apple.com/en-us/102445) and [Open a Mac app from an unknown developer](https://support.apple.com/guide/mac-help/open-a-mac-app-from-an-unknown-developer-mh40616/mac). They haven't been tried with this app on another Mac. A Mac that a company manages may not allow it at all.

To hand it out without any of that, sign and notarise it: change `io.github.swiftyos.thebench` in `desktop/Info.plist` to an identifier of your own, put it and your team in `desktop/src/update.rs`, sign with an Apple Developer ID in place of `-` at the end of `scripts/build-desktop.sh`, and send it to Apple with `notarytool`. The hardened runtime is already on, with one exception that JavaScriptCore needs to run at full speed (`desktop/entitlements.plist`).

## When something's wrong

| What you see | What to do |
| --- | --- |
| No face in the top bar | If the bar is full, macOS hides the ones that don't fit. Open the app again from Applications: that brings up its window. |
| "Some AI apps can't reach it" | Another program has port 23624, perhaps the Node version of the tools. Stop that one, then press Try again. AI apps that start the Bench themselves still work. |
| An AI app has no Bench tools | Quit it completely and open it again. Most look only when they start. |
| A model "didn't start" | The line above the button says why, in the program's own words if it's nothing the Bench knows. An old llama.cpp doesn't know newer models: `brew upgrade llama.cpp`. |
| A model is running, but the page won't use it | It was started so that it keeps pages out. The panel says what to change. |
| "macOS is running the Bench from a temporary place" | Move it to the Applications folder with Finder and open it from there. |
| Anything else | `~/Library/Application Support/Bench/log.txt` says which tools ran, how long they took and what went wrong. |

## What it keeps, and where

Everything is in `~/Library/Application Support/Bench`, and only you can read it.

| File | What it is |
| --- | --- |
| `designs/` | One file for each design, with a picture beside it. The Node program uses the same folder. A gadget's name ends in `.gadget.json`, and the AI tools leave those alone. |
| `models/` | Where you can put a model. |
| `token`, `links.json` | The main token, and the web pages that are linked. Delete `token` and start the app again to get another. |
| `Bench.mcpb` | What Claude Desktop is given to install. |
| `log.txt` | What the app did. It starts again after 1 MB. |
| `window`, `told` | Where the window was, and that you've been told about the top bar. |
| `update/` | A newer version that has been downloaded and is waiting for your yes. |
| `lock`, `door` | Which copy is running, and how `--mcp` finds it. |

Designs you remove go to the Trash. To leave nothing behind, take the Bench out of your AI apps, turn off Start when I log in, quit it, then delete the app and that folder.

## Make it

```sh
sh scripts/build-desktop.sh
```

That makes `dist-desktop/Bench.app`. It needs Rust, Node 22 and Xcode's command line tools, on a Mac with Apple silicon, and downloads nothing. It won't replace a copy that's running. Quit that first, or name another folder to build beside it: `sh scripts/build-desktop.sh dist-desktop/new`. Opening that one asks whether to use it instead.

| Setting | What it does |
| --- | --- |
| `VITE_SHARE_BASE=https://…/bench.html` | Where shared links point. Without it they point at the app on the same Mac, so set it once the page is on the web. |
| `RUNTIME=1` | Packs the 83 MB that "Run one inside the browser" needs. Without it that choice doesn't work in the app. Models in llama.cpp, LM Studio and Ollama do. |
| `PROBE=1` | Makes the copy that the tests drive. Don't hand that one out. |
| `KEEP_WEB=1` | Uses the pages from the last build again, when only the Rust has changed. |

## For whoever works on it

### What the page can ask for

`desk()` in `src/bench/desk/desk.ts` gives the page what a browser can't do, or `null` in a browser. A page should work the same without it.

| | |
| --- | --- |
| `saveKit(name, zip)`, `showKit(folder)` | Asks for a folder, unpacks a kit into a new one there and gives its path, or `null` if they changed their mind. Then shows it in Finder. |
| `desk().save(name, files, folder?)` | Puts files in a new folder in `~/Documents/Bench`, or in one the person chose. It never writes over anything. |
| `desk().choose()`, `reveal(path)` | Asks for a folder, and shows something the app saved. |
| `desk().connect()` | Opens the panel where it says how to connect an AI app. |
| `desk().model` | The model on this Mac: what's there, start, stop. `<MacModel on={…} />` in `model.tsx` shows all of it and hands over a model once there's one to connect to. |
| `desk().designs` | Lists, writes and removes designs, and says when something else has changed them. |
| `desk().about()` | The version, and where files go. |
| `<OpenInApp link={…} />` in `send.tsx` | For the page in a browser: a link that opens the design in the app. It shows nothing in the app itself. |

The page doesn't have to know about its designs being files. In the app's build, `src/bench/desk/start.ts` is put in front of it and keeps its list and the files the same.

The wind tunnel runs natively in the app, behind the same `Tunnel` the page already uses.

- It runs on the Mac's graphics chip, through Metal. The answers differ a little from the engine's own. Over the first few hundred steps that's a few parts in a million. Later the swirls in a wake go their own way, as they do after any tiny change, and only the averages agree.
- It runs on up to eight cores instead if the tunnel has fewer than 20,000 cells, or the chip has no room, or it fails. Those answers are the engine's to the last bit. If the chip fails part way, the cores start again from the beginning, and the chip is left alone until the app is opened again.
- `BENCH_METAL=0` turns the chip off.

### Who can reach what

- The bridge isn't on the network. The app answers `app://localhost/~/…` itself, for its own two views, and only for a POST with a header that no other page could send. The panel and the page each get only their own part of it.
- Nothing but the app's own page can be shown in the window, and no script runs in it that didn't come with it. It can reach itself, models on this Mac, and `https` addresses the person gives it.
- The listener is on 127.0.0.1 only. It checks `Host` and `Origin`, refuses anything two readers could take differently, and has limits on sizes, times and visitors. Files are looked up in a list made at the start, so there's no path to play tricks with.
- `--mcp` talks to the app through a file that only you can open, and each side checks who the other is.
- The tools run in a program of their own. It can't hold up the rest, and stopping a tool really stops it. They can write in the Bench's own folder and in normal folders in your home folder, and nowhere hidden or in Library.
- A model server is started with a clean environment, a list of the pages that may use it, and nothing of what people type on show. It's ended by a small program that holds on to it and notices when the app has gone, even if the app was killed. No other server is ever stopped.
- A `bench-design:` address can only hold a design. The page looks at every part of it before it's shown, as with any shared link.

### How it's put together

It's written in Rust with no crates: only the system's own frameworks and the engine in `engine/`. One program can start in four ways: as the app, as `--mcp`, as `--hands`, which runs the tools, and as `--mind`, which holds on to a model server.

```
AI app ── Bench --mcp ──(file)──┐
AI app, web page ──(HTTP)───────┤ door.rs ── gate.ts ─┬ hands.rs ── the tools
window, panel ──(app://)────────┘ app.rs     (rules)  └ mind.rs ── llama-server
```

The rules stay in one place, the TypeScript in `src/bench/mcp/`. Rust only carries bytes. JavaScriptCore, which is part of macOS, runs that TypeScript in the app, and `src/bench/desk/node.ts` stands in for the few parts of Node it uses. A hidden web view would have been the obvious choice, but macOS puts one to sleep when nothing is on the screen.

| File | What's in it |
| --- | --- |
| `desktop/src/app.rs` | The window, the panel, the menus, and what the pages may ask for. |
| `desktop/src/cocoa.rs` | All the unsafe code: AppKit, WebKit, Metal, JavaScriptCore and a few calls to the C library, with safe functions over them. |
| `desktop/src/door.rs`, `site.rs` | HTTP on 127.0.0.1, and the page's own files. |
| `desktop/src/pipe.rs` | `--mcp`. |
| `desktop/src/brain.rs`, `hands.rs`, `lend.rs` | Run the TypeScript, start the tools' program, and lend both the few things they need from the system. |
| `desktop/src/mind.rs`, `src/bench/desk/mind.ts` | Find models and the program for them, start one and stop it. The first looks and starts, the second decides. |
| `desktop/src/desk.rs`, `tunnel.rs` | Designs and saved files, and the wind tunnel on several cores. |
| `desktop/src/chip.rs` | The wind tunnel on the graphics chip. The sums themselves come from `engine/src/chip.rs`. |
| `src/bench/desk/gate.ts`, `hands.ts` | The TypeScript side of the door and of the tools' program. |
| `src/bench/desk/tools.ts` | Which tools the app offers. Keep it the same as `scripts/bench-mcp.ts`. |
| `src/bench/desk/clients.ts` | What each AI app is given. Keep it the same as [mcp.md](mcp.md#connect-a-client). A test compares the names. |
| `src/bench/desk/panel.tsx`, `model.tsx` | The panel, and the part about the model that the page shows as well. |

### Test it

```sh
cargo test --release --manifest-path desktop/Cargo.toml
PROBE=1 sh scripts/build-desktop.sh desktop/target/probe
pnpm exec vitest run tests/benchDesk.test.ts
BENCH_APP=$PWD/desktop/target/probe/Bench.app/Contents/MacOS/Bench pnpm exec vitest run --config desktop/vitest.config.ts
```

The first checks the Rust. It holds the wind tunnel on several cores to the engine's own answers bit by bit, and the one on the graphics chip to the engine and to published answers. Without a chip it says so and passes over those. `BENCH_TIME=1`, with `says_how_long -- --nocapture` at the end, shows how fast each is. The third drives the app itself, with a pretend model server. The last puts the checks in `tests/benchMcp.test.ts`, unchanged, to the Rust listener. The copy for tests shows nothing on the screen, never takes the keyboard, starts no real model, and keeps everything in the folder that `BENCH_HOME` names.

## What it can't do yet

- Apple silicon only. An Intel Mac passes some things between functions another way, and nobody has tried it.
- It's built for macOS 14 and later, but has only been run on 26.5.
- Updating has been tested in parts, not yet from one real release to the next.
- There's no setting to stop it looking for updates.
- The one-button ways to connect, and starting at login, haven't been tried with the real apps or a real login. In tests the app recognises a start at login and stays in the top bar.
- A page on the internet can't be linked from Safari. See [mcp.md](mcp.md#what-browsers-allow).
