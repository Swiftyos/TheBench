// The program for a Raspberry Pi: the same numbers and the same step(t) as the simulator runs, with Linux underneath instead of a bare chip. And the script that sets the Pi up for it.
import { numbers, type Program } from "./electric-acts";
import { TINTS } from "./electric-shelf";
import type { Got, Plan } from "./electric-wiring";

const r = String.raw;
/** `from` says what it brings in ("gpiozero:Button" is one name out of a library), and `apt` which packages that takes. */
type Piece = { from?: string[]; apt?: string[]; code: string };
const pin = (g: Got, pad = "SIG") => Number(g.pins[pad].replace(/\D/g, ""));
const GPIO = ["python3-gpiozero"];

// ---- the parts ----
const PARTS: Record<string, (g: Got) => Piece> = {
  pir: (g) => ({ from: ["gpiozero:DigitalInputDevice"], apt: GPIO, code: r`mover = DigitalInputDevice(${pin(g, g.use.m.pins[0][0])})
def moving():  # it holds on for a few seconds after the last movement
    return mover.value == 1` }),
  reed: (g) => ({ from: ["gpiozero:DigitalInputDevice"], apt: GPIO, code: r`gate = DigitalInputDevice(${pin(g)}, pull_up=True)
def opened():  # the magnet keeps it shut
    return gate.value == 0` }),
  knob: (g) => ({ from: ["gpiozero:RotaryEncoder", "gpiozero:Button"], apt: GPIO, code: r`knob, knob_push = RotaryEncoder(${pin(g, "CLK")}, ${pin(g, "DT")}, max_steps=0), Button(${pin(g, "SW")})
def clicks():
    return knob.steps
def pushed():
    return knob_push.is_pressed` }),
  beeper: (g) => ({ from: ["gpiozero:PWMOutputDevice"], apt: GPIO, code: r`beeper = PWMOutputDevice(${pin(g)})
def tone(hz):  # 0 is quiet
    if hz:
        beeper.frequency = int(hz)
    beeper.value = 0.5 if hz else 0` }),
  fan: (g) => ({ from: ["gpiozero:DigitalOutputDevice"], apt: GPIO, code: r`fan = DigitalOutputDevice(${pin(g, "IN")})
def spin(on):
    fan.value = bool(on)` }),
  camera: () => ({ from: ["os", "picamera2:Picamera2", "libcamera:controls"], apt: ["python3-picamera2 --no-install-recommends"], code: "" }),
  hdmi7: () => SCREEN, hdmi35: () => SCREEN, oled13: () => OLED("sh1106"), oled: () => OLED("ssd1306"),
};
const ALBUM = r`ALBUM = os.path.expanduser("~/pictures")
os.makedirs(ALBUM, exist_ok=True)
def pictures():  # every picture in there, oldest first
    return sorted(n for n in os.listdir(ALBUM) if n.lower().endswith((".jpg", ".jpeg", ".png")))`;
const EYE = (web: boolean) => r`camera = Picamera2()
looking = camera.create_video_configuration(main={"size": (1024, 576), "format": "BGR888"})
camera.configure(looking)
camera.start()
camera.set_controls({"AfMode": controls.AfModeEnum.Continuous})  # it keeps itself in focus
def snap(secs=0):  # takes a picture and hands back its name. For stars, the shutter can stay open so many seconds
    name = "%05d.jpg" % (max([int(n[:5]) for n in pictures() if n[:5].isdigit()] or [0]) + 1)
    ${web ? `camera.capture_file(os.path.join(ALBUM, name))` : `held = {"ExposureTime": int(secs * 1000000), "AnalogueGain": 8.0, "AfMode": controls.AfModeEnum.Manual, "LensPosition": 0.0} if secs else {}
    camera.switch_mode_and_capture_file(camera.create_still_configuration(main={"size": (2304, 1296)}, controls=held), os.path.join(ALBUM, name))`}
    return name`;
