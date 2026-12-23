// The programs that run a full-size arm for real, with that arm's own measurements written into them. Python on its computer, talking CAN-FD to one motor driver in each joint.
// They only use calls that are in the makers' own examples: moteus for the motors, pyrealsense2 for depth, OpenCV for calibrating, and an open-vocabulary detector (OWLv2, Apache licence) for names.
// tests/benchCobot.test.ts runs the geometry in arm.py and holds it against the bench's own.
import type { Vec } from "../../sim/engine";
import { euler } from "../../sim/engine";
import { IDS, weighed, type Rig } from "../brains/cobot";
import { RATIO, PASSES } from "../drives";
import type { Built } from "../model";
import { lookAt } from "../sight";
import type { HandKind, Plan } from "./cobot";

const n = (v: number, d = 5) => { const x = Number(v.toFixed(d)); return Object.is(x, -0) ? "0" : String(x); }, row = (v: readonly number[], d?: number) => `[${v.map((x) => n(x, d)).join(", ")}]`;
/** Each joint's motors, numbered along the arm as they are on the CAN bus. */
export const busOf = (p: Plan): number[][] => { let id = 0; return p.joints.map((j) => Array.from({ length: j.motor.n }, () => ++id)); };

/** What its programs call each hand. */
const SAYS: Record<HandKind, string> = { grip: "fingers", suction: "cups" };
const parts = (l: { j: number; kg: number; at: readonly number[] }[]) => `[${l.map((x) => `(${x.j}, ${n(x.kg, 3)}, ${row(x.at, 4)})`).join(", ")}]`;
/** Everything that stands round the arm, as boxes: middle, half its size, and which way it's turned. */
const around = (p: Plan, rig: Omit<Rig, "plan">): string[] => { const box = (at: Vec, half: Vec, yaw = 0) => `(${row(at, 3)}, ${row(half, 3)}, ${n(yaw, 4)})`; return [`"control box": ${box([-(p.foot / 2 + 290) / 1000, 0, 0.075], [0.2, 0.15, 0.075])}`, ...p.docks.map((d, i) => { const lo = -35, hi = d.back + 22, mid = (lo + hi) / 2000, z = (d.fork + 6) / 1000; return `"${SAYS[p.hands[i].kind]}": ${box([d.at[0] / 1000 + mid * Math.cos(d.yaw), d.at[1] / 1000 + mid * Math.sin(d.yaw), z / 2], [(hi - lo) / 2000, (d.gap + 20) / 1000, z / 2], d.yaw)}`; }), ...rig.posts.map((q, i) => `"post ${i + 1}": ${box([q.at[0], q.at[1], q.at[2] / 2], [0.03, 0.03, q.at[2] / 2])}`)]; };

