"""Runs a full-size arm's own programs with stand-ins for its motors, cameras and hands. Given the folder they're in, and a job as JSON, it says what they did.
Nothing here is sent to anybody's arm: it's how the bench checks that what it writes would work."""
import asyncio, json, math, os, sys, time, types
import xml.etree.ElementTree as ET
import numpy as np

folder, job = sys.argv[1], json.load(sys.stdin)
sys.argv = sys.argv[:1]
sys.path.insert(0, folder)
os.chdir(folder)
out = {}


# ---- motors that go exactly where they're told, each starting from somewhere of its own ----
# Like the real ones, a motor that hears nothing for too long stops listening until it's told to stop, and the arm falls if neither its motors nor its brakes hold it.
class Bus:
    at, pushed, sent, until, relays, wrong = {}, {}, 0, {}, {1: False, 2: False}, []

    def held():
        return len(Bus.until) == sum(map(len, arm.MOTORS)) and all(clock[0] <= t for t in Bus.until.values())

    async def cycle(self, commands):
        Bus.sent += 1
        back = []
        for kind, i, kw in commands:
            Bus.at.setdefault(i, 0.1 * i)
            if kind == "stop":
                if Bus.relays[1]:
                    Bus.wrong.append(f"motor {i} let go with the brakes off")
                Bus.until.pop(i, None)
            if kind == "go":
                if clock[0] > Bus.until.get(i, math.inf):
                    Bus.wrong.append(f"motor {i} heard nothing for too long")
                if abs(kw["position"] - Bus.at[i]) > 1e-6 and not Bus.relays[1]:
                    Bus.wrong.append(f"motor {i} pushed against its brake")
                Bus.until[i] = math.inf if math.isnan(kw["watchdog_timeout"]) else clock[0] + kw["watchdog_timeout"]
                if math.isnan(kw["watchdog_timeout"]) and kw["velocity"]:
                    Bus.wrong.append(f"motor {i} told to keep moving for ever")
                Bus.at[i] = kw["position"]
                Bus.pushed[i] = max(Bus.pushed.get(i, 0), abs(kw["feedforward_torque"]) / kw["maximum_torque"])
            if kind != "stop":
                back.append(types.SimpleNamespace(source=i, values={"position": Bus.at[i]}))
        return back


class Controller:
    def __init__(self, id, transport=None):
        self.id = id

    def make_query(self):
        return ("ask", self.id, {})

    def make_stop(self):
        return ("stop", self.id, {})

    def make_position(self, **kw):
        return ("go", self.id, kw)


bus = Bus()
sys.modules["moteus"] = types.SimpleNamespace(Controller=Controller, Register=types.SimpleNamespace(POSITION="position"), make_transport_args=lambda parser: parser.add_argument("--force-transport"), get_singleton_transport=lambda args: bus)
sys.modules["pyrealsense2"] = types.SimpleNamespace()


class Serial:
    """The USB relay board."""
    def __init__(self, port, speed, timeout=None):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *_):
        pass

    def write(self, said):
        start, which, on, total = said
        assert start == 0xA0 and total == start + which + on
        if which == 1 and on and not Bus.held():
            Bus.wrong.append("the brakes let go before the motors were holding")
        if which == 2 and Bus.relays[2] != bool(on):
            told.append(["power", bool(on)])
        Bus.relays[which] = bool(on)


sys.modules["serial"] = types.SimpleNamespace(Serial=Serial)
told = []

# A clock of its own, so that slow moves take no time.
clock = [0.0]


async def nap(seconds, *_):
    clock[0] += max(seconds, 0.01)


time.monotonic, asyncio.sleep = lambda: clock[0], nap

import arm

out["chain"] = [[t[0].tolist(), t[1].tolist()] for t in (arm.chain(q)[1] for q in job["poses"])]
out["forces"] = [arm.forces(q, job["load"]) for q in job["poses"]]
t0 = time.perf_counter()
for _ in range(200):
    arm.forces(job["poses"][0], job["load"])
out["ms"] = (time.perf_counter() - t0) * 5
out["back"] = [min((max(abs(arm.wrap(a - b)) for a, b in zip(s, q)) for s in arm.solve(*arm.chain(q)[1], q[5])), default=9) for q in job["poses"]]
out["clear"] = arm.clear(arm.HOME)

# ---- the description other software reads: does it bend the same way, and weigh the same? ----
tree = ET.parse("arm.urdf").getroot()
nums = lambda s: [float(v) for v in s.split()]


def turned(rpy):
    (a, b, c) = rpy
    x = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    return arm.rz(c) @ y @ x


joints = {j.find("child").get("link"): j for j in tree.findall("joint")}


def place_of(link, q):
    if link not in joints:
        return np.zeros(3), np.eye(3)
    j = joints[link]
    at, R = place_of(j.find("parent").get("link"), q)
    o = j.find("origin")
    at, R = at + R @ np.array(nums(o.get("xyz"))), R @ turned(nums(o.get("rpy") or "0 0 0"))
    if j.get("type") == "revolute":
        assert nums(j.find("axis").get("xyz")) == [0, 0, 1]
        R = R @ arm.rz(q[job["names"].index(link)])
    return at, R


out["urdf"] = [[v.tolist() for v in place_of("tool0", q)] for q in job["poses"]]
out["weight"] = sum(float(m.get("value")) for m in tree.iter("mass"))
out["fixed"] = sorted(j.get("name") for j in tree.findall("joint") if j.get("type") == "fixed")