const SCREEN: Piece = { from: ["pygame"], apt: ["python3-pygame"], code: r`pygame.init()
pygame.mouse.set_visible(False)
screen = pygame.display.set_mode((0, 0), pygame.FULLSCREEN)
WIDE, HIGH = screen.get_size()
INK, DIM, HOT, DARK = (242, 239, 228), (155, 151, 138), (206, 255, 53), (11, 12, 10)
def write(words, y, tall, ink):
    face = pygame.font.Font(None, int(tall)).render(words, True, ink)
    if face.get_width() > WIDE * 0.96:
        face = pygame.transform.smoothscale(face, (int(WIDE * 0.96), int(face.get_height() * WIDE * 0.96 / face.get_width())))
    screen.blit(face, face.get_rect(center=(WIDE // 2, int(y))))
def wipe():
    screen.fill(DARK)
def say(row, words):  # five rows, 0 at the top
    y = int(WIDE * (0.05 + row * 0.1125))
    plain = tuple(screen.get_at((4, y)))[:3] == DARK
    if not plain:  # on top of a picture, words get a dark band behind them
        band = pygame.Surface((WIDE, int(WIDE * 0.085)))
        band.set_alpha(165)
        screen.blit(band, (0, int(y - WIDE * 0.0425)))
    write(words, y, WIDE * 0.08, DIM if row and plain else INK)
def big(words):
    write(words, HIGH * 0.42, min(WIDE * 0.42, WIDE * 1.6 / max(1, len(words))), INK)
def bar(share):
    pygame.draw.rect(screen, (58, 59, 62), (WIDE * 0.04, HIGH * 0.74, WIDE * 0.92, WIDE * 0.025))
    pygame.draw.rect(screen, HOT, (WIDE * 0.04, HIGH * 0.74, WIDE * 0.92 * min(1, max(0, share)), WIDE * 0.025))
def done():
    pygame.display.flip()` };
/** The little one on the two sensor wires. */
const OLED = (chip: string): Piece => ({ from: ["luma.core.interface.serial:i2c", `luma.oled.device:${chip}`, "PIL:Image", "PIL:ImageDraw", "PIL:ImageFont"], apt: ["python3-luma.oled", "fonts-dejavu-core"], code: r`oled = ${chip}(i2c(port=1, address=0x3C))
SMALL, LARGE = [ImageFont.truetype("DejaVuSans-Bold.ttf", n) for n in (10, 26)]
def wipe():
    global sheet, pen
    sheet = Image.new("1", (128, 64))
    pen = ImageDraw.Draw(sheet)
def write(words, y, face):
    pen.text((64, y), words, fill=1, font=face, anchor="mm")
def say(row, words):  # five rows, 0 at the top
    write(words[:20], 6 + row * 13, SMALL)
def big(words):
    write(words, 32, LARGE)
def bar(share):
    pen.rectangle((4, 52, 123, 61), outline=1)
    pen.rectangle((4, 52, 4 + int(119 * min(1, max(0, share))), 61), fill=1)
def done():
    oled.display(sheet)
wipe()` });
const PICTURE = r`sheets = {}
def picture(name, share=1):  # fills the screen with one, or lays it over the last one so far
    if name not in sheets:
        try:
            one = pygame.image.load(os.path.join(ALBUM, name)).convert()
        except (OSError, pygame.error):
            return
        k = min(WIDE / one.get_width(), HIGH / one.get_height())
        whole = pygame.Surface((WIDE, HIGH))
        one = pygame.transform.smoothscale(one, (int(one.get_width() * k), int(one.get_height() * k)))
        whole.blit(one, one.get_rect(center=(WIDE // 2, HIGH // 2)))
        while len(sheets) > 2:
            sheets.pop(next(iter(sheets)))
        sheets[name] = whole
    sheets[name].set_alpha(int(255 * share))
    screen.blit(sheets[name], (0, 0))`;
