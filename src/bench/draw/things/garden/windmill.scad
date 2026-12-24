// Garden windmill
// also: windmill, wind pump, ornamental windmill, farm windmill, backyard windmill
// A tall tower with a wheel of blades. The wind turns the wheel, and the tail keeps it facing the wind. Tied together by rails and braces.
place("outside");
tower = 1500;     // how high the tower is
foot = 640;       // how wide the tower is at the ground
top = 150;        // how wide it is at the top
wheel = 640;      // how wide the wheel of blades is
blades = 12;      // how many blades there are
leg = 47;         // how thick the legs are
twist = 28;       // how far the blades are turned, degrees
b = foot/2 - leg/2; t = top/2 - leg/2; tilt = atan((b - t)/tower); len = tower/cos(tilt); oak = "#a5713f"; pale = "#d9a566"; red = "#d0392c"; steel = "#c9ced3"; ya = -110; zh = tower + 18 + 60; levels = [0.1, 0.4, 0.68, 0.9];
function half(s) = b + leg/2 - (b - t)*s;                          // half as wide as the tower, s from the ground to the top
for (x = [-1, 1], y = [-1, 1]) piece("leg", "wood", oak) hull() { translate([x*b, y*b, 0.5]) cube([leg, leg, 1], center = true); translate([x*t, y*t, tower - 0.5]) cube([leg, leg, 1], center = true); }
for (f = [0 : 3]) rotate(f*90) translate([0, -b - leg/2, 0]) rotate([-tilt, 0, 0]) {
  for (i = [0 : 3]) { s = levels[i]; w = half(s) - 1; piece("rail", "wood", pale) translate([0, -11, s*len]) cube([2*w, 22, 47], center = true); }
  for (i = [0 : 2]) { q = i % 2 == 0 ? 1 : -1; s0 = levels[i]*len + 24; s1 = levels[i + 1]*len - 24; x0 = half(levels[i]) - 6; x1 = half(levels[i + 1]) - 6;
    piece("brace", "wood", pale) rotate([90, 0, 0]) linear_extrude(22) polygon([[q*x0, s0], [q*(x0 - 44), s0], [-q*x1, s1], [-q*(x1 - 44), s1]]); } }
piece("platform", "plywood", pale) translate([0, 0, tower + 9]) cube([top + 90, top + 90, 18], center = true);
piece("bearing block", "hardwood", oak) translate([0, 0, zh]) difference() { cube([100, 150, 120], center = true); rotate([90, 0, 0]) cylinder(d = 16, h = 200, center = true); }
turns([0, 0, zh], [0, 1, 0]) translate([0, 0, zh]) { piece("shaft", "steel", steel) translate([0, ya/2 + 25, 0]) rotate([90, 0, 0]) cylinder(d = 16, h = 250, center = true);
  piece("hub", "hardwood", red) translate([0, ya, 0]) rotate([90, 0, 0]) difference() { cylinder(d = wheel*0.2, h = 40, center = true); cylinder(d = 16, h = 60, center = true); }
  for (i = [0 : blades - 1]) { r = wheel*0.095; w = 6.283*wheel/2/blades; piece("blade", "aluminium", i % 3 == 0 ? red : "#f4f1e8") translate([0, ya, 0]) rotate([0, i*360/blades, 0]) rotate(twist) rotate([90, 0, 0]) linear_extrude(1.5, center = true) polygon([[-w*0.14, r - 8], [w*0.14, r - 8], [w*0.34, wheel/2], [-w*0.34, wheel/2]]); }
  for (r = [0.24, 0.4]) piece("wire ring", "steel", steel) translate([0, ya, 0]) rotate([90, 0, 0]) rotate_extrude($fn = 48) translate([wheel*r, 0]) circle(d = 5, $fn = 8); }
piece("tail boom", "wood", oak) translate([0, 75 + wheel*0.3, zh]) cube([22, wheel*0.6, 47], center = true);
piece("tail", "aluminium", red) translate([11.75, 75 + wheel*0.3, zh]) rotate([90, 0, 90]) linear_extrude(1.5, center = true) polygon([[0, 23], [wheel*0.42, wheel*0.2], [wheel*0.36, 0], [wheel*0.42, -wheel*0.2], [0, -23]]);
