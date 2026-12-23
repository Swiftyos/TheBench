// Kayak
// also: sea kayak, plywood kayak, stitch and glue kayak, touring kayak
// A narrow boat with a closed deck, made of thin plywood panels stitched and glued. You sit inside, and the rim round the opening keeps water out.
place("water");
length = 4600;    // how long it is
width = 620;      // how wide it is
deep = 250;       // how deep the sides are
peak = 90;        // how much the deck rises in the middle
ply = 6;          // how thick the plywood is
seat = 820;       // how long the opening is
holds(95, "a person", "seat");
n = 2*7; L = length/2; W = width/2; red = "#e4672e"; white = "#f4f1e8"; dark = "#2b2d30"; oy = 130;
function f(t) = pow(max(0, 1 - pow(abs(t), 2)), 0.9);          // how full the boat is, from the middle, 0, to an end, 1
function T(i) = 2*i/n - 1;
function key(t) = 95*pow(abs(t), 4);
function top(t) = deep + 75*pow(abs(t), 3);
function up(t) = peak*f(t)*(t < 0 ? 1.25 : 0.8);               // how far the deck rises there
keel = [for (i = [0 : n]) let (t = T(i)) [2, t*(L - 120), key(t)]];
chine = [for (i = [0 : n]) let (t = T(i)) [W*0.84*f(t) + 3, t*(L - 60), key(t) + 95*f(t) + 6]];
sheer = [for (i = [0 : n]) let (t = T(i)) [W*f(t) + 3, t*L, top(t)]];
ridge = [for (i = [0 : n]) let (t = T(i)) [2, t*L, top(t) + up(t) + 2]];
module skin(A, B, s, a) for (i = [a : a + n/2 - 1]) hull() for (p = [A[i], A[i + 1], B[i], B[i + 1]]) translate([s*p[0], p[1], p[2]]) cube([ply, abs(p[1]) < 1 ? 0.2 : ply, ply], center = true);
module oval(g) scale([(width*0.66 + g)/(seat + g), 1]) circle(d = seat + g);
for (h = [0, 1], s = [-1, 1]) { a = h*n/2; e = h == 0 ? "front" : "back";        // each panel is two lengths, joined in the middle
  piece(str(e, " bottom panel"), "plywood", white) skin(keel, chine, s, a); piece(str(e, " side panel"), "plywood", white) skin(chine, sheer, s, a);
  piece(str(e, " deck panel"), "plywood", red) difference() { skin(sheer, ridge, s, a); translate([0, oy, 0]) linear_extrude(900) oval(0); translate([0, (h == 0 ? -0.55 : 0.62)*L, 0]) cylinder(d = 210, h = 900); } }
translate([0, oy, top(oy/L) + peak*0.5 - 40]) piece("rim of the opening", "plywood", dark) { linear_extrude(75) difference() { oval(10); oval(-8); } translate([0, 0, 66]) linear_extrude(9) difference() { oval(50); oval(-8); } }
for (h = [-0.55, 0.62]) piece("hatch cover", "rubber", dark) translate([0, h*L, top(h) + up(h) - 34]) { cylinder(d = 210, h = 30); translate([0, 0, 28]) cylinder(d1 = 236, d2 = 224, h = 14); }
b = W*0.58; function V(x) = ply/2 + (x + ply/2)*101/(W*0.84 + 1);         // the inside of the bottom, x from the middle
piece("seat", "foam", "#3a3d40") translate([0, oy + 110, 0]) difference() { rotate([90, 0, 0]) linear_extrude(330, center = true) polygon([[0, V(0)], [b, V(b)], [b, V(b) + 40], [-b, V(b) + 40], [-b, V(b)]]); translate([0, 0, V(b) + 135]) scale([1, 1.15, 0.8]) sphere(d = 300, $fn = 24); }
piece("back rest", "foam", "#3a3d40") translate([0, oy + 292, V(b) + 115]) rotate([-12, 0, 0]) cube([W*1.1, 34, 170], center = true);
for (t = [-0.36, -0.29]) piece("deck cord", "rope", "#f2c230") for (s = [-1, 1]) hull() { translate([s*W*f(t)*0.82, t*L, top(t) + up(t)*0.18 + 6]) sphere(d = 8, $fn = 8); translate([0, t*L + 70, top(t) + up(t) + 7]) sphere(d = 8, $fn = 8); }
for (e = [-1, 1]) piece("carry handle", "rope", "#f2c230") translate([0, e*(L - 60), top(1) + 8]) rotate([90, 0, 90]) rotate_extrude() translate([26, 0]) circle(d = 9);
