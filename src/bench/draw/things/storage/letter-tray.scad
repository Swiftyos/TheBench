// Letter tray
// also: paper tray, document tray, desk tray, in tray, paper sorter, file tray
// Shelves for paper, one above the other. A scoop at the front of each lets you get your fingers under the sheets.
place("desk");
width = 260;      // how wide it is
depth = 330;      // how deep it is
shelves = 3;      // how many shelves there are
gap = 70;         // how far apart the shelves are
board = 9;        // how thick the sides are
scoop = 90;       // how wide the scoops are
holds(5, "a pile of paper", "shelf");
b = board; t = 6; in = width - 2*b; height = shelves*gap + 30; cols = ["#3f7f8c", "#e07a3f", "#edae49", "#66a182"]; heap = [22, 9, 15, 30];
for (s = [-1, 1]) piece("side", "plywood", "#e2c08d") translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(b, center = true) offset(8) offset(-8) difference() { polygon([[-depth/2, 0], [depth/2, 0], [depth/2, height], [-depth*0.12, height], [-depth/2, height*0.55]]); hull() for (e = [-1, 1]) translate([e*depth*0.32, -14]) circle(d = 40); }
piece("back", "plywood", "#e2c08d") translate([0, depth/2 - t/2, (12 + height - 10)/2]) cube([in, t, height - 22], center = true);
for (i = [0 : shelves - 1]) translate([0, 0, 14 + i*gap]) {
  piece("shelf", "plywood", cols[i % 4]) linear_extrude(t) difference() { translate([-in/2, -depth/2 + 4 + i*8]) square([in, depth - t - 4 - i*8]); translate([0, -depth/2 + 4 + i*8]) circle(d = scoop); }
  piece("loose paper", "bought", "#fdfcf6") translate([0, 2 + i*4, t + heap[i % 4]/2]) cube([min(210, in - 8), min(297, depth - 24 - i*8), min(heap[i % 4], gap - 16)], center = true);
}
