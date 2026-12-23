// Stirling engine
// also: hot air engine, coffee cup engine, heat engine, low temperature engine
// It runs on the heat of a mug of hot water. Warm air inside pushes a small piston up, cool air lets it down again, and the flywheel keeps it going.
place("desk");
plate = 130;      // how wide the round plates are
gap = 26;         // how far apart the plates are
wheel = 116;      // how wide the flywheel is
mug = 96;         // how wide the mug is
tall = 100;       // how high the mug is
stand = 92;       // how high the shaft sits above the plate
posts = 6;        // how many posts hold the plates
z0 = tall; z1 = z0 + 3; z2 = z1 + gap; z3 = z2 + 3; zs = z3 + stand; th = 16; px = -plate*0.34; silver = "#c9ccd0"; brass = "#d9a53a";
module eye(z, y, d) translate([0, y, z]) rotate([0, 90, 0]) cylinder(d = d, h = d > 5 ? 3 : 9, center = true);
piece("mug", "bought", "#2f7fc4") { rotate_extrude() polygon([[0, 0], [mug/2 - 6, 0], [mug/2, 6], [mug/2, tall], [mug/2 - 4, tall], [mug/2 - 4, 8], [0, 8]]); translate([mug/2 - 2, 0, tall*0.5]) rotate([90, 0, 0]) difference() { scale([0.62, 1]) cylinder(d = tall*0.68, h = 13, center = true); scale([0.62, 1]) cylinder(d = tall*0.68 - 26, h = 20, center = true); translate([-50, 0, 0]) cube([97, 200, 40], center = true); } }
piece("hot water", "water", "#8a5a3a") translate([0, 0, 8]) cylinder(d = mug - 8.2, h = tall*0.72);
piece("bottom plate", "aluminium", silver) translate([0, 0, z0]) cylinder(d = plate, h = 3);
piece("top plate", "aluminium", silver) translate([0, 0, z2]) difference() { cylinder(d = plate, h = 3); translate([px, 0, -1]) cylinder(d = 8, h = 9); translate([0, 0, -1]) cylinder(d = 3.4, h = 9); }
piece("clear ring", "clear plastic", "#cfeaf2") translate([0, 0, z1]) linear_extrude(gap) difference() { circle(d = plate - 26); circle(d = plate - 34); }
for (i = [0 : posts - 1]) rotate(i*360/posts + 30) piece("post", "bought", brass) translate([plate/2 - 7, 0, z1]) cylinder(d = 7, h = gap);
turns([0, 0, zs], [1, 0, 0]) translate([0, 0, zs]) {
  piece("shaft", "steel", silver) translate([px + 3, 0, 0]) rotate([0, 90, 0]) cylinder(d = 4, h = plate*0.43 - px - 3);
  piece("flywheel", "aluminium", brass) translate([plate*0.33, 0, 0]) rotate([0, 90, 0]) linear_extrude(5, center = true) difference() { circle(d = wheel); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.29, 0]) circle(d = wheel*0.23); }
  piece("crank", "bought", brass) translate([px + 3, 0, 0]) rotate([0, 90, 0]) { hull() { cylinder(d = 12, h = 4); translate([9, 0, 0]) cylinder(d = 9, h = 4); } translate([9, 0, -5]) cylinder(d = 3, h = 6); }
  piece("middle crank", "bought", brass) translate([5, 0, 0]) rotate([0, 90, 0]) { hull() { cylinder(d = 12, h = 4); translate([0, 9, 0]) cylinder(d = 9, h = 4); } translate([0, 9, -4]) cylinder(d = 3, h = 5); }
}
for (x = [-plate*0.13, plate*0.2]) piece("stand", "aluminium", silver) translate([x, 0, z3]) { rotate([90, 0, 90]) linear_extrude(4, center = true) difference() { hull() { translate([0, 1]) square([44, 2], center = true); translate([0, stand]) circle(d = 16); } hull() { translate([0, 16]) square([20, 2], center = true); translate([0, stand - 24]) circle(d = 5); } } translate([0, 0, 1.5]) cube([10, 44, 3], center = true); }
piece("small cylinder", "bought", "#cfeaf2") translate([px, 0, z3]) difference() { cylinder(d = 24, h = 34); translate([0, 0, -1]) cylinder(d = 18, h = 40); }
piece("cylinder ring", "bought", brass) translate([px, 0, z3]) difference() { cylinder(d = 34, h = 6); translate([0, 0, -1]) cylinder(d = 24, h = 9); }
slides([0, 0, 1], by = 8) {
  piece("piston", "bought", "#33373d") translate([px, 0, z3 + 8]) cylinder(d = 17.8, h = 14);
  piece("piston rod", "steel", silver) translate([px, 0, z3 + 22]) difference() { union() { cylinder(d = 3, h = stand - 34); eye(stand - 31, 0, 9); } eye(stand - 31, 0, 3.8); }
}
slides([0, 0, 1], by = 5) {
  piece("displacer", "foam", "#f2c230") translate([0, 0, z1 + 5]) cylinder(d = plate - 42, h = 10);
  piece("displacer rod", "steel", silver) translate([0, 0, z1 + 14]) difference() { union() { cylinder(d = 3, h = zs - z1 - 23); hull() { translate([0, 0, zs - z1 - 23]) sphere(d = 3); translate([3.2, 6, zs - z1 - 17]) sphere(d = 3); } translate([3.2, 0, 0]) eye(zs - z1 - 14, 9, 9); } translate([3.2, 0, 0]) eye(zs - z1 - 14, 9, 3.8); }
}
piece("rod guide", "bought", brass) translate([0, 0, z3]) difference() { cylinder(d = 14, h = 12); translate([0, 0, -1]) cylinder(d = 3.4, h = 20); }
