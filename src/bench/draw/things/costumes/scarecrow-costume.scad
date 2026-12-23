// Scarecrow costume
// also: scarecrow outfit, scarecrow fancy dress, harvest costume, scarecrow
// An old shirt with bright patches, a sack with a face to pull over your head, a straw hat, and straw sticking out at the neck and the wrists.
place("body");
chest = 1100;     // how far it is round the chest
length = 640;     // how long the shirt is
shoulders = 440;  // how wide the shoulders are
sleeve = 540;     // how long each sleeve is
brim = 380;       // how wide the hat is
straw = 80;       // how long the bits of straw are
cloth = 3;        // how thick the cloth is
a = chest/5.32; h = shoulders/2; k = sleeve/560; z = length - 122; neck = 92; n = 40; zh = length + 150; yellow = "#e9c25a"; red = "#b8452f"; sack = "#d8b98a"; dark = "#2b2622";
rows = [[0, a*1.02, a*0.7], [length*0.35, a*0.97, a*0.64], [length*0.62, a, a*0.67], [length*0.78, a*1.01, a*0.6], [length - 85, h*0.98, a*0.48], [length - 55, h*0.9, a*0.43], [length - 25, h*0.68, a*0.38], [length, neck, a*0.35]]; m = len(rows);
function loft(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) [(rows[j][1] + o)*cos(i*360/n), (rows[j][2] + o)*sin(i*360/n), rows[j][0] + (o < 0 ? (j == 0 ? -2 : j == m - 1 ? 2 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
out = loft(0); in = loft(-cloth); over = loft(2.5);
module wrist(s) translate([s*(h + 58), -50, z - 470*k]) rotate([-14, 0, 0]) children();
module arm(s, o) { hull() { translate([s*(h - 60), 0, z]) sphere(r = 74 + o); translate([s*(h + 52), 6, z - 250*k]) sphere(r = 58 + o); } hull() { translate([s*(h + 52), 6, z - 250*k]) sphere(r = 58 + o); wrist(s) cylinder(r = 55 + o, h = 4, center = true); } }
piece("shirt", "cotton", red) difference() { polyhedron(out, faces); polyhedron(in, faces); for (s = [-1, 1]) arm(s, -cloth); }
/* A ring of straws that point down and a little outwards. */
module tuft(r, count, tilt) { difference() { cylinder(r = r, h = 12); translate([0, 0, -1]) cylinder(r = r - 6, h = 14); } for (i = [0 : count - 1]) rotate(i*360/count) translate([r - 4, 0, 6]) rotate([0, 180 - tilt - 9*(i%3), 0]) cylinder(r1 = 3.4, r2 = 1.2, h = straw*(1 - 0.24*(i%2))); }
for (s = [-1, 1]) {
  piece("sleeve", "cotton", red) difference() { arm(s, 0); arm(s, -cloth); wrist(s) cylinder(r = 51, h = 20, center = true); polyhedron(out, faces); }
  piece("wrist straw", "rope", yellow) wrist(s) translate([0, 0, -11]) tuft(52, 14, 8);
}
for (q = [[-0.5, 0.42, 96, "#2f7f86", 12], [0.42, 0.26, 110, "#f2b134", -8], [0.36, 0.66, 74, "#6d8f4e", 20]]) piece("patch", "cotton", q[3]) difference() { intersection() { polyhedron(over, faces); translate([q[0]*a, 0, q[1]*length]) rotate([90, 0, 0]) linear_extrude(400) rotate(q[4]) square(q[2], center = true); } polyhedron(out, faces); }
/* The sack goes over the head. A rope draws it in at the neck. */
module lathe(P) translate([0, 0, length]) scale([1, 1.06, 1]) rotate_extrude() polygon(P);
piece("sack", "linen", sack) difference() { lathe([[neck*0.98 - 3, 2], [neck + 16, 2], [neck*0.72, 30], [118, 96], [122, 168], [96, 236], [40, 262], [0, 264], [0, 261], [38, 259], [93, 234], [119, 167], [115, 97], [neck*0.72 - 3, 30]]); face() for (s = [-1, 1]) translate([s*45, 172]) circle(r = 15); }
module face() translate([0, 0, length]) rotate([90, 0, 0]) linear_extrude(300) children();
module skin(t) difference() { lathe([[0, 60], [90 + t, 60], [118 + t, 96], [122 + t, 168], [96 + t, 236], [0, 236]]); lathe([[0, 50], [80, 50], [118, 96], [122, 168], [96, 236], [0, 240]]); }
for (s = [-1, 1]) piece("eye patch", "felt", dark) intersection() { skin(2.5); face() translate([s*45, 172]) difference() { circle(r = 27); circle(r = 15); } }
piece("nose", "felt", "#e8742c") intersection() { skin(3); face() polygon([[-17, 122], [17, 122], [0, 154]]); }
piece("sewn smile", "yarn", dark) intersection() { skin(3); face() { difference() { translate([0, 150]) circle(r = 66); translate([0, 154]) circle(r = 64); translate([-99, 108]) square([198, 99]); } for (i = [-2 : 2]) translate([0, 150]) rotate(i*17) translate([-2, -76]) square([4, 20]); } }
piece("neck rope", "rope", "#a9814f") lathe([[neck*0.72, 24], [neck*0.72 + 14, 24], [neck*0.72 + 14, 36], [neck*0.72, 36]]);
piece("neck straw", "rope", yellow) difference() { translate([0, 0, length + 6]) tuft(neck + 20, 18, 52); polyhedron(out, faces); lathe([[0, 0], [neck + 16, 0], [neck*0.72, 30], [118, 96], [0, 96]]); }
piece("hat", "straw cloth", yellow) difference() { lathe([[0, 214], [brim/2, 196], [brim/2, 201], [112, 226], [88, 300], [30, 326], [0, 328]]); lathe([[0, 0], [118, 96], [122, 168], [96, 236], [40, 262], [0, 264]]); }
piece("hat band", "cotton", "#2f7f86") lathe([[111.8, 226.6], [114.5, 226.6], [107, 252], [104, 252]]);
