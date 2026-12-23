// Claw machine
// also: grabber machine, crane game, toy grabber, claw crane, prize machine
// Steer the claw with the joystick, press the button, and it drops to grab a toy. If it holds on, the toy falls down the chute to you.
place("desk");
width = 380;      // how wide it is
height = 640;     // how high it is
depth = 360;      // how deep it is
board = 9;        // how thick the wood is
fingers = 3;      // how many fingers there are on the claw
drop = 130;       // how far the claw hangs down
w = max(width, 330); d = max(depth, 310); h = max(height, 520); f = -d/2; zf = 190; zt = h - 76; iw = w - 2*board; id = d - 2*board; post = 18; cx = 66; cy = 0; yr = cy; c = ["#ff7ad0", "#ffc53d", "#46b8ff", "#6be07a", "#ff7a3d", "#9a6bff"];
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
for (s = [-1, 1]) piece("side", "plywood", "#e4372e") translate([s*(w - board)/2, 0, zf/2]) cube([board, d, zf], center = true);
piece("front", "plywood", "#e4372e") difference() { translate([0, f + board/2, zf/2]) cube([iw, board, zf], center = true); translate([-iw/2 + 62, f, 62]) cube([84, 60, 76], center = true); }
piece("back", "plywood", "#c99a62") translate([0, d/2 - board/2, h/2]) cube([iw, board, h], center = true);
piece("bottom", "plywood", "#c99a62") translate([0, 0, 12]) cube([iw, id, board], center = true);
piece("toy floor", "plywood", "#2b3a55") difference() { translate([0, 0, zf - board/2]) cube([iw, id, board], center = true); translate([-iw/2 + 62, f + board + 47, zf]) cube([84, 84, 60], center = true); }
piece("chute", "card", "#ffc53d") translate([-iw/2 + 62, f + board + 47, 0]) difference() { translate([0, 0, (zf + 34 + 26)/2]) cube([84, 84, zf + 34 - 26], center = true); translate([0, 0, 120]) cube([80, 80, 400], center = true); translate([0, -42, 62]) cube([80, 20, 76], center = true); }
piece("chute floor", "plywood", "#ffc53d") translate([-iw/2 + 62, f + board + 47, 21]) cube([79, 79, 9], center = true);
for (x = [-1, 1]) piece("post", "wood", "#fbf8f0") translate([x*(iw/2 - post/2), f + post/2, (zf + zt)/2]) cube([post, post, zt - zf], center = true);
for (s = [-1, 1]) piece("side window", "clear plastic", "#6f8790") translate([s*(w/2 - 1.5), 0, (zf + zt)/2]) cube([3, d, zt - zf], center = true);
piece("front window", "clear plastic", "#6f8790") translate([0, f + 1.5, (zf + zt)/2]) cube([iw - 2*post, 3, zt - zf], center = true);
piece("top box", "plywood", "#e4372e") difference() { translate([0, -board/2, zt + (h - zt)/2]) cube([w, d - board, h - zt], center = true); translate([0, -board/2, zt + (h - zt)/2 - board]) cube([w - 2*board, d - 2*board - board, h - zt], center = true); }
piece("name sign", "bought", "#ffd23d") front(0, zt + (h - zt)/2) translate([0, 0, 2]) cube([w - 40, 54, 4], center = true);
piece("letters", "bought", "#e4372e") front(0, zt + (h - zt)/2 - 14) translate([0, 0, 4]) for (i = [0 : 3]) translate([(i - 1.5)*42, 0, 0]) linear_extrude(1.4) text("GRAB"[i], size = 30, halign = "center");
for (s = [-1, 1]) piece("rail", "aluminium", "#c3c8cc") translate([s*(iw/2 - 12), -board/2, zt + 7]) cube([12, d - 3*board, 12], center = true);
slides([0, 1, 0], by = 60) { piece("bridge", "aluminium", "#8a8d90") translate([0, yr, zt - 5]) cube([iw - 8, 30, 12], center = true);
  slides([1, 0, 0], by = 60) { piece("carriage", "printed plastic", "#ffc53d") translate([cx, yr, zt - 27]) cube([64, 56, 32], center = true);
    piece("claw cord", "bought", "#26282c") translate([cx, cy, zt - 43 - drop + 40]) cylinder(d = 5, h = drop - 40);
    piece("claw head", "bought", "#c3c8cc") translate([cx, cy, zt - 43 - drop]) { translate([0, 0, 14]) cylinder(d1 = 46, d2 = 20, h = 27); cylinder(d = 46, h = 14); }
    for (i = [0 : fingers - 1]) piece("claw finger", "bought", "#dfe3e6") translate([cx, cy, zt - 43 - drop]) rotate(i*360/fingers + 30) rotate([90, 0, 0]) linear_extrude(9, center = true) polygon([[8, 0], [20, 0], [46, -32], [44, -62], [16, -82], [13, -76], [36, -58], [37, -34]]); } }
for (i = [0 : 10]) let(x = [-128, -66, 0, 64, 124, 4, 64, 122, -128, -62, 0][i]*(iw/362), y = [104, 108, 106, 110, 104, 46, -10, 44, 40, 46, -14][i]*(id/342)) piece("soft toy", "bought", c[i%6]) translate([x, y, zf + 25]) rotate(i*37) { sphere(d = 50); for (s = [-1, 1]) translate([s*17, 0, 20]) sphere(d = 20); translate([0, -22, -3]) scale([1, 0.7, 0.8]) sphere(d = 20); }
piece("control shelf", "plywood", "#fbf8f0") translate([40, f - 42, zf - 46]) cube([w - 130, 84, board], center = true);
for (s = [-1, 1]) piece("shelf bracket", "plywood", "#e4372e") translate([40 + s*(w - 160)/2, f, zf - 46 - board/2]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[0, 0], [-70, 0], [0, -52]]);
piece("joystick", "bought", "#26282c") translate([2, f - 42, zf - 46 + board/2]) { translate([0, 0, -board - 14]) cube([40, 34, 15], center = true); translate([0, 0, -board - 8]) cylinder(d = 10, h = board + 46); translate([0, 0, 46]) sphere(d = 30); cylinder(d = 34, h = 3); }
piece("arcade button", "bought", "#ffc53d") translate([84, f - 42, zf - 46 + board/2]) { translate([0, 0, -board - 14]) cylinder(d = 24, h = board + 15); cylinder(d = 36, h = 4); translate([0, 0, 4]) cylinder(d = 27, h = 6); }
piece("microcontroller board", "bought", "#1f6f4a") translate([60, 60, 16.5 + 7]) cube([54, 70, 14], center = true);
piece("power supply", "bought", "#8a8d90") translate([120, 100, 16.5 + 20]) cube([90, 60, 40], center = true);
