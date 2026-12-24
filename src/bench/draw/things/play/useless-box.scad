// Useless box
// also: box that switches itself off, leave-me-alone box, funny box, joke machine
// Flip the switch on, and the lid opens, a finger comes out, and it switches itself off again. That's all it does.
place("desk");
width = 176;      // how wide it is
depth = 124;      // how deep it is
height = 92;      // how high it is
board = 6;        // how thick the wood is
open = 38;        // how far the lid is open, degrees
finger = 20;      // how wide the finger is
w = max(width, 166); d = max(depth, 108); h = max(height, 84); f = -d/2; ym = 4; zp = h - 30; yp = 34; ys = f + 26; iw = w - 2*board; fx = 0; r1 = yp - ys; r2 = 30;
for (s = [-1, 1]) piece("side", "plywood", "#ffc53d") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h], center = true);
for (s = [-1, 1]) piece(s < 0 ? "front" : "back", "plywood", "#ffc53d") translate([0, s*(d - board)/2, h/2]) cube([iw, board, h], center = true);
piece("bottom", "plywood", "#c99a62") translate([0, 0, board/2]) cube([iw, d - 2*board, board], center = true);
piece("fixed lid", "plywood", "#2b3a55") translate([0, (f + ym)/2, h + board/2]) difference() { cube([w, ym - f, board], center = true); translate([fx, (ym - f)/2, 0]) cube([finger + 8, 26, 20], center = true); }
opens([0, d/2 - board/2, h], [1, 0, 0], by = open) translate([0, d/2, h]) rotate([-open, 0, 0]) piece("flap", "plywood", "#2b3a55") translate([0, -(d/2 - ym)/2, board/2]) cube([w, d/2 - ym - 1, board], center = true);
for (s = [-1, 1]) piece("hinge", "bought", "#c3c8cc") translate([s*w*0.3, d/2, h]) rotate([0, 90, 0]) cylinder(d = 6, h = 34, center = true);
piece("toggle switch", "bought", "#c3c8cc") translate([0, ys, h + board]) { translate([0, 0, -board - 15]) cube([13, 20, 16], center = true); translate([0, 0, -board - 8]) cylinder(d = 11, h = board + 9); cylinder(d = 19, h = 3); rotate([-20, 0, 0]) cylinder(d1 = 6, d2 = 10, h = 30); }
piece("switch plate", "bought", "#e4372e") translate([0, ys, h + board + 0.6]) difference() { cube([40, 40, 1.2], center = true); cylinder(d = 19.4, h = 9, center = true); }
turns([0, yp, zp], [1, 0, 0]) piece("finger", "printed plastic", "#ff9a7a") translate([0, yp, zp]) rotate([90, 0, 90]) { linear_extrude(finger*0.7, center = true) difference() { union() { circle(d = 26); hull() { circle(d = 18); translate([4, 40]) circle(d = 18); } hull() { translate([4, 40]) circle(d = 18); translate([-24, 62]) circle(d = 18); } hull() { translate([-24, 62]) circle(d = 18); translate([-38, 56]) circle(d = 15); } } circle(d = 6); } }
piece("servo", "bought", "#3d6fb5") translate([finger*0.35 + 14.5, yp, zp]) { cube([29, 20, 40], center = true); rotate([0, 90, 0]) translate([0, 0, -14.5 - finger*0.7]) cylinder(d = 6, h = finger*0.7 + 1); }
piece("servo post", "wood", "#c99a62") translate([finger*0.35 + 14.5, yp, (board + zp - 20)/2]) cube([44, 34, zp - 20 - board], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.26, 4, board + 4]) cube([51, 21, 8], center = true);
piece("battery box", "bought", "#26282c") translate([w*0.24 + 6, f + board + 30, board + 8]) cube([62, 58, 16], center = true);
for (s = [-1, 1]) piece("eye", "bought", "#fbf8f0") translate([s*22, f, h*0.62]) rotate([90, 0, 0]) cylinder(d = 26, h = 3);
for (s = [-1, 1]) piece("pupil", "bought", "#1b1c20") translate([s*22 + 4, f - 3, h*0.62 + 4]) rotate([90, 0, 0]) cylinder(d = 12, h = 1.6);
piece("mouth", "bought", "#1b1c20") translate([0, f, h*0.24]) rotate([90, 0, 0]) linear_extrude(1.6) hull() for (s = [-1, 1]) translate([s*20, 0]) circle(d = 5);
