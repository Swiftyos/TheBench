// Raspberry Pi boxes: a games console, a player for the TV, a file store, a private router, an ad blocker, an internet radio, a picture frame that changes, and a screen with the time, the weather and messages on it.
import { finding, type Finding } from "../../lab/finding";
import { airIn } from "../../lab/heat";
import type { Set } from "../../machine/family";
import { bit, board, FLAT, INSERT, metal, part, type Bought } from "../../machine/shelf";
import { box, cone, cut, hull, join, plate, put, rect, rod, type Solid, type V2 } from "../../machine/solid";
import { add, euler, turned, type Vec } from "../../sim/engine";
import { cased, gadget, heard, hold, lead, led5, M2, noticed, program, pushButton, readable, SHELF, strut, use, usbLead, WALL, type CaseAsk, type Do, type Finish, type Fit, type Gadget, type Leds, type Module, type Num } from "../electric";
import { lettered } from "../letters";
import { bent, smooth } from "../parts";
import { make, type Recipe, type Thing } from "../thing";

const { round: R, min, max } = Math, INKY = "#1f2023";
type Kind = "games" | "tv" | "files" | "router" | "blocker" | "radio" | "frame" | "board";
const big5 = (kind: Kind) => ["games", "tv", "files", "router"].includes(kind);

// ---- what each one does ----
type Did = { nums: Num[]; code: string; every: number };
/** For the ones that work by themselves: a light that says it's on, and a button that shuts it down the right way. */
const KEEPER: Did = { every: 40, nums: [["HOLD", 2, "seconds to hold the button before it shuts down"], ["GLOW", 0.35, "how bright its light is, 0 to 1"]], code: `since_down = None
def step(t):
    global since_down
    if not pressed():
        since_down = None
        dot(0, dim((255, 255, 255), GLOW))
    else:
        if since_down is None:
            since_down = t
        dot(0, (255, 255, 255) if t % 300 < 150 else (0, 0, 0))  # keep holding
        if t - since_down > HOLD * 1000:
            dot(0, (0, 0, 0))
            show()
            halt()
    show()` };
const STATIONS: [string, string][] = [["Groove Salad", "groovesalad"], ["Secret Agent", "secretagent"], ["Sonic Universe", "sonicuniverse"], ["Folk Forward", "folkfwd"], ["Bossa Beyond", "bossa"], ["Seven Inch Soul", "7soul"]];
const RADIO: Did = { every: 40, nums: [["STATIONS", STATIONS.map(([n]) => n), "what the screen calls them"], ["LINKS", STATIONS.map(([, id]) => `https://somafm.com/${id}130.pls`), "where each one is, in the same order. Any station's web address will do"], ["CLICK", 0.04, "how much louder one click of the knob makes it"]], code: `at, volume, playing_now, was, since_down, turned = int(kept("station", 0)), kept("volume", 0.5), False, False, None, 0
def tune(n):
    global at, playing_now
    at, playing_now = n % len(STATIONS), True
    play(LINKS[at])
    loudness(volume)
    keep("station", at)
def step(t):
    global volume, playing_now, was, since_down, turned
    moved = clicks() - turned
    turned += moved
    if moved and playing_now:
        volume = min(1, max(0, volume + moved * CLICK))
        loudness(volume)
    now_down = pushed()
    if now_down and not was:
        since_down = t
    if was and not now_down and since_down is not None:  # a short press: on, or the next station
        tune(at + 1 if playing_now else at)
    if now_down and since_down is not None and t - since_down > 900 and playing_now:  # a long one: off
        playing_now, since_down = False, None
        silence()
        keep("volume", round(volume, 2))
    was = now_down
    wipe()
    if playing_now:
        say(1, STATIONS[at])
        bar(volume)
    else:
        big("%d:%02d" % tuple(now()[:2]))
    done()` };
const PHOTOS = (every: number): Did => ({ every: 250, nums: [["EACH", every, "seconds each picture stays"], ["FADE", 1.5, "seconds it takes to turn into the next one"], ["LIT", 7, "hour it lights up in the morning"], ["OUT", 23, "hour it goes dark at night"]], code: `names, at, came = [], -1, 0
def step(t):
    global names, at, came
    wipe()
    if not LIT <= now()[0] < OUT:
        done()
        return 10000
    gone = (t - came) / 1000
    if not names or gone >= EACH + FADE:
        names = pictures()  # somebody may have put new ones in
        at, came, gone = at + 1, t, 0
    if not names:
        say(2, "No pictures yet")
        done()
        return 5000
    picture(names[at % len(names)])
    if gone > EACH:
        picture(names[(at + 1) % len(names)], (gone - EACH) / FADE)
    done()
    return 40 if gone > EACH - 0.3 else 250` });
const PORTRAIT: Did = { every: 40, nums: [["WAIT", 2, "seconds somebody has to stand there first"], ["TURN", 6, "seconds the portrait takes to change"]], code: `share, looked, came = 0, 0, None
def step(t):
    global share, looked, came
    gone, looked = (t - looked) / 1000, t
    if not moving():
        came = None
    elif came is None:
        came = t
    there = came is not None and t - came > WAIT * 1000
    share = min(1, max(0, share + (gone if there else -gone) / TURN))
    names = pictures()
    wipe()
    if len(names) < 2:
        say(2, "It needs two pictures")
    else:
        picture(names[0])
        if share > 0:
            picture(names[1], share)
    done()
    return 40 if share % 1 else 200` };
