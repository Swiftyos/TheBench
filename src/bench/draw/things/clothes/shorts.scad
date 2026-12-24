// Shorts
// also: running shorts, gym shorts, swimming shorts, football shorts, boxer shorts
// Loose shorts with a gathered elastic waist that ties with a cord, and a stripe down each side.
place("body");
waist = 800;      // how far it is round the waist
hips = 1040;      // how far it is round the hips
leg = 190;        // how long the inside of the leg is
rise = 270;       // how high it is from the crotch to the top
hem = 660;        // how far it is round the bottom of a leg
stripe = 34;      // how wide the stripe down the side is
cloth = 3;        // how thick the cloth is
w = waist/5.47; h = hips/5.47; r = hem/2/PI; band = 42; top = leg + rise;
module loft(g, o = 0, n = 36) { m = len(g);
  polyhedron([for (j = [0 : m - 1], i = [0 : n - 1]) [g[j][3] + (g[j][1] + o)*cos(i*360/n), (g[j][2] + o)*sin(i*360/n), g[j][0]]],
    concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]])); }
module all(s, o) { loft([[o < 0 ? -2 : 0, r*0.94, r*1.07, s*(r*0.94 + 4)], [leg*0.6, h*0.5, h*0.67, s*h*0.505], [leg, h*0.49, h*0.68, s*h*0.498], [leg + rise*0.2, h*0.46, h*0.64, s*h*0.48]], o);
  loft([[leg - 8 - o, h*0.98, h*0.66, 0], [leg + rise*0.22, h, h*0.74, 0], [leg + rise*0.55, h*0.97, h*0.72, 0], [top - band - 14, w*1.1, w*0.84, 0], [top - band + (o < 0 ? 2 : 0), w, w*0.74, 0]], o); }
module slab(z0, z1) translate([-h*2, -h*2, z0]) cube([h*4, h*4, z1 - z0]);
module inside(s) { all(s, -cloth); translate([s > 0 ? -h*2 : 0, -h*2, -5]) cube([h*2, h*4, top + 10]); }
module down(s, z) translate([s > 0 ? h*0.5 : -h*2.5, -stripe/2, z]) cube([h*2, stripe, top - band - z]);
for (s = [-1, 1]) {
  piece("leg", "cotton", "#e63946") difference() { all(s, 0); inside(s); down(s, 0); slab(-1, 20); }
  piece("side stripe", "cotton", "#f8f4ea") difference() { intersection() { all(s, 0); down(s, 20); } inside(s); }
  piece("hem", "cotton", "#f8f4ea") difference() { intersection() { all(s, 0); slab(0, 20); } inside(s); }
}
piece("waistband", "cotton", "#b8232f") translate([0, 0, top - band]) linear_extrude(band) difference() { polygon([for (i = [0 : 143]) let(k = i%4 < 2 ? 3 : 0) [(w + k)*cos(i*2.5), (w*0.74 + k)*sin(i*2.5)]]); scale([1, (w*0.74 - cloth)/(w - cloth)]) circle(r = w - cloth); }
piece("cord", "rope", "#f8f4ea") translate([0, -w*0.74 - 5, top - band*0.55]) { sphere(d = 13); for (s = [-1, 1]) { translate([s*15, -2, 3]) rotate([90, 0, 0]) rotate_extrude() translate([11, 0]) circle(d = 5); hull() { sphere(d = 5); translate([s*13, -20, -78 - s*8]) sphere(d = 5); } translate([s*13, -20, -80 - s*8]) sphere(d = 9); } }
