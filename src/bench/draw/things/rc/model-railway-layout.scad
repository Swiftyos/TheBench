// Model railway layout
// also: train set, train table, toy train layout, model railroad
// A board with a ring of track, a hill with a tunnel, a station and trees. A knob on the front makes the train go faster or slower.
place("desk");
width = 1000;     // how wide the board is
depth = 640;      // how deep the board is
curve = 220;      // how far the bends reach out from their middle
trees = 9;        // how many trees there are
hill = 170;       // how high the hill is
cars = 3;         // how many wagons the train has
edge = 44;        // how high the frame under it is
board = 9; z0 = edge + board; hs = width/2 - curve - 60; gap = 26; zt = z0 + 5; tx = width*0.3;
module ring(o) offset(o) hull() for (s = [-1, 1]) translate([s*hs, 0]) circle(r = curve, $fn = 72);
function at(d) = let (st = 2*hs, half = 180*curve*PI/180, L = 2*st + 2*half, e = ((d % L) + L) % L) e < st ? [e - hs, -curve, 0] : e < st + half ? let (a = (e - st)/curve*180/PI - 90) [hs + curve*cos(a), curve*sin(a), a + 90] : e < 2*st + half ? [hs - (e - st - half), curve, 180] : let (a = (e - 2*st - half)/curve*180/PI + 90) [-hs + curve*cos(a), curve*sin(a), a + 90];
L = 4*hs + 2*PI*curve;
piece("board", "plywood", "#d8b27a") translate([0, 0, edge + board/2]) cube([width, depth, board], center = true);
for (s = [-1, 1]) { piece("long rail", "wood", "#b07a45") translate([0, s*(depth/2 - 9), edge/2]) cube([width, 18, edge], center = true); piece("short rail", "wood", "#b07a45") translate([s*(width/2 - 9), 0, edge/2]) cube([18, depth - 36, edge], center = true); }
piece("grass", "paper", "#6fae4a") translate([0, 0, z0]) linear_extrude(1) square([width - 4, depth - 4], center = true);
piece("sleepers", "wood", "#7a5432") for (i = [0 : 79]) let (p = at(i*L/80)) translate([p[0], p[1], z0 + 3]) rotate(p[2]) cube([9, 40, 4], center = true);
piece("track", "bought", "#b9bdc2") translate([0, 0, zt]) for (s = [-1, 1]) linear_extrude(5) difference() { ring(s*gap/2 + 1.5); ring(s*gap/2 - 1.5); }
piece("hill", "foam", "#4f8f3a") difference() { translate([tx, curve*0.98, z0 + 1]) hull() { cylinder(r = 1, h = 1); for (p = [[-0.17, 0.05, 0.05], [0.17, 0.04, 0.05], [-0.09, 0.05, 0.62], [0.08, 0.05, 0.55], [0, 0.05, 0.94]]) translate([p[0]*width, 0, p[2]*hill]) sphere(r = hill*(p[2] < 0.1 ? 0.34 : 0.28)); } translate([0, 0, z0 - 499]) cube([4000, 4000, 1000], center = true); translate([0, depth/2 + 300 - 2, 0]) cube([4000, 600, 4000], center = true); translate([width/2 + 300, 0, 0]) cube([600, 4000, 4000], center = true); translate([0, 0, z0]) linear_extrude(66) difference() { ring(30); ring(-30); } }
piece("station", "wood", "#e8d3a8") translate([-width*0.1, -curve + 84, z0 + 1]) { translate([0, 0, 6]) cube([200, 60, 12], center = true); translate([0, 12, 42]) cube([120, 34, 60], center = true); }
piece("station roof", "wood", "#c8452f") translate([-width*0.1, -curve + 92, z0 + 73]) rotate([90, 0, 90]) linear_extrude(150, center = true) polygon([[-38, 0], [38, 0], [0, 30]]);
piece("station door", "paper", "#7a3a24") translate([-width*0.1, -curve + 78.5, z0 + 31]) for (x = [-40, 0, 40]) translate([x, 0, x == 0 ? 0 : 6]) cube([20, 1, x == 0 ? 36 : 20], center = true);
piece("pond", "paper", "#4aa3d6") translate([width*0.03, curve*0.12, z0 + 1]) linear_extrude(1) offset(30) polygon([[-60, -10], [20, -34], [70, 10], [0, 30]]);
for (i = [0 : trees - 1]) let (a = i*360/trees + 20, x = i % 3 == 0 ? (i - trees/2)*width*0.09 : hs*1.35*cos(a), y = i % 3 == 0 ? curve*0.52 : -curve*0.2 + sin(a)*curve*0.3) { piece("tree trunk", "wood", "#7a5432") translate([x, y, z0 + 1]) cylinder(d = 8, h = 26); piece("tree", "foam", i % 2 == 0 ? "#2f7d3a" : "#58a043") translate([x, y, z0 + 27]) { cylinder(d1 = 46, d2 = 18, h = 34); translate([0, 0, 24]) cylinder(d1 = 36, d2 = 2, h = 40); } }
for (i = [0 : cars]) let (p = at(L*0.02 + hs*0.9 - i*78), c = ["#d5382c", "#2f7fc4", "#f2c230", "#3f9a5a", "#e87a2f"][i % 5]) translate([p[0], p[1], zt + 5]) rotate(p[2]) { piece("wheels", "bought", "#26282c") for (x = [-20, 20], s = [-1, 1]) translate([x, s*gap/2, 7]) rotate([90, 0, 0]) cylinder(d = 14, h = 4, center = true); piece(i == 0 ? "engine" : "wagon", "printed plastic", c) { translate([0, 0, 16]) cube([66, 32, 10], center = true); if (i == 0) { translate([-8, 0, 33]) rotate([0, 90, 0]) cylinder(d = 26, h = 40); translate([-20, 0, 36]) cube([24, 32, 36], center = true); translate([22, 0, 40]) cylinder(d = 9, h = 22); } else translate([0, 0, 30]) cube([62, 32, 26], center = true); } }
piece("knob", "bought", "#d5382c") translate([width*0.36, -depth/2, edge/2]) rotate([90, 0, 0]) cylinder(d = 26, h = 14);
piece("switch", "bought", "#26282c") translate([width*0.28, -depth/2 - 4, edge/2]) cube([20, 10, 14], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([width*0.32, -depth/2 + 60, edge - 8]) cube([70, 54, 14], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([width*0.2, -depth/2 + 3, edge/2]) cube([9, 8, 4], center = true);
