// Geiger counter
// also: radiation detector, radiation meter, radioactivity counter
// It clicks each time a bit of radiation goes through the metal tube on top. The faster it clicks, the further the needle moves. It's for science lessons, not for safety.
place("desk");
width = 118;      // how wide it is
length = 190;     // how long it is
height = 84;      // how high the box is
wall = 2.4;       // how thick the walls are
tube = 118;       // how long the tube is
corner = 12;      // how round the corners are
w = max(width, 110); L = max(length, 170); h = max(height, 74); d = L; f = -L/2; ym = f + L*0.24; m = min(w*0.62, 78); tb = min(tube, L - 40);
module slab(w, l, h, c) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(l/2 - c)]) circle(r = c, $fn = 32);
piece("box", "printed plastic", "#ffc53d") difference() { slab(w, L, h - 4, corner); translate([0, 0, wall]) slab(w - 2*wall, L - 2*wall, h, corner - 2); translate([0, f, h*0.42]) for (x = [-2 : 2]) translate([x*8 + 28, 0, 0]) cube([4, 20, 34], center = true); }
piece("lid", "printed plastic", "#ffc53d") difference() { translate([0, 0, h - 4]) slab(w, L, 4, corner); translate([0, ym, h]) cube([m, m*0.7, 30], center = true); }
piece("radiation sign", "bought", "#26282c") translate([-24, f, h*0.44]) rotate([90, 0, 0]) linear_extrude(1) { difference() { circle(r = 23, $fn = 40); circle(r = 20.6, $fn = 40); } circle(r = 4); for (a = [90, 210, 330]) rotate(a) { intersection() { difference() { circle(r = 21, $fn = 40); circle(r = 6.6); } polygon([[0, 0], [40, 23], [40, -23]]); } translate([0, -0.7]) square([8, 1.4]); } }
piece("meter", "bought", "#fbf8f0") difference() { translate([0, ym, h - 14]) { cube([m, m*0.7, 28], center = true); translate([0, 0, 15.5]) cube([m + 8, m*0.7 + 8, 3], center = true); } translate([0, ym - m*0.24, h + 1.4]) linear_extrude(4) { for (a = [-50 : 20 : 50]) rotate(a) translate([0, m*0.46]) square([1.6, 8], center = true); difference() { circle(r = m*0.405, $fn = 40); circle(r = m*0.385, $fn = 40); polygon([[0, 0], [-90, 62], [-90, -99], [90, -99], [90, 62]]); } } }
piece("needle", "bought", "#e4372e") translate([0, ym - m*0.24, h + 3]) { cylinder(d = 9, h = 2.4); rotate(24) translate([0, m*0.21, 0.8]) cube([1.8, m*0.42, 1.6], center = true); }
piece("knob", "bought", "#26282c") translate([-w*0.24, 4, h]) { translate([0, 0, -10]) cylinder(d = 7, h = 11); translate([0, 0, -17]) cylinder(d = 17, h = 13); difference() { cylinder(d = 24, h = 13); translate([0, 7, 13]) cube([2.4, 12, 3], center = true); } }
piece("power switch", "bought", "#e4372e") translate([w*0.24, 4, h]) { cube([13, 20, 6], center = true); translate([0, 0, -9]) cube([11, 17, 16], center = true); }
piece("handle", "bought", "#26282c") translate([0, L*0.27, h]) rotate([90, 0, 90]) linear_extrude(26, center = true) difference() { hull() { translate([-56, 0]) square([112, 1]); translate([-38, 38]) circle(d = 16); translate([38, 38]) circle(d = 16); } hull() { translate([-40, -9]) square([80, 1]); translate([-32, 29]) circle(d = 14); translate([32, 29]) circle(d = 14); } }
piece("radiation tube", "bought", "#c3c8cc") translate([w/2 + 15, -tb/2, h*0.6]) rotate([-90, 0, 0]) { cylinder(d = 26, h = tb); translate([0, 0, -8]) cylinder(d1 = 16, d2 = 26, h = 8); translate([0, 0, tb]) cylinder(d = 14, h = 9); }
for (s = [-1, 1]) piece("tube clip", "printed plastic", "#26282c") translate([w/2, s*tb*0.3, h*0.6]) rotate([90, 0, 0]) linear_extrude(14, center = true) difference() { union() { translate([15, 0]) circle(d = 33); translate([0, -12]) square([8, 24]); } translate([15, 0]) circle(d = 26); translate([15, 6]) square([40, 60]); translate([-50, -50]) square([50, 100]); }
piece("curly cable", "bought", "#26282c") { p = [[w/2 + 15, tb/2 + 9, h*0.6], [w/2 + 14, tb/2 + 22, h*0.62], [w/2 + 6, L/2 + 12, h*0.62], [w*0.32, L/2 + 14, h*0.6], [w*0.22, L/2, h*0.55]]; for (i = [0 : 3]) hull() { translate(p[i]) sphere(d = 8); translate(p[i + 1]) sphere(d = 8); } }
piece("speaker", "bought") translate([28, f + wall, h*0.42]) rotate([-90, 0, 0]) cylinder(d = 40, h = 20);
piece("battery box", "bought", "#33373d") translate([0, L/2 - wall - 32, wall + 8]) cube([58, 62, 16], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-w/2 + wall + 30, 0, wall + 7]) cube([54, 62, 14], center = true);