function armPy(p: Plan, b: Built, rig: Omit<Rig, "plan">): string {
  const s = p.six, rest = rig.rest, l = weighed(b), own = (kind: HandKind) => weighed(b, kind).filter((x) => !l.some((y) => y.j === x.j && y.kg === x.kg && y.at.every((v, i) => v === x.at[i]))), limit = p.joints.map((_, i) => b.m.links[b.m.links.findIndex((x) => x.name === IDS[i])].hi);
  return `"""${b.m.name}: its shape, its weight and its motors. Metres, radians, kilograms and newton metres.
The bench wrote the numbers here from this arm's own design. If you change a part, make this file again."""
import argparse, asyncio, functools, json, math, pathlib, time
import numpy as np

# Table to shoulder, upper arm, forearm, and the three steps of the wrist to the tool plate.
D1, A2, A3, D4, D5, D6 = ${[s.d1, s.a2, s.a3, s.d4, s.d5, s.d6].map((v) => n(v)).join(", ")}
LIMIT = ${row(limit, 3)}      # how far each joint may turn, either way
TOP = ${row(p.joints.map((j) => j.top), 2)}      # radians a second
CAN = ${row(p.joints.map((j) => j.can), 1)}      # the most each joint may push, N m
SPIN = ${row(p.joints.map((j) => j.armature), 3)}      # its own rotor, felt through the gears, kg m2
PASSES = ${PASSES}          # share of the motor's push that gets through the gears
MOTORS = ${JSON.stringify(busOf(p))}      # CAN numbers. A joint with two motors has two.
RELAYS = "/dev/ttyUSB0"      # the USB relay board. \`ls /dev/serial/by-id\` shows its lasting name
BRAKES, HAND = 1, 2          # which relay feeds what
HOME = ${row(rest, 4)}
PAYLOAD = ${n(p.payload)}
# Weights: which joint each rides on, kg, and where its middle is in that joint's own frame.
PARTS = ${parts(l)}
# Each hand: how far the tool plate is from where it takes hold${p.docks.length ? ", and what it weighs" : ". Its weight is counted above, because it stays on"}.
HANDS = {${p.hands.map((h) => `"${SAYS[h.kind]}": (${n(h.tool.pinch / 1000)}, ${parts(own(h.kind))})`).join(",\n         ")}}
WEARS = ${p.hands.length ? `"${SAYS[p.hands[0].kind]}"` : "None"}      # the one it starts with
# What stands round it: middle, half its size, and which way it's turned. Add your own walls and fences here.
ROUND = {${around(p, rig).join(",\n         ")}}
THICK = ${n(p.joints[2].od / 2000 + 0.01, 3)}          # the arm's own, from the middle out


def rz(t):
    c, s = math.cos(t), math.sin(t)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


TIP = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
UNTIP = TIP.T
STEPS = [([0, 0, D1], TIP), ([-A2, 0, 0], None), ([-A3, 0, 0], None), ([0, 0, D4], TIP), ([0, 0, D5], UNTIP), ([0, 0, D6], None)]


def chain(q):
    """Every joint's own frame once it has turned, then the tool plate."""
    at, R, out = np.zeros(3), np.eye(3), []
    for i, (move, tip) in enumerate(STEPS):
        R = R @ rz(q[i])
        out.append((at.copy(), R.copy()))
        at = at + R @ np.array(move, float)
        if tip is not None:
            R = R @ tip
    return out, (at, R)


def wrap(a):
    return (a + math.pi) % (2 * math.pi) - math.pi


def solve(at, R, last=0.0):
    """Every way of holding the plate there: up to eight."""
    at, out = np.asarray(at, float), []
    p5 = at - R[:, 2] * D6
    rho = math.hypot(p5[0], p5[1])
    if rho < D4:
        return out
    face, side = math.atan2(p5[1], p5[0]), math.acos(min(1.0, D4 / rho))
    for s1 in (1, -1):
        q1 = face + s1 * side + math.pi / 2
        x1, z1 = np.array([math.cos(q1), math.sin(q1), 0]), np.array([math.sin(q1), -math.cos(q1), 0])
        for s5 in (1, -1):
            q5 = s5 * math.acos(max(-1.0, min(1.0, float(R[:, 2] @ z1))))
            k = math.sin(q5)
            q6 = last if abs(k) < 1e-7 else math.atan2(-(R[:, 1] @ z1) / k, (R[:, 0] @ z1) / k)
            R4 = R @ (rz(q5) @ UNTIP @ rz(q6)).T
            wrist = p5 - R4[:, 2] * D5 - z1 * D4
            x, y = float(wrist @ x1), wrist[2] - D1
            c3 = (x * x + y * y - A2 * A2 - A3 * A3) / (2 * A2 * A3)
            if abs(c3) > 1 + 1e-9:
                continue
            whole = math.atan2(R4[2, 0], float(R4[:, 0] @ x1))
            for s3 in (1, -1):
                q3 = s3 * math.acos(max(-1.0, min(1.0, c3)))
                q2 = math.atan2(y, x) - math.atan2(-A3 * math.sin(q3), -A2 - A3 * math.cos(q3))
                out.append([wrap(v) for v in (q1, q2, q3, whole - q2 - q3, q5, q6)])
    return out


@functools.lru_cache(maxsize=32)
def carried(load=0.0, hand=WEARS):
    """What rides on each joint, put together once: kg, where its middle is, and how it's spread round that."""
    pinch, own = HANDS.get(hand, (0.0, []))
    parts, out = PARTS + own + ([(5, load, [0, 0, D6 + pinch])] if load else []), []
    for i in range(6):
        mine = [(kg, np.array(at, float)) for j, kg, at in parts if j == i]
        total = sum(kg for kg, _ in mine)
        mid = sum(kg * at for kg, at in mine) / total if total else np.zeros(3)
        out.append((total, mid, sum((kg * ((at - mid) @ (at - mid) * np.eye(3) - np.outer(at - mid, at - mid)) for kg, at in mine), np.zeros((3, 3)))))
    return out


def forces(q, load=0.0, hand=WEARS):
    """What each joint has to push to keep still, N m, and what it has to swing round, kg m2. This runs hundreds of times a second."""
    joints, _ = chain(q)
    hold, swing = [0.0] * 6, [0.0] * 6
    total, sums, spread = 0.0, np.zeros(3), np.zeros((3, 3))      # everything from this joint outwards, about the middle of the base
    for i in range(5, -1, -1):
        (at, R), (kg, mid, own) = joints[i], carried(load, hand)[i]
        p, axis = at + R @ mid, R[:, 2]
        total, sums = total + kg, sums + kg * p
        spread = spread + R @ own @ R.T + kg * (p @ p * np.eye(3) - np.outer(p, p))
        hold[i] = float(9.80665 * (axis[0] * (sums[1] - total * at[1]) - axis[1] * (sums[0] - total * at[0])))
        # Moved from the middle of the base to this joint's own axis.
        off = at - (at @ axis) * axis
        swing[i] = float(SPIN[i] + axis @ spread @ axis - 2 * (sums @ off) + total * (off @ off))
    return hold, swing


def down(yaw):
    """Pointing straight down, with the fingers closing along yaw."""
    c, s = math.cos(yaw), math.sin(yaw)
    return np.array([[-s, c, 0], [c, s, 0], [0, 0, -1.0]])


def far(dot, box):
    """How far a place is from a box."""
    (x, y, z), half, yaw = box
    c, s, dx, dy = math.cos(yaw), math.sin(yaw), dot[0] - x, dot[1] - y
    return math.hypot(*(max(0.0, abs(v) - h) for v, h in zip((dx * c + dy * s, dy * c - dx * s, dot[2] - z), half)))


def clear(q, low=0.03, skip=()):
    """Nothing but the hand comes near the table, and none of it near what stands round it."""
    joints, (plate, _) = chain(q)
    if any(abs(v) > m for v, m in zip(q, LIMIT)) or any(at[2] < low + 0.05 for at, _ in joints[2:]):
        return False
    dots = [at for at, _ in joints[1:]] + [plate]
    dots += [a + (b - a) * f for a, b in zip(dots, dots[1:]) for f in (0.25, 0.5, 0.75)]
    return all(far(d, box) > THICK for name, box in ROUND.items() if name not in skip for d in dots)


def closest(at, R, now, skip=()):
    """The way of holding it that turns the joints least."""
    best, least = None, math.inf
    for s in solve(at, R, now[5]):
        q = [c + wrap(v - c) for v, c in zip(s, now)]
        q = [v - 2 * math.pi * round(v / (2 * math.pi)) if abs(v) > m else v for v, m in zip(q, LIMIT)]
        turn = sum(w * abs(v - c) for w, v, c in zip((3, 3, 2, 1, 1, 0.6), q, now))
        if turn < least and clear(q, skip=skip):
            best, least = q, turn
    return best


def switch(which, on):
    """Works one relay on the USB relay board. Pull its plug out and both open: the brakes go on by themselves."""
    import serial
    with serial.Serial(RELAYS, 9600, timeout=1) as board:
        board.write(bytes([0xA0, which, int(on), 0xA0 + which + int(on)]))


class Arm:
    """All the motors at once. Slow is 0 to 1: leave it at 0.1 until you trust it."""

    def __init__(self, args=None, slow=0.1):
        import moteus
        self.moteus, self.slow, self.load, self.hand, self.skip = moteus, slow, 0.0, WEARS, ()
        parser = argparse.ArgumentParser()
        moteus.make_transport_args(parser)
        self.transport = moteus.get_singleton_transport(parser.parse_args(args or []))
        self.motors = [[moteus.Controller(id=i, transport=self.transport) for i in ids] for ids in MOTORS]
        zero = pathlib.Path("zero.json")
        self.zero = {int(i): at for i, at in json.loads(zero.read_text()).items()} if zero.exists() else None
        self.q = None

    @property
    def pinch(self):
        """Tool plate to where the hand it has on takes hold."""
        return HANDS.get(self.hand, (0.0, []))[0]

    async def _cycle(self, commands):
        """Sends one message to every motor and gives back where that puts each joint, by every motor it has."""
        found = {}
        for r in await self.transport.cycle(commands):
            found[r.source] = r.values[self.moteus.Register.POSITION]
        missing = [i for ids in MOTORS for i in ids if i not in found]
        if missing:
            raise RuntimeError(f"No answer from motor {missing}")
        return [[(found[i] - self.zero[i]) * 2 * math.pi for i in ids] for ids in MOTORS]

    async def _look(self):
        self.q = [at[0] for at in await self._cycle([c.make_query() for m in self.motors for c in m])]

    async def _free(self):
        """Every motor lets go, and forgets whatever stopped it last time. Only ever with the brakes on."""
        await self.transport.cycle([c.make_stop() for m in self.motors for c in m])

    async def start(self):
        """The motors take the weight first, and only then do the brakes let go."""
        if self.zero is None:
            raise RuntimeError("Run zero.py first, so that it knows where straight is")
        await self._free()
        await self._look()
        await self.hold()
        await asyncio.sleep(0.3)
        try:
            switch(BRAKES, True)${p.docks.length ? `
            switch(HAND, True)` : ""}
            await asyncio.sleep(0.3)
            await self.hold()
        except BaseException:
            await self.stop()
            raise
        return self.q

    async def stop(self):
        """The brakes first, and only then do the motors let go."""
        try:
            await self._look()
            await self.hold()
        except RuntimeError as wrong:
            print("Putting the brakes on:", wrong)
        switch(BRAKES, False)      # if this fails the motors go on holding
        await asyncio.sleep(0.3)
        await self._free()

    async def hold(self):
        """Stays exactly here until it's told otherwise, however long the program is busy looking or thinking."""
        await self._send(self.q, [0.0] * 6, forces(self.q, self.load, self.hand)[0], math.nan)

    async def _send(self, q, v, push, last=0.2):
        """\`last\` is how many seconds a motor goes on with this if it hears nothing more. After that it slows down and holds."""
        out = []
        for i, m in enumerate(self.motors):
            for c in m:
                out.append(c.make_position(position=self.zero[c.id] + q[i] / (2 * math.pi), velocity=v[i] / (2 * math.pi), feedforward_torque=push[i] / PASSES / len(m), maximum_torque=CAN[i] / PASSES / len(m), watchdog_timeout=last, query=True))
        off = max(abs(a - b) for at, b in zip(await self._cycle(out), q) for a in at)
        if off > 0.05:
            raise RuntimeError(f"A joint is {math.degrees(off):.1f} degrees from where it should be. It has hit something, or it's too heavy")

    async def follow(self, path, stop=None, gently=1.0):
        """Goes through a list of shapes with a soft start and a soft stop, as fast as every joint can bear."""
        n, T, slow = len(path) - 1, 0.3, self.slow * gently
        some = [forces(q, self.load, self.hand) for q in (path[0], path[n // 2], path[-1])]
        for i in range(6):
            most = max(abs(b[i] - a[i]) for a, b in zip(path, path[1:])) * n
            room = min(0.5 * max(CAN[i] * 0.08, CAN[i] - abs(hold[i])) / swing[i] for hold, swing in some)
            T = max(T, 1.875 * most / (TOP[i] * 0.9 * slow), math.sqrt(5.77 * most / (min(room, 14) * slow)))
        t0, was, v0, then = time.monotonic(), list(path[0]), [0.0] * 6, 0.0
        while True:
            t = time.monotonic() - t0
            x = min(1.0, t / T)
            u = (x ** 3 * (10 - 15 * x + 6 * x * x)) * n
            k = min(n - 1, int(u))
            q = [a + (b - a) * (u - k) for a, b in zip(path[k], path[k + 1])]
            dt = max(1e-3, t - then)
            v = [(a - b) / dt for a, b in zip(q, was)]
            hold, heavy = forces(q, self.load, self.hand)
            swing = [i * (a - b) / dt for i, a, b in zip(heavy, v, v0)]
            await self._send(q, v, [h + max(-0.3 * c, min(0.3 * c, w)) for h, w, c in zip(hold, swing, CAN)])
            was, v0, then, self.q = q, v, t, q
            if x >= 1 or (stop and stop()):
                return await self.hold()
            await asyncio.sleep(0.002)

    async def joints(self, q):
        """Turns every joint at once. If something stands in the way, it goes round by home."""
        if q is None:
            raise RuntimeError("It can't reach there")
        between = lambda a, b: [[u + (v - u) * i / 40 for u, v in zip(a, b)] for i in range(41)]
        for path in ([between(self.q, q)], [between(self.q, HOME), between(HOME, q)]):
            if all(clear(s, skip=self.skip) for leg in path for s in leg):
                for leg in path:
                    await self.follow(leg)
                return
        raise RuntimeError("That way isn't clear. If it stopped somewhere awkward, ease the brakes off with somebody holding it, and move it by hand")

    async def line(self, at, R, steps=30, stop=None, gently=1.0):
        """The plate goes in a straight line. Raises if the arm would have to jump."""
        (_, (p0, R0)), path = chain(self.q), [self.q]
        y0, y1 = math.atan2(R0[1, 1], R0[0, 1]), math.atan2(R[1, 1], R[0, 1])
        for i in range(1, steps + 1):
            f = i / steps
            q = closest(p0 + (np.asarray(at) - p0) * f, down(y0 + wrap(y1 - y0) * f), path[-1], self.skip)
            if q is None or max(abs(a - b) for a, b in zip(q, path[-1])) > 0.4:
                raise RuntimeError("It can't go there in a straight line")
            path.append(q)
        await self.follow(path, stop, gently)


async def main():
    arm = Arm(slow=0.1)
    await arm.start()
    try:
        await arm.joints(HOME)
    finally:
        await arm.stop()


if __name__ == "__main__":
    asyncio.run(main())
`;
}

