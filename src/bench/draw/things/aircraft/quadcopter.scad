// Quadcopter
// also: quadcopter drone, drone, camera drone, quadrotor, multirotor
// Four propellers lift it. Speeding two of them up tips it the way it should go, and because two turn one way and two the other, it doesn't spin round.
place("outside");
arm = 225;        // how far the motors are from the middle
prop = 240;       // how wide the propellers are
body = 150;       // how wide the body is
legs = 130;       // how high the body stands
stance = 220;     // how far apart the skids are
skid = 230;       // how long the skids are
z1 = legs + 3; z2 = z1 + 18; z3 = z2 + 3;
module blade(R, c) for (k = [0 : 2]) hull() for (j = [k, k + 1]) rotate([0, 90, 0]) translate([0, 0, R*[0.06, 0.3, 0.7, 1][j]]) linear_extrude(0.5) rotate([50, 62, 73, 78][j]) scale([1, 0.14]) circle(d = c*[0.5, 1, 0.8, 0.4][j]);
module plate() linear_extrude(3) offset(24) square(body - 48, center = true);
for (z = [legs, z2]) piece("frame plate", "printed plastic", "#3a3f46") translate([0, 0, z]) plate();
for (i = [0 : 3]) rotate(45 + 90*i) {
  piece("arm", "printed plastic", i == 0 || i == 1 ? "#f4f1e8" : "#ff6b2d") hull() { translate([body*0.24, 0, z1 + 9]) cube([4, 34, 18], center = true); translate([arm, 0, z1 + 9]) cylinder(d = 32, h = 14, center = true); }
  piece("motor", "bought", "#8d9298") translate([arm, 0, z1 + 16]) { cylinder(d = 28, h = 22); cylinder(d = 6, h = 34); }
  piece("LED", "bought", i == 0 || i == 1 ? "#ff3b30" : "#5fe36a") translate([arm, 0, z1 - 2]) cylinder(d = 12, h = 4);
  turns([arm, 0, z1], [0, 0, 1]) piece("propeller", "printed plastic", "#2b2e33") translate([arm, 0, z1 + 46]) rotate(i*50 + 20) mirror([0, i % 2, 0]) { cylinder(d = 17, h = 9, center = true); for (a = [0, 180]) rotate(a) blade(prop/2, 30); }
}
piece("canopy", "printed plastic", "#f4f1e8") translate([0, 0, z3]) difference() { scale([1, 1.12, 0.62]) sphere(d = body*0.78); scale([1, 1.12, 0.62]) sphere(d = body*0.78 - 6); translate([0, 0, -100]) cube(200, center = true); }
piece("flight controller", "bought", "#1f7a55") translate([0, 0, z3 + 6]) cube([40, 40, 12], center = true);
piece("battery pack", "bought", "#26282c") translate([0, body*0.12, legs - 20]) cube([44, body*0.72, 40], center = true);
piece("battery strap", "cloth", "#ff6b2d") translate([0, body*0.12, legs]) rotate([90, 0, 0]) linear_extrude(20, center = true) difference() { translate([0, -21]) square([48, 42], center = true); translate([0, -20]) square([44, 40], center = true); }
for (s = [-1, 1]) {
  piece("skid", "aluminium", "#3a3f46") translate([s*stance/2, 0, 6]) rotate([90, 0, 0]) difference() { cylinder(d = 12, h = skid, center = true); cylinder(d = 9, h = skid + 2, center = true); }
  for (e = [-1, 1]) piece("leg", "printed plastic", "#3a3f46") { hull() { translate([s*body*0.34, e*body*0.3, legs - 4]) cube([20, 18, 8], center = true); translate([s*body*0.36, e*body*0.3, legs - 14]) cube([12, 14, 4], center = true); } hull() { translate([s*body*0.36, e*body*0.3, legs - 14]) cube([12, 14, 4], center = true); translate([s*stance/2, e*body*0.3, 14]) cube([10, 14, 4], center = true); } translate([s*stance/2, e*body*0.3, 6]) rotate([90, 0, 0]) difference() { cylinder(d = 20, h = 16, center = true); translate([0, -20.2, 0]) cube([40, 30, 30], center = true); } }
}
piece("camera mount", "printed plastic", "#3a3f46") translate([0, -body*0.4, legs]) { translate([0, 0, -3]) cube([34, 20, 6], center = true); translate([22, 0, -20]) cube([6, 14, 40], center = true); translate([10, 0, -3]) cube([28, 14, 6], center = true); }
opens([0, -body*0.4, legs - 28], [1, 0, 0], by = 60) piece("camera", "bought", "#17191c") translate([0, -body*0.4, legs - 28]) { cube([38, 34, 34], center = true); translate([0, -17, 0]) rotate([90, 0, 0]) cylinder(d = 26, h = 9); }
