// Tie
// also: necktie, neck tie, striped tie, silk tie, school tie
// A silk tie with slanting stripes, tied in a knot. The loop goes under the shirt collar, and the narrow end hides behind the wide one.
place("body");
length = 480;     // how long it hangs below the knot
wide = 88;        // how wide it is near the point
neck = 400;       // how far it is round the neck
knot = 42;        // how wide the knot is
stripe = 22;      // how wide the stripes are
cloth = 3;        // how thick the folded silk is
r = neck/6.283; a = wide/2; b = knot*0.36; navy = "#24365e"; red = "#c8323c"; gold = "#e8b84a"; p = stripe*2.6; m = ceil((length + wide)/p);
module blade() polygon([[-b, length], [-a, a*1.1], [0, 0], [a, a*1.1], [b, length]]);
/* Slanting bands: each colour takes its own share of every repeat. */
module bands(from, to) for (i = [-1 : m]) translate([0, i*p]) polygon([[-a, from*p - a*0.8], [a, from*p + a*0.8], [a, to*p + a*0.8], [-a, to*p - a*0.8]]);
module front(d) translate([0, d, 0]) rotate([90, 0, 0]) linear_extrude(cloth) children();
for (q = [[0, 0.62, navy, "navy silk"], [0.62, 0.8, gold, "gold stripe"], [0.8, 1, red, "red stripe"]]) piece(q[3], "silk", q[2]) front(0) intersection() { blade(); bands(q[0], q[1]); }
piece("narrow end", "silk", navy) front(cloth) polygon([[-b*0.8, length], [-a*0.45, length*0.16 + a*0.6], [0, length*0.16], [a*0.45, length*0.16 + a*0.6], [b*0.8, length]]);
piece("keeper loop", "silk", gold) translate([0, 2*cloth, length*0.42]) rotate([90, 0, 0]) translate([0, 0, -cloth]) linear_extrude(cloth) square([a*0.8, 18], center = true);
piece("knot", "silk", navy) translate([0, 0, length]) difference() { hull() { translate([0, cloth/2, 0]) cube([2*b, 13, 0.1], center = true); translate([0, 0, knot*0.95]) cube([knot, 26, 1], center = true); translate([0, -2, knot*0.6]) cube([knot*0.86, 27, 1], center = true); } translate([0, -9, knot*0.02]) rotate([-9, 0, 0]) translate([-1.5, -9, 0]) cube([3, 6, knot*0.5]); }
piece("neck loop", "silk", navy) translate([0, r - 3, length + knot*0.95 + 0.5]) difference() { hull() { linear_extrude(1) scale([1, 0.95]) circle(r = r); translate([0, 4, 34]) linear_extrude(1) scale([1, 0.95]) circle(r = r*0.93); } translate([0, 0, -0.1]) hull() { linear_extrude(1) scale([1, 0.95]) circle(r = r - cloth); translate([0, 4, 34.3]) linear_extrude(1) scale([1, 0.95]) circle(r = r*0.93 - cloth); } }
