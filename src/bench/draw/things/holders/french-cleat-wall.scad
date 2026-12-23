// French cleat wall
// also: cleat wall, french cleat system, tool wall, workshop wall storage, cleat rack
// Strips with a sloping top edge run across the wall. Every holder has a strip that slopes the other way, so it hooks on anywhere and lifts off again.
place("wall");
width = 1000;     // how wide it is
cleats = 4;       // how many cleats there are
gap = 160;        // how far apart the cleats are
cleat = 80;       // how high each cleat is
board = 18;       // how thick the boards are
shelf = 130;      // how deep the holders are
holds(15, "tools and tins", "small shelf");
b = board; fr = -2*b; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182", "#e07a3f"];
function at(k) = 40 + min(max(k, 0), cleats - 1)*gap;
for (s = [-1, 1]) piece("wall batten", "wood", "#c08a4d") translate([s*(width/2 - 90), -b/2, (cleats - 1)*gap/2 + cleat/2 + 20]) cube([70, b, (cleats - 1)*gap + cleat + 40], center = true);
for (k = [0 : cleats - 1]) piece("wall cleat", "plywood", "#e2c08d") translate([0, -b, at(k)]) rotate([90, 0, -90]) linear_extrude(width, center = true) polygon([[0, 0], [b, 0], [b, cleat], [0, cleat - b]]);
module hung(x, k, w, tall, c) translate([x, 0, at(k)]) slides([1, 0, 0], by = 60) {
  piece("holder cleat", "plywood", "#c98f52") translate([0, -b, 0]) rotate([90, 0, -90]) linear_extrude(w, center = true) polygon([[0, cleat - b], [b, cleat], [b, cleat + 45], [0, cleat + 45]]);
  piece("holder back", "plywood", c) translate([0, fr - 6, cleat + 45 - tall/2]) cube([w, 12, tall], center = true);
  translate([0, fr - 12, cleat + 45 - tall]) children();
}
hung(-width*0.27, cleats - 1, 330, 170, "#3f7f8c") {
  piece("small shelf", "plywood", "#3f7f8c") translate([0, -shelf/2, 30]) cube([330 - 24, shelf, 12], center = true);
  for (s = [-1, 1]) piece("shelf side", "plywood", "#3f7f8c") translate([s*159, 0, 0]) rotate([90, 0, -90]) linear_extrude(12, center = true) polygon([[0, 0], [shelf*0.5, 0], [shelf, 24], [shelf, 60], [shelf*0.4, 170], [0, 170]]);
  for (i = [-1, 0, 1]) { piece("tin", "bought", cols[i + 2]) translate([i*92, -shelf*0.55, 36]) cylinder(d = 74, h = 82); piece("tin lid", "bought", "#c3cbd0") translate([i*92, -shelf*0.55, 118]) cylinder(d = 78, h = 9); }
}
hung(width*0.2, cleats - 1, 300, 110, "#e07a3f") {
  piece("screwdriver ledge", "plywood", "#e07a3f") translate([0, -35, 40]) difference() { cube([300, 70, 18], center = true); for (i = [0 : 4]) translate([(i - 2)*54, -6, 0]) cylinder(d = 12, h = 40, center = true); }
  for (i = [0 : 4]) translate([(i - 2)*54, -41, 49]) { piece("screwdriver handle", "bought", cols[i]) { cylinder(d1 = 15, d2 = 27, h = 14); translate([0, 0, 14]) cylinder(d = 27, h = 58, $fn = 8); translate([0, 0, 72]) sphere(d = 24); } piece("screwdriver blade", "bought", "#c3cbd0") translate([0, 0, -95 + i*7]) cylinder(d = 7, h = 96 - i*7); }
}
hung(-width*0.3, cleats - 3, 240, 150, "#edae49") { h = 105; d = shelf - 20;
  piece("box floor", "plywood", "#edae49") translate([0, -d/2, 6]) cube([216, d, 12], center = true); piece("box front", "plywood", "#edae49") translate([0, -d - 6, h/2]) cube([240, 12, h], center = true); for (s = [-1, 1]) piece("box side", "plywood", "#edae49") translate([s*114, -d/2, h/2]) cube([12, d, h], center = true); }
hung(width*0.2, cleats - 3, 180, 130, "#66a182") {
  for (s = [-1, 1]) piece("peg", "wood", "#f0d9a8") translate([s*24, 12, 70]) rotate([90, 0, 0]) cylinder(d = 12, h = 82);
  piece("hammer handle", "bought", "#d1495b") translate([0, -40, -110]) scale([1, 0.8, 1]) cylinder(d1 = 34, d2 = 24, h = 200); piece("hammer head", "bought", "#5b6166") translate([0, -40, 90]) rotate([0, 90, 0]) { translate([0, 0, -30]) cylinder(d = 28, h = 62); translate([0, 0, -52]) cylinder(d = 34, h = 24); translate([0, 0, 30]) hull() { cylinder(d = 28, h = 1); translate([10, 0, 46]) cube([4, 28, 4], center = true); } }
}
