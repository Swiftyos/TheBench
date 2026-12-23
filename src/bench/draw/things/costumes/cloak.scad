// Cloak
// also: hooded cloak, hooded cape, wizard cloak, elf cloak, travelling cloak
// A long hooded cloak that hangs to the ankles in deep folds and closes at the neck with a leaf clasp.
place("body");
length = 1250;    // how long it is, from the neck to the hem
shoulders = 440;  // how wide the shoulders are
hem_width = 900;  // how wide the bottom is
folds = 11;       // how many folds there are
hood = 300;       // how high the hood is
band = 55;        // how wide the band along the bottom is
cloth = 3;        // how thick the cloth is
s = shoulders/2; h = hem_width/2; n = 88; g = hood/300; r = 90;
rows = [[0, h, h*0.74, 0.1, 24], [band/length, h*0.98, h*0.72, 0.1, 23.5], [0.3, h*0.66 + s*0.32, h*0.47 + s*0.24, 0.09, 21], [0.6, h*0.3 + s*0.7, h*0.2 + s*0.46, 0.07, 18], [0.82, s*1.06, s*0.68, 0.03, 16], [0.91, s*0.97, s*0.58, 0.01, 14], [0.96, s*0.74, s*0.5, 0, 12], [1, r, r, 0, 10]];
function edge(q, o) = [for (i = [0 : n]) let(a = q[4] - 90 + i*(360 - 2*q[4])/n, k = 1 + q[3]*cos(i*360*folds/n)) [(q[1]*k + o)*cos(a), (q[2]*k + o)*sin(a), q[0]*length]];
function strip(q) = let(u = edge(q, 0), v = edge(q, -cloth)) concat(u, [for (i = [n : -1 : 0]) v[i]]);
module sheet(P) { m = len(P); k = len(P[0]); e = (m - 1)*k; polyhedron([for (r = P) each r], concat([for (i = [0 : n - 1]) [i, i + 1, k - 2 - i, k - 1 - i]], [for (j = [0 : m - 2], i = [0 : k - 1]) let(p = j*k, q = (i + 1)%k) [p + i, p + k + i, p + k + q, p + q]], [for (i = [0 : n - 1]) [e + k - 1 - i, e + k - 2 - i, e + i + 1, e + i]])); }
piece("cloak", "wool", "#2f4d3a") sheet([for (i = [1 : 7]) strip(rows[i])]);
piece("hem band", "wool", "#c79a3b") sheet([strip(rows[0]), strip(rows[1])]);
module head(o) hull() { translate([0, 14, 142*g]) scale([0.98, 1.08, 1.16]) sphere(r = 122*g + o); translate([0, 128*g, 236*g]) sphere(r = 30 + o); cylinder(r = r + o, h = 12); }
module face(o) translate([0, -120*g, 142*g]) scale([0.74, 1.2, 1.06]) sphere(r = 108*g + o);
translate([0, 0, length]) {
  piece("hood", "wool", "#2f4d3a") difference() { head(0); translate([0, 0, -0.01]) cylinder(r = r - cloth, h = 13); head(-cloth); face(0); translate([-20, -200, -1]) cube([40, 200, 40]); }
  piece("hood edge", "wool", "#c79a3b") difference() { intersection() { head(cloth); face(16); translate([-300, -300, 14]) cube(600); } head(0); face(0); }
}
piece("clasp", "bought", "#d9b13b") translate([0, -r - 0.5, length - 16]) rotate([90, 0, 0]) linear_extrude(4) for (s = [-1, 1]) translate([s*17, 0]) rotate(s*70) intersection() { translate([-13, 0]) circle(r = 24); translate([13, 0]) circle(r = 24); }
