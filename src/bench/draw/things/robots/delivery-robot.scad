// Delivery robot
// also: parcel robot, sidewalk robot, food delivery robot, pavement robot, robot courier
// It drives along the pavement on six wheels with your shopping inside. The lid unlocks when it arrives, and the flag lets drivers see it.
place("outside");
width = 420;      // how wide the body is
length = 500;     // how long the body is
high = 310;       // how high the body is
wheel = 150;      // how big the wheels are
flag = 640;       // how high the flag is above the lid
lid = 70;         // how high the lid is
air = 60;         // how high the body is off the ground
white = "#f4f5f6"; dark = "#26282c"; teal = "#12b5a5"; hot = "#ff6a2a"; steel = "#c9ccd0"; r = 50; hb = high - lid; xw = width/2 + 34; zl = air + hb; zw = wheel/2; ya = length*0.36;
module plan(o) offset(r - o) square([width - 2*r, length - 2*r], center = true);
module tub(o, h) hull() { translate([0, 0, o]) linear_extrude(1) offset(-26) plan(o); translate([0, 0, 46 + o*0.5]) linear_extrude(h - 46) plan(o); }
piece("body", "printed plastic", white) translate([0, 0, air]) difference() { tub(0, hb); tub(4, hb + 9); translate([0, -length/2, hb*0.62]) cube([width*0.66, 60, hb*0.42], center = true); }
piece("face", "printed plastic", dark) translate([0, -length/2 + 6, air + hb*0.62]) cube([width*0.66, 6, hb*0.42], center = true);
for (s = [-1, 1]) { piece("LED light", "bought", "#8ff3ff") translate([s*width*0.2, -length/2 + 3, air + hb*0.64]) rotate([90, 0, 0]) cylinder(d = hb*0.26, h = 8); piece("back light", "bought", "#e8262a") translate([s*width*0.3, length/2, air + hb*0.6]) rotate([-90, 0, 0]) cylinder(d = 44, h = 8); }
piece("camera", "bought", dark) translate([0, -length/2 - 6, air + hb*0.64]) { cube([34, 18, 28], center = true); rotate([90, 0, 0]) cylinder(d = 18, h = 14); }
piece("distance sensor", "bought", "#8d9298") translate([0, -length/2 - 5, air + hb*0.3]) cube([45, 15, 20], center = true);
piece("bumper", "rubber", dark) translate([0, 0, air + 48]) linear_extrude(26) difference() { offset(12) plan(0); plan(0); for (s = [-1, 1]) translate([s*width/2, 0]) square([60, length*2], center = true); }
opens([0, length/2 - 8, zl], [1, 0, 0], by = -60) { piece("lid", "printed plastic", teal) translate([0, 0, zl]) difference() { hull() { linear_extrude(lid*0.45) plan(0); linear_extrude(lid) offset(-50) plan(0); } hull() { translate([0, 0, -1]) linear_extrude(lid*0.45) plan(4); linear_extrude(lid - 4) offset(-51) plan(3); } }
  piece("handle", "bought", dark) translate([0, -length/2 + 2, zl + 16]) cube([110, 14, 14], center = true); }
piece("hinge", "bought", steel) for (s = [-1, 1]) translate([s*width*0.26, length/2 + 3, zl]) cube([60, 6, 44], center = true);
piece("lock solenoid", "bought", steel) translate([0, -length/2 + 21, zl - 24]) cube([30, 34, 26], center = true);
for (s = [-1, 1]) { piece("wheel beam", "aluminium", steel) translate([s*(width/2 + 1), 0, zw]) translate([-1, -ya - 30, -15]) cube([2, 2*ya + 60, 30]);
  for (i = [-1 : 1]) { p = [s*xw, i*ya, zw]; turns(p, [1, 0, 0]) translate(p) rotate([0, 90, 0]) { piece("tyre", "rubber", dark) difference() { union() { cylinder(d = wheel - 8, h = 46, center = true); for (a = [0 : 20 : 340]) rotate(a) translate([wheel/2 - 6, 0, 0]) cube([12, 14, 46], center = true); } cylinder(d = wheel*0.6, h = 60, center = true); } piece("wheel", "printed plastic", white) { cylinder(d = wheel*0.6, h = 34, center = true); translate([0, 0, s*17]) cylinder(d = wheel*0.26, h = 14, center = true); } }
    piece("gear motor", "bought", "#8d9298") translate([s*(width/2 + 2), i*ya, zw]) rotate([0, -s*90, 0]) { cylinder(d = 36, h = 74); translate([0, 0, -26]) cylinder(d = 10, h = 28); } } }
piece("flag pole", "bought", white) translate([width/2 - 60, length/2 - 60, zl + lid - 24]) cylinder(d = 8, h = flag + 24);
piece("flag", "cloth", hot) translate([width/2 - 60, length/2 - 60, zl + lid + flag]) rotate([90, 0, 90]) linear_extrude(2, center = true) polygon([[4, 0], [4, -150], [220, -75]]);
piece("battery pack", "bought", dark) translate([0, length*0.18, air + 4 + 50]) cube([width*0.5, 150, 100], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, -length*0.16, air + 11]) cube([70, 54, 14], center = true);
piece("parcel", "cardboard", "#c99a62") translate([0, -length*0.16, air + 69]) difference() { cube([width*0.5, length*0.36, 100], center = true); cube([width*0.5 - 8, length*0.36 - 8, 92], center = true); }
piece("switch", "bought", "#e8452f") translate([-width*0.3, length/2 + 4, zl - 40]) cube([30, 10, 20], center = true);
