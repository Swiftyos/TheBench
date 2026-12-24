// Drawbridge model
// also: drawbridge, castle gate model, castle drawbridge, lifting bridge model
// Turn the winch and two chains lift the bridge up against the castle gate. Let it down again and people can walk over the water.
place("desk");
gate = 130;       // how wide the gate is
high = 210;       // how high the gate wall is
tower = 90;       // how wide the towers are
bridge = 190;     // how long the bridge is
rise = 60;        // how much higher the towers are than the wall
wood = 9;         // how thick the plywood is
b = 12; W = gate + 2*tower; zd = b + 22; yw = 60; arch = high*0.66; stone = "#b9b3a6"; dark = "#7a4a2a"; pine = "#d8a868"; red = "#d5382c"; back = 120; yf = yw - wood/2; gx = gate/2 - 16; zc = zd + arch*0.94; fr = -bridge + yf;
module teeth(w, h, n) { translate([-w/2, 0]) square([w, h]); for (i = [0 : n - 1]) translate([-w/2 + (2*i)*w/(2*n - 1), h - 1]) square([w/(2*n - 1), 17]); }
piece("base", "plywood", "#7db35a") translate([0, (back + yw - bridge - 90 + 60)/2, b/2]) cube([W + 60, bridge + back + 130, b], center = true);
piece("water", "paper", "#4aa3d6") translate([0, yf - bridge*0.45, b]) linear_extrude(1) square([W + 60, bridge*0.74], center = true);
piece("near bank", "wood", "#8a7a5a") translate([0, yf - bridge - 18, b]) translate([-gate*0.62, -30, 0]) cube([gate*1.24, 60, 22]);
piece("gate bank", "wood", "#8a7a5a") translate([0, yw + back/2 - 10, b + 11]) cube([W, back - 20 + wood, 22], center = true);
piece("gate wall", "plywood", stone) translate([0, yw + wood/2, zd]) rotate([90, 0, 0]) linear_extrude(wood) difference() { teeth(gate + 2, high, 4); translate([-gate/2 + 14, -1]) square([gate - 28, arch*0.6]); translate([0, arch*0.6 - 1]) scale([1, (arch*0.4)/(gate/2 - 14)]) circle(r = gate/2 - 14); for (s = [-1, 1]) translate([s*gx, zc - zd]) circle(d = 11); }
for (s = [-1, 1]) translate([s*(gate/2 + tower/2), yw + tower/2 - wood/2, zd]) {
  for (y = [-1, 1]) piece(y < 0 ? "tower front" : "tower back", "plywood", stone) translate([0, y*(tower/2 - wood/2) + wood/2, 0]) rotate([90, 0, 0]) linear_extrude(wood) difference() { teeth(tower, high + rise, 3); if (y < 0) for (z = [0.4, 0.8]) translate([0, high*z]) hull() { circle(d = 11); translate([0, 26]) circle(d = 11); } }
  for (x = [-1, 1]) piece("tower side", "plywood", stone) translate([x*(tower/2 - wood/2) + wood/2, 0, 0]) rotate([90, 0, -90]) linear_extrude(wood) teeth(tower - 2*wood, high + rise, 3);
  piece("tower floor", "plywood", pine) translate([0, 0, high + rise - 26]) cube([tower - 2*wood, tower - 2*wood, wood], center = true);
  piece("flagpole", "wood", dark) translate([0, 0, high + rise - 22]) cylinder(d = 8, h = 100);
  piece("flag", "cloth", red) translate([4, 0, high + rise + 46]) rotate([90, 0, 0]) linear_extrude(2, center = true) polygon([[0, 0], [46, 14], [0, 28]]);
}
opens([0, yf - 6, zd + 6], [1, 0, 0], by = -78) {
  for (i = [-2 : 2]) piece("plank", "wood", pine) translate([i*(gate - 34)/5, yf - 4 - bridge/2, zd + 6]) cube([(gate - 34)/5 - 2, bridge - 8, 8], center = true);
  for (k = [0.12, 0.5, 0.9]) piece("batten", "wood", dark) translate([0, yf - 4 - bridge*k, zd + 14]) cube([gate - 34, 12, 8], center = true);
  piece("hinge rod", "steel", "#6b7078") translate([0, yf - 5, zd + 6]) rotate([0, 90, 0]) cylinder(d = 6, h = gate - 10, center = true);
}
for (s = [-1, 1]) piece("hinge block", "wood", dark) translate([s*(gate/2 - 10), yf - 6, zd + 6]) cube([10, 12, 12], center = true);
for (s = [-1, 1]) piece("chain", "bought", "#4a4e55") for (p = [[[s*gx, yf - 4 - bridge*0.9, zd + 20], [s*gx, yw, zc]], [[s*gx, yw, zc], [s*gx, yw + 80, zd + 70]]]) for (i = [0 : 15]) translate(p[0] + (p[1] - p[0])*(i + 0.5)/16) scale([1, 1.7, 1.2]) sphere(d = norm(p[1] - p[0])/24, $fn = 8);
turns([0, yw + 80, zd + 64], [1, 0, 0]) translate([0, yw + 80, zd + 64]) rotate([0, 90, 0]) { piece("winch drum", "wood", dark) cylinder(d = 25, h = gate - 10, center = true); translate([0, 0, 0]) for (a = [0 : 60 : 120]) piece("winch handle", "wood", red) rotate(a) rotate([90, 0, 0]) cylinder(d = 8, h = 74, center = true); }
for (s = [-1, 1]) piece("winch post", "wood", pine) translate([s*(gate/2 - 12), yw + 80, zd]) translate([-9, -16, 0]) cube([18, 32, 84]);