const zeroPy = `"""Tells the arm where straight is. Stand it straight up with every joint on its own mark, brakes on, then run this once."""
import argparse, asyncio, json, math
import moteus
from arm import MOTORS

# Straight up, which is as far from the table and the control box as it gets: how far each joint has turned by then.
UPRIGHT = [0, -math.pi / 2, 0, -math.pi / 2, 0, 0]


async def main():
    parser = argparse.ArgumentParser()
    moteus.make_transport_args(parser)
    transport = moteus.get_singleton_transport(parser.parse_args())
    motors = [moteus.Controller(id=i, transport=transport) for ids in MOTORS for i in ids]
    found = {r.source: r.values[moteus.Register.POSITION] for r in await transport.cycle([c.make_query() for c in motors])}
    json.dump({i: found[i] - up / (2 * math.pi) for ids, up in zip(MOTORS, UPRIGHT) for i in ids}, open("zero.json", "w"))
    print("Saved. This is straight up:", found)


asyncio.run(main())
`;

function setup(p: Plan): string {
  const bus = busOf(p); return `#!/bin/sh
# Once for every motor driver, with only that one plugged in to begin with. Check each line against moteus's own guide for your version.
set -e
pip install moteus numpy pyserial opencv-contrib-python${p.camera || p.watch ? " pyrealsense2" : ""}${p.ai ? " torch transformers pillow" : ""}
${p.joints.map((j, i) => bus[i].map((id, k) => `
# ${["Base", "Shoulder", "Elbow", "First wrist joint", "Second wrist joint", "Third wrist joint"][i]}${bus[i].length > 1 ? `, motor ${k + 1} of 2: they share a shaft, so give each of them half the kp and kd` : ""}: ${j.motor.id.replace("two ", "")}, ${j.motor.pairs} pole pairs
python3 -m moteus.moteus_tool -t 1 --write-config - <<'EOF'
conf set id.id ${id}
conf set motor_position.rotor_to_output_ratio ${n(1 / RATIO)}
conf set servopos.position_min ${n(-(b_(i, p)) / (2 * Math.PI), 3)}
conf set servopos.position_max ${n(b_(i, p) / (2 * Math.PI), 3)}
conf set servo.timeout_mode 10
conf set servo.max_current_A ${Math.ceil(j.motor.peak / j.motor.n / j.motor.k)}
EOF
python3 -m moteus.moteus_tool -t ${id} --calibrate`).join("\n")).join("\n")}
`; }
const b_ = (i: number, p: Plan) => { const l = limits.get(p); return l ? l[i] : 2 * Math.PI; }, limits = new WeakMap<Plan, number[]>();

