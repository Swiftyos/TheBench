// Compost bin
// also: composter, compost box, compost heap, wooden composter
// Air gets in between the boards, so kitchen and garden waste rots into soil. The front boards lift out one at a time when you dig it out.
place("outside");
width = 900;      // how wide it is
deep = 850;       // how deep it is
height = 820;     // how high it is
rows = 7;         // how many boards there are up each side
board = 22;       // how thick the boards are
full = 70;        // how full it is, out of 100
W = width/2; D = deep/2; p = 47; step = height/rows; h = min(100, step - 14); oak = "#c79a63"; dark = "#8a5a34"; px = W - board - p/2; py = D - board - p/2; f = D - 2*board - 1;
for (x = [-1, 1]) { piece("back post", "wood", dark) translate([x*px, py, height/2]) cube([p, p, height], center = true); piece("front post", "wood", dark) translate([x*px, -f + p/2 + 2, height/2]) cube([p, p, height], center = true);
  piece("front batten", "wood", dark) translate([x*(W - board - 23.5), -D + board/2, height/2]) cube([47, board, height], center = true); }
for (i = [0 : rows - 1]) { z = step*(i + 0.5);
  for (x = [-1, 1]) piece("side board", "wood", oak) translate([x*(W - board/2), 0, z]) cube([board, deep, h], center = true);
  piece("back board", "wood", oak) translate([0, D - board/2, z]) cube([width - 2*board, board, h], center = true);
  piece("sliding front board", "wood", i == rows - 1 ? "#e4a93c" : "#d9b382") translate([0, -D + board*1.5 + 1, z]) cube([width - 2*board - 6, board, h], center = true); }
zt = height*full/100; X = W - board; Y0 = -f + 2; Y1 = D - board;
piece("compost", "soil", "#4a3526") difference() { hull() { translate([-X, Y0, 0]) cube([2*X, Y1 - Y0, zt - 60]); translate([0, 0, zt]) cube([X, D, 1], center = true); } for (x = [-1, 1], y = [-f + p/2 + 2, py]) translate([x*px, y, 500]) cube([p, p, 1200], center = true); }
module scrap(n, k, x, y, a) piece(n, "bought", k) translate([x*X, y*D, zt - 4]) rotate(a) children();
scrap("orange peel", "#ee8a2a", -0.15, -0.3, 20) difference() { scale([1, 1, 0.5]) sphere(d = 80, $fn = 12); translate([0, 0, 12]) scale([1, 1, 0.5]) sphere(d = 74, $fn = 12); }
scrap("apple core", "#e8d9a0", 0.3, -0.1, 60) rotate([90, 0, 0]) { cylinder(d1 = 40, d2 = 18, h = 24, $fn = 10); translate([0, 0, 24]) cylinder(d1 = 18, d2 = 40, h = 24, $fn = 10); }
for (q = [[-0.35, 0.15, 0], [0.12, 0.3, 80], [0.25, -0.42, 150], [-0.32, -0.42, 230], [0, 0.02, 300]]) scrap("green leaf", "#5f9a48", q[0], q[1], q[2]) linear_extrude(8) hull() { circle(d = 60, $fn = 10); translate([75, 0]) circle(d = 8, $fn = 6); }
