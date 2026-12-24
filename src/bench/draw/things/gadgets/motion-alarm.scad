// Motion alarm
// also: motion detector, burglar alarm, intruder alarm, PIR alarm, movement alarm, room alarm
// It watches a room through the curved window at the bottom. When somebody moves, the siren sounds and the red light on top flashes.
place("wall");
width = 82;       // how wide it is
height = 134;     // how high it is
depth = 46;       // how far it comes out from the wall
wall = 2.4;       // how thick the case is
corner = 12;      // how round the corners are
rows = 5;         // how many rows of holes the siren has
w = max(width, 72); h = max(height, 122); d = max(depth, 40); eye = h*0.27; lens = w*0.68;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
piece("case", "printed plastic", "#f5f2ea") { block(w, h, d, corner); fillet(5, "front"); shell(wall, open = "back"); cut("wall", "front") translate([0, h*0.72]) grid([7, rows], [6, 6], center = true) circle(d = 3.2); }
piece("back", "printed plastic", "#c9c3b4") translate([0, d/2 - wall/2, wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, corner - wall);
piece("motion sensor", "bought", "#ffffff") translate([0, -d/2, eye]) {
  difference() { scale([1, 0.5, 1]) cylinder(d = lens, h = 38, center = true, $fn = 48); translate([0, w/2 + 4, 0]) cube([w, w, 60], center = true); for (a = [-60 : 20 : 60]) scale([1, 0.5, 1]) rotate(a) translate([0, -lens/2, 0]) cube([1.4, 2.4, 60], center = true); for (z = [-9, 4]) translate([0, 0, z]) difference() { cube([w, w, 1.2], center = true); scale([1, 0.5, 1]) cylinder(d = lens - 2.4, h = 9, center = true); } }
  translate([0, 3 + (d - wall - 3)/2, 0]) cube([32, d - wall - 3, 24], center = true); }
piece("siren", "bought", "#2b2e33") translate([0, -d/2 + wall, h*0.72]) rotate([-90, 0, 0]) cylinder(d = 40, h = 14);
piece("warning light", "bought", "#ff4a3d") translate([0, 2, h - 1]) { translate([0, 0, -6]) cylinder(d = 26, h = 8); cylinder(d = 34, h = 5); translate([0, 0, 5]) scale([1, 1, 1.15]) sphere(d = 28); }
piece("LED", "bought", "#ff4a3d") translate([w*0.33, -d/2, h*0.49]) rotate([90, 0, 0]) { translate([0, 0, -6]) cylinder(d = 5, h = 6); sphere(d = 5); }
piece("microcontroller board", "bought", "#1f6f4a") translate([w*0.24, d/2 - wall - 4, h*0.68]) cube([21, 8, 51], center = true);
piece("battery box", "bought", "#26282c") translate([-w*0.17, d/2 - wall - 8, h*0.7]) cube([31, 16, 58], center = true);
piece("power switch", "bought", "#c8372d") translate([-w/2, 4, h*0.3]) { cube([10, 14, 8], center = true); translate([-5, 0, 2]) cube([4, 5, 5], center = true); }