function seePy(p: Plan, rig: Omit<Rig, "plan">): string {
  const posts = rig.posts.map((q) => ({ at: q.at, R: lookAt(q.at, q.to) })), lens = rig.stand ? { at: rig.stand.at.map((v) => v / 1000) as Vec, R: euler([0, -rig.stand.lean, 0]) } : undefined, mat = (R: readonly number[], at: Vec) => `[${[0, 1, 2].map((r) => row([R[r * 3], R[r * 3 + 1], R[r * 3 + 2], at[r]])).join(", ")}, [0, 0, 0, 1]]`;
  return `"""What the cameras see, in the arm's own measurements. Depth from RealSense cameras${p.ai ? ", names from OWLv2" : ""}."""
import json, pathlib
import numpy as np
import pyrealsense2 as rs

# Where the cameras are if everything was built just so. calibrate.py measures it properly and saves it in cameras.json, which wins.
HAND = ${lens ? mat(lens.R, lens.at) : "None"}      # in the last joint's frame
POSTS = [${posts.map((q) => mat(q.R, q.at)).join(",\n         ")}]      # on the table
SAVED = pathlib.Path("cameras.json")
if SAVED.exists():
    saved = json.loads(SAVED.read_text())
    HAND, POSTS = saved.get("hand", HAND), saved.get("posts", POSTS)


class Eye:
    """One camera. serial is printed on it."""

    def __init__(self, serial, size=(848, 480)):
        self.pipe, config = rs.pipeline(), rs.config()
        config.enable_device(serial)
        config.enable_stream(rs.stream.depth, *size, rs.format.z16, 30)
        config.enable_stream(rs.stream.color, *size, rs.format.bgr8, 30)
        profile = self.pipe.start(config)
        self.scale = profile.get_device().first_depth_sensor().get_depth_scale()
        self.align = rs.align(rs.stream.color)

    def shot(self):
        """Colour, depth in metres, and the lens."""
        for _ in range(5):
            frames = self.pipe.wait_for_frames()
        frames = self.align.process(frames)
        depth, colour = frames.get_depth_frame(), frames.get_color_frame()
        lens = colour.profile.as_video_stream_profile().intrinsics
        return np.asanyarray(colour.get_data()).copy(), np.asanyarray(depth.get_data()) * self.scale, lens


def places(depth, lens, T, box=None):
    """Dots of a depth picture as places on the table. box is left, top, right, bottom in the picture."""
    x0, y0, x1, y1 = [int(round(v)) for v in (box or (0, 0, depth.shape[1], depth.shape[0]))]
    x0, y0 = max(0, x0), max(0, y0)
    z = depth[y0:y1, x0:x1]
    v, u = np.mgrid[y0:y0 + z.shape[0], x0:x0 + z.shape[1]]
    ok = z > 0.05
    dots = np.stack([(u[ok] - lens.ppx) / lens.fx * z[ok], (v[ok] - lens.ppy) / lens.fy * z[ok], z[ok]], 1)
    T = np.asarray(T, float)
    return dots @ T[:3, :3].T + T[:3, 3]


def measure(dots, low=0.008):
    """The smallest upright box round what stands on the table: middle, which way it lies, how wide both ways, how tall."""
    dots = dots[(dots[:, 2] > low) & (dots[:, 2] < 0.6)]
    if len(dots) < 30:
        return None
    # A detector's box takes in some of whatever is behind. Keep what joins up with the middle of it, on a grid of 15 mm squares.
    squares, which = np.unique(np.floor(dots[:, :2] / 0.015).astype(int), axis=0, return_inverse=True)
    index = {tuple(c): i for i, c in enumerate(squares.tolist())}
    start = int(np.argmin(np.linalg.norm((squares + 0.5) * 0.015 - np.median(dots[:, :2], 0), axis=1)))
    joined, todo = {start}, [start]
    while todo:
        a, b = squares[todo.pop()].tolist()
        for i in (index.get((a + da, b + db)) for da in (-1, 0, 1) for db in (-1, 0, 1)):
            if i is not None and i not in joined:
                joined.add(i)
                todo.append(i)
    dots = dots[np.isin(which.ravel(), list(joined))]
    if len(dots) < 30:
        return None
    best = None
    for a in np.radians(np.arange(0, 90, 1.0)):
        c, s = np.cos(a), np.sin(a)
        u, v = dots[:, 0] * c + dots[:, 1] * s, dots[:, 1] * c - dots[:, 0] * s
        lo, hi = (np.percentile(u, 1.5), np.percentile(v, 1.5)), (np.percentile(u, 98.5), np.percentile(v, 98.5))
        size = (hi[0] - lo[0]) * (hi[1] - lo[1])
        if best is None or size < best[0]:
            m = ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2)
            best = (size, a, (m[0] * c - m[1] * s, m[0] * s + m[1] * c), (hi[0] - lo[0], hi[1] - lo[1]))
    return {"at": best[2], "yaw": float(best[1]), "wide": best[3], "top": float(np.percentile(dots[:, 2], 95))}
${p.ai ? `

class Names:
    """Finds things by what you call them. It was taught on a great many pictures, and it can still be wrong."""

    def __init__(self):
        import torch
        from transformers import Owlv2ForObjectDetection, Owlv2Processor
        self.torch, name = torch, "google/owlv2-base-patch16-ensemble"
        self.reader, self.model = Owlv2Processor.from_pretrained(name), Owlv2ForObjectDetection.from_pretrained(name)
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        self.model.to(self.device).eval()

    def find(self, colour, words, sure=0.2):
        """Boxes in the picture for each of the words, surest first."""
        from PIL import Image
        text = [[f"a photo of {w}" for w in words]]
        given = self.reader(text=text, images=Image.fromarray(colour[:, :, ::-1]), return_tensors="pt").to(self.device)
        with self.torch.no_grad():
            seen = self.model(**given)
        r = self.reader.post_process_grounded_object_detection(outputs=seen, target_sizes=self.torch.tensor([colour.shape[:2]]), threshold=sure, text_labels=text)[0]
        found = [(float(s), w.replace("a photo of ", ""), [float(v) for v in b]) for b, s, w in zip(r["boxes"], r["scores"], r["text_labels"])]
        return sorted(found, reverse=True)
` : ""}`;
}

