// What a drone or a plane can carry besides what it needs to fly: lights to be seen by, and a small computer whose camera names what it sees. Also what changes when it has no GPS.
import { clamp, type Vec } from "../../sim/engine";
import type { hoverBrain } from "../brains/hover";
import type { Set, Slot } from "../family";
import type { Maker } from "../model";
import type { Brain, Sim, Skill } from "../play";
import { bit, board, BOARD, buyRod, CAM, camera, part, type Bought } from "../shelf";
import { box, disc, join, put, rod, type Solid, type V2 } from "../solid";
import { bed, carve, channel, SNUG, tall, type Slice } from "./foam";
import { deep, spot, type Fitted, type Surface } from "./wings";

export const EXTRAS: Slot[] = [{ id: "gps", name: "GPS", yes: true, usual: true, says: "knows where it is, so it can hold still in the wind and find its way home" }, { id: "lights", name: "Lights", yes: true, usual: false, says: "red, green and flashing lights, to be seen by at dusk and at night" }, { id: "ai", name: "Recognises things", yes: true, usual: false, says: "a small computer and a camera that name what they see" }];
export const extrasOf = (set: Set) => ({ gps: set.gps !== false, lights: set.lights === true, ai: set.ai === true });
/** Watts. The computer flat out with its camera, through its converter. One light on a strip. All nominal. */
export const DRAWS = { ai: 4, light: 0.1 };

// ---- parts ----
/** Raspberry Pi's camera with a chip of its own that spots things in the picture, so the computer behind it can be a small one. Its board and holes are those of their other cameras. The lens block's size, and where its connector sits, are nominal. */
export const aiCam = (): Bought => { const c = camera("pi"); return { ...c, sees: { ...c.sees!, wide: 66, tall: 52 }, type: "cam-ai", name: "Raspberry Pi AI Camera, Sony IMX500", kg: 0.006, price: 70, search: "Raspberry Pi AI Camera", size: "25 × 24 × 12 mm", bits: [c.bits[0], bit(join(box(7.2, 12, 12, [1.16, 0, 0], 1), box(2.9, 20, 5.5, [-5, 0, 6.2]))), bit(rod(3.6, 1, "x", [5, 0, 0]), "#16233f", "glass")] }; };
/** Feeds the computer straight from the battery, because a flight controller's 5 V pin isn't meant to. Price nominal. */
export const bec = (): Bought => board("bec-micro", "5 V 1.5 A step-down converter, 14 × 10 mm", [14, 10, 1], 1, 3, { chips: [[0, 0, 6, 6, 2]], note: "Buy one that takes 6 to 30 V. Set it to 5 V before you connect anything" });
/** It has a battery of its own, so it goes on flashing if the aircraft's dies. The light is underneath. Price nominal. */
export const strobe = (): Bought => part("strobe", "Green flashing light with its own battery", 0.006, 20, [bit(box(31.8, 19.1, 8.7, [0, 0, 2], 2)), { s: box(27, 15, 4, [0, 0, -4.35], 1.5), c: "#2bd65a", shine: "glow", lamp: "strobe" }], { size: "32 × 19 × 13 mm", search: "green flashing drone strobe light, rechargeable", note: "Stick it on with hook-and-loop tape, and charge it by USB" });
/** Half its height, to stick it on by. */
export const STROBE = 6.35;
/** Strip is cut between its lights, and there's one every 16.7 mm. Sizes, weight and price nominal. */
export const PITCH = 50 / 3;
/** Red for the left, green for the right, lying along x. */
export const nav = (side: number, n: number): Bought => { const word = side > 0 ? "red" : "green", l = n * PITCH; return part(`ledstrip-${Math.round(l)}-${word}`, `${side > 0 ? "Red" : "Green"} LED strip, 5 V, ${n} light${n > 1 ? "s" : ""}`, 0.0005 + l * 2e-5, 0.5 + n * 0.1, [{ s: box(l, 8, 2.2), c: side > 0 ? "#ff3b30" : "#2bd65a", shine: "glow" }], { size: `${Math.round(l)} × 8 mm`, search: `${word} 5 V LED strip, 60 lights a metre` }); };

