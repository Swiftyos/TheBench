// Hovercraft
// also: RC hovercraft, model hovercraft, air cushion vehicle
// One fan fills a rubber skirt with air, so it floats. A second fan pushes it along, and two rudders steer it.
place("floor");
length = 480;     // how long it is
width = 280;      // how wide it is
skirt = 52;       // how high the skirt is
duct = 170;       // how wide the big fan is
cabin = 130;      // how wide the cabin is
deck = 9;         // how thick the deck is
zd = skirt; fy = length*0.27; fz = zd + deck + duct/2 + 14; top = zd + deck;
module plan(o) hull() { translate([0, length/2 - 40]) square([width - 60 + 2*o, 80 + 2*o - 40], center = true); for (s = [-1, 1]) { translate([s*(width/2 - 40), length/2 - 40]) circle(r = 40 + o); translate([s*(width/2 - 62), -length/2 + 100]) circle(r = 62 + o); } translate([0, -length/2 + 62]) circle(r = 62 + o); }
module bag(o) hull() { linear_extrude(1) plan(-16 - o); translate([0, 0, skirt*0.3]) linear_extrude(1) plan(12 - o); translate([0, 0, skirt*0.62]) linear_extrude(1) plan(14 - o); translate([0, 0, skirt - 1]) linear_extrude(1) plan(-6 - o); }
piece("skirt", "rubber", "#2b2e33") difference() { bag(0); intersection() { bag(3); translate([0, 0, -1]) cylinder(r = length, h = skirt); } linear_extrude(8, center = true) plan(-22); translate([0, 0, skirt - 6]) linear_extrude(20) plan(-22); }
piece("deck", "plywood", "#ff7a1f") translate([0, 0, zd]) linear_extrude(deck) difference() { plan(0); translate([0, -length*0.02]) circle(d = 92); }
piece("lift fan", "bought", "#2b2e33") translate([0, -length*0.02, top]) difference() { cylinder(d = 104, h = 26); translate([0, 0, 8]) cylinder(d = 94, h = 30); cylinder(d = 80, h = 30, center = true); }
piece("grille", "steel", "#c9ccd0") translate([0, -length*0.02, top + 26]) linear_extrude(2) { for (r = [16, 32, 52]) difference() { circle(r = r); circle(r = r - 3); } for (a = [0, 90]) rotate(a) square([100, 3], center = true); }
piece("cabin", "printed plastic", "#f7f5ef") translate([0, -length*0.27, top]) difference() { hull() { translate([0, 8, 0]) linear_extrude(1) offset(16) square([cabin - 32, 74], center = true); translate([0, 18, 56]) linear_extrude(1) offset(14) square([cabin - 56, 30], center = true); } hull() { translate([0, 8, -1]) linear_extrude(1) offset(13) square([cabin - 32, 74], center = true); translate([0, 18, 53]) linear_extrude(1) offset(11) square([cabin - 56, 30], center = true); } translate([0, 0, 32]) cube([cabin - 46, 300, 24], center = true); translate([0, 14, 32]) cube([300, 40, 24], center = true); }
piece("windscreen", "clear plastic", "#2f4a5f") translate([0, -length*0.27, top]) difference() { hull() { translate([0, 8, 14]) linear_extrude(1) offset(11) square([cabin - 35, 71], center = true); translate([0, 18, 50]) linear_extrude(1) offset(10.5) square([cabin - 56, 30], center = true); } translate([0, 14, 30]) cube([cabin - 40, 64, 80], center = true); }
piece("battery pack", "bought", "#ffd23f") translate([0, -length*0.27 + 10, top + 13]) cube([70, 40, 26], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, -length*0.27 + 10, top + 33]) cube([70, 40, 14], center = true);
piece("duct", "printed plastic", "#ff7a1f") translate([0, fy, fz]) rotate([90, 0, 0]) difference() { cylinder(d = duct + 10, h = 60, center = true); cylinder(d = duct, h = 62, center = true); }
piece("duct foot", "printed plastic", "#2b2e33") translate([0, fy, top]) difference() { translate([0, 0, 15]) cube([duct*0.7, 44, 30], center = true); translate([0, 0, fz - top]) rotate([90, 0, 0]) cylinder(d = duct + 10, h = 100, center = true); }
piece("motor mount", "printed plastic", "#2b2e33") translate([0, fy + 12, fz]) { rotate([90, 0, 0]) cylinder(d = 40, h = 8, center = true); for (a = [90, 210, 330]) rotate([0, a, 0]) translate([duct/4 + 8, 0, 0]) cube([duct/2 - 16, 8, 8], center = true); }
piece("motor", "bought", "#8d9298") translate([0, fy + 8, fz]) rotate([90, 0, 0]) { cylinder(d = 32, h = 26); cylinder(d = 5, h = 40); }
turns([0, fy, fz], [0, 1, 0]) piece("propeller", "printed plastic", "#ffd23f") translate([0, fy - 28, fz]) rotate([90, 0, 0]) { cylinder(d = 26, h = 12, center = true); for (a = [15 : 72 : 303]) rotate(a) hull() { translate([10, 0, 0]) rotate([42, 0, 0]) cube([2, 20, 3], center = true); translate([duct/2 - 5, 0, 0]) rotate([24, 0, 0]) cube([2, 32, 2], center = true); } }
for (s = [-1, 1]) { piece("rudder pin", "steel", "#c9ccd0") translate([s*duct*0.2, fy + 52, top]) cylinder(d = 5, h = duct*0.9 + 14); opens([s*duct*0.2, fy + 52, top], [0, 0, 1], by = 30) piece("rudder", "printed plastic", "#f7f5ef") translate([s*duct*0.2, fy + 52, top + 5]) linear_extrude(duct*0.88 + 9) hull() { circle(d = 9); translate([0, 44]) circle(d = 3); } }
piece("rudder bar", "printed plastic", "#ff7a1f") translate([0, fy + 42, fz + duct/2 + 2]) cube([duct*0.52, 34, 6], center = true);
piece("servo", "bought", "#2b2e33") translate([0, fy + 62, top + 12]) cube([23, 24, 24], center = true);