function calibratePy(p: Plan): string { return `"""Works out exactly where the cameras are, with a printed ChArUco board: 7 x 5 squares of 40 mm, markers of 30 mm.
python3 calibrate.py hand SERIAL        the board lies still on the table, and the arm looks at it from 15 places
python3 calibrate.py post N SERIAL      the hand holds the board up to post N, from 15 places"""
import asyncio, json, math, random, sys
import cv2
import numpy as np
from arm import HOME, Arm, chain, clear
from see import SAVED, Eye

BOARD = cv2.aruco.CharucoBoard((7, 5), 0.04, 0.03, cv2.aruco.getPredefinedDictionary(cv2.aruco.DICT_5X5_100))
FINDER = cv2.aruco.CharucoDetector(BOARD)


def board_in(colour, lens):
    """Where the board is as the camera sees it, or None."""
    corners, ids, _, _ = FINDER.detectBoard(cv2.cvtColor(colour, cv2.COLOR_BGR2GRAY))
    if ids is None or len(ids) < 8:
        return None
    flat, dots = BOARD.matchImagePoints(corners, ids)
    K = np.array([[lens.fx, 0, lens.ppx], [0, lens.fy, lens.ppy], [0, 0, 1]])
    ok, turn, at = cv2.solvePnP(flat, dots, K, np.array(lens.coeffs[:5]))
    return (cv2.Rodrigues(turn)[0], at) if ok else None


async def main():
    kind, eye, seen = sys.argv[1], Eye(sys.argv[-1]), []
    arm = Arm(["--force-transport", "fdcanusb"], slow=0.1)
    await arm.start()
    try:
        await arm.joints(HOME)
        while len(seen) < 15:
            q = [h + random.uniform(-w, w) for h, w in zip(HOME, (0.35, 0.2, 0.25, 0.35, 0.35, 0.9))]
            if not clear(q, 0.08):
                continue
            await arm.joints(q)
            await asyncio.sleep(0.6)
            colour, _, lens = eye.shot()
            board = board_in(colour, lens)
            if board is None:
                print("Can't see the board from here")
                continue
            joints, _ = chain(arm.q)
            seen.append((joints[5], board))
            print(len(seen), "of 15")
    finally:
        await arm.stop()
    # For a camera that stands still, OpenCV wants the hand's place the other way round, and gives the camera's place on the table.
    hand = [(R, at) if kind == "hand" else (R.T, -R.T @ at) for (at, R), _ in seen]
    R, at = cv2.calibrateHandEye([h[0] for h in hand], [h[1] for h in hand], [b[0] for _, b in seen], [b[1] for _, b in seen], method=cv2.CALIB_HAND_EYE_TSAI)
    T = np.eye(4)
    T[:3, :3], T[:3, 3] = R, at.ravel()
    # How well it all agrees: the board (or its grip on it) should come out in the same place every time.
    spots = []
    for (h, (Rb, tb)) in zip(seen, [b for _, b in seen]):
        (p5, R5), _ = h
        c = T[:3, :3] @ tb.ravel() + T[:3, 3]
        spots.append(R5 @ c + p5 if kind == "hand" else R5.T @ (c - p5))
    print("It agrees with itself to within", round(float(np.linalg.norm(np.std(spots, 0))) * 1000, 2), "mm. More than 3 mm: do it again, slower, with better light")
    saved = json.loads(SAVED.read_text()) if SAVED.exists() else {}
    if kind == "hand":
        saved["hand"] = T.tolist()
    else:
        from see import POSTS
        posts = saved.get("posts", POSTS)
        posts[int(sys.argv[2]) - 1] = T.tolist()
        saved["posts"] = posts
    SAVED.write_text(json.dumps(saved))


asyncio.run(main())
`; }

