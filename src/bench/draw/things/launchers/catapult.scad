// Catapult
// also: mangonel, onager, toy catapult, stone thrower
// Twisted ropes pull the arm forward. Wind it back with the handle, put a soft ball in the bowl and let go: the arm hits the padded bar and the ball flies on.
place("desk");
length = 520;     // how long the frame is
width = 250;      // how wide the frame is
arm = 380;        // how long the arm is
lean = 28;        // how far the arm is wound back, degrees
wheel = 110;      // how big the wheels are
bar = 34;         // how thick the beams are
ball = 60;        // how wide the ball is
tall = 230;       // how high the padded bar is
r = wheel/2; zb = r + 4; zt = zb + bar; X = width/2 - bar/2; ya = -length*0.06; yp = ya - 60; za = zb + bar/2; oak = "#c08a4e"; pine = "#dcb57e"; dark = "#7a4a2a";
for (s = [-1, 1]) piece("side beam", "wood", oak) translate([s*X, 0, zb + bar/2]) cube([bar, length, bar], center = true);
for (y = [-length/2 + bar/2, length/2 - bar/2]) piece("cross beam", "wood", oak) translate([0, y, zb + bar/2]) cube([width - 2*bar, bar, bar], center = true);
for (s = [-1, 1]) { piece("upright", "wood", oak) translate([s*X, yp, zt]) translate([-bar/2, -bar/2, 0]) cube([bar, bar, tall]);
  for (k = [-1, 1]) piece("brace", "wood", pine) translate([s*X, yp, zt]) rotate([90, 0, 90]) linear_extrude(20, center = true) polygon([[k*bar/2, tall*0.72], [k*bar/2, tall*0.72 - 34], [k*(tall*0.5 - 34 + bar/2), 0], [k*(tall*0.5 + bar/2), 0]]);
  piece("rope washer", "plywood", dark) translate([s*(width/2 + 4.5), ya, za]) rotate([0, 90, 0]) cylinder(d = 62, h = 9, center = true);
  piece("rope peg", "steel", "#c9ccd0") translate([s*(width/2 + 14), ya, za]) rotate([s*24, 0, 0]) cylinder(d = 10, h = 78, center = true); }
piece("top bar", "wood", oak) translate([0, yp, zt + tall + bar/2]) cube([width, bar, bar], center = true);
piece("pad", "leather", "#a3372a") translate([0, yp + bar/2 + 7, zt + tall + bar/2 - 2]) cube([width*0.4, 14, bar], center = true);
piece("twisted rope", "rope", "#e8d8b0") translate([0, ya, za]) rotate([0, 90, 0]) linear_extrude(width - 2*bar, center = true, twist = 500) for (a = [0 : 60 : 300]) rotate(a) translate([12, 0]) circle(d = 13, $fn = 10);
opens([0, ya, za], [1, 0, 0], by = 28) translate([0, ya, za]) rotate([-90 + lean, 0, 0]) {
  piece("arm", "wood", pine) hull() { translate([0, 0, 20]) cube([30, 30, 40], center = true); translate([0, 0, arm - 14]) cube([24, 20, 28], center = true); }
  piece("bowl", "wood", dark) translate([0, -8, arm + ball*0.4]) rotate([90, 0, 0]) difference() { sphere(d = ball + 26); sphere(d = ball + 10); translate([0, 0, 60 + 4]) cube(120, center = true); }
  piece("ball", "foam", "#e8452f") translate([0, -8, arm + ball*0.4]) translate([0, 5, 0]) sphere(d = ball);
}
turns([0, length*0.34, zb + bar/2], [1, 0, 0]) translate([0, length*0.34, zb + bar/2]) rotate([0, 90, 0]) { piece("winding drum", "wood", dark) cylinder(d = 25, h = width + 60, center = true); for (s = [-1, 1], a = [20, 110]) piece("winding handle", "wood", pine) translate([0, 0, s*(width/2 + 20)]) rotate([90, 0, a]) cylinder(d = 10, h = 150, center = true); }
for (y = [-length*0.36, length*0.2]) turns([0, y, r], [1, 0, 0]) translate([0, y, r]) rotate([0, 90, 0]) { piece("axle", "wood", dark) cylinder(d = 15, h = width + 70, center = true); for (s = [-1, 1]) piece("wheel", "wood", oak) translate([0, 0, s*(width/2 + 16)]) difference() { cylinder(d = wheel, h = 18, center = true); for (a = [45 : 90 : 315]) rotate(a) translate([wheel*0.27, 0, 0]) cylinder(d = wheel*0.2, h = 40, center = true); } }
for (s = [-1, 1], y = [-length*0.36, length*0.2]) piece("axle block", "wood", dark) translate([s*X, y, zb - 9]) cube([bar, 44, 18], center = true);