const VIEW = r`def view(mirror=False):  # what it sees now
    seen = camera.capture_array()
    now_seen = pygame.image.frombuffer(seen.tobytes(), (seen.shape[1], seen.shape[0]), "RGB")
    k = min(WIDE / seen.shape[1], HIGH / seen.shape[0])
    now_seen = pygame.transform.scale(pygame.transform.flip(now_seen, bool(mirror), False), (int(seen.shape[1] * k), int(seen.shape[0] * k)))
    screen.blit(now_seen, now_seen.get_rect(center=(WIDE // 2, HIGH // 2)))`;
const STILL = r`def still(secs):  # one frame out of the film, so many seconds in. The name of a picture, or "" past its end
    out = os.path.expanduser("~/frame.png")
    if os.path.exists(out):
        os.remove(out)
    subprocess.run(["ffmpeg", "-loglevel", "quiet", "-ss", str(secs), "-i", os.path.expanduser("~/film.mp4"), "-frames:v", "1", out])
    sheets.pop("../frame.png", None)
    return "../frame.png" if os.path.exists(out) else ""`;
/** The picture as it is now, on a web page. It's the way picamera2's own example does it. */
const WATCH: Piece = { from: ["io", "threading", "http.server", "picamera2.encoders:MJPEGEncoder", "picamera2.outputs:FileOutput"], code: r`class Frames(io.BufferedIOBase):  # keeps the newest frame, and wakes whoever is watching
    def __init__(self):
        self.frame, self.fresh = b"", threading.Condition()
    def write(self, frame):
        with self.fresh:
            self.frame = frame
            self.fresh.notify_all()
        return len(frame)
frames = Frames()
class Window(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        if self.path != "/live":
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(b"<meta name=viewport content='width=device-width'><body style='margin:0;background:#111'><img src=/live style='width:100%'>")
            return
        self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
        self.end_headers()
        try:
            while True:
                with frames.fresh:
                    frames.fresh.wait()
                    one = frames.frame
                self.wfile.write(b"--frame\r\nContent-Type: image/jpeg\r\nContent-Length: %d\r\n\r\n" % len(one) + one + b"\r\n")
        except OSError:
            pass  # they've closed the page
    def log_message(self, *words):
        pass
shown_live = False
def watch():  # look at it from a phone or a computer on the same Wi-Fi: http:// then the Pi's name, then .local:8000
    global shown_live
    if not shown_live:
        shown_live = True
        camera.start_recording(MJPEGEncoder(), FileOutput(frames))
        threading.Thread(target=http.server.ThreadingHTTPServer(("", 8000), Window).serve_forever, daemon=True).start()` };

// ---- what it does by itself ----
const TELL = (files: boolean): Piece => ({ from: ["queue", "threading", "time", "requests", ...(files ? ["os"] : [])], apt: ["python3-requests"], code: r`TOPIC = "choose-a-long-secret-name"  # put the free ntfy app on your phone and join this same name
post = queue.Queue()
def tell(words, name=""):  # to your phone${files ? ", with a picture if it has one" : ""}
    post.put((words, name))
def postman():  # works beside the rest, so nothing waits for the Wi-Fi
    while True:
        words, name = post.get()
        for tries in range(40):
            try:
${files ? r`                if name:
                    with open(os.path.join(ALBUM, name), "rb") as f:
                        requests.put("https://ntfy.sh/" + TOPIC, data=f, headers={"Filename": name, "Message": words.encode()}, timeout=60)
                else:
                    requests.post("https://ntfy.sh/" + TOPIC, data=words.encode(), timeout=10)` : r`                requests.post("https://ntfy.sh/" + TOPIC, data=words.encode(), timeout=10)`}
                break
            except OSError:  # no Wi-Fi. It tries again in half a minute
                time.sleep(30)
threading.Thread(target=postman, daemon=True).start()` });
const INBOX: Piece = { from: ["json", "threading", "time", "requests"], apt: ["python3-requests"], code: r`NOTES = "choose-a-long-secret-name"  # put the free ntfy app on a phone, and send to this same name
came_in = ""
def listener():  # waits for the next message, beside the rest
    global came_in
    while True:
        try:
            with requests.get("https://ntfy.sh/%s/json" % NOTES, stream=True, timeout=(10, 120)) as line_open:
                for line in line_open.iter_lines():
                    m = json.loads(line) if line else {}
                    if m.get("event") == "message":
                        came_in = m["message"]
        except OSError:
            pass
        time.sleep(10)
threading.Thread(target=listener, daemon=True).start()
def inbox():  # the newest message
    return came_in` };
