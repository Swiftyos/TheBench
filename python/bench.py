"""Design a thing to make by writing a Python script. The Bench builds it, checks it and draws it.

You run the script yourself, in your own shell. It needs Python 3.9 and nothing else. This file turns
what you write into one of the Bench's own drawings, starts the Bench's tools on this computer, and
hands the drawing over. The Bench never sees or runs any Python, and nothing goes over a network.

    import bench as b

    d = b.Design("shelf", "a shelf for my cookery books", place="wall")
    long = d.size("long", 600, "how long it is", low=300, high=900)
    thick = d.size("thick", 18, "how thick the board is", low=12, high=40)
    d.part("shelf", "pine", b.box(long, 220, thick).fillet(3, "top front"), colour="#d9b382")
    for side in (-1, 1):
        d.part("bracket", "steel", b.box(30, 200, 4).translate(side * long / 3, 0, -4))
    d.load(12, "cookery books", "shelf")
    print(d.build())

Millimetres, degrees and kilograms. z is up and the ground is z = 0. The front looks towards -y, and
x runs from left to right. A shape stands on z = 0 with its middle on the z line, unless you say
center=True (its middle at 0, 0, 0) or center=False (its corner there).

A size from d.size() is a live number. Sums on it stay sums in the drawing, so moving the size later,
by hand or in a search, moves everything that hangs on it. Use b.sin, b.sqrt, b.min and the rest from
this file for that: Python's own math turns a size into a plain number, and d.build() says where it did.
"""
import atexit, base64, collections, json, linecache, math, os, queue, re, shutil, subprocess, sys, threading

__version__ = "1"
_abs, _min, _max, _pow, _sum = abs, min, max, pow, sum
#: The longest drawing the Bench reads, in characters. A link to a design has to hold all of it.
MOST = 24000
#: How many sizes can be turned on the page.
DIALS = 14
#: How much of a design's name the Bench keeps, in characters. An emoji counts as two.
NAME = 24


class Wrong(Exception):
    """Something can't be done, in plain words."""


class Refused(Wrong):
    """The Bench said no. `answer` is all it said."""

    def __init__(self, answer):
        super().__init__(answer.text)
        self.answer = answer


class _CantTrace(Exception):
    """A function wants a plain number while the drawing is still finding out what it does with any number."""


# ---- where a line of the script is ----
def _where():
    """The line of the script that's running now."""
    f = sys._getframe(1)
    while f and f.f_globals is globals():
        f = f.f_back
    return (f.f_code.co_filename, f.f_lineno) if f else ("", 0)


def _spot(at):
    """A line, as you'd say it. It only names the file when it isn't the script itself."""
    main = getattr(sys.modules.get("__main__"), "__file__", None)
    own = not at[0] or at[0].startswith("<") or (main and os.path.abspath(main) == os.path.abspath(at[0]))
    return f"line {at[1]}" if own else f"line {at[1]} of {os.path.basename(at[0])}"


_notes = []


def _note(says):
    at = _where()
    if (at, says) not in _notes:
        _notes.append((at, says))


# ---- live numbers ----
class _Made:
    """Part of a formula. `free` is the names it uses that only mean something inside a loop."""
    __slots__ = ("op", "of", "now", "free", "__weakref__")
    __hash__ = object.__hash__

    def __init__(self, op, of, now=None, free=None):
        self.op, self.of, self.now = op, of, now
        self.free = _free(of) if free is None else free


def _free(x):
    if isinstance(x, (_Made, Shape, _Func)):
        return x.free
    if isinstance(x, (list, tuple)):
        return frozenset().union(*map(_free, x)) if x else frozenset()
    return frozenset(_free(list(x.values()))) if isinstance(x, dict) else frozenset()


def _is_num(x):
    return isinstance(x, Num) or (hasattr(x, "__float__") and not isinstance(x, (str, bool)))


def _plain(x):
    """A number of Python's own, whatever kind of number it came as."""
    if isinstance(x, (int, float)):
        return x
    v = float(x)
    return int(v) if v.is_integer() else v


def _now(x):
    return x.now if isinstance(x, _Made) else x


def _sin(a):
    """In degrees, and exactly nought, a half or one where it ought to be, just as the drawing has it."""
    m = a % 360
    return {0: 0, 30: .5, 90: 1, 150: .5, 180: 0, 210: -.5, 270: -1, 330: -.5}.get(m, math.sin(math.radians(m)))


_SUMS = {
    "+": lambda a, b: a + b, "-": lambda a, b: a - b, "*": lambda a, b: a * b, "/": lambda a, b: a / b, "%": math.fmod, "^": _pow,
    "<": lambda a, b: a < b, ">": lambda a, b: a > b, "<=": lambda a, b: a <= b, ">=": lambda a, b: a >= b,
    "==": lambda a, b: a == b, "!=": lambda a, b: a != b, "&&": lambda a, b: a and b, "||": lambda a, b: a or b,
    "neg": lambda a: -a, "!": lambda a: not a, "if": lambda c, a, b: a if c else b,
    "sin": _sin, "cos": lambda a: _sin(a + 90), "tan": lambda a: _sin(a) / _sin(a + 90), "asin": lambda a: math.degrees(math.asin(a)),
    "acos": lambda a: math.degrees(math.acos(a)), "atan": lambda a: math.degrees(math.atan(a)), "atan2": lambda a, b: math.degrees(math.atan2(a, b)),
    "sqrt": math.sqrt, "exp": math.exp, "ln": math.log, "log": math.log10, "abs": _abs, "floor": math.floor, "ceil": math.ceil,
    "round": lambda a: math.floor(a + .5), "min": _min, "max": _max,
}


def _sum_of(op, *of):
    """Works it out if every number is plain. If one is live, it stays a formula and knows what it comes to now."""
    for x in of:
        if not isinstance(x, _Made) and not _is_num(x):
            raise Wrong(f"A sum needs numbers, not {_shown(x)}.")
    of = tuple(x if isinstance(x, _Made) else _plain(x) for x in of)
    vals = [_now(x) for x in of]
    try:
        now = None if any(v is None for v in vals) else _SUMS[op](*vals)
    except (ValueError, ZeroDivisionError, OverflowError):
        raise Wrong(f"This sum can't be done with the sizes as they are now: {op} of {', '.join(map(str, vals))}.") from None
    if isinstance(now, complex):
        raise Wrong("This sum has no plain answer with the sizes as they are now: a root of something less than nought.")
    if not any(isinstance(x, _Made) for x in of):
        return now
    a, b = (of + (None, None))[:2]
    if op in "+-" and _still(b, 0) or op in "*/" and _still(b, 1) or op == "^" and _still(b, 1):
        return a
    if op == "+" and _still(a, 0) or op == "*" and _still(a, 1):
        return b
    if op == "*" and (_still(a, 0) or _still(b, 0)):
        return 0
    if op == "-" and _still(a, 0):
        op, of = "neg", (b,)
    elif op in "+-" and not isinstance(b, _Made) and b < 0:
        op, of = "-" if op == "+" else "+", (a, -b)
    elif op == "*" and _still(b, -1):
        op, of = "neg", (a,)
    elif op == "*" and _still(a, -1):
        op, of = "neg", (b,)
    return (Test if op in ("<", ">", "<=", ">=", "==", "!=", "&&", "||", "!") else Num)(op, of, now)


def _still(x, v):
    return not isinstance(x, _Made) and x is not None and x == v


