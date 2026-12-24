// Smart lamp
// also: colour-changing lamp, mood lamp, RGB lamp, wifi lamp, rainbow lamp
// A tall lamp made of rings that each glow in their own colour. Turn the knob on the base, or tell it from your phone, and the colours change.
place("desk");
across = 104;     // how wide the lamp is
ring = 34;        // how high each ring is
rings = 6;        // how many rings of light there are
base_height = 58; // how high the base is
wall = 2.4;       // how thick the walls are
R = max(across, 84)/2; h = max(base_height, 46); top = h + rings*ring; c = ["#ff5a4a", "#ff9a3d", "#ffd84a", "#6fdc8f", "#58b8ff", "#9a7bff", "#ff7bc8", "#ff5a4a"];
piece("base", "printed plastic", "#f1ece0") difference() { hull() { cylinder(r = R + 6, h = 4); translate([0, 0, h - 8]) cylinder(r = R + 6, h = 4); cylinder(r = R + 2, h = h); } translate([0, 0, -1]) cylinder(r = R + 6 - wall - 1.5, h = h - 2*wall + 1); cylinder(d = 24, h = 2*h); for (a = [-30 : 6 : 30]) rotate(a) translate([-R - 6, 0, h*0.45]) cube([14, 2.4, h*0.4], center = true); }
piece("bottom", "printed plastic", "#c9c3b4") cylinder(r = R + 6 - wall - 1.8, h = 3);
for (i = [0 : rings - 1]) piece("light ring", "clear plastic", c[i % 8]) translate([0, 0, h + i*ring]) difference() { cylinder(r = R, h = ring); translate([0, 0, -1]) cylinder(r = R - 3, h = ring + 2); }
piece("core", "PVC pipe", "#f7f5ef") translate([0, 0, h - 2*wall]) difference() { cylinder(d = 40, h = rings*ring + 2*wall); translate([0, 0, -1]) cylinder(d = 36, h = rings*ring + 9); }
for (a = [0 : 60 : 300]) piece("LED strip", "bought", "#fff3c4") rotate(a) translate([21.5, 0, h + rings*ring/2]) cube([3, 10, rings*ring - 8], center = true);
piece("cap", "printed plastic", "#f1ece0") translate([0, 0, top]) { cylinder(r = R, h = 3); translate([0, 0, 3]) cylinder(r1 = R, r2 = R - 5, h = 5); translate([0, 0, -6]) difference() { cylinder(r = R - 3.3, h = 6); translate([0, 0, -1]) cylinder(r = R - 6, h = 8); } }
piece("knob", "bought", "#ff7a3d") translate([0, -R - 6, h*0.48]) rotate([90, 0, 0]) { translate([0, 0, 0.5]) cylinder(d = 26, h = 14); translate([0, 0, -6]) cylinder(d = 7, h = 7); translate([0, 0, -14]) cylinder(d = 17, h = 9); }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, 14, 7]) cube([51, 21, 8], center = true);
piece("USB socket", "bought", "#8a8d90") translate([0, R + 1, 6]) cube([9, 12, 6], center = true);
