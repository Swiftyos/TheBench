// Stuffed bunny
// also: stuffed rabbit, plush bunny, toy rabbit, soft bunny, cuddly rabbit
// A soft rabbit that sits up by itself, with long floppy ears, a round white tail and a felt carrot.
place("floor");
height = 270;     // how high it is, sitting, without the ears
body = 150;       // how wide the body is
head = 125;       // how wide the head is
ear = 165;        // how long the ears are
foot = 58;        // how thick the feet are
cloth = 3;        // how thick the furry cloth is
fur = "#c9b8a8"; pale = "#fbf4ea"; pink = "#f2a7b5"; r = head/2; hz = height - head*0.45;
module trunk(o) hull() { translate([0, 0, body*0.45]) scale([1, 0.88, 0.9]) sphere(d = body + 2*o); translate([0, 0, hz - head*0.5]) scale([1, 0.85, 0.6]) sphere(d = body*0.56 + 2*o); }
module skull(o) translate([0, -4, hz]) scale([0.96, 0.94, 0.88]) sphere(d = head + 2*o);
module arm(s, o) hull() { translate([s*body*0.34, -8, hz - head*0.56]) sphere(d = foot*0.62 + 2*o); translate([s*body*0.2, -body*0.62, body*0.62]) sphere(d = foot*0.66 + 2*o); }
module paw(s, o) hull() { translate([s*body*0.34, -body*0.2, foot*0.46]) scale([1, 1, 0.92]) sphere(d = foot + 2*o); translate([s*body*0.42, -body*0.8, foot*0.6]) scale([0.86, 0.6, 1.16]) sphere(d = foot + 2*o); }
module tummy() translate([0, -body*0.44, body*0.52]) scale([0.72, 0.24, 0.95]) sphere(d = body*0.8);
module inside() { trunk(-cloth); skull(-cloth); for (s = [-1, 1]) { arm(s, -cloth); paw(s, -cloth); } }
module ears(s) translate([s*r*0.34, 4, hz + r*0.66]) rotate([s < 0 ? 0 : -8, s*10, 0]) { if ($children > 0) children(); }
module lobe(s, k) scale([k, 0.42, 1]) hull() { translate([0, 0, 6]) sphere(d = head*0.2); for (z = [0.4, 0.55, 0.7]) translate([s*5, 0, ear*z]) sphere(d = head*0.4); translate([s*6, 0, ear - 14]) sphere(d = 28); }
module groove(s) translate([0, -head*0.13, 0]) hull() { translate([s*2, 0, ear*0.24]) sphere(d = 10); translate([s*5, 0, ear*0.58]) scale([0.56, 0.4, 1.3]) sphere(d = head*0.38); translate([s*6, 2, ear - 24]) sphere(d = 10); }
piece("stuffing", "foam", "#fdfbf6") inside();
piece("body", "cloth", fur) difference() { trunk(0); inside(); tummy(); skull(0); for (s = [-1, 1]) { arm(s, 0); paw(s, 0); } }
piece("tummy", "cloth", pale) difference() { tummy(); inside(); for (s = [-1, 1]) { arm(s, 0); paw(s, 0); } }
piece("head", "cloth", fur) difference() { skull(0); inside(); }
piece("tail", "yarn", pale) translate([0, body*0.5, body*0.3]) sphere(d = body*0.32);
piece("nose", "felt", pink) translate([0, -r*1.16, hz - r*0.02]) scale([1.3, 0.7, 0.9]) sphere(d = head*0.12);
for (s = [-1, 1]) {
  piece("cheek", "cloth", pale) difference() { translate([s*r*0.2, -r*0.86, hz - r*0.24]) scale([1, 0.8, 0.84]) sphere(d = head*0.32); skull(0); }
  piece("eye", "bought", "#26201c") translate([s*r*0.44, -r*0.8, hz + r*0.2]) sphere(d = head*0.12);
  piece("ear", "cloth", fur) difference() { ears(s) difference() { lobe(s, 1); groove(s); } skull(0); }
  piece("inner ear", "felt", pink) ears(s) intersection() { lobe(s, 1); groove(s); }
  piece("arm", "cloth", fur) difference() { arm(s, 0); inside(); }
  piece("foot", "cloth", fur) difference() { paw(s, 0); inside(); }
  piece("foot pad", "felt", pink) translate([s*body*0.42, -body*0.8 - foot*0.28, foot*0.62]) scale([0.5, 0.12, 0.62]) sphere(d = foot);
}
piece("carrot", "felt", "#f0801f") hull() { translate([0, -body*0.76, body*0.8]) sphere(d = 27); translate([0, -body*0.78, body*0.36]) sphere(d = 7); }
piece("carrot top", "felt", "#4f9d4a") translate([0, -body*0.76, body*0.8 + 11]) for (a = [-28, 0, 28]) rotate([0, a, 0]) hull() { sphere(d = 7); translate([0, 0, 26]) sphere(d = 9); }
