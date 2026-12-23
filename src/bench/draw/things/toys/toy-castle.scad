// Toy castle
// also: play castle, knights' castle, cardboard castle, toy fort, toy fortress
// A castle made from cardboard and cardboard tubes, with four towers, a keep in the middle and a drawbridge that pulls up on two cords.
place("floor");
wide = 420;       // how wide the castle is
wall = 150;       // how high the walls are
tower = 84;       // how wide the towers are
high = 230;       // how high the towers are
roof = 110;       // how high the pointed roofs are
gate = 84;        // how wide the gate is
card = 7;         // how thick the cardboard is
S = wide/2 - tower/2; r = tower/2; c = card; stone = "#c9c3b6"; darker = "#aaa394"; blue = "#2f5fa8"; red = "#d1344b"; brown = "#8a5a34"; yellow = "#ffcf3f"; gh = gate*1.15; sites = [[-S, -S], [S, -S], [-S, S], [S, S]];
/* A wall with gaps along its top, like teeth. */
module battlements(l, h, n) { translate([-l/2, 0]) square([l, h - 16]); for (i = [0 : n - 1]) translate([(i - (n - 1)/2)*l/n - l/n*0.29, h - 17]) square([l/n*0.58, 17]); }
module towers(o = 0) for (p = sites) translate([p[0], p[1], -1]) cylinder(r = r + o, h = 999);
piece("ground", "cardboard", "#8fbf6a") translate([0, -30, -c]) linear_extrude(c) { square([wide + 60, wide + 120], center = true); fillet(50); }
for (a = [0 : 90 : 270]) piece(a ? "wall" : "gate wall", "cardboard", stone) difference() {
  rotate(a) translate([0, -S + c/2, 0]) rotate([90, 0, 0]) linear_extrude(c) { battlements(2*S, wall, 9); if (a == 0) { cut() translate([-gate/2, -1]) square([gate, gh - gate/2 + 1]); cut() translate([0, gh - gate/2]) circle(d = gate); } }
  towers(); if (a%180) for (s = [-1, 1]) translate([-S, s*S - c/2, -1]) cube([2*S, c, 999]);
}
for (p = sites) translate([p[0], p[1], 0]) {
  piece("tower", "cardboard", stone) { difference() { cylinder(r = r, h = high); translate([0, 0, -1]) cylinder(r = r - 3, h = high + 2); } for (a = [45, 225]) rotate(a) cut() translate([0, -r, high*0.72]) rotate([90, 0, 0]) hull() for (k = [-13, 13]) translate([0, k, -20]) cylinder(d = 13, h = 40); }
  piece("tower ring", "cardboard", darker) translate([0, 0, high - 22]) difference() { cylinder(r = r + c, h = 22); translate([0, 0, -1]) cylinder(r = r, h = 30); }
  piece("pointed roof", "card", blue) translate([0, 0, high]) difference() { cylinder(r1 = r + 15, r2 = 3, h = roof); translate([0, 0, 1.5]) cylinder(r1 = r + 12.5, r2 = 1, h = roof - 6); translate([0, 0, roof - 30]) cylinder(d = 4, h = 99); }
  piece("flag pole", "bamboo", "#d9b382") translate([0, 0, high + roof - 30]) cylinder(d = 4, h = 78);
  piece("flag", "felt", p[0]*p[1] > 0 ? red : yellow) translate([2, 1, high + roof + 14]) rotate([90, 0, 0]) linear_extrude(2) polygon([[0, 0], [46, 15], [0, 30]]);
}
/* The keep stands at the back of the yard. */
k = wide*0.34; hk = high*1.12; yk = S - c/2 - k/2 - 24; translate([0, yk, 0]) {
  for (a = [0 : 90 : 270]) piece("keep wall", "cardboard", "#ddd8cc") rotate(a) translate([0, -k/2 + c, 0]) rotate([90, 0, 0]) linear_extrude(c) { battlements(a%180 ? k - 2*c : k, hk, 4); for (s = [-1, 1]) cut() translate([s*k*0.2, hk*0.72]) { square([17, 34], center = true); fillet(8); } }
  piece("keep roof", "cardboard", darker) translate([0, 0, hk - 36]) cube([k - 2*c, k - 2*c, c], center = true);
}
/* The drawbridge turns on its bottom edge. Its cords come from two holes above the gate. */
opens([0, -S - c/2, 0], [-1, 0, 0], by = 88) {
  piece("drawbridge", "cardboard", brown) { translate([-gate/2, -S - c/2 - gh, 0]) cube([gate, gh, c]); for (i = [1 : 4]) cut(1.5, "top") translate([-gate/2 + i*gate/5, -S - gh/2 - c/2]) square([2, gh + 2], center = true); }
}
for (s = [-1, 1]) piece("cord", "rope", "#f5ead0") sweep([[s*(gate/2 - 8), -S - c/2, gh + 26], [s*(gate/2 - 8), -S - c/2 - gh + 9, c]], d = 3);
piece("shield", "card", red) translate([0, -S - c/2, gh + 24]) rotate([90, 0, 0]) linear_extrude(2) { polygon([[-17, 18], [17, 18], [17, -2], [0, -22], [-17, -2]]); fillet(5); }
for (q = [[-0.62, 0.3], [-0.42, 0.62], [0.4, 0.5], [0.6, 0.22], [-0.36, 0.16], [0.66, 0.68]]) piece("stone", "card", darker) translate([q[0]*S, -S - c/2, q[1]*wall]) rotate([90, 0, 0]) linear_extrude(1) { square([34, 15], center = true); fillet(4); }