class Num(_Made):
    """A live number. Sums on it stay sums in the drawing."""
    __slots__ = ()
    __hash__ = object.__hash__

    def __add__(self, o): return _sum_of("+", self, o)
    def __radd__(self, o): return _sum_of("+", o, self)
    def __sub__(self, o): return _sum_of("-", self, o)
    def __rsub__(self, o): return _sum_of("-", o, self)
    def __mul__(self, o): return NotImplemented if isinstance(o, (Shape, list, tuple)) else _sum_of("*", self, o)
    def __rmul__(self, o): return _sum_of("*", o, self)
    def __truediv__(self, o): return _sum_of("/", self, o)
    def __rtruediv__(self, o): return _sum_of("/", o, self)
    def __floordiv__(self, o): return floor(self / o)
    def __rfloordiv__(self, o): return floor(o / self)
    def __mod__(self, o): return _sum_of("%", self, o)
    def __rmod__(self, o): return _sum_of("%", o, self)
    def __pow__(self, o): return _sum_of("^", self, o)
    def __rpow__(self, o): return _sum_of("^", o, self)
    def __neg__(self): return _sum_of("neg", self)
    def __pos__(self): return self
    def __abs__(self): return _sum_of("abs", self)
    def __floor__(self): return _sum_of("floor", self)
    def __ceil__(self): return _sum_of("ceil", self)
    def __round__(self, digits=0): return _sum_of("round", self * 10 ** digits) / 10 ** digits if digits else _sum_of("round", self)
    def __lt__(self, o): return _sum_of("<", self, o)
    def __gt__(self, o): return _sum_of(">", self, o)
    def __le__(self, o): return _sum_of("<=", self, o)
    def __ge__(self, o): return _sum_of(">=", self, o)
    def __eq__(self, o): return _sum_of("==", self, o) if _is_num(o) else NotImplemented
    def __ne__(self, o): return _sum_of("!=", self, o) if _is_num(o) else NotImplemented

    def _fixed(self, how):
        if self.now is None:
            raise _CantTrace
        _note(f"{how} here, so this place won't follow when the size is changed. b.sqrt, b.sin, b.min and b.when keep it following.")
        return self.now

    def __float__(self): return float(self._fixed("A size is turned into a plain number"))
    def __int__(self): return int(self._fixed("A size is turned into a whole number"))

    def __index__(self):
        v = self._fixed("A size is used to count")
        if v != int(v):
            raise Wrong(f"This has to be a whole number, and it's {v} now.")
        return int(v)

    def __bool__(self): return bool(self._fixed("A size is asked about"))
    def __repr__(self): return "a live number" if self.now is None else f"{_num(self.now)} (live)"
    def __format__(self, spec): return format(self.now, spec) if self.now is not None else "?"


class Test(_Made):
    """A question about a live number, such as width > 100. b.when(it, this, that) keeps the choice live. Use & and | and ~ for and, or and not."""
    __slots__ = ()
    __hash__ = object.__hash__

    def __and__(self, o): return _sum_of("&&", self, o)
    def __or__(self, o): return _sum_of("||", self, o)
    def __invert__(self): return _sum_of("!", self)

    def __bool__(self):
        if self.now is None:
            raise _CantTrace
        if not (self.op in ("==", "!=") and self.of[0] is self.of[1]):
            _note("The script chooses by a size here, once, so the choice won't follow when the size is changed. b.when keeps it following, and b.min and b.max do for the smaller or bigger of two.")
        return bool(self.now)


def sin(a): return _sum_of("sin", a)
def cos(a): return _sum_of("cos", a)
def tan(a): return _sum_of("tan", a)
def asin(x): return _sum_of("asin", x)
def acos(x): return _sum_of("acos", x)
def atan(x): return _sum_of("atan", x)
def atan2(y, x): return _sum_of("atan2", y, x)
def sqrt(x): return _sum_of("sqrt", x)
def exp(x): return _sum_of("exp", x)
def ln(x): return _sum_of("ln", x)
def floor(x): return _sum_of("floor", x)
def ceil(x): return _sum_of("ceil", x)


def min(*x):
    """The smallest, still live."""
    return _sum_of("min", *(x[0] if len(x) == 1 else x))


def max(*x):
    """The biggest, still live."""
    return _sum_of("max", *(x[0] if len(x) == 1 else x))


def when(test, a, b):
    """`a` if the test holds, or else `b`, and it's asked again whenever a size changes."""
    return _sum_of("if", test, a, b) if isinstance(test, Test) else a if test else b


def hypot(*x): return sqrt(_sum(v * v for v in x))


# ---- points and curves ----
class Points(_Made):
    """A list of points that the drawing works out. Put it straight into a list of other points: [(0, 0), curve, (0, 50)]."""
    __slots__ = ()
    __hash__ = object.__hash__

    def __iter__(self): return iter((_Each("each", (self,)),))
    def __getitem__(self, i):
        if not isinstance(i, int):
            raise Wrong("Ask for one point of a curve by its number, such as curve[0].")
        return _Point("at", (self, i))


class _Each(_Made):
    __slots__ = ()


class _Point(_Made):
    """One point of a curve."""
    __slots__ = ()
    def __getitem__(self, k):
        if k not in (0, 1, 2):
            raise IndexError("a point has x, y and perhaps z: 0, 1 and 2")
        return Num("at", (self, k))


class _Func:
    """A function in the drawing, worked out from one of yours."""
    __slots__ = ("args", "body", "free")
    def __init__(self, args, body):
        self.args, self.body, self.free = args, body, _free(body) - set(args)


_busy = []


def _traced(f, *names):
    """What your function does with any number at all, as a formula. None if it can only take plain ones."""
    own = []
    for n in names:
        k, name = 1, f"_{n}"
        while name in _busy or name in own:
            k += 1
            name = f"_{n}{k}"
        own.append(name)
    _busy.extend(own)
    had = len(_notes)
    try:
        return own, f(*(Num("name", (n,), None, frozenset((n,))) for n in own))
    except Wrong:
        raise
    except Exception:  # Whatever's the matter with it, trying it on plain numbers says so better.
        del _notes[had:]
        return own, None
    finally:
        del _busy[len(_busy) - len(own):]


def _step(a, b, n):
    """How far each of n steps goes. It's left as a division, so that the last one lands on the end."""
    w = b - a
    if not isinstance(w, _Made) and not isinstance(n, _Made) and round(w / n, 6) == w / n:
        return w / n
    return Num("/", (w, n), None if _now(w) is None or _now(n) is None else _now(w) / _now(n))


def _whole(n, what, least=1):
    v = _now(n)
    if not _is_num(n) or (v is not None and (v != int(v) or v < least)):
        raise Wrong(f"{what} has to be a whole number, {least} or more.")
    return n if isinstance(n, _Made) else int(n)


def _pts(points, dims=None, least=2, what="A line"):
    """Checks a list of points, and rounds it off when it's written."""
    if isinstance(points, Points):
        return points
    if not isinstance(points, (list, tuple)) and hasattr(points, "tolist"):
        points = points.tolist()
    out = []
    for p in points:
        if isinstance(p, Points):
            p = _Each("each", (p,))
        if isinstance(p, (_Each, _Point)):
            out.append(p)
            continue
        q = [p] if _is_num(p) or isinstance(p, str) else list(p)
        if len(q) not in ((dims,) if dims else (2, 3)) or not all(map(_is_num, q)):
            raise Wrong(f"{what} needs points of {dims or '2 or 3'} numbers each, and one of them is {_shown(p)}.")
        for v in map(_now, q):
            if v is not None and not math.isfinite(v):
                raise Wrong(f"{what} has a point that isn't anywhere: {_shown(p)}.")
        out.append(q)
    if len(out) < least and not any(isinstance(p, _Each) for p in out):
        raise Wrong(f"{what} needs {least} points or more, and this has {len(out)}.")
    return out


def curve(f, start=0, stop=1, n=32):
    """Points along a curve: f(t) gives (x, y) or (x, y, z), and t runs from start to stop in n steps."""
    n = _whole(n, "n, how many steps a curve has,")
    (t,), p = _traced(f, "t")
    if isinstance(p, (list, tuple)) and len(p) in (2, 3) and all(map(_is_num, p)):
        return Points("for", (t, start, _step(start, stop, n), stop, list(p)), free=(_free([p, start, stop, n]) - {t}))
    k = int(n)
    return Points("list", (_pts([f(start + (stop - start) * i / k) for i in range(k + 1)], None, 2, "This curve"),))


def through(points, n=8, closed=False):
    """A smooth curve through every point (Catmull-Rom), n steps from each to the next, as points. Flat or in space."""
    return Points("lib", ("_through", _pts(points, None, 3, "A smooth curve"), _whole(n, "n"), bool(closed)))


def near(points, n=8, closed=False):
    """A smoother curve that's pulled towards the points without touching them (a cubic B-spline). An open one does start and stop on its end points."""
    return Points("lib", ("_near", _pts(points, None, 3, "A smooth curve"), _whole(n, "n"), bool(closed)))


# ---- shapes ----
_COLOURS = "red green blue yellow orange white black gray grey silver brown pink purple tan beige gold cyan navy maroon".split()


def _shown(x):
    t = repr(x)
    return t if len(t) < 60 else t[:57] + "..."


def _vec(x, y, z, rest=0):
    v = list(x) if isinstance(x, (list, tuple)) else [x, y, z]
    v += [rest] * (3 - len(v))
    if len(v) != 3 or not all(map(_is_num, v)):
        raise Wrong(f"This needs three numbers, one each for x, y and z, not {_shown(v)}.")
    return v