function handsPy(p: Plan): string {
  const grip = p.hands.find((h) => h.kind === "grip")?.tool, cups = p.hands.find((h) => h.kind === "suction")?.tool; return `"""Its ${p.hands.length > 1 ? "hands, and how to talk to them" : "hand, and how to talk to it"}. Every maker's speaks its own way over the two RS-485 wires.
Fill in the lines that say raise NotImplementedError from its handbook. Everything else is done."""
import math
${p.docks.length ? "from arm import HAND, switch\n" : ""}${grip ? `

class Fingers:
    """Two fingers that close."""
    OPEN, DEEP, HAS = ${n(p.open / 1000)}, ${n(grip.deep / 1000)}, 0.006      # how far they part, how long they are, and the thinnest thing that counts as held

    def open(self, wide=OPEN):
        raise NotImplementedError("Tell the gripper to open this many metres")

    def close(self):
        """Closes with ${Math.ceil(grip.force / 20) * 20} N and gives back how far apart the fingers stopped, in metres."""
        raise NotImplementedError("Tell the gripper to close, wait, and read how far apart it is")

    def fits(self, thing):
        """How to take hold of it: how high, which way the fingers close, and how far they open first. Or why it can't."""
        narrow = 0 if thing["wide"][0] < thing["wide"][1] else 1
        width = thing["wide"][narrow]
        if width > self.OPEN - 0.006:
            return f"It's {width * 1000:.0f} mm across, and the fingers open {self.OPEN * 1000:.0f}"
        z = max(0.004, thing["top"] - min(self.DEEP - 0.006, max(0.018, thing["top"] * 0.62)))
        return z, thing["yaw"] + narrow * math.pi / 2, min(self.OPEN, width + 0.024)
` : ""}${cups ? `

class Cups:
    """Suction. It takes hold of the top, so that has to be flat, clean and big enough."""
    WIDE, HAS = ${n(cups.cup * (cups.cups > 1 ? 2.25 : 1) / 1000, 3)}, 0.5      # how much flat top it needs, and what the gauge has to say

    def open(self, wide=0.0):
        raise NotImplementedError("Let the vacuum go")

    def close(self):
        """Pulls a vacuum and gives back 1 if the gauge says it holds, or 0."""
        raise NotImplementedError("Start the pump, wait, and read the gauge")

    def fits(self, thing):
        """How to take hold of it: how high, which way round, and nothing to open. Or why it can't."""
        if min(thing["wide"]) < self.WIDE:
            return f"Its top is {min(thing['wide']) * 1000:.0f} mm across, and the cups need {self.WIDE * 1000:.0f}"
        return thing["top"], thing["yaw"], 0.0
` : ""}${p.docks.length ? `

class Coupling:
    """The tool changer at the wrist. The hand's 24 V must be off while it changes, or the plug burns."""

    def power(self, on):
        """The hand's 24 V goes through relay 2."""
        switch(HAND, on)

    def unlock(self):
        raise NotImplementedError("Tell the coupling to let go")

    def lock(self):
        """Gives back True only when its own switch says it has locked."""
        raise NotImplementedError("Tell the coupling to lock, and read its switch")
` : ""}

ALL = {${p.hands.map((h) => `"${SAYS[h.kind]}": ${h.kind === "grip" ? "Fingers" : "Cups"}`).join(", ")}}
`; }

