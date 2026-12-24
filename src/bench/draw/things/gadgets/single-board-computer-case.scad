// Single-board computer case
// also: computer case, small computer case, mini computer, board case, computer box, home server
// A snug case for a computer the size of a playing card. The fan on top keeps it cool, and the plugs fit through holes in the sides.
place("desk");
board_length = 86; // how long the board is
board_width = 57; // how wide the board is
height = 34;      // how high it is
wall = 2.4;       // how thick the walls are
fan = 40;         // how big the fan is
corner = 7;       // how round the corners are
gap = 2; w = max(board_length, 80) + 2*(wall + gap); d = max(board_width, fan + 12) + 2*(wall + gap); h = max(height, 33); post = 4; z = wall + post; f = -d/2; pc = z + 1.6; m = [d/2, 40];
module slab(w, d, h, c) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(d/2 - c)]) circle(r = max(c, 0.5), $fn = 32);
module plugs(o) { for (y = [-1, 0, 1]) translate([w/2 - 9, y*18.4, pc + 7.6]) cube([20 + 9*o, 14 + 2*o, 15 + o], center = true); }
piece("case", "printed plastic", "#e4372e") difference() { slab(w, d, h - 3, corner); translate([0, 0, wall]) slab(w - 2*wall, d - 2*wall, h, corner - 2); translate([w/2, 0, pc + 7.6]) cube([20, 52.4, 16.4], center = true); translate([-w*0.32, f, pc + 2]) cube([11, 20, 6], center = true); for (x = [-8, 8]) translate([x, f, pc + 2]) cube([9, 20, 6], center = true); for (i = [-3 : 3]) translate([i*8, d/2, h*0.5]) cube([3.4, 20, h*0.44], center = true); }
piece("lid", "printed plastic", "#f5f2ea") translate([0, 0, h - 3]) difference() { slab(w, d, 3, corner); for (a = [0 : 45 : 315]) rotate(a) translate([fan*0.29, 0, 0]) hull() { translate([-fan*0.12, 0, -1]) cylinder(d = 4.4, h = 9); translate([fan*0.1, 0, -1]) cylinder(d = 6, h = 9); } }
piece("fan", "bought", "#26282c") translate([0, 0, h - 3 - 10]) difference() { translate([0, 0, 5]) cube([fan, fan, 10], center = true); translate([0, 0, -1]) difference() { cylinder(d = fan - 3, h = 20, $fn = 40); cylinder(d = fan*0.42, h = 30); for (a = [0 : 60 : 300]) rotate(a) translate([0, -1.5, 0]) cube([fan/2, 3, 30]); } }
for (x = [-1, 1], y = [-1, 1]) piece("post", "printed plastic", "#e4372e") translate([x*(w/2 - wall - gap - 4), y*(d/2 - wall - gap - 4), wall]) cylinder(d = 7, h = post);
piece("computer board", "bought", "#1f6f4a") translate([0, 0, z + 0.8]) cube([w - 2*(wall + gap), d - 2*(wall + gap), 1.6], center = true);
for (y = [-1, 0, 1]) piece(y == 0 ? "network plug" : "USB socket", "bought", y == 0 ? "#dfe3e6" : "#4f9be0") translate([w/2 - 9.4, y*17.4, pc + 7.5]) difference() { cube([21, 16.8, 15], center = true); for (s = [-1, 1]) translate([14, 0, s*3.6]) cube([20, 12.4, 5], center = true); }
piece("power socket", "bought", "#c3c8cc") translate([-w*0.32, f + wall + 3, pc + 2]) cube([10, 9, 4], center = true);
for (x = [-8, 8]) piece("screen socket", "bought", "#c3c8cc") translate([x, f + wall + 3, pc + 2]) cube([8, 9, 4], center = true);
piece("LED", "bought", "#6be07a") translate([w*0.36, f, h - 11]) rotate([90, 0, 0]) { translate([0, 0, -7]) cylinder(d = 4, h = 7); sphere(d = 4); }
piece("power button", "bought", "#ffc53d") translate([-w*0.32, f, h - 11]) rotate([90, 0, 0]) { translate([0, 0, -7]) cylinder(d = 8, h = 8); cylinder(d = 11, h = 2); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 13), y*(d/2 - 13), -3]) cylinder(d = 11, h = 3);
