// Wings
// also: angel wings, bird wings, feather wings, costume wings, fairy wings
// A pair of big white wings cut from foam in layers, like rows of feathers, on a back board with two shoulder straps.
place("body");
span = 1150;      // how wide the wings are from tip to tip
feathers = 9;     // how many long feathers there are on each wing
long = 380;       // how long the longest feathers are
spread = 58;      // how far the feathers fan out, degrees
foam = 5;         // how thick each layer of foam is
strap = 30;       // how wide the shoulder straps are
w = span/2; board = 100; rise = w*0.5; base = long*1.02;
/* The bony top edge of the wing: t runs from the body to the tip. */
function arm(t) = [board/2 - 14 + (w*0.62)*t, rise*(1.75*t - 1.05*t*t)];
module row(n, k, r) difference() {
  union() { for (i = [0 : n - 1]) let(t = i/(n - 1)) translate(arm(t)) rotate(-6 + spread*t) hull() { circle(r = r*0.8); translate([0, -long*k*(0.55 + 0.45*t)]) circle(r = r*0.62); translate([0, -long*k*(0.4 + 0.35*t)]) circle(r = r); }
    for (i = [0 : 11]) hull() { translate(arm(i/12)) circle(r = 27); translate(arm((i + 1)/12)) circle(r = 27); } }
  for (i = [0 : n - 2]) let(t = (i + 0.5)/(n - 1)) translate(arm(t)) rotate(-6 + spread*t) translate([-1.5, -long*k*(0.46 + 0.45*t)]) square([3, long*k*(0.36 + 0.4*t)]);
}
translate([0, 0, base]) for (s = [0, 1]) mirror([s, 0, 0]) {
  piece("long feathers", "foam", "#f4f1ea") rotate([90, 0, 0]) linear_extrude(foam, center = true) row(feathers, 1, w*0.075);
  for (f = [0, 1]) mirror([0, f, 0]) {
    piece("middle feathers", "foam", "#dfe7ee") translate([0, -foam/2, 0]) rotate([90, 0, 0]) linear_extrude(foam) row(max(3, feathers - 2), 0.6, w*0.085);
    piece("short feathers", "foam", "#ffffff") translate([0, -foam*1.5, 0]) rotate([90, 0, 0]) linear_extrude(foam) row(max(3, feathers - 3), 0.3, w*0.08);
  }
}
piece("back board", "plywood", "#e2c08d") translate([-board/2 + 4, -foam*2.5 - 6, base - 60]) cube([board - 8, 6, 130]);
for (s = [-1, 1]) piece("shoulder strap", "webbing cloth", "#c9a227") translate([s*(board/2 - 24), -foam*2.5 - 6, base + 5]) rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() { scale([1.6, 1]) circle(r = 60); scale([1.6, 1]) circle(r = 57); translate([0, -100]) square(200); }
