// Rag doll
// also: cloth doll, fabric doll, soft doll, handmade doll
// A stuffed cloth doll with yarn plaits, button eyes, striped stockings and a dress with an apron.
place("hand");
height = 430;     // how tall the doll is
head = 105;       // how wide the head is
skirt = 180;      // how wide the skirt is
stripes = 5;      // how many stripes there are on each stocking
plait = 105;      // how long the plaits are
arm = 26;         // how thick the arms are
cloth = 2;        // how thick the cloth is
skin = "#f3d3b3"; hair = "#c6482f"; dress = "#3a7ca5"; r = head/2; hz = height - r*1.12; neck = hz - r*0.86; waist = height*0.46; hem = height*0.27; leg = arm; lx = leg*0.6; b = (hem - 6)/2/stripes;
module face(o) translate([0, 0, hz]) scale([1, 0.82, 1.02]) sphere(d = head + 2*o);
module arm_(s, o) hull() { translate([s*head*0.33, 0, neck - 34]) sphere(d = arm + 2*o); translate([s*height*0.225, -8, waist + 4]) sphere(d = arm*1.08 + 2*o); }
module chest(o) hull() { translate([0, 0, waist - o]) scale([1, 0.72, 1]) cylinder(d = head*0.72 + 2*o, h = 1); translate([0, 0, neck - 26]) scale([1, 0.62, 1]) sphere(d = head*0.78 + 2*o); translate([0, 0, neck + 6]) cylinder(d = head*0.36 + 2*o, h = 1); }
module legs(o) for (s = [-1, 1]) translate([s*lx, 0, 22]) cylinder(d = leg + 2*o, h = waist - 22 - o*3);
module inside() { face(-cloth); chest(-cloth); legs(-cloth); for (s = [-1, 1]) arm_(s, -cloth); }
piece("stuffing", "foam", "#fdfbf6") inside();
piece("head", "cotton", skin) difference() { face(0); inside(); }
piece("hair", "yarn", hair) difference() { translate([0, 3, hz + 3]) scale([1.09, 0.95, 1.08]) sphere(d = head); face(0); translate([0, -r, hz - r*0.32]) scale([1, 1, 1.1]) sphere(r = r*0.98); translate([0, 0, hz - r*1.6]) cube([2*head, 2*head, r*1.5], center = true); }
piece("body", "cotton", dress) difference() { chest(0); inside(); face(0); }
for (s = [-1, 1]) {
  piece("eye", "bought", "#2b2622") translate([s*r*0.36, -r*0.76, hz + r*0.05]) rotate([80, 0, s*14]) cylinder(d = head*0.11, h = 7, center = true);
  piece("cheek", "felt", "#ef8f8a") translate([s*r*0.54, -r*0.66, hz - r*0.28]) scale([1, 0.35, 1]) sphere(d = head*0.15);
  piece("plait", "yarn", hair) for (i = [0 : 5]) translate([s*(r*1.05 + 5 + i*1.2), -r*0.12, hz - r*0.15 - i*plait/6]) scale([1, 0.85, 1.05]) sphere(d = 25 - i*1.2);
  piece("plait ribbon", "ribbon", "#f3b61f") translate([s*(r*1.05 + 12), -r*0.12, hz - r*0.15 - plait*0.94 - 8]) { cylinder(d1 = 17, d2 = 14, h = 9, center = true); for (t = [-1, 1]) hull() { cube([4, 4, 5], center = true); translate([t*17, -3, 0]) cube([4, 5, 17], center = true); } translate([0, 0, -10]) cylinder(d1 = 17, d2 = 10, h = 12, center = true); }
  piece("arm", "cotton", skin) difference() { arm_(s, 0); inside(); chest(0); }
  piece("sleeve", "cotton", dress) difference() { hull() { translate([s*head*0.27, 0, neck - 28]) sphere(d = arm*1.6); translate([s*head*0.46, -2, neck - 46]) sphere(d = arm*1.56); } arm_(s, 0); chest(0); }
  for (i = [0 : 2*stripes - 1]) piece("stocking", "cotton", i%2 ? "#fbf4ea" : "#d1495b") translate([s*lx, 0, 22 + i*b]) difference() { cylinder(d = leg, h = b); translate([0, 0, -1]) cylinder(d = leg - 2*cloth, h = b + 2); }
  piece("leg", "cotton", skin) translate([s*lx, 0, 22 + 2*stripes*b]) difference() { cylinder(d = leg, h = waist - 22 - 2*stripes*b); translate([0, 0, -1]) cylinder(d = leg - 2*cloth, h = waist); }
  piece("shoe", "felt", "#2b2622") difference() { hull() { translate([s*lx, 2, 15]) sphere(d = 30); translate([s*lx*1.1, -26, 12]) sphere(d = 24); } translate([s*lx, 0, 22]) cylinder(d = leg, h = 50); translate([s*lx, 0, 22]) cylinder(d = 99, h = 50); }
}
piece("mouth", "felt", "#c8323c") translate([0, -r*0.74, hz - r*0.3]) rotate([82, 0, 0]) rotate(205) rotate_extrude(angle = 130) translate([r*0.27, 0]) circle(d = 4);
n = 60; q = [[0, 1], [0.35, 0.8], [0.7, 0.58], [1, 0.4]];
function bell(o) = concat([for (p = q, i = [0 : n - 1]) let(k = skirt/2*p[1]*(1 + 0.1*(1 - p[0])*cos(i*36)) + o) [k*cos(i*360/n), k*0.78*sin(i*360/n), hem + (waist - hem)*p[0] + (o < 0 ? (p[0] == 0 ? -1 : p[0] == 1 ? 1 : 0) : 0)]], [[0, 0, hem - (o < 0 ? 1 : 0)], [0, 0, waist + (o < 0 ? 1 : 0)]]);
sides = concat([for (i = [0 : n - 1]) [4*n, i, (i + 1)%n]], [for (j = [0 : 2], i = [0 : n - 1]) let(b = (i + 1)%n) [j*n + i, j*n + n + i, j*n + n + b, j*n + b]], [for (i = [0 : n - 1]) [4*n + 1, 3*n + (i + 1)%n, 3*n + i]]);
piece("skirt", "cotton", dress) difference() { polyhedron(bell(0), sides); polyhedron(bell(-cloth), sides); }
piece("apron", "cotton", "#fbf4ea") intersection() { difference() { polyhedron(bell(2), sides); polyhedron(bell(0), sides); } translate([0, 0, hem + 14]) rotate([90, 0, 0]) linear_extrude(300) hull() { translate([-skirt*0.17, 18]) circle(r = 16); translate([skirt*0.17, 18]) circle(r = 16); translate([-skirt*0.13, waist - hem - 14]) square([skirt*0.26, 1]); } }
