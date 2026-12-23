// Dog bed
// also: pet bed, wooden dog bed, raised dog bed, dog sofa
// A low wooden frame with slats under a thick cushion. The front is cut down, so an old dog can step in.
place("floor");
width = 900;      // how wide it is
depth = 620;      // how deep it is
back = 330;       // how high the back is
front = 190;      // how high the front is
foot = 60;        // how high the feet are
board = 18;       // how thick the boards are
slats = 6;        // how many slats there are under the cushion
cushion = 100;    // how thick the cushion is
holds(40, "a big dog", "slat");
in = width - 2*board; wood = "#c79a63"; z0 = foot + 30;
module face(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module bone(l, d) { square([l - d, d*0.62], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*(l - d)/2, y*d*0.3]) circle(d = d*0.68); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "wood", "#6b4a2c") translate([x*(in/2 - 24), y*(depth/2 - board - 24), 0]) { cylinder(d1 = 34, d2 = 46, h = foot); }
piece("back", "plywood", wood) translate([0, (depth - board)/2, 0]) face(board) difference() { hull() { translate([-in/2, foot]) square([in, 10]); translate([-in/2, back - 90]) square([in, 10]); for (s = [-1, 1]) translate([s*(in/2 - 120), back - 40]) circle(r = 40); } translate([0, back - 92]) bone(240, 84); }
for (s = [-1, 1]) piece("side", "plywood", wood) translate([s*(width - board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) hull() { translate([-depth/2, foot]) square([depth, 10]); translate([depth/2 - 40, back - 80]) square([40, 60]); translate([-depth/2 + 30, front]) circle(r = 30); }
piece("front", "plywood", wood) translate([0, -(depth - board)/2, 0]) face(board) difference() { translate([-in/2, foot]) square([in, front - foot]); translate([0, front + 75]) scale([1.9, 0.62]) circle(d = in*0.42); }
for (s = [-1, 1]) piece("slat rail", "wood", "#8a6a45") translate([0, s*(depth/2 - board - 13.5), foot + 15]) cube([in, 27, 30], center = true);
for (i = [0 : slats - 1]) piece("slat", "wood", "#e2c08d") translate([(i - (slats - 1)/2)*in/slats, 0, z0 + 9]) cube([69, depth - 2*board - 2, 18], center = true);
piece("cushion", "foam", "#4f7f8f") translate([0, 0, z0 + 18]) { linear_extrude(cushion*0.8) offset(30) square([in - 64, depth - 2*board - 64], center = true); translate([0, 0, cushion*0.8]) linear_extrude(cushion*0.2, scale = 0.93) offset(30) square([in - 64, depth - 2*board - 64], center = true); }
piece("blanket", "cloth", "#e4a93c") translate([in*0.2, 0, z0 + 18 + cushion]) linear_extrude(3) offset(10) square([in*0.3, depth - 2*board - 100], center = true);
