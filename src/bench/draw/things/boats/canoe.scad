// Canoe
// also: plywood canoe, open canoe, stitch and glue canoe, two-person canoe
// Long plywood panels, stitched together edge to edge and glued. The rails along the top and the bars across keep its shape.
place("water");
length = 4600;    // how long it is
width = 860;      // how wide it is
deep = 330;       // how deep it is in the middle
rise = 210;       // how much higher the ends are
ply = 6;          // how thick the plywood is
rail = 34;        // how thick the rails are
holds(160, "two people", "seat");
n = 2*7; L = length/2; W = width/2; c = "#c0392b"; oak = "#c98a4b";
function f(t) = pow(max(0, 1 - pow(abs(t), 2.1)), 0.85);      // how full the boat is, from the middle, 0, to an end, 1
function key(t) = 60*pow(abs(t), 5);                          // the line of the bottom
function top(t) = deep + rise*pow(abs(t), 3.2);               // the line of the rail
function T(i) = 2*i/n - 1;
bottom = [for (i = [0 : n]) let (t = T(i)) [W*0.56*f(t) + 3, t*(L - 90), key(t)]];
chine = [for (i = [0 : n]) let (t = T(i)) [W*0.88*f(t) + 3, t*(L - 36), key(t) + (top(t) - key(t))*0.34]];
sheer = [for (i = [0 : n]) let (t = T(i)) [W*f(t) + 3, t*L, top(t)]];
function flip(p, s) = [s*p[0], p[1], p[2]];
module dot(p, s) translate(flip(p, s)) cube([ply, abs(p[1]) < 1 ? 0.2 : ply, ply], center = true);
module skin(A, B, s, a) for (i = [a : a + n/2 - 1]) hull() for (p = [A[i], A[i + 1], B[i], B[i + 1]]) dot(p, s);
for (h = [0, 1]) { a = h*n/2; e = h == 0 ? "front" : "back";       // each panel is two lengths, joined in the middle
  piece(str(e, " bottom panel"), "plywood", c) for (i = [a : a + n/2 - 1]) hull() for (p = [bottom[i], bottom[i + 1]], s = [-1, 1]) dot(p, s);
  for (s = [-1, 1]) { piece(str(e, " low side panel"), "plywood", c) skin(bottom, chine, s, a); piece(str(e, " top side panel"), "plywood", "#d9503f") skin(chine, sheer, s, a); } }
for (s = [-1, 1]) {
  piece("rail", "wood", oak) for (i = [0 : n - 1]) hull() for (p = [sheer[i], sheer[i + 1]]) translate(flip(p, s) + [s*(ply/2 + 10), 0, 0]) cube([20, 20, rail], center = true);
  piece("end deck", "plywood", oak) for (i = [0 : 1]) hull() for (p = [sheer[i], sheer[i + 1]], x = [-1, 1]) translate([x*(p[0] - 3), s < 0 ? p[1] + 4 : -p[1] - 4, p[2] + rail/2 + 2]) cube(ply, center = true); }
function mid(A, y, k) = let (i = max([for (j = [0 : n - 1]) if (A[j][1] <= y) j]), r = (y - A[i][1])/(A[i + 1][1] - A[i][1])) A[i][k]*(1 - r) + A[i + 1][k]*r;
function room(y, z) = let (a = mid(chine, y, 0), b = mid(sheer, y, 0), za = mid(chine, y, 2), zb = mid(sheer, y, 2)) a + (b - a)*(z - za)/(zb - za) - ply*0.6;      // half the room inside
module across(n_, t, drop, wide, thick, k) { z = top(t) - drop - thick/2; a = t*L - wide/2; b = a + wide; piece(n_, "wood", k) translate([0, 0, z]) linear_extrude(thick) polygon([[-room(a, z), a], [room(a, z), a], [room(b, z), b], [-room(b, z), b]]); }
for (t = [-0.56, 0.5]) across("seat", t, 95, 240, 27, "#e2c08d");
across("middle bar", 0, 12, 95, 27, oak); for (t = [-0.3, 0.28]) across("cross bar", t, 12, 69, 20, oak);
translate([20, -120, ply/2 + 16]) rotate(4) piece("loose paddle", "wood", "#e4a93c") { rotate([90, 0, 0]) cylinder(d = 30, h = 900, center = true); translate([0, -640, 0]) hull() { cube([150, 340, 8], center = true); cube([60, 470, 8], center = true); } translate([0, 455, 0]) rotate([0, 90, 0]) cylinder(d = 32, h = 100, center = true); }
