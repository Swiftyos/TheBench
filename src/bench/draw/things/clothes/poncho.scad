// Poncho
// also: wool poncho, blanket poncho, serape, cape poncho
// One big square of woven cloth with a hole for the head. It hangs in points front and back, with stripes and a fringe.
place("body");
size = 1050;      // how wide the square of cloth is
shoulders = 420;  // how wide the shoulders are
neck = 220;       // how wide the neck hole is
stripe = 46;      // how wide the stripes are
fringe = 60;      // how long the fringe is
collar = 45;      // how high the collar is
cloth = 3;        // how thick the cloth is
n = 64; c = size*0.7071 - neck/2; e = shoulders/2 - neck*0.36; r0 = neck/2;
/* l is how far along the cloth from the neck: first it goes out over the shoulders, then it falls. */
function down(l, w) = l*0.97 - w*0.72*(1 - exp(-l/w*1.3));
ways = [for (i = [0 : n - 1]) let(a = i*360/n, x = cos(a), y = sin(a)) [x, y, c/(abs(x) + abs(y)), e*(0.55 + 0.45*x*x) + 20, 0.05*cos(a*8), r0*(1 - 0.18*y*y)]];
top = fringe + max([for (q = ways) down(q[2], q[3])]);
/* One line round the cloth, a share t of the way to its edge and d further, and o outside it. */
function ring(t, o, d = 0) = [for (q = ways) let(l = t*q[2] + d, w = q[3], s = q[5] + (w*(1 - exp(-l/w*1.15)) + l*0.12)*(1 + q[4]*t) + o) [s*q[0], s*q[1], top - down(l, w)]];
module band(p, q, name, col) { L = q - p > 0.2 ? [q, (p + q)/2, p] : [q, p]; m = 2*len(L);
  polyhedron_(concat([for (t = L) ring(t, 0)], [for (j = [len(L) - 1 : -1 : 0]) ring(L[j], -cloth)]), m, name, col); }
module polyhedron_(P, m, name, col) piece(name, name == "fringe" ? "yarn" : "wool", col) polyhedron([for (r = P) each r], [for (j = [0 : m - 1], i = [0 : n - 1]) let(a = j*n, s = ((j + 1)%m)*n, b = (i + 1)%n) [a + i, s + i, s + b, a + b]]);
k = stripe/c; cols = ["#e0a030", "#2f5d62", "#f3e6c8", "#2f5d62", "#e0a030"]; g = 0.9 - 5*k;
band(0, 0.32, "yoke", "#a63d2f"); band(0.32, g, "ground", "#a63d2f"); for (i = [0 : 4]) band(g + i*k, g + (i + 1)*k, "stripe", cols[i]); band(0.9, 1, "edge", "#a63d2f");
long = ring(1, 0, fringe); short = ring(1, 0, 4); long2 = ring(1, -cloth, fringe); short2 = ring(1, -cloth, 4);
polyhedron_([[for (i = [0 : n - 1]) i%2 ? long[i] : short[i]], ring(1, 0), ring(1, -cloth), [for (i = [0 : n - 1]) i%2 ? long2[i] : short2[i]]], 4, "fringe", "#f3e6c8");
piece("collar", "knitted cloth", "#2f5d62") translate([0, 0, top]) linear_extrude(collar) difference() { polygon([for (i = [0 : 95]) let(a = i*3.75, q = i%4 < 2 ? 2 : -0.5) [(r0 + q)*cos(a), (r0*0.82 + q)*sin(a)]]); scale([1, (r0*0.82 - cloth)/(r0 - cloth)]) circle(r = r0 - cloth); }
