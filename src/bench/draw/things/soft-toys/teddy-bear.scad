// Teddy bear
// also: teddy, stuffed bear, plush bear, cuddly bear
// A stuffed bear that sits up by itself, with a pale muzzle, round ears and a ribbon round its neck.
place("floor");
height = 320;     // how high it is, sitting
body = 170;       // how wide the body is
head = 150;       // how wide the head is
ear = 58;         // how big the ears are
leg = 80;         // how thick the legs are
cloth = 3;        // how thick the furry cloth is
fur = "#b5813f"; pale = "#ecd3a4"; hz = height - head*0.46 - ear*0.25; r = head/2;
module trunk(o) hull() { translate([0, 0, body*0.44]) scale([1, 0.86, 0.88]) sphere(d = body + 2*o); translate([0, 0, hz - head*0.55]) scale([1, 0.85, 0.6]) sphere(d = body*0.62 + 2*o); }
module skull(o) translate([0, -6, hz]) scale([1, 0.92, 0.9]) sphere(d = head + 2*o);
module arm(s, o) hull() { translate([s*body*0.36, -6, hz - head*0.62]) sphere(d = leg*0.7 + 2*o); translate([s*body*0.62, -body*0.3, body*0.42]) sphere(d = leg*0.8 + 2*o); }
module foot(s, o) hull() { translate([s*body*0.28, -body*0.2, leg*0.5]) sphere(d = leg + 2*o); translate([s*body*0.42, -body*0.72, leg*0.5]) sphere(d = leg + 2*o); }
/* All of it is one soft filling inside a skin of furry cloth. */
module inside(o) { trunk(o); skull(o); for (s = [-1, 1]) { arm(s, o); foot(s, o); } }
piece("stuffing", "foam", "#fbf8f0") inside(-cloth);
piece("body", "cloth", fur) difference() { trunk(0); inside(-cloth); for (s = [-1, 1]) { arm(s, 0); foot(s, 0); } skull(0); }
piece("head", "cloth", fur) difference() { skull(0); inside(-cloth); }
piece("muzzle", "cloth", pale) difference() { translate([0, -r*0.8, hz - r*0.24]) scale([1, 0.7, 0.8]) sphere(d = head*0.46); skull(0); }
piece("nose", "felt", "#3a2414") translate([0, -r*1.1, hz - r*0.1]) scale([1.3, 0.7, 0.9]) sphere(d = head*0.13);
for (s = [-1, 1]) {
  piece("ear", "cloth", fur) difference() { translate([s*r*0.72, 0, hz + r*0.68]) scale([1, 0.5, 1]) sphere(d = ear); skull(0); }
  piece("inner ear", "felt", pale) translate([s*r*0.72, -ear*0.2, hz + r*0.7]) scale([1, 0.3, 1]) sphere(d = ear*0.62);
  piece("eye", "bought", "#1c1d1f") translate([s*r*0.38, -r*0.86, hz + r*0.2]) sphere(d = head*0.1);
  piece("arm", "cloth", fur) difference() { arm(s, 0); inside(-cloth); }
  piece("leg", "cloth", fur) difference() { foot(s, 0); inside(-cloth); }
  piece("foot pad", "felt", pale) translate([s*body*0.42, -body*0.72 - leg*0.42, leg*0.52]) rotate([90, 0, s*-14]) scale([0.8, 1, 0.24]) sphere(d = leg*0.8);
}
piece("ribbon", "ribbon", "#c8323c") translate([0, -4, hz - head*0.47]) { scale([1, 0.86, 1]) rotate_extrude() translate([body*0.27, 0]) square([10, 14], center = true); for (s = [-1, 1]) translate([0, -body*0.27, 0]) rotate([90, 0, 0]) linear_extrude(6, center = true) polygon([[0, -6], [s*36, -20], [s*36, 20], [0, 6]]); }
