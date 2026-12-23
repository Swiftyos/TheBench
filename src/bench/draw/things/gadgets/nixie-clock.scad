// Nixie clock
// also: tube clock, glowing tube clock, steampunk clock, vintage number clock
// A wooden base with a row of clear tubes. An orange number made of tiny lights glows in each, like the old neon tubes, but without their high voltage.
place("desk");
width = 236;      // how wide the base is
depth = 84;       // how deep the base is
height = 38;      // how high the base is
tube = 36;        // how wide each tube is
tube_height = 78; // how high each tube is
digits = 4;       // how many numbers there are
wall = 9; pitch = tube + 12; w = max(width, digits*pitch + 34); d = max(depth, 66); h = max(height, 34); t = "12304567";
module soft(w, d, h, c) hull() { linear_extrude(h - 5) offset(c) square([w - 2*c, d - 2*c], center = true); linear_extrude(h) offset(c - 4) square([w - 2*c, d - 2*c], center = true); }
piece("base", "hardwood", "#7a4a2a") difference() { soft(w, d, h, 10); translate([0, 0, -1]) linear_extrude(h - wall + 1) square([w - 2*wall - 6, d - 2*wall], center = true); }
piece("bottom", "plywood", "#c99a62") translate([0, 0, 1.5]) cube([w - 2*wall - 6, d - 2*wall, 3], center = true);
for (i = [0 : digits - 1]) translate([(i - (digits - 1)/2)*pitch + (i < digits/2 ? -5 : 5), -4, h]) {
  piece("brass ring", "bought", "#d8b43a") difference() { cylinder(d = tube + 7, h = 5); translate([0, 0, -1]) cylinder(d = tube, h = 9); }
  piece("tube", "clear plastic", "#e6d2ba") difference() { union() { cylinder(d = tube, h = tube_height - tube/2); translate([0, 0, tube_height - tube/2]) sphere(d = tube); } translate([0, 0, -1]) cylinder(d = tube - 4, h = tube_height - tube/2 + 1); translate([0, 0, tube_height - tube/2]) sphere(d = tube - 4); translate([0, 0, -tube]) cube(2*tube, center = true); }
  piece("digit holder", "printed plastic", "#1d1a18") difference() { cylinder(d = tube - 4.6, h = tube_height*0.76); translate([0, 0, -1]) cylinder(d = tube - 8, h = tube_height); translate([-tube, -tube*2 + 1, -1]) cube([tube*2, tube*2, tube_height*2]); }
  piece("digit display", "bought", "#ff7a1f") { cylinder(d = tube*0.5, h = 4); translate([0, 1, 3]) rotate([90, 0, 0]) linear_extrude(2.4) { translate([0, tube_height*0.16]) text(t[i], size = tube_height*0.46, halign = "center"); square([3, tube_height*0.2]); } }
}
for (z = [0.3, 0.56]) piece("LED", "bought", "#ff7a1f") translate([0, -4, h + (z > 0.4 ? 19 : 0)]) { if (z < 0.4) cylinder(d = 3, h = 14); translate([0, 0, z < 0.4 ? 15 : 0]) sphere(d = 8); if (z > 0.4) translate([0, 0, 3]) cylinder(d = 3, h = 10); }
piece("clock board", "bought", "#1f6f4a") translate([0, 0, h - wall - 3]) cube([w - 60, d - 2*wall - 6, 6], center = true);
piece("microcontroller board", "bought", "#1c5d99") translate([-w*0.22, 0, 7]) cube([51, 21, 8], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.24, d/2 - 5, 9]) cube([9, 11, 6], center = true);
for (s = [-1, 1]) piece("button", "bought", "#d8b43a") translate([w*0.24 + s*12 - 40, d/2, h*0.45]) rotate([-90, 0, 0]) { translate([0, 0, -wall - 2]) cylinder(d = 8, h = wall + 5); cylinder(d = 12, h = 1.6); }
