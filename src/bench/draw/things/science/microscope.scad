// Microscope
// also: light microscope, compound microscope, optical microscope, school microscope
// Light from the lamp shines up through the slide on the table. The lens just above it and the one you look through make tiny things hundreds of times bigger.
place("desk");
width = 150;      // how wide the foot is
deep = 210;       // how deep the foot is
high = 225;       // how high the lens holder is
lens = 44;        // how long the longest lens is
stage = 124;      // how wide the table is
eye = 96;         // how long the eye tube is
lean = 42;        // how far the eye tube leans, degrees
foot = 30; ya = deep/2 - 42; yo = ya - 84; zt = high - lens - 21; zk = foot + 36; white = "#f4f1e8"; dark = "#2b2f36"; steel = "#c9ccd0"; brass = "#d9a53a";
piece("foot", "printed plastic", dark) { translate([-width/2, -deep/2, 0]) cube([width, deep, foot]); fillet(24, "upright"); fillet(6, "top"); shell(3, open = "bottom"); }
piece("battery box", "bought", "#26282c") translate([0, yo - 10, foot - 11]) cube([62, 58, 16], center = true);
piece("switch", "bought", "#d13b2e") translate([-width/2 + 1, yo, foot*0.5]) cube([8, 20, 13], center = true);
piece("lamp ring", "printed plastic", steel) translate([0, yo, foot]) linear_extrude(10) difference() { circle(d = 52); circle(d = 40); }
piece("LED light", "bought", "#fff1b0") translate([0, yo, foot]) cylinder(d = 40, h = 7);
piece("arm", "printed plastic", white) {
  rotate([90, 0, 90]) linear_extrude(34, center = true) { hull() { translate([ya - 20, foot]) square([40, 2]); translate([ya, zt + 26]) circle(d = 40); } hull() { translate([ya, zt + 26]) circle(d = 40); translate([ya - 14, high + 6]) circle(d = 40); } hull() { translate([ya - 14, high + 6]) circle(d = 40); translate([yo + 10, high + 24]) circle(d = 40); } }
  translate([0, yo, high]) cylinder(d = 58, h = 44);
}
slides([0, 0, 1], by = 6) {
  piece("table", "printed plastic", dark) translate([0, yo, zt - 8]) linear_extrude(8) difference() { offset(6) square([stage - 12, 100], center = true); circle(d = 26); }
  piece("table bracket", "printed plastic", dark) translate([0, (yo + 30 + ya - 20.6)/2, zt - 22]) cube([36, ya - 50.6 - yo, 28], center = true);
  piece("glass slide", "bought", "#cfeaf2") translate([0, yo, zt + 0.5]) cube([76, 26, 1], center = true);
  piece("leaf slice", "paper", "#3fae5a") translate([0, yo, zt + 1]) scale([1.5, 1, 1]) cylinder(d = 13, h = 0.6);
  for (s = [-1, 1]) piece("slide clip", "bought", steel) translate([s*29, yo + 42, zt]) { cylinder(d = 9, h = 5); translate([-3.5, -46, 1]) cube([7, 46, 1.5]); }
}
turns([0, ya, zk], [1, 0, 0]) {
  piece("focus axle", "steel", steel) translate([0, ya, zk]) rotate([0, 90, 0]) cylinder(d = 8, h = 78, center = true);
  for (s = [-1, 1]) piece("focus knob", "printed plastic", dark) translate([s*30, ya, zk]) rotate([0, 90, 0]) linear_extrude(18, center = true) difference() { circle(d = 50); for (a = [0 : 30 : 330]) rotate(a) translate([26.5, 0]) circle(d = 7); }
}
turns([0, yo + 17, high], [0, 0, 1]) {
  piece("lens turret", "bought", steel) translate([0, yo + 17, high - 14]) cylinder(d1 = 50, d2 = 66, h = 13.4);
  for (i = [0 : 2]) { l = lens*[1, 0.76, 0.54][i]; piece("lens", "bought", [brass, steel, brass][i]) translate([17*cos(i*120 - 90), yo + 17 + 17*sin(i*120 - 90), high - 14 - l]) { cylinder(d1 = 8, d2 = 17, h = 9); translate([0, 0, 9]) cylinder(d = 17, h = l - 9); } }
}
translate([0, yo, high + 28]) rotate([lean, 0, 0]) {
  piece("eye tube", "aluminium", steel) linear_extrude(eye) difference() { circle(d = 30); circle(d = 27); }
  piece("eyepiece", "bought", "#26282c") translate([0, 0, eye - 14]) { cylinder(d = 26.8, h = 16); translate([0, 0, 14]) cylinder(d = 42, h = 20); translate([0, 0, 34]) cylinder(d1 = 42, d2 = 34, h = 8); }
}
