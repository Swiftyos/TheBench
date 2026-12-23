// Plaster bust
// also: bust, head sculpture, portrait bust, plaster head, classical bust
// A head and shoulders in white plaster, on a turned foot, like the ones in an old library. Shape it in clay first, make a mould, and cast it.
place("desk");
head = 200;       // how high the head is
shoulders = 300;  // how wide the shoulders are
foot = 150;       // how wide the foot is
stem = 85;        // how high the foot is
curls = 0.016;    // how deep the waves in the hair are, as a share of the head
nose = 0.105;     // how long the nose is, as a share of the head
H = head; W = shoulders/2; N = 2*22; up = stem + H*0.98; white = "#ded8ca";
rows = [[-0.6,0.27,0.27,0.3],[-0.32,0.225,0.27,0.265],[-0.13,0.21,0.265,0.245],[-0.03,0.27,0.27,0.245],[0,0.355,0.285,0.235],[0.05,0.405,0.31,0.25],[0.14,0.385,0.345,0.285],[0.22,0.39,0.37,0.302],[0.32,0.395,0.395,0.318],[0.45,0.402,0.42,0.332],[0.55,0.395,0.435,0.336],[0.63,0.42,0.44,0.336],[0.75,0.412,0.43,0.33],[0.86,0.345,0.38,0.29],[0.95,0.21,0.26,0.19],[1,0.03,0.05,0.03]];   // height, then how far the front, the back and the sides are from the middle
bumps = [[0,0.37,7,0.04,nose],[0,0.47,6,0.055,0.055],[11,0.35,5,0.022,0.035],[21,0.54,9,0.034,-0.08],[21,0.535,6.5,0.02,0.052],[17,0.612,13,0.02,0.036],[0,0.24,12,0.014,0.036],[0,0.188,10,0.015,0.036],[0,0.05,13,0.04,0.025],[46,0.44,13,0.05,0.016]];   // each feature of the face: the angle from the front, the height, how wide, how high, and how far it sticks out
high = concat([-0.6, -0.42, -0.24, -0.12, -0.05, -0.01], [for (i = [0 : 34]) 0.02 + i*0.0215], [0.79, 0.84, 0.885, 0.925, 0.96, 0.985, 1]); M = len(high);
function row(z, i = 0) = z <= rows[i + 1][0] || i > 13 ? let (t = (z - rows[i][0])/(rows[i + 1][0] - rows[i][0]), s = t*t*(3 - 2*t)*0.4 + t*0.6) rows[i]*(1 - s) + rows[i + 1]*s : row(z, i + 1);
function hair(u, z) = let (a = abs(u), edge = max(min(1, (a - 62)/14)*min(1, max(0, (z - 0.2)/0.06)), min(1, (z - 0.78)/0.05))) edge > 0 ? edge*(0.035 + curls*sin(u*8 + 130*sin(z*430))) : 0;
half = [for (z = high) let (r = row(z), near = [for (b = bumps) if (abs(z - b[1]) < b[3]*2.3) b]) [for (k = [0 : N/2])
  let (u = k*360/N, q = u*(u < 90 ? 0.62 + 0.38*u/90 : 1), out = (z > 0.2 && u > 60 || z > 0.77 ? hair(q, z) : 0) + sum([for (b = near) if (q < b[0] + 3*b[2]) b[4]*exp(-pow((q - b[0])/b[2], 2) - pow((z - b[1])/b[3], 2))]))
  [sin(q)*(r[3] + out), -cos(q)*((q < 90 ? r[1] : r[2]) + out), z]*H]];   // one side of the head: the other is the same in a mirror
skin = [for (h = half) each concat(h, [for (k = [N/2 - 1 : -1 : 1]) [-h[k][0], h[k][1], h[k][2]]])];
function sum(l, i = 0) = i < len(l) ? l[i] + sum(l, i + 1) : 0;
sides = concat([[for (i = [0 : N - 1]) i]], [for (j = [0 : M - 2], i = [0 : N - 1]) let (b = (i + 1) % N) each [[j*N + i, j*N + N + i, j*N + N + b], [j*N + i, j*N + N + b, j*N + b]]], [[for (i = [N - 1 : -1 : 0]) (M - 1)*N + i]]);
piece("bust", "plaster", white) {
  translate([0, 0, up]) polyhedron(skin, sides);
  for (s = [-1, 1]) translate([s*H*0.335, H*0.02, up + H*0.47]) rotate([-8, 0, s*24]) { scale([0.35, 0.8, 1.35]) sphere(r = H*0.1); }
  intersection() {
    translate([0, H*0.05, up - H*0.72]) union() { scale([W, H*0.42, H*0.4]) sphere(r = 1); translate([0, 0, H*0.2]) scale([W*0.55, H*0.33, H*0.34]) sphere(r = 1); translate([0, -H*0.08, -H*0.1]) scale([W*0.75, H*0.42, H*0.3]) sphere(r = 1); }
    translate([0, H, stem]) rotate([90, 0, 0]) linear_extrude(2*H) polygon(concat([for (a = [180 : 15 : 360]) [W*0.98*cos(a), H*0.5 + H*0.5*sin(a)]], [[W*0.98, H], [-W*0.98, H]]));
  }
}
piece("foot", "plaster", white) rotate_extrude() polygon([[0, 0], [foot/2, 0], [foot/2, 9], [foot*0.46, 14], [foot*0.3, 22], [foot*0.22, stem*0.5], [foot*0.24, stem - 18], [foot*0.34, stem - 9], [foot*0.34, stem], [0, stem]]);