# ---- it finds out where straight is, and then moves ----
exec(compile(open("zero.py").read(), "zero.py", "exec"), {"__name__": "zero"})
asyncio.run(arm.main())
zero = json.load(open("zero.json"))
out["home"] = max(abs((Bus.at[i] - zero[str(i)]) * 2 * math.pi - h) for ids, h in zip(arm.MOTORS, arm.HOME) for i in ids)


def now():
    return [(Bus.at[ids[0]] - zero[str(ids[0])]) * 2 * math.pi for ids in arm.MOTORS]


if os.path.exists("hands.py"):
    import hands

    thing = dict(job.get("thing") or {"at": [9, 9], "wide": [0.05, 0.05], "top": 0.05, "yaw": 0})
    holding = [None]

    def tip(wearing):
        at, R = arm.chain(now())[1]
        return at + R[:, 2] * arm.HANDS[wearing][0]

    def near(wearing):
        return math.hypot(*(tip(wearing)[:2] - thing["at"])) < 0.012 and -0.002 < tip(wearing)[2] <= thing["top"] + 0.004

    def grab(wearing, has):
        def close(self):
            ok = near(wearing)
            told.append([f"{wearing} close", ok])
            holding[0] = tip(wearing)[2] if ok else None
            return has if ok else 0
        return close

    def drop(wearing):
        def open_(self, wide=0):
            if holding[0] is not None:
                spot = tip(wearing)
                thing["at"], holding[0] = [float(spot[0]), float(spot[1])], None
                told.append([f"{wearing} let go", float(spot[2])])
        return open_

    for name, kind in hands.ALL.items():
        kind.close, kind.open = grab(name, min(thing["wide"]) if name == "fingers" else 1), drop(name)
    if hasattr(hands, "Coupling"):
        plate = lambda word: told.append([word, arm.chain(now())[1][0].tolist()])
        hands.Coupling.unlock = lambda self: plate("unlock")
        hands.Coupling.lock = lambda self: plate("lock") or True

# ---- changing hands, there and back ----
if os.path.exists("swap.py"):
    import swap

    async def both():
        a = arm.Arm(slow=1.0)
        await a.start()
        await a.joints(arm.HOME)
        for name in [*list(hands.ALL)[1:], list(hands.ALL)[0]]:
            await swap.swap(a, hands.Coupling(), name)
            await a.joints(arm.HOME)
        await a.stop()
        return a.hand

    told[:] = []
    out["wears"], out["rack"] = asyncio.run(both()), {k: v[0] for k, v in swap.RACK.items()}
    out["swaps"], told[:] = [*told], []

# ---- seeing: pictures of a table with one thing on it, drawn from wherever each camera really is ----
if os.path.exists("pick.py"):
    import see

    W, H, F = 848, 480, 425.0

    class Lens:
        fx = fy = F
        ppx, ppy, coeffs = W / 2, H / 2, [0] * 5

    def drawn(T):
        v, u = np.mgrid[0:H, 0:W]
        rays = np.stack([(u - W / 2) / F, (v - H / 2) / F, np.ones_like(u, float)], -1) @ T[:3, :3].T
        at, c, s = T[:3, 3], math.cos(thing["yaw"]), math.sin(thing["yaw"])
        with np.errstate(divide="ignore", invalid="ignore"):
            table = np.where(rays[..., 2] < -1e-6, -at[2] / rays[..., 2], np.inf)
            spin = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
            o, d = spin @ (at - [*thing["at"], thing["top"] / 2]), rays @ spin.T
            half = np.array([thing["wide"][0] / 2, thing["wide"][1] / 2, thing["top"] / 2])
            a, b = (-half - o) / d, (half - o) / d
            lo, hi = np.minimum(a, b).max(-1), np.maximum(a, b).min(-1)
        hit = (hi > lo) & (lo > 0.05)
        depth = np.where(hit, lo, table)
        return np.where(depth < 6, depth, 0), hit

    class Eye:
        def __init__(self, serial):
            self.post = int(serial.split()[1][0]) - 1 if serial.startswith("post") else None

        def shot(self):
            T = np.eye(4)
            if self.post is None:
                (T[:3, 3], T[:3, :3]) = arm.chain(now())[0][5]
                T = T @ np.array(see.HAND)
            else:
                T = np.array(see.POSTS[self.post])
            depth, self.hit = drawn(T)
            Eye.last = self.hit
            clock[0] += 0.1
            return np.zeros((H, W, 3), np.uint8), depth, Lens

    class Names:
        def find(self, colour, words, sure=0.2):
            clock[0] += 1.5      # a detector takes its time
            v, u = np.nonzero(Eye.last)
            return [(0.9, words[0], [u.min() - 1, v.min() - 1, u.max() + 2, v.max() + 2])] if len(u) > 40 else []

    see.Eye, see.Names = Eye, Names
    import pick

    Slow = pick.Arm
    pick.Arm = lambda slow=0.1: Slow(slow=1.0)
    sys.argv = ["pick.py", "a thing", *map(str, job["to"])]
    asyncio.run(pick.main())
    out["ends"], out["did"] = thing["at"], told
out["pushed"], out["wrong"], out["brakes"] = max(Bus.pushed.values()), sorted(set(Bus.wrong)), not Bus.relays[1]
print("RESULT " + json.dumps(out, default=lambda x: x.item()))
