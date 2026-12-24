// Mini arcade
// also: tabletop arcade, desktop arcade machine, bartop arcade, small arcade cabinet
// An arcade machine small enough for a table. A small computer inside runs the games, and you play with a stick and big round buttons.
place("desk");
width = 330;      // how wide it is
height = 430;     // how high it is
depth = 330;      // how deep it is
board = 12;       // how thick the wood is
buttons = 3;      // how many pairs of buttons there are
sign = 74;        // how high the lit sign is
w = max(width, 280); H = max(height, 370); D = max(depth, 290); f = -D/2; iw = w - 2*board; zs = H - sign;
side = [[-f, 0], [f, 0], [f, 56], [f + 130, 92], [f + 196, zs - 46], [f + 96, zs - 6], [f + 96, H], [-f - 40, H], [-f, H*0.62]];
module slope(p, q, t) rotate([90, 0, 90]) linear_extrude(iw, center = true) { n = [q[1] - p[1], p[0] - q[0]]*(t/norm(q - p)); polygon([p, q, q + n, p + n]); }
module on(p, q, x, k, z) { v = q - p; translate([x, p[0] + v[0]*k, p[1] + v[1]*k]) rotate([atan2(v[1], v[0]), 0, 0]) translate([0, 0, z]) children(); }
A = [f + 8, 50]; B = [f + 130, 84]; C = [f + 131, 85]; E = [f + 201, zs - 44];
for (s = [-1, 1]) { piece("side", "plywood", "#e4372e") translate([s*(w - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon(side);
  for (i = [0 : 1]) piece("side sticker", "paper", ["#ffc53d", "#fbf8f0"][i]) translate([s*(w/2 + 0.5), 0, 0]) rotate([90, 0, 90]) linear_extrude(1, center = true) intersection() { offset(-11) polygon(side); rotate(-38) translate([-D*0.5 - i*52, -400]) square([38, 1400]); } }
piece("control panel", "plywood", "#17181b") slope(A, B, board);
piece("front", "plywood", "#17181b") translate([0, f + 8 + board/2, 18]) cube([iw, board, 36], center = true);
piece("screen frame", "plywood", "#17181b") difference() { slope(C, E, 6); on(C, E, 0, 0.5, 0) cube([iw - 64, norm(E - C) - 50, 60], center = true); }
piece("display", "bought", "#6fb7e8") on(C, E, 0, 0.5, -14) difference() { cube([iw - 40, norm(E - C) - 24, 16], center = true); translate([0, 0, 6]) linear_extrude(5) { for (r = [0 : 2], i = [-4 : 4]) translate([i*21, 28 + r*13]) square([18, 9], center = true); translate([14, -56]) square([42, 7], center = true); translate([-12, -16]) circle(d = 11); } }
piece("speaker panel", "plywood", "#17181b") slope([f + 201, zs - 40], [f + 106, zs - 2], 6);
piece("speaker", "bought") on([f + 201, zs - 40], [f + 106, zs - 2], 0, 0.5, -5.5) rotate([180, 0, 0]) translate([0, 0, -20.5]) cylinder(d = 57, h = 20);
piece("sign", "clear plastic", "#ffd23d") translate([0, f + 104.5, H - sign/2 - 4]) cube([iw, 3, sign - 14], center = true);
for (i = [0 : 3]) piece("letter", "paper", "#26282c") translate([(i - 1.5)*iw*0.17, f + 103, H - sign*0.76]) rotate([90, 0, 0]) linear_extrude(1) text("PLAY"[i], size = sign*0.46, halign = "center");
piece("LED strip", "bought", "#fff3c4") translate([0, f + 134, H - sign/2 - 4]) cube([iw, 3, 10], center = true);
piece("sign back", "plywood", "#c99a62") translate([0, f + 138.5, H - sign/2 - 4]) cube([iw, 6, sign - 12], center = true);
piece("top", "plywood", "#e4372e") translate([0, (f + 96 - f - 40)/2, H - board/2]) cube([iw, D - 136, board], center = true);
piece("bottom", "plywood", "#c99a62") translate([0, 8 + board/2, board/2]) cube([iw, D - 16 - board, board], center = true);
piece("back door", "plywood", "#c99a62") translate([0, -f - board/2, H*0.31 + board/2]) cube([iw, board, H*0.62 - board], center = true);
piece("back slope", "plywood", "#c99a62") slope([-f - 40, H - board], [-f, H*0.62], 6);
piece("joystick", "bought", "#ffd23d") on(A, B, -iw*0.3, 0.55, 0) { translate([0, 0, 46]) sphere(d = 32); translate([0, 0, -board - 1]) cylinder(d = 10, h = board + 40); translate([-30, -30, -board - 22]) cube([60, 60, 22]); }
for (i = [0 : buttons - 1], r = [0, 1]) piece("arcade button", "bought", ["#3fb8ff", "#6fdc6f", "#ff8a3d", "#fbf8f0"][(i + r) % 4]) on(A, B, -iw*0.02 + i*iw*0.14, 0.34 + r*0.34 + i*0.03, 0) { translate([0, 0, -board - 18]) cylinder(d = 24, h = board + 18); cylinder(d = 33, h = 4); translate([0, 0, 4]) cylinder(d = 25, h = 4); }
piece("computer board", "bought", "#1f6f4a") translate([-iw*0.2, 60, board + 10]) cube([86, 58, 20], center = true);
piece("USB socket", "bought", "#8a8d90") translate([iw*0.2, -f - 7, 44]) cube([9, 16, 6], center = true);
