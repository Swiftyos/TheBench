// Hummingbird feeder
// also: nectar feeder, sugar water feeder, humming bird feeder
// A bottle stands upside down in a red dish and keeps it full of sugar water. The birds sit on the ring and drink through the flowers.
place("hung");
across = 170;     // how wide the dish is
bottle = 88;      // how wide the bottle is
tall = 170;       // how tall the bottle is
flowers = 5;      // how many flowers there are to drink from
wall = 3;         // how thick the plastic is
perch = 32;       // how far the perch stands out
r = across/2; wire = r - 7; top = 70 + tall + 30;
piece("dish", "printed plastic", "#d62f3a") rotate_extrude() polygon([[0, 0], [r - 20, 0], [r, 20], [r, 30], [r - wall, 30], [r - wall, 21.5], [r - 21.5, wall], [0, wall]]);
piece("red top", "printed plastic", "#d62f3a") difference() { translate([0, 0, 30]) { cylinder(d = across, h = wall); cylinder(d1 = 70, d2 = 46, h = 26); }
  translate([0, 0, 20]) cylinder(d = 34, h = 60); for (i = [0 : flowers - 1]) rotate(i*360/flowers + 36) translate([r*0.68, 0, 20]) cylinder(d = 5, h = 30); for (s = [-1, 1]) translate([s*wire, 0, 20]) cylinder(d = 5, h = 30); }
for (i = [0 : flowers - 1]) rotate(i*360/flowers + 36) translate([r*0.68, 0, 30 + wall]) piece("flower", "printed plastic", "#f7c62f") difference() { union() { linear_extrude(3) for (a = [0 : 72 : 288]) rotate(a) translate([10, 0]) circle(d = 13); cylinder(d1 = 14, d2 = 10, h = 8); } translate([0, 0, -1]) cylinder(d = 5, h = 20); }
piece("bottle", "bought", "#ef8a8f") translate([0, 0, 10]) rotate_extrude() polygon([[14, 0], [17, 0], [17, 48], [bottle/2 - 4, 74], [bottle/2, 82], [bottle/2, 52 + tall], [bottle/2 - 10, 60 + tall], [0, 60 + tall], [0, 57 + tall], [bottle/2 - 11, 57 + tall], [bottle/2 - 3, 50 + tall], [bottle/2 - 3, 83], [14, 49]]);
piece("perch ring", "steel", "#8d9298") translate([0, 0, 12]) { rotate_extrude() translate([r + perch, 0]) circle(d = 4); for (a = [45 : 90 : 315]) rotate(a) translate([r - 9, 0, 0]) rotate([0, 90, 0]) cylinder(d = 4, h = perch + 9); }
piece("wire hanger", "steel", "#8d9298") { for (s = [-1, 1]) translate([s*wire, 0, 24]) cylinder(d = 5, h = top - 24); translate([0, 0, top]) rotate([90, 0, 0]) rotate_extrude(angle = 180) translate([wire, 0]) circle(d = 5); }
piece("hook", "bought", "#3a3d40") translate([0, 0, top + wire]) { translate([0, 0, 8]) rotate([0, 90, 0]) rotate([0, 0, 90]) rotate_extrude() translate([11, 0]) circle(d = 5); translate([0, 0, 18]) cylinder(d = 5, h = 50); }
