// Hexacopter
// also: hexacopter drone, six-rotor drone, hexa drone, heavy lift drone
// Six propellers carry more than four can, and it can still land if one of them stops. A camera hangs underneath on a mount that keeps it level.
place("outside");
arm = 330;        // how far the motors are from the middle
prop = 300;       // how wide the propellers are
hub = 210;        // how wide the middle is
legs = 210;       // how high the middle stands
stance = 330;     // how far apart the feet are
tube = 16;        // how thick the arm tubes are
za = legs + 2 + tube/2; z2 = legs + 2 + tube;
module pipe(d, l) difference() { cylinder(d = d, h = l); translate([0, 0, -1]) cylinder(d = d - 3, h = l + 2); }
module blade(R, c) for (k = [0 : 2]) hull() for (j = [k, k + 1]) rotate([0, 90, 0]) translate([0, 0, R*[0.05, 0.28, 0.7, 1][j]]) linear_extrude(0.5) rotate([50, 62, 73, 78][j]) scale([1, 0.14]) circle(d = c*[0.5, 1, 0.8, 0.4][j]);
for (z = [legs, z2]) piece("hub plate", "aluminium", "#3a3f46") translate([0, 0, z]) linear_extrude(2) difference() { hull() for (a = [30 : 60 : 330]) rotate(a) translate([hub/2 - 14, 0]) circle(d = 28); for (a = [0 : 60 : 300]) rotate(a) translate([hub*0.3, 0]) circle(d = hub*0.12); }
for (i = [0 : 5]) rotate(30 + 60*i) {
  piece("arm", "aluminium", i > 2 ? "#ff6b2d" : "#c9ccd0") translate([hub*0.22, 0, za]) rotate([0, 90, 0]) pipe(tube, arm - hub*0.22 + 12);
  piece("motor mount", "printed plastic", "#3a3f46") translate([arm, 0, za]) difference() { hull() { cube([38, 26, tube + 8], center = true); translate([0, 0, 0]) cylinder(d = 42, h = tube + 8, center = true); } translate([-40, 0, 0]) rotate([0, 90, 0]) cylinder(d = tube, h = 53); }
  piece("motor", "bought", "#8d9298") translate([arm, 0, za + tube/2 + 4]) { cylinder(d = 40, h = 24); cylinder(d = 7, h = 38); }
  turns([arm, 0, za], [0, 0, 1]) piece("propeller", "printed plastic", "#2b2e33") translate([arm, 0, za + tube/2 + 36]) rotate(i*40) mirror([0, i % 2, 0]) { cylinder(d = 20, h = 10, center = true); for (a = [0, 180]) rotate(a) blade(prop/2, 36); }
}
piece("canopy", "printed plastic", "#ff6b2d") translate([0, 0, z2 + 2]) difference() { cylinder(d1 = hub*0.62, d2 = hub*0.44, h = 34); translate([0, 0, -3]) cylinder(d1 = hub*0.62 - 6, d2 = hub*0.44 - 6, h = 34); }
piece("flight controller", "bought", "#1f7a55") translate([0, 0, z2 + 2 + 7]) cube([54, 54, 14], center = true);
piece("battery pack", "bought", "#26282c") translate([0, hub*0.2, legs - 24]) cube([hub*0.7, 60, 48], center = true);
piece("battery strap", "cloth", "#ff6b2d") translate([0, hub*0.2, legs]) rotate([90, 0, 90]) linear_extrude(25, center = true) difference() { translate([0, -25]) square([64, 50], center = true); translate([0, -24]) square([60, 48], center = true); }
for (s = [-1, 1]) {
  tilt = atan((stance/2 - hub*0.32)/legs);
  piece("leg", "aluminium", "#c9ccd0") translate([s*stance/2, 0, tube/2]) rotate([0, -s*tilt, 0]) pipe(tube, (legs - tube/2 - 2)/cos(tilt) - 3);
  piece("leg socket", "printed plastic", "#3a3f46") intersection() { translate([s*stance/2, 0, tube/2]) rotate([0, -s*tilt, 0]) translate([0, 0, legs/cos(tilt) - 45]) cylinder(d = tube + 12, h = 60); translate([0, 0, legs/2]) cube([hub*2, 60, legs], center = true); }
  piece("foot bar", "aluminium", "#c9ccd0") translate([s*stance/2, stance*0.42, tube/2 + 4]) rotate([90, 0, 0]) pipe(tube, stance*0.84);
  for (e = [-1, 1]) piece("foam sleeve", "foam", "#2b2e33") translate([s*stance/2, e*stance*0.3, tube/2 + 4]) rotate([90, 0, 0]) difference() { cylinder(d = tube + 8, h = 60, center = true); cylinder(d = tube, h = 62, center = true); }
}
piece("camera mount", "printed plastic", "#3a3f46") translate([0, -hub*0.3, legs]) { translate([0, 0, -4]) cylinder(d = 50, h = 4); for (s = [-1, 1]) translate([s*36, 0, -34]) cube([6, 22, 60], center = true); translate([0, 0, -7]) cube([78, 22, 6], center = true); }
opens([0, -hub*0.3, legs - 48], [1, 0, 0], by = 80) piece("camera", "bought", "#17191c") translate([0, -hub*0.3, legs - 48]) { cube([66, 44, 46], center = true); translate([0, -22, 0]) rotate([90, 0, 0]) cylinder(d = 34, h = 22); }
