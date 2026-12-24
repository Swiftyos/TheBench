# Fits the blade constants in src/aero.rs to every propeller in tests/data/uiuc_apc.txt, standing still and flying, and prints them ready to copy in.
# Then it does it all again with each propeller left out in turn, and says how well that one is guessed. The sums are the same as Prop::run's. Needs numpy and scipy.
#   python3 engine/examples/fit_props.py
import os
os.environ["OMP_NUM_THREADS"] = "1"
import numpy as np
from multiprocessing import Pool
from scipy.optimize import least_squares
pi, rad, NS = np.pi, np.radians, 34
AT = .15 + .05 * np.arange(18); xs = .15 + .85 * (np.arange(NS) + .5) / NS
KINDS = ["sf", "sp", "e", "s"]; NAMES = {"sf": "Slow", "sp": "Sport", "e": "Electric", "s": "Small"}
props = []
for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../tests/data/uiuc_apc.txt")):
    w = l.split(); v = [float(x) for x in w[1:]] if w[0] in "SFG" else []
    if w[0] == "P": blades = float(w[6])
    if w[0] == "P" and w[1][0] != "=": props.append(dict(kind=w[2], d=float(w[3]), p=float(w[4]), runs=[], blade=None))
    elif w[0] == "S": props[-1]["runs"].append((v[0], 0., v[1], v[2], blades))
    elif w[0] == "F": props[-1]["runs"] += [(v[0], *v[i:i + 3], blades) for i in range(1, len(v), 3)]
    elif w[0] == "G": props[-1]["blade"] = np.array(v).reshape(-1, 3)[:18]
label = lambda q, x: np.degrees(np.arctan(q["p"] / (pi * q["d"] * x)))
mean = {}
for k in KINDS:
    g = [q for q in props if q["kind"] == k and q["blade"] is not None]
    mean[k] = (np.round(np.mean([q["blade"][:, 1] for q in g], 0), 4), np.round(np.mean([q["blade"][:, 2] - label(q, AT) for q in g], 0), 2))
rows = [(i, *r) for i, q in enumerate(props) for r in q["runs"]]
who = np.array([r[0] for r in rows]); kind = np.array([KINDS.index(props[i]["kind"]) for i in who]); n, J, CT, CP, Z = (np.array([r[k] for r in rows]) for k in (1, 2, 3, 4, 5)); Z = Z[:, None]; n = n[:, None] / 60; still = J == 0
D = np.array([props[i]["d"] for i in who])[:, None] * .0254; deep = np.clip(np.array([props[i]["p"] / props[i]["d"] for i in who])[:, None], .3, 1) - .6
chord = np.array([np.interp(xs, AT, mean[props[i]["kind"]][0]) for i in who]); angle = np.array([np.interp(xs, AT, label(props[i], AT) + mean[props[i]["kind"]][1]) for i in who])
# Name, how many (four is one for each kind), a fair first guess, least, most, and how firmly it's held to that guess.
SET = [("bare", 4, [4, 3.5, 3, 4], 0, 9, 2), ("lean", 4, [0, 0, 0, 0], -15, 15, 8), ("wash", 4, [0, 0, 0, 0], -8, 8, 8), ("top", 4, [1.2, 1.1, 1.1, 1.1], .6, 2.2, 2), ("grow", 4, [.2] * 4, 0, 1, 2), ("rub", 4, [.02] * 4, .004, .06, 2), ("fade", 4, [.4] * 4, 0, 1.2, 2),
       ("best", 4, [.6, .5, .5, .5], 0, 1.4, 2), ("slope", 1, [5.8], 4.2, 6.28, 2), ("small", 1, [.05], 0, .4, 2), ("bend", 1, [.02], 0, .15, 2), ("soft", 1, [.42], .4, 1.2, 2)]  # any sharper a stall fits no better, and makes thrust jump on steep propellers