// ---- seats ----
/** A Raspberry Pi Zero's four holes, from its middle. */
export const PI: V2[] = [[-29, 11.5], [-29, -11.5], [29, 11.5], [29, -11.5]];
/** The computer on four nylon posts that go through a shelf, with room under it for a flight controller, and its converter on the shelf at one end of that. Its camera socket faces the tail, where the camera is. The posts' holes join the list to cut. */
export function stand(m: Maker, link: number, x: number, y: number, top: number, end: number, holes: V2[][]): void {
  for (const [p, q] of PI) { holes.push(disc(1.45, 16, x + p, y + q)); m.buy(link, buyRod("standoff-m25", "M2.5 × 20 nylon standoff, with a stud", 2.5, 20, "z", 0.0006, 0.25, "#ece5cf", { shine: undefined }), [x + p, y + q, top + 10]); }
  m.buy(link, BOARD.zero(), [x, y, top + 20.7], [0, 0, 180]); m.buy(link, bec(), [x + end * 27.5, y, top + 0.5], [0, 0, 90]);
}
/** Room under a 3 mm shelf for the nuts on those posts. */
export const nuts = (m: Maker): Solid[] => m.m.items.filter((i) => i.type === "standoff-m25").map((i) => bed(i, [0, 0, -1], 5, 2));
/** How far the middle of the AI camera's lens is from the ledge its board lies against, from the back of its plug, and from the front of the lens. */
export const EYE = { ledge: 3.56, back: 6.45, front: 5.5 };
/** The AI camera, let into something from the front: its board against a ledge, room behind for its plug, a way out for the cable past its top edge, and pilot holes for four M2 screws. Gives back what to cut. */
export function eye(m: Maker, link: number, at: Vec, turn: Vec, out: Vec): Solid[] {
  const i = m.buy(link, aiCam(), at, turn); return [bed(i, out, 30), bed(i, out, 30, 0.25, 1), ...[box(3.1, 18, 14, [-5.2, 0, 10]), ...CAM.map(([y, z]) => rod(0.8, 5, "x", [-EYE.ledge - 2.4, y, z], 12))].map((s) => put(s, at, turn))];
}
/** The same camera in a foam belly, looking straight down: what to leave inside the skin to hold it, and what to cut. Its plug faces forward. */
export function belly(m: Maker, link: number, outer: Slice[], x: number): { pad: Solid; cut: Solid[] } {
  const at: Vec = [x, 0, Math.max(...[-7, 0, 7].map((d) => tall(outer, x + d)[0])) + EYE.front + 0.3], turn: Vec = [0, 90, 0], down: Vec = [0, 0, -1], i = m.buy(link, aiCam(), at, turn); return { pad: box(36, 34, 40, [x - 2, 0, at[2] + EYE.back + 1.5 - 20]), cut: [bed(i, down, 30), bed(i, down, 30, SNUG, 1), put(box(3.1, 18, 30, [-5.2, 0, 18]), at, turn)] };
}
/** Sticks the flashing light on the outside of a belly, lengthways and lying along its slope. */
export function under(m: Maker, link: number, outer: Slice[], x: number): void {
  const L = 15.9, z = (d: number) => tall(outer, x + d)[0], a = Math.atan2(z(L) - z(-L), L * 2), mid = (z(L) + z(-L)) / 2, sag = Math.max(0, ...[-0.6, -0.3, 0, 0.3, 0.6].map((k) => mid + k * L * Math.tan(a) - z(k * L))); m.buy(link, strobe(), [x + STROBE * Math.sin(a), 0, mid - sag - STROBE * Math.cos(a)], [0, (-a * 180) / Math.PI, 0]);
}
/** How many lights fit at one wingtip. */
export const tips = (s: { span: number }) => Math.max(1, Math.min(6, Math.floor((s.span * 0.15) / PITCH)));
/** Red and green, let into the underside of each wing at its tip, past the end of the spar and ahead of the aileron. The wires run in to the root in a slot, ahead of the spar. `rim` is how far behind the wing's front edge the body lets them in, mm. */
export function wingLights(m: Maker, link: number, s: Surface, made: Fitted["made"], rim: number): void {
  const down: Vec = [0, 0, -1], n = tips(s), X = 0.2, f1 = 0.97, f0 = f1 - (n * PITCH) / s.span, deg = 180 / Math.PI;
  for (const side of [1, -1]) { const at = (f: number, x = X, q = 1.4) => spot(s, side, f, x, q - deep(s, Math.max(0, f), x)), a = at(f0), b = at(f1), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), i = m.buy(link, nav(side, n), at((f0 + f1) / 2), [0, -Math.asin((b[2] - a[2]) / l) * deg, Math.atan2(b[1] - a[1], b[0] - a[0]) * deg]);
    carve(made[s.id + (side > 0 ? "-l" : "-r")], bed(i, down, 20), channel(a, at(0.03), 1, down, 12), channel(at(0.03), at(-4 / s.span, Math.max(X, rim / s.chord[0])), 1, down, 12)); m.comp("A", "module", `${side > 0 ? "Red LED strip, left" : "Green LED strip, right"} wingtip`, [["5V", "5V"], ["GND", "GND"]]); }
}

