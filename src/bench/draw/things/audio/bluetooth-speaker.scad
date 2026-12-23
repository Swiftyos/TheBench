// Bluetooth speaker
// also: wireless speaker, portable speaker, bluetooth box, party speaker
// Two speakers in a round-cornered case play music from your phone. The buttons are on top, the battery is inside, and a loop at the side lets you carry it.
place("desk");
width = 216;      // how wide it is
height = 94;      // how high it is
depth = 78;       // how deep it is
wall = 2.8;       // how thick the case is
cone = 64;        // how big the speakers are
corner = 24;      // how round the corners are
w = max(width, 2*cone + 52); h = max(height, cone + 24); d = max(depth, 70); f = -d/2; c = min(corner, h/2 - 6); xs = w/2 - cone/2 - 17;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 40);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#2f8f8b") { block(w, h, d, c); fillet(7, "front"); shell(wall, open = "back"); hole(cone - 4, [[-xs, h/2], [xs, h/2]], from = "front", depth = "wall"); }
piece("back", "printed plastic", "#2b3a55") translate([0, d/2 - wall/2, wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, c - wall);
for (s = [-1, 1]) { piece("speaker", "bought") front(s*xs, h/2) translate([0, 0, -wall - 26]) cylinder(d = cone, h = 26);
  piece("trim ring", "printed plastic", "#ff8a3d") front(s*xs, h/2) difference() { cylinder(d1 = cone + 11, d2 = cone + 6, h = 4); translate([0, 0, -1]) cylinder(d = cone - 4, h = 9); } }
for (i = [-1 : 1]) piece("button", "bought", "#f5f2ea") translate([i*26, 0, h]) difference() { union() { translate([0, 0, -wall - 5]) cylinder(d = 11, h = wall + 5); cylinder(d = 17, h = 2.4); } translate([0, 0, 1.6]) linear_extrude(3) if (i == 0) polygon([[-3, -4], [-3, 4], [5, 0]]); else { square([9, 2.2], center = true); if (i == 1) square([2.2, 9], center = true); } }
piece("LED", "bought", "#7fd6ff") front(0, h*0.2) { translate([0, 0, -6]) cylinder(d = 5, h = 6); sphere(d = 5); }
piece("bluetooth board", "bought", "#1f6f4a") translate([0, d/2 - wall - 4, h*0.66]) cube([40, 8, 24], center = true);
piece("amplifier board", "bought", "#7a2d8f") translate([0, f + wall + 4, h*0.62]) cube([30, 8, 24], center = true);
piece("battery pack", "bought", "#3d6fb5") translate([0, 2, wall + 10]) cube([70, 38, 20], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.3, d/2 - 5, h*0.24]) cube([9, 10, 6], center = true);
piece("carry loop", "rope", "#ff8a3d") translate([-w/2, 0, h/2]) rotate([90, 0, 0]) rotate(90) rotate_extrude(angle = 180) translate([h*0.24, 0]) circle(d = 6);
