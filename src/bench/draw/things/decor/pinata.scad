// Piñata
// also: pinata, donkey pinata, party pinata, sweets donkey
// A donkey made of cardboard boxes, covered in rows of bright tissue paper cut into fringes. It is filled with sweets and hung up for blindfolded children to hit.
place("hung");
length = 280;     // how long the body is
height = 150;     // how high the body is
wide = 130;       // how wide the body is
leg = 130;        // how long the legs are
rows = 5;         // how many rows of paper go round the body
rope = 160;       // how long the rope is
colours = ["#e4372e", "#ff9a1f", "#ffd93b", "#3fb54a", "#2a8fe0", "#8e44ad"]; card = 4;
module block(a, b, h) translate([-a/2, -b/2, 0]) cube([a, b, h]);
module fringed(a, b, h, n, from, name) {   // a cardboard box with rows of fringe round it
  piece(str("cardboard ", name), "cardboard", "#c79a63") difference() { block(a, b, h); translate([0, 0, card]) block(a - 2*card, b - 2*card, h - 2*card); }
  r = h/n; for (i = [0 : n - 1]) piece("tissue fringe", "paper", colours[(from + i) % 6]) translate([0, 0, i*r]) difference() {
    hull() { block(a + 18, b + 18, 1); translate([0, 0, r - 2]) block(a + 3, b + 3, 2); }
    hull() { translate([0, 0, -1]) block(a + 15, b + 15, 1); translate([0, 0, r - 2]) block(a, b, 3); }
    for (s = [-1, 1], x = [-a/2 - 4 : 11 : a/2 + 4]) translate([x, s*(b/2 + 9), -1]) cube([1.6, 14, r*1.1], center = true);
    for (s = [-1, 1], y = [-b/2 - 4 : 11 : b/2 + 4]) translate([s*(a/2 + 9), y, -1]) cube([14, 1.6, r*1.1], center = true);
  }
}
L = length; W = wide; q = 44; nz = height + height*0.62; hx = -L/2 - 12; hy = 74; hl = 150;
for (x = [-1, 1], y = [-1, 1]) translate([x*(L - q)/2, y*(W - q)/2, -leg]) fringed(q, q, leg, 4, 0, "leg");
fringed(L, W, height, rows, 4, "body");
translate([-L/2 + 40, 0, height]) fringed(72, 66, height*0.62, 3, 3, "neck");
translate([hx, 0, nz]) { fringed(hl, hy, 78, 3, 0, "head");
  for (s = [-1, 1]) { piece("white of the eye", "card", "#ffffff") translate([-6, s*(hy/2 + 9), 44]) rotate([90, 0, 0]) cylinder(d = 26, h = 2, center = true); piece("pupil", "card", "#17181a") translate([-9, s*(hy/2 + 10.5), 42]) rotate([90, 0, 0]) cylinder(d = 14, h = 1, center = true); piece("ear", "cardboard", "#ff9a1f") translate([44, s*24, 78]) rotate([0, 14, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) hull() { translate([-10, 0]) square([20, 1]); translate([0, 34]) circle(d = 28); translate([0, 72]) circle(d = 5); } }
  for (i = [0 : 3]) piece("mane tuft", "rope", colours[(i*2 + 1) % 6]) translate([hl/2 - 14 - i*17, 0, 78]) cylinder(d1 = 13, d2 = 20, h = 26, $fn = 8);
}
piece("tail", "rope", "#8e44ad") translate([L/2 + 8, 0, height - 18]) rotate([0, 155, 0]) { cylinder(d1 = 8, d2 = 12, h = 60); translate([0, 0, 60]) cylinder(d1 = 14, d2 = 34, h = 40); }
piece("rope", "rope", "#e9dcc0") translate([30, 0, height - card - 2]) { cylinder(d = 7, h = rope); translate([0, 0, rope + 17]) rotate([90, 0, 0]) rotate_extrude() translate([18, 0]) circle(d = 7); }
