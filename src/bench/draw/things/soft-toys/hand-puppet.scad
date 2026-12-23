// Hand puppet
// also: glove puppet, lion puppet, puppet show animal, theatre puppet
// A lion that fits over your hand like a glove: one finger moves the head, and your thumb and another finger move the paws.
place("hand");
height = 300;     // how high it is
wide = 130;       // how wide the bottom is
head = 100;       // how wide the head is
mane = 11;        // how many tufts there are in the mane
arm = 40;         // how thick the arms are
cloth = 3;        // how thick the cloth is
gold = "#eba937"; brown = "#a3541f"; r = head/2; hz = height - r*1.35; sh = hz - r*0.9;
module robe(o) { hull() { scale([1, 0.62, 1]) cylinder(d = wide + 2*o, h = 1); translate([0, 0, sh - 40]) scale([1, 0.7, 1]) sphere(d = wide*0.72 + 2*o); } hull() { translate([0, 0, sh - 40]) scale([1, 0.7, 1]) sphere(d = wide*0.6 + 2*o); translate([0, 0, sh + 8]) cylinder(d = head*0.5 + 2*o, h = 6); }
  for (s = [-1, 1]) hull() { translate([s*wide*0.2, 0, sh - 40]) sphere(d = arm + 2*o); translate([s*wide*0.68, -12, sh - 22]) sphere(d = arm + 2*o); } }
module hem() translate([-300, -300, -1]) cube([600, 600, 27]);
module paw() for (s = [-1, 1]) translate([s*(wide*0.6 + 100), -10, sh - 20]) cube([200, 200, 200], center = true);
piece("body", "fleece", gold) difference() { robe(0); robe(-cloth); translate([0, 0, -1]) scale([1, 0.62, 1]) cylinder(d = wide - 2*cloth, h = 6); hem(); paw(); translate([0, 0, sh + 6]) cylinder(d = head*0.5 - 2*cloth, h = 20); }
piece("hem", "fleece", "#d1344b") difference() { intersection() { robe(0); hem(); } robe(-cloth); translate([0, 0, -1]) scale([1, 0.62, 1]) cylinder(d = wide - 2*cloth, h = 6); }
piece("paw", "fleece", brown) difference() { intersection() { robe(0); paw(); } robe(-cloth); }
translate([0, 0, hz]) {
  piece("head", "fleece", gold) difference() { sphere(d = head); translate([0, 0, -r - 2]) cylinder(d = head*0.36, h = r); }
  piece("mane", "felt", brown) translate([0, 4, 0]) rotate([90, 0, 0]) linear_extrude(9, center = true) difference() { for (i = [0 : mane - 1]) rotate((i + 0.5)*360/mane - 90) hull() { translate([r*0.9, 0]) circle(r = r*0.36); translate([r*1.42, 0]) circle(r = r*0.12); } circle(r = sqrt(r*r - 8.5*8.5)); translate([-r*0.55, -r*2 - 4]) square([r*1.1, r]); }
  piece("snout", "fleece", "#fbeccb") translate([0, -r*0.84, -r*0.26]) scale([1.2, 0.75, 0.85]) sphere(d = head*0.42);
  piece("nose", "felt", "#33211a") translate([0, -r*1.14, -r*0.1]) scale([1.4, 0.7, 0.9]) sphere(d = head*0.13);
  for (s = [-1, 1]) { piece("eye", "bought", "#1c1d1f") translate([s*r*0.38, -r*0.86, r*0.2]) sphere(d = head*0.11); piece("ear", "fleece", gold) translate([s*r*0.7, -6, r*0.82]) scale([1, 0.55, 1]) sphere(d = head*0.32); }
}
