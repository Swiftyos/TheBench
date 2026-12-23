// Generator
// also: hand crank generator, crank generator, dynamo, hand powered generator
// Turn the handle and the belt spins the little motor very fast. A motor that's turned makes electricity, so the bulb lights up.
place("desk");
wheel = 220;      // how wide the big wheel is
pulley = 26;      // how wide the small pulley is
apart = 230;      // how far apart the two shafts are
depth = 170;      // how deep the base is
crank = 74;       // how long the crank is
high = 134;       // how high the big shaft is
board = 18;       // how thick the wood is
zs = board + high; xw = -apart*0.42; xm = xw + apart; zm = board + 62; red = "#d5382c"; pine = "#d8b27a"; w = apart + wheel*0.72;
piece("base", "wood", pine) translate([xw - wheel*0.36, -depth/2, 0]) cube([w, depth, board]);
for (y = [-32, 32]) piece("wheel stand", "wood", pine) translate([xw, y, board]) rotate([90, 0, 0]) linear_extrude(board, center = true) difference() { polygon([[-58, 0], [58, 0], [20, high + 22], [-20, high + 22]]); translate([0, high]) circle(d = 12); }
turns([xw, 0, zs], [0, 1, 0]) translate([xw, 0, zs]) rotate([90, 0, 0]) {
  piece("shaft", "steel", "#c9ccd0") translate([0, 0, -46]) cylinder(d = 12, h = 112);
  piece("big wheel", "plywood", red) linear_extrude(12, center = true) difference() { circle(d = wheel - 6); for (a = [0 : 72 : 288]) rotate(a) translate([wheel*0.28, 0]) circle(d = wheel*0.24); }
  for (z = [-9, 6]) piece("wheel rim", "plywood", red) translate([0, 0, z]) linear_extrude(3) difference() { circle(d = wheel + 6); circle(d = wheel*0.84); }
  rotate(-50) { piece("crank arm", "wood", "#8a5a33") translate([0, 0, 48]) linear_extrude(12) hull() { circle(d = 30); translate([crank, 0]) circle(d = 24); } piece("crank handle", "wood", "#ffd23f") translate([crank, 0, 52]) { cylinder(d = 10, h = 14); translate([0, 0, 10]) cylinder(d1 = 20, d2 = 26, h = 54); } }
}
piece("belt", "rubber", "#26282c") rotate([90, 0, 0]) linear_extrude(6, center = true) difference() { hull() { translate([xw, zs]) circle(d = wheel - 0.4); translate([xm, zm]) circle(d = pulley + 5.6); } hull() { translate([xw, zs]) circle(d = wheel - 5.6); translate([xm, zm]) circle(d = pulley + 0.4); } }
turns([xm, 0, zm], [0, 1, 0]) piece("small pulley", "printed plastic", red) translate([xm, 0, zm]) rotate([90, 0, 0]) { cylinder(d = pulley, h = 12, center = true); for (z = [-7, 7]) translate([0, 0, z]) cylinder(d = pulley + 14, h = 3, center = true); }
piece("motor", "bought", "#8d9298") translate([xm, 0, zm]) rotate([-90, 0, 0]) { translate([0, 0, 14]) cylinder(d = 38, h = 52); translate([0, 0, -6]) cylinder(d = 6, h = 22); }
piece("motor stand", "wood", "#8a5a33") translate([xm, 40, board]) difference() { translate([-30, -20, 0]) cube([60, 40, 62]); translate([0, 0, 62]) rotate([90, 0, 0]) cylinder(d = 38, h = 90, center = true); }
piece("motor strap", "steel", "#c9ccd0") translate([xm, 40, zm]) rotate([90, 0, 0]) linear_extrude(16, center = true) difference() { union() { circle(d = 42); translate([-30, 0]) square([60, 2]); } circle(d = 38); translate([-40, -40]) square([80, 40]); }
translate([xm - 6, -depth/2 + 34, board]) { piece("bulb holder", "bought", "#26282c") cylinder(d = 38, h = 24); piece("light bulb", "bought", "#ffe58a") { translate([0, 0, 24]) cylinder(d1 = 14, d2 = 20, h = 12); translate([0, 0, 50]) sphere(d = 38); } }
for (s = [-1, 1]) piece("wire", "bought", s < 0 ? "#26282c" : red) for (p = [[[xm + s*10, 66, zm - 2], [xm + 34 + s*5, 70, board + 3]], [[xm + 34 + s*5, 70, board + 3], [xm + 34 + s*5, -depth/2 + 40, board + 3]], [[xm + 34 + s*5, -depth/2 + 40, board + 3], [xm + 10, -depth/2 + 34 + s*6, board + 4]]]) hull() for (q = p) translate(q) sphere(d = 4);
