// Stuffed dog
// also: plush dog, toy puppy, soft dog, cuddly dog, stuffed puppy
// A stuffed puppy that sits up by itself, with long floppy ears, a patch over one eye and a red collar.
place("floor");
height = 280;     // how high it is, to the top of the head
body = 155;       // how wide the body is
head = 128;       // how wide the head is
ear = 98;         // how long the ears are
tail = 88;        // how long the tail is
bone = 100;       // how long the bone is
cloth = 3;        // how thick the furry cloth is
fur = "#e6c79a"; brown = "#8a5230"; pale = "#fdf6ea"; r = head/2; hz = height - r*0.92; k = body/155;
module trunk(o) hull() { translate([0, 14, body*0.4]) scale([1, 0.94, 0.8]) sphere(d = body + 2*o); translate([0, -10, hz - head*0.62]) sphere(d = body*0.62 + 2*o); }
module skull(o) translate([0, -22, hz]) scale([1, 0.94, 0.92]) sphere(d = head + 2*o);
module muzzle(o) hull() { translate([0, -22 - r*0.7, hz - r*0.26]) scale([1.1, 1, 0.86]) sphere(r = r*0.5 + o); translate([0, -22 - r*1.12, hz - r*0.28]) scale([1.1, 1, 0.8]) sphere(r = r*0.4 + o); }
module leg(s, o) hull() { translate([s*30*k, -34*k, hz - head*0.74]) sphere(d = 36*k + 2*o); translate([s*33*k, -72*k, 20*k]) sphere(d = 40*k + 2*o); }
module haunch(s, o) { hull() { translate([s*56*k, 16, 44*k]) scale([0.74, 1, 0.98]) sphere(d = 88*k + 2*o); translate([s*62*k, -44*k, 18*k]) sphere(d = 36*k + 2*o); } }
module inside() { trunk(-cloth); skull(-cloth); for (s = [-1, 1]) { leg(s, -cloth); haunch(s, -cloth); } }
module bib() translate([0, -74*k, hz - head*0.8]) scale([0.66, 1, 1.1]) sphere(d = body*0.56);
module patch() translate([r*0.46, -22 - r*0.8, hz + r*0.2]) scale([0.9, 1, 1.15]) sphere(d = head*0.34);
piece("stuffing", "foam", "#fdfbf6") inside();
piece("body", "cloth", fur) difference() { trunk(0); inside(); bib(); skull(0); for (s = [-1, 1]) { leg(s, 0); haunch(s, 0); } }
piece("bib", "cloth", pale) difference() { intersection() { trunk(0); bib(); } inside(); skull(0); for (s = [-1, 1]) leg(s, 0); }
piece("head", "cloth", fur) difference() { skull(0); inside(); muzzle(0); patch(); }
piece("eye patch", "cloth", brown) difference() { intersection() { skull(0); patch(); } inside(); muzzle(0); }
piece("muzzle", "cloth", pale) difference() { muzzle(0); skull(-cloth); }
piece("nose", "felt", "#2b2622") difference() { translate([0, -22 - r*1.5, hz - r*0.12]) scale([1.4, 0.8, 1]) sphere(d = head*0.14); muzzle(0); }
piece("tongue", "felt", "#ef6f7f") difference() { translate([0, -22 - r*1.34, hz - r*0.6]) rotate([22, 0, 0]) hull() { cube([18, 3, 10], center = true); translate([0, 0, -18]) rotate([90, 0, 0]) cylinder(d = 18, h = 3, center = true); } muzzle(0); }
for (s = [-1, 1]) {
  piece("leg", "cloth", pale) difference() { leg(s, 0); inside(); haunch(s, 0); }
  piece("haunch", "cloth", fur) difference() { haunch(s, 0); inside(); }
  piece("ear", "cloth", brown) difference() { hull() { translate([s*r*0.72, -14, hz + r*0.64]) scale([1, 1, 0.6]) sphere(d = 30); translate([s*r*1.16, -20, hz + r*0.2]) scale([0.42, 1, 1]) sphere(d = 40); translate([s*r*1.2, -24, hz + r*0.64 - ear]) scale([0.36, 1, 1]) sphere(d = 46); } skull(0); }
  piece("eye", "bought", "#1c1d1f") translate([s*r*0.42, -22 - r*0.86, hz + r*0.2]) sphere(d = head*0.11);
}
piece("tail", "cloth", fur) difference() { hull() { translate([0, body*0.5, body*0.24]) sphere(d = 32); translate([0, body*0.5 + tail*0.5, body*0.24 + tail*0.72]) sphere(d = 18); } trunk(0); }
piece("collar", "leather", "#d1344b") difference() { translate([0, -14, hz - head*0.5]) rotate([10, 0, 0]) cylinder(d = body*0.68, h = 15, center = true); trunk(0); skull(0); }
piece("bone", "felt", "#ffffff") difference() { translate([0, -112*k, 11]) { rotate([0, 90, 0]) cylinder(d = 17, h = bone*0.7, center = true); for (s = [-1, 1], t = [-1, 1]) translate([s*bone*0.4, t*9, 0]) sphere(d = 22); } for (s = [-1, 1]) leg(s, 0); }
