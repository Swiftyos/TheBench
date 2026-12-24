// Finger puppet
// also: finger puppets, felt finger puppet, mouse finger puppet, little puppet
// A little felt mouse that sits on the end of one finger, with big round ears, whiskers and a long tail.
place("hand");
finger = 20;      // how wide the hole for the finger is
height = 62;      // how high it is
ear = 23;         // how big the ears are
tail = 60;        // how long the tail is
felt = 2.5;       // how thick the felt is
grey = "#8f9bb3"; pink = "#f4a6b7"; r = finger/2 + felt; z = height - r;
module skin(o) hull() { cylinder(r = r + 1.5 + o, h = 1); translate([0, 0, z]) sphere(r = r + o); }
piece("body", "felt", grey) difference() { skin(0); skin(-felt); translate([0, 0, -1]) cylinder(r = r + 1.5 - felt, h = 3); }
piece("tummy", "felt", "#f7f2e8") intersection() { difference() { skin(1.5); skin(0); } translate([0, 0, height*0.24]) rotate([90, 0, 0]) scale([0.62, 1, 1]) cylinder(r = height*0.19, h = 50); }
for (s = [-1, 1]) {
  piece("ear", "felt", grey) translate([s*(r*0.8 + ear*0.16), 1, height + ear*0.12]) rotate([90, 0, 0]) cylinder(d = ear, h = felt, center = true);
  piece("inner ear", "felt", pink) translate([s*(r*0.8 + ear*0.16), 1 - felt/2, height + ear*0.12]) rotate([90, 0, 0]) cylinder(d = ear*0.62, h = 1);
  piece("eye", "bought", "#1c1d1f") translate([s*r*0.4, -r*0.86, z + r*0.24]) sphere(d = 3.6);
  piece("paw", "felt", pink) translate([s*r*0.62, -r*0.98, height*0.42]) scale([1, 0.7, 1.2]) sphere(d = 6.5);
}
piece("snout", "felt", grey) difference() { hull() { translate([0, -r*0.75, z - r*0.1]) sphere(d = r*0.95); translate([0, -r*1.5, z - r*0.16]) sphere(d = 4); } skin(0); }
piece("nose", "bought", pink) translate([0, -r*1.5 - 2.6, z - r*0.14]) sphere(d = 5);
piece("whiskers", "thread", "#3a3d45") translate([0, -r*1.38, z - r*0.2]) for (s = [-1, 1], a = [-14, 8]) rotate([0, a*s, s*8]) translate([s*9, 0, 0]) rotate([0, 90, 0]) cylinder(d = 0.8, h = 18, center = true);
piece("tail", "rope", pink) for (i = [0 : 11]) hull() for (q = [i, i + 1]) let(t = q/12) translate([12*sin(t*420)*t, r + 1.4 + tail*0.55*t, 4 + tail*0.5*t*t]) sphere(d = 3.4 - t);
