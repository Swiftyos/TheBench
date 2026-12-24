// Doorbell
// also: smart doorbell, wireless doorbell, door chime, bell push
// A big button by the front door with a ring of light round it. It rings the speaker inside and can send word to your phone.
place("wall");
width = 58;       // how wide it is
height = 146;     // how high it is
depth = 28;       // how far it comes out from the wall
wall = 2.4;       // how thick the case is
button = 34;      // how big the button is across
w = max(width, button + 20, 46); h = max(height, 130); d = max(depth, 26); zb = h*0.36; c = w*0.32;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
module front(z) translate([0, -d/2, z]) rotate([90, 0, 0]) children();
module bell() { hull() { translate([0, 5]) circle(d = 13); translate([0, -5]) square([18, 1], center = true); } translate([0, -6.5]) square([24, 3], center = true); translate([0, 12]) circle(d = 5); translate([0, -10]) circle(d = 6); }
piece("case", "printed plastic", "#f5f2ea") { block(w, h, d, c); fillet(5, "front"); shell(wall, open = "back"); cut(1.5, "front") translate([0, h*0.72]) bell(); cut("wall", "front") for (i = [-3 : 3]) translate([i*5, h*0.13]) square([2.2, 12], center = true); }
piece("wall plate", "printed plastic", "#c9c3b4") translate([0, d/2 - wall/2, wall + 0.3]) difference() { block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, c - wall); for (s = [0.12, 0.84]) translate([0, 0, h*s]) rotate([90, 0, 0]) cylinder(d = 5, h = 9, center = true); }
piece("light ring", "bought", "#7fd6ff") front(zb) translate([0, 0, -wall - 1]) difference() { cylinder(d = button + 11, h = wall + 2.4); translate([0, 0, -1]) cylinder(d = button + 0.4, h = 20); }
piece("button", "bought", "#2b3a55") front(zb) { translate([0, 0, -9]) cylinder(d = button, h = 12); translate([0, 0, 3]) scale([1, 1, 0.12]) sphere(d = button); }
piece("speaker", "bought", "#2b2e33") front(h*0.13) translate([0, 0, -wall - 7]) cylinder(d = 28, h = 7);
piece("battery pack", "bought", "#3d6fb5") translate([0, d/2 - wall - 5, h*0.36]) cube([34, 10, 50], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - wall - 4, h*0.72]) cube([21, 8, 45], center = true);
