// Four-wheel rover
// also: 4WD robot car, robot car, smart car, obstacle avoiding robot, four-wheeled robot
// A robot car with a motor on every wheel. Its eyes are a distance sensor on a small servo: it looks left and right, then drives round what's in the way.
place("floor");
length = 250;     // how long the decks are
width = 150;      // how wide the decks are
wheel = 68;       // how big the wheels are across
tyre = 27;        // how wide the wheels are
deck = 3;         // how thick the decks are
gap = 38;         // how far apart the two decks are
axle = wheel/2; low = axle - 11 - deck; up = low + deck + gap; axle_y = length/2 - 42; nose = -length/2 + 22;
module plate() linear_extrude(deck) offset(16) square([width - 32, length - 32], center = true);
for (z = [low, up]) piece("deck", "printed plastic", "#f6b521") translate([0, 0, z]) plate();
for (x = [-1, 1], y = [-1, 1]) {
  piece("rod", "aluminium", "#b9bdc2") translate([x*(width/2 - 34), y*(length/2 - 12), low]) cylinder(d = 8, h = gap + 2*deck);
  piece("gear motor", "bought", "#e8e4d8") translate([x*(width/2 - 9.5), y*(axle_y - 21), axle]) { cube([19, 64, 22], center = true); translate([x*(9 + tyre*0.4), y*21, 0]) rotate([0, 90, 0]) cylinder(d = 6, h = tyre*0.8, center = true); }
  turns([x*width/2, y*axle_y, axle], [1, 0, 0]) translate([x*(width/2 + 3 + tyre/2), y*axle_y, axle]) rotate([0, 90, 0]) {
    piece("wheel", "printed plastic", "#f6b521") difference() { cylinder(d = wheel - 12, h = tyre - 2, center = true); for (a = [0 : 72 : 288]) rotate(a) hull() for (r = [0.17, 0.3]) translate([wheel*r, 0, 0]) cylinder(d = wheel*0.13, h = tyre, center = true); }
    piece("tyre", "rubber", "#23262a") linear_extrude(tyre, center = true) difference() { union() { circle(d = wheel - 3); for (a = [0 : 20 : 340]) rotate(a) translate([wheel/2 - 2.5, 0]) square([5, 5], center = true); } circle(d = wheel - 12); }
  }
}
piece("servo", "bought", "#2f6fd0") translate([0, nose, up + deck + 14.5]) cube([23, 12, 29], center = true);
turns([0, nose, up + deck + 29], [0, 0, 1], by = 150) translate([0, nose, up + deck + 29]) {
  piece("sensor bracket", "printed plastic", "#2b2e33") { translate([0, -4, 1.5]) cube([26, 22, 3], center = true); translate([0, -13.5, 13]) cube([54, 3, 26], center = true); }
  piece("distance sensor", "bought", "#1c5d99") translate([0, -15, 14]) { translate([0, -1, 0]) cube([46, 2, 21], center = true); for (s = [-1, 1]) translate([s*13, -8, 0]) rotate([90, 0, 0]) difference() { cylinder(d = 17, h = 12, center = true); translate([0, 0, 5]) cylinder(d = 13, h = 5, center = true); } }
}
piece("microcontroller board", "bought", "#1f7a55") translate([0, -length*0.08, up + deck + 7]) cube([54, 70, 14], center = true);
piece("battery box", "bought", "#26282c") translate([0, length*0.27, up + deck + 8]) cube([62, 58, 16], center = true);
piece("motor driver", "bought", "#d13b2e") translate([0, 0, low + deck + 7]) cube([26, 24, 14], center = true);
piece("switch", "bought", "#d13b2e") translate([width*0.33, length*0.36, up + deck + 5]) cube([13, 20, 10], center = true);
