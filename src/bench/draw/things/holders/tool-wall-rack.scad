// Tool wall rack
// also: tool board, tool holder, wall tool organizer, tool rack, tool storage
// A board for the wall, with pegs for what hangs and a shelf with holes for screwdrivers, so every tool has its own place.
place("wall");
width = 760;      // how wide it is
height = 520;     // how high it is
shelf = 100;      // how deep the shelf is
holes = 6;        // how many holes there are in the shelf
peg = 60;         // how long the pegs are
board = 18;       // how thick the boards are
holds(12, "a set of hand tools", "shelf");
sz = 170; f = -board; pitch = 48; cols = ["#d1495b", "#edae49", "#3a8fb7"]; sx = width*0.08; sh = height - 110; hx = -width/2 + 90;
module hang(x, z) translate([x, f - 30, z]) rotate([90, 0, 0]) linear_extrude(6, center = true) children();
module dowel(x, z) piece("peg", "wood", "#f0d9a8") translate([x, f + 12, z]) rotate([90, 0, 0]) cylinder(d = 12, h = peg + 12);
piece("back board", "plywood", "#e2c08d") translate([0, 0, height/2]) rotate([90, 0, 0]) linear_extrude(board) offset(12) square([width - 24, height - 24], center = true);
piece("shelf", "plywood", "#3f7f8c") translate([0, f, sz]) difference() { translate([-width/2 + 30, -shelf, 0]) cube([width - 60, shelf, board]); for (i = [0 : holes - 1]) translate([-width/2 + 70 + i*pitch, -shelf*0.55, -1]) cylinder(d = 14, h = board + 2); }
for (s = [-1, 1]) piece("bracket", "plywood", "#3f7f8c") translate([s*(width/2 - 70) + (s < 0 ? -22 : 0), f, sz]) rotate([90, 0, -90]) linear_extrude(board, center = true) polygon([[0, 0], [shelf - 12, 0], [shelf - 12, -14], [22, -110], [0, -110]]);
for (i = [0 : min(holes, 5) - 1]) translate([-width/2 + 70 + i*pitch, f - shelf*0.55, sz + board]) { piece("screwdriver handle", "bought", cols[i % 3]) { cylinder(d1 = 17, d2 = 28, h = 14); translate([0, 0, 14]) cylinder(d = 28, h = 62, $fn = 8); translate([0, 0, 76]) cylinder(d1 = 28, d2 = 14, h = 8); } piece("screwdriver blade", "bought", "#c3cbd0") translate([0, 0, -110 + i*8]) cylinder(d = 7, h = 112 - i*8); }
dowel(sx + 200, sh - 6);
piece("saw blade", "bought", "#cfd6da") hang(sx + 140, sh - 52) polygon(concat([[0, 0], [0, 116], [-370, 62], [-370, 14]], [for (i = [1 : 30]) [-370 + i*12, 14 - i*0.45 - (i % 2 ? 7 : 0)]]));
piece("saw handle", "bought", "#c98f52") translate([sx + 200, f - 30, sh - 26]) rotate([90, 0, 0]) linear_extrude(22, center = true) offset(6) offset(-6) difference() { hull() { translate([-65, -30]) square([30, 100]); translate([30, 40]) circle(d = 62); translate([26, -46]) circle(d = 60); } hull() { translate([0, 8]) circle(d = 36); translate([2, -34]) circle(d = 36); } }
for (s = [-1, 1]) dowel(hx + s*24, height - 80);
piece("hammer handle", "bought", "#c8553d") translate([hx, f - 30, height - 60]) translate([0, 0, -200]) scale([1, 0.8, 1]) { cylinder(d1 = 34, d2 = 24, h = 200); }
piece("hammer head", "bought", "#5b6166") translate([hx, f - 30, height - 60]) rotate([0, 90, 0]) { translate([0, 0, -30]) cylinder(d = 28, h = 62); translate([0, 0, -52]) cylinder(d = 34, h = 24); translate([0, 0, 30]) hull() { cylinder(d = 28, h = 1); translate([10, 0, 46]) cube([4, 28, 4], center = true); } }
for (i = [0 : 2]) { l = 150 - i*28; x = width*0.02 + i*62 + 60; dowel(x, sz + 175); piece("spanner", "bought", "#aeb7bc") hang(x, sz + 175 + 6 - 9 - 0.2) { difference() { circle(d = 34); circle(d = 18.6); } translate([-7, -l]) square([14, l - 13]); translate([0, -l - 10]) difference() { circle(d = 36); translate([-8, -30]) square([16, 30]); } } }
