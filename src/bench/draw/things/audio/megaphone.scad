// Megaphone
// also: loudhailer, bullhorn, loud speaker, cheering horn, voice amplifier
// Squeeze the trigger and talk into the back. It makes your voice louder, and the horn sends it out of the front.
place("hand");
mouth = 196;      // how wide the mouth of the horn is
length = 214;     // how long the horn is
body = 92;        // how thick the back part is
grip = 112;       // how long the handle is
wall = 2.4;       // how thick the walls are
up = 10;          // how far the front points up, degrees
bd = max(body, 88); r1 = max(mouth, bd + 40)/2; bl = 92; n = 48;
function r(q) = 30 + (r1 - 30)*(0.35*q + 0.65*pow(q, 2.4));
rotate([up, 0, 0]) { rotate([90, 0, 0]) {
    piece("horn", "printed plastic", "#f5f2ea") rotate_extrude($fn = n) polygon(concat([for (i = [0 : 12]) [r(i/12) + wall, length*i/12]], [for (i = [12 : -1 : 0]) [r(i/12), length*i/12]]));
    piece("rim", "rubber", "#e4372e") translate([0, 0, length - 9]) difference() { cylinder(r = r1 + 6, h = 13, $fn = n); translate([0, 0, -1]) cylinder(r1 = r(1 - 9/length) + wall - 0.4, r2 = r1 + wall, h = 10.1, $fn = n); translate([0, 0, 9]) cylinder(r = r1 - 1, h = 9, $fn = n); }
    piece("body", "printed plastic", "#e4372e") translate([0, 0, -bl]) difference() { cylinder(d = bd, h = bl, $fn = n); translate([0, 0, -1]) cylinder(d = bd - 2*wall, h = bl - wall + 1, $fn = n); cylinder(r = 30, h = bl + 9, $fn = n); }
    piece("back", "printed plastic", "#26282c") translate([0, 0, -bl - 3]) difference() { cylinder(d = bd, h = 3, $fn = n); for (q = [0 : 5]) rotate(q*60) translate([11, 0, -1]) cylinder(d = 6, h = 9); translate([0, 0, -1]) cylinder(d = 6, h = 9); }
    piece("microphone", "bought", "#8a8d90") translate([0, 0, -bl]) cylinder(d = 32, h = 8);
    piece("speaker", "bought", "#3a3f47") translate([0, 0, -wall - 32]) { translate([0, 0, 22]) cylinder(d = 77, h = 10, $fn = n); cylinder(d1 = 40, d2 = 74, h = 22, $fn = n); }
    piece("knob", "bought", "#ffc53d") translate([0, bd/2, -bl*0.72]) rotate([-90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 7, h = 10); translate([0, 0, -wall - 11]) cylinder(d = 17, h = 11.4); difference() { cylinder(d = 24, h = 13); translate([0, 7, 13]) cube([2.6, 11, 4], center = true); } } }
  piece("amplifier board", "bought", "#1f6f4a") translate([-bd/2 + wall + 13, bl*0.68, -2]) cube([6, 38, 40], center = true);
  piece("handle", "printed plastic", "#26282c") translate([0, bl*0.5, -bd/2]) difference() { union() { hull() { translate([0, 0, -1]) cube([42, 52, 2], center = true); translate([0, 14, -grip]) rotate([0, 90, 0]) cylinder(d = 44, h = 38, center = true); } translate([0, 0, 0]) cube([42, 52, 9], center = true); }
    hull() { translate([0, 0, 20]) cube([36, 46, 2], center = true); translate([0, 14, -grip]) rotate([0, 90, 0]) cylinder(d = 38, h = 32, center = true); } rotate([90, 0, 0]) translate([0, bd/2, 0]) cylinder(d = bd, h = 200, center = true, $fn = n); }
  piece("battery box", "bought", "#3d6fb5") translate([-10, bl*0.5 + 8, -bd/2 - grip*0.5]) rotate([8, 0, 0]) cube([16, 31, 58], center = true);
  piece("trigger button", "bought", "#ffc53d") translate([0, bl*0.5 - 25, -bd/2 - 26]) rotate([90 + 6, 0, 0]) hull() for (y = [-1, 1]) translate([0, y*9, 0]) cylinder(d = 16, h = 9);
}
