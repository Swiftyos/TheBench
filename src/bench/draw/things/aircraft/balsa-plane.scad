// Balsa plane
// also: rubber band plane, balsa wood glider, stick and tissue plane, wind up plane
// A light plane cut from thin balsa. You wind the propeller with a finger, and the twisted rubber band unwinds and pulls the plane along.
place("hand");
span = 440;       // how wide the wings are, tip to tip
chord = 84;       // how deep the wings are, front to back
length = 340;     // how long it is
rise = 9;         // how far the wing tips tilt up, degrees
prop = 150;       // how wide the propeller is
wheel = 34;       // how big the wheels are
wood = 2;         // how thick the wings and tail are
z0 = 78; ny = -length*0.42; ty = length*0.58; wy = -length*0.24; h = span/2;
module leaf(w, d, r) hull() { translate([0, -d/2]) square([1, d]); translate([w - r, -d/2 + r*1.3]) circle(r = r); translate([w - r*0.8, d/2 - r*0.8]) circle(r = r*0.8); }
piece("stick", "wood", "#d9b27c") translate([0, (ny + ty)/2, z0]) cube([7, ty - ny, 12], center = true);
piece("wing block", "wood", "#c08a50") translate([0, wy + chord/2, z0 + 8.5]) cube([22, chord*0.8, 5], center = true);
for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) translate([0, wy + chord/2, z0 + 11]) rotate([0, -rise, 0]) {
  piece("wing", "wood", "#ecd3a0") linear_extrude(wood) leaf(h, chord, 26);
  piece("stripe", "paper", "#d5382c") translate([h*0.62, 0, wood]) linear_extrude(0.6) square([h*0.1, chord*0.96], center = true);
  piece("star", "paper", "#2f6fb5") translate([h*0.8, 0, wood]) linear_extrude(0.6) polygon([for (i = [0 : 9]) [sin(i*36), cos(i*36)]*(i % 2 == 0 ? chord*0.26 : chord*0.11)]);
}
translate([0, ty - 38, z0 + 6]) { for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) piece("tail wing", "wood", "#ecd3a0") linear_extrude(wood) leaf(span*0.18, 58, 16); piece("fin", "wood", "#d5382c") translate([0, 0, wood]) rotate([90, 0, 90]) linear_extrude(wood, center = true) hull() { translate([-30, 0]) square([60, 1]); translate([22, 62]) circle(r = 10); translate([2, 60]) circle(r = 10); } }
piece("propeller hanger", "bought", "#2f343b") translate([0, ny, z0]) { translate([0, 7, 1]) cube([11, 20, 18], center = true); translate([0, -2, -14]) cube([8, 12, 22], center = true); }
turns([0, ny, z0 - 16], [0, 1, 0]) {
  piece("propeller", "bought", "#d5382c") translate([0, ny - 14, z0 - 16]) rotate([90, 0, 0]) rotate(24) { cylinder(d = 11, h = 12, center = true); for (a = [0, 180], k = [0 : 2]) rotate(a) hull() for (j = [k, k + 1]) rotate([0, 90, 0]) translate([0, 0, prop/2*[0.05, 0.35, 0.75, 1][j]]) linear_extrude(0.6) rotate([38, 52, 64, 70][j]) scale([1, 0.1]) circle(d = 27*[0.45, 0.9, 1, 0.55][j]); }
  piece("propeller hook", "steel", "#b9bdc2") translate([0, ny + 10, z0 - 16]) rotate([90, 0, 0]) cylinder(d = 2.4, h = 34, center = true);
}
piece("rubber band", "rubber", "#8a5a33") translate([0, ny + 26, z0 - 16]) rotate([-90, 0, 0]) linear_extrude(ty - ny - 118, twist = 1400) for (s = [-1, 1]) translate([s*2.1, 0]) circle(d = 4.4, $fn = 10);
piece("rear hook", "bought", "#b9bdc2") translate([0, ty - 90, z0]) { translate([0, 0, -16]) cube([6, 4, 24], center = true); translate([0, 4, -5]) cube([6, 12, 3], center = true); }
piece("wheel leg", "steel", "#b9bdc2") for (s = [-1, 1]) { hull() { translate([0, wy + 4, z0 - 7]) sphere(d = 2.4); translate([s*48, wy - 8, wheel/2]) sphere(d = 2.4); } hull() { translate([s*48, wy - 8, wheel/2]) sphere(d = 2.4); translate([s*62, wy - 8, wheel/2]) sphere(d = 2.4); } }
for (s = [-1, 1]) turns([0, wy - 8, wheel/2], [1, 0, 0]) piece("wheel", "wood", "#d5382c") translate([s*56, wy - 8, wheel/2]) rotate([0, 90, 0]) cylinder(d = wheel, h = 7, center = true);
