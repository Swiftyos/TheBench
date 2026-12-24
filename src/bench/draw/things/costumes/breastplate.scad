// Armour breastplate
// also: armor breastplate, chest plate, cuirass, knight armour, foam armour, costume armour
// A chest and back plate in costume foam, with gold edges, a leather belt and a skirt of hanging plates. It opens at the sides.
place("body");
chest = 1040;     // how far it is round the chest
length = 430;     // how long it is from the shoulder to the waist
shoulders = 420;  // how wide the shoulders are
rim = 18;         // how wide the gold edge is
plates = 11;      // how many plates hang from the belt
skirt = 140;      // how long the hanging plates are
foam = 10;        // how thick the foam is
a = chest/5.32; h = shoulders/2; z0 = skirt + 8; rx = a*0.88; ry = a*0.67;
module loft(r, o = 0, n = 44) { m = len(r); e = o < 0 ? 2 : 0;
  polyhedron([for (j = [0 : m - 1], i = [0 : n - 1]) let(s = sin(i*360/n)) [(r[j][1] + o)*cos(i*360/n), (r[j][2] + o)*s - (s < -0.98 ? r[j][3] : 0), r[j][0] + (j == 0 ? -e : j == m - 1 ? e : 0)]],
    concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]])); }
module torso(o) translate([0, 0, z0]) loft([[0, rx, ry, 0], [34, rx, ry, 0], [length*0.3, a*0.92, a*0.7, 8], [length*0.55, a, a*0.77, 12], [length*0.7, a*1.02, a*0.72, 9], [length*0.82, h*0.98, a*0.58, 4], [length*0.89, h*0.9, a*0.5, 0], [length*0.95, h*0.7, a*0.43, 0], [length, h*0.5, a*0.38, 0]], o);
module neck(o) translate([0, -a*0.2, z0 + length + 20]) scale([1, 1.2, 1]) sphere(r = h*0.5 + o);
module armhole(o) for (s = [-1, 1]) translate([s*h*0.45, 0, z0 + length*0.7]) rotate([0, s*90, 0]) scale([1.18, 0.8, 1]) cylinder(r = length*0.19 + o, h = 500);
module half(f) translate([-a*3, f ? 0 : -a*3, -1]) cube([6*a, a*3, 2000]);
for (f = [0, 1]) piece(f ? "back plate" : "chest plate", "foam", "#aab2ba") difference() { intersection() { torso(0); half(f); } torso(-foam); neck(rim); armhole(rim); }
piece("neck edge", "foam", "#d4a72c") difference() { intersection() { torso(0); neck(rim); } torso(-foam); neck(0); armhole(rim); }
for (s = [0, 1]) mirror([s, 0, 0]) piece("arm edge", "foam", "#d4a72c") difference() { intersection() { torso(0); armhole(rim); translate([0, -500, 0]) cube([1000, 1000, 2000]); } torso(-foam); armhole(0); }
piece("belt", "leather", "#5b3a24") translate([0, 0, z0 - 4]) linear_extrude(38) difference() { scale([1, (ry + 3)/(rx + 3)]) circle(r = rx + 3); scale([1, ry/rx]) circle(r = rx); }
piece("buckle", "bought", "#d4a72c") translate([0, -ry - 3, z0 + 15]) rotate([90, 0, 0]) linear_extrude(5) difference() { offset(5) square([46, 40], center = true); square([34, 28], center = true); }
for (i = [0 : plates - 1]) { t = -90 + (i + 0.5)*360/plates; wide = norm([rx*sin(t), ry*cos(t)])*2*PI/plates*0.93;
  piece("hanging plate", "foam", i%2 ? "#aab2ba" : "#8d97a1") translate([(rx - 3)*cos(t), (ry - 3)*sin(t), z0 - 4]) rotate(atan2(sin(t)/ry, cos(t)/rx) + 90) rotate([-9, 0, 0]) rotate([90, 0, 0]) linear_extrude(5, center = true) { translate([-wide/2, -skirt*0.8]) square([wide, skirt*0.8]); translate([0, -skirt*0.8]) scale([1, skirt*0.2/(wide/2)]) circle(r = wide/2); } }
