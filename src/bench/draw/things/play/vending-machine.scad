// Vending machine
// also: snack machine, small vending machine, sweet machine, drinks machine, snack dispenser
// Pick a snack and press its button. A motor turns the wire spiral behind it, and the snack is pushed off the edge and falls into the tray.
place("desk");
width = 400;      // how wide it is
height = 560;     // how high it is
depth = 300;      // how deep it is
shelves = 3;      // how many shelves there are
across = 3;       // how many snacks there are side by side
board = 9;        // how thick the wood is
w = max(width, 330); h = max(height, 440); d = max(depth, 250); f = -d/2; side = 104; ww = w - 2*board - side; xw = -w/2 + board + ww/2; xp = w/2 - board - side/2; zt = 122; hw = h - board - zt; sh = (hw - 10)/shelves; bay = ww/across; run = d - 2*board - 74; c = ["#ffc53d", "#46b8ff", "#6be07a", "#ff7ad0", "#ff9a3d", "#9a6bff", "#e4372e"]; coil = min(bay - 22, sh - 34, 62);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
for (s = [-1, 1]) piece("side", "plywood", "#e4372e") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h], center = true);
for (z = [board/2, h - board/2]) piece(z < h/2 ? "bottom" : "top", "plywood", "#e4372e") translate([0, 0, z]) cube([w - 2*board, d, board], center = true);
piece("back", "plywood", "#c99a62") translate([0, d/2 - board/2, h/2]) cube([w - 2*board, board, h - 2*board], center = true);
piece("divider", "plywood", "#fbf8f0") translate([w/2 - board - side + board/2, -board/2 + 1.5, h/2]) cube([board, d - board - 3, h - 2*board], center = true);
piece("lower front", "plywood", "#e4372e") difference() { front(xw, board + (zt - board)/2) translate([0, 0, -board/2]) cube([ww, zt - board, board], center = true); front(xw, 62) cube([ww - 40, 66, 60], center = true); }
piece("flap", "clear plastic", "#4a4f5c") front(xw, 62) translate([0, 0, -board/2 - 1]) cube([ww - 41, 65, 3], center = true);
piece("catch tray", "printed plastic", "#26282c") translate([xw, f + board + 40, 0]) rotate([90, 0, 90]) linear_extrude(ww - 2, center = true) polygon([[-39, board], [-39, board + 14], [-36, board + 14], [-36, board + 3], [30, board + 40], [30, board + 37], [-30, board]]);
piece("control panel", "plywood", "#fbf8f0") difference() { front(xp + board/2, h/2) translate([0, 0, -board/2]) cube([side - board, h - 2*board, board], center = true); front(xp + board/2, h - 92) cube([72, 32, 60], center = true); }
piece("window", "clear plastic", "#6f8790") front(xw, zt + hw/2) translate([0, 0, -1.5]) cube([ww - 0.5, hw - 0.5, 3], center = true);
for (j = [0 : shelves - 1]) let(z = zt + 4 + j*sh) { piece("shelf", "plywood", "#fbf8f0") translate([xw, d/2 - board - (run + 26)/2, z]) cube([ww - 1, run + 26, 6], center = true);
  piece("shelf edge", "bought", "#ffc53d") translate([xw, d/2 - board - run - 26 - 1.5, z]) cube([ww - 1, 3, 16], center = true);
  for (i = [0 : across - 1]) let(x = xw + (i - (across - 1)/2)*bay) { turns([x, 0, z + 3 + coil/2], [0, 1, 0]) piece("wire spiral", "bought", "#c3c8cc") translate([x, d/2 - board - 24, z + 3 + coil/2]) rotate([90, 0, 0]) { for (k = [0 : 39]) hull() { rotate(k*45) translate([coil/2 - 1.6, 0, k*(run - 6)/40]) sphere(d = 3.2, $fn = 6); rotate((k + 1)*45) translate([coil/2 - 1.6, 0, (k + 1)*(run - 6)/40]) sphere(d = 3.2, $fn = 6); } translate([0, 0, 0]) hull() { cylinder(d = 8, h = 3); translate([coil/2 - 1.6, 0, 0]) cylinder(d = 3.2, h = 3); } }
    piece("gear motor", "bought", "#ffd23d") translate([x, d/2 - board - 12, z + 3 + coil/2]) cube([19, 24, 40], center = true);
    piece("snack bag", "bought", c[(i*2 + j*3)%7]) translate([x, d/2 - board - 24 - run*0.86, z + 3]) hull() { translate([0, 0, 1]) cube([coil*0.72, 6, 2], center = true); translate([0, 0, coil*0.6]) scale([1, 0.42, 1]) sphere(d = coil*0.8); translate([0, 0, coil*1.16]) cube([coil*0.74, 3, 2], center = true); } } }
piece("display", "bought", "#bfe6ff") front(xp + board/2, h - 92) difference() { translate([0, 0, -5]) cube([71.6, 31.6, 10], center = true); translate([0, -8, -1.2]) linear_extrude(4) text("PICK", size = 15, halign = "center"); }
for (j = [0 : shelves - 1], i = [0 : across - 1]) piece("button", "bought", c[(i*2 + j*3)%7]) front(xp + board/2 + (i - (across - 1)/2)*(72/across), h - 150 - (shelves - 1 - j)*26) { translate([0, 0, -board - 5]) cylinder(d = 11, h = board + 6); cylinder(d = 17, h = 4); }
piece("coin plate", "bought", "#c3c8cc") front(xp + board/2, h*0.32) difference() { translate([0, 0, 1.5]) cube([44, 56, 3], center = true); translate([0, 6, 0]) cube([4, 28, 20], center = true); }
piece("microcontroller board", "bought", "#1f6f4a") translate([xp + board/2, d/2 - board - 7, 120]) cube([54, 14, 70], center = true);
piece("power supply", "bought", "#8a8d90") translate([xp + board/2, d/2 - board - 50, board + 20]) cube([60, 90, 40], center = true);
