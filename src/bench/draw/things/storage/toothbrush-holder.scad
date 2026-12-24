// Toothbrush holder
// also: toothbrush stand, toothbrush cup, bathroom organizer, brush holder
// A top plate with holes stands on two posts over a base, so brushes hang with air all round them and dry properly.
place("desk");
brushes = 3;      // how many brushes there are
pitch = 34;       // how far apart the brushes are
depth = 64;       // how deep it is
height = 105;     // how high it is
board = 15;       // how thick the wood is
hole = 17;        // how big the holes are
holds(1, "brushes and toothpaste", "top plate");
tube = 40; width = brushes*pitch + tube + 46; x0 = -width/2 + 22; tx = width/2 - 22 - tube/2; cols = ["#e8785a", "#3a8fb7", "#66a182", "#edae49", "#8f5aa0"];
module plank() offset(12) square([width - 24, depth - 24], center = true);
piece("base", "hardwood", "#a9713b") linear_extrude(board) plank();
piece("top plate", "hardwood", "#c98f52") translate([0, 0, height - board]) linear_extrude(board) difference() { plank(); for (i = [0 : brushes - 1]) translate([x0 + pitch/2 + i*pitch, 0]) circle(d = hole); translate([tx, 0]) circle(d = tube); }
for (s = [-1, 1]) piece("post", "hardwood", "#a9713b") translate([s*(width/2 - 12), 0, board - 8]) cylinder(d = 12, h = height - 2*board + 16);
for (i = [0 : brushes - 1]) translate([x0 + pitch/2 + i*pitch, 0, board + 6]) rotate(i*25 - 20) {
  piece("toothbrush", "bought", cols[i % 5]) { hull() { cylinder(d = 9, h = 1); translate([0, 0, 95]) cylinder(d = 14, h = 1); } hull() { translate([0, 0, 95]) cylinder(d = 14, h = 1); translate([0, 0, 125]) sphere(d = 7); } hull() { translate([0, 0, 125]) sphere(d = 7); translate([0, 0, 152]) sphere(d = 7); } translate([0, 0, 162]) scale([1, 0.45, 1]) hull() { translate([0, 0, -9]) sphere(d = 12); translate([0, 0, 9]) sphere(d = 12); } }
  piece("bristles", "bought", "#ffffff") translate([0, -8, 162]) cube([10, 12, 24], center = true);
}
piece("toothpaste", "bought", "#f4f7f8") translate([tx, 0, board]) { cylinder(d = 32, h = 22); hull() { translate([0, 0, 22]) cylinder(d = 38, h = 2); translate([0, 0, 135]) cube([50, 3, 2], center = true); } translate([0, 0, 141]) cube([50, 3, 12], center = true); }
piece("toothpaste stripe", "bought", "#d1495b") translate([tx, 0, 98]) hull() { cylinder(d = 38.4, h = 0.1); translate([0, 0, 14]) scale([1.09, 0.72, 1]) cylinder(d = 38.4, h = 0.1); }