// ---- wiring, files and words ----
/** The computer's own supply, and a serial line each way to the flight controller, which needs `AI_PINS`. */
export const AI_PINS: [string, string][] = [["TX4", "PI_IN"], ["RX4", "PI_OUT"]];
export function brainy(m: Maker, o: { /** Where it all goes. */ where: string; /** Which way the camera points. */ looks: string; screws: string; /** From the computer to the camera, mm. */ cable: number }): void {
  m.comp("U", "REG", "5 V 1.5 A step-down converter, for the computer", [["IN+", "VBAT"], ["IN-", "GND"], ["OUT+", "5V_PI"], ["OUT-", "GND"]]); m.comp("U", "MCU", "Raspberry Pi Zero 2 W", [["5V", "5V_PI"], ["GND", "GND"], ["GPIO14", "PI_OUT"], ["GPIO15", "PI_IN"], ["CSI", "CSI"]]); m.comp("A", "module", "AI camera module (Sony IMX500)", [["CSI", "CSI"]]);
  // A 200 mm cable with a narrow end comes with the camera, and longer ones are sold as 300 and 500 mm. Prices nominal.
  const long = o.cable > 290 ? 500 : o.cable > 190 ? 300 : 0; m.extra("microSD card, 32 GB", 1, 8, "Holds the computer's programs and what it writes down"); if (long) m.extra(`Camera cable for a Raspberry Pi, standard to mini, ${long} mm`, 1, 3, "The ones that come with the camera are too short"); m.extra(o.screws, 1, 2, /M2 ×/.test(o.screws) ? "Hold the AI camera and the computer" : "Hold the computer on its posts"); m.m.code["see.py"] = SEE;
  m.step("Fit the computer", `${o.where} ${long ? `Use the ${long} mm cable, with its narrow end in the computer.` : "Of the cables that come with the camera, use the one with a narrow end: it goes in the computer. Fold what's left over flat."} Set the converter to 5 V with nothing on it, cover it with heat shrink and wire it to the battery's pads. Then two wires cross over between the computer and the flight controller: TX to RX and RX to TX.`, ["pi-zero2", "cam-ai", "bec-micro", "ai-tray", "standoff-m25"].filter((t) => m.m.items.some((i) => i.type === t)));
  const placed = m.m.items.some((i) => i.type === "gps"); m.step("Teach it to see", `Write Raspberry Pi OS to the card, with your Wi-Fi set in it, and copy see.py across. The notes at the top of that file say what to install. It knows 80 everyday things, such as a person, a dog and a car, and writes down each one it sees with the time${placed ? " and the place" : ". With no GPS it can't say where, and its clock is only right if it was on your Wi-Fi when it started"}. It's on port 4 in the drawing. If you solder it to another, change the 4 in SERIAL4_PROTOCOL and SERIAL4_BAUD to match.`, ["pi-zero2", "cam-ai"]);
  m.note("warn", "It names things, it doesn't follow them", `${o.looks} It writes down what it sees and never touches the controls. The simulator knows what it weighs, not what it sees.`);
}
export const AI_SETTINGS = { SERIAL4_PROTOCOL: 2, SERIAL4_BAUD: 921 };
export const lightsStep = (m: Maker, text: string) => m.step("Stick on the lights", `${text} The strips take 5 V from the flight controller and are on whenever the battery is. The flashing one has its own battery and its own switch. In the UK a drone or a model has had to show a green flashing light at night since January 2026. Look up the rule where you are.`, m.m.items.filter((i) => /^(ledstrip|strobe)/.test(i.type)).map((i) => i.type).filter((t, i, l) => l.indexOf(t) === i));
/** What a person has to know when it has no GPS, and what it does if it stops hearing the radio. */
export const blind = (m: Maker, lost: string) => m.note("warn", "It can't find its own way home", `With no GPS it knows which way is up and how high it is, but not where. ${lost} The flights here are flown the way a person would, by eye.`);
/** With no GPS, coming home is something the person flying it does. */
export const byEye = (l: Skill[]): Skill[] => l.map((k) => (k.id === "home" ? { ...k, name: "Fly it home", says: "fly back to the pad by eye, and land" } : k));
/** The sticks of something that hovers and has no GPS. It keeps itself level and at its height, and that's all: let go and it goes where the wind takes it. Whoever flies it does the rest by eye, and comes down slowly for the last metre and a half while they stop it over the spot. The jobs it can be given are flown that way too. */
export function adrift(s: Sim, h: ReturnType<typeof hoverBrain>, climb = 2.5): Brain["tick"] {
  let top: number | null = null, seen = 0;
  return (dt, w) => {
    if (s.w.t - seen > 0.1) top = null; seen = s.w.t; if (s.left) return h.tick(dt, w); const near = w.z < 0 && s.at[2] - h.floor < 1.5; if (!h.flying || w.x || w.y || near) { top = null; return h.tick(dt, { ...w, x: w.x || 1e-6, z: near ? w.z * 0.4 : w.z }); }
    const [x, y] = s.w.speed(0); if (w.z) top = null; else top ??= s.at[2]; h.hold(dt, [x, y, top === null ? w.z * climb : clamp((top - s.at[2]) * 1.5, -1.8, climb)], w.r * 1.8, s.turn, { most: 0 });
  };
}
/** Works the flashing light, if there is one. */
export const flashing = (s: Sim, b: Brain): Brain => (s.b.m.items.some((i) => i.type === "strobe") ? { ...b, tick: (dt, want) => { s.lamps.strobe = s.w.t % 1 < 0.15 ? "#3dff6a" : ""; b.tick(dt, want); } } : b);