const FILM = (every: number): Did => ({ every: 1000, nums: [["EVERY", every, "seconds each frame stays"], ["JUMP", 0.5, "seconds of film from one frame to the next"]], code: `moment = kept("moment", 0)
def step(t):
    global moment
    name = still(moment)
    if not name:  # past the end, so round again
        moment = 0
        name = still(0)
    moment = round(moment + JUMP, 3)
    keep("moment", moment)
    wipe()
    if name:
        picture(name)
    else:
        say(2, "Put film.mp4 on it")
    done()
    return int(EVERY * 1000)` });
const BOARD: Did = { every: 500, nums: [["LATITUDE", 51.5, "where you are, for the weather: degrees north, and minus for south"], ["LONGITUDE", -0.1, "degrees east, and minus for west"], ["EACH", 6, "seconds each line at the bottom stays"]], code: `DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December")
def step(t):
    hour, minute, second, day, date, month = now()
    wipe()
    say(0, "%s %d %s" % (DAYS[day - 1], date, MONTHS[month - 1]))
    big("%d:%02d" % (hour, minute))
    lines_now, sky = [], weather()
    if sky:
        lines_now = ["%d degrees, %s" % (round(sky[0]), sky[4]), "%d to %d today, %d%% chance of rain" % (round(sky[1]), round(sky[2]), sky[3])]
    if inbox():
        lines_now.append(inbox())
    if lines_now:
        say(4, lines_now[t // int(EACH * 1000) % len(lines_now)])
    done()` };

