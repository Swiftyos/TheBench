// Chef hat
// also: cook hat, baker hat, toque, kitchen hat
// A white cotton hat: a stiff band round the head, and a tall puffy top gathered into it in pleats.
place("body");
round = 580;      // how far it is round the head
band = 80;        // how high the band is
puff = 150;       // how high the puffy top is
wide = 1.42;      // how much wider the top is than the band
pleats = 18;      // how many pleats there are
cloth = 3;        // how thick the cloth is
r = round/2/PI; n = pleats*8;
rings = [[0, 1, 0.03], [0.1, 1.08, 0.06], [0.28, 1 + (wide - 1)*0.62, 0.065], [0.5, 1 + (wide - 1)*0.95, 0.06], [0.68, wide, 0.05], [0.84, wide*0.93, 0.045], [0.95, wide*0.74, 0.045], [0.99, wide*0.45, 0.04], [0.97, wide*0.1, 0]];
module puffy(o) { m = len(rings); polyhedron(concat([for (q = rings, i = [0 : n - 1]) let(k = q[1]*r*(1 + q[2]*cos(i*45)) + o, t = i*360/n) [k*cos(t), k*sin(t), q[0]*puff + (o < 0 ? (q[0] == 0 ? -1 : q[0] > 0.6 ? o : 0) : 0)]], [[0, 0, o < 0 ? -1 : 0], [0, 0, 0.97*puff + (o < 0 ? o : 0)]]),
  concat([for (i = [0 : n - 1]) [m*n, i, (i + 1)%n]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(a = j*n, b = (i + 1)%n) [a + i, a + n + i, a + n + b, a + b]], [for (i = [0 : n - 1]) [m*n + 1, (m - 1)*n + (i + 1)%n, (m - 1)*n + i]])); }
piece("band", "cotton", "#f3f1ea") scale([0.93, 1.07, 1]) difference() { cylinder(r = r + 2, h = band); translate([0, 0, -1]) cylinder(r = r - cloth, h = band + 2); }
piece("puffy top", "cotton", "#ffffff") translate([0, 0, band]) scale([0.93, 1.07, 1]) difference() { puffy(0); puffy(-cloth); }
piece("stripe", "ribbon", "#e4572e") scale([0.93, 1.07, 1]) translate([0, 0, 10]) difference() { cylinder(r = r + 4, h = 12); translate([0, 0, -1]) cylinder(r = r + 2, h = 14); }
