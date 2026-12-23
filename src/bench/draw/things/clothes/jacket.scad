// Jacket
// also: bomber jacket, zip jacket, coat, windbreaker, fleece jacket
// A short warm jacket that zips up the front, with a stand-up collar, slanted pockets and ribbed cuffs and hem.
place("body");
chest = 1120;     // how far it is round the chest
length = 640;     // how long it is, from the shoulder to the hem
shoulders = 450;  // how wide the shoulders are
sleeve = 560;     // how long each sleeve is
rib = 60;         // how high the ribbed hem and cuffs are
collar = 55;      // how high the collar is
cloth = 3;        // how thick the cloth is, with its lining
a = chest/5.32; h = shoulders/2; k = sleeve/560; z = length - 122; neck = 86; top = length - 4;
module loft(r, o = 0, n = 40) { m = len(r); e = o < 0 ? 2 : 0;
  polyhedron([for (j = [0 : m - 1], i = [0 : n - 1]) [(r[j][1] + o)*cos(i*360/n), (r[j][2] + o)*sin(i*360/n), r[j][0] + (j == 0 ? -e : j == m - 1 ? e : 0)]],
    concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]])); }
module torso(o) loft([[rib, a*0.88, a*0.62], [rib + 25, a*0.98, a*0.7], [length*0.62, a, a*0.68], [length*0.78, a*1.01, a*0.6], [length - 85, h*0.98, a*0.48], [length - 55, h*0.9, a*0.43], [length - 25, h*0.68, a*0.38], [length, neck, a*0.34]], o);
module arm(s, o) { hull() { translate([s*(h - 60), 0, z]) sphere(r = 76 + o); translate([s*(h + 52), 6, z - 250*k]) sphere(r = 62 + o); }
  hull() { translate([s*(h + 52), 6, z - 250*k]) sphere(r = 62 + o); wrist(s) cylinder(r = 52 + o, h = 4, center = true); } }
module wrist(s) translate([s*(h + 58), -50, z - 470*k]) rotate([-14, 0, 0]) children();
module ribbed(rx, ry, high, n) linear_extrude(high) difference() { polygon([for (i = [0 : n*4 - 1]) let(q = i%4 < 2 ? 2 : -0.5, t = i*90/n) [(rx + q)*cos(t), (ry + q)*sin(t)]]); scale([1, (ry - cloth)/(rx - cloth)]) circle(r = rx - cloth); }
module strip(w, y0, y1) translate([-w/2, y0, -1]) cube([w, y1 - y0, length*2]);
module inside() { torso(-cloth); for (s = [-1, 1]) arm(s, -cloth); }
piece("front", "nylon cloth", "#4f6d4a") difference() { torso(0); inside(); strip(12, -a*2, 0); strip(a*4, 0, a*2); }
piece("back", "nylon cloth", "#4f6d4a") difference() { torso(0); inside(); strip(a*4, -a*2, 0); }
for (s = [-1, 1]) {
  piece("sleeve", "nylon cloth", "#6b8a63") difference() { arm(s, 0); arm(s, -cloth); wrist(s) cylinder(r = 48, h = 20, center = true); torso(0); }
  piece("cuff", "knitted cloth", "#e07a3f") wrist(s) translate([0, 0, -rib - 2]) ribbed(47, 47, rib, 22);
}
piece("pocket", "nylon cloth", "#e07a3f") intersection() { difference() { torso(3); torso(0); } for (s = [-1, 1]) translate([s*a*0.56, 0, length*0.33]) rotate([90, 0, 0]) linear_extrude(a*2) rotate(s*20) square([15, 130], center = true); }
piece("hem", "knitted cloth", "#e07a3f") difference() { ribbed(a*0.88, a*0.62, rib, 46); strip(12, -a*2, 0); }
piece("collar", "knitted cloth", "#e07a3f") translate([0, 0, length]) difference() { ribbed(neck, a*0.34, collar, 26); strip(12, -a*2, 0); }
piece("zip", "bought", "#c9ccd0") { intersection() { difference() { torso(-0.5); torso(-cloth); } strip(12, -a*2, 0); } for (q = [[0, rib, a*0.62], [length, length + collar, a*0.34]]) translate([-6, -q[2], q[0]]) cube([12, cloth, q[1] - q[0]]); translate([-5, -a*0.34 - 5, length + collar - 28]) cube([10, 5.5, 12]); translate([-3, -a*0.34 - 5, length + collar - 50]) cube([6, 2, 24]); }