// ---- the case for a Raspberry Pi 5 ----
/** Places on the Pi 5's own board, from its middle: x towards its USB sockets, y away from its power and TV sockets. The case's inside walls stand just off it on those two sides, with a bay for the button beside it. */
const X0 = -54.9, X1 = 45.7, Y0 = -31.2, Y1 = 66.4, FLOOR = 3, UP = 7.7, RAD_ = 8, NOOK = 6.3;
/** The box: a base with the Pi screwed to it, and a cover that drops over the lot. `usbFirst` puts the USB sockets in front, for game pads. */
function console5(k: Thing, g: Gadget, o: { usbFirst: boolean; files: boolean; net: boolean; label: string; button: ReturnType<typeof pushButton> }): { size: Vec; slots: number; steps: NonNullable<Finish["steps"]> } {
  const flip = o.usbFirst ? 0 : 180, tall = o.files ? 32.4 : 27.4, top = tall + WALL, mid: V2 = [(X0 + X1) / 2, (Y0 + Y1) / 2], home = (p: Vec): Vec => add([0, 0, 3], turned(euler([0, 0, flip]), [p[0] - mid[0], p[1] - mid[1], p[2]])), link = k.link("case", { on: 0, joint: "fixed", at: home([0, 0, 0]), turn: [0, 0, flip] }), accent = k.accent, d = o.usbFirst ? 1 : -1, face = o.usbFirst ? X1 : X0;
  const slab = (g_: number, z: number, t: number): Solid => plate(rect(X1 - X0 - 2 * g_, Y1 - Y0 - 2 * g_, max(1, RAD_ - g_)), t, [], [...mid, z]), posts: V2[] = [[X0 + NOOK, Y0 + NOOK], [X0 + NOOK, Y1 - NOOK], [X1 - NOOK, Y1 - NOOK]], pi = g.p.boards[0], screws = pi.holes;
  // ---- its openings, each a notch up from the bottom edge, with a sill on the base that fills the lower part ----
  const ports: { at: number; w: number; up: number }[] = [{ at: 19, w: 14.4, up: 25 }, { at: 1.1, w: 14.4, up: 25 }, { at: -17.8, w: 17.2, up: 23 }], ends = ports.map((p) => box(8, p.w, p.up - FLOOR + 1, [X1 - 1, p.at, (p.up + FLOOR - 1) / 2])), sills = ports.map((p) => box(WALL, p.w - 0.5, 5.2, [X1 - WALL / 2, p.at, FLOOR + 2.5])), side = box(41, 8, 12.8, [-17.4, Y0 + 1, 8.6]), sideSill = box(40.5, WALL, 2.4, [-17.4, Y0 + WALL / 2, FLOOR + 1.1]);
  const slits: Solid[] = Array.from({ length: 9 }, (_, i) => plate(rect(2.6, 42, 1.3), 9, [], [-30 + i * 5.2, -1, top - 6])), flank: Solid[] = Array.from({ length: 11 }, (_, i) => box(2.6, 9, 13, [-38 + i * 6, Y1, 16])), slots = 9 * 2.6 * 42 + 11 * 2.6 * 13;
  const name = o.label, words = name ? lettered(name, 9.5, 1, { stroke: 1.9, wide: 82 }).solid : undefined, sign = words && put(words, [o.usbFirst ? 32 : -44, mid[1], 0], [0, 0, o.usbFirst ? 90 : -90]), low = (s: Solid, t: number) => put(s, [0, 0, top - t]), by = 46, lampAt = 32, z = 16.5, out = (p: Solid, y: number): Solid => put(p, [face, y, z], [0, d * 90, 0]);
  const cover = cut(join(cut(hull(slab(1.4, top - 0.02, 0.02), slab(0, top - 1.4, 0.02), slab(0, FLOOR, 0.02)), slab(WALL, FLOOR - 1, tall - FLOOR + 1)), ...posts.map(([x, y]) => rod(3.9, tall - FLOOR - 0.4, "z", [x, y, (tall + FLOOR + 0.4) / 2]))), ...posts.map(([x, y]) => rod(2, 9, "z", [x, y, FLOOR + 4.9])), ...ends, side, ...slits, ...flank, out(o.button.seat.hole!, by), out(rod(2.65, 14, "z", [0, 0, 0], 24), lampAt), ...(sign ? [low(sign, 0.6)] : []));
  k.made(link, "shell", "Cover", cover, "pla", { size: `${R(X1 - X0)} × ${R(Y1 - Y0)} × ${R(top - FLOOR)} mm`, note: `Print it top down. No supports: every opening runs to its bottom edge.${sign ? " Print the letters first, two layers thick, in their own colour, and leave them on the bed." : ""}`, more: sign ? [bit(low(cut(sign, box(300, 300, 1, [0, 0, 1.08])), 0.6), accent)] : [] });
  const base = cut(join(slab(0, 0, FLOOR), ...sills, sideSill, ...screws.map(([x, y]) => rod(2.9, UP - 0.7 - FLOOR, "z", [x, y, (UP - 0.7 + FLOOR) / 2 - 0.01]))), ...screws.map(([x, y]) => rod(0.8, 5.4, "z", [x, y, UP - 0.7 - 2.6])), ...posts.map(([x, y]) => join(rod(1.7, 12, "z", [x, y, 0]), cone(1.5, 3, 1.7, "z", [x, y, 0.84]))), ...Array.from({ length: 7 }, (_, i) => box(30, 2.6, 9, [-10, -15 + i * 5, 0])));
  k.made(link, "back", "Base", base, "pla", { color: INKY, size: `${R(X1 - X0)} × ${R(Y1 - Y0)} × 9 mm`, note: "Print it flat, posts up", fix: "three M3 × 10 countersunk screws from below. The fourth corner is held by the network socket" });
  for (const [x, y] of posts) { k.buy(link, { ...INSERT(), fix: "pressed in with a soldering iron at 220 °C" }, [x, y, FLOOR + 5.45]); k.buy(link, FLAT(3, 10), [x, y, 0], [180, 0, 0]); }
  k.buy(link, { ...pi.b, fix: "M2 screws into printed posts" }, [0, 0, UP]); for (const [x, y] of screws) if (!o.files) k.buy(link, M2(6), [x, y, UP + 0.7]);
  if (o.files) { const hat = board("hat-ssd", "Raspberry Pi SSD kit, 512 GB: drive and M.2 HAT+", [65, 56, 1.6], 40, 62, { chips: [[-6, 0, 42, 22, 2.4], [-29, 0, 5, 24, 4.2]] }); k.buy(link, { ...hat, bits: [...hat.bits, metal(join(...[[29, 24.5], [-29, 24.5], [29, -24.5], [-29, -24.5]].map(([x, y]) => rod(2.4, 16, "z", [x, y, -8.8], 6))), "#c9a24a")], search: "Raspberry Pi SSD Kit 512GB M.2 HAT+", fix: "its own four spacers, whose screws go on through the Pi into the posts" }, [-10, 0, UP + 0.7 + 16.8]); }
  k.buy(link, { ...o.button.buy, fix: "its own nut" }, [face, by, z], [0, d * 90, 0]); k.buy(link, { ...led5("green", "dot0"), fix: "a dab of hot glue" }, [face, lampAt, z], [0, d * 90, 0]);
  for (const [x, y] of [[X0 + 14, Y0 + 14], [X0 + 14, Y1 - 14], [X1 - 14, Y0 + 14], [X1 - 14, Y1 - 14]]) k.buy(link, { ...part("pad-rubber-12", "Rubber foot, ⌀12 mm, sticky-backed", 0.0004, 0.12, [bit(cone(6, 4.6, 3, "z", [0, 0, -1.5]), "#2a2b2d", "rubber")], { size: "⌀12 × 3 mm", search: "self adhesive rubber feet 12 mm" }), fix: "its own glue" }, [x, y, 0]);
  // ---- its leads, off to the back ----
  const back = o.usbFirst ? -1 : 1 /* which way along the board the back of the room is */, wire = (x: number, r: number, name: string, wide: number, far: number, colour: string) => { k.buy(link, { ...part("cable-plug", `The ${name.toLowerCase()}'s plug`, 0.006, 0, [bit(join(box(wide, 19, 7, [0, -9.4, 0], 2), cone(3, r, 7, "y", [0, -22, 0])), colour, "rubber")]), fix: "push it in until it stops" }, [x, Y0 + 1.6, UP + 2.3]); const p = (a: number, b: number, c: number): Vec => home([a, b, c]); lead(k, name, [p(x, Y0 - 20, UP + 2.3), p(x, Y0 - 28, UP + 2), p(x + back * 16, Y0 - far, r - 3 + 1), p(x + back * 60, Y0 - far - 4, r - 3 + 1), p(back > 0 ? X1 + 60 : X0 - 60, Y0 - far + 10, r - 3 + 1)], r, colour, { kg: 0.05 }); };
  wire(-31.3, 2.1, "Power lead (part of its supply)", 11.4, back < 0 ? 44 : 58, "#e9e7e1"); if (o.net) { // a network cable in the back, where the Pi's own socket is
    const p = (a: number, b: number, c: number): Vec => home([a, b, c]), z0 = UP + 1.4 + 6.8;
    k.buy(link, { ...part("cable-net-plug", "The network cable's plug", 0.004, 0, [bit(join(box(16, 11.4, 8, [5.5, 0, 0], 0.8), box(9, 6, 1.4, [7, 0, 4.4]), cone(4.2, 2.9, 9, "x", [18, 0, 0])), "#8f9aa6", "rubber")]), fix: "push it in until it clicks" }, [X1 - 1.4, -17.8, z0]);
    lead(k, "Network cable", [p(X1 + 21, -17.8, z0), p(X1 + 32, -17.8, z0 - 1), p(X1 + 52, -10, 4.2), p(X1 + 84, 4, 2.8), p(X1 + 122, 6, 2.8)], 2.7, "#4d7fa8", { kg: 0.04 });
  }
  if (!o.files && !o.net) { wire(-16.7, 2.6, "HDMI lead to the TV", 12, back < 0 ? 58 : 44, INKY); k.extra("Micro HDMI to HDMI lead, 2 m", 1, 8, "From the box to the TV. The Pi's own socket is the small sort"); }
  // ---- its two pairs of thin wire, round the end of the board and over to the pins ----
  const pinned = o.files ? 29.4 : 17, over = pinned + 2, hue = (path: Vec[], c: string) => bit(bent(smooth(path, 6), 0.9, { n: 8 }), c, "rubber"), from = (y: number, deep: number): Vec => [face - d * deep, y, z];
  k.buy(link, { ...part("cable-inside", "Jumper leads, female to female, 200 mm", 0.004, 2, [hue([from(by, 16), ...(o.usbFirst ? [[8, 42, 14], [-32, 41, 12]] as Vec[] : []), [-47, o.usbFirst ? 26 : 30, 12], [-47, -8, 11.4], [-39, -14, 9.6]], "#d8362a"), hue([from(lampAt, 11), [o.usbFirst ? 8 : -34, 34, over], [-21.4, 30, over + 0.6], [-21.4, 24.5, pinned]], "#e3b52c")], { search: "Dupont jumper wires female to female 20 cm" }), fix: "pushed onto the pins, and soldered to the button and the light" }, [0, 0, 0]);
  const steps: NonNullable<Finish["steps"]> = [{ title: "Put the board in", text: `Put the memory card in the Pi first: you can't reach it afterwards.${o.files ? " Fit the drive to its board, plug in its flat cable, and stand it on the four spacers over the cooler." : ""} Press the brass inserts into the three posts of the cover. Set the Pi on its posts, with its sockets over the sills, and screw it down.`, items: ["pi5", "back", ...(o.files ? ["hat-ssd"] : [])] }, { title: "Fit the button and the light", text: `Solder the button's two wires to the two pads marked J2, by the edge of the board near the power socket. It takes only a signal, so thin wire will do. The light's long leg goes through its resistor to pin ${g.p.leds[0].pin}, and the short one to ground. Then fit both in the front of the cover.`, items: [o.button.buy.type, "led-5-green"] }, { when: "after", title: "Close it", text: "Tuck the wires into the empty bay, lower the cover over the sockets, and drive the three screws in from below. Stick the feet on.", items: ["shell", "bolt-m3x10-flat", "pad-rubber-12"].filter((t) => k.m.items.some((i) => i.type === t)) }];
  return { size: [X1 - X0, Y1 - Y0, top], slots, steps };
}

