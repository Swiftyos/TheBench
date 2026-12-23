// Drawstring bag
// also: gift bag, pouch, cinch sack, laundry bag, shoe bag, marble bag
// A soft cloth bag. Pull the cord and its neck gathers shut.
place("desk");
width = 170;      // how wide the full bag is
height = 270;     // how high it is
neck = 56;        // how wide the gathered neck is
frill = 55;       // how high the frill above the cord is
folds = 14;       // how many folds there are
cord = 6;         // how thick the cord is
cloth = 2.5;      // how thick the cloth is
r = width/2; g = neck/2; zc = height - frill; n = folds*8;
// Each ring: how high, how far out, how deep its folds are.
rings = [[0, r*0.72, 0], [zc*0.04, r*0.88, 0], [zc*0.18, r, 0], [zc*0.4, r*0.99, 0], [zc*0.56, r*0.86, 0.03], [zc*0.72, r*0.64, 0.06], [zc*0.88, g*1.45, 0.1], [zc, g, 0.07], [zc + frill*0.35, g*1.3, 0.1], [zc + frill*0.7, g*1.75, 0.13], [height, g*2.1, 0.15]];
module skin(o) { m = len(rings); polyhedron(concat([for (q = rings, i = [0 : n - 1]) let(k = q[1]*(1 + q[2]*cos(i*45)) + o, t = i*360/n) [k*cos(t), k*sin(t), q[0] + (o < 0 ? (q[0] < 1 ? cloth : q[0] > height - 1 ? 1 : 0) : 0)]], [[0, 0, o < 0 ? cloth : 0], [0, 0, height + (o < 0 ? 1 : 0)]]),
  concat([for (i = [0 : n - 1]) [m*n, i, (i + 1)%n]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(a = j*n, b = (i + 1)%n) [a + i, a + n + i, a + n + b, a + b]], [for (i = [0 : n - 1]) [m*n + 1, (m - 1)*n + (i + 1)%n, (m - 1)*n + i]])); }
module ring() rotate_extrude() translate([g*1.07 + cord*0.4, 0]) circle(d = cord);
module run(p, q) hull() { translate(p) sphere(d = cord); translate(q) sphere(d = cord); }
piece("bag", "cotton", "#3a7ca5") difference() { skin(0); skin(-cloth); translate([0, 0, zc]) ring(); }
front = -g*1.07 - cord*0.7; end = -height*0.28;
piece("cord", "rope", "#f4c95d") translate([0, 0, zc]) { ring(); translate([0, front - 2, 0]) sphere(d = cord*2.2);
  for (s = [-1, 1]) { run([s*3, front - 2, -2], [s*14, -r*0.72, -30]); run([s*14, -r*0.72, -30], [s*22, -r - 5, end]); } }
for (s = [-1, 1]) piece("bead", "wood", "#d1495b") translate([s*22, -r - 5, zc + end - 6]) sphere(d = 19);
