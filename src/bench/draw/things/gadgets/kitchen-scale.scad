// Kitchen scale
// also: digital scale, food scale, weighing scale, baking scale, balance
// The plate rests on a metal bar that bends a tiny bit under a weight. The board measures the bend and shows it in grams.
place("desk");
width = 176;      // how wide the scale is
length = 226;     // how long the scale is
height = 30;      // how high the body is
plate = 156;      // how wide the plate is
wall = 2.4;       // how thick the walls are
corner = 24;      // how round the corners are
w = max(width, plate + 12, 130); L = max(length, plate + 60, 180); h = max(height, 27); yp = L/2 - plate/2 - 8; f = -L/2;
module slab(o, z, h) translate([0, 0, z]) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(L/2 - corner)]) circle(r = corner + o, $fn = 32);
piece("body", "printed plastic", "#58b0a6") difference() { hull() { slab(0, 3, h - 7); slab(-4, 3, h - 3); } hull() { slab(-wall, 2, h - 6 - wall); slab(-4 - wall, 2, h - 2 - wall); } translate([-w*0.12, f + 27, h]) cube([72, 26, 4*wall], center = true); translate([0, yp + 28, h]) cylinder(d = 34, h = 20, center = true); }
piece("bottom", "printed plastic", "#2b3a55") slab(0, 0, 3);
piece("display", "bought", "#d9ead0") difference() { translate([-w*0.12, f + 27, h - wall - 2.5]) cube([80, 32, 5], center = true); translate([-w*0.12, f + 20, h - wall - 1.3]) linear_extrude(4) text("250 G", size = 14, halign = "center"); }
for (i = [0, 1]) piece("button", "bought", i == 0 ? "#f5f2ea" : "#ff6b4a") translate([w*0.24 + i*24, f + 27, h]) { translate([0, 0, -9]) cylinder(d = 13, h = 11.5); cylinder(d = 17, h = 1.4); }
piece("weight sensor", "bought", "#c3c8cc") translate([0, yp, 3]) { translate([-6.5, -40, 5]) cube([13, 80, 13]); translate([-10, -40, 0]) cube([20, 26, 5]); }
piece("post", "printed plastic", "#2b3a55") translate([0, yp + 28, 21]) cylinder(d = 26, h = h - 14);
piece("plate", "steel", "#d5dadd") translate([0, yp, h + 7]) { cylinder(d = plate, h = 1.5, $fn = 60); translate([0, 0, -5]) difference() { cylinder(d = plate, h = 6, $fn = 60); translate([0, 0, -1]) cylinder(d = plate - 3, h = 8, $fn = 60); } }
piece("battery box", "bought", "#26282c") translate([w/2 - wall - 26, yp + 6, 11]) cube([31, 58, 16], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-w/2 + wall + 24, yp + 6, 7]) cube([21, 51, 8], center = true);
holds(5, "food", "plate");