function swapPy(p: Plan): string { return `"""Changes its own hands at the rack.
python3 swap.py ${SAYS[p.hands[1].kind]}      hangs up what it's wearing and fetches the ${SAYS[p.hands[1].kind]}
Do it by hand once first, with the power off, to see that both hands slide in and out of their forks freely."""
import asyncio, math, sys
import numpy as np
from arm import HOME, Arm, closest, down
from hands import Coupling

# Where the tool plate is when each hand hangs in its fork, which way the fork points, and how far the hand slides out of it. Metres.
RACK = {${p.docks.map((d, i) => `"${SAYS[p.hands[i].kind]}": (${row([d.at[0] / 1000, d.at[1] / 1000, d.at[2] / 1000], 4)}, ${n(d.yaw, 4)}, ${n(d.slide / 1000, 4)})`).join(",\n        ")}}


async def swap(arm, coupling, to):
    """It never goes near the rack with something in its hand."""
    if arm.load:
        raise RuntimeError("Put down what it's holding first")
    if to == arm.hand:
        return

    def at(name, up, out):
        spot, yaw, _ = RACK[name]
        return np.array(spot) + [-out * math.cos(yaw), -out * math.sin(yaw), up], down(yaw)

    async def go(name, up, out, gently=1.0):
        await arm.line(*at(name, up, out), gently=gently)

    try:
        if arm.hand:
            old, out = arm.hand, RACK[arm.hand][2]
            arm.skip = (old,)
            await arm.joints(closest(*at(old, 0.06, out), arm.q, arm.skip))
            await go(old, 0.008, out)
            await go(old, 0.008, 0, 0.5)
            await go(old, 0, 0, 0.2)
            coupling.power(False)
            coupling.unlock()
            arm.hand = None
            await go(old, 0.06, 0, 0.5)
        arm.skip = (to,)
        await arm.joints(closest(*at(to, 0.06, 0), arm.q, arm.skip))
        await go(to, 0, 0, 0.2)
        if not coupling.lock():
            raise RuntimeError(f"The coupling didn't lock on the {to}. It stays where it is, so look before you move it")
        arm.hand = to
        coupling.power(True)
        await go(to, 0.008, 0, 0.2)
        await go(to, 0.008, RACK[to][2], 0.5)
        await go(to, 0.06, RACK[to][2])
    finally:
        arm.skip = ()


async def main():
    arm = Arm(slow=0.1)
    await arm.start()
    try:
        await arm.joints(HOME)
        await swap(arm, Coupling(), sys.argv[1])
        await arm.joints(HOME)
    finally:
        await arm.stop()


if __name__ == "__main__":
    asyncio.run(main())
`; }

function pickPy(p: Plan): string {
  const post = p.watch > 0, hand = p.camera, both = p.docks.length > 1; return `"""Ask it for something by name and it finds it, takes hold of it and puts it down where you say.${both ? " If only its other hand can hold the thing, it changes hands first." : ""}
python3 pick.py "a soup tin" 0.4 -0.3      picks it up and puts it down at x 0.4, y -0.3 metres from the middle of the base
Clear the space, keep a hand on the red button, and start slowly."""
import asyncio, math, sys
import numpy as np
from arm import D6, HOME, PAYLOAD, Arm, chain, closest, down
from hands import ALL${both ? ", Coupling" : ""}
from see import HAND, POSTS, Eye, Names, measure, places${both ? "\nfrom swap import swap" : ""}

POST_SERIALS = [${Array.from({ length: p.watch }, (_, i) => `"post ${i + 1}'s number"`).join(", ")}]
HAND_SERIAL = ${hand ? '"the hand camera\'s number"' : "None"}


def over(arm, at, up=0.0):
    """Where the tool plate goes for the hand to be there."""
    return np.array([at[0], at[1], at[2] + arm.pinch + up])


async def find(arm, eyes, names, word):
    """${post ? "The posts look first, and the surest of them says where." : "The hand looks round from five places."}"""
    best = None
${post ? `    for eye, T in zip(eyes["posts"], POSTS):
        colour, depth, lens = eye.shot()
        for sure, _, box in names.find(colour, [word])[:1]:
            thing = measure(places(depth, lens, T, box))
            if thing and (best is None or sure > best[0]):
                best = (sure, thing)
` : `    for turn in (0, 0.7, -0.7, 1.4, -1.4):
        await arm.joints([HOME[0] + turn] + HOME[1:])
        seen = look(arm, eyes["hand"], names, word)
        if seen and (best is None or seen[0] > best[0]):
            best = seen
`}    return best[1] if best else None


def look(arm, eye, names, word):
    """One look from the hand camera, wherever the hand is."""
    (at, R), T = chain(arm.q)[0][5], np.eye(4)
    T[:3, :3], T[:3, 3] = R, at
    colour, depth, lens = eye.shot()
    for sure, _, box in names.find(colour, [word])[:1]:
        thing = measure(places(depth, lens, T @ np.array(HAND), box))
        return (sure, thing) if thing else None


async def pick(arm, hands, eyes, names, word):
    for go in range(4):
        thing = await find(arm, eyes, names, word)
        if not thing:
            print("Can't see", word)
            return None
${hand ? `        # The posts are out by up to 2% of how far off they are. From close up the hand camera gets it right.
        yaw, T = math.atan2(thing["at"][1], thing["at"][0]), np.array(HAND)
        for high in (0.3, 0.38, 0.24):
            lens_at, lens_way = down(yaw) @ (T[:3, 3] - [0, 0, D6]), down(yaw) @ T[:3, 2]
            q = closest(np.array([*thing["at"], thing["top"] / 2]) - lens_way * high - lens_at, down(yaw), arm.q)
            if q:
                await arm.joints(q)
                again = look(arm, eyes["hand"], names, word)
                thing = again[1] if again else thing
                break
` : ""}        hand = hands[arm.hand]
        how = hand.fits(thing)
        if isinstance(how, str):
${both ? `            other = next((h for h in hands if h != arm.hand and not isinstance(hands[h].fits(thing), str)), None)
            if other:
                await swap(arm, Coupling(), other)
                continue
` : ""}            print(how)
            return None
        z, way, wide = how
        hand.open(wide)
        # The hand can hold it either way round. Take the way that turns the last joint least.
        at, tries = np.array([*thing["at"], z]), []
        for turn in (way, way + math.pi):
            q = closest(over(arm, at, thing["top"] - z + 0.08), down(turn), arm.q)
            if q:
                tries.append((max(abs(a - b) for a, b in zip(q, arm.q)), turn, q))
        if not tries:
            print("It can't reach that")
            return None
        _, way, q = min(tries, key=lambda t: t[0])
        await arm.joints(q)
        await arm.line(over(arm, at), down(way), gently=0.5)
        if hand.close() > hand.HAS:
            arm.load = PAYLOAD / 2      # put in what it weighs, if you know
            await arm.line(over(arm, at, 0.12), down(way))
            return z
        print("Missed it. Trying again")
        hand.open()
        await arm.line(over(arm, at, 0.12), down(way))
    return None


async def place(arm, hands, x, y, z):
    to, way = np.array([x, y, z + 0.003]), math.atan2(y, x)
    await arm.joints(closest(over(arm, to, 0.1), down(way), arm.q))
    await arm.line(over(arm, to), down(way), gently=0.5)
    hands[arm.hand].open()
    arm.load = 0.0
    await arm.line(over(arm, to, 0.12), down(way))


async def main():
    word, x, y = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
    arm, hands, names = Arm(slow=0.1), {k: kind() for k, kind in ALL.items()}, Names()
    eyes = {"posts": [Eye(s) for s in POST_SERIALS], "hand": Eye(HAND_SERIAL) if HAND_SERIAL else None}
    await arm.start()
    try:
        await arm.joints(HOME)
        z = await pick(arm, hands, eyes, names, word)
        if z is not None:
            await place(arm, hands, x, y, z)
        await arm.joints(HOME)
    finally:
        await arm.stop()


if __name__ == "__main__":
    asyncio.run(main())
`; }

