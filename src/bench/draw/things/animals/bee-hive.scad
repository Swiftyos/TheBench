// Bee hive
// also: beehive, bee box, box hive, beekeeping hive
// Boxes of frames stacked on a stand. The bees build comb in the frames and keep their honey in the top box. The roof lifts off.
place("outside");
width = 406;      // how wide the boxes are
length = 508;     // how deep the boxes are
deep = 240;       // how high the big boxes are
boxes = 2;        // how many big boxes there are
shallow = 145;    // how high the honey box on top is
frames = 9;       // how many frames there are in each box
legs = 300;       // how high the stand is
board = 22;       // how thick the wood is
in = width - 2*board; il = length - 2*board; z0 = legs + 2*board; top = z0 + boxes*deep + shallow; paint = ["#f3d27a", "#9cc7d8", "#f4f1e8", "#e8a08a"];
module box(z, h, c) translate([0, 0, z]) {
  for (s = [-1, 1]) { piece("box side", "wood", c) translate([s*(width - board)/2, 0, h/2]) difference() { cube([board, length, h], center = true); translate([s*(board/2 + 6), 0, h*0.12]) rotate([90, 0, 0]) cylinder(d = 34, h = 110, center = true); }
    piece("box end", "wood", c) translate([0, s*(length - board)/2, h/2]) difference() { cube([in, board, h], center = true); translate([0, s*(board/2 + 6), h*0.12]) rotate([0, 90, 0]) cylinder(d = 34, h = 110, center = true); translate([0, -s*board/2, h/2]) cube([in + 1, 20, 36], center = true); } }
  for (i = [0 : frames - 1]) translate([(i - (frames - 1)/2)*in/frames, 0, h - 18]) rotate([90, 0, 90]) { piece("hive frame", "bought", "#e2c08d") linear_extrude(24, center = true) difference() { union() { square([il + 18, 20], center = true); translate([-il/2 + 6, 28 - h]) square([il - 12, h - 28]); } translate([-il/2 + 16, 40 - h]) square([il - 32, h - 50]); }
    piece("wax sheet", "bought", "#e8b84a") translate([0, 15 - h/2, 0]) cube([il - 32, h - 50, 3], center = true); } }
for (x = [-1, 1]) { for (y = [-1, 1]) piece("leg", "wood", "#8a6a45") translate([x*(width/2 - 23.5), y*(length/2 - 23.5), legs/2]) cube([47, 47, legs], center = true);
  piece("side rail", "wood", "#8a6a45") translate([x*(width/2 - 23.5), 0, legs - 60]) cube([22, length - 94, 75], center = true); piece("end rail", "wood", "#8a6a45") translate([0, x*(length/2 - 23.5), legs - 60]) cube([width - 94, 22, 75], center = true);
  piece("floor strip", "wood", "#c79a63") translate([x*(width - board)/2, 0, legs + 1.5*board]) cube([board, length, board], center = true); }
piece("floor board", "wood", "#c79a63") translate([0, 0, legs + board/2]) cube([width, length, board], center = true);
piece("back strip", "wood", "#c79a63") translate([0, (length - board)/2, legs + 1.5*board]) cube([in, board, board], center = true);
piece("entrance block", "wood", "#5d8a7a") translate([0, -(length - board)/2, legs + 1.5*board]) difference() { cube([in, board, board], center = true); translate([0, 0, -board/2]) cube([120, 50, 20], center = true); }
piece("landing board", "wood", "#5d8a7a") rotate([90, 0, 90]) linear_extrude(width - 40, center = true) polygon([[-length/2, legs + board], [-length/2, legs], [-length/2 - 130, legs - 64], [-length/2 - 130, legs - 42]]);
for (i = [0 : boxes - 1]) box(z0 + i*deep, deep, paint[i % 4]);
box(z0 + boxes*deep, shallow, "#f4f1e8");
piece("inner cover", "plywood", "#d9b382") translate([0, 0, top + 3]) cube([width, length, 6], center = true);
for (s = [-1, 1]) { piece("roof side", "wood", "#c79a63") translate([s*(width/2 + 15), 0, top - 25]) cube([22, length + 52, 62], center = true); piece("roof end", "wood", "#c79a63") translate([0, s*(length/2 + 15), top - 25]) cube([width + 8, 22, 62], center = true); }
piece("roof board", "plywood", "#c79a63") translate([0, 0, top + 12]) cube([width + 52, length + 52, 12], center = true);
piece("metal roof cover", "aluminium", "#c3c8cc") translate([0, 0, top + 18]) difference() { translate([0, 0, -12]) cube([width + 55, length + 55, 27], center = true); translate([0, 0, -20]) cube([width + 52, length + 52, 40], center = true); }
