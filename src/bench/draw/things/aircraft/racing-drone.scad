// Racing drone
// also: FPV drone, FPV quad, race quad, freestyle drone, 5 inch quad
// A small, quick quadcopter flown through the camera in its nose. The camera looks upwards because the whole drone leans far forward at speed.
place("outside");
arm = 114;        // how far the motors are from the middle
prop = 128;       // how wide the propellers are
length = 150;     // how long the body is
width = 42;       // how wide the body is
room = 26;        // how high the space between the plates is
plate = 5;        // how thick the bottom frame is
look = 30;        // how far the camera tilts up, degrees
pad = 5; z1 = pad + plate; z2 = z1 + room;
module blade(R, c) for (k = [0 : 2]) hull() for (j = [k, k + 1]) rotate([0, 90, 0]) translate([0, 0, R*[0.1, 0.35, 0.75, 1][j]]) linear_extrude(0.5) rotate([42, 54, 64, 70][j]) scale([1, 0.13]) circle(d = c*[0.6, 1, 0.85, 0.5][j]);
piece("frame", "printed plastic", "#25282d") translate([0, 0, pad]) linear_extrude(plate) difference() { union() { offset(8) square([width - 16, length - 16], center = true); for (a = [45 : 90 : 315]) rotate(a) { hull() { circle(d = 30); translate([arm, 0]) circle(d = 15); } translate([arm, 0]) circle(d = 32); } } for (y = [-0.28, 0.28]) translate([0, y*length]) offset(5) square([width - 26, length*0.2 - 10], center = true); }
for (i = [0 : 3]) rotate(45 + 90*i) {
  piece("motor", "bought", "#8d9298") translate([arm, 0, z1]) { cylinder(d = 28, h = 17); cylinder(d = 5, h = 30); }
  piece("landing pad", "foam", "#ff3d8b") translate([arm, 0, 0]) cylinder(d = 26, h = pad);
  turns([arm, 0, z1], [0, 0, 1]) piece("propeller", "printed plastic", "#ff3d8b") translate([arm, 0, z1 + 25]) rotate(i*35 + 12) mirror([0, i % 2, 0]) { cylinder(d = 13, h = 8, center = true); for (a = [0 : 120 : 240]) rotate(a) blade(prop/2, 21); }
}
for (x = [-1, 1], y = [-0.42, -0.14, 0.14, 0.42]) piece("spacer", "aluminium", "#ff3d8b") translate([x*(width/2 - 5), y*length, z1]) cylinder(d = 5, h = room);
piece("top plate", "printed plastic", "#25282d") translate([0, 0, z2]) linear_extrude(3) difference() { offset(8) square([width - 16, length - 16], center = true); translate([0, -length*0.34]) offset(4) square([width - 28, length*0.12], center = true); }
piece("flight controller", "bought", "#1f7a55") translate([0, 0, z1 + 9]) cube([30, 36, 12], center = true);
piece("standoff pad", "rubber", "#25282d") translate([0, 0, z1 + 1.5]) cube([26, 30, 3], center = true);
piece("battery pack", "bought", "#f2c230") translate([0, length*0.06, z2 + 3 + 18]) cube([36, 78, 36], center = true);
piece("battery strap", "cloth", "#25282d") translate([0, length*0.06, z2 + 1.5]) rotate([90, 0, 0]) linear_extrude(18, center = true) difference() { translate([0, 17.75]) square([40, 43.5], center = true); translate([0, 17.75]) square([36, 39.5], center = true); translate([0, -4]) square([36.2, 4], center = true); translate([0, 0]) square([width, 3], center = true); }
translate([0, -length/2 + 10, z1 + room*0.5]) rotate([look, 0, 0]) piece("camera", "bought", "#17191c") { cube([20, 20, 20], center = true); translate([0, -10, 0]) rotate([90, 0, 0]) cylinder(d = 15, h = 10); }
for (s = [-1, 1]) piece("camera cheek", "printed plastic", "#ff3d8b") translate([s*12, -length/2 + 14, z1 + room/2]) cube([4, 24, room], center = true);
piece("antenna", "bought", "#17191c") translate([0, length/2 - 4, z1 + 10]) rotate([-35, 0, 0]) { cylinder(d = 4, h = 70); translate([0, 0, 62]) cylinder(d = 13, h = 14); }
piece("antenna mount", "printed plastic", "#ff3d8b") translate([0, length/2 - 7, z1]) translate([-9, -6, 0]) cube([18, 12, 16]);
