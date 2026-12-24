# Using the Bench from another LLM

The Bench's tools can be used by any program that speaks the Model Context Protocol (MCP): Claude Desktop, Claude Code, Cursor, VS Code, LM Studio and others. They run on this machine and send nothing anywhere. There are two ways to have them:

- **The Mac app** has them inside. Click its face in the top bar, then AI apps, and it does the rest or shows what to paste. It needs no Node and nothing left running. See [desktop.md](desktop.md#connect-an-ai-app).
- **One file for Node 22**, on any system. The rest of this page is about that one. The tools, the rules and the designs are the same.

Contents:

- [What the tools can do](#what-the-tools-can-do)
- [Make the program](#make-the-program)
- [Connect a client](#connect-a-client)
- [Small models](#small-models)
- [Over HTTP](#over-http)
- [Link the web page](#link-the-web-page), and [unlink it](#unlink)
- [When it doesn't work](#when-it-doesnt-work)
- [For whoever writes the tools](#for-whoever-writes-the-tools)

## What the tools can do

`node dist-mcp/bench-mcp.mjs tools` lists the ones your copy has.

| Tool | What it does |
| --- | --- |
| `catalogue` | Lists every kind of thing the Bench can design, and the parts each kind can have. |
| `start_design` | Turns a person's own words into a first design: every size, motor, battery, board and wire, built in 3D and checked. |
| `read_design` | Shows what a design measures, every setting with the values it allows, and who decided what. |
| `change_design` | Changes settings, parts, colours, or the numbers it's held to. Everything else is worked out again. |
| `check_design` | Tests it against what was asked, the rules, the strength of its parts, and a run in the simulator. |
| `find_fixes` | Tries every nearby change and says which ones help, by how much, and what else they move. |
| `run_in_simulator` | Gives it jobs to do in a simulated place, and says second by second what happened, with pictures. |
| `improve_design` | Builds a hundred or so versions of a design that already works, and gives back the best few with what they gain and cost. |
| `study_design` | Stress, shaking, heat, air drag, wear, circuits, tolerances and printing, whichever suit it. |
| `work_out` | About 120 sums from an engineer's data book: parts, drives, pipes and pumps, heat, pressure, rust, welding, testing and planning. |
| `look_at_design` | A picture from any side, close up on one part, or pulled apart to see inside. |
| `make_files` | Writes everything needed to build a finished design into a folder: a guide, the shopping list, drawings, what to print and cut, the circuit and the code. It runs every check first, and makes nothing for a design that fails one. |
| `make_xplane` | Turns a drone, plane, jet, VTOL or helicopter into a folder X-Plane 11 can fly, with a cockpit that has working dials. |
| `draw_antenna` | Simulates an antenna of the model's own shape, given as wires, or as copper on a board. For when none of the usual shapes will do. |
| `draw_design` | Designs something by drawing it, for a thing none of the other ways covers. |
| `share_design`, `open_shared` | Makes a link with the whole design inside it, and opens one. |
| `list_designs` | The designs kept on this machine. |

The usual order is `start_design`, `check_design`, then `find_fixes` and `change_design` until `check_design` says it works. After that, `improve_design` and `make_files`.

They design more than machines: furniture, computer chips, antennas, radio transmitters, and everyday things such as a bottle, a bag or a loaf. If `start_design` can't tell which kind is meant, it lists them all, and the model calls it again with one of them.

Some things are decided by code, whichever model is asking:

- Parts the person's words don't call for are left off and offered instead.
- A setting takes only the values it allows. What the person asked for stays until the model sends new words from them.
- A design counts as finished only when nothing fails, and that includes a run in the simulator. Machines on legs have to manage it from four different starts.
- Things that could easily kill whoever builds them, such as a home-made microwave, aren't started.

A designer that works something out part by part, for a job that can be measured and the tools the person has, is being built. It's switched off for now. It's meant for a thing such as a trebuchet that throws 5 m. Which tools you have comes from Materials, Your tools in the Mac app, which keeps the ticks in `~/Library/Application Support/Bench/workshop.json`. If nobody has ticked any, it's hand tools, a drill and a 3D printer. A model can name others for one design with `tools`. The web page keeps its own ticks in the browser, where these tools can't see them.

Designs are kept in `~/Library/Application Support/Bench/designs`, one file each with a picture beside it. Files to build one go in a new folder in `~/Documents/Bench`, or in another normal folder inside your home folder if you name one. Nothing that's there already is written over.

`more` is there as well. When an answer is too long to send whole, it ends with a code, and `more` reads on from there or looks for a word in all of it.

They can work with numbers, sums, simulations and pictures. They can't reach the internet, order anything, start a machine tool or a printer, or see other files on this machine. A tool that writes files says so, and most clients then ask you first. Simulations are models: before anything has to hold a person up, or could hurt one, test the real thing.

## Make the program

With the Mac app you can skip this: the program is `/Applications/Bench.app/Contents/MacOS/Bench`, and its one argument is `--mcp`.

In the project's folder:

```sh
sh scripts/build-mcp.sh
```

That makes `dist-mcp/bench-mcp.mjs`. Do it again after changing a tool, then restart the client.

Clients want full paths, because most don't start programs from your folder or know where your Node is. This prints both, ready to paste into any client that uses `mcpServers`:

```sh
node -e 'console.log(JSON.stringify({mcpServers:{bench:{command:process.execPath,args:[process.cwd()+"/dist-mcp/bench-mcp.mjs"]}}},null,2))'
```

Below, `/path/to/node` and `/path/to/dist-mcp/bench-mcp.mjs` stand for what it printed. If you update Node with nvm, its path changes, so run it again.

## Connect a client

The client starts the program itself and talks over its input and output. There's no token, and nothing to leave running. If the file already has an `mcpServers`, add only the `bench` part to it.

These come from each client's own documentation, read on 22 December 2026. The server has been tested on a Mac with clients written for the purpose. None of the ones below has been tried.

Claude Desktop, VS Code, Cursor and LM Studio can also be asked to add a server by opening an address or a file. The Mac app does that with one button each. For this program, paste the text.

### Claude Desktop

In the menu bar, choose Claude, then Settings, then Developer, then Edit Config. That opens `~/Library/Application Support/Claude/claude_desktop_config.json`, or `%APPDATA%\Claude\claude_desktop_config.json` on Windows.

```json
{
  "mcpServers": {
    "bench": {
      "command": "/path/to/node",
      "args": ["/path/to/dist-mcp/bench-mcp.mjs"]
    }
  }
}
```

Quit Claude Desktop completely and open it again. Its logs are in `~/Library/Logs/Claude`: `mcp.log`, and `mcp-server-bench.log` for what the Bench said. The connectors you add by web address come from Anthropic's own machines, so they can't reach this one. Use the file.

### Claude Code

```sh
claude mcp add --scope user bench -- /path/to/node /path/to/dist-mcp/bench-mcp.mjs
```

`--scope user` makes it available in every project. Leave it out for this project only, or use `--scope project` to put it in a shared `.mcp.json`. `/mcp` shows whether it's connected, and `claude mcp remove bench` takes it away.

### Cursor

Put this in `~/.cursor/mcp.json` for every project, or `.cursor/mcp.json` in one of them. Save it, then restart Cursor.

```json
{
  "mcpServers": {
    "bench": {
      "type": "stdio",
      "command": "/path/to/node",
      "args": ["/path/to/dist-mcp/bench-mcp.mjs"]
    }
  }
}
```

Cursor's documentation address now leads to docs.grok.com, which calls the product Grok Build and still uses these files. Its table says `type` is needed and its examples leave it out, so this keeps it in. Its logs are in the Output panel, under MCP Logs.

### VS Code

For every project, put this in `~/.copilot/mcp-config.json`. For one project, use `.mcp.json` in its folder.

```json
{
  "mcpServers": {
    "bench": {
      "type": "stdio",
      "command": "/path/to/node",
      "args": ["/path/to/dist-mcp/bench-mcp.mjs"],
      "tools": ["*"]
    }
  }
}
```

Run `MCP: List Servers` from the Command Palette to start or stop it, or to see its output. Older set-ups use `.vscode/mcp.json`, where `mcpServers` is called `servers`. VS Code says the part that reads that file goes in February 2027.

### LM Studio

You need 0.3.17 or later. In the right-hand sidebar choose Program, then Install, then Edit mcp.json.

```json
{
  "mcpServers": {
    "bench": {
      "command": "/path/to/node",
      "args": ["/path/to/dist-mcp/bench-mcp.mjs", "--room", "3000", "--data", "off"]
    }
  }
}
```

LM Studio's page says it uses Cursor's notation and runs local servers, but its only example is a remote one. The last four words are for [small models](#small-models).

### Codex

```sh
codex mcp add bench -- /path/to/node /path/to/dist-mcp/bench-mcp.mjs
```

Or in `~/.codex/config.toml`:

```toml
[mcp_servers.bench]
command = "/path/to/node"
args = ["/path/to/dist-mcp/bench-mcp.mjs"]
tool_timeout_sec = 600
```

Without the last line Codex gives up on a tool after 60 seconds, which is short for a long simulation.

### Gemini CLI

In `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "bench": {
      "command": "/path/to/node",
      "args": ["/path/to/dist-mcp/bench-mcp.mjs"]
    }
  }
}
```

### Goose

In `~/.config/goose/config.yaml`. The timeout is in seconds. Restart Goose afterwards.

```yaml
extensions:
  bench:
    type: stdio
    name: bench
    enabled: true
    cmd: /path/to/node
    args: ["/path/to/dist-mcp/bench-mcp.mjs"]
    envs: {}
    timeout: 600
```

### Zed

In the settings file (`zed: open settings file`):

```json
{
  "context_servers": {
    "bench": {
      "command": "/path/to/node",
      "args": ["/path/to/dist-mcp/bench-mcp.mjs"],
      "env": {}
    }
  }
}
```

### Others

| Client | What to do |
| --- | --- |
| Cline | In its Configure tab choose Configure MCP Servers, and paste the `mcpServers` text for Claude Desktop. |
| Continue | Save the `mcpServers` text for Claude Desktop as `.continue/mcpServers/mcp.json` in the project. It works in agent mode only. |
| Jan | Settings, then MCP Servers, then +. The command is `/path/to/node` and the argument is `/path/to/dist-mcp/bench-mcp.mjs`. |
| Open WebUI | It takes servers over [HTTP](#over-http) only. In the admin part of its settings choose Integrations, then + next to Connectors, then MCP. Set Auth to Bearer, and the main token is the key. From a container the address is `http://host.docker.internal:23624/mcp`. |

## Small models

A small model has little room to think in, so give it less to read. These go after the file's name in `args`:

| Option | What it does |
| --- | --- |
| `--room 3000` | The most characters in one answer. The rest is kept for `more`. It's 16000 unless you say, and 0 means no limit. |
| `--data off` | Sends only the words, and leaves out the numbers meant for programs. |
| `--pictures off` | Leaves pictures out, for models that can't see. |
| `--only start_design,change_design,check_design,find_fixes` | Offers only these tools. A short list is easier to choose from. |

Tools put right what can't be misread, such as `"5"` for 5, or `Drone` for `drone`. For the rest they say what to change: "`body.of` can't be "butter". It can be: petg (printed plastic) | asa (printed, for outdoors) | ply (plywood) | mdf (MDF)."

## Over HTTP

For clients that can't start programs, for several at once, and for web pages, leave this running in a terminal:

```sh
node dist-mcp/bench-mcp.mjs --http
```

The tools are at `http://127.0.0.1:23624/mcp`, and `--port` moves them. Only programs on this machine can connect, and each has to send the main token. It's made on the first run and kept where only you can read it: `~/Library/Application Support/Bench/token` on a Mac, `~/.config/bench/token` on Linux and `%APPDATA%\Bench\token` on Windows. Whoever has it can use the tools, so don't put it in a file you share. `bench-mcp.mjs new-token` makes another, and the old one stops working at once.

In Claude Code:

```sh
claude mcp add --transport http bench http://127.0.0.1:23624/mcp --header "Authorization: Bearer $(cat "$HOME/Library/Application Support/Bench/token")"
```

That copies the token into Claude Code's own settings, so after a `new-token`, take `bench` away and add it again.

In most other clients:

```json
{
  "mcpServers": {
    "bench": {
      "url": "http://127.0.0.1:23624/mcp",
      "headers": { "Authorization": "Bearer THE-TOKEN" }
    }
  }
}
```

| Client | What's different |
| --- | --- |
| Claude Desktop | Can't. It only starts programs. |
| VS Code, Claude Code's `.mcp.json` | Add `"type": "http"`. |
| Cline | Add `"type": "streamableHttp"`. |
| Gemini CLI | Write `httpUrl`, not `url`. |
| Zed | Write `context_servers`, not `mcpServers`. |
| Codex | `url`, and `bearer_token_env_var` with the name of an environment variable that holds the token. |
| Goose | `type: streamable_http`, and `uri`, not `url`. |

The options for small models go in the address: `http://127.0.0.1:23624/mcp?room=3000&data=off`. All clients on one server share the tools' memory, so two that change the same machine will get in each other's way.

## Link the web page

The Bench is also a web page. A page can use the tools on your machine too, once you've let it. On the page, it's the button under Designs from your AI apps. This is how it goes.

1. Have the Mac app open, or leave `node dist-mcp/bench-mcp.mjs --http` running.
2. On the page, ask to link. The app's panel opens by itself, or the terminal shows it: the page's name and address, and a six-digit code.
3. Check that the address is the page you're looking at, and type the code there.

The page gets a token of its own, which works from that address only. The code lasts two minutes and allows five tries. If you see a code you didn't ask for, do nothing, and don't read it out to anyone.

A link is for a whole address, such as `https://bench.example`, and not for one page on it. Don't link an address where other people can publish pages as well.

### Unlink

On the page, choose to unlink. Or in the Mac app's panel, under In your browser. Or in a terminal:

```sh
node dist-mcp/bench-mcp.mjs links          # lists them, with numbers
node dist-mcp/bench-mcp.mjs unlink 1       # by number
node dist-mcp/bench-mcp.mjs unlink all
```

It counts at once, even while the server is running. To disconnect a client, take `bench` out of its settings. To shut out every program that uses HTTP, run `new-token`. To leave nothing behind, delete the folder the token is in.

### What browsers allow

A page served from this machine (`http://localhost:...`) can always ask. A page from the internet has to be `https`, and then it depends on the browser:

| Browser | A page from the internet |
| --- | --- |
| Chrome 142 and later | Works. Chrome asks you first. If you say no, the page only sees that it can't connect. |
| Edge | Probably the same as Chrome, which it's built on. Not confirmed. |
| Firefox 153 and later | Should work, with a question of its own. Pieced together from its bug tracker, not from a finished page. |
| Safari | Doesn't work. It treats `http://127.0.0.1` as an insecure part of a secure page and blocks it without asking. WebKit has had a request to change that since 2017, and it's still open. |

In Safari, open the Bench from this machine, or use another browser.

If the page is inside a frame on another page, the outer one has to pass the permission on, with `allow="loopback-network"` (`local-network-access` before Chrome 145).

Only Chrome was tried, with a page from this machine. Chrome's question to a page from the internet, Firefox and Safari were not.

## When it doesn't work

| What you see | What to do |
| --- | --- |
| The client says it can't start, or `spawn node ENOENT` | Use the full path of Node. |
| It starts and stops at once | Run the same command in a terminal. If nothing happens, it's working and waiting for messages: press Control-C. |
| Tools don't show up | Restart the client. Some look only when they start. |
| `Port 23624 is taken` | Another copy is running, perhaps the Mac app, which has the same tools at the same address. Use that one, stop it, or use `--port`. |
| 401 | The token is wrong, or missing. |
| 403, "Ask for 127.0.0.1 by that name" | The address has another name in it. Use `127.0.0.1` or `localhost`. |
| 403, "This page isn't linked" | Link it, or link it again. |
| 405 | The client is trying the old way of streaming, from 2024. Pick "Streamable HTTP" in its settings, not "SSE". |
| 429 | Too many requests or codes. It says how long to wait. |
| The model says an answer was cut short | It can call `more`. Or give it more room with `--room`. |
| The client gives up on a long tool | Raise its time limit. The server sends progress, but not every client waits for it. |

## For whoever writes the tools

The tools are in `src/bench/studio/tools.ts`, and `scripts/bench-mcp.ts` says which ones the program has. `src/bench/desk/tools.ts` does the same for the Mac app. The page's own small model uses the same ones. `src/bench/mcp/info.ts` has what a client's model is told before it picks one.

- `say` has to make sense alone. Some clients show the model only the words and some only the data, so the words are put in with the data too.
- `data` is rounded to six figures and long lists are cut, except for a linked page, which gets it exactly as it was made.
- The tools run in one thread, one after another unless they wait. They can keep things in memory, but keep nothing there that matters: a tool that takes no notice of being cancelled for three seconds has its thread ended.
- In a long loop, look at `signal.aborted`. It changes even if the loop never pauses.
- Progress may be reported as often as you like. It's thinned out on the way.
- A schema may use `type`, `enum`, `const`, `properties`, `required`, `additionalProperties`, `items`, `anyOf`, `minimum`, `maximum`, their `exclusive` forms, `multipleOf`, `minLength`, `maxLength`, `pattern`, `minItems`, `maxItems`, `uniqueItems`, `default`, `title`, `description`, `examples` and `format`, which is passed on but not checked. The program won't start if a tool uses any other.

The server speaks the 2026-07-28 revision, and the older ones from 2024-11-05 on: tools, progress and cancelling. It has no prompts, resources or tasks. In `src/bench/mcp`, `wire.ts` has what it answers to each message, `stdio.ts` and `http.ts` carry them, `links.ts` looks after the tokens, and `client.ts` is the page's side.

## Where this comes from

- The protocol: [2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28), [2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25)
- Clients: [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers), [Claude Code](https://code.claude.com/docs/en/mcp), [Cursor](https://cursor.com/docs/mcp), [VS Code](https://code.visualstudio.com/docs/copilot/customization/mcp-servers), [LM Studio](https://lmstudio.ai/docs/app/mcp), [Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=cli), [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/), [Goose](https://goose-docs.ai/docs/guides/config-files), [Zed](https://zed.dev/docs/ai/mcp), [Cline](https://docs.cline.bot/mcp/configuring-mcp-servers), [Continue](https://docs.continue.dev/customize/deep-dives/mcp), [Jan](https://docs.jan.ai/desktop/mcp), [Open WebUI](https://docs.openwebui.com/features/tools/mcp)
- The Mac app's one-button ways: [Claude Desktop's bundles](https://github.com/modelcontextprotocol/mcpb/blob/main/MANIFEST.md) and [how it opens them](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop), [VS Code](https://code.visualstudio.com/api/extension-guides/ai/mcp), [Cursor](https://docs.grok.com/build/agents-window/mcp/install-links), [LM Studio](https://lmstudio.ai/docs/app/mcp/deeplink)
- Browsers: [Chrome](https://developer.chrome.com/blog/local-network-access), [the draft rules](https://wicg.github.io/local-network-access/), [Safari](https://bugs.webkit.org/show_bug.cgi?id=171934), [Firefox](https://bugzilla.mozilla.org/show_bug.cgi?id=1481298), [MDN on mixed content](https://developer.mozilla.org/en-US/docs/Web/Security/Mixed_content)