def _over(what, **sizes):
    for k, v in sizes.items():
        if not _is_num(v):
            raise Wrong(f"{what} needs a number for {k}, not {_shown(v)}.")
        if _now(v) is not None and not _now(v) > 0:
            raise Wrong(f"{what} has to have some size, and {k} is {_num(_now(v))} now.")


class Shape:
    """A flat outline or a solid. Nothing changes it: each of these gives you a new one."""
    __slots__ = ("op", "args", "named", "of", "flat", "step", "at", "free")

    def __init__(self, op, args=(), named=None, of=(), flat=False, step=False):
        self.op, self.args, self.of, self.flat, self.step, self.at = op, list(args), tuple(of), flat, step, _where()
        self.named = {k: v for k, v in (named or {}).items() if v is not None}
        free = _free(self.args) | _free(self.named) | _free(self.of)
        self.free = free - {self.args[0]} if op == "for" else free

    def __repr__(self): return f"<a {'flat shape' if self.flat else 'solid'}: {self.op or 'several shapes'}>"

    # -- moving it --
    def _wrap(self, op, *args, **named): return Shape(op, args, named, (self,), self.flat)

    def translate(self, x=0, y=0, z=0):
        """Moves it."""
        return self._wrap("translate", _vec(x, y, z))

    move = translate

    def rotate(self, x=0, y=0, z=0, axis=None):
        """Turns it round x, then y, then z, in degrees. Or rotate(30, axis=(1, 1, 0)) round a line of your own. Either way round 0, 0, 0."""
        return self._wrap("rotate", x, _vec(axis, 0, 0)) if axis is not None else self._wrap("rotate", _vec(x, y, z))

    def scale(self, x=1, y=None, z=None):
        """Makes it bigger or smaller: one number for all of it, or one each for x, y and z."""
        return self._wrap("scale", _vec(x, x if y is None else y, (1 if y is not None else x) if z is None else z, 1))

    def mirror(self, x=1, y=0, z=0):
        """The other hand of it. mirror(1, 0, 0) swaps left and right."""
        return self._wrap("mirror", _vec(x, y, z))

    # -- putting it with others --
    def _kids(self): return self.of if self.op == "" and not any(k.step for k in self.of) else (self,)

    def _with(self, o, op):
        if not isinstance(o, Shape):
            raise Wrong(f"A shape goes together with another shape, not with {_shown(o)}.")
        if o.flat != self.flat:
            raise Wrong("One of these is flat and the other is solid. Give the flat one a thickness first, with .extrude(h).")
        if op == "":
            return Shape("", (), None, (self.of if self.op == "" else (self,)) + o._kids(), self.flat)
        return Shape(op, (), None, (self.of if self.op == op else (self,)) + (o._kids() if op == "difference" else (o,)), self.flat)

    def __add__(self, o): return self._with(o, "")
    def __radd__(self, o): return self if isinstance(o, int) and o == 0 else NotImplemented
    def __or__(self, o): return self._with(o, "")
    def __sub__(self, o): return self._with(o, "difference")
    def __and__(self, o): return self._with(o, "intersection")

    # -- copies --
    def row(self, n, step, center=False):
        """n of them, each `step` further on: a number goes along x, or give (x, y, z)."""
        return self._wrap("row", _whole(n, "How many", 0), step if _is_num(step) else _vec(step, 0, 0), center=center or None)

    def ring(self, n, r=0, angle=None, start=None, turn=True):
        """n of them round the z line, r out from it. turn=False keeps them all facing the same way."""
        return self._wrap("ring", _whole(n, "How many", 0), r, angle=angle, start=start, turn=None if turn else False)

    def grid(self, nx, ny, dx, dy, center=False):
        """nx by ny of them, dx and dy apart."""
        return self._wrap("grid", [nx, ny], [dx, dy], center=center or None)

    def mirrored(self, x=1, y=0, z=0):
        """It and its other hand, both."""
        return self._wrap("mirrored", _vec(x, y, z))

    # -- working on it, one step after another --
    def _then(self, op, args, named=None, of=()):
        return Shape("", (), None, (self.of if self.op == "" else (self,)) + (Shape(op, args, named, of, self.flat, True),), self.flat)

    def _edges(self, op, r, edges):
        _over(f"A {op}", size=r)
        return self._then(op, [r] if self.flat else [r, edges])

    def fillet(self, r, edges="all"):
        """Rounds edges off. Name them: "top", "bottom front", "upright", "holes", "inside", "outside", "all". With several, put commas between: "top, upright"."""
        return self._edges("fillet", r, edges)

    def chamfer(self, c, edges="all"):
        """Cuts edges off at a slant, named the same way."""
        return self._edges("chamfer", c, edges)

    def shell(self, wall, open="top"):
        """Hollows it out and leaves a wall this thick. `open` is the side with no wall, or None for a hollow with no way in."""
        _over("A shell", wall=wall)
        return self._then("shell", [wall], {} if self.flat else {"open": open or "none"})

    def hole(self, d, at=(0, 0), side="top", deep=None, head=None, **more):
        """A round hole, from any side: "top", "bottom", "front", "back", "left", "right". `at` is one place or a list of them: [x, y] on top, [x, z] on the front, [y, z] on a side. Without `deep` it goes right through. d can be "M4", and head="flat" sinks the screw's head."""
        if not isinstance(d, str):
            _over("A hole", d=d)
        places = at if isinstance(at, Points) else [list(p) for p in at] if at and not _is_num(at[0]) else list(at)
        return self._then("hole", [d, places], {**({} if self.flat else {"from": side, "depth": deep, "head": head}), **more})

    def cut(self, shape, deep=None, side="top"):
        """Takes a shape out of it. A flat one goes in from `side`, as deep as you say or right through. A solid one is taken away where it is."""
        if self.flat or not shape.flat:
            return self - shape
        return self._then("cut", [deep, side] if deep is not None else [], None if deep is not None else {"from": side}, (shape,))

    def boss(self, shape, h, side="top"):
        """Builds a flat shape up on a side, h high."""
        if not shape.flat:
            raise Wrong("boss() takes a flat shape. Join a solid one on with +.")
        _over("A boss", h=h)
        return self._then("extrude", [h, side], None, (shape,))

    # -- flat to solid --
    def _flat(self, what):
        if not self.flat:
            raise Wrong(f"{what} takes a flat shape, and this is solid already.")

    def extrude(self, h, twist=None, scale=None, draft=None, center=False):
        """Gives a flat shape a thickness, up from z = 0. It can twist (degrees) and grow or shrink (scale) on the way, or have sides that lean in by `draft` degrees."""
        self._flat("extrude()")
        _over("Something flat", h=h)
        return Shape("linear_extrude", [], {"height": h, "twist": twist, "scale": scale, "draft": draft, "center": center or None}, (self,))

    def revolve(self, angle=360):
        """Turns a flat shape round the z line, as a lathe does. Draw it at x of nought or more: x is how far out, and y becomes how high."""
        self._flat("revolve()")
        return Shape("rotate_extrude", [], {} if _still(angle, 360) else {"angle": angle}, (self,))

    def offset(self, r):
        """Makes a flat shape bigger all round by r, or smaller if r is less than nought."""
        self._flat("offset()")
        return self._wrap("offset", r)


def _round(what, d, r):
    if (d is None) == (r is None):
        raise Wrong(f"Say how big the {what} is: d for right across it, or r for half of that.")
    _over(f"A {what}", **({"d": d} if r is None else {"r": r}))
    return 2 * r if d is None else d


def box(x, y, z, center=None):
    """A block: x wide, y deep, z high."""
    _over("A box", x=x, y=y, z=z)
    return Shape("_box", [x, y, z]) if center is None else Shape("cube", [[x, y, z]], {"center": True} if center else None)


def cylinder(h, *, d=None, r=None, center=None, sides=None):
    """An upright round bar, h high. Few enough sides (3 to 23) make it a prism."""
    _over("A cylinder", h=h)
    return Shape("cylinder", [], {"h": h, "d": _round("cylinder", d, r), "center": center or None, "$fn": sides})


def cone(h, *, bottom, top, center=None, sides=None):
    """Like a cylinder, but `bottom` across at the bottom and `top` across at the top."""
    _over("A cone", h=h)
    return Shape("cylinder", [], {"h": h, "d1": bottom, "d2": top, "center": center or None, "$fn": sides})


