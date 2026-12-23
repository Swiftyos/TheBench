// Hoodie
// also: hooded sweatshirt, hooded top, sweatshirt, hooded jumper
// A thick cotton top with a hood, long sleeves and one big pocket across the front for both hands.
place("body");
chest = 1120;     // how far it is round the chest
length = 680;     // how long it is, from the shoulder to the hem
shoulders = 450;  // how wide the shoulders are
sleeve = 560;     // how long each sleeve is
hood = 290;       // how high the hood is
rib = 60;         // how high the ribbed hem and cuffs are
cloth = 3;        // how thick the cloth is
a = chest/5.32; h = shoulders/2; k = sleeve/560; z = length - 122; neck = 98; g = hood/290; n = 40;
rows = [[rib, a*0.9, a*0.64], [rib + 25, a*0.99, a*0.72], [length*0.62, a, a*0.68], [length*0.78, a*1.01, a*0.6], [length - 85, h*0.98, a*0.5], [length - 55, h*0.9, a*0.45], [length - 25, h*0.68, a*0.4], [length, neck, a*0.36]]; m = len(rows);
function loft(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) [(rows[j][1] + o)*cos(i*360/n), (rows[j][2] + o)*sin(i*360/n), rows[j][0] + (o < 0 ? (j == 0 ? -2 : j == m - 1 ? 2 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
out = loft(0); in = loft(-cloth);
module arm(s, o) { hull() { translate([s*(h - 60), 0, z]) sphere(r = 76 + o); translate([s*(h + 52), 6, z - 250*k]) sphere(r = 62 + o); }
  hull() { translate([s*(h + 52), 6, z - 250*k]) sphere(r = 62 + o); wrist(s) cylinder(r = 52 + o, h = 4, center = true); } }
module wrist(s) translate([s*(h + 58), -50, z - 470*k]) rotate([-14, 0, 0]) children();
module ribbed(rx, ry, high, n) linear_extrude(high) difference() { polygon([for (i = [0 : n*4 - 1]) let(q = i%4 < 2 ? 2 : -0.5, t = i*90/n) [(rx + q)*cos(t), (ry + q)*sin(t)]]); scale([1, (ry - cloth)/(rx - cloth)]) circle(r = rx - cloth); }
module head(o) translate([0, 0, length]) hull() { translate([0, 24*g, 146*g]) scale([0.96, 1.08, 1.12]) sphere(r = 118*g + o); translate([0, 82*g, 196*g]) sphere(r = 62*g + o); scale([1, a*0.36/neck, 1]) cylinder(r = neck + o, h = 10); }
module face(o) translate([0, -112*g, length + 138*g]) scale([0.7, 1.3, 1.12]) sphere(r = 104*g + o);
piece("body", "cotton", "#f2a65a") difference() { polyhedron(out, faces); polyhedron(in, faces); for (s = [-1, 1]) arm(s, -cloth); }
for (s = [-1, 1]) {
  piece("sleeve", "cotton", "#f2a65a") difference() { arm(s, 0); arm(s, -cloth); wrist(s) cylinder(r = 48, h = 20, center = true); polyhedron(out, faces); }
  piece("cuff", "knitted cloth", "#c8553d") wrist(s) translate([0, 0, -rib - 2]) ribbed(47, 47, rib, 22);
  piece("cord", "rope", "#fbf4ea") { hull() { translate([s*34, -a*0.36 - 18, length - 12]) sphere(d = 7); translate([s*42, -a*0.62 - 6, length - 130]) sphere(d = 7); } translate([s*42, -a*0.62 - 6, length - 134]) scale([1, 1, 1.8]) sphere(d = 10); }
}
piece("hem", "knitted cloth", "#c8553d") ribbed(a*0.9, a*0.64, rib, 46);
piece("pocket", "cotton", "#e08e3c") intersection() { polyhedron(loft(3), faces); translate([0, 0, rib + 30]) rotate([90, 0, 0]) linear_extrude(a*2) polygon([[-a*0.62, 0], [a*0.62, 0], [a*0.62, 70], [a*0.36, 190], [-a*0.36, 190], [-a*0.62, 70]]); difference() { translate([0, 0, length/2]) cube([4*a, 4*a, length], center = true); polyhedron(out, faces); } }
piece("hood", "cotton", "#f2a65a") difference() { head(0); head(-cloth); face(0); translate([0, 0, length - 0.01]) scale([1, (a*0.36 - cloth)/(neck - cloth), 1]) cylinder(r = neck - cloth, h = 12); }
piece("hood edge", "cotton", "#c8553d") difference() { intersection() { head(2); face(14); } head(0); face(0); }
