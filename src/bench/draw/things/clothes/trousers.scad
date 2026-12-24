// Trousers
// also: pants, jeans, slacks, chinos, long trousers
// Straight trousers of strong denim with a waistband, belt loops, pockets and turned-up ends.
place("body");
waist = 860;      // how far it is round the waist
hips = 1010;      // how far it is round the hips
leg = 760;        // how long the inside of the leg is
rise = 250;       // how high it is from the crotch to the top
hem = 410;        // how far it is round the bottom of a leg
turn_up = 45;     // how high the turned-up ends are
cloth = 3;        // how thick the cloth is
w = waist/5.47; h = hips/5.47; r = hem/2/PI; band = 40; top = leg + rise;
module loft(g, o = 0, n = 48) { m = len(g);
  polyhedron([for (j = [0 : m - 1], i = [0 : n - 1]) [g[j][3] + (g[j][1] + o)*cos(i*360/n), (g[j][2] + o)*sin(i*360/n), g[j][0]]],
    concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]])); }
module leg_(s, o) loft([[o < 0 ? -2 : 0, r, r, s*h*0.56], [leg*0.5, r*1.12, r*1.14, s*h*0.54], [leg*0.85, h*0.47, h*0.57, s*h*0.515], [leg, h*0.49, h*0.64, s*h*0.503], [leg + rise*0.22, h*0.46, h*0.62, s*h*0.5]], o);
module seat(o) loft([[leg - 6 - o, h*0.985, h*0.62, 0], [leg + rise*0.2, h, h*0.71, 0], [leg + rise*0.5, h*0.99, h*0.71, 0], [top - band + (o < 0 ? 2 : 0), w, w*0.72, 0]], o);
for (s = [-1, 1]) {
  piece("leg", "denim", "#35588a") difference() { union() { leg_(s, 0); seat(0); } leg_(s, -cloth); seat(-cloth); translate([s > 0 ? -h*2 : 0, -h*2, -5]) cube([h*2, h*4, top + 10]); }
  piece("turn-up", "denim", "#a9c1dd") translate([s*h*0.56, 0, 0]) difference() { cylinder(r = r + 4, h = turn_up); translate([0, 0, -1]) cylinder(r1 = r, r2 = r*1.012, h = turn_up + 2); }
  piece("back pocket", "denim", "#27466f") intersection() { difference() { seat(3); seat(0); } translate([s*h*0.47, 0, leg + rise*0.42]) rotate([-90, 0, 0]) linear_extrude(h*2) polygon([[-46, -48], [46, -48], [46, 34], [0, 52], [-46, 34]]); }
  piece("front pocket", "denim", "#27466f") intersection() { difference() { seat(2.5); seat(0); } translate([s*h*0.72, 0, leg + rise*0.62]) rotate([90, 0, 0]) linear_extrude(h*2) rotate(s*-24) square([11, 120], center = true); }
}
module ring(o0, o1, z0, z1) translate([0, 0, z0]) linear_extrude(z1 - z0) difference() { scale([1, (w*0.72 + o1)/(w + o1)]) circle(r = w + o1); scale([1, (w*0.72 + o0)/(w + o0)]) circle(r = w + o0); }
piece("waistband", "denim", "#27466f") ring(-cloth, 2, top - band, top);
for (a = [25, 90, 155, 235, 305]) piece("belt loop", "denim", "#a9c1dd") intersection() { ring(2, 5, top - band - 4, top + 2); rotate(a) translate([0, -6, 0]) cube([h*2, 12, top*2]); }
piece("fly", "denim", "#27466f") intersection() { difference() { seat(2.5); seat(0); } translate([4, -h, leg + rise*0.36]) rotate([90, 0, 0]) translate([0, 0, -h*0.6]) linear_extrude(h) polygon([[0, 0], [26, 40], [26, rise], [0, rise]]); }
piece("button", "bought", "#c9a227") translate([14, -w*0.72 - 2, top - band/2]) rotate([90, 0, 0]) cylinder(d = 18, h = 4);
