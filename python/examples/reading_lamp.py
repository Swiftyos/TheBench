"""A reading lamp with an oak arm shaped like a wing: thin seen from the front, and it narrows as it curves over the desk.

It shows a skin over a moving section, a turned shade with a curved side, a hinge, live sizes and a search.

    python3 python/examples/reading_lamp.py
"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import bench as b

d = b.Design("reading lamp", "a reading lamp for my desk with a curved wooden arm and a shade that tilts", place="desk",
             thing="desk lamp", works="An LED bulb in a shade on a curved arm lights the desk, and the shade tilts.")

# The sizes somebody may want to change. Each stays live: everything below moves with it.
height = d.size("height", 340, "how high the arm goes above the foot", low=250, high=450)
reach = d.size("reach", 170, "how far the arm comes forward", low=110, high=230)
wide = d.size("arm_width", 62, "how wide the arm is where it starts", low=44, high=90)
thick = d.size("arm_thickness", 0.3, "how thick the arm is, as a share of its width", low=0.2, high=0.45)
foot = d.size("foot", 170, "how wide the foot is", low=130, high=230)
shade = d.size("shade", 130, "how wide the shade is", low=90, high=180)

plate, dome = 8, 16
top = plate + dome                      # where the arm starts
back = foot * 0.12                      # the arm stands behind the middle, so that the shade hangs over the front


def arm(t):
    """The arm's section, t of the way along. It follows part of an ellipse and always faces along it."""
    a = 96 * t
    lean = b.atan2(reach * b.sin(a), height * b.cos(a))
    chord = wide * (1 - 0.55 * t)
    section = b.aerofoil("0012", chord, n=16, thick=thick, edge=3).translate(-0.4 * chord, 0, 0)
    return section.rotate(0, 0, 90).rotate(lean).translate(0, back - reach * (1 - b.cos(a)), top + height * b.sin(a))


tip_y, tip_z = back - reach * (1 - b.cos(96)), top + height * b.sin(96)

weight = d.part("weight", "steel", b.cylinder(plate, d=foot).chamfer(1.5, "bottom"), colour="#6f747a")
d.part("foot", "printed plastic", b.skin(lambda t: b.circle(d=foot * (0.78 + 0.22 * b.cos(90 * t))).translate(0, 0, plate + dome * b.sin(90 * t)), n=12), colour="#e9e2d2")
the_arm = d.part("arm", "oak", b.skin(arm, n=40), colour="#b98b56")
d.load(1.5, "a hand that leans on it", the_arm)

pivot = (0, tip_y - 9, tip_z)
d.part("pin block", "aluminium", b.cylinder(34, d=18, center=True).rotate(0, 90, 0).translate(*pivot), colour="#b9bcc0")

with d.hinge(at=pivot, axis=(-1, 0, 0), by=35):
    low, r = 84, shade / 2
    side = [(13, 0), (0.34 * r, -10), (0.72 * r, -34), (0.93 * r, -62), (r, -low)]
    inner = [(x - 2.2, z) for x, z in reversed(side)]
    bell = b.polygon([b.through(side, n=6), b.through(inner, n=6)]).revolve()
    d.part("shade", "aluminium", (bell + b.cylinder(12, d=26).translate(0, 0, -10)).translate(0, tip_y - 9, tip_z - 11), colour="#2f5d62")
    holder = b.cylinder(26, d=30).translate(0, 0, -36)
    d.part("bulb holder", "bought", holder.translate(0, tip_y - 9, tip_z - 11), colour="#2b2d30")
    d.part("LED bulb", "bought", (b.sphere(d=44).translate(0, 0, -62) + b.cylinder(14, d=26).translate(0, 0, -50)).translate(0, tip_y - 9, tip_z - 11), colour="#fff3cf")

if __name__ == "__main__":
    made = d.build()
    print(made)
    if made:
        for side in ("corner", "right"):
            d.look(f"reading-lamp-{side}.png", side=side)
        # The lightest arm that still holds the hand, without letting it get any shorter.
        print(d.optimise(vary=[wide, thick], goals={"kg": "less"}, keep=["tall >= 340"], seconds=20))
