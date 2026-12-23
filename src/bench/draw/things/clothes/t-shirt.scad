// T-shirt
// also: tee, tee shirt, short sleeved top, cotton top
// A light cotton top with short sleeves and a round neck. It goes on over the head.
place("body");
chest = 1040;     // how far it is round the chest
length = 700;     // how long it is, from the shoulder to the hem
shoulders = 430;  // how wide the shoulders are
sleeve = 190;     // how long the sleeves are
neck = 175;       // how wide the neck opening is
cloth = 3;        // how thick the cloth is
a = chest/5.32; h = shoulders/2;
module loft(r, o = 0, n = 48) { m = len(r); e = o < 0 ? 2 : 0;
  polyhedron([for (j = [0 : m - 1], i = [0 : n - 1]) [(r[j][1] + o)*cos(i*360/n), (r[j][2] + o)*sin(i*360/n), r[j][0] + (j == 0 ? -e : j == m - 1 ? e : 0)]],
    concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) [j*n + i, j*n + n + i, j*n + n + (i + 1)%n, j*n + (i + 1)%n]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]])); }
module torso(o) loft([[0, a*1.02, a*0.68], [length*0.35, a*0.96, a*0.62], [length*0.62, a, a*0.66], [length*0.78, a*1.02, a*0.6], [length - 85, h*0.98, a*0.5], [length - 55, h*0.9, a*0.45], [length - 25, h*0.68, a*0.4], [length, neck/2 + 4, a*0.36]], o);
module arm(s, o) hull() { translate([s*(h - 62), 0, length - 122]) sphere(r = 72 + o); translate([s*(h - 62), 0, length - 122]) rotate([0, s*142, 0]) translate([0, 0, sleeve - (o < 0 ? 8 : 10)]) cylinder(r = 78 + o, h = 10); }
module hole(o) translate([0, -a*0.16, length + 10]) rotate([14, 0, 0]) scale([1, 0.82, 1]) cylinder(r = neck/2 + o, h = 160, center = true);
piece("body", "cotton", "#2a9d8f") difference() { torso(0); torso(-cloth); for (s = [-1, 1]) arm(s, -cloth); hole(18); }
for (s = [-1, 1]) piece("sleeve", "cotton", "#2a9d8f") difference() { arm(s, 0); arm(s, -cloth); torso(0); }
piece("neckband", "cotton", "#f4efe2") difference() { intersection() { torso(1); hole(18); } torso(-cloth); hole(0); }
