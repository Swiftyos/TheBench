// Arcade cabinet
// also: arcade machine, video game cabinet, retro arcade, arcade game
// Stand in front and play with two sticks and big round buttons. A small computer inside runs the games, and the sign on top lights up.
place("floor");
width = 640;      // how wide it is
height = 1720;    // how high it is
depth = 740;      // how deep it is
board = 18;       // how thick the wood is
buttons = 3;      // how many pairs of buttons each player has
sign = 200;       // how high the lit sign is
w = max(width, 560); H = max(height, 1520); D = max(depth, 640); f = -D/2; iw = w - 2*board; deck = H*0.51; zs = H - sign;
side = [[-f, 0], [f + 110, 0], [f + 110, deck - 90], [f, deck - 40], [f, deck + 10], [f + 250, deck + 90], [f + 390, zs - 110], [f + 150, zs - 20], [f + 150, H], [-f, H]];
module slope(p, q, t) rotate([90, 0, 90]) linear_extrude(iw, center = true) { n = [q[1] - p[1], p[0] - q[0]]*(t/norm(q - p)); polygon([p, q, q + n, p + n]); }
module on(p, q, x, k, z) { v = q - p; translate([x, p[0] + v[0]*k, p[1] + v[1]*k]) rotate([atan2(v[1], v[0]), 0, 0]) translate([0, 0, z]) children(); }
A = [f + 14, deck - 4]; B = [f + 250, deck + 74]; C = [f + 251, deck + 75]; E = [f + 402, zs - 110];
for (s = [-1, 1]) { piece("side", "plywood", "#2b3a55") translate([s*(w - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon(side);
  for (i = [0 : 2]) piece("side sticker", "paper", ["#ff5a4a", "#ffc53d", "#3fb8a8"][i]) translate([s*(w/2 + 0.5), 0, 0]) rotate([90, 0, 90]) linear_extrude(1, center = true) intersection() { offset(-22) polygon(side); rotate(-38) translate([-D*0.62 - i*105, -900]) square([84, 3000]); } }
piece("control panel", "plywood", "#17181b") slope(A, B, board);
piece("panel front", "plywood", "#17181b") slope([f + 14, deck - 36], A, board);
piece("panel bottom", "plywood", "#17181b") slope([f + 118 + board, deck - 82], [f + 14 + board, deck - 40], 12);
piece("front", "plywood", "#17181b") translate([0, f + 118 + board/2, (deck - 40)/2 - 20]) cube([iw, board, deck - 90], center = true);
piece("coin door", "bought", "#4a4f57") translate([0, f + 118, deck*0.4]) rotate([90, 0, 0]) difference() { translate([-120, -150, 0]) cube([240, 300, 8]); for (s = [-1, 1]) translate([s*52, 40, 4]) cube([46, 76, 12], center = true); }
for (s = [-1, 1]) piece("light", "bought", "#ff3b3b") translate([s*52, f + 114, deck*0.4 + 40]) cube([44, 6, 74], center = true);
piece("screen frame", "plywood", "#17181b") difference() { slope(C, E, 12); on(C, E, 0, 0.5, 0) cube([iw - 130, norm(E - C) - 130, 90], center = true); }
piece("display", "bought", "#6fb7e8") on(C, E, 0, 0.5, -34) difference() { cube([iw - 80, norm(E - C) - 70, 44], center = true); translate([0, 0, 19]) linear_extrude(9) { for (r = [0 : 3], i = [-4 : 4]) translate([i*42, 40 + r*24]) square([36, 16], center = true); translate([30, -96]) square([84, 13], center = true); translate([-26, -28]) circle(d = 20); } }
piece("speaker panel", "plywood", "#17181b") slope([f + 402, zs - 104], [f + 166, zs - 14], 12);
for (s = [-1, 1]) piece("speaker", "bought") on([f + 402, zs - 104], [f + 166, zs - 14], s*iw*0.3, 0.5, -11.5) rotate([180, 0, 0]) translate([0, 0, -30.5]) cylinder(d = 100, h = 30);
piece("sign", "clear plastic", "#ffd23d") translate([0, f + 163, H - sign/2 - 6]) cube([iw, 5, sign - 30], center = true);
for (i = [0 : 5]) piece("letter", "paper", "#d8372d") translate([(i - 2.5)*iw*0.15, f + 160.5, H - sign*0.75]) rotate([90, 0, 0]) linear_extrude(1) text("ARCADE"[i], size = sign*0.44, halign = "center");
piece("LED strip", "bought", "#fff3c4") translate([0, f + 220, H - sign/2 - 6]) cube([iw, 3, 10], center = true);
piece("sign back", "plywood", "#c99a62") translate([0, f + 227.5, H - sign/2 - 6]) cube([iw, 12, sign - 26], center = true);
piece("top", "plywood", "#2b3a55") translate([0, f + 150 + (D - 150)/2, H - board/2]) cube([iw, D - 150, board], center = true);
piece("bottom", "plywood", "#c99a62") translate([0, 60, 60]) cube([iw, D - 160, board], center = true);
piece("back door", "plywood", "#c99a62") translate([0, -f - board/2, H/2]) cube([iw, board, H - 2*board - 80], center = true);
for (s = [-1, 1]) { piece("joystick", "bought", "#e4372e") on(A, B, s*iw*0.36 - iw*0.06, 0.52, 0) { translate([0, 0, 60]) sphere(d = 36); translate([0, 0, -board - 1]) cylinder(d = 11, h = board + 50); translate([-32, -32, -board - 26]) cube([64, 64, 26]); }
  for (i = [0 : buttons - 1], r = [0, 1]) piece("arcade button", "bought", ["#ffd23d", "#3fb8ff", "#6fdc6f", "#ff8a3d"][i % 4]) on(A, B, s*iw*0.36 - iw*0.06 + iw*0.115 + i*iw*0.066, 0.36 + r*0.24 + i*0.03, 0) { translate([0, 0, -board - 20]) cylinder(d = 24, h = board + 20); cylinder(d = 34, h = 5); translate([0, 0, 5]) cylinder(d = 26, h = 4); } }
piece("computer board", "bought", "#1f6f4a") translate([-iw*0.2, 40, 60 + board/2 + 10]) cube([120, 100, 20], center = true);
piece("power supply", "bought", "#8a8d90") translate([iw*0.22, 40, 60 + board/2 + 30]) cube([110, 160, 60], center = true);
