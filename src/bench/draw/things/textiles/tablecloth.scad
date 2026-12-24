// Tablecloth
// also: table cloth, table cover, picnic cloth, party tablecloth
// A cloth that covers a table and hangs down over its edges in soft folds. It's drawn as it hangs, without the table.
place("floor");
wide = 800;       // how wide the table is
long = 1200;      // how long the table is
drop = 260;       // how far it hangs down
band = 34;        // how wide the coloured bands are
folds = 7;        // how many folds there are along each side
cloth = 3;        // how thick the cloth is
n = folds*5; a = wide/2 + cloth; b = long/2 + cloth;
edge = concat([for (i = [0 : n - 1]) [2*i/n - 1, -1, 0, -1]], [for (i = [0 : n - 1]) [1, 2*i/n - 1, 1, 0]], [for (i = [0 : n - 1]) [1 - 2*i/n, 1, 0, 1]], [for (i = [0 : n - 1]) [-1, 1 - 2*i/n, -1, 0]]);
/* Each point round the edge, and how far it swings out at the bottom: a little in waves, and a lot at the corners. */
base = [for (q = edge) let(x = q[0]*a, y = q[1]*b, k = exp(-pow((a - abs(x) + b - abs(y))/110, 2)), c = k*drop*0.3, f = (12 + 12*cos(180*folds*(q[2] == 0 ? q[0] : q[1])))*(1 - k)) [x, y, q[2]*f + sign(x)*c, q[3]*f + sign(y)*c]];
function ring(z, o) = let(h = (drop - z)/drop, u = 1 - o/a, v = 1 - o/b) [for (q = base) [q[0]*u + h*q[2], q[1]*v + h*q[3], z]];
function flat(r, z) = [for (p = r) [p[0], p[1], z]];
function faces(m, n) = concat([for (i = [0 : n - 1]) [m*n, i, (i + 1)%n]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [for (i = [0 : n - 1]) [m*n + 1, (m - 1)*n + (i + 1)%n, (m - 1)*n + i]]);
function solid(rs) = concat([for (r = rs) each r], [[0, 0, rs[0][0][2]], [0, 0, rs[len(rs) - 1][0][2]]]);
six = faces(5, 4*n);
over = solid([ring(band, 0), ring(drop*0.5, 0), ring(drop - 12, 0), ring(drop - 3, 2), flat(ring(drop, 8), drop + cloth)]);
under = solid([ring(-1, cloth), ring(drop*0.5, cloth), ring(drop - 12, cloth), ring(drop - 3, cloth + 2), flat(ring(drop, cloth + 8), drop)]);
module frame(o, w) translate([0, 0, drop - 1]) linear_extrude(20) difference() { square([wide - 2*o, long - 2*o], center = true); square([wide - 2*o - 2*w, long - 2*o - 2*w], center = true); }
piece("cloth", "cotton", "#fbf7ec") difference() { polyhedron(over, six); polyhedron(under, six); frame(70, band); frame(80 + band, 10); }
piece("band", "cotton", "#d62839") difference() { intersection() { polyhedron(over, six); frame(70, band); } polyhedron(under, six); }
piece("thin band", "cotton", "#d62839") difference() { intersection() { polyhedron(over, six); frame(80 + band, 10); } polyhedron(under, six); }
piece("hem", "cotton", "#d62839") difference() { polyhedron(solid([ring(0, 0), ring(band, 0)]), faces(2, 4*n)); polyhedron(under, six); }
