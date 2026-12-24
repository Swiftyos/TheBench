// Planter box
// also: wooden planter, flower box, patio planter, tree planter, square planter
// A box of boards round four posts, lifted off the ground so water runs out of the holes underneath, filled with soil.
place("outside");
width = 480;      // how wide it is
depth = 480;      // how deep it is
height = 440;     // how high it is
slats = 4;        // how many boards there are up each side
board = 22;       // how thick the boards are
post = 47;        // how thick the corner posts are
foot = 45;        // how far the bottom is off the ground
gap = 5; top = height - board; slat = (top - foot + gap)/slats - gap; ix = width - 2*board; iy = depth - 2*board; floor_z = foot + 47; rim = post + 25;
module mitred(l) linear_extrude(board) polygon([[-l/2, 0], [l/2, 0], [l/2 - rim, rim], [-l/2 + rim, rim]]);
module inside() difference() { square([ix, iy], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*ix/2, y*iy/2]) square(2*post, center = true); }
module leaves(n, l, up) for (i = [0 : n - 1]) rotate(i*360/n) rotate([up, 0, 0]) linear_extrude(4) polygon([[0, 0], [l*0.17, l*0.45], [0, l], [-l*0.17, l*0.45]]);
for (x = [-1, 1], y = [-1, 1]) piece("corner post", "wood", "#8a6a45") translate([x*(ix - post)/2, y*(iy - post)/2, top/2]) cube([post, post, top], center = true);
for (i = [0 : slats - 1], s = [-1, 1]) { z = foot + slat/2 + i*(slat + gap);
  piece("front and back board", "wood", "#c79a63") translate([0, s*(depth - board)/2, z]) cube([width, board, slat], center = true);
  piece("side board", "wood", "#c79a63") translate([s*(width - board)/2, 0, z]) cube([board, iy, slat], center = true);
}
for (a = [0, 180]) { rotate(a) piece("long rim board", "wood", "#b98a57") translate([0, -depth/2 - 12, top]) mitred(width + 24); rotate(a + 90) piece("side rim board", "wood", "#b98a57") translate([0, -width/2 - 12, top]) mitred(depth + 24); }
for (s = [-1, 1]) piece("batten", "wood", "#8a6a45") translate([s*(ix - board)/2, 0, foot + 23.5]) cube([board, iy - 2*post, 47], center = true);
piece("bottom", "plywood", "#b98a57") translate([0, 0, floor_z]) linear_extrude(18) difference() { inside(); for (x = [-1, 1], y = [-1, 1]) translate([x*ix*0.2, y*iy*0.2]) circle(d = 14); }
piece("soil", "soil", "#4a3626") translate([0, 0, floor_z + 18]) linear_extrude(top - floor_z - 48) inside();
piece("leafy plant", "bought", "#4f8a3c") translate([0, 0, top - 26]) { translate([0, 0, -60]) cylinder(d = 44, h = 66, $fn = 6); leaves(8, width*0.72, 42); leaves(6, width*0.82, 66); }
