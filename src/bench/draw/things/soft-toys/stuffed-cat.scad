// Stuffed cat
// also: plush cat, toy cat, soft cat, cuddly kitten, toy kitten
// A stuffed ginger cat that sits up with its tail wrapped round its feet. It has felt stripes and stiff thread whiskers.
place("floor");
height = 270;     // how high it is, to the top of the head
body = 150;       // how wide the body is
head = 122;       // how wide the head is
ear = 46;         // how high the ears are
tail = 30;        // how thick the tail is
stripe = 13;      // how wide the stripes are
cloth = 3;        // how thick the furry cloth is
fur = "#e59244"; pale = "#fdf3e1"; dark = "#a8531f"; r = head/2; hz = height - r*0.92; k = body/150;
module trunk(o) hull() { translate([0, 12, body*0.4]) scale([1, 0.94, 0.8]) sphere(d = body + 2*o); translate([0, -12, hz - head*0.62]) sphere(d = body*0.58 + 2*o); }
module skull(o) translate([0, -26, hz]) scale([1.06, 0.92, 0.9]) sphere(d = head + 2*o);
module leg(s, o) hull() { translate([s*24*k, -38*k, hz - head*0.72]) sphere(d = 30*k + 2*o); translate([s*25*k, -66*k, 18*k]) sphere(d = 36*k + 2*o); }
module haunch(s, o) { hull() { translate([s*54*k, 14, 44*k]) scale([0.72, 1, 0.98]) sphere(d = 88*k + 2*o); translate([s*56*k, -34*k, 17*k]) sphere(d = 34*k + 2*o); } }
module inside() { trunk(-cloth); skull(-cloth); for (s = [-1, 1]) { leg(s, -cloth); haunch(s, -cloth); } }
piece("stuffing", "foam", "#fdfbf6") inside();
module bib() translate([0, -70*k, hz - head*0.68]) scale([0.62, 1, 1]) sphere(d = body*0.6);
piece("body", "cloth", fur) difference() { trunk(0); inside(); bib(); skull(0); for (s = [-1, 1]) { leg(s, 0); haunch(s, 0); } }
piece("bib", "cloth", pale) difference() { intersection() { trunk(0); bib(); } inside(); skull(0); for (s = [-1, 1]) leg(s, 0); }
piece("head", "cloth", fur) difference() { skull(0); inside(); }
piece("nose", "felt", "#e0687a") translate([0, -26 - r*1.12, hz - r*0.08]) scale([1.3, 0.8, 0.9]) sphere(d = head*0.11);
for (s = [-1, 1]) {
  piece("leg", "cloth", pale) difference() { leg(s, 0); inside(); haunch(s, 0); }
  piece("haunch", "cloth", fur) difference() { haunch(s, 0); inside(); }
  piece("cheek", "cloth", pale) difference() { translate([s*r*0.2, -26 - r*0.84, hz - r*0.26]) scale([1, 0.8, 0.8]) sphere(d = head*0.32); skull(0); }
  piece("ear", "cloth", fur) difference() { translate([s*r*0.62, -20, hz + r*0.62]) rotate([0, s*18, 0]) hull() { scale([1, 0.5, 0.4]) sphere(d = 50); translate([0, 0, ear]) sphere(d = 9); } skull(0); translate([s*r*0.62, -33, hz + r*0.62]) rotate([0, s*18, 0]) hull() { translate([0, 0, 14]) sphere(d = 20); translate([0, 2, ear - 12]) sphere(d = 5); } }
  piece("eye", "bought", "#4f9d4a") translate([s*r*0.42, -26 - r*0.84, hz + r*0.18]) sphere(d = head*0.13);
  for (a = [-16, 0, 16]) piece("whisker", "thread", "#fdf3e1") translate([s*r*0.34, -26 - r*1.02, hz - r*0.24]) rotate([0, a*s, s*24]) rotate([0, s*90, 0]) cylinder(d = 1.2, h = 40);
  piece("face stripe", "felt", dark) intersection() { difference() { skull(1.5); skull(0); } translate([s*stripe*1.15, -26 - r*0.5, hz + r*0.9]) cube([stripe*0.6, r*1.1, r*0.7], center = true); }
}
for (i = [0 : 2]) piece("back stripe", "felt", dark) difference() { intersection() { trunk(1.5); translate([-body, 14, body*0.5 + i*stripe*2.4]) cube([2*body, body, stripe]); } trunk(0); for (s = [-1, 1]) haunch(s, 0); }
m = 14; function at(t) = let(a = 62 - 218*t) [(body*0.5 + tail*0.62)*1.06*cos(a), 6 + (body*0.5 + tail*0.62)*1.12*sin(a), tail/2 + 1];
module run(i0, i1) difference() { for (i = [i0 : i1 - 1]) hull() for (q = [i, i + 1]) translate(at(q/m)) sphere(d = tail*(1 - 0.22*q/m)); for (s = [-1, 1]) { haunch(s, 0); leg(s, 0); } trunk(0); }
piece("tail", "cloth", fur) run(0, m - 4); piece("tail tip", "cloth", pale) difference() { run(m - 4, m); translate(at((m - 4)/m)) sphere(d = tail*(1 - 0.22*(m - 4)/m)); }
