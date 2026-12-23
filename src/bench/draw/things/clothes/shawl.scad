// Shawl
// also: triangle shawl, wrap, stole, crochet shawl, shoulder wrap
// A big triangle of soft wool worn round the shoulders. Its point hangs down the back, and a brooch holds the front.
place("body");
back = 560;       // how far the point hangs down the back
front = 430;      // how far the ends hang down in front
shoulders = 420;  // how wide the shoulders are
stripe = 34;      // how wide the stripes are
fringe = 70;      // how long the fringe is
brooch = 44;      // how big the brooch is
cloth = 3;        // how thick the wool is
n = 56; neck = 105; e = shoulders/2 - 70; gap = 7;
function down(l, w) = l*0.97 - w*0.72*(1 - exp(-l/w*1.3));
/* Every way from the neck: x, y, how far to the edge, how wide the shoulder is there, a small fold, how far out the neck is. */
ways = [for (i = [0 : n]) let(a = -90 + gap + i*(360 - 2*gap)/n, x = cos(a), y = sin(a), f = max(0, -y), b = max(0, y)) [x, y, 330 + (back - 330)*pow(b, 3) + (front - 330)*pow(f, 4), e*(0.55 + 0.45*x*x) + 22, 0.045*cos(i*360/7), neck*(1 - 0.2*y*y)]];
top = fringe + max([for (q = ways) down(q[2], q[3])]);
function line(t, o, d = 0) = [for (q = ways) let(l = t*q[2] + d, w = q[3], s = q[5] + (w*(1 - exp(-l/w*1.15)) + l*0.12)*(1 + q[4]*t) + o) [s*q[0], s*q[1], top - down(l, w)]];
/* A strip between lines of points: out along the outside, back along the inside, shut at both ends. */
module strip(P, name, stuff, col) { k = len(P); r = k/2; N = n + 1; piece(name, stuff, col) polyhedron([for (p = P) each p], concat([for (j = [0 : k - 1], i = [0 : n - 1]) let(a = j*N, b = ((j + 1)%k)*N) [a + i, b + i, b + i + 1, a + i + 1]], [for (j = [0 : r - 2]) [(k - 1 - j)*N, (k - 2 - j)*N, (j + 1)*N, j*N]], [for (j = [0 : r - 2]) [j*N + n, (j + 1)*N + n, (k - 2 - j)*N + n, (k - 1 - j)*N + n]])); }
module band(p, q, name, col) { L = q - p > 0.2 ? [q, (p + q)/2, p] : [q, p]; strip(concat([for (t = L) line(t, 0)], [for (j = [len(L) - 1 : -1 : 0]) line(L[j], -cloth)]), name, "wool", col); }
s = stripe/400; g = 0.94 - 4*s;
band(0, 0.3, "top", "#3c5a78"); band(0.3, g, "middle", "#3c5a78"); band(g, g + s, "stripe", "#f2c14e"); band(g + s, g + 2*s, "stripe", "#f7efe0"); band(g + 2*s, g + 3*s, "stripe", "#d1495b"); band(g + 3*s, 1, "edge", "#3c5a78");
l1 = line(1, 0, fringe); l0 = line(1, 0, 4); k1 = line(1, -cloth, fringe); k0 = line(1, -cloth, 4);
strip([[for (i = [0 : n]) i%2 ? l1[i] : l0[i]], line(1, 0), line(1, -cloth), [for (i = [0 : n]) i%2 ? k1[i] : k0[i]]], "fringe", "yarn", "#f7efe0");
b = line(0.12, 0)[0]; piece("brooch", "bought", "#e3b23c") translate([0, b[1] - 1, b[2]]) rotate([68, 0, 0]) { cylinder(d = brooch, h = 4, center = true); translate([0, 0, 2]) cylinder(d1 = brooch*0.5, d2 = brooch*0.3, h = 5); }
