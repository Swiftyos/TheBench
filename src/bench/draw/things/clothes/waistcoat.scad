// Waistcoat
// also: vest, gilet, suit vest, tailored waistcoat, wedding waistcoat
// A smart sleeveless top with a deep V at the neck, two points below, four buttons and a silky back.
place("body");
chest = 1020;     // how far it is round the chest
length = 580;     // how long it is, from the shoulder to the points
shoulders = 370;  // how wide the shoulders are
vee = 270;        // how deep the V at the neck is
buttons = 4;      // how many buttons there are
points = 70;      // how far the points hang down in front
cloth = 3;        // how thick the cloth is
a = chest/5.32; h = shoulders/2; n = 48; hem = points; low = length - vee;
rows = [[0, a*0.93, a*0.68], [length*0.3, a*0.9, a*0.64], [length*0.58, a, a*0.68], [length*0.75, a*0.99, a*0.62], [length - 70, h*1.02, a*0.5], [length - 40, h*0.86, a*0.44], [length - 14, h*0.62, a*0.38], [length, h*0.4, a*0.34]]; m = len(rows);
function loft(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) [(rows[j][1] + o)*cos(i*360/n), (rows[j][2] + o)*sin(i*360/n), rows[j][0] + (o < 0 ? (j == 0 ? -2 : j == m - 1 ? 2 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
out = loft(0); in = loft(-cloth); over = loft(3);
module front() translate([-3*a, -3*a, -5]) cube([6*a, 3*a, 2*length]);
module holes() { for (s = [-1, 1]) translate([s*h*0.5, 0, length*0.76]) rotate([0, s*90, 0]) scale([1.2, 0.8, 1]) cylinder(r = length*0.165, h = 500); }
/* The front seen flat: the V, the points, and which side it is. */
module shape(s) rotate([90, 0, 0]) linear_extrude(3*a) polygon([[0, low], [0, hem*0.75], [s*8, hem*0.62], [s*a*0.3, 0], [s*a*0.6, hem*0.82], [s*a*2, hem], [s*a*2, 2*length], [s*h*0.46, length + 5]]);
for (s = [-1, 1]) piece("front", "wool", "#3d4657") difference() { intersection() { polyhedron(out, faces); shape(s); } polyhedron(in, faces); holes(); }
piece("back", "silk", "#7d2248") difference() { polyhedron(out, faces); polyhedron(in, faces); holes(); front(); translate([-3*a, -3*a, -5]) cube([6*a, 6*a, hem + 5]); translate([0, 0, length]) scale([1, 1.2, 0.5]) sphere(r = h*0.46); }
for (s = [-1, 1]) piece("pocket", "silk", "#7d2248") difference() { intersection() { polyhedron(over, faces); translate([s*a*0.5, 0, length*0.26]) rotate([90, 0, 0]) linear_extrude(3*a) rotate(s*6) square([100, 17], center = true); } polyhedron(out, faces); }
deep = [for (r = rows) [r[0], r[2]]];
for (i = [0 : buttons - 1]) let(z = hem*0.75 + 24 + i*(low - hem*0.75 - 36)/max(1, buttons - 1)) piece("button", "bought", "#d9b13b") translate([0, -lookup(z, deep) + 0.6, z]) rotate([90, 0, 0]) { cylinder(d = 19, h = 3); translate([0, 0, 3]) cylinder(d1 = 19, d2 = 13, h = 1.6); }
piece("back strap", "silk", "#5d1735") difference() { intersection() { polyhedron(over, faces); translate([0, a*1.5, length*0.33]) cube([a*1.1, 3*a, 24], center = true); } polyhedron(out, faces); translate([-8, 0, 0]) cube(0.1); }
piece("back buckle", "bought", "#d9b13b") translate([0, lookup(length*0.33, deep) + 3, length*0.33]) rotate([-90, 0, 0]) linear_extrude(3) difference() { offset(2) square([26, 30], center = true); square([18, 22], center = true); }
