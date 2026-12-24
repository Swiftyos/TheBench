// Nutcracker
// also: nutcracker soldier, wooden soldier, christmas nutcracker, toy soldier
// A turned and painted wooden soldier. Lift the lever at his back, put a nut in his mouth and press the lever down: his jaw cracks it.
place("desk");
height = 380;     // how high the soldier is
body = 74;        // how wide the chest is
base = 104;       // how wide the base is
hat = 88;         // how high the hat is
leg = 30;         // how thick the legs are
k = height/380; r = body/2; red = "#c4222b"; blue = "#23408e"; gold = "#eebb3a"; skin = "#f0c39c"; white = "#fbfaf5"; hip = 26 + 104*k; neck = hip + 96*k; brow = neck + 62*k;
module turned(p, name, c) piece(name, "hardwood", c) rotate_extrude() polygon(p);
piece("base", "hardwood", "#2a7a43") translate([0, 0, 9]) cube([base, base, 18], center = true);
for (s = [-1, 1]) translate([s*r*0.48, 0, 18]) {
  turned([[0, 0], [leg*0.5, 0], [leg*0.52, 40*k], [leg*0.56, 46*k], [0, 46*k]], "boot", "#1d1e22");
  piece("toe", "hardwood", "#1d1e22") translate([0, -leg*0.62, 0]) intersection() { translate([0, 0, 1]) scale([0.42, 0.62, 0.45]) sphere(r = leg); translate([-50, -50, 0]) cube([100, 50 + leg*0.14, 50]); }
  translate([0, 0, 46*k]) turned([[0, 0], [leg*0.46, 0], [leg*0.5, hip - 18 - 46*k], [0, hip - 18 - 46*k]], "trouser leg", white);
}
translate([0, 0, hip]) turned([[0, 0], [r*1.12, 0], [r*0.86, 26*k], [r*0.84, 34*k], [r, 60*k], [r, 78*k], [r*0.8, 92*k], [0, neck - hip]], "coat", red);
piece("belt", "leather", "#1d1e22") translate([0, 0, hip + 25*k]) difference() { cylinder(r = r*0.93, h = 10*k); translate([0, 0, -1]) cylinder(r = r*0.85, h = 12*k); }
piece("belt buckle", "bought", gold) translate([0, -r*0.93 - 1, hip + 30*k]) cube([17, 4, 15*k], center = true);
for (z = [0.5, 0.66, 0.82], s = [-1, 1]) piece("gold button", "bought", gold) translate([s*11, -sqrt(r*r - 121)*(z == 0.5 ? 0.95 : 1), hip + 96*k*z]) sphere(d = 8);
for (s = [-1, 1]) translate([s*(r + 11), 0, 0]) { piece("arm", "hardwood", red) hull() { translate([-3, 0, neck - 20*k]) sphere(d = 26); translate([0, 0, hip + 12*k]) sphere(d = 19); } piece("hand", "hardwood", skin) translate([0, 0, hip - 6*k]) sphere(d = 20); piece("gold shoulder", "hardwood", gold) translate([-4, 0, neck - 7*k]) scale([1, 1, 0.45]) sphere(d = 32); }
translate([0, 0, neck]) {
  piece("head", "hardwood", skin) difference() { rotate_extrude() polygon([[0, 0], [r*0.6, 0], [r*0.72, 8*k], [r*0.74, 62*k], [0, 62*k]]); translate([0, r*0.2, 20*k]) rotate([90, 0, 90]) linear_extrude(25, center = true) polygon([[-r, -8*k - r*0.4], [0, -8*k], [r, -8*k], [r, 9*k + r*0.4], [0, 9*k], [-r, 8*k]]); }
  for (s = [-1, 1]) piece("eye", "card", "#1d1e22") translate([s*10, -r*0.7, 44*k]) scale([1, 0.5, 1.3]) sphere(d = 7);
  piece("nose", "hardwood", "#e58f6f") translate([0, -r*0.78, 37*k]) sphere(d = 11);
  for (s = [-1, 1]) piece("moustache", "felt", white) translate([s*9, -r*0.76, 30*k]) rotate([0, s*18, 0]) scale([1.5, 0.7, 0.6]) sphere(d = 13);
  opens([0, r*0.2, 20*k], [1, 0, 0], by = 20) { piece("jaw and lever", "hardwood", white) { translate([-12, -r*0.8, 13*k]) cube([24, r*1.8 + 14, 14*k]); translate([-12, r + 4, -80*k]) cube([24, 10, 104*k]); } piece("beard", "felt", white) translate([0, -r*0.72 - 8, 2*k]) scale([1, 0.5, 1.5]) sphere(d = 24*k); }
  for (s = [-1, 1]) piece("hair", "felt", white) translate([s*r*0.74, 4, 24*k]) scale([0.4, 1, 1.4]) sphere(d = 30*k);
}
translate([0, 0, brow]) { turned([[0, 0], [r*0.9, 0], [r*0.9, 6], [r*0.8, 8], [r*0.86, hat*k], [r*0.6, hat*k + 6], [0, hat*k + 6]], "hat", blue); piece("hat brim", "leather", "#1d1e22") translate([0, -r*0.62, 0]) scale([1, 0.75, 1]) cylinder(r = r*0.72, h = 3);
  piece("hat badge", "bought", gold) translate([0, -r*0.84, hat*k*0.5]) rotate([90, 0, 0]) cylinder(d = 25, h = 5, $fn = 8, center = true); piece("feather", "felt", red) translate([0, -r*0.55, hat*k + 2]) hull() { sphere(d = 13); translate([0, 6, 34*k]) sphere(d = 18); } }
