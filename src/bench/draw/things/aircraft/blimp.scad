// Blimp
// also: airship, indoor blimp, RC blimp, dirigible, helium airship
// A long balloon full of helium floats by itself. A little cabin underneath carries two propellers that push it along, and tilt to make it climb.
place("hand");
length = 1400;    // how long the balloon is
across = 460;     // how wide the balloon is
fin = 250;        // how far the fins stick out
cabin = 300;      // how long the cabin is
width = 110;      // how wide the cabin is
prop = 120;       // how wide the propellers are
skin = 2;         // how thick the skin is
zc = 420; bot = zc - across/2; yk = length*0.02; pz = bot - 44; px = width/2 + prop/2 + 14;
function r(t) = across*(1.4845*sqrt(t) - 0.63*t - 1.758*t*t + 1.4215*pow(t, 3) - 0.518*pow(t, 4));
function line(o) = [for (i = [0 : 28]) let (t = pow(i/28, 1.7)) [max(0, r(t) - o), t*length]];
module bag(o) translate([0, -length*0.42, zc]) rotate([-90, 0, 0]) rotate_extrude() polygon(line(o));
module band(a, b) translate([-500, -length*0.42 + a*length, -200]) cube([1000, (b - a)*length, 1500]);
piece("balloon", "cloth", "#f7f5ef") difference() { bag(0); bag(skin); }
for (k = [0.3, 0.52]) piece("stripe", "cloth", k < 0.4 ? "#ff5a36" : "#2f7fc4") intersection() { difference() { bag(-1.5); bag(0); } band(k, k + 0.09); }
for (a = [45 : 90 : 315]) piece("fin", "foam", "#ff5a36") difference() { translate([0, length*0.58, zc]) rotate([0, a, 0]) rotate([90, 0, 90]) linear_extrude(5, center = true) polygon([[-length*0.27, 40], [-length*0.13, fin], [-length*0.02, fin], [-length*0.05, 10], [-length*0.2, 10]]); bag(0); }
piece("cabin", "printed plastic", "#f2c230") difference() {
  hull() { translate([0, yk - cabin/2 + 40, bot - 34]) scale([1, 1.1, 1]) sphere(d = width*0.72); translate([0, yk + cabin/2 - 30, bot - 24]) sphere(d = width*0.5); translate([0, yk, bot + 8]) cube([width*0.8, cabin*0.86, 16], center = true); translate([0, yk, bot - 35]) cube([width, cabin*0.5, 64], center = true); }
  hull() { translate([0, yk - cabin/2 + 40, bot - 34]) scale([1, 1.1, 1]) sphere(d = width*0.72 - 6); translate([0, yk + cabin/2 - 30, bot - 24]) sphere(d = width*0.5 - 6); translate([0, yk, bot + 8]) cube([width*0.8 - 6, cabin*0.86 - 6, 16], center = true); translate([0, yk, bot - 35]) cube([width - 6, cabin*0.5, 58], center = true); }
  bag(0); for (i = [-1.5 : 1 : 1.5]) translate([0, yk + i*cabin*0.12, bot - 20]) cube([width*2, cabin*0.09, 26], center = true);
}
for (s = [-1, 1]) piece("window strip", "clear plastic", "#2f4a5f") translate([s*(width/2 - 4.5), yk, bot - 20]) cube([3, cabin*0.47, 32], center = true);
piece("battery pack", "bought", "#26282c") translate([0, yk - 40, bot - 56]) cube([34, 70, 16], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, yk + 56, bot - 60]) cube([51, 21, 8], center = true);
piece("servo", "bought", "#26282c") translate([0, yk + 35, bot - 50]) cube([23, 12, 28], center = true);
opens([0, yk + 20, pz], [1, 0, 0], by = 80) {
  piece("tilt bar", "aluminium", "#c9ccd0") translate([0, yk + 20, pz]) rotate([0, 90, 0]) difference() { cylinder(d = 12, h = 2*px - 20, center = true); cylinder(d = 9, h = 2*px, center = true); }
  for (s = [-1, 1]) translate([s*px, yk + 20, pz]) {
    piece("motor pod", "printed plastic", "#ff5a36") rotate([90, 0, 0]) { difference() { cylinder(d = 26, h = 40, center = true); translate([0, 0, 4]) cylinder(d = 20, h = 40, center = true); } }
    piece("motor", "bought", "#8d9298") rotate([90, 0, 0]) translate([0, 0, -12]) { cylinder(d = 20, h = 40); cylinder(d = 4, h = 52); }
    turns([0, -34, 0], [0, 1, 0]) piece("propeller", "printed plastic", "#26282c") translate([0, -36, 0]) rotate([90, 0, 0]) rotate(20 + s*30) { cylinder(d = 14, h = 8, center = true); for (b = [0 : 120 : 240]) rotate(b) hull() { translate([6, 0, 0]) rotate([35, 0, 0]) cube([2, 14, 2], center = true); translate([prop/2 - 1, 0, 0]) rotate([18, 0, 0]) cube([2, 18, 1.5], center = true); } }
  }
}
