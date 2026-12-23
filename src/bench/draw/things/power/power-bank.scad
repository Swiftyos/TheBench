// Power bank
// also: portable charger, phone battery, USB battery, battery for phones, pocket charger
// Charge it at home and it charges your phone when you're out. The round cells inside hold the power, and the green lights show how much is left.
place("desk");
cells = 4;        // how many cells there are
length = 128;     // how long it is
thickness = 27;   // how thick it is
wall = 2.4;       // how thick the walls are
corner = 13;      // how round the corners are
cable = 150;      // how long the cable is
w = cells*19 + 2*wall + 2; L = max(length, 118); t = max(thickness, 26); f = -L/2; yc = L/2 - wall - 33.5;
module slab(o, h) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(L/2 - corner)]) circle(r = corner + o, $fn = 32);
piece("case", "printed plastic", "#2f8f8b") difference() { hull() { slab(-2, t - 3); translate([0, 0, 2]) slab(0, t - 5); } translate([0, 0, wall]) slab(-wall, t); translate([0, f, wall + 7]) cube([w - 2*corner, 20, 1], center = true); }
piece("lid", "printed plastic", "#f5f2ea") difference() { translate([0, 0, t - 3]) slab(0, 3); translate([0, L*0.12, t - 1.2]) linear_extrude(4) bolt(1); }
module bolt(k) scale([k, k]) polygon([[5, 26], [-15, -4], [-2, -4], [-6, -26], [15, 5], [2, 5]]);
piece("lightning sign", "printed plastic", "#ffc53d") translate([0, L*0.12, t - 1.2]) linear_extrude(1.8) bolt(1);
for (i = [0 : 3]) piece("LED", "bought", i < 3 ? "#7be07b" : "#566b5a") translate([(i - 1.5)*9 + 8, f + 18, t]) { translate([0, 0, -5]) cylinder(d = 4, h = 5); sphere(d = 4); }
piece("button", "bought", "#ff7a3d") translate([-w/2 + 17, f + 18, t]) { translate([0, 0, -6]) cylinder(d = 9, h = 8); cylinder(d = 13, h = 1.2); }
for (i = [0 : cells - 1]) piece("lithium cell", "bought", "#4a9be0") translate([(i - (cells - 1)/2)*19, yc, wall + 9.3]) rotate([90, 0, 0]) cylinder(d = 18.4, h = 65, center = true);
piece("charger board", "bought", "#1f6f4a") translate([0, f + wall + 15, wall + 3]) cube([w - 2*wall - 8, 24, 6], center = true);
for (s = [-1, 1]) piece("USB socket", "bought", "#c3c8cc") translate([s*w*0.2, f + 5.4, wall + 9]) difference() { cube([14, 12, 7], center = true); translate([0, -6, 0]) cube([11.6, 8, 4.4], center = true); }
piece("USB cable", "bought", "#33373d") { x = w*0.2; z = wall + 9; translate([x, f - 2, z]) { translate([0, -9, 0]) cube([15, 18, 8.4], center = true); translate([0, 2, 0]) cube([11, 8, 3.6], center = true); }
  l = [[x, f - 18, z], [x, f - 34, z - 3], [x - 8, f - 52, 2.6], [x - cable*0.28, f - 62, 2.6], [x - cable*0.5, f - 48, 2.6], [x - cable*0.56, f - 26, 2.6], [x - cable*0.72, f - 14, 2.6]]; for (i = [0 : 5]) hull() { translate(l[i]) sphere(d = 5); translate(l[i + 1]) sphere(d = 5); }
  translate([x - cable*0.72 - 11, f - 9, 3.6]) rotate(-24) { cube([24, 12, 7], center = true); translate([-15, 0, 0]) cube([9, 8, 3], center = true); } }