def sphere(*, d=None, r=None):
    """A ball, with its middle at 0, 0, 0."""
    return Shape("sphere", [], {"d": _round("ball", d, r)})


def circle(*, d=None, r=None, sides=None):
    """Flat and round. circle(d=20, sides=6) is a hexagon."""
    return Shape("circle", [], {"d": _round("circle", d, r), "$fn": sides}, flat=True)


def rect(x, y, center=True):
    """A flat rectangle."""
    _over("A rectangle", x=x, y=y)
    return Shape("square", [[x, y]], {"center": True} if center else None, flat=True)


def polygon(points):
    """A flat shape with straight sides, from corner to corner. A curve can go in the list too."""
    return Shape("polygon", [_pts(points, 2, 3, "An outline")], flat=True)


def smooth(points, n=8):
    """A flat shape with a smooth outline that goes through every point."""
    return polygon(through(_pts(points, 2, 3, "An outline"), n, True))


def spline(points, n=8):
    """A flat shape with a smoother outline, pulled towards the points without touching them."""
    return polygon(near(_pts(points, 2, 3, "An outline"), n, True))


def slot(l, d):
    """A flat round-ended slot, l long and d wide."""
    return Shape("slot", [l, d], flat=True)


def text(words, size=10, halign=None, valign=None):
    """Flat letters."""
    return Shape("text", [str(words)], {"size": size, "halign": halign, "valign": valign}, flat=True)


def aerofoil(code="0012", chord=100, n=24, edge=0, thick=None, camber=None, at=None):
    """A wing's section, from its four NACA numbers: "2412" bends up by 2% of the chord, most at 40% of the way back, and is 12% thick. The nose is at 0, 0 and the tail at x = chord. `thick`, `camber` and `at` (as shares, 0.12 for 12%) take the place of the numbers and can be live. `edge` is how thick the tail is, in mm, for something that has to be made."""
    if not re.fullmatch(r"\d{4}", str(code)):
        raise Wrong(f"An aerofoil goes by four numbers, such as \"2412\", not {_shown(code)}.")
    m, p, t = int(str(code)[0]) / 100, int(str(code)[1]) / 10, int(str(code)[2:]) / 100
    m, p, t = m if camber is None else camber, (p or .4) if at is None else at, t if thick is None else thick
    _over("An aerofoil", chord=chord, thick=t)
    return Shape("polygon", [Points("lib", ("_naca", chord, m, p, t, _whole(n, "n", 4), edge))], flat=True)


def union(*shapes): return _sum(_all(shapes))
def intersection(*shapes): return _fold(shapes, "intersection")
def difference(first, *rest): return _fold((first, *_all(rest)), "difference")


def hull(*shapes):
    """What a tight wrapping round all of them would hold."""
    l = _all(shapes)
    return Shape("hull", of=l, flat=l[0].flat)


def _all(shapes):
    l = list(shapes[0]) if len(shapes) == 1 and not isinstance(shapes[0], Shape) else list(shapes)
    if not l or not all(isinstance(s, Shape) for s in l):
        raise Wrong("This needs shapes to work on.")
    return l


def _fold(shapes, op):
    l = _all(shapes)
    for s in l[1:]:
        l[0] = l[0]._with(s, op)
    return l[0]


# ---- surfaces ----
def loft(outlines, heights, smooth=False):
    """One skin from flat outline to flat outline, each lying at its own height. smooth=True rounds the way between them."""
    l = _outlines(outlines)
    if len(heights) != len(l):
        raise Wrong(f"There are {len(l)} outlines and {len(heights)} heights. Each outline needs one.")
    return Shape("loft", [list(heights)], {"smooth": smooth or None}, l)


def skin(sections, n=24, smooth=True):
    """A skin over sections that stand anywhere in space. Give a list of flat outlines, each turned and moved into its place with .rotate and .translate. Or give a function: f(t) gives the section at t, from 0 at one end to 1 at the other, in n steps. Outlines with as many points as each other are joined point to point."""
    if not callable(sections):
        l = _outlines(sections)
        return Shape("loft", [], {"match": True, "smooth": (smooth and len(l) > 2) or None}, l)
    n = _whole(n, "n, how many steps a skin has,", 2)
    (t,), s = _traced(sections, "t")
    if isinstance(s, Shape):
        _outlines([s, s])
        return Shape("loft", [], {"match": True}, (Shape("for", [t, 0, _step(0, 1, n), 1], None, (s,), True),))
    k = int(n)
    return Shape("loft", [], {"match": True}, _outlines([sections(i / k) for i in range(k + 1)]))


def _outlines(l):
    l = list(l)
    if len(l) < 2:
        raise Wrong("A skin needs two outlines or more.")
    if not all(isinstance(s, Shape) and s.flat for s in l):
        raise Wrong("A skin goes over flat outlines, such as b.circle, b.smooth or b.aerofoil. One of these isn't flat.")
    return l


def surface(f, x=(0, 100), y=(0, 100), thick=None, floor=None, nx=24, ny=24):
    """A surface whose height at each place is z = f(x, y). Say `thick` for a sheet that thick, measured straight down, or `floor` to fill it in down to that height."""
    if (thick is None) == (floor is None):
        raise Wrong("Say either thick, for a sheet, or floor, to fill it in down to that height.")
    if thick is not None:
        _over("A surface", thick=thick)
    nx, ny, (x0, x1), (y0, y1) = _whole(nx, "nx", 2), _whole(ny, "ny", 2), x, y
    dx, dy = _step(x0, x1, nx), _step(y0, y1, ny)
    (X, Y), z = _traced(f, "x", "y")
    X, Y = (Num("name", (v,), None, frozenset((v,))) for v in (X, Y))
    if _is_num(z):
        go, rows, back = _Func([X.of[0], Y.of[0]], z), (Y, y0, dy, y1), (x1, -dx, x0)
        high, across, along, out = (lambda: Num("apply", (go, X, Y))), X, Y, (x0, dx, x1)
    else:
        kx, ky = int(nx), int(ny)
        at = lambda a, b, i, k: a + (b - a) * i / k
        table = Points("list", ([[f(at(x0, x1, i, kx), at(y0, y1, j, ky)) for i in range(kx + 1)] for j in range(ky + 1)],))
        for v in (v for row in table.of[0] for v in row):
            if not _is_num(v) or (_now(v) is not None and not math.isfinite(_now(v))):
                raise Wrong(f"The surface's height has to be a number everywhere, and in one place it's {_shown(v)}.")
        rows, out, back = (Y, 0, 1, ky), (0, 1, kx), (kx, -1, 0)
        high, across, along = (lambda: Num("at", (_Point("at", (table, Y)), X))), x0 + X * dx, y0 + Y * dy
    v = X.of[0]
    run = lambda way, top: _Each("for", (v, *way, [across, top]), free=_free([across, top, list(way)]) - {v})
    under = [run(back, high() - thick)] if thick is not None else [[x1, floor], [x0, floor]]
    strip = Shape("polygon", [[run(out, high()), *under]], flat=True).rotate(90).translate(0, along, 0)
    return Shape("loft", [], {"match": True}, (Shape("for", [rows[0].of[0], *rows[1:]], None, (strip,), True),))


def sweep(outline, path, smooth=False, closed=False, bend=None):
    """A flat outline taken along a line of points in space. Corners are mitred, or rounded by `bend`. smooth=True takes it through the points in a curve."""
    if not outline.flat:
        raise Wrong("sweep() takes a flat outline.")
    return Shape("sweep", [_pts(path, 3, 2, "A path")], {"smooth": smooth or None, "closed": closed or None, "bend": bend}, (outline,))


def tube(path, d, wall=None, smooth=True, closed=False, bend=None):
    """A round rod along a line of points in space, or a pipe if you say how thick its wall is."""
    _over("A tube", d=d)
    if wall is not None:
        return sweep(circle(d=d) - circle(d=d - 2 * wall), path, smooth, closed, bend)
    return Shape("sweep", [_pts(path, 3, 2, "A path")], {"d": d, "smooth": smooth or None, "closed": closed or None, "bend": bend})


