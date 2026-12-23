// Electronic drum pad
// also: drum pads, e-drum, digital drums, practice drum pad, percussion pad
// Hit a rubber pad with a stick. A thin disc under it feels the knock, and the board plays the sound of that drum.
place("desk");
pad = 128;        // how big the pads are
gap = 20;         // how far apart the pads are
back = 92;        // how high the back is
front = 46;       // how high the front is
board = 9;        // how thick the wood is
stick = 380;      // how long the drumsticks are
w = 2*pad + 3*gap + 2*board; strip = 62; d = w + strip; f = -d/2; hb = max(back, front + 20); a = atan((hb - front)/d); c = ["#ff5a4a", "#ffc53d", "#3f9fe0", "#5ec46a"]; q = (pad + gap)/2; ym = f + board + gap + pad + gap/2 - 2;
module top(x, y) translate([x, y, front + (hb - front)*(y - f)/d]) rotate([a, 0, 0]) children();
for (s = [-1, 1]) piece("side", "plywood", "#2b3a55") translate([s*(w - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[f, 0], [-f, 0], [-f, hb - board/cos(a)], [f, front - board/cos(a)]]);
for (s = [-1, 1]) piece(s < 0 ? "front" : "back", "plywood", "#2b3a55") translate([0, s*(d - board)/2, 0]) { z = (s < 0 ? front : hb) - board/cos(a) - (s < 0 ? 0 : board*tan(a)); translate([0, 0, z/2]) cube([w - 2*board, board, z], center = true); }
piece("top", "plywood", "#f1ece0") rotate([90, 0, 90]) linear_extrude(w, center = true) polygon([[f, front - board/cos(a)], [-f, hb - board/cos(a)], [-f, hb], [f, front]]);
for (i = [0 : 3]) translate([0, 0, 0]) top((i % 2 == 0 ? -q : q), ym + (i < 2 ? -q : q)*cos(a)) { piece("pad ring", "printed plastic", c[i]) difference() { cylinder(d = pad, h = 11, $fn = 48); translate([0, 0, -1]) cylinder(d = pad - 14, h = 20, $fn = 48); }
  piece("trigger pad", "rubber", "#33373d") { cylinder(d = pad - 14, h = 12, $fn = 48); translate([0, 0, 12]) cylinder(d1 = pad - 14, d2 = pad - 24, h = 2, $fn = 48); }
  piece("piezo disc", "bought", "#d8b43a") translate([0, 0, -board - 1.5]) cylinder(d = 27, h = 1.5); }
yc = -f - strip/2 - 4;
piece("display", "bought", "#8fd0f0") top(-w*0.2, yc) difference() { translate([0, 0, 2]) cube([80, 36, 10], center = true); translate([0, -7, 5.6]) linear_extrude(3) text("ROCK 1", size = 12, halign = "center"); }
for (i = [0 : 2]) piece("button", "bought", "#ff7a3d") top(w*0.08 + i*24, yc) { translate([0, 0, -board - 4]) cylinder(d = 11, h = board + 7); cylinder(d = 16, h = 1.4); }
piece("knob", "bought", "#26282c") top(w*0.37, yc) { difference() { cylinder(d = 30, h = 14); translate([0, 9, 14]) cube([2.4, 11, 2.4], center = true); } translate([0, 0, -board - 1]) cylinder(d = 7, h = board + 2); translate([0, 0, -board - 10]) cylinder(d = 17, h = 9); }
for (s = [0, 1]) piece("drumstick", "wood", "#e2bd86") top(s*34 - 6, ym - 8) translate([0, 0, 14 + 7.5]) rotate(-28 + s*9) rotate([90, 0, 0]) translate([0, 0, -stick/2]) { cylinder(d = 15, h = stick*0.72); translate([0, 0, stick*0.72]) cylinder(d1 = 15, d2 = 8, h = stick*0.22); translate([0, 0, stick*0.965]) scale([1, 1, 1.6]) sphere(d = 11); }
piece("microcontroller board", "bought", "#1f6f4a") translate([w*0.2, -f - board - 60, 13]) cube([70, 54, 14], center = true);
piece("bottom", "plywood", "#c99a62") translate([0, 0, 3]) cube([w - 2*board, d - 2*board, 6], center = true);
piece("power supply", "bought", "#26282c") translate([-w*0.2, -f - board - 40, 21]) cube([80, 50, 30], center = true);
piece("audio jack", "bought", "#dfe3e6") translate([w*0.2, -f, hb*0.45]) rotate([-90, 0, 0]) { cylinder(d = 14, h = 4); translate([0, 0, -board - 14]) cylinder(d = 9, h = board + 14); }
