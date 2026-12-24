// RC boat
// also: radio controlled boat, remote control boat, speedboat, RC speed boat, model boat
// A light hull with a V-shaped bottom that rides up on the water. A motor inside turns a propeller on a long shaft, and a rudder steers.
place("water");
length = 620;     // how long it is
width = 200;      // how wide it is
deep = 84;        // how deep the hull is
cabin = 110;      // how wide the cabin is
prop = 46;        // how big the propeller is
skin = 3;         // how thick the hull is
L = length/2; w = width/2; zs = deep*0.3; zf = deep*0.42; hw = cabin/2; cy = length*0.11;
module rib(y, a, d, z) translate([0, y, z]) rotate([90, 0, 0]) linear_extrude(0.6, center = true) polygon([[-a, d], [-a, d*0.52], [-a*0.86, d*0.42], [0, 0], [a*0.86, d*0.42], [a, d*0.52], [a, d]]);
module shape(k, u) for (i = [0 : 2]) hull() for (j = [i, i + 1]) if (j < 3) rib([L - k, -length*0.05, -length*0.28][j], w*[1, 1, 0.72][j] - k, deep*[1, 1, 0.93][j] - k + u, k + deep*[0, 0, 0.07][j]); else translate([0, -L + 6 + 2*k, deep*0.62 + k]) cylinder(d = 6 - k, h = deep*0.38 - k + u);
piece("hull", "printed plastic", "#f7f5ef") difference() { shape(0, 0); shape(skin, 9); }
for (s = [-1, 1]) piece("stripe", "paper", "#e0342b") translate([s*(w + 0.3), length*0.225, deep*0.78]) cube([0.6, length*0.54, 14], center = true);
piece("deck", "plywood", "#e0342b") translate([0, 0, deep]) linear_extrude(4) difference() { offset(2.5) polygon([[-w, L], [w, L], [w, -length*0.05], [w*0.72, -length*0.28], [3, -L + 4], [-3, -L + 4], [-w*0.72, -length*0.28], [-w, -length*0.05]]); translate([0, cy]) square([cabin - 14, length*0.42], center = true); }
module house(k) translate([0, cy, deep + 4]) hull() { translate([0, 0, -k]) linear_extrude(1) offset(12 - k) square([cabin - 24, length*0.5 - 24], center = true); translate([0, length*0.06, 45 - k]) linear_extrude(1) offset(12 - k) square([cabin - 54, length*0.26 - 24], center = true); }
module holes() translate([0, cy, deep]) { translate([0, -length*0.27, 26]) cube([cabin - 38, length*0.24, 26], center = true); translate([0, length*0.06, 30]) cube([width, length*0.2, 18], center = true); }
piece("cabin", "printed plastic", "#f7f5ef") difference() { house(0); house(2.5); holes(); }
piece("windscreen", "clear plastic", "#1b2a38") difference() { house(2.6); house(5); translate([0, 0, deep + 4]) cube([900, 1800, 9], center = true); }
piece("bow rail", "steel", "#c9ccd0") for (s = [-1, 1], p = [[[w*0.6, -length*0.27, 3], [w*0.6, -length*0.29, 30]], [[w*0.6, -length*0.29, 30], [0, -L + 34, 30]], [[0, -L + 34, 30], [0, -L + 30, 3]]]) hull() for (q = p) translate([s*q[0], q[1], deep + q[2]]) sphere(d = 4);
piece("motor bed", "plywood", "#d8b27a") difference() { translate([0, length*0.1, zs + 4]) cube([w, 40, 24], center = true); translate([0, length*0.1, zs + 26]) rotate([-85, 0, 0]) cylinder(d = 36.2, h = 60, center = true); difference() { cube(1800, center = true); shape(skin, 9); } }
piece("motor", "bought", "#8d9298") translate([0, length*0.1, zs + 26]) rotate([-85, 0, 0]) cylinder(d = 36, h = 54, center = true);
turns([0, L, zs + 2], [0, cos(5), -sin(5)]) {
  piece("propeller shaft", "steel", "#c9ccd0") hull() { translate([0, length*0.1 + 28, zs + 23]) sphere(d = 5); translate([0, L + 34, zs - 2]) sphere(d = 5); }
  piece("propeller", "bought", "#c9a227") translate([0, L + 28, zs - 1.5]) rotate([-90, 0, 0]) { cylinder(d1 = 13, d2 = 9, h = 16, center = true); for (a = [0 : 120 : 240]) rotate(a) translate([prop*0.27, 0, 0]) rotate([38, 0, 0]) scale([1, 0.8, 0.1]) sphere(d = prop*0.46); }
}
opens([w*0.34, L + 15, zs], [0, 0, 1], by = 35) piece("rudder", "aluminium", "#c9ccd0") { translate([w*0.34, L + 26, deep*0.27]) cube([2, 24, deep*0.9], center = true); translate([w*0.34, L + 15, deep*0.5]) cylinder(d = 7, h = deep*0.4); }
piece("rudder bracket", "aluminium", "#8d9298") translate([w*0.34, L + 9, deep*0.72]) cube([16, 18, 12], center = true);
piece("servo", "bought", "#26282c") translate([w*0.4, L - 60, zf + 15]) cube([23, 40, 24], center = true);
piece("battery pack", "bought", "#ffd23f") translate([0, -length*0.1, zf + 8]) cube([width*0.6, 60, 26], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, L - 60, zf + 8]) cube([51, 60, 10], center = true);
