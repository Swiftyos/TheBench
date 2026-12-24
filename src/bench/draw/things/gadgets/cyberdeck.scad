// Cyberdeck
// also: portable computer, field computer, suitcase computer, rugged laptop, computer in a case
// A whole computer in a tough case. The screen sits in the lid, and the keyboard, knobs and switches are underneath, so you can work anywhere.
place("desk");
width = 310;      // how wide it is
depth = 214;      // how deep it is
height = 62;      // how high the bottom half is
lid = 34;         // how thick the lid is
open = 108;       // how far the lid is open, degrees
wall = 3;         // how thick the walls are
switches = 4;     // how many switches there are
w = max(width, 290); d = max(depth, 196); h = max(height, 48); f = -d/2; t = max(lid, 26); kw = w - 84; sw = w - 70; sh = d - 66; xr = w/2 - 32;
module slab(w, d, h, c) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(d/2 - c)]) circle(r = c, $fn = 32);
module top(x, y) translate([x, y, h]) children();
module inside(x, z) translate([x, 0, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#5b6650") difference() { slab(w, d, h - 3, 14); translate([0, 0, wall]) slab(w - 2*wall, d - 2*wall, h, 11); translate([w/2, 10, h*0.45]) cube([20, 60, 14], center = true); }
piece("top plate", "aluminium", "#33373d") difference() { translate([0, 0, h - 3]) slab(w, d, 3, 14); top(-20, f + 68) cube([kw, 98, 20], center = true); }
piece("keyboard", "bought", "#d9dccf") top(-20, f + 68) { translate([0, 0, -3]) cube([kw - 0.6, 97.4, 6], center = true); for (j = [0 : 3], i = [0 : 10]) translate([(i - 5)*(kw - 6)/11, 36 - j*19, 0]) hull() { translate([0, 0, 0.2]) cube([(kw - 6)/11 - 2, 17, 0.4], center = true); translate([0, 0, 5]) cube([(kw - 6)/11 - 5, 13, 0.4], center = true); } translate([0, -38, 2.4]) cube([kw*0.5, 15, 4.8], center = true); }
for (i = [0, 1]) piece("knob", "bought", i ? "#ffc53d" : "#ff7a3d") top(xr, f + 38 + i*38) { translate([0, 0, -10]) cylinder(d = 7, h = 11); translate([0, 0, -16]) cylinder(d = 17, h = 13); difference() { cylinder(d = 26, h = 14); translate([0, 8, 14]) cube([2.6, 10, 4], center = true); } }
for (i = [0 : switches - 1]) piece("toggle switch", "bought", "#c3c8cc") top(-w/2 + 42 + i*28, d/2 - 34) { translate([0, 0, -16]) cube([13, 13, 13], center = true); translate([0, 0, -10]) cylinder(d = 7, h = 13); cylinder(d = 14, h = 2); rotate([-22, 0, 0]) cylinder(d1 = 4.4, d2 = 6.4, h = 19); }
for (i = [0 : 3]) piece("LED", "bought", ["#ff4a3d", "#ffc53d", "#6be07a", "#46b8ff"][i]) top(w/2 - 96 + i*15, d/2 - 34) { translate([0, 0, -8]) cylinder(d = 6, h = 8); sphere(d = 6); }
piece("antenna", "bought", "#26282c") translate([w/2 - 20, d/2 - 24, h]) { translate([0, 0, -8]) cylinder(d = 9, h = 9); cylinder(d = 16, h = 12); translate([0, 0, 10]) cylinder(d1 = 12, d2 = 8, h = 130); }
opens([0, d/2 - 2, h], [1, 0, 0], by = open) translate([0, d/2 - 2, h]) rotate([90 - open, 0, 0]) {
  piece("lid", "printed plastic", "#5b6650") difference() { translate([0, t, d/2]) rotate([90, 0, 0]) slab(w, d, t, 14); translate([0, t - wall, d/2]) rotate([90, 0, 0]) slab(w - 2*wall, d - 2*wall, t, 11); }
  piece("screen frame", "printed plastic", "#33373d") difference() { translate([0, 3, d/2]) rotate([90, 0, 0]) slab(w - 2*wall - 0.4, d - 2*wall - 0.4, 3, 10.8); inside(0, d/2 + 4) cube([sw, sh, 20], center = true); }
  piece("display", "bought", "#a9e0ff") inside(0, d/2 + 4) difference() { translate([0, 0, -4]) cube([sw - 0.6, sh - 0.6, 8], center = true); translate([-sw/2 + 16, sh/2 - 32, -1.4]) linear_extrude(4) { text("SYSTEM", size = 18); translate([0, -28]) text("READY.", size = 18); translate([0, -54]) square([sw*0.6, 7]); translate([0, -70]) square([sw*0.4, 7]); } }
  piece("computer board", "bought", "#1f6f4a") translate([0, t - wall - 9, d/2]) cube([86, 18, 57], center = true);
}
for (s = [-1, 1]) piece("hinge", "bought", "#c3c8cc") translate([s*w*0.32, d/2 - 2, h]) rotate([0, 90, 0]) cylinder(d = 9, h = 46, center = true);
for (s = [-1, 1]) piece("catch", "bought", "#ff7a3d") translate([s*w*0.34, f - 3, h*0.6]) cube([24, 6, 30], center = true);
piece("handle", "bought", "#26282c") translate([0, f, h*0.5]) linear_extrude(16, center = true) difference() { hull() { translate([-62, -1]) square([124, 1]); for (s = [-1, 1]) translate([s*46, -24]) circle(d = 14); } hull() { translate([-48, 0]) square([96, 9]); for (s = [-1, 1]) translate([s*40, -16]) circle(d = 12); } }
piece("battery pack", "bought", "#3d6fb5") translate([-w*0.24, d/2 - wall - 36, wall + 11]) cube([110, 66, 22], center = true);
piece("USB socket", "bought", "#4f9be0") translate([w/2 - 9, 10, h*0.45]) difference() { cube([18, 59.6, 13.6], center = true); for (y = [-1, 0, 1]) translate([9, y*20, 0]) cube([12, 13, 6], center = true); }
