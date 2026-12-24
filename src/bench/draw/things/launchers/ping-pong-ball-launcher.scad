// Ping pong ball launcher
// also: table tennis robot, ping pong launcher, table tennis ball launcher, ping pong cannon
// Two fast rubber wheels grab each ball from the tube and throw it over the net. One knob sets the speed, and the head tips up and down.
place("desk");
base = 220;       // how wide the base is
tube = 46;        // how wide the ball tube is
wheel = 70;       // how wide the throwing wheels are
barrel = 190;     // how long the barrel is
hopper = 170;     // how wide the ball bowl is
tilt = 12;        // how far the barrel points up, degrees
high = 210;       // how high the barrel is
z0 = 70; gap = 34; ax = gap/2 + wheel/2; red = "#e8452f"; dark = "#26282c"; blue = "#2f7fc4"; pine = "#e2c08d"; zc = high; bx = hopper/2 + 26;
piece("box", "plywood", blue) translate([0, 20, z0/2 + 4]) difference() { cube([base, 200, z0 - 8], center = true); translate([0, 0, 6]) cube([base - 12, 188, z0], center = true); }
piece("box lid", "plywood", dark) translate([0, 20, z0 + 3]) cube([base, 200, 6], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", dark) translate([x*(base/2 - 20), 20 + y*80, 0]) cylinder(d = 24, h = 8);
for (s = [-1, 1]) piece("stand", "plywood", blue) translate([s*(ax + wheel/2 + 16), 20, z0 + 6]) rotate([90, 0, 90]) linear_extrude(9, center = true) hull() { translate([0, 1]) square([110, 2], center = true); translate([0, zc - z0 - 6]) circle(d = 44); }
translate([0, 20, zc]) opens([0, 0, 0], [1, 0, 0], by = 14) rotate([-tilt, 0, 0]) {
  piece("cradle", "plywood", pine) translate([0, 0, -36]) difference() { cube([2*ax + wheel + 23, 120, 12], center = true); }
  for (s = [-1, 1]) { piece("cradle side", "plywood", pine) translate([s*(ax + wheel/2 + 5), 0, -8]) cube([12, 120, 44], center = true);
    piece("motor", "bought", "#8d9298") translate([s*ax, -14, -30]) { cylinder(d = 28, h = 12); translate([0, 0, -38]) cylinder(d = 28, h = 32); cylinder(d = 5, h = 34); }
    turns([s*ax, -14, 0], [0, 0, 1]) piece("throwing wheel", "rubber", red) translate([s*ax, -14, 0]) difference() { cylinder(d = wheel, h = 26, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.3, 0, 0]) cylinder(d = wheel*0.14, h = 40, center = true); } }
  piece("barrel", "clear plastic", "#bfe3ee") translate([0, -14 - barrel, 0]) rotate([-90, 0, 0]) difference() { cylinder(d = tube, h = barrel - 34); translate([0, 0, -1]) cylinder(d = tube - 4, h = barrel); }
  piece("barrel holder", "plywood", pine) translate([0, -54, -8]) difference() { cube([2*ax + 20, 12, 44], center = true); translate([0, 0, 8]) rotate([90, 0, 0]) cylinder(d = tube, h = 30, center = true); }
  piece("feed tube", "clear plastic", "#bfe3ee") translate([0, 40, 0]) { rotate([-90, 0, 0]) translate([0, 0, -18]) difference() { cylinder(d = tube, h = 36); translate([0, 0, -1]) cylinder(d = tube - 4, h = 40); } }
}
piece("bowl", "bought", "#ffc93c") translate([0, 60, zc + 90]) difference() { cylinder(d1 = tube + 20, d2 = hopper, h = 70); translate([0, 0, 3]) cylinder(d1 = tube + 14, d2 = hopper - 6, h = 70); translate([0, 0, -1]) cylinder(d = tube, h = 9); }
piece("drop tube", "clear plastic", "#bfe3ee") translate([0, 60, zc + 26]) difference() { cylinder(d = tube, h = 65); translate([0, 0, -1]) cylinder(d = tube - 4, h = 70); }
rp = 0.7*(tube/2 + 10 + 0.22*(hopper - tube - 20));
piece("bowl post", "wood", pine) for (s = [-1, 1]) translate([s*rp, 60 + rp, z0 + 6]) cylinder(d = 15, h = zc + 108 - z0);
k = (hopper - 20 - tube)/140; zh = zc + 93 + (33.9 + 19.8*sqrt(1 + k*k) - tube/2 - 7)/k;
piece("balls", "bought", "#f7f5ef") { for (a = [0 : 72 : 288]) translate([33.9*cos(a), 60 + 33.9*sin(a), zh]) sphere(d = 40); translate([0, 60, zh + 20.9]) sphere(d = 40); }
translate([0, -80, z0/2 + 4]) rotate([90, 0, 0]) { piece("knob", "bought", red) translate([-base*0.26, 0, 0]) cylinder(d = 34, h = 16); piece("switch", "bought", dark) translate([base*0.3, 0, 3]) cube([20, 30, 10], center = true); piece("LED", "bought", "#3fae5a") translate([base*0.08, 0, 0]) cylinder(d = 8, h = 6); }
piece("battery pack", "bought", dark) translate([-40, 30, 25]) cube([90, 60, 30], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([54, 30, 17]) cube([54, 70, 14], center = true);
