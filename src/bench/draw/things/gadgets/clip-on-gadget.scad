// Clip-on gadget
// also: belt clip gadget, clip-on device, clip light, wearable clip, pocket clip gadget
// A small gadget that clips to a belt, a strap or a pocket. Press the front, and the ring round the button lights up.
place("body");
width = 46;       // how wide it is
height = 66;      // how high it is
depth = 17;       // how thick it is
wall = 2;         // how thick the case is
gap = 4;          // how much cloth fits under the clip
w = max(width, 41); h = max(height, 59); d = max(depth, 15.5); ring = w*0.62; z = h - w*0.46;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
piece("case", "printed plastic", "#ff7a3d") { block(w, h, d, 16); fillet(5, "front"); shell(wall, open = "back"); hole(ring, [0, z], from = "front", depth = "wall"); }
piece("back", "printed plastic", "#2b3a55") translate([0, d/2 + 1, 0]) { block(w, h, 2, 16); fillet(1.5, "back"); }
piece("light ring", "clear plastic", "#fff3c4") translate([0, -d/2 + 1.5, z]) rotate([90, 0, 0]) difference() { cylinder(d = ring, h = 5, center = true); cylinder(d = ring*0.68, h = 9, center = true); }
piece("button", "bought", "#f3efe6") translate([0, -d/2 + 1.5, z]) rotate([90, 0, 0]) { cylinder(d = ring*0.68, h = 7, center = true); translate([0, 0, -5]) cube([12, 12, 4], center = true); }
for (a = [0 : 90 : 270]) piece("LED", "bought", "#ffe28a") translate([0, -d/2 + 5, z]) rotate([0, a + 45, 0]) translate([ring*0.41, 0, 0]) cube([4, 2, 4], center = true);
piece("battery pack", "bought", "#3d6fb5") translate([0, d/2 - 2.5, h*0.33]) cube([30, 5, 34], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - 2.5, h*0.8]) cube([21, 5, 17], center = true);
piece("belt clip", "bought", "#c9ccd0") translate([0, d/2 + 2, 0]) { translate([-w*0.2, 0, h - 20]) cube([w*0.4, gap + 1.5, 6]); hull() { translate([-w*0.2, gap, h - 14.1]) cube([w*0.4, 1.5, 0.1]); translate([0, gap + 1.5, w*0.2 + 4]) rotate([90, 0, 0]) cylinder(d = w*0.4, h = 1.5); } translate([-w*0.2, gap - 2, w*0.2 + 6]) cube([w*0.4, 2.5, 2]); }
