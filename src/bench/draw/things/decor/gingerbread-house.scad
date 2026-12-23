// Gingerbread house
// also: christmas gingerbread house, candy house, biscuit house, sweet house
// Walls and roof are baked flat and stuck together with thick icing. Made of salt dough it lasts for years; made of gingerbread it's gone by New Year.
place("desk");
width = 150;      // how wide the house is
depth = 180;      // how deep the house is
wall = 95;        // how high the walls are
roof = 48;        // how steep the roof is, degrees
dough = 9;        // how thick the dough is
sweets = 6;       // how many sweets there are along each side of the roof
W = width; D = depth; t = dough; k = tan(roof); peak = wall + W/2*k; brown = "#b4682f"; ice = "#ffffff"; c = ["#e4252e", "#2fae54", "#ffcf2e", "#2f8fe0", "#f27a12"]; z0 = 18; over = 16; run = (W/2 + over)/cos(roof);
piece("board", "wood", "#7a4a2a") translate([-W/2 - 75, -D/2 - 85, 0]) cube([W + 150, D + 130, z0 - 5]);
piece("snow", "plaster", ice) translate([0, -20, z0 - 5]) hull() { linear_extrude(1) offset(18) square([W + 90, D + 70], center = true); linear_extrude(5) offset(16) square([W + 84, D + 64], center = true); }
translate([0, 0, z0]) {
  for (y = [-1, 1]) piece(y < 0 ? "front wall" : "back wall", "clay", brown) translate([0, y*(D - t)/2 + t/2, 0]) rotate([90, 0, 0]) linear_extrude(t) polygon([[-W/2, 0], [W/2, 0], [W/2, wall], [0, peak], [-W/2, wall]]);
  for (s = [-1, 1]) piece("side wall", "clay", brown) translate([s*(W - t)/2 - t/2, -D/2 + t, 0]) cube([t, D - 2*t, wall]);
  for (s = [-1, 1]) translate([0, 0, peak]) mirror([s < 0 ? 1 : 0, 0, 0]) {
    piece("roof", "clay", "#9a5526") rotate([90, 0, 0]) linear_extrude(D + 2*over, center = true) polygon([[0, 0], [W/2 + over, -(W/2 + over)*k], [W/2 + over, -(W/2 + over)*k + t/cos(roof)], [0, t/cos(roof)]]);
    rotate([0, roof, 0]) translate([t*sin(roof), 0, t]) {
      for (j = [0 : 2]) piece("icing", "plaster", ice) translate([run*(0.3 + j*0.27) - t*0.4, 0, 0]) linear_extrude(2.5) { q = (D + 2*over)/8; translate([-9, -4*q]) square([9, 8*q]); for (i = [0 : 7]) translate([0, (i - 3.5)*q]) scale([0.72, 1]) circle(d = q); }
      for (i = [0 : sweets - 1]) piece("sweet", "bought", c[i % 5]) translate([run*0.93 - t*0.4, (i - (sweets - 1)/2)*(D + over)/sweets, 0]) scale([1, 1, 0.7]) intersection() { sphere(d = 17); cylinder(d = 20, h = 20); }
    }
  }
  for (i = [0 : 6]) piece("ridge sweet", "bought", c[(i*2) % 5]) translate([0, (i - 3)*(D + over)/7, peak + t/cos(roof) + 5]) sphere(d = 17);
  translate([0, -D/2, 0]) rotate([90, 0, 0]) {
    piece("door", "clay", "#6b3517") linear_extrude(4) { translate([-17, 0]) square([34, 42]); translate([0, 42]) circle(d = 34); }
    piece("door icing", "plaster", ice) linear_extrude(3) difference() { union() { translate([-21, 0]) square([42, 42]); translate([0, 42]) circle(d = 42); } translate([-17, -1]) square([34, 43]); translate([0, 42]) circle(d = 34); }
    piece("door knob", "bought", c[2]) translate([10, 28, 4]) sphere(d = 7);
    for (s = [-1, 1]) translate([s*W*0.33, wall*0.52]) { piece("yellow window", "paper", "#ffd84a") linear_extrude(0.6) square([24, 26], center = true); piece("window icing", "plaster", ice) linear_extrude(3) { difference() { square([32, 34], center = true); square([24, 26], center = true); } square([3, 28], center = true); square([26, 3], center = true); } }
    piece("heart", "plaster", "#e4252e") translate([0, peak - 46]) linear_extrude(4) { rotate(45) square(15, center = true); for (s = [-1, 1]) translate([s*5.3, 5.3]) circle(d = 15); }
    for (s = [-1, 1]) piece("gable icing", "plaster", ice) linear_extrude(3) hull() { translate([s*(W/2 - 5), wall - 4]) circle(d = 8); translate([0, peak - 13]) circle(d = 8); }
  }
  for (s = [-1, 1]) translate([s*60, -D/2 - 48, 0]) { for (i = [0 : 5]) piece("sugar stick", "bought", i % 2 == 0 ? ice : "#e4252e") translate([0, 0, i*9]) cylinder(d = 9, h = 9); piece("round sweet", "bought", s < 0 ? c[1] : c[4]) translate([0, 0, 54 + 8]) sphere(d = 18); }
  for (q = [[-W/2 - 36, -D*0.28, 1], [W/2 + 36, -D*0.1, 1.25], [-W/2 - 38, D*0.26, 1.35]]) translate([q[0], q[1], 0]) scale(q[2]) { piece("little tree", "clay", "#2c8a45") for (j = [0 : 2]) translate([0, 0, j*17]) cylinder(r1 = 21 - j*5, r2 = 5 - j*2, h = 24); }
}
