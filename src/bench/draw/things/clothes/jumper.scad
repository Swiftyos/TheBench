// Jumper
// also: sweater, pullover, knitted jumper, wool sweater, christmas jumper, jersey
// A thick knitted top with stripes across the chest and ribbed neck, cuffs and hem. It goes on over the head.
place("body");
chest = 1100;     // how far it is round the chest
length = 640;     // how long it is, from the shoulder to the hem
shoulders = 440;  // how wide the shoulders are
sleeve = 560;     // how long each sleeve is
stripe = 34;      // how high each stripe is
rib = 60;         // how high the ribbed hem and cuffs are
knit = 3;         // how thick the knitting is
a = chest/5.32; h = shoulders/2; k = sleeve/560; z = length - 122; neck = 92; n = 40; mid = length*0.56;
rows = [[rib, a*0.88, a*0.63], [rib + 25, a*0.98, a*0.7], [length*0.62, a, a*0.67], [length*0.78, a*1.01, a*0.6], [length - 85, h*0.98, a*0.48], [length - 55, h*0.9, a*0.43], [length - 25, h*0.68, a*0.38], [length, neck, a*0.35]]; m = len(rows);
function loft(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) [(rows[j][1] + o)*cos(i*360/n), (rows[j][2] + o)*sin(i*360/n), rows[j][0] + (o < 0 ? (j == 0 ? -2 : j == m - 1 ? 2 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
out = loft(0); in = loft(-knit);
module arm(s, o) { hull() { translate([s*(h - 60), 0, z]) sphere(r = 74 + o); translate([s*(h + 52), 6, z - 250*k]) sphere(r = 58 + o); }
  hull() { translate([s*(h + 52), 6, z - 250*k]) sphere(r = 58 + o); wrist(s) cylinder(r = 49 + o, h = 4, center = true); } }
module wrist(s) translate([s*(h + 58), -50, z - 470*k]) rotate([-14, 0, 0]) children();
module ribbed(rx, ry, high, n) linear_extrude(high) difference() { polygon([for (i = [0 : n*4 - 1]) let(q = i%4 < 2 ? 2 : -0.5, t = i*90/n) [(rx + q)*cos(t), (ry + q)*sin(t)]]); scale([1, (ry - knit)/(rx - knit)]) circle(r = rx - knit); }
module zone(p, q) translate([-2*a, -2*a, p]) cube([4*a, 4*a, q - p]);
module inside() { polyhedron(in, faces); for (s = [-1, 1]) arm(s, -knit); }
bands = [[0, mid, "#8c2f39"], [mid, mid + stripe, "#f4ecd8"], [mid + stripe, mid + 2*stripe, "#2f5d62"], [mid + 2*stripe, mid + 3*stripe, "#f4ecd8"], [mid + 3*stripe, 2*length, "#8c2f39"]];
for (b = bands) piece(b[2] == "#8c2f39" ? "body" : "stripe", "wool", b[2]) difference() { intersection() { polyhedron(out, faces); zone(b[0], b[1]); } inside(); }
for (s = [-1, 1]) {
  piece("sleeve", "wool", "#8c2f39") difference() { arm(s, 0); arm(s, -knit); wrist(s) cylinder(r = 45, h = 20, center = true); polyhedron(out, faces); }
  piece("cuff", "knitted cloth", "#2f5d62") wrist(s) translate([0, 0, -rib - 2]) ribbed(44, 44, rib, 20);
}
piece("hem", "knitted cloth", "#2f5d62") ribbed(a*0.88, a*0.63, rib, 46);
piece("neck", "knitted cloth", "#2f5d62") translate([0, 0, length]) ribbed(neck, a*0.35, 32, 26);