def polyhedron(points, faces):
    """A solid made of flat faces, each a list of the numbers of its corners, going round it. The faces have to close it completely."""
    p, f = _pts(points, 3, 4, "A solid"), [[int(i) for i in q] for q in faces]
    edges = collections.Counter((a, b) for q in f for a, b in zip(q, q[1:] + q[:1]))
    if any(i < 0 or i >= len(p) for q in f for i in q):
        raise Wrong(f"A face names a corner that isn't there. The corners go from 0 to {len(p) - 1}.")
    for (a, b), k in edges.items():
        if k != 1 or (b, a) not in edges:
            raise Wrong(f"These faces don't close. The edge from corner {a} to corner {b} {'has two faces going round it the same way' if k > 1 else 'has only one face on it'}.")
    at = [[_now(v) for v in q] for q in p]
    if all(v is not None for q in at for v in q):
        full = _sum(at[q[0]][0] * (at[q[i]][1] * at[q[i + 1]][2] - at[q[i]][2] * at[q[i + 1]][1]) - at[q[0]][1] * (at[q[i]][0] * at[q[i + 1]][2] - at[q[i]][2] * at[q[i + 1]][0])
                    + at[q[0]][2] * (at[q[i]][0] * at[q[i + 1]][1] - at[q[i]][1] * at[q[i + 1]][0]) for q in f for i in range(1, len(q) - 1))
        if full > 0:  # The drawing goes round each face clockwise, as somebody outside sees it.
            f = [q[::-1] for q in f]
    return Shape("polyhedron", [p, f])


