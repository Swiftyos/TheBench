// Window box
// also: window planter, balcony planter, flower trough, window flower box
// A long narrow trough on two brackets under a window, full of flowers.
place("wall");
width = 800;      // how wide it is
depth = 210;      // how far it comes out from the wall
height = 180;     // how high the front is
board = 22;       // how thick the boards are
flowers = 5;      // how many flowering plants there are
bracket = 170;    // how high the brackets are
back = depth/2; inner = width - 2*board; soil_z = height - 30; green = "#2f7d74"; col = ["#e4372e", "#f3c623", "#e85d9a"];
piece("front", "wood", green) translate([0, -depth/2 + board, 0]) rotate([90, 0, 0]) linear_extrude(board) translate([-width/2, 0]) square([width, height]);
for (i = [-1 : 1]) piece("painted heart", "plywood", "#f1ece0") translate([i*width*0.32, -depth/2, height*0.36]) rotate([90, 0, 0]) linear_extrude(4) { rotate(45) square(height*0.25); for (s = [-1, 1]) translate([s*height*0.088, height*0.265]) circle(d = height*0.25, $fn = 20); }
piece("back", "wood", green) translate([0, back - board/2, height/2]) cube([width, board, height], center = true);
for (s = [-1, 1]) piece("end", "wood", green) translate([s*(width - board)/2, 0, height/2]) cube([board, depth - 2*board, height], center = true);
piece("bottom", "wood", "#276a62") translate([0, 0, board/2]) difference() { cube([inner, depth - 2*board, board], center = true); for (i = [-2 : 2]) translate([i*inner/5, 0, 0]) cylinder(d = 10, h = 2*board, center = true); }
piece("soil", "soil", "#4a3626") translate([0, 0, (board + soil_z)/2]) cube([inner, depth - 2*board, soil_z - board], center = true);
for (s = [-1, 1]) piece("bracket", "wood", "#f1ece0") translate([s*width*0.32, 0, 0]) rotate([90, 0, 90]) linear_extrude(47, center = true) difference() { polygon([[back, 0], [back, -bracket], [back - 34, -bracket], [-depth/2 + 14, -30], [-depth/2 + 14, 0]]); translate([back - 34 - depth*0.62, -30 - bracket*0.62]) scale([depth*0.62, bracket*0.62]) circle(r = 1); }
for (i = [0 : flowers - 1]) translate([(i - (flowers - 1)/2)*inner/flowers, 0, soil_z]) {
  piece("geranium plant", "bought", "#4f8a3c") { translate([0, 0, -30]) cylinder(d = 24, h = 36, $fn = 6); for (k = [0 : 4]) rotate(k*72 + 36) rotate([32, 0, 0]) linear_extrude(4) polygon([[0, 0], [36, 55], [0, 115], [-36, 55]]); for (k = [0 : 2]) rotate(k*120) rotate([0, 14, 0]) cylinder(d = 7, h = 150, $fn = 6); }
  for (k = [0 : 2]) piece("flower", "bought", col[i % 3]) rotate(k*120) rotate([0, 14, 0]) translate([0, 0, 150]) scale([1, 1, 0.7]) sphere(d = 62, $fn = 8);
}