start, lo, hi, firm = (np.concatenate([np.resize(s[k], s[1]) for s in SET]).astype(float) for k in (2, 3, 4, 5)); N = len(start); M = len(props)
OWN = np.array([[1.2, .08, .12] if q["kind"] != "s" else [2.5, .3, .3] for q in props])  # how far one propeller may stray from its kind: degrees of twist, and logs of width and drag. Small ones are the oddest mix
def run(z):
    o, k = {}, 0
    for name, c, *_ in SET: o[name] = z[k:k + c][kind][:, None] if c == 4 else z[k]; k += c
    own = z[N:].reshape(-1, 3)[who] * OWN[who]; b = rad(angle + o["lean"] * deep + o["wash"] * (xs - .75) + own[:, :1]); r = D / 2; y = xs * r; c = chord * np.exp(own[:, 1:2]) * r; rub = o["rub"] * np.exp(own[:, 2:])
    vt = 2 * pi * n * y; v = J[:, None] * n * D; sig = Z * c / (2 * pi * y); u = np.hypot(vt, v); re = np.maximum(1.225 * u * c / 1.81e-5, 5e3) / 1e5; m = np.minimum(u / 340.3, .75)
    S = o["slope"] * np.clip(re ** o["small"], .4, 1) / np.sqrt(1 - m * m); T = np.maximum(o["top"] + o["grow"] * np.log10(np.minimum(re, 2.5)), .3); R = np.maximum(rub * re ** -o["fade"], .0075)
    def at(phi):
        s, co = np.sin(phi), np.cos(phi); a = np.maximum(abs(s), 1e-6); tip = lambda e: 2 / pi * np.arccos(np.minimum(np.exp(-e), 1)); F = np.maximum(tip(Z / 2 * (1 - xs) / (xs * a)) * tip(Z / 2 * (xs - .105) / (.105 * a)), 1e-4)
        t = b - phi; g = t + rad(o["bare"]); K = np.clip((abs(g) - T / S) / o["soft"], 0, 1); K = K * K * (3 - 2 * K); L = np.clip(S * g, -T, T)
        cl = L * (1 - K) + 1.05 * np.sin(2 * t) * K; cd = (R + o["bend"] * (L - o["best"]) ** 2) * (1 - K) + (R + 1.9 * np.sin(t) ** 2) * K; cn, ch = cl * co - cd * s, cl * s + cd * co
        return sig * cn / (4 * F * s * np.maximum(abs(s), 1e-9)), sig * ch / (4 * F * s * co), cn, ch, s, co
    def miss(phi): k, kp, _, _, s, co = at(phi); return s * (1 - k) * vt - co * (1 + kp) * v
    a, z_ = np.full(b.shape, 1e-5), np.full(b.shape, pi / 2 - 1e-4); f = miss(a); back = (v > 0) & (f * miss(z_) > 0); a = np.where(back, -pi / 4, a); z_ = np.where(back, -1e-5, z_); f = miss(a)
    for _ in range(26): h = (a + z_) / 2; g = miss(h); left = g * f <= 0; z_ = np.where(left, h, z_); a = np.where(left, a, h)
    phi = (a + z_) / 2; _, kp, cn, ch, _, co = at(phi); q = .5 * 1.225 * (vt / co / np.maximum(1 + kp, .2)) ** 2 * Z * c * r * .85 / NS; s = 1.225 * n[:, 0] ** 2 * D[:, 0] ** 4
    ct, cp = (q * cn).sum(1) / s, 2 * pi * (q * ch * y).sum(1) / (s * D[:, 0])
    return np.array([(ct - CT) / np.maximum(CT, .04), (cp - CP) / np.maximum(CP, .02)])  # flying numbers get small, so they're held to no less than about a third of a usual one
even = np.array([1 / np.sum((who == who[k]) & (still == still[k])) ** .5 for k in range(len(who))])  # standing still counts as much as flying, however many runs
def fit(out=-1, z=None, goes=16):
    w = np.tile(even * (who != out), 2) / .02; f = lambda z: np.concatenate([w * run(z).ravel(), z[N:], (z[:N] - start) / (hi - lo) * firm])
    def slopes(z):
        f0 = f(z); A = np.zeros((len(f0), len(z))); m = 2 * len(who); twice = np.tile(who, 2)
        for k in range(N): h = (hi[k] - lo[k]) * (1e-4 if z[k] < hi[k] - (hi[k] - lo[k]) * 1e-3 else -1e-4); y = z.copy(); y[k] += h; A[:, k] = (f(y) - f0) / h
        for k in range(3): y = z.copy(); y[N + k::3] += 1e-3; A[np.arange(m), N + 3 * twice + k] = (f(y) - f0)[:m] / 1e-3  # one propeller's own numbers only touch its own runs
        A[m:m + 3 * M, N:] = np.eye(3 * M); return A
    side = np.full(3 * M, 4.); return least_squares(f, np.concatenate([start, 0 * side]) if z is None else z, slopes, bounds=(np.concatenate([lo, -side]), np.concatenate([hi, side])), loss="soft_l1", f_scale=3, x_scale=np.concatenate([hi - lo, 1 + 0 * side]), max_nfev=goes).x
def guess(z, k):  # the same leaning on near ones as Prop::guess
    q = props[k]; w = np.array([0. if i == k or p["kind"] != q["kind"] else np.exp(-.5 * (np.log(q["d"] / p["d"]) / .12) ** 2 - .5 * ((q["p"] / q["d"] - p["p"] / p["d"]) / .08) ** 2) for i, p in enumerate(props)]); w = w / (1.02 - w)
    z = z.copy(); z[N + 3 * k:N + 3 * k + 3] = w @ z[N:].reshape(-1, 3) / (1 + w.sum()); return z
def left_out(a): k, z = a; return run(guess(fit(k, guess(z, k), 5), k))[:, who == k]
def say(name, e):
    for f, s in ((~still, "flying"), (still, "still")):
        for j in (0, 1): x = 100 * abs(e[j][f]); print(f"{name:9} {s:7} {('thrust', 'power')[j]:7} typically {x.mean():4.1f}%  worst {x.max():4.1f}%")
if __name__ == "__main__":
    z = fit(); o, k = {}, 0
    for name, c, *_ in SET: o[name] = [round(float(x), 4) for x in z[k:k + c]]; k += c
    print({k: v[0] for k, v in o.items() if len(v) == 1})
    for i, k in enumerate(KINDS): print(NAMES[k], {a: v[i] for a, v in o.items() if len(v) == 4}, "\n chord", mean[k][0].tolist(), "\n off", mean[k][1].tolist())
    for q, t in zip(props, z[N:].reshape(-1, 3) * OWN): print("(Make::%s, [%s, %s, %.3f, %.3f, %.3f])," % (NAMES[q["kind"]], q["d"], q["p"], *t))
    say("shown", run(z)); e = np.zeros((2, len(who)))
    with Pool(max(1, min(8, (os.cpu_count() or 2) // 2))) as pool:
        for k, r in enumerate(pool.map(left_out, [(k, z) for k in range(M)])): e[:, who == k] = r
    say("left out", e)
    for i, k in enumerate(KINDS): f = still & (kind == i); print("left out", NAMES[k], "still: thrust %.1f%%, power %.1f%%; shown: %.1f%%, %.1f%%" % tuple(100 * abs(x[j][f]).mean() for x in (e, run(z)) for j in (0, 1)))
