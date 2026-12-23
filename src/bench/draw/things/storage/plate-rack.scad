// Plate rack
// also: plate holder, wall plate rack, crockery rack, plate shelf, dish shelf
// Plates stand on edge between two rows of round bars, over the sink, and there's a shelf on top for bowls and jugs.
place("wall");
plates = 9;       // how many plates there are
pitch = 48;       // how far apart the plates are
plate = 240;      // how big the plates are
depth = 210;      // how deep it is
height = 340;     // how high it is
board = 18;       // how thick the boards are
holds(9, "a stack of plates", "lower rail");
in = (plates + 1.8)*pitch; w = in + 2*board; bar = height - 110; y0 = -depth/2 - 5; half = 55; mid = 44 + sqrt(plate*plate/4 - half*half);
for (s = [-1, 1]) piece("side", "wood", "#3f6f7f") translate([s*(w - board)/2, 0, 0]) rotate([90, 0, -90]) linear_extrude(board, center = true) difference() { square([depth, height]); translate([depth + 25, height*0.45]) scale([0.36, 1]) circle(d = height*0.62); }
piece("shelf", "wood", "#e2b877") translate([0, -depth/2, height]) linear_extrude(board) offset(8) square([w + 14, depth - 6], center = true);
piece("wall rail", "wood", "#3f6f7f") translate([0, -9, height - 45]) cube([in, board, 90], center = true);
for (y = [-1, 1]) {
  piece("lower rail", "wood", "#3f6f7f") translate([0, y0 + y*(half + 10), 30]) cube([in, 27, 27], center = true);
  piece("upper rail", "wood", "#3f6f7f") translate([0, y0 + y*(half + 10), 30 + bar]) cube([in, 27, 20], center = true);
  for (i = [0 : plates]) piece("bar", "wood", "#e2b877") translate([(i - plates/2)*pitch, y0 + y*(half + 10), 32]) cylinder(d = 10, h = bar);
}
for (i = [0 : plates - 1]) if (i % 4 != 2) piece("plate", "bought", i % 2 ? "#f4f1ea" : "#7fb3c8") translate([(i - (plates - 1)/2)*pitch - 8, y0, mid]) rotate([0, 90, 0]) rotate_extrude() polygon([[0, 0], [plate*0.3, 0], [plate*0.33, 3], [plate/2 - 1, 15], [plate/2, 19], [plate/2 - 5, 19], [plate*0.32, 8], [0, 6]]);