const WEATHER: Piece = { from: ["threading", "time", "requests"], apt: ["python3-requests"], code: r`SKY = {0: "clear", 1: "mostly clear", 2: "some cloud", 3: "cloudy", 45: "fog", 48: "freezing fog", 51: "drizzle", 53: "drizzle", 55: "drizzle", 61: "light rain", 63: "rain", 65: "heavy rain", 71: "light snow", 73: "snow", 75: "heavy snow", 80: "showers", 81: "showers", 82: "heavy showers", 95: "thunder"}
outside = None
def forecaster():  # asks Open-Meteo every half hour. It's free, and needs no key
    global outside
    while True:
        try:
            got = requests.get("https://api.open-meteo.com/v1/forecast", params=dict(latitude=LATITUDE, longitude=LONGITUDE, current="temperature_2m,weather_code", daily="temperature_2m_max,temperature_2m_min,precipitation_probability_max", timezone="auto", forecast_days=1), timeout=20).json()
            now_there, today = got["current"], got["daily"]
            outside = (now_there["temperature_2m"], today["temperature_2m_min"][0], today["temperature_2m_max"][0], today["precipitation_probability_max"][0], SKY.get(now_there["weather_code"], ""))
        except (OSError, KeyError, ValueError):
            pass
        time.sleep(1800 if outside else 30)
threading.Thread(target=forecaster, daemon=True).start()
def weather():  # degrees now, the day's lowest and highest, chance of rain in %, and a word for it. None until it has asked
    return outside` };
const RADIO: Piece = { from: ["re", "socket", "subprocess"], apt: ["mpv"], code: r`with open("/proc/asound/cards") as f:  # the little amplifier, and not the HDMI socket
    CARD = next((c for c in re.findall(r"\[(\w+) *\]", f.read()) if not c.startswith("vc4")), "0")
player, volume_now = None, 60
def silence():
    global player
    if player:
        player.terminate()
        player.wait()
        player = None
def play(address):  # a station, or any sound on the web. mpv does the work, beside this program
    global player
    silence()
    player = subprocess.Popen(["mpv", "--no-video", "--really-quiet", "--audio-device=alsa/plughw:CARD=%s,DEV=0" % CARD, "--volume=%d" % volume_now, "--input-ipc-server=/tmp/mpv", address])
def loudness(share):  # 0 to 1
    global volume_now
    volume_now = int(share * 100)
    if player:
        try:
            with socket.socket(socket.AF_UNIX) as s:
                s.connect("/tmp/mpv")
                s.sendall(b'{"command": ["set_property", "volume", %d]}\n' % volume_now)
        except OSError:
            pass  # it's still starting up` };
const CORE: Piece = { code: r`def core():  # how hot the Pi's own chip is, degrees
    with open("/sys/class/thermal/thermal_zone0/temp") as f:
        return int(f.read()) / 1000` };
const HALT: Piece = { from: ["subprocess"], code: r`def halt():  # shuts it down the right way, so the memory card isn't hurt
    subprocess.run(["sudo", "poweroff"])` };
