// Shoes
// also: trainers, sneakers, canvas shoes, plimsolls, lace-up shoes, pumps
// A canvas shoe with a rubber sole and toe, laced up through metal eyelets. This is one of the pair: make the other as its mirror image.
place("floor");
foot = 262;       // how long the foot is
wide = 98;        // how wide the foot is
ankle = 92;       // how high the ankle part is
sole = 26;        // how thick the sole is
rows = 5;         // how many rows of laces there are
lace = 7;         // how wide the lace is
cloth = 3;        // how thick the cloth is
l = foot/2 + 8; w = wide/2 + cloth; k = ankle/92; n = 40; red = "#d1344b"; white = "#f7f3ea";
/* The shoe in slices from the sole up: how high, where its front is, where its back is, half its width. */
cuts = [[0, -l, l, w], [14*k, -l - 2, l + 2, w*1.03], [28*k, -l + 5, l + 1, w], [42*k, -l*0.76, l - 3, w*0.94], [54*k, -l*0.44, l - 7, w*0.87], [66*k, -l*0.2, l - 10, w*0.78], [79*k, -l*0.03, l - 12, w*0.71], [ankle, l*0.09, l - 13, w*0.66]]; m = len(cuts);
function shoe(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) let(q = cuts[j], s = sin(i*360/n)) [(q[3] + o)*cos(i*360/n)*(1 - 0.2*s), (q[1] + q[2])/2 + ((q[2] - q[1])/2 + o)*s, q[0] + (o < 0 ? (j == 0 ? -1 : j == m - 1 ? 1 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
module print(o) polygon([for (i = [0 : n - 1]) let(s = sin(i*360/n)) [(w*1.02 + o)*cos(i*360/n)*(1 - 0.2*s), (l + 1 + o)*s]]);
s0 = shoe(0); inside = shoe(-cloth); s2 = shoe(2); s3 = shoe(3); s1 = shoe(1.6);
module skin(p) polyhedron(p, faces);
module dip() translate([0, l*0.52, ankle + 62]) rotate([0, 90, 0]) cylinder(r = 78, h = 400, center = true);
module throat(o) linear_extrude(300) polygon([[-11 - o, -l*0.5], [11 + o, -l*0.5], [19 + o, l*0.2], [-19 - o, l*0.2]]);
module cap() translate([0, -l*1.05, 0]) scale([1, 1, 0.62]) sphere(r = l*0.52);
function line(i) = -l*0.45 + i*l*0.5/(rows - 1);
module lacing() linear_extrude(300) { for (i = [0 : rows - 1]) translate([0, line(i)]) square([46, lace], center = true); for (i = [0 : rows - 2], s = [-1, 1]) hull() { translate([s*17, line(i)]) circle(d = lace); translate([-s*17, line(i + 1)]) circle(d = lace); } }
piece("sole", "rubber", white) linear_extrude(sole*0.62) print(4);
piece("sole stripe", "rubber", red) translate([0, 0, sole*0.62]) linear_extrude(sole*0.16) print(4.8);
piece("top of the sole", "rubber", white) translate([0, 0, sole*0.78]) linear_extrude(sole*0.22) print(4);
translate([0, 0, sole]) {
  piece("upper", "canvas", red) difference() { skin(s0); skin(inside); throat(0); cap(); dip(); }
  piece("toe cap", "rubber", white) difference() { intersection() { skin(s2); cap(); } skin(inside); }
  piece("tongue", "canvas", "#a82438") difference() { union() { intersection() { skin(s0); throat(-0.01); } translate([-15, l*0.09, ankle - 4]) rotate([-14, 0, 0]) cube([30, cloth, 24]); } skin(inside); }
  piece("laces", "ribbon", white) { difference() { intersection() { skin(s3); lacing(); } skin(s0); } translate([0, line(rows - 1) - 2, lookup(line(rows - 1), [for (q = cuts) [q[1], q[0]]]) + 7]) rotate([26, 0, 0]) { sphere(d = 11); for (s = [-1, 1]) { translate([s*17, 2, 0]) rotate([0, s*18, s*12]) scale([1.6, 1, 1]) rotate_extrude() translate([8.5, 0]) circle(d = 4.6); hull() { sphere(d = 5); translate([s*17, -26, -3]) sphere(d = 4.6); } } } }
  for (i = [0 : rows - 1], s = [-1, 1]) piece("eyelet", "bought", "#c9ced4") difference() { intersection() { skin(s1); translate([s*28, line(i), 0]) cylinder(d = 11, h = 300); } skin(s0); }
  piece("heel patch", "rubber", white) difference() { intersection() { skin(s2); translate([-14, l*0.6, 2]) cube([28, 200, ankle*0.72]); } skin(s0); }
}