const TITLE: Record<Kind, string> = { games: "Games console", tv: "TV player", files: "File store", router: "Private router", blocker: "Ad blocker", radio: "Internet radio", frame: "Picture frame", board: "Family screen" };
export const pibox: Recipe = {
  id: "pibox", name: "Raspberry Pi box", how: ["gadget"], what: "a small computer that does one job at home, made with a Raspberry Pi: a retro games console, a media player for the TV, a file store, a private Wi-Fi router with a VPN, an ad blocker, an internet radio or AirPlay speaker, a digital photo frame or slow film, or a screen with the time, weather and messages",
  like: "raspberry pi box raspberry pi case retro games console retro gaming console game console emulator emulation retropie recalbox mini console media centre media center media player tv box streaming box kodi file server nas home server backup server network drive router vpn router travel router wi-fi hotspot access point anonymous private browsing onion tor ad blocker pi-hole pihole internet radio web radio music streamer airplay speaker network speaker digital photo frame digital picture frame photo frame picture frame changing portrait haunted portrait slow movie player slow film information screen dashboard weather screen family screen message screen smart display kiosk", not: /robot|drone|rover|telescope|microscope|robot arm|\bfm (radio|transmitter)|transmitter|ham radio|wooden (photo|picture) frame|frame for (a|my) (print|painting|poster)|jigsaw|board game|garden|mirror|camera/,
  hears: [[/screen|display|dashboard|kiosk|weather|calendar|messages?|noticeboard|info(rmation)?/, { kind: "board" }], [/frame|photos?|pictures?|portrait|painting|slow (movie|film)|film player/, { kind: "frame" }], [/radio|station|speaker|music|airplay|audio|hi.?fi|broadcast/, { kind: "radio" }], [/ad.?block|pi.?hole|adverts?|tracker/, { kind: "blocker" }], [/files?|backup|back up|nas\b|storage|server|cloud|share/, { kind: "files" }], [/router|\bvpn\b|\btor\b|onion|anonym|hot ?spot|access point|snoop|privacy|private(ly)?\b/, { kind: "router" }], [/\btv\b|television|films?|movies?|kodi|plex|media/, { kind: "tv" }], [/games?|gaming|console|emulat|retro.?pie|recalbox|arcade|nintendo|sega|playstation/, { kind: "games" }], [/haunted|changes|changing|spooky|creepy|walk (past|by)/, { shows: "portrait" }], [/slow|one frame|frame a|frame every/, { shows: "film" }], [/airplay|iphone|ipad|speaker/, { plays: "phone" }], [/wall|hang|hung|hallway/, { goes: "wall" }]],
  slots: [
    { id: "kind", name: "Kind", says: "the job it does", pick: { games: "a console for old games, with USB sockets in front for game pads", tv: "a player for films and music, that plugs into the TV", files: "a drive that every computer and phone in the house can reach", router: "a Wi-Fi of your own that sends everything through a VPN, so nobody can look in", blocker: "it keeps adverts off every phone and computer in the house", radio: "a radio or a speaker that plays over the Wi-Fi", frame: "a frame whose picture changes: photos, a haunted portrait or a slow film", board: "a screen with the time, the weather and messages from your phone" }, usual: "games" },
    { id: "shows", name: "Shows", says: "what's in the frame", pick: { photos: "your photos, one after another", portrait: "a portrait that changes while somebody looks at it", film: "a whole film, one frame every few minutes" }, usual: "photos", can: (v) => (v.kind === "frame" ? ["photos", "portrait", "film"] : ["photos"]) },
    { id: "plays", name: "Plays", says: "where the music comes from", pick: { stations: "internet radio stations, picked with a knob", phone: "whatever your iPhone, iPad or Mac sends it (AirPlay)" }, usual: "stations", can: (v) => (v.kind === "radio" ? ["stations", "phone"] : ["stations"]) },
    { id: "goes", name: "Goes", says: "where it goes", pick: { desk: "stands on a desk or a shelf", wall: "hangs on the wall" }, usual: "desk", can: (v) => (v.kind === "frame" || v.kind === "board" ? ["desk", "wall"] : ["desk"]) },
    { id: "pads", name: "Game pads", says: "how many people can play at once", min: 1, max: 4, step: 1, usual: 2, unit: "" },
    { id: "every", name: "Every", says: "seconds each photo or film frame stays", min: 5, max: 600, step: 5, usual: 20, usually: (v) => (v.kind === "frame" && v.shows === "film" ? 150 : 20), unit: "s" },
  ],
  build(v: Set, look) {
    const kind = v.kind as Kind, shows = String(v.shows), phone = kind === "radio" && v.plays === "phone", wall = v.goes === "wall", accent = look.accent, every = Number(v.every), pads = Number(v.pads), title = kind === "frame" ? { photos: "Photo frame", portrait: "Haunted portrait", film: "Slow film frame" }[shows]! : phone ? "Wi-Fi speaker" : TITLE[kind], k = make("pibox", title, look), five = big5(kind), label = look.label && look.label !== "TEST" ? look.label.toUpperCase().slice(0, 14) : "";
    const did = five ? null : kind === "blocker" || phone ? KEEPER : kind === "radio" ? RADIO : kind === "board" ? BOARD : shows === "photos" ? PHOTOS(every) : shows === "portrait" ? PORTRAIT : FILM(every), prog = did && { ...program(title, did.nums, [did.code], did.every), ...(kind === "frame" ? { album: ["00001.jpg", "00002.jpg", "00003.jpg", "00004.jpg"].slice(0, shows === "portrait" ? 2 : 4) } : {}) };
    const press = pushButton(12, accent, 1), key: Module = { ...SHELF.button, buy: press.buy, seat: press.seat, ...(five ? { pad: "J2", note: "It works like the Pi's own button: press it to start, and again to shut down the right way" } : {}) }, leds: Leds[] = five || kind === "blocker" || phone ? [{ tint: five ? "green" : "white", n: 1, lamp: "dot0", as: "Light" }] : [];
    const minute: Do = { id: "minute", name: "Leave it a while", says: "leave it for a while", *go(_, s, st) { for (let i = 0; i < 24; i++) { for (let q = 0; q < 50; q++) st.step(100); yield* hold(s, 0.12, "Time goes by"); } } }, near: Do = { id: "stand", name: "Stand and look at it", says: "stand in front of it and look", *go(w, s) { yield* hold(s, 11, "Looking at the portrait", () => { w.move = true; }); w.move = false; yield* hold(s, 8, "Walking away"); } };
    const share = [`mkdir -p "$HOME/${kind === "files" ? "shared" : "pictures"}"`, `printf '\\n[${kind === "files" ? "shared" : "pictures"}]\\npath = %s/${kind === "files" ? "shared" : "pictures"}\\nread only = no\\nvalid users = %s\\n' "$HOME" "$USER" | sudo tee -a /etc/samba/smb.conf > /dev/null`, `echo "Choose a password for the ${kind === "files" ? "shared" : "pictures"} folder:"`, `sudo smbpasswd -a "$USER"`, "sudo systemctl restart smbd"];
    const g = gadget(k, {
      uses: [...(five || kind === "blocker" || phone ? [{ m: key, as: "Button" }] : []), ...(kind === "radio" ? [use("speaker", "Speaker")] : []), ...(kind === "radio" && !phone ? [use("oled13", "Screen"), use("knob", "Knob")] : []), ...(kind === "frame" || kind === "board" ? [use("hdmi7", "Screen")] : []), ...(shows === "portrait" ? [use("pir", "Movement sensor")] : [])], leds, feed: "usb", can: ["linux"], only: [five ? "pi5" : "zero"], because: five ? "Raspberry Pi 5: quick enough for it, with a fan of its own" : "Raspberry Pi Zero 2 W: the smallest that runs Linux, and this needs no more", prog, glows: five ? [{ lamp: "dot0", tint: "#57e06a" }] : undefined, kit: five,
      about: { games: "", tv: "", files: "", router: "", blocker: "It answers for every advert in the house, and says there's nothing there", radio: phone ? "Pick it on your phone as you would any AirPlay speaker" : "Turn the knob for the volume, press it for the next station, hold it to switch off", frame: { photos: "It shows every picture in its pictures folder, one after another", portrait: "It changes while somebody stands and looks", film: "One frame of film every few minutes" }[shows]!, board: "The time, the weather, and whatever you send it from your phone" }[kind],
      first: kind === "frame" ? [shows === "portrait" ? "stand" : "minute"] : kind === "board" ? ["write"] : kind === "radio" && !phone ? ["press"] : undefined, pokes: kind === "frame" ? [shows === "portrait" ? near : minute] : [], mail: kind === "board" ? ["Back at six, can you put the oven on?", "Swimming is at four today"] : undefined, scene: shows === "portrait" ? "portrait" : "view",
      ...(kind === "frame" && shows !== "film" ? { also: ["samba"], more: share } : {}), ...(kind === "blocker" ? { more: ["# Pi-hole's own installer. It asks a few questions, and the usual answers are fine", "curl -sSL https://install.pi-hole.net | bash"] } : {}), ...(phone ? { also: ["shairport-sync"], more: [`echo 'alsa = { output_device = "plughw:CARD=MAX98357A,DEV=0"; };' | sudo tee -a /etc/shairport-sync.conf > /dev/null`, "sudo systemctl enable shairport-sync"] } : {}),
    });
    const finds: Finding[] = [], steps: NonNullable<Finish["steps"]> = [];
    // ---- the three with a Raspberry Pi 5 in them ----
    if (five) {
      const c = console5(k, g, { usbFirst: kind === "games", files: kind === "files", net: kind === "files" || kind === "router", label: label || { games: "GAMES", tv: "TV", files: "FILES", router: "PRIVATE" }[kind as "games"]!, button: press }), pin = g.p.leds[0].pin.replace(/\D/g, ""), lit = `dtoverlay=gpio-led,gpio=${pin},label=on,trigger=default-on`, W = 8.8, air = airIn({ size: c.size, slots: { mm2: c.slots / 2, high: 20 }, fan: 0.51 }, W), chip = 25 + air.rise + 35;
      finds.push(finding({ id: "cool", name: "Keeping cool", value: chip, limit: 80, unit: "°C", better: "less", says: `Working flat out for an hour in a 25 °C room, its chip settles near ${R(chip)} °C. It slows itself down at 80.`, how: "The heat it makes, carried off by its own cooler's fan through the slots, and then the chip above the air round it", sums: [["Working flat out", `${W} W`], ["The air inside", `${R(air.rise)} °C over the room`], ["The chip over that air", "about 35 °C"], ["Slots", `${R(c.slots / 100)} cm²`]], source: "8.8 W measured by reviewers with every core busy. The cooler moves 1.09 cubic feet a minute, says Raspberry Pi. 35 °C is nominal", limits: "Don't stand anything on top of it" }));
      if (kind === "files") { const mins = (100e9 / 110e6) / 60, slow = (100e9 / 25e6) / 60; finds.push(finding({ id: "copy", name: "The first backup", value: mins, limit: 60, unit: "min", better: "less", says: `100 GB takes ${R(mins)} minutes by network cable, and about ${R(slow)} over the Wi-Fi.`, how: "Bytes over bytes a second", sums: [["By cable", "110 MB a second"], ["Wi-Fi", "about 25 MB a second"]], source: "Gigabit Ethernet less its own overhead. Wi-Fi is nominal, a room away from the router" })); k.fact("photos", "Room for", 100000, "photos", "more"); }
      if (kind === "router") {
        finds.push(finding({ id: "quick", name: "Quick enough", value: 200 / 25, limit: 2, unit: "films at once", better: "more", says: "Its Wi-Fi carries about 200 megabits a second in the same room, enough for eight people watching films in 4K.", how: "What the Wi-Fi carries over what one film takes", sums: [["Its Wi-Fi", "about 200 Mbit/s"], ["One film in 4K", "25 Mbit/s"]], source: "Both nominal. Its chip can scramble far more than its Wi-Fi can carry", limits: "Your own internet connection and your VPN may well be slower" }));
        k.extra("Network cable, 1.5 m", 1, 3, "From the box to your router, or to the socket in a hotel room"); k.note("warn", "Change its passwords first", "It starts up as a network called RaspAP with the password ChangeMe, and its own page opens for admin with the password secret. Anybody can look those up."); k.note("ok", "What a VPN does", "The people running the network you're on can't see what you open. The company running the VPN could, so pick one you trust.");
      }
      const image = { games: ["Recalbox", "It's in the Imager's own list"], tv: ["LibreELEC", "It's in the Imager's own list"], files: ["Raspberry Pi OS Lite", "In its settings, give the Pi a name and a password, and switch SSH on"], router: ["RaspAP", "It's in the Imager's own list, under Other specific-purpose OS. In its settings, give the Pi a user and a password"] }[kind as "games"];
      if (kind === "files") { k.m.code["setup.sh"] = `#!/bin/sh\n# Run this once on the Pi, in your home folder: sh setup.sh\n# It makes one folder that every computer and phone in the house can open with a password.\nsudo apt update\nsudo apt install -y samba\n${share.join("\n")}\n# the light on the front, on while it's running\ngrep -q gpio-led /boot/firmware/config.txt || echo "${lit}" | sudo tee -a /boot/firmware/config.txt\necho "Done. Now type: sudo reboot"\n`; k.extra("Network cable, 1.5 m", 1, 3, "From the box to your router. Much quicker than Wi-Fi"); k.note("warn", "One copy isn't a backup", "Drives fail and boxes get stolen. Keep anything you can't replace in a second place as well."); }
      if (kind === "games") { k.extra("USB game pad", pads, 12, "One for each player. They plug into the front"); k.note("ok", "The games", "It comes with a few free ones. Copy on only games that you own."); }
      if (kind === "tv") k.note("ok", "The remote", "Your TV's own remote works it, down the HDMI lead. Look for HDMI-CEC in the TV's settings if it doesn't.");
      steps.push({ title: "Set up the memory card", text: `Write ${image[0]} to it with Raspberry Pi Imager. ${image[1]}. ${kind === "files" ? "Afterwards, log in (ssh name.local) with setup.sh copied across, and type: sh setup.sh." : `Then open ${kind === "games" ? "recalbox-user-config.txt" : "config.txt"} on the card, and add this line at its end, for the light: ${lit}`}`, items: ["pi5"] }, ...c.steps, ...(kind === "router" ? [{ title: "Set up its network", text: "Switch it on, wait two minutes, join the network called RaspAP from your phone or computer, and open 10.3.141.1. Change its name and its passwords. Then, under WireGuard, choose Upload file, tick the rules for the access point and the kill switch, give it the .conf file from your VPN, and press Start.", items: ["pi5"] }] : []));
      return g.done({ finds, steps, airy: true, use: { games: `Plug it into the TV and its supply, plug the game pads into the front, and press the button. Press it again to shut it down before you pull the plug.`, tv: "Plug it into the TV, a network cable if you have one, and its supply, and press the button. It finds films and music on a USB stick or on any computer in the house.", files: "Stand it by the router with a network cable in the back. On a computer, look for the Pi's name among the network places, and sign in with the password you chose.", router: "Plug a network cable into the back and join its Wi-Fi with your phone or computer. Look up your own address on the web before and after: it should have changed." }[kind as "games"] });
    }
    // ---- the four with the small one ----
    const light: Fit = { as: "Light", seat: { w: 8, h: 8, deep: 14, proud: 2, hole: rod(2.65, 14, "z", [0, 0, 0], 24), fix: "a dab of hot glue" }, buy: led5("white", "dot0"), wires: 2 };
    const rail = 24, ask: Record<"blocker" | "radio" | "frame" | "board", CaseAsk> = {
      blocker: { hold: "flat", r: 15, rows: [[light, "Button"]], port: "up", least: [88, 58], gap: 7, name: "Box", marks: ({ H }) => [{ c: k.accent, s: (t) => put(lettered(label || "AD BLOCKER", 5.4, t, { stroke: 1.1, wide: 62 }).solid!, [0, 10.5 - H / 2, 0]) }] },
      radio: phone ? { hold: "desk", tilt: 8, r: 14, rows: [["Speaker"], [light, "Button"]], least: [96, 96], port: "left", gap: 6 } : { hold: "desk", tilt: 8, r: 14, rows: [["Speaker", "Screen", "Knob"]], least: [150, 74], port: "left", gap: 9 },
      frame: { hold: wall ? "wall" : "desk", tilt: 8, propped: true, r: 3, rows: [["Screen"], ...(shows === "portrait" ? [["Movement sensor"]] : [])], least: [157 + rail * 2, 89 + rail * 2 + (shows === "portrait" ? 14 : 0)], port: wall ? "down" : "left", name: "Back box", tint: INKY },
      board: { hold: wall ? "wall" : "desk", tilt: 8, propped: true, r: 12, panel: INKY, rows: [["Screen"]], least: [188, 128], port: wall ? "down" : "left" },
    }, c = cased(k, g.p, ask[kind as "radio"]);
    // ---- a frame of real wood round the screen ----
    if (kind === "frame") {
      const T = 15, [sx, sy] = c.spots.Screen, eye = shows === "portrait" ? c.spots["Movement sensor"] : null, corner = (x: number, y: number, w: number, h: number): V2[] => [[x - w / 2, y + h / 2], [x + w / 2, y + h / 2], [x + w / 2, y - h / 2], [x - w / 2, y - h / 2]], out = corner(0, 0, c.W, c.H), inn = corner(sx, sy, 156, 88), mix = (i: number, f: number): V2 => [out[i][0] + (inn[i][0] - out[i][0]) * f, out[i][1] + (inn[i][1] - out[i][1]) * f];
      /** One side of it, from corner to corner, sloping down to the picture. */ const bar = (i: number): Solid => { const j = (i + 1) % 4; return hull(...([[6, 0, 1], [T - 1.5, 0, 0.55], [T, 0.06, 0.48]] as Vec[]).map(([t, a, b]) => plate([mix(i, a), mix(j, a), mix(j, b), mix(i, b)], t))); };
      for (const [i, type, name] of [[0, "rail-top", "Top rail"], [1, "rail-side", "Side rail"], [2, "rail-bottom", "Bottom rail"], [3, "rail-side", "Side rail"]] as [number, string, string][]) k.made(c.link, type, name, eye && i === 2 ? cut(bar(i), rod(12.4, 60, "z", [eye[0], eye[1], 0], 48)) : bar(i), "walnut", { at: [0, 0, 0.02], size: `${R(i % 2 ? c.H : c.W)} × ${R([c.H / 2 - sy - 44, c.W / 2 - sx - 78, c.H / 2 + sy - 44, c.W / 2 + sx - 78][i])} × ${T} mm`, note: `Cut its ends so the corners meet, then sand it and oil it.${eye && i === 2 ? " Drill the 25 mm hole for the movement sensor before you glue it." : ""}`, fix: "wood glue in the corners, then epoxy glue to the front of the box" });
      k.extra("Finishing oil, 250 ml", 1, 9, "For the wood"); if (!wall) strut(k, c, { w: 110, long: 74 });
      const dot = 154.9 / 1024; if (shows !== "film") finds.push(finding({ id: "sharp", name: "Sharp enough", value: dot / 1000 / Math.tan(Math.PI / 180 / 60), limit: 1, unit: "m", better: "less", says: `From ${(dot / 1000 / Math.tan(Math.PI / 180 / 60)).toFixed(1)} m or further you can't see the dots its pictures are made of.`, how: "An eye can just tell apart two things a sixtieth of a degree from each other", sums: [["One dot", `${dot.toFixed(2)} mm`]], source: "20/20 eyesight, one minute of arc" })); if (shows === "film") { const days = ((100 * 60) / 0.5) * every / 86400; k.fact("film", "A film of 100 minutes lasts", R(days), "days", "more"); k.note("ok", "The film", "Copy any film you own to the Pi's home folder and call it film.mp4."); }
    }
    if (kind === "board") { if (!wall) strut(k, c, { w: 100, long: 70 }); finds.push(readable(33, 4)); }
    if (kind === "radio") { finds.push(heard("speaker", 2, 60, "a busy kitchen")); if (!phone) k.fact("data", "Takes from your Wi-Fi", R((128 / 8) * 3.6), "MB an hour", "less"); }
    if (kind === "blocker") { finds.push(noticed(0.4, 0.1, 2)); k.fact("cost", "Uses in a year", Math.round(0.15 * 5 * 8.76 * 10) / 10, "kWh", "less"); k.note("warn", "The whole house leans on it", "When it's off, web pages stop loading. Write down the router's old DNS setting first, so anybody can put it back."); }
    // ---- its lead, and how to set it up ----
    const p = c.plug; if (p) usbLead(k, c, kind === "blocker" ? [[p.at[0] - 62, p.at[1] + 6, 3], [p.at[0] - 110, p.at[1] + 30, 2.2]] : wall ? [[p.at[0] - 6, p.at[1] + 1, p.at[2] - 70], [4, p.at[1] - 3, p.at[2] - 200]] : [[p.at[0] - 20, p.at[1] + p.d[1] * 62, 5], [p.at[0] - 60, p.at[1] + p.d[1] * 78, 2.4], [p.at[0] - 100, p.at[1] + p.d[1] * 76, 2.4]], "USB lead (comes with its supply)");
    const use_ = { blocker: "Give it a fixed address in your router's settings, and put that address in as the router's DNS server. From then on every phone and computer asks it first.", radio: phone ? "Plug it in, wait a minute, and pick it on your phone where you'd choose a speaker. Hold the button for two seconds before you pull its plug." : "Press the knob to start. Press again for the next station, turn it for the volume, and hold it down to switch off. Put your own stations at the top of main.py.", frame: shows === "film" ? "Put it where people pass every day, and don't tell them." : `On a computer in the house, open the Pi's name among the network places and drop your ${shows === "portrait" ? "two pictures" : "photos"} in the pictures folder.${shows === "portrait" ? " Name them so the everyday one comes first." : ""}`, board: "Join the topic you chose in the free ntfy app, and anything you send there turns up on the screen. Put your own latitude and longitude at the top of main.py." }[kind as "radio"];
    return g.done({ held: wall, boxes: [c], finds, steps, use: use_ });
  },
  ready: [{ ask: "A Raspberry Pi retro games console for the living room", name: "Retro games console", blurb: "Plug in two pads, press the button, and play the old games on your TV.", set: { kind: "games", shows: "photos", plays: "stations", goes: "desk", pads: 2, every: 20 }, look: { color: "#d9d4c7", accent: "#c8412f", label: "GAMES" } }],
};
