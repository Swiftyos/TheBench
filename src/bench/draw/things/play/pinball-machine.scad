// Pinball machine
// also: pinball, flipper game, pinball table, bumper game
// Pull the plunger to shoot the ball. The buttons on the sides flick the flippers, and every bumper it hits gives you points on the lit board.
place("floor");
width = 540;      // how wide it is
length = 1100;    // how long it is
legs = 700;       // how high the legs are
board = 15;       // how thick the wood is
bumpers = 3;      // how many bumpers there are
score = 520;      // how high the lit board is
w = max(width, 480); L = max(length, 900); f = -L/2; iw = w - 2*board; z0 = legs - 40; hf = 230; hb = 320; a = atan((hb - hf)/L); pw = iw - 44; c = ["#ff4a4a", "#ffd23d", "#3fb8ff", "#6fdc6f"];
module table(x, y, z) translate([x, y, z0 + hf - 70 + (y - f)*tan(a)]) rotate([a, 0, 0]) translate([0, 0, z]) children();
for (s = [-1, 1]) piece("side", "plywood", "#2b3a55") translate([s*(w - board)/2, 0, z0]) rotate([90, 0, 90]) linear_extrude(board, center = true) polygon([[f, 0], [-f, 0], [-f, hb], [f, hf]]);
piece("front", "plywood", "#d8372d") translate([0, f + board/2, z0 + hf/2]) cube([iw, board, hf], center = true);
piece("back", "plywood", "#2b3a55") translate([0, -f - board/2, z0 + hb/2]) cube([iw, board, hb - 3], center = true);
piece("bottom", "plywood", "#c99a62") translate([0, 0, z0 + board/2]) cube([iw, L - 2*board, board], center = true);
piece("play board", "plywood", "#7fd0c0") table(0, 0, -6) cube([iw, (L - 2*board - 6)/cos(a), 12], center = true);
piece("lane rail", "wood", "#fbf8f0") table(iw/2 - 44, -L*0.04, 17) cube([12, L*0.82, 34], center = true);
piece("top arch", "bought", "#c3c8cc") table(0, L/2 - board - 4 - iw/2, 0) linear_extrude(34) difference() { translate([-iw/2, 0]) square([iw, iw/2]); scale([1, 1]) circle(d = iw - 5, $fn = 60); }
for (i = [0 : bumpers - 1]) { q = [-22 + (i - (bumpers - 1)/2)*pw/(bumpers + 0.4), L*(0.16 + (i % 2 == 0 ? 0.08 : -0.04))]; piece("bumper", "bought", "#fbf8f0") table(q[0], q[1], 0) { cylinder(d = 62, h = 7); cylinder(d = 34, h = 40); translate([0, 0, 40]) cylinder(d1 = 40, d2 = 78, h = 8); }
  piece("light", "bought", c[i % 4]) table(q[0], q[1], 48) { cylinder(d = 84, h = 9); translate([0, 0, 9]) cylinder(d1 = 84, d2 = 50, h = 8); } }
for (s = [-1, 1]) { x = -22 + s*pw*0.3; turns([x, f + L*0.17, 0], [0, 0, 1]) piece("flipper", "printed plastic", "#ff7a3d") table(x, f + L*0.17, 8) rotate(s > 0 ? 180 - 0 + 24 : -24) linear_extrude(20) hull() { circle(d = 30); translate([pw*0.21, 0]) circle(d = 15); }
  piece("flipper post", "bought", "#8a8d90") table(x, f + L*0.17, -30) cylinder(d = 9, h = 64);
  piece("solenoid", "bought", "#8a8d90") table(x, f + L*0.17 + 60, -42) cube([36, 70, 32], center = true);
  piece("slingshot", "printed plastic", "#ffd23d") table(-22 + s*pw*0.33, f + L*0.34, 0) linear_extrude(28) polygon([[0, -60], [s*14, -30], [s*14, 90], [-s*0, 66]] + [[-s*30, 0], [0, 0], [0, 0], [0, 0]]);
  piece("guide", "wood", "#fbf8f0") table(s < 0 ? -iw/2 + 40 : iw/2 - 84, f + L*0.23, 12) rotate(s*-32) cube([10, 150, 24], center = true);
  for (i = [0 : 2]) piece("target", "printed plastic", c[i]) table(s < 0 ? -iw/2 + 7 : iw/2 - 57, L*(-0.02 + i*0.05), 18) cube([12, 38, 36], center = true); }
piece("steel ball", "bought", "#e6eaee") table(iw/2 - 19, f + L*0.24, 13.6) sphere(d = 27);
slides([0, -1, 0], by = 40) piece("plunger knob", "bought", "#26282c") translate([iw/2 - 19, f, z0 + hf - 70 + 12]) rotate([90, 0, 0]) { translate([0, 0, 38]) scale([1, 1, 0.8]) sphere(d = 36); translate([0, 0, -board - 60]) cylinder(d = 10, h = 100 + board); translate([0, 0, 0]) cylinder(d = 24, h = 9); }
for (s = [-1, 1]) piece("button", "bought", "#ff4a4a") translate([s*w/2, f + 90, z0 + hf - 60]) rotate([0, s*90, 0]) { translate([0, 0, -board - 22]) cylinder(d = 24, h = board + 22); cylinder(d = 38, h = 5); cylinder(d = 26, h = 11); }
for (x = [-1, 1], y = [-1, 1]) piece("leg", "wood", "#fbf8f0") translate([x*(w/2 + 0 - 22 - board), y*(L/2 - 22 - board), (z0 + board)/2 - 0]) cube([44, 44, z0 + board - 30 + 0], center = true);
translate([0, -f - 90, z0 + hb]) { for (s = [-1, 1]) piece("score box side", "plywood", "#2b3a55") translate([s*(w - board)/2, 0, score/2]) cube([board, 160, score], center = true);
  for (z = [board/2, score - board/2]) piece("score box shelf", "plywood", "#c99a62") translate([0, 0, z]) cube([iw, 160, board], center = true);
  piece("back glass", "clear plastic", "#ffcf4a") translate([0, -73, score/2]) cube([iw, 5, score - 2*board], center = true);
  for (i = [0 : 6]) piece("letter", "paper", "#d8372d") translate([(i - 3)*iw*0.125, -75.5, score*0.52]) rotate([90, 0, 0]) linear_extrude(1) text("PINBALL"[i], size = iw*0.13, halign = "center");
  piece("LED strip", "bought", "#fff3c4") translate([0, -40, score*0.7]) cube([iw, 3, 10], center = true);
  piece("score display", "bought", "#ff5a36") translate([0, -75.5, score*0.22]) rotate([90, 0, 0]) linear_extrude(8) text("04250", size = iw*0.14, halign = "center");
  piece("display board", "bought", "#17181b") translate([0, -66, score*0.29]) cube([iw*0.72, 9, score*0.24], center = true);
  piece("speaker", "bought", "#26282c") translate([0, 40, board]) cylinder(d = 100, h = 40);
  piece("score box back", "plywood", "#c99a62") translate([0, 77, score/2]) cube([iw, 6, score - 2*board], center = true); }
piece("computer board", "bought", "#1f6f4a") translate([-iw*0.2, 80, z0 + board + 10]) cube([120, 100, 20], center = true);
piece("power supply", "bought", "#8a8d90") translate([iw*0.2, 80, z0 + board + 25]) cube([110, 140, 50], center = true);
