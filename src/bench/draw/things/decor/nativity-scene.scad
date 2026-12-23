// Nativity scene
// also: nativity set, christmas crib, manger scene, creche
// Turned and painted pegs: Mary, Joseph, three kings and a shepherd round the baby in the manger. The open wooden stable has a star on its roof.
place("desk");
width = 420;      // how wide the stable is
height = 270;     // how high the stable is
depth = 150;      // how deep the stable is
figure = 105;     // how high the figures are
board = 9;        // how thick the wood is
t = board; w = width/2 - 12; e = t + height*0.5; top = t + height*0.8; s = (top - e)/w; X = width/2 + 22; v = t*sqrt(1 + s*s); front = -depth/2; h = figure;
module gable(o) polygon([[-w + o, t], [w - o, t], [w - o, e - o*1.4], [0, top - o*1.4], [-w + o, e - o*1.4]]);
module upright(y, d) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(d) children();
module body(c, tall = 1) piece("figure", "hardwood", c) rotate_extrude() scale(h*tall) polygon([[0, 0], [0.2, 0], [0.21, 0.05], [0.15, 0.42], [0.155, 0.58], [0.06, 0.68], [0, 0.68]]);
module ball(o) translate([0, 0, h*0.8]) sphere(r = h*0.13 + o);
module person(x, y, c, turn = 0) translate([x, y, t]) rotate(turn) { body(c); piece("head", "hardwood", "#e8b98f") ball(0); children(); }
module scarf(c) piece("headscarf", "hardwood", c) difference() { hull() { ball(3); translate([0, 3, h*0.62]) cylinder(r = h*0.13, h = 3); } ball(0); translate([-h, -h - h*0.03, 0]) cube([2*h, h, 2*h]); cylinder(r = h*0.12, h = h*0.72); }
module crown() piece("crown", "bought", "#f2c230") translate([0, 0, h*0.89]) for (i = [0 : 6]) rotate(i*360/7) rotate([90, 0, 0]) translate([0, 0, h*0.095]) linear_extrude(2) polygon([[-h*0.055, 0], [h*0.055, 0], [h*0.045, h*0.06], [0, h*0.13], [-h*0.045, h*0.06]]);
module gift(c) piece("gift", "hardwood", c) translate([0, -h*0.16, h*0.36]) { cube([16, 16, 13], center = true); translate([0, 0, 6]) cylinder(d1 = 16, d2 = 2, h = 10); }
module staff() piece("crook", "wood", "#7a4a26") for (q = [[0, 0], [1, 0]]) translate([h*0.23, -4, 0]) { cylinder(d = 5, h = h*0.98); for (a = [0 : 30 : 180]) hull() for (b = [a, a + 30]) translate([-9 + 9*cos(b), 0, h*0.98 + 9*sin(b)]) sphere(d = 5); }
piece("floor", "plywood", "#dcc08a") translate([-width/2, front - 85, 0]) cube([width, depth + 85, t]);
piece("back wall", "plywood", "#a8703a") upright(depth/2, t) gable(0);
piece("front frame", "plywood", "#7a4a26") upright(front + t, t) difference() { gable(0); translate([0, -1]) gable(18); }
for (m = [0, 1]) mirror([m, 0, 0]) piece("roof board", "plywood", "#5d3820") upright(depth/2 + 8, depth + 22) polygon([[0, top], [X, top - X*s], [X, top - X*s + v], [0, top + v]]);
piece("star", "plywood", "#ffd23a") upright(front - 14, 6) translate([0, top + v + 12]) polygon([for (i = [0 : 15]) let (r = i % 2 == 1 ? 10 : i == 8 ? 58 : i % 4 == 0 ? 42 : 25) [r*sin(i*22.5), r*cos(i*22.5)]]);
person(-68, 12, "#3f7fd0", 25) scarf("#2b5fae");
person(68, 12, "#8a5a34", -25) { scarf("#e6d3a8"); staff(); }
person(-172, front - 20, "#c4222b", 35) { crown(); gift("#f2c230"); }
person(-120, front - 48, "#6a3d99", 25) { crown(); gift("#2fa7a0"); }
person(172, front - 10, "#2a7a43", -35) { crown(); gift("#e4572e"); }
person(112, front - 48, "#c9a36a", -25) { scarf("#9b3b2a"); staff(); }
translate([0, front + 25, t]) rotate([90, 0, 90]) {
  piece("manger", "plywood", "#8a5a34") linear_extrude(74, center = true) polygon([[-22, 24], [22, 24], [33, 50], [27, 50], [18, 29], [-18, 29], [-27, 50], [-33, 50]]);
  for (z = [-26, 26]) piece("manger leg", "plywood", "#8a5a34") translate([0, 0, z]) linear_extrude(6, center = true) polygon([[-26, 0], [-18, 0], [-8, 12], [8, 12], [18, 0], [26, 0], [19, 24], [-19, 24]]);
  piece("straw", "wood", "#f0cb5c") linear_extrude(78, center = true) polygon([[-18, 29], [18, 29], [27, 50], [16, 54], [-16, 54], [-27, 50]]);
  piece("baby", "hardwood", "#ffffff") translate([0, 53.5, 0]) { hull() { translate([0, 10, -12]) cylinder(d = 20, h = 1); translate([0, 7, 24]) cylinder(d = 13, h = 2); } }
  piece("baby's head", "hardwood", "#e8b98f") translate([0, 64, -21]) sphere(d = 21);
}
