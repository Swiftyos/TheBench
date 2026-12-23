// Cloth face mask
// also: fabric face mask, pleated mask, face covering, dust mask
// Two layers of cotton with three pleats, a bendy wire over the nose and soft loops for the ears.
place("body");
wide = 180;       // how wide it is
high = 105;       // how high it is
bulge = 58;       // how far it stands out over the nose
pleats = 3;       // how many pleats there are
loop = 62;        // how far the ear loops reach back
edge = 11;        // how wide the bound edges are
cloth = 3;        // how thick the cloth is, both layers
a = wide/2; b = a - edge; n = 24;
/* Front view: x across, t from the bottom to the top. Each pleat steps out a little and folds under. */
function y(x, t, o) = let(q = min(1, abs(x/b))) -bulge*(1 - pow(q, 2.2))*(0.72 + 0.28*sin(180*t)) - o - (((t*pleats)%1) < 0.5 ? 3.4*(1 - ((t*pleats)%1)*1.6) : 0.4)*(1 - pow(q, 6));
function z(x, t) = high/2 + (t - 0.5)*high*(1 + 0.22*(1 - pow(min(1, abs(x/b)), 2)));
rows = [for (k = [0 : pleats - 1]) each [(k + 0.001)/pleats, (k + 0.499)/pleats, (k + 0.501)/pleats, (k + 0.999)/pleats]]; r = len(rows);
function loop_(x) = concat([for (t = rows) [x, y(x, t, cloth), z(x, t)]], [for (i = [r - 1 : -1 : 0]) [x, y(x, rows[i], 0), z(x, rows[i])]]);
module skin(P) { m = len(P); k = len(P[0]); e = (m - 1)*k; polyhedron([for (q = P) each q], concat([for (i = [0 : r - 2]) [k - 1 - i, k - 2 - i, i + 1, i]], [for (j = [0 : m - 2], i = [0 : k - 1]) let(p = j*k, q = (i + 1)%k) [p + i, p + q, p + k + q, p + k + i]], [for (i = [0 : r - 2]) [e + i, e + i + 1, e + k - 2 - i, e + k - 1 - i]])); }
piece("mask", "cotton", "#4c9f9a") skin([for (i = [0 : n]) loop_(-b + i*2*b/n)]);
for (s = [-1, 1]) { x = s*(a - edge/2);
  piece("side binding", "cotton", "#f2e3c6") translate([x, -cloth/2, high/2]) cube([edge, cloth, high*1.02], center = true);
  piece("ear loop", "rope", "#f2e3c6") translate([s*(a - 3), 1.5, high/2]) rotate([0, 90, 0]) for (i = [0 : 15]) hull() for (q = [i, i + 1]) translate([-(high/2 - 8)*cos(q*180/16), loop*sin(q*180/16), 0]) sphere(d = 4); }
piece("nose wire", "bought", "#c9ced4") translate([0, 0, 0]) for (i = [-4 : 3]) hull() for (q = [i, i + 1]) translate([q*8, y(q*8, 0.999, cloth) - 1, z(q*8, 0.999) - 6]) cube([1, 2, 5], center = true);
