// Flashlight
// also: torch, hand torch, pocket torch, LED flashlight
// Push the switch forward and the bright light in the shiny cup shines out of the front. The batteries sit one behind the other in the handle.
place("hand");
length = 176;     // how long it is
grip = 38;        // how thick the handle is
head = 64;        // how wide the front is
wall = 2.4;       // how thick the walls are
ribs = 7;         // how many rings the handle has
raise = 14;       // how far the front points up, degrees
G = max(grip, 32); D = max(head, G + 14); L = max(length, 160); hl = 54; bl = L - hl - 16;
rotate([raise, 0, 0]) rotate(-16) translate([0, -L/2, 0]) rotate([-90, 0, 0]) {
  piece("head", "printed plastic", "#26282c") difference() { union() { cylinder(d = D, h = 24, $fn = 48); translate([0, 0, 24]) cylinder(d1 = D, d2 = G + 4, h = hl - 24, $fn = 48); for (a = [0 : 30 : 330]) rotate(a) translate([D/2 - 1, 0, 6]) cylinder(d = 5, h = 14); } translate([0, 0, -1]) cylinder(d = D - 6, h = 24, $fn = 48); translate([0, 0, 22]) cylinder(d1 = D - 6, d2 = 16, h = hl - 34, $fn = 48); translate([0, 0, hl - 14]) cylinder(d = G, h = 20); cylinder(d = 14, h = hl); }
  piece("glass", "clear plastic", "#eef6fa") translate([0, 0, 2]) cylinder(d = D - 6, h = 3, $fn = 48);
  piece("reflector", "bought", "#eef0f2") difference() { union() { translate([0, 0, 5]) cylinder(d = D - 6, h = 17.6, $fn = 48); translate([0, 0, 22.5]) cylinder(d1 = D - 6.6, d2 = 17, h = hl - 34.6, $fn = 48); } translate([0, 0, 4]) cylinder(d1 = D - 9, d2 = 13, h = hl - 20, $fn = 48); }
  piece("LED", "bought", "#fff6c0") translate([0, 0, hl - 26]) { cylinder(d = 13, h = 12); sphere(d = 13); }
  piece("handle", "printed plastic", "#ffc53d") translate([0, 0, hl - 14]) difference() { union() { cylinder(d = G, h = bl + 14, $fn = 40); for (i = [0 : ribs - 1]) translate([0, 0, 34 + bl*0.34 + i*(bl*0.56)/ribs]) cylinder(d = G + 4, h = bl*0.3/ribs, $fn = 40); } translate([0, 0, -1]) cylinder(d = G - 2*wall, h = bl + 20, $fn = 40); }
  piece("tail cap", "printed plastic", "#26282c") translate([0, 0, hl + bl]) { cylinder(d = G + 4, h = 14, $fn = 40); translate([0, 0, -8]) cylinder(d = G - 2*wall - 0.4, h = 9); translate([0, 0, 14]) difference() { rotate([90, 0, 0]) cylinder(d = 18, h = 5, center = true); translate([0, 0, 2]) rotate([90, 0, 0]) cylinder(d = 8, h = 9, center = true); translate([0, 0, -10]) cube(20, center = true); } }
  piece("slide switch", "bought", "#e4372e") translate([0, -G/2, hl + 14]) { translate([0, 1.5, 0]) cube([14, 7, 26], center = true); translate([0, -4, -5]) cube([10, 5, 12], center = true); }
  for (i = [0, 1]) piece("battery", "bought", i == 0 ? "#3d8fe0" : "#3d6fb5") translate([0, 0, hl + 28 + i*(bl - 38)/2]) { cylinder(d = G - 2*wall - 1, h = (bl - 38)/2 - 3); translate([0, 0, -3]) cylinder(d = 7, h = 4); }
  piece("wrist cord", "rope", "#e4372e") { l = [[0, 0, L], [16, 10, L + 26], [22, 16, L + 60], [4, 22, L + 88], [-16, 16, L + 62], [-10, 8, L + 26], [0, 0, L]]; for (i = [0 : 5]) hull() { translate(l[i]) sphere(d = 4); translate(l[i + 1]) sphere(d = 4); } }
}
