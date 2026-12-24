// GPS tracker
// also: location tracker, pet tracker, bag tracker, bike tracker, position tracker
// It listens to satellites to work out where it is, and sends the place to your phone. Clip it to a bag, a bike or a dog's collar.
place("body");
width = 54;       // how wide it is
height = 74;      // how high it is
depth = 22;       // how thick it is
wall = 2.4;       // how thick the walls are
corner = 16;      // how round the corners are
ring = 34;        // how big the clip is
w = max(width, 50); h = max(height, 70); d = max(depth, 20); c = min(corner, w/2 - 3); f = -d/2; zp = h*0.6;
module shape(o, y, l) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(l) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c + o, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#ff7a3d") difference() { union() { hull() { shape(0, d/2 - 3, d - 6); shape(-3, d/2 - 3, d - 3); } translate([0, d/2 - 3, h]) rotate([90, 0, 0]) linear_extrude(d - 8) hull() { translate([0, 7]) circle(d = 20); translate([0, -4]) square([34, 2], center = true); } } shape(-wall, d/2 + 1, d - wall + 1); translate([0, 0, h + 8]) rotate([90, 0, 0]) cylinder(d = 9, h = 90, center = true); }
piece("back", "printed plastic", "#26282c") shape(0, d/2, 3);
piece("map pin", "printed plastic", "#f5f2ea") front(0, zp) linear_extrude(1.6) difference() { union() { circle(d = 28, $fn = 40); polygon([[-12.6, -6], [12.6, -6], [0, -27]]); } circle(d = 12); }
piece("LED", "bought", "#5ef07a") front(-w*0.28, 14) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
piece("button", "bought", "#26282c") front(w*0.24, 15) { translate([0, 0, -8]) cylinder(d = 10, h = 9); cylinder(d = 14, h = 2.4); }
piece("satellite receiver", "bought", "#c9b27a") translate([0, f + wall + 4, zp + 8]) cube([25, 8, 25], center = true);
piece("radio board", "bought", "#1f6f4a") translate([0, f + wall + 9.5, h/2]) cube([32, 3, h - 22], center = true);
piece("battery pack", "bought", "#3d6fb5") translate([0, d/2 - 3 - 2.6, h/2]) cube([34, 5.2, 48], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w/2 - 4, d/2 - 8, h*0.5]) cube([9, 4, 9], center = true);
piece("snap clip", "bought", "#c3c8cc") translate([0, 0, h + 8]) { rotate([90, 0, 90]) translate([0, ring/2 - 3.4, 0]) rotate_extrude($fn = 40) translate([ring/2, 0]) circle(d = 4.4); translate([0, 0, ring - 2]) cylinder(d = 11, h = 12); translate([0, 0, ring + 22]) rotate([90, 0, 0]) difference() { hull() { cylinder(d = 32, h = 6, center = true); translate([0, -10, 0]) cylinder(d = 16, h = 6, center = true); } hull() { cylinder(d = 21, h = 20, center = true); translate([0, -6, 0]) cylinder(d = 10, h = 20, center = true); } } }
