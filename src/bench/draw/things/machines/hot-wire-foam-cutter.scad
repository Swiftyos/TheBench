// Hot wire foam cutter
// also: foam cutter, foam slicer, hot wire cutter, polystyrene cutter
// A thin wire gets hot and melts its way through foam as you push the block along the table. The knob sets how hot it gets, and a spring keeps the wire tight.
place("desk");
width = 420;      // how wide the table is
depth = 340;      // how deep the table is
box = 90;         // how high the table is
reach = 210;      // how far the wire is from the post
tall = 250;       // how high the arm is above the table
block = 90;       // how thick the foam block is
wood = 18;        // how thick the arm is
top = box; wx = -30; wy = depth/2 - reach - 20; za = top + tall; py = depth/2 - 30; red = "#d5382c"; pine = "#d8b27a";
for (s = [-1, 1]) { piece("side", "plywood", pine) translate([s*(width/2 - 15), 0, (box - 12)/2]) cube([12, depth - 24, box - 12], center = true); piece(s < 0 ? "front" : "back", "plywood", pine) translate([0, s*(depth/2 - 18), (box - 12)/2]) cube([width - 42, 12, box - 12], center = true); }
piece("table top", "plywood", "#f2efe6") translate([0, 0, top - 12]) linear_extrude(12) difference() { offset(12) square([width - 24, depth - 24], center = true); translate([wx, wy]) circle(d = 60); }
piece("steel insert", "steel", "#c9ccd0") translate([wx, wy, top - 2]) linear_extrude(2) difference() { circle(d = 60); circle(d = 6); }
piece("arm", "plywood", "#2f7fc4") translate([wx, 0, 0]) rotate([90, 0, 90]) linear_extrude(wood, center = true) difference() { union() { hull() { translate([py, top + 4]) square([60, 8], center = true); translate([py + 4, za - 40]) circle(d = 40); } hull() { translate([py + 4, za - 40]) circle(d = 40); translate([py - 40, za - 14]) circle(d = 40); } hull() { translate([py - 40, za - 14]) circle(d = 40); translate([wy - 4, za - 4]) circle(d = 20); } } for (z = [0.3, 0.55]) translate([py + 2, top + tall*z]) circle(d = 20); }
piece("arm foot", "plywood", "#2f7fc4") translate([wx, py, top]) linear_extrude(12) difference() { square([110, 60], center = true); square([wood, 60.2], center = true); }
piece("hook", "bought", "#c9ccd0") translate([wx, wy, za - 34]) { translate([0, 0, 4]) cylinder(d = 4, h = 18); translate([0, 0, 3]) rotate([90, 0, 0]) difference() { cylinder(d = 14, h = 3, center = true); cylinder(d = 8, h = 9, center = true); } }
piece("spring", "bought", "#ffb21f") translate([wx, wy, za - 74]) linear_extrude(38, twist = -360*7) translate([4, 0]) circle(d = 2.4, $fn = 8);
piece("hot wire", "steel", "#ff6a1f") translate([wx, wy, top - 40]) cylinder(d = 2, h = tall + 8);
piece("wire anchor", "bought", "#26282c") translate([wx, wy, top - 34]) cube([30, 26, 20], center = true);
piece("anchor block", "wood", "#c08a50") translate([wx, wy + 25, top - 32]) cube([44, 24, 40], center = true);
translate([wx, wy - 40, top + 0.3]) piece("foam block", "foam", "#fdfdfb") difference() { translate([-70, -50, 0]) cube([210, 140, block]); translate([0, 40, -1]) cylinder(d = 9, h = block + 2); hull() { translate([0, 40, -1]) cylinder(d = 9, h = block + 2); translate([-30, 60, -1]) cylinder(d = 9, h = block + 2); } hull() { translate([-30, 60, -1]) cylinder(d = 9, h = block + 2); translate([-30, 100, -1]) cylinder(d = 9, h = block + 2); } }
piece("fence", "wood", "#c08a50") translate([wx + 152, -8, top + 17]) cube([20, depth*0.8, 34], center = true);
for (y = [-1, 1]) piece("fence knob", "bought", red) translate([wx + 152, -8 + y*depth*0.3, top + 34]) cylinder(d = 26, h = 14);
translate([0, -depth/2 + 12, box*0.44]) rotate([90, 0, 0]) { piece("knob", "bought", red) translate([width*0.16, 0, 0]) cylinder(d = 34, h = 16); piece("switch", "bought", "#26282c") translate([width*0.3, 0, 0]) cube([16, 24, 16], center = true); piece("LED", "bought", "#ff3b2f") translate([width*0.04, 0, -4]) cylinder(d = 8, h = 8); piece("display", "bought", "#4aa3ff") translate([-width*0.14, 0, 2]) cube([80, 36, 8], center = true); }
piece("bottom", "plywood", pine) translate([0, 0, 3]) cube([width - 42, depth - 48, 6], center = true);
piece("battery pack", "bought", "#26282c") translate([width*0.25, 10, 36]) cube([70, 130, 60], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([-width*0.3, 40, 13]) cube([54, 70, 14], center = true);
