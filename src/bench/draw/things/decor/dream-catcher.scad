// Dream catcher
// also: dreamcatcher, feather hoop, wall charm
// A willow hoop with a web of thread woven across it, and strings of beads and feathers hanging below.
place("hung");
hoop = 240;       // how wide the hoop is
thick = 10;       // how thick the hoop is
points = 12;      // how many knots there are on the hoop
feather = 130;    // how long the feathers are
drop = 90;        // how far down the strings hang
R = hoop/2; in = R - thick/2; rows = [1, 0.83, 0.665, 0.51, 0.365, 0.23];
module thread(a, b, d) translate([a[0], 0, a[1]]) rotate([0, atan2(b[0] - a[0], b[1] - a[1]), 0]) cylinder(d = d, h = norm([b[0] - a[0], b[1] - a[1]]), $fn = 6);
function knot(k, i) = [in*rows[k]*sin((i + k/2)*360/points), in*rows[k]*cos((i + k/2)*360/points)];
piece("willow hoop", "wood", "#8a5a34") rotate([90, 0, 0]) rotate_extrude() translate([R, 0]) circle(d = thick);
piece("web", "rope", "#f4f1e6") { for (k = [0 : len(rows) - 2], i = [0 : points - 1]) { thread(knot(k, i), knot(k + 1, i), 2); thread(knot(k + 1, i), knot(k, i + 1), 2); } for (i = [0 : points - 1]) thread(knot(len(rows) - 1, i), knot(len(rows) - 1, i + 1), 2); }
piece("bead in the web", "bought", "#2fa7a0") { p = knot(2, 1); translate([p[0], 0, p[1]]) sphere(d = 13); }
module plume() { half = [[0, 0], [5, -10], [12, -34], [14, -62], [11, -92], [5, -116], [0, -130]]; scale([feather/130, 1, feather/130]) rotate([90, 0, 0]) difference() {
  linear_extrude(1.6, center = true) difference() { polygon(concat(half, [for (i = [5 : -1 : 1]) [-half[i][0], half[i][1]]])); for (q = [[1, -52], [-1, -76], [1, -95]]) polygon([[q[0]*20, q[1] - 8], [q[0]*20, q[1] - 2], [q[0]*2, q[1] + 6]]); }
} }
module strand(x, long, tint, bead) { top = -sqrt(R*R - x*x) - thick/2;
  piece("string", "rope", "#f4f1e6") thread([x, top + 1], [x, top - long], 2.4);
  for (k = [0, 1]) piece("bead", "bought", k == 0 ? bead : "#e8b93c") translate([x, 0, top - long*(0.45 + k*0.3)]) sphere(d = 13 - 2*k);
  for (s = [-1, 1]) piece("feather", "bought", tint) translate([x + s*1.6, s*1.2, top - long + 4]) rotate([0, s*-9, 0]) plume(); }
strand(-R*0.62, drop*0.75, "#2f8fa8", "#e4572e"); strand(0, drop*1.2, "#e4572e", "#2fa7a0"); strand(R*0.62, drop*0.75, "#2f8fa8", "#e4572e");
piece("hanging loop", "rope", "#c9a56b") translate([0, 0, R + thick/2 + 24]) rotate([90, 0, 0]) scale([0.6, 1, 1]) rotate_extrude() translate([24, 0]) circle(d = 3);
