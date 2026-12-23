// The small Python the simulator runs, against the real one: the same programs, the same answers.
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { format, python, round } from "../src/bench/things/electric-python";

/** Each leaves its answer in `out`. */
const PROGRAMS: Record<string, string> = {
  sums: "out = [7 // 2, -7 // 2, 7 % 3, -7 % 3, 7 % -3, 7.5 % 2, -0.5 % 1, 2 ** 10, 2 ** -1, 7 / 2, 1e3, 0x3C, .5 + 1., -3 ** 2, (1 + 2) * 3 - 4 / 2, 10 - 3 - 2, 100 // 7 % 5, 5.9 // 1.1, 1 - 0.9 // 0.1]",
  bits: "out = [6 & 3, 6 | 3, 6 ^ 3, ~5, 1 << 5, 255 >> 3, 1 | 2 & 3 ^ 1]",
  compares: "a = 5\nout = [1 < a < 10, 1 < a < 3, a == 5.0, a != 5, 3 in [1, 2, 3], 3 not in (1, 2), 'b' in 'abc', None is None, a is not None, not a, [1, [2]] == [1, [2]], (1, 2) != (1, 3)]",
  logic: "def loud(x):\n    seen.append(x)\n    return x\nseen = []\nout = [0 or 3, 2 and 0, '' or 'x', loud(0) and loud(1), loud(2) or loud(3), not 0 and 1, seen]",
  either: "x = 4\nout = ['big' if x > 3 else 'small', 1 if x < 3 else 2 if x < 5 else 3]",
  rounding: "out = [round(0.5), round(1.5), round(2.5), round(-0.5), round(-1.5), round(2.675, 2), round(1.25, 1), round(7), int(3.9), int(-3.9), int('42'), abs(-2.5), round(19.95, 1), round(0.285, 2)]",
  words: "out = ['%d' % 3.7, '%02d:%02d' % (7, 5), '%5.1f|' % 3.14159, '%-6s|' % 'ab', '%s %s' % ('a', 12), '%+d' % 5, '%05.1f' % -2.25, '%x' % 255, '%d%%' % 40, 'ab' * 3, 'a' + 'b', 'Hello'[1], 'Hello'[-1], 'Hello'[1:3], 'Hello'[:-1], 'a,b'.split(','), ' '.join(['x', 'y']), 'abc'.upper(), len('four'), '%.0f' % 2.5, '%.1f' % 0.25, '%3d' % 7, '%s' % None, '%s' % True]",
  lists: "l = [3, 1, 2]\nl.append(9)\nm = l.pop()\nl.insert(0, 7)\nl[1] = 5\nl += [4]\nout = [l, m, l[-1], l[1:3], l[::-1], sorted(l), len(l), max(l), min(4, 2), sum(l), [0] * 3, [1] + [2], l.index(2), l.count(5), max([1.5, 2]), list(range(5)), list(range(5, 0, -2)), list(reversed([1, 2]))]",
  building: "out = [[i * i for i in range(5)], [i for i in range(10) if i % 3 == 0], [a + b for a, b in zip([1, 2], [3, 4])], sum(i for i in range(4)), [[r * 3 + c for c in range(3)] for r in range(2)], any(x > 2 for x in [1, 2, 3]), all([1, 0])]",
  dicts: "d = {'a': 1, 'b': [2, 3]}\nd['c'] = 4\nd['a'] += 5\nout = [d['a'], d.get('z'), d.get('z', 9), 'b' in d, len(d), sorted(d.keys()), [k for k in d], [v for k, v in d.items() if k == 'c']]",
  loops: "out = []\nfor i, x in enumerate('abc'):\n    if i == 1:\n        continue\n    out.append((i, x))\nn = 0\nwhile True:\n    n += 1\n    if n > 5: break\nfor a in range(3):\n    for b in range(3):\n        if b == 1: break\n        out.append(a * 10 + b)\nout.append(n)",
  functions: "def add(a, b=2, c=3):\n    return a + b * c\ndef fact(n):\n    if n < 2:\n        return 1\n    return n * fact(n - 1)\ndef pair():\n    return 1, 2\ndef none():\n    pass\nx, y = pair()\nx, y = y, x\nout = [add(1), add(1, 1), add(1, 1, 1), fact(6), x, y, none(), divmod(17, 5)]",
  names: "count = 0\nlast = 'none'\ndef press():\n    global count\n    count += 1\n    last = 'inside'\n    return last\nout = [press(), press(), count, last]",
  swaps: "a = b = [1, 2]\nb.append(3)\nc, (d, e) = 1, (2, 3)\ng = [0, 0]\ng[0], g[1] = 5, 6\nout = [a, c, d, e, g]",
  maths: "import math\nout = ['%.9f' % math.sin(1.2), '%.9f' % math.exp(-0.5), '%.9f' % math.sqrt(2), math.floor(-1.5), math.ceil(1.2), '%.9f' % math.pi, '%.6f' % math.atan2(1, -1), '%.9f' % math.log(7)]",
  comments: "x = 1  # one\n# a line of its own\n\nif x:  # yes\n    # inside\n    y = 'a # b'\n\nout = [x, y,\n       (3 +\n        4)]",
  lines: "x = 1; y = 2\nif x: z = 3\nelif y: z = 4\nelse: z = 5\nif not x: z = 6\nelif y == 2:\n    z += 10\nout = [x, y, z]",
  truth: "out = [bool([]), bool([0]), bool(''), bool(0.0), bool(None), bool({}), True + True, sum([True, False, True]), 'Y' if [] else 'N', int(True), True == 1]",
};
describe("the small Python", () => {
  const keys = Object.keys(PROGRAMS), real = JSON.parse(execFileSync("python3", ["-I", "-c", "import json, sys\nP = json.load(sys.stdin)\nR = {}\nfor k, s in P.items():\n    g = {}\n    exec(s, g)\n    R[k] = g['out']\nprint(json.dumps(R))"], { input: JSON.stringify(PROGRAMS), encoding: "utf8" })) as Record<string, unknown>;
  it.each(keys)("%s", (k) => { const src = PROGRAMS[k].replace(/^import math\n/, ""), got = JSON.parse(JSON.stringify(python(src).get("out"), (_, v) => (v instanceof Map ? Object.fromEntries(v) : v))); expect(got).toEqual(real[k]); });
  it("uses what it's given, and can be called again and again", () => { const lit: number[][] = [], p = python("n = 0\ndef step(t):\n    global n\n    n += 1\n    dot(n, int(255 * t), 0, 0)\n    return n\n", { dot: (...a: number[]) => { lit.push(a); } }); expect([p.call("step", 0.5), p.call("step", 1)]).toEqual([1, 2]); expect(lit).toEqual([[1, 127, 0, 0], [2, 255, 0, 0]]); expect(p.get("n")).toBe(2); });
  it("says which line is wrong", () => { expect(() => python("a = 1\nb = a / 0")).toThrow("line 2: divided by nothing"); expect(() => python("a = [1]\n\nprint(a[3])")).toThrow("line 3: asked for number 3 of 1"); expect(() => python("x = nothing")).toThrow("line 1: there's nothing called nothing"); expect(() => python("if True:\nx = 1")).toThrow("line 2"); expect(() => python("while True:\n    pass")).toThrow("goes round for ever"); });
  it("rounds and prints numbers the same way", () => { const n = [0.05, 0.15, 0.25, 0.35, 2.5, 3.5, -2.5, 1.005, 99.95, 1e-7, 12345.678]; const [r, f] = JSON.parse(execFileSync("python3", ["-I", "-c", `import json\nn = ${JSON.stringify(n)}\nprint(json.dumps([[round(x) for x in n], ['%.1f' % x for x in n]]))`], { encoding: "utf8" })) as [number[], string[]]; expect(n.map((x) => round(x) + 0)).toEqual(r.map((x) => x + 0)); expect(n.map((x) => format("%.1f", [x]))).toEqual(f); });
});
