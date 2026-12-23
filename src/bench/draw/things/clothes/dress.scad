// Dress
// also: summer dress, sundress, frock, sleeveless dress
// A sleeveless dress: a fitted top sewn to a full skirt that falls in folds, with a sash tied in a bow at the back.
place("body");
waist = 720;      // how far it is round the waist
bust = 900;       // how far it is round the bust
skirt = 560;      // how long the skirt is
top = 400;        // how long the top is, from the shoulder to the waist
flare = 2.4;      // how much wider the hem is than the waist
folds = 10;       // how many folds the skirt has
cloth = 3;        // how thick the cloth is
w = waist/5.62; b = bust/5.62; n = folds*8;
module loft(r, o = 0, n = 48) { m = len(r); e = o < 0 ? 2 : 0;
  polyhedron(concat([for (j = [0 : m - 1], i = [0 : n - 1]) let(k = 1 + r[j][3]*cos(i*45)) [(r[j][1]*k + o)*cos(i*360/n), (r[j][2]*k + o)*sin(i*360/n), r[j][0] + (j == 0 ? -e : j == m - 1 ? e : 0)]], [[0, 0, r[0][0] - e], [0, 0, r[m - 1][0] + e]]),
    concat([for (i = [0 : n - 1]) [m*n, i, (i + 1)%n]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [for (i = [0 : n - 1]) [m*n + 1, (m - 1)*n + (i + 1)%n, (m - 1)*n + i]])); }
module skirt_(o) loft([for (q = [0 : 0.2 : 1]) let(k = 1 + (flare - 1)*pow(1 - q, 0.75)) [skirt*q, w*k, w*0.78*k, 0.1*pow(1 - q, 0.6)]], o, n);
module bodice(o) translate([0, 0, skirt]) loft([[0, w, w*0.78, 0], [top*0.2, w*1.05, w*0.82, 0], [top*0.47, b, b*0.76, 0], [top*0.66, b*1.01, b*0.68, 0], [top*0.82, b*1.06, b*0.52, 0], [top*0.9, b*1.04, b*0.45, 0], [top*0.96, b*0.84, b*0.4, 0], [top, b*0.6, b*0.36, 0]], o);
module neck(o) translate([0, -b*0.24, skirt + top*1.02]) scale([1, 1, 1.05]) sphere(r = b*0.62 + o);
module armholes(o) for (s = [-1, 1]) translate([s*b*1.16, 0, skirt + top*0.78]) scale([0.8, 0.8, 1.08]) sphere(r = b*0.46 + o);
piece("skirt", "cotton", "#f2a541") difference() { skirt_(0); skirt_(-cloth); translate([0, 0, -1]) cylinder(r = w*flare*2, h = 46); }
piece("hem band", "cotton", "#2a6f97") difference() { intersection() { skirt_(0); translate([0, 0, -1]) cylinder(r = w*flare*2, h = 46); } skirt_(-cloth); }
piece("top", "cotton", "#f2a541") difference() { bodice(0); bodice(-cloth); neck(0); armholes(0); }
piece("sash", "cotton", "#2a6f97") translate([0, 0, skirt - 22]) linear_extrude(44) difference() { scale([1, (w*0.82 + 5)/(w*1.05 + 5)]) circle(r = w*1.05 + 5); scale([1, (w*0.82)/(w*1.05)]) circle(r = w*1.05); }
piece("bow", "cotton", "#2a6f97") translate([0, w*0.82 + 4, skirt]) {
  for (s = [-1, 1]) { hull() { translate([0, 10, 0]) sphere(r = 11); translate([s*72, 14, 16]) scale([0.5, 0.45, 1]) sphere(r = 30); } hull() { translate([s*4, 8, -4]) cube([12, 5, 10], center = true); translate([s*42, 60, -190]) rotate([0, s*14, 0]) cube([46, 4, 8], center = true); } }
  translate([0, 12, 0]) scale([1, 0.8, 1.2]) sphere(r = 17); }
