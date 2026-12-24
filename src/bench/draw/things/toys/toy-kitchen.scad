// Toy kitchen
// also: play kitchen, kids' kitchen, pretend kitchen, toy cooker, toy oven
// A little wooden kitchen with a hob, an oven with a window, a sink and a cupboard. The doors open and the knobs turn.
place("floor");
wide = 640;       // how wide the kitchen is
deep = 300;       // how deep the kitchen is
top = 500;        // how high the worktop is
back = 420;       // how high the back stands above the worktop
rings = 2;        // how many rings the hob has
knob = 34;        // how big the knobs are
board = 15;       // how thick the wood is
b = board; W = wide/2; D = deep/2; white = "#fbf7ee"; teal = "#3fa7a0"; wood = "#dfae6d"; dark = "#33373d"; yellow = "#ffcf3f"; red = "#e4452f"; silver = "#c9ced4"; h = top - b; strip = 74; hd = h - strip - 2*b; zm = 2*b + hd/2; wd = W - 1.5*b;
for (s = [-1, 1]) piece("side", "plywood", white) translate([s*(W - b/2), 0, h/2]) cube([b, deep, h], center = true);
piece("bottom", "plywood", white) translate([0, 0, 1.5*b]) cube([wide - 2*b, deep, b], center = true);
piece("middle wall", "plywood", white) translate([0, 4, (h + 2*b)/2]) cube([b, deep - 8, h - 2*b], center = true);
piece("back board", "plywood", teal) { translate([0, D + b/2, (top + back)/2]) cube([wide, b, top + back], center = true); fillet(40, "top left, top right"); }
xh = -W*0.5; xs = W*0.5; xo = -(wd + b)/2; piece("worktop", "wood", wood) { translate([0, -6, top - b/2]) cube([wide + 12, deep + 12, b], center = true); fillet(5, "top front"); cut() translate([xs, -6, 0]) cylinder(d = 180, h = 999); }
for (s = [-1, 1]) piece("knob board", "plywood", teal) translate([s*(wd + b)/2, -D + b/2, h - strip/2]) cube([wd, b, strip], center = true);
for (i = [0 : 3]) turns([xh + (i - 1.5)*wd*0.23, -D, h - strip/2], [0, 1, 0]) piece("knob", "wood", i%2 ? yellow : red) translate([xh + (i - 1.5)*wd*0.23, -D, h - strip/2]) rotate([90, 0, 0]) { cylinder(d = knob, h = 16); fillet(3, "top"); extrude(5, "top") square([7, knob - 4], center = true); }
/* The oven door swings down, the cupboard door swings to the side. */
opens([xh, -D, 2*b], [1, 0, 0], by = 90) {
  piece("oven door", "plywood", white) { translate([xo, -D - b/2, zm]) cube([wd - 4, b, hd - 4], center = true); cut() translate([xo, -D, zm - 14]) rotate([90, 0, 0]) linear_extrude(99, center = true) { square([wd*0.7, hd*0.52], center = true); fillet(16); } }
  piece("oven window", "clear plastic", "#8fb9cc") translate([xo, -D - b - 1.5, zm - 14]) rotate([90, 0, 0]) linear_extrude(3, center = true) { square([wd*0.78, hd*0.6], center = true); fillet(20); }
  piece("oven handle", "wood", red) translate([xo, -D - b, zm + hd*0.4]) { translate([0, -24, 0]) rotate([0, 90, 0]) cylinder(d = 15, h = wd*0.72, center = true); for (s = [-1, 1]) translate([s*wd*0.28, -12, 0]) cube([14, 24, 12], center = true); }
}
opens([W - b, -D, 0], [0, 0, 1], by = 100) {
  piece("cupboard door", "plywood", white) { translate([-xo, -D - b/2, zm]) cube([wd - 4, b, hd - 4], center = true); cut(4, "front") translate([-xo, zm]) { square([wd*0.74, hd*0.76], center = true); fillet(12); } }
  piece("door knob", "wood", red) translate([b/2 + 24, -D - b - 11, zm + hd*0.2]) { sphere(d = 26); translate([0, 6, 0]) rotate([90, 0, 0]) cylinder(d = 14, h = 10, center = true); }
}
piece("shelf in the oven", "plywood", white) translate([xo, 2, zm - hd*0.14]) cube([wd, deep - 8, 6], center = true);
piece("hob", "plywood", dark) translate([xh, -8, top + 3]) { cube([wd*0.86, deep*0.78, 6], center = true); fillet(14, "upright"); }
for (i = [0 : rings - 1]) piece("ring", "plywood", red) translate([xh + (i - (rings - 1)/2)*wd*0.4, -8, top + 6]) difference() { cylinder(d = 96, h = 3); translate([0, 0, -1]) cylinder(d = 66, h = 9); }
px = xh + (rings - 1)/2*wd*0.4; piece("saucepan", "wood", yellow) translate([px, -8, top + 9]) { cylinder(d = 90, h = 48); shell(6); fillet(2, "top"); translate([0, -44, 34]) rotate([90, 0, 0]) cylinder(d = 14, h = 70); }
piece("sink", "bought", silver) translate([xs, -6, top - 70]) { cylinder(d = 180, h = 70); translate([0, 0, 70]) cylinder(d = 204, h = 3); cut() translate([0, 0, 3]) cylinder(d = 172, h = 99); }
piece("tap", "bought", silver) { translate([xs, D - 28, top]) cylinder(d = 26, h = 16); sweep([[xs, D - 28, top + 10], [xs, D - 28, top + 120], [xs, D - 110, top + 120], [xs, D - 110, top + 86]], d = 15, bend = 34); }
/* A shelf on the back with things on it, and a rail with spoons underneath. */
zs = top + back*0.66; piece("shelf", "wood", wood) { translate([0, D - 45, zs]) cube([wide*0.84, 90, b], center = true); fillet(5, "front"); }
for (i = [0 : 3]) piece("cup", "wood", [red, yellow, white, "#2f7fd1"][i]) translate([(i - 1.5)*wide*0.17, D - 46, zs + b/2]) { cylinder(d1 = 46, d2 = 58, h = 52); fillet(3, "top"); }
for (i = [0 : 2]) translate([xh + (i - 1)*62, D - 7, zs - b/2]) piece(["spoon", "fish slice", "ladle"][i], "wood", wood) { translate([0, 0, -118]) cylinder(d = 10, h = 118); translate([0, 0, -128]) if (i == 1) cube([44, 8, 52], center = true); else scale([1, 0.3, 1.2]) sphere(d = i ? 48 : 38); }
