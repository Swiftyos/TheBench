// Clamp rack
// also: clamp holder, clamp storage, bar clamp rack, clamp hanger
// A strong shelf with slots along its front. The bar of each clamp drops into a slot and hangs by its top jaw.
place("wall");
clamps = 5;       // how many clamps there are
pitch = 95;       // how far apart the clamps are
depth = 120;      // how deep the shelf is
long = 480;       // how long the clamps are
board = 18;       // how thick the boards are
back = 220;       // how high the back board is
holds(15, "a row of clamps", "shelf");
width = clamps*pitch + 30; z = long - 40; slot = 12; y = -board - depth*0.45;
piece("back board", "plywood", "#e2c08d") translate([0, 0, z - back + 60]) rotate([90, 0, 0]) linear_extrude(board) offset(10) translate([-width/2 + 10, 10]) square([width - 20, back - 20]);
piece("shelf", "plywood", "#e2c08d") translate([0, -board, z]) linear_extrude(board) difference() { translate([-width/2, -depth]) offset(8) offset(-8) square([width, depth + 20]); translate([-width, 0]) square([2*width, 40]); for (i = [0 : clamps - 1]) translate([(i - (clamps - 1)/2)*pitch, 0]) { translate([-slot/2, -depth - 1]) square([slot, depth*0.55 + 16]); translate([0, -depth]) rotate(45) square(slot*1.2, center = true); } }
for (i = [0 : clamps]) piece("bracket", "plywood", "#c98f52") translate([(i - clamps/2)*pitch*(width - 40)/(clamps*pitch), -board, z]) rotate([90, 0, -90]) linear_extrude(12, center = true) polygon([[0, 0], [depth - 25, 0], [depth - 25, -14], [20, -back + 90], [0, -back + 90]]);
for (i = [0 : clamps - 1]) translate([(i - (clamps - 1)/2)*pitch, y, z + board]) { low = 230 + (i % 3)*45;
  piece("clamp bar", "bought", "#b8c1c6") translate([-4, -12.5, 24 - long]) cube([8, 25, long]);
  piece("fixed jaw", "bought", "#c8332b") rotate([90, 0, -90]) linear_extrude(22, center = true) offset(3) offset(-3) polygon([[-20, 0], [16, 0], [88, 10], [112, 10], [112, 30], [80, 34], [-20, 34]]);
  piece("sliding jaw", "bought", "#c8332b") translate([0, 0, -low]) rotate([90, 0, -90]) linear_extrude(22, center = true) offset(3) offset(-3) polygon([[-20, -14], [20, -14], [84, 4], [116, 4], [116, 26], [80, 28], [20, 26], [-20, 26]]);
  piece("clamp screw", "bought", "#8a9196") translate([0, -100, -low - 46]) { cylinder(d = 11, h = 130); translate([0, 0, 130]) cylinder(d = 26, h = 8); }
  piece("clamp handle", "bought", "#e0a030") translate([0, -100, -low - 150]) { cylinder(d1 = 22, d2 = 32, h = 60, $fn = 16); translate([0, 0, 60]) cylinder(d1 = 32, d2 = 20, h = 45, $fn = 16); }
}