/** The arm for other people's software: ROS, MoveIt, Isaac and the rest all read this. Weights and inertias are those of the real parts, and the shapes are the plain ones it's checked for bumping with. */
export function urdf(p: Plan, b: Built): string {
  const name = b.m.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") || "arm", rad = (v: number) => n((v * Math.PI) / 180), xyz = (v: Vec) => v.map((x) => n(x / 1000)).join(" "), rpy = (v: Vec) => v.map(rad).join(" "), keep = b.m.links.map((l, i) => ({ l, i }));
  const links = keep.map(({ l, i }) => { const g = b.links[i], hits = b.m.hits.filter((h) => h.link === i && (i > 0 || h.rod)), shapes = hits.map((h) => { const geo = `<origin xyz="${xyz(h.at)}" rpy="${rpy(h.turn)}"/><geometry>${h.box ? `<box size="${xyz(h.box)}"/>` : `<cylinder radius="${n(h.rod![0] / 1000)}" length="${n(h.rod![1] / 1000)}"/>`}</geometry>`; return `    <visual>${geo}</visual>\n    <collision>${geo}</collision>\n`; }).join(""), kg = i ? g.kg : g.kg; return `  <link name="${l.name}">\n    <inertial><origin xyz="${g.com.map((v) => n(v)).join(" ")}"/><mass value="${n(kg, 4)}"/><inertia ixx="${n(g.spin[0], 7)}" iyy="${n(g.spin[1], 7)}" izz="${n(g.spin[2], 7)}" ixy="${n(g.spin[3], 7)}" ixz="${n(g.spin[4], 7)}" iyz="${n(g.spin[5], 7)}"/></inertial>\n${shapes}  </link>`; });
  const joints = keep.filter(({ l }) => l.parent >= 0).map(({ l }) => { const k = IDS.indexOf(l.name), j = p.joints[k], slide = l.joint === "slide"; if (l.joint === "fixed") return `  <joint name="${l.name}_joint" type="fixed"><parent link="${b.m.links[l.parent].name}"/><child link="${l.name}"/><origin xyz="${xyz(l.at)}" rpy="${rpy(l.turn)}"/></joint>`; return `  <joint name="${l.name}_joint" type="${slide ? "prismatic" : "revolute"}">\n    <parent link="${b.m.links[l.parent].name}"/><child link="${l.name}"/>\n    <origin xyz="${xyz(l.at)}" rpy="${rpy(l.turn)}"/><axis xyz="${l.axis.join(" ")}"/>\n    <limit lower="${n(l.lo, 4)}" upper="${n(l.hi, 4)}" effort="${n(j ? j.can : p.tool.force, 1)}" velocity="${n(j ? j.top : 0.15, 3)}"/>\n  </joint>`; });
  return `<?xml version="1.0"?>\n<robot name="${name}">\n${links.join("\n")}\n${joints.join("\n")}\n  <link name="tool0"/>\n  <joint name="tool0_joint" type="fixed"><parent link="wrist-3"/><child link="tool0"/><origin xyz="0 0 ${n(p.six.d6)}"/></joint>\n</robot>\n`;
}
/** Every file that goes on its computer. */
export function cobotCode(p: Plan, b: Built, rig: Omit<Rig, "plan">): Record<string, string> {
  limits.set(p, p.joints.map((_, i) => b.m.links[b.m.links.findIndex((x) => x.name === IDS[i])].hi)); const sees = (p.camera && p.eyes === "depth") || p.watch > 0;
  return { "setup.sh": setup(p), "arm.py": armPy(p, b, rig), "zero.py": zeroPy, ...(p.hands.length ? { "hands.py": handsPy(p) } : {}), ...(p.docks.length ? { "swap.py": swapPy(p) } : {}), ...(sees ? { "see.py": seePy(p, rig), "calibrate.py": calibratePy(p) } : {}), ...(sees && p.ai && p.hand !== "flange" ? { "pick.py": pickPy(p) } : {}), "arm.urdf": urdf(p, b) };
}