/** Runs on the Raspberry Pi. The camera calls follow Raspberry Pi's own object detection example for it. */
const SEE = `# Names what the AI camera sees, and writes it down in seen.csv with the time, and the place if there's a GPS. It never touches the controls.
# Do this once, on the Raspberry Pi:
#   sudo raspi-config     Interface, Serial Port: no to a login shell, yes to the hardware
#   sudo apt install imx500-all python3-picamera2 python3-pip
#   pip install --break-system-packages pymavlink
#   copy coco_labels.txt next to this file, from examples/imx500/assets in github.com/raspberrypi/picamera2-examples
# Then: python3 see.py    The first start takes a few minutes, while the network goes into the camera.
import csv, time
from picamera2 import Picamera2
from picamera2.devices.imx500 import IMX500, NetworkIntrinsics
from pymavlink import mavutil

NETWORK = "/usr/share/imx500-models/imx500_network_ssd_mobilenetv2_fpnlite_320x320_pp.rpk"
SURE = 0.55    # From 0 to 1. Lower finds more and is wrong more often.
WANTED = []    # For example ["person", "dog"]. Empty means everything it knows.
AGAIN = 5      # Seconds before it writes the same thing down again.

chip = IMX500(NETWORK)    # The chip has to be found before the camera is opened.
about = chip.network_intrinsics or NetworkIntrinsics()
about.update_with_defaults()
names = about.labels or [line.strip() for line in open("coco_labels.txt")]
camera = Picamera2(chip.camera_num)
chip.show_network_fw_progress_bar()
camera.start(camera.create_preview_configuration(controls={"FrameRate": about.inference_rate}, buffer_count=12))

# The flight controller knows the time and the place. If it doesn't answer in half a minute, carry on without them.
link = mavutil.mavlink_connection("/dev/serial0", baud=921600, source_component=191)
if link.wait_heartbeat(timeout=30):
    for message in (mavutil.mavlink.MAVLINK_MSG_ID_GLOBAL_POSITION_INT, mavutil.mavlink.MAVLINK_MSG_ID_SYSTEM_TIME):
        link.mav.command_long_send(link.target_system, link.target_component, mavutil.mavlink.MAV_CMD_SET_MESSAGE_INTERVAL, 0, message, 500000, 0, 0, 0, 0, 0)

last, place, clock = {}, None, 0.0
with open("seen.csv", "a", newline="") as file:
    out = csv.writer(file)
    while True:
        found = chip.get_outputs(camera.capture_metadata(), add_batch=True)
        while (heard := link.recv_match(type=["GLOBAL_POSITION_INT", "SYSTEM_TIME"])) is not None:
            if heard.get_type() == "SYSTEM_TIME":
                clock = heard.time_unix_usec / 1e6 - time.monotonic() if heard.time_unix_usec else clock
            elif heard.lat or heard.lon:
                place = [heard.lat / 1e7, heard.lon / 1e7, heard.relative_alt / 1000]
        if found is None:
            continue
        for score, kind in zip(found[1][0], found[2][0]):
            name = names[int(kind)] if int(kind) < len(names) else "-"
            if score < SURE or name in ("", "-") or (WANTED and name not in WANTED) or time.monotonic() - last.get(name, -AGAIN) < AGAIN:
                continue
            last[name] = time.monotonic()
            when = time.gmtime(time.monotonic() + clock) if clock else time.gmtime()
            row = [time.strftime("%Y-%m-%d %H:%M:%S", when), name, round(float(score), 2), *(place or ["", "", ""])]
            out.writerow(row)
            file.flush()
            print(*row, flush=True)
`;