# ---- writing the drawing ----
#: What a drawing brings with it when it uses one of these. Each is one line.
_LIB = {
    "_box": "module _box(x, y, z) translate([0, 0, z/2]) cube([x, y, z], center = true);",
    "_through": "function _through(p, n, c) = let(m = len(p)) [for (i = [0 : c ? m - 1 : m - 2]) for (j = [0 : n - 1]) let(t = j/n, a = p[c ? (i + m - 1) % m : i], b = p[i], d = p[(i + 1) % m], e = p[(i + 2) % m], A = c || i > 0 ? p[(i + m - 1) % m] : 2*b - d, E = c || i < m - 2 ? e : 2*d - b) b + ((d - A)*t + (2*A - 5*b + 4*d - E)*t^2 + (3*b - A - 3*d + E)*t^3)/2, if (!c) p[m - 1]];",
    "_near": "function _near(p, n, c) = let(m = len(p)) [for (i = [0 : c ? m - 1 : m - 2]) for (j = [0 : n - 1]) let(t = j/n, b = p[i], d = p[(i + 1) % m], a = c || i > 0 ? p[(i + m - 1) % m] : 2*b - d, e = c || i < m - 2 ? p[(i + 2) % m] : 2*d - b) ((1 - t)^3*a + (3*t^3 - 6*t^2 + 4)*b + (3*t^2 + 3*t + 1 - 3*t^3)*d + t^3*e)/6, if (!c) p[m - 1]];",
    "_naca": "function _naca(c, m, p, t, n, e) = [for (k = [0 : e > 0 ? 2*n : 2*n - 1]) let(x = (1 + cos(180*k/n))/2, y = (k < n ? 1 : -1)*(5*t*(0.2969*sqrt(x) - 0.126*x - 0.3516*x^2 + 0.2843*x^3 - 0.1036*x^4) + e*x/c/2), q = x < p ? p : 1 - p, z = m/q^2*(x < p ? 2*p*x - x^2 : 1 - 2*p + 2*p*x - x^2), g = atan(2*m/q^2*(p - x))) c*[x - y*sin(g), z + y*cos(g)]];",
}
_BIND = {"||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, ">": 4, "<=": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6, "^": 8}


def _num(v, places=None):
    """As short as it can be written without losing anything that matters."""
    if isinstance(v, bool):
        return "true" if v else "false"
    if not math.isfinite(v):
        raise Wrong("A sum came out as no number at all.")
    if v == int(v):
        return str(int(v))
    t = format(v, f".{places if places is not None else _max(1, 7 - math.floor(math.log10(_abs(v))))}f").rstrip("0").rstrip(".")
    return "0" if t in ("-0", "") else t


def _quoted(t): return '"' + re.sub(r"\s+", " ", str(t)).replace("\\", "\\\\").replace('"', '\\"') + '"'


class _Scope:
    def __init__(self, names=()):
        self.names, self.lets, self.had = frozenset(names), [], {}


class _Writer:
    """Turns the shapes into a drawing. Whatever is used more than once gets a name and is written once."""

    def __init__(self, design, places):
        self.places, self.refs, self.scopes, self.lib, self.funcs, self.mods, self.count, self.d = places, {}, [_Scope()], [], {}, {}, 0, design
        self.used = set()
        for _, x, _, _ in design._lets:
            self.look(x)
        for x in [v for h in design._holds for v in h[0]] + design._items:
            self.look(x)

    def look(self, x):
        """Counts how often each thing is used."""
        if isinstance(x, (list, tuple)):
            for v in x:
                self.look(v)
        elif isinstance(x, dict):
            self.look(list(x.values()))
        elif isinstance(x, (_Made, Shape, _Func)):
            n = self.refs[id(x)] = self.refs.get(id(x), 0) + 1
            if n == 1:
                self.look([x.body] if isinstance(x, _Func) else [x.args, x.named, x.of] if isinstance(x, Shape) else x.of)

    def fresh(self, k=""):
        self.count += 1
        return f"_{k}{self.count}"

    # -- numbers --
    def say(self, x, deep=False):
        """A value, as the drawing writes it. Inside lists of points numbers are rounded off to `places`."""
        if isinstance(x, _Made):
            return self.sum(x)[0]
        if isinstance(x, str):
            return _quoted(x)
        if isinstance(x, dict):
            return ", ".join(f"{k} = {self.say(v)}" for k, v in x.items())
        if isinstance(x, (list, tuple)):
            many = len(x) > 4 or any(isinstance(v, (list, tuple)) for v in x)
            return "[" + ("," if many or deep else ", ").join(self.say(v, deep or many) for v in x) + "]"
        return _num(x if isinstance(x, bool) else _plain(x), self.places if deep else None)

    def sum(self, x):
        """A formula, and how tightly it holds together: 9 is one word, and less needs brackets round it sooner."""
        for s in reversed(self.scopes):
            if id(x) in s.had:
                return s.had[id(x)]
        t = self.raw(x)
        often = self.refs.get(id(x), 0) > 1 and len(t[0]) > 12 or len(self.scopes) > 1 and not x.free and isinstance(x, Points)  # A table inside a loop would be read afresh each time round.
        if often and x.op != "name" and not isinstance(x, (_Each, _Point)):
            home = next((s for s in reversed(self.scopes[1:]) if s.names & x.free), self.scopes[0])
            name = self.fresh()
            home.lets.append((name, t[0], "", None))
            t = home.had[id(x)] = (name, 9)
        return t

    def held(self, x, least):
        if not isinstance(x, _Made):
            t = self.say(x)
            return f"({t})" if t.startswith("-") else t
        t, k = self.sum(x)
        return t if k >= least else f"({t})"

    def raw(self, x):
        op, of = x.op, x.of
        if op == "name":
            self.used.add(of[0])
            return of[0], 9
        if op == "neg":
            return "-" + self.held(of[0], 8), 7
        if op == "!":
            return "!" + self.held(of[0], 9), 7
        if op in _BIND:
            k, gap = _BIND[op], " " if _BIND[op] < 6 else ""
            return f"{self.held(of[0], 9) if op == '^' else self.say(of[0]) if not isinstance(of[0], _Made) else self.held(of[0], k)}{gap}{op}{gap}{self.held(of[1], 9 if op == '^' else k if op in '+*' and getattr(of[1], 'op', '') != '%' else k + 1)}", k
        if op == "if":
            return f"({self.held(of[0], 1)} ? {self.say(of[1])} : {self.say(of[2])})", 9
        if op == "at":
            return f"{self.held(of[0], 9)}[{self.say(of[1])}]", 9
        if op == "each":
            return f"each {self.held(of[0], 9)}", 9
        if op == "list":
            return self.say(of[0], True), 9
        if op == "lib":
            self.uses(of[0])
            return f"{of[0]}({', '.join(self.say(v) for v in of[1:])})", 9
        if op == "apply":
            return f"{self.func(of[0])}({', '.join(self.say(v) for v in of[1:])})", 9
        if op == "for":
            head = self.over(of)
            body, lets = self.inside([of[0]], lambda: self.say(of[-1]))
            t = f"{head} {lets}{body}"
            return (t if isinstance(x, _Each) else f"[{t}]"), 9
        return f"{op}({', '.join(self.say(v) for v in of)})", 9

    def over(self, of):
        name, a, by, b = of[:4]
        return f"for ({name} = [{self.say(a)} : {self.say(by)} : {self.say(b)}])" if not _still(by, 1) else f"for ({name} = [{self.say(a)} : {self.say(b)}])"

    def inside(self, names, write):
        """Writes something inside a loop, and the names it gave to what it used twice in there."""
        self.scopes.append(_Scope(names))
        t = write()
        lets = self.scopes.pop().lets
        return t, f"let({', '.join(f'{k} = {v}' for k, v, _, _ in lets)}) " if lets else ""

    def func(self, f):
        if id(f) not in self.funcs:
            name = self.fresh("f")
            body, lets = self.inside(f.args, lambda: self.say(f.body))
            self.funcs[id(f)] = name, f"function {name}({', '.join(f.args)}) = {lets}{body};"
        return self.funcs[id(f)][0]

    def uses(self, name):
        if name not in self.lib:
            self.lib.append(name)

    # -- shapes --
    def shape(self, s):
        """A shape, as lines, each with the line of the script it came from."""
        if id(s) in self.mods:
            return [(f"{self.mods[id(s)][0]}();", s.at)]
        head, op = "", s.op
        if op == "for":
            head = self.over(s.args)
            kids, lets = self.inside([s.args[0]], lambda: [self.shape(k) for k in s.of])
            head += f" {lets.strip()}" if lets else ""
        else:
            if op in _LIB:
                self.uses(op)
            if op:
                head = f"{op}({', '.join([self.say(a) for a in s.args] + ([self.say(s.named)] if s.named else []))})"
            kids = [self.shape(k) for k in s.of]
        out = self.lay(head, kids, s.at)
        if self.refs.get(id(s), 0) > 1 and not s.free and not s.step and _sum(len(t) for t, _ in out) > 60:
            name = self.fresh("s")
            self.mods[id(s)] = name, [(f"module {name}() {out[0][0]}", out[0][1]), *out[1:]]
            return [(f"{name}();", s.at)]
        return out

    def lay(self, head, kids, at):
        """Puts a head and what goes inside it on one line if it's short, or on several."""
        if not kids:
            return [(head + ";", at)]
        if len(kids) == 1 and head:
            (first, _), *rest = kids[0]
            return [(f"{head} {first}", at), *rest] if len(head) + len(first) < 150 or first[0] == "{" else [(head, at), *((f"  {t}", k) for t, k in kids[0])]
        flat, head = [x for k in kids for x in k], f"{head} " if head else ""
        if len(flat) == len(kids) and _sum(len(t) + 1 for t, _ in flat) + len(head) < 120:
            return [(f"{head}{{ {' '.join(t for t, _ in flat)} }}", at)]
        return [(f"{head}{{", at), *((f"  {t}", k) for t, k in flat), ("}", at)]

    def write(self):
        d, tail = self.d, []
        top = [(f"// {d._title()}", d._at)]  # A drawing that starts with a remark is taken whole, whatever comes after it.
        if d.place:
            top.append((f"place({_quoted(d.place)});", d._at))
        for name, v, says, span, at in d._sizes:
            top.append((f"{name} = {_num(v)};  // {says}{span}", at))
        for name, x, says, at in d._lets:
            t = self.say(x)
            self.scopes[0].lets.append((name, t, says, at))
        for (kg, on), what, at in d._holds:
            tail.append((f"holds({self.say(kg)}, {_quoted(what)}{f', {_quoted(on)}' if on else ''});", at))
        for s in d._items:
            tail += self.shape(s)
        lets = [(f"{k} = {v};{f'  // {says}' if says else ''}", at or d._at) for k, v, says, at in self.scopes[0].lets]
        funcs = [(_LIB[k], d._at) for k in self.lib] + [(t, d._at) for _, t in self.funcs.values()]
        return top + lets + funcs + [x for _, l in self.mods.values() for x in l] + tail


# ---- a design ----
Problem = collections.namedtuple("Problem", "says line code move")
Problem.__doc__ = "One thing that's wrong: what, the line of the script it came from, what that line says, and the (x, y, z) move that would cure it, if there is one."
Problem.__str__ = lambda p: f"{p.line[0].upper()}{p.line[1:]}: {p.says}{f' Moving it by {_shown(tuple(p.move))} would cure it.' if p.move else ''}{chr(10) + '    ' + p.code if p.code else ''}" if p.line else p.says
_KEPT = {"true", "false", "undef", "PI", "let", "for", "each", "if", "else", "module", "function", "include", "use"}


class Part:
    """A part of the design. `name` is what it's called."""
    def __init__(self, name): self.name = name


class Design:
    """One design. `name` is short, and `words` is what the person asked for, word for word. `place` is where it's used: desk, floor, wall, hung, hand, body, outside or water.

    The same name and words again go on with the same design, so running the script again changes it and doesn't make another. new=True always starts a new one."""

    def __init__(self, name, words, place=None, thing=None, works=None, who=None, for_baby=False, new=False):
        if not str(name).strip() or not str(words).strip():
            raise Wrong("A design needs a name, and what the person asked for.")
        self.name, self.words, self.place, self.thing, self.works, self.who, self.for_baby, self.new = re.sub(r"\s+", " ", str(name)).strip()[:80], str(words).strip()[:1000], place, str(thing or name).strip()[:80], works, who, for_baby, new
        self.id, self._sizes, self._lets, self._holds, self._items, self._at, self._map, self._built = None, [], [], [], [], _where(), [], None
        self._into = [self._items]

    def _name(self, name):
        n = re.sub(r"[^A-Za-z0-9]+", "_", str(name).strip()).strip("_")
        n = f"n{n}" if n[:1].isdigit() else n
        if not n or n in _KEPT:
            raise Wrong(f"{_shown(name)} can't be the name of a size. Use a plain word, such as \"width\".")
        if any(n == x[0] for x in self._sizes + self._lets):
            raise Wrong(f"There's a size called {n} already.")
        return n

    def size(self, name, value, says="", low=None, high=None, step=None):
        """A size somebody may want to change. Gives back a live number. `low` and `high` are the least and the most it may be, and a search stays between them."""
        n, says = self._name(name), re.sub(r"\s+", " ", str(says)).strip().rstrip(".")[:120]
        if not _is_num(value) or isinstance(value, _Made):
            raise Wrong(f"The size {n} needs a plain number to start from. For one that's worked out from other sizes, use d.let().")
        if (low is None) != (high is None):
            raise Wrong(f"Give the size {n} both a low and a high, or neither.")
        if low is not None and not low < high:
            raise Wrong(f"The low of {n} has to be less than its high.")
        if low is not None and not low <= value <= high:
            raise Wrong(f"The size {n} starts at {_num(value)}, which isn't between {_num(low)} and {_num(high)}.")
        value = _plain(value)
        span = "" if low is None else f" [{_num(_plain(low))}:{f'{_num(_plain(step))}:' if step else ''}{_num(_plain(high))}]"
        self._sizes.append((n, value, says or n.replace("_", " "), span, _where()))
        if len(self._sizes) == DIALS + 1:
            _note(f"Only the first {DIALS} sizes can be turned on the page or searched. This one and any after it stay as they are.")
        return Num("name", (n,), value, frozenset())

    def let(self, name, value, says=""):
        """Gives something you've worked out a name of its own in the drawing, so that it's easier to read there."""
        if not isinstance(value, _Made):
            return value
        n = self._name(name)
        self._lets.append((n, value, re.sub(r"\s+", " ", str(says)).strip()[:120], _where()))
        return Num("name", (n,), value.now, frozenset())

    def part(self, name, material, solid, colour=None, does=None, color=None):
        """A real part that somebody makes or buys. Several shapes that don't touch each other count as several of the same part. The material is a plain word: "pine", "plywood", "steel", "printed plastic", "glass", "bought" for something that's bought ready made. The colour is "#rrggbb" or a simple name."""
        if not isinstance(solid, Shape):
            raise Wrong(f"The part {_shown(name)} needs a shape, not {_shown(solid)}.")
        if solid.flat:
            raise Wrong(f"The part {_shown(name)} is flat. Give it a thickness first, with .extrude(h).")
        if solid.free:
            raise Wrong("Parts can't be made inside a function that draws a curve. Make the shape there, and the part outside it.")
        c = colour or color
        if c is not None and not re.fullmatch(r"#(?:[0-9a-fA-F]{3}){1,2}", str(c)) and str(c).lower() not in _COLOURS:
            raise Wrong(f"{_shown(c)} isn't a colour the Bench knows. Use \"#rrggbb\", or one of {', '.join(_COLOURS)}.")
        self._into[-1].append(Shape("piece", [str(name), str(material), *([str(c)] if c else [])], {"does": does}, (solid,)))
        return Part(str(name))

    def _joint(self, op, args, by): return _Joint(self, op, args, by)

    def hinge(self, at, axis=(-1, 0, 0), by=90):
        """`with d.hinge(at, axis, by):` puts the parts inside it on a hinge at that point, and `by` is how many degrees it opens. Draw them shut. It turns the way the fingers of your right hand curl when your thumb points along the axis, so (-1, 0, 0) lifts a lid that's hinged along its back."""
        return self._joint("opens", [_vec(at, 0, 0), _vec(axis, 0, 0)], by)

    def slide(self, way=(0, -1, 0), by=100):
        """`with d.slide(way, by):` lets the parts inside it slide that way, `by` mm. Draw them shut."""
        return self._joint("slides", [_vec(way, 0, 0)], by)

    def spin(self, at, axis=(0, 0, 1)):
        """`with d.spin(at, axis):` lets the parts inside it spin round a line through that point."""
        return self._joint("turns", [_vec(at, 0, 0), _vec(axis, 0, 0)], None)

    def load(self, kg, what, on=None):
        """Weight that rests, sits or hangs on it, what it is, and the part that takes it. Loads on the same part are added up. The Bench works out with simple sums whether each part with a load is strong and stiff enough, and says so when it can't tell. It doesn't work out whether what holds that part up is."""
        _over("A load", kg=kg)
        self._holds.append(((kg, on.name if isinstance(on, Part) else on), what, _where()))

    def program(self):
        """The drawing this script makes, as text. Nothing is sent anywhere."""
        if not self._items:
            raise Wrong("There's nothing in this design yet. Add a part with d.part().")
        try:
            for places in (4, 3):
                w = _Writer(self, places)
                self._map = w.write()
                self._idle = [(at, n) for n, _, _, _, at in self._sizes if n not in w.used]
                t = "\n".join(x for x, _ in self._map) + "\n"
                if len(t) <= MOST:
                    return t
        except RecursionError:
            raise Wrong("One sum or shape here is built up out of too many steps, each on top of the last. Split it up, or draw it with a loop such as .row, .ring or b.curve.") from None
        by = collections.Counter()
        for x, at in self._map:
            by[at] += len(x) + 1
        most = "\n".join(f"  {_spot(at)}: {n} characters" for at, n in by.most_common(3))
        raise Wrong(f"The drawing is {len(t)} characters long, and the Bench reads {MOST}. What takes most of it:\n{most}\nWrite curves and surfaces as functions made of b.sin, b.sqrt and plain sums, so that the drawing holds the formula and not every point. Or give long lists fewer points.")

    # -- what the Bench makes of it --
    def _line(self, n):
        return self._map[n - 1][1] if isinstance(n, int) and 0 < n <= len(self._map) else None

    def _own(self, says):
        """The Bench counts lines of the drawing. These are the lines of the script."""
        return re.sub(r"\bline (\d+)", lambda m: _spot(at) if (at := self._line(int(m[1]))) else m[0], says)

    def build(self):
        """Sends it to the Bench, which builds it and checks it. What comes back is true if it went together and the part with the load on it isn't too weak for that. Printing it says what's wrong, line by line, and which other checks fail."""
        prog, was = self.program(), self._kept() if self.id is None and not self.new else self._sizes_in(call("draw_design", id=self.id).text) if self.id else None
        args = {"program": prog, "thing": self.thing, "name": self.name, "words": self.words, "works": self.works, "who": self.who, "for_baby": self.for_baby or None, "id": self.id}
        a = call("draw_design", **{k: v for k, v in args.items() if v is not None})
        self.id = a.data.get("id", self.id)
        problems = []
        for f in a.data.get("faults") or []:
            at = self._line(f.get("line"))
            problems.append(Problem(self._own(f["says"]), _spot(at) if at else None, linecache.getline(*at).strip() if at else "", f.get("move")))
        notes = [f"{_spot(at)[0].upper()}{_spot(at)[1:]}: {says}" for at, says in [*_notes, *((at, f"Nothing uses the size {n}, so changing it does nothing.") for at, n in self._idle)]]
        for n, v, *_ in self._sizes:
            if was and n in was and _abs(was[n] - v) > 1e-6 * _max(1, _abs(v)):
                notes.append(f"{n} was {_num(was[n])} in the design, and the script has made it {_num(v)}.")
        self._built = Build(a, problems, notes)
        load = a.data.get("load") or {}  # The heaviest on any one part, with what rests on the same part added up.
        kg, held = load.get("drawing"), load.get("held")
        if self._built.together and kg and held is not None and _abs(held - kg) > 1e-6 * kg:
            if held >= load["most"]:
                notes.append(f"It's held to {_num(held)} kg, not the {_num(kg)} kg in the script: {_num(load['most'])} kg is the most the Bench can work with.")
            else:
                notes.append(f"It's held to {_num(held)} kg, not the {_num(kg)} kg in the script, because that's what the person's words or the page say." + (f" To go by the script: d.call(\"change_design\", set={{\"load\": {_num(kg)}}})" if kg <= load["most"] else ""))
        return self._built

    def _title(self):
        """What the first line of the drawing says: the whole name, on one line."""
        return re.sub(r"[^\w '&.,+-]+|_+", " ", self.name).strip()

    def _kept(self):
        """The design an earlier run made, if there is one."""
        js = lambda t, n=None: str(t).encode("utf-16-le", "surrogatepass")[:n].decode("utf-16-le", "ignore")  # The Bench counts as JavaScript does, where an emoji is two. Half of one is left out.
        same = lambda t: re.sub(r"\s+", " ", js(t)).strip().lower()
        short = js(self.name, 2 * NAME)
        for x in call("list_designs").data.get("designs") or []:
            if same(x.get("name")) == same(short) and same(x.get("says")) == same(self.words):
                try:
                    was = call("draw_design", id=x["id"]).text
                except Refused:  # It's there, but it wasn't drawn.
                    continue
                whole = re.search(r"(?m)^\s*1[:.]?\s+// (.+)$", was)
                if short != self.name and whole and same(whole[1]) != same(self._title()):  # Another long name that begins the same.
                    continue
                self.id = x["id"]
                return self._sizes_in(was)
        return None

    def _sizes_in(self, drawing):
        return {m[1]: float(m[2]) for m in re.finditer(r"(?m)^\s*\d+[:.]?\s+(\w+) = (-?[\d.]+);", drawing)}

    def _ready(self):
        if self._built is None:
            self.build()
        if not self._built.together:
            raise Wrong(f"It doesn't go together yet, so there's nothing to do that with.\n{self._built}")
        return self.id

    def call(self, tool, **args):
        """Any of the Bench's tools, on this design."""
        return call(tool, id=self._ready(), **args)

    def check(self):
        """Every check, and a run in the simulator doing its own job."""
        return self.call("check_design")

    def study(self, study=None):
        """A closer look: stress, shaking, heat, air, wear and more. Leave the name out to run the quick ones and see what the others are called."""
        return self.call("study_design", **({"study": study} if study else {}))

    def simulate(self, **args):
        """Runs it in a simulated place, and says what it did."""
        return self.call("run_in_simulator", **args)

    def fixes(self, measure=None, better=None):
        """What nearby change would put right whatever fails. Or, for something measured such as "kg" and "less", what would better that."""
        return self.call("find_fixes", **{k: v for k, v in (("measure", measure), ("better", better)) if v})

    def look(self, path="design.png", side="corner", open=0, part=None):
        """Saves a picture of it: from "corner", "front", "back", "left", "right", "above" or "below". open=1 pulls the parts away from each other, and `part` goes right up to one."""
        a = self.call("look_at_design", **{"from": side, "open": open, **({"part": part.name if isinstance(part, Part) else part} if part else {})})
        if not a.pictures:
            raise Wrong(f"No picture came back. {a.text}")
        with _open(path, "wb") as f:
            f.write(a.pictures[0])
        return a

    def optimise(self, vary=None, goals=None, keep=None, seconds=20):
        """Builds many versions and gives back the best few that pass every check.

        vary: the sizes that may change: [thick, long], or {"thick": (8, 40)} to say how far. Left out, the Bench picks.
        goals: what should get better: "kg", or {"kg": "less", "price": "less"}, three at most.
        keep: what has to hold: ["wide <= 600", "tall >= 300", "kg ~ 2"]."""
        args = {"seconds": seconds}
        name = lambda x: x.of[0] if isinstance(x, Num) and x.op == "name" else str(x)
        if vary:
            pairs = vary.items() if isinstance(vary, dict) else [(v, None) for v in ([vary] if isinstance(vary, (str, Num)) else vary)]
            args["vary"] = [{"setting": name(k), **({"low": _plain(r[0]), "high": _plain(r[1])} if r else {})} for k, r in pairs]
        if isinstance(goals, str):
            args["measure"] = goals
        elif goals:
            args["goals"] = [{"measure": k, "better": v} for k, v in dict(goals).items()]
        for k in [keep] if isinstance(keep, str) else keep or []:
            m = re.fullmatch(r"\s*(.+?)\s*(<=|>=|==|=|~)\s*(-?[\d.]+)\s*", k)
            if not m:
                raise Wrong(f"{_shown(k)} isn't something to keep to. Write it like \"wide <= 600\".")
            args.setdefault("keep", []).append({"measure": m[1], "is": {"<=": "at most", ">=": "at least"}.get(m[2], "about"), "value": float(m[3])})
        return self.call("improve_design", **args)

    optimize = optimise

    def take(self, version):
        """Makes the design into one of the versions that optimise() or fixes() found: take(found.versions[0]). Put its sizes in the script as well, or the next build() puts them back."""
        change = version.get("change", version) if isinstance(version, dict) else version
        if not isinstance(change, dict):
            raise Wrong("take() wants one of the versions from optimise(), such as found.versions[0].")
        return call("change_design", **{**change, "id": self._ready()})

    def files(self, folder=None):
        """Writes everything needed to build it into a folder, and says where. It makes nothing for a design that fails a check."""
        return self.call("make_files", **({"folder": os.path.abspath(folder)} if folder else {}))


class _Joint:
    def __init__(self, d, op, args, by):
        self.d, self.op, self.args, self.by, self.of = d, op, args, by, []

    def __enter__(self):
        self.d._into.append(self.of)
        return self

    def __exit__(self, kind, *_):
        self.d._into.pop()
        if kind is None:
            if not self.of:
                raise Wrong("Nothing was put on this joint. Make the parts that move inside the `with`.")
            self.d._into[-1].append(Shape(self.op, self.args, {"by": self.by}, self.of))


# ---- talking to the Bench ----
class Answer:
    """What a tool said: `text` in words, `data` as numbers, and `pictures` as PNG files. Printing it prints the words."""

    def __init__(self, result):
        parts = result.get("content") or []
        self.text = "\n".join(p.get("text", "") for p in parts if p.get("type") == "text").strip()
        self.data = result.get("structuredContent") or {}
        self.pictures = [base64.b64decode(p["data"]) for p in parts if p.get("type") == "image"]

    def __str__(self): return self.text

    @property
    def versions(self):
        """The versions a search found, best first."""
        return self.data.get("versions") or self.data.get("fixes") or []

    @property
    def checks(self): return self.data.get("checks") or []

    @property
    def measures(self):
        """What it measures, by name: {"kg": 1.2, ...}."""
        return {m["id"]: m["value"] for m in self.data.get("measures") or []}


class Build(Answer):
    """What came of building it. `together` says whether it went together, `problems` is what's wrong when it didn't, each with its line of the script, and `failing` is the checks it doesn't pass. `ok` is whether it went together and the part with the load on it isn't too weak for that."""

    def __init__(self, a, problems, notes):
        self.text, self.data, self.pictures, self.problems, self.notes = a.text, a.data, a.pictures, problems, notes
        self.together, self.id = "checks" in a.data, a.data.get("id")
        self.failing = [c for c in self.checks if c.get("state") == "stop"]
        self.ok = self.together and not any(str(c.get("id")).startswith("bears") for c in self.failing)

    def __bool__(self): return self.ok

    def __str__(self):
        notes = "".join(f"\n- {n}" for n in self.notes)
        if self.together:
            return f"{self.text}{f'{chr(10) * 2}About the script:{notes}' if notes else ''}"
        return f"It doesn't go together yet. This is what's wrong:\n" + "\n".join(f"- {p}" for p in self.problems) + (f"\nAbout the script:{notes}" if notes else "") + "\nPut that right in the script and run it again."


def _command():
    """How to start the Bench's tools: BENCH_MCP if it's set, or the program beside this file, or the Mac app."""
    here, given = os.path.dirname(os.path.abspath(__file__)), os.environ.get("BENCH_MCP")
    apps = [os.path.join(a, "Bench.app") for a in ("/Applications", os.path.expanduser("~/Applications"))]
    tried = [given] if given else [os.path.join(here, "bench-mcp.mjs"), os.path.join(here, "..", "dist-mcp", "bench-mcp.mjs"), *apps]
    for path in tried:
        if not os.path.exists(path):
            continue
        if path.rstrip("/").endswith(".app"):
            path = os.path.join(path, "Contents", "MacOS", "Bench")
        if path.endswith((".mjs", ".js")):
            node = shutil.which("node")
            if not node:
                raise Wrong("The Bench's tools need Node 22 or newer, and there's no node here. Get it from nodejs.org.")
            return [node, path, "--room", "0", "--data", "plain"]
        return [path, *(["--mcp"] if os.path.basename(path) == "Bench" else []), "--room", "0", "--data", "plain"]
    raise Wrong(f"The Bench's tools aren't there. {'BENCH_MCP says ' + given + ', and there is no such file.' if given else 'Run sh scripts/build-mcp.sh in the folder of the Bench, or put the Mac app in Applications. Or set BENCH_MCP to where bench-mcp.mjs is.'}")


class _Line:
    """A line to the Bench's tools: one message to a line, over the program's own input and output."""

    def __init__(self):
        cmd = _command()
        try:
            self.p = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.PIPE, encoding="utf-8")
        except OSError as e:
            raise Wrong(f"{cmd[0]} couldn't be started. {e.strerror}.") from None
        self.said, self.log, self.n = queue.Queue(), collections.deque(maxlen=12), 0
        for pipe, put in ((self.p.stdout, self.said.put), (self.p.stderr, self.log.append)):
            threading.Thread(target=self._read, args=(pipe, put), daemon=True).start()
        atexit.register(self.close)
        self.ask("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "bench.py", "version": __version__}}, 60)
        self._send({"method": "notifications/initialized"})

    def _read(self, pipe, put):
        for line in pipe:
            put(line)
        put(None)

    def _send(self, m):
        try:
            self.p.stdin.write(json.dumps({"jsonrpc": "2.0", **m}) + "\n")
            self.p.stdin.flush()
        except (OSError, ValueError):
            raise self._gone() from None

    def _gone(self):
        global _line
        _line = None
        return Wrong("The Bench's tools stopped." + "".join(f"\n  {t.rstrip()}" for t in list(self.log) if t))

    def ask(self, method, params, wait):
        self.n += 1
        self._send({"id": self.n, "method": method, "params": params})
        while True:
            try:
                line = self.said.get(timeout=wait)
            except queue.Empty:
                self._send({"method": "notifications/cancelled", "params": {"requestId": self.n}})
                raise Wrong(f"The Bench hasn't answered for {wait} seconds, so this was stopped.") from None
            if line is None:
                raise self._gone()
            try:
                m = json.loads(line)
            except ValueError:
                continue
            if m.get("id") != self.n:
                continue
            if "error" in m:
                raise Wrong(f"The Bench can't do that: {m['error'].get('message')}")
            return m["result"]

    def close(self):
        try:
            self.p.stdin.close()
            self.p.wait(5)
        except (OSError, ValueError, subprocess.TimeoutExpired):
            self.p.kill()


_line, _open = None, open


def _bench():
    global _line
    if _line is None:
        _line = _Line()
    return _line


def call(tool, **args):
    """Any tool the Bench has, by name: b.call("work_out", job="...")."""
    r = _bench().ask("tools/call", {"name": tool, "arguments": args}, 180 + float(args.get("seconds") or 0))
    a = Answer(r)
    if r.get("isError"):
        raise Refused(a)
    return a


def tools(name=None):
    """What the Bench can do: {tool: what it's for}. With a name, all there is to know about that tool, and what it takes."""
    l = _bench().ask("tools/list", {}, 60)["tools"]
    if name is None:
        return {t["name"]: t["description"] for t in l}
    for t in l:
        if t["name"] == name:
            return t
    raise Wrong(f"There's no tool called {name}. There are: {', '.join(t['name'] for t in l)}.")