const KEEP: Piece = { from: ["json", "os"], code: r`MEMORY = os.path.expanduser("~/memory.json")
def kept(name, start):  # what it remembered, or this if there's nothing yet
    try:
        with open(MEMORY) as f:
            return json.load(f).get(name, start)
    except (OSError, ValueError):
        return start
def keep(name, value):  # remembers it when the power's off
    try:
        with open(MEMORY) as f:
            all_of_it = json.load(f)
    except (OSError, ValueError):
        all_of_it = {}
    all_of_it[name] = value
    with open(MEMORY, "w") as f:
        json.dump(all_of_it, f)` };
const LOG: Piece = { from: ["os", "time"], code: r`def log(words):  # a line in log.csv, with the date and time
    with open(os.path.expanduser("~/log.csv"), "a") as f:
        f.write(time.strftime("%Y-%m-%d %H:%M:%S,") + words + "\n")` };
const NOW: Piece = { from: ["time"], code: r`def now():  # hour, minute, second, day of the week from Monday as 1, day, month. The Pi sets its own clock over the Wi-Fi
    n = time.localtime()
    return n[3], n[4], n[5], n[6] + 1, n[2], n[1]` };

/** main.py and setup.sh for a Raspberry Pi. `also` names more packages the thing needs, and `sound` sets up the digital amplifier. */
export function onPi(p: Plan, prog: Program, o: { about: string; also?: string[]; more?: string[] }): { main: string; setup: string } {
  const says = prog.code, calls = (f: string) => new RegExp(`\\b${f}\\(`).test(says), out: Piece[] = [], ids = new Set(p.got.map((g) => g.use.m.id)), album = calls("snap") || calls("picture") || calls("pictures") || calls("still"), web = calls("watch"), screen = p.got.some((g) => /^hdmi/.test(g.use.m.id));
  const buttons = p.got.filter((g) => g.use.m.volts[0] === 0 && g.use.m.gives.includes("press")), ends = buttons.flatMap((g) => g.use.m.pins.map(([pad]) => pin(g, pad)));
  if (ends.length) out.push({ from: ["gpiozero:Button"], apt: GPIO, code: r`buttons = [Button(n) for n in (${ends.join(", ")}${ends.length === 1 ? "," : ""})]  # ${buttons.map((g) => g.use.as.toLowerCase()).join(", ")}
def pressed(i=0):
    return buttons[i].is_pressed` });
  if (p.leds.length) out.push({ from: ["gpiozero:PWMLED"], apt: GPIO, code: r`leds = [PWMLED(n, frequency=400) for n in (${p.leds.map((l) => l.pin.replace(/\D/g, "")).join(", ")}${p.leds.length === 1 ? "," : ""})]  # ${p.leds.map((l) => `${l.l.as.toLowerCase()}, ${TINTS[l.l.tint].name}`).join("; ")}
def dot(i, c):  # each has one colour, so only how bright matters. Squared, because eyes see small steps in the dark
    leds[i].value = max(c) * max(c) / 65025
def show():
    pass` });
  if (album) out.push({ from: ["os"], code: ALBUM }); const seen = new Set<string>(); for (const g of p.got) { const d = PARTS[g.use.m.id]; if (!d || seen.has(g.use.m.id)) continue; seen.add(g.use.m.id); const x = d(g); if (g.use.m.id === "camera") x.code = EYE(web); out.push(x); }
  if (screen && calls("picture")) out.push({ from: ["os", "pygame"], code: PICTURE }); if (screen && calls("view")) out.push({ from: ["pygame"], code: VIEW }); if (calls("still")) out.push({ from: ["os", "subprocess"], apt: ["ffmpeg"], code: STILL }); if (web) out.push(WATCH);
  if (calls("tell")) out.push(TELL(album)); if (calls("inbox")) out.push(INBOX); if (calls("weather")) out.push(WEATHER); if (calls("play")) out.push(RADIO); if (calls("core")) out.push(CORE); if (calls("halt")) out.push(HALT); if (calls("keep") || calls("kept")) out.push(KEEP); if (calls("log")) out.push(LOG); if (calls("now")) out.push(NOW);
  const body = `${out.map((x) => x.code).join("\n")}\n${says}`, mods = new Set<string>(["time", ...["math", "random"].filter((m) => new RegExp(`\\b${m}\\.`).test(body))]), froms = new Map<string, Set<string>>(); for (const f of out.flatMap((x) => x.from ?? [])) { const [m, n] = f.split(":"); if (!n) mods.add(m); else if (!froms.has(m)) froms.set(m, new Set([n])); else froms.get(m)!.add(n); }
  const wires = [...p.got.flatMap((g) => g.use.m.pins.map(([pad]) => [g.pins[pad], `${g.use.m.name}${g.use.m.pins.length > 1 ? `, ${pad}` : ""}`] as const)), ...p.leds.map((l) => [l.pin, `${l.l.as}: ${l.l.n} × ${TINTS[l.l.tint].name} LED${l.far ? ", through the transistor switch" : ""}`] as const)].filter(([x]) => /^GPIO/.test(x)), apt = [...new Set([...out.flatMap((x) => x.apt ?? []), ...(o.also ?? [])])], own = [...mods].filter((m) => m !== "pygame" && m !== "requests").sort(), bought = [...mods].filter((m) => !own.includes(m)).sort();
  const main = `# ${prog.title}${o.about ? `. ${o.about}` : ""}
# Runs on ${p.chip!.name} with Raspberry Pi OS. Put it in your home folder as main.py, next to setup.sh, and run setup.sh once.
${wires.length ? `#\n${wires.map(([x, what]) => `# ${x}: ${what}`).join("\n")}\n` : ""}import ${own.join(", ")}
${bought.map((m) => `import ${m}\n`).join("")}${[...froms].sort(([a], [b]) => (a < b ? -1 : 1)).map(([m, n]) => `from ${m} import ${[...n].sort().join(", ")}\n`).join("")}
# ---- numbers to change ----
${numbers(prog.nums)}

# ---- the parts, and how to talk to them ----
${out.map((x) => x.code).join("\n\n")}

# ---- what it does ----
# The Bench ran exactly these lines in its simulator.
${says}

# ---- round and round ----
def run():
    began = time.monotonic_ns()
    while True:
        t = (time.monotonic_ns() - began) // 1000000
        wait = step(t) or ${prog.every}
${screen ? "        pygame.event.pump()  # lets the screen know it's still alive\n" : ""}        time.sleep(max(1, wait - (time.monotonic_ns() - began) // 1000000 + t) / 1000)
run()
`;
  const setup = `#!/bin/sh
# Run this once on the Pi, in your home folder: sh setup.sh
# It fetches what main.py needs, and starts it by itself whenever the power comes on.
sudo apt update
${apt.length ? `sudo apt install -y ${apt.map((x) => x.replace(/ .*/, "")).join(" ")}${apt.some((x) => / /.test(x)) ? " --no-install-recommends" : ""}\n` : ""}${p.got.some((g) => g.net.SDA) ? `sudo raspi-config nonint do_i2c 0  # switches the two sensor wires on\n` : ""}${ids.has("speaker") ? `# the little amplifier, on the sound pins
sudo sed -i 's/^dtparam=audio=on/#&/' /boot/firmware/config.txt
grep -q max98357a /boot/firmware/config.txt || echo "dtoverlay=max98357a,no-sdmode" | sudo tee -a /boot/firmware/config.txt\n` : ""}${(o.more ?? []).map((l) => `${l}\n`).join("")}(crontab -l 2>/dev/null | grep -v main.py; echo "@reboot sleep 15 && cd $HOME && python3 main.py") | crontab -
echo "Done. Now type: sudo reboot"
`;
  return { main, setup };
}
