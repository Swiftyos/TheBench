// Robot lawn mower
// also: robotic mower, automatic lawn mower, lawn robot, grass cutting robot
// It drives over the lawn by itself and nips off the tips of the grass with three small blades on a spinning disc. The red button stops it at once, and so does lifting it.
place("outside");
length = 580;     // how long it is
width = 420;      // how wide it is
height = 240;     // how high it is
wheel = 210;      // how big the back wheels are
tyre = 50;        // how wide the back wheels are
disc = 220;       // how wide the cutting disc is
cut = 36;         // how high it leaves the grass
r = wheel/2; zc = 74; wy = length*0.22; wx = (width - tyre)/2 - 2; cy = -length*0.36; top = height*0.8; red = "#e0342b"; dark = "#2b2f35"; lime = "#8fce2f"; cw = 76;
module slab(z, w, l, y, c) translate([0, y, z]) linear_extrude(1) offset(c) square([w - 2*c, l - 2*c], center = true);
module shell(o) hull() { slab(52, width - 2*o, length - 2*o, 0, 90 - o); slab(top*0.6, width - 2*o, length - 2*o, 0, 90 - o); slab(top - o, width*0.72 - 2*o, length*0.7 - 2*o, length*0.03, 70 - o); }
piece("body shell", "printed plastic", dark) difference() { shell(0); translate([0, 0, -4]) shell(3); for (s = [-1, 1]) translate([s*(wx + 20), wy, r]) rotate([0, 90, 0]) cylinder(d = wheel + 26, h = tyre + 50, center = true); translate([0, -length/2, top*0.42]) cube([width*0.5, 60, 34], center = true); }
piece("top cover", "printed plastic", lime) translate([0, length*0.03, 0]) difference() { hull() { slab(top + 1, width*0.68, length*0.66, 0, 66); slab(height - 1, width*0.4, length*0.4, length*0.05, 44); } translate([0, 0, -3]) hull() { slab(top, width*0.68 - 6, length*0.66 - 6, 0, 63); slab(height - 1, width*0.4 - 6, length*0.4 - 6, length*0.05, 41); } }
piece("stop button", "bought", red) translate([0, length*0.08, height]) { cylinder(d = 56, h = 8); translate([0, 0, 8]) cylinder(d = 44, h = 16); }
piece("sensor window", "printed plastic", "#111315") translate([0, 2, 0]) intersection() { difference() { shell(0); shell(4); } translate([0, -length/2, top*0.42]) cube([width*0.5 - 0.6, 90, 33.4], center = true); }
for (s = [-1, 1]) piece("LED", "bought", "#dff6a0") translate([s*width*0.14, -length/2 + 1, top*0.42]) rotate([90, 0, 0]) cylinder(d = 20, h = 8, center = true);
piece("distance sensor", "bought", "#2f7fc4") translate([0, -length/2 + 22, top*0.42]) cube([45, 24, 20], center = true);
piece("chassis", "plywood", "#c08a4e") translate([0, 0, zc]) linear_extrude(9) difference() { offset(60) square([width - 140, length - 140], center = true); for (s = [-1, 1]) translate([s*(wx + 20), wy]) square([tyre + 60, wheel + 26], center = true); }
for (s = [-1, 1]) piece("shell post", "wood", "#8a5a33") for (y = [-0.2, 0.36]) translate([s*width*0.19, y*length, zc + 9]) cylinder(d = 18, h = top - zc - 9 - 18);
for (s = [-1, 1]) { piece("gear motor", "bought", "#ffd23f") { translate([s*(wx - tyre/2 - 24), wy, r]) cube([36, 64, 30], center = true); translate([s*(wx - tyre/2 + 6), wy, r]) rotate([0, 90, 0]) cylinder(d = 10, h = 48, center = true); }
  piece("motor block", "printed plastic", dark) translate([s*(wx - tyre/2 - 24), wy, zc + 9]) translate([-18, -34, 0]) cube([36, 68, r - 15 - zc - 9]);
  turns([s*wx, wy, r], [1, 0, 0]) translate([s*wx, wy, r]) rotate([0, 90, 0]) { piece("wheel", "printed plastic", lime) difference() { cylinder(d = wheel*0.62, h = tyre - 8, center = true); translate([0, 0, s*tyre*0.4]) cylinder(d = wheel*0.5, h = tyre*0.5, center = true); }
    piece("tyre", "rubber", "#17181a") linear_extrude(tyre, center = true) difference() { union() { circle(d = wheel - 14); for (a = [0 : 20 : 340]) rotate(a) translate([r - 8, 0]) square([16, 14], center = true); } circle(d = wheel*0.62); } }
  piece("caster fork", "bought", "#8d9298") translate([s*width*0.24, cy, 0]) { translate([0, 0, zc - 6]) cylinder(d = 40, h = 6); difference() { translate([0, 0, zc*0.72]) cube([34, 34, zc*0.5], center = true); translate([0, 0, cw/2 - 8]) cube([25, 60, zc*1.0], center = true); } }
  turns([0, cy, cw/2 - 8], [1, 0, 0]) piece("front wheel", "rubber", "#17181a") translate([s*width*0.24, cy, cw/2 - 8]) rotate([0, 90, 0]) cylinder(d = cw - 16, h = 20, center = true); }
piece("motor", "bought", "#8d9298") translate([0, -length*0.05, zc + 9]) { cylinder(d = 36, h = 50); translate([0, 0, cut - zc - 6]) cylinder(d = 8, h = zc - cut + 8); }
turns([0, -length*0.05, 0], [0, 0, 1]) { piece("cutting disc", "steel", "#c9ccd0") translate([0, -length*0.05, cut]) cylinder(d = disc, h = 3); for (a = [0 : 120 : 240]) piece("blade", "steel", "#8d9298") translate([0, -length*0.05, cut - 2]) rotate(a) translate([disc/2 + 2, 0, 0]) cube([34, 16, 2], center = true); }
piece("battery pack", "bought", dark) translate([0, length*0.18, zc + 39]) cube([110, 90, 60], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, -length*0.24, zc + 16]) cube([54, 70, 14], center = true);
