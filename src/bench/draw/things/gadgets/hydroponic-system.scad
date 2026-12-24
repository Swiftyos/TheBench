// Hydroponic system
// also: hydroponics, water garden, soilless garden, hydroponic tower, indoor salad garden
// Lettuces grow in pipes with no soil. A pump lifts water from the tank to the top pipe, and it runs back down from pipe to pipe past the roots.
place("floor");
length = 760;     // how long the pipes are
levels = 3;       // how many pipes there are
plants = 5;       // how many plants there are in each pipe
rise = 210;       // how far apart the pipes are going up
tank = 190;       // how high the tank is
pipe = 50; leg = 44; D = levels*78 + 120; H = tank + 120 + (levels - 1)*rise + 90; xf = length/2 - 70; xa = xf - leg/2 - 9; e = length/2 - 32; tw = 2*xa - 70; td = 250; ty = -20; n = levels - 1;
function y(i) = -D/2 + 74 + i*78; function z(i) = tank + 120 + i*rise; function x(k) = (k - (plants - 1)/2)*length*0.86/plants;
module hose(l) for (i = [0 : len(l) - 2]) hull() { translate(l[i]) sphere(d = 14); translate(l[i + 1]) sphere(d = 14); }
for (s = [-1, 1]) { piece("back leg", "wood", "#d8ac74") translate([s*xf, D/2 - leg/2, H/2]) cube([leg, leg, H], center = true); piece("foot", "wood", "#c99a62") translate([s*xf, -leg/2, leg/2]) cube([leg, D - leg, leg], center = true); }
for (s = [-1, 1], i = [0 : n]) piece("arm", "wood", "#c99a62") difference() { translate([s*xa - 9, y(i) - 39, z(i) - pipe/2 - 36]) cube([18, D/2 - y(i) + 39, 44]); translate([s*xa, y(i), z(i)]) rotate([0, 90, 0]) cylinder(d = pipe, h = 60, center = true); }
piece("crossbar", "wood", "#d8ac74") translate([0, D/2 - leg/2, H - 45]) cube([2*xf - leg, 18, 70], center = true);
for (i = [0 : n]) { piece("pipe", "PVC pipe", "#f7f5ef") difference() { translate([0, y(i), z(i)]) rotate([0, 90, 0]) cylinder(d = pipe, h = length, center = true); translate([0, y(i), z(i)]) rotate([0, 90, 0]) cylinder(d = pipe - 4, h = length + 6, center = true); for (k = [0 : plants - 1]) translate([x(k), y(i), z(i)]) cylinder(d = 38, h = pipe); }
  for (s = [-1, 1]) piece("end cap", "bought", "#e4e7e8") translate([s*(length/2 + 2), y(i), z(i)]) rotate([0, s*90, 0]) { cylinder(d = pipe + 6, h = 4); translate([0, 0, -20]) difference() { cylinder(d = pipe + 6, h = 21); translate([0, 0, -1]) cylinder(d = pipe, h = 21); } }
  for (k = [0 : plants - 1]) translate([x(k), y(i), z(i)]) { piece("net cup", "printed plastic", "#2b2e33") difference() { union() { translate([0, 0, -8]) cylinder(d1 = 26, d2 = 37.6, h = pipe/2 + 8); translate([0, 0, pipe/2]) cylinder(d = 46, h = 3); } translate([0, 0, -6]) cylinder(d1 = 22, d2 = 34, h = pipe/2 + 12); }
    piece("lettuce", "plants", (i + k) % 2 == 0 ? "#86cc4f" : "#4f9a3f") { translate([0, 0, -5]) cylinder(d1 = 20, d2 = 30, h = pipe/2 + 6); for (a = [0 : 60 : 300]) rotate(a + k*20) translate([6, 0, pipe/2]) rotate([0, a % 120 == 0 ? -62 : -28, 0]) translate([30, 0, 0]) scale([1, 0.7, 0.12]) sphere(d = 66); } } }
for (i = [0 : n]) piece("drain hose", "rubber", "#3fa7d6") { s = i % 2 == 0 ? 1 : -1; if (i > 0) hose([[s*e, y(i), z(i) - pipe/2 + 1], [s*e, y(i) - 8, z(i) - 90], [s*e, y(i - 1) + 8, z(i - 1) + 84], [s*e, y(i - 1), z(i - 1) + pipe/2 - 1]]); else hose([[e, y(0), z(0) - pipe/2 + 1], [e, y(0), tank + 44], [tw/2 - 40, ty, tank + 34], [tw/2 - 40, ty, tank - 30]]); }
s = n % 2 == 0 ? -1 : 1; piece("water hose", "rubber", "#3fa7d6") hose([[-tw*0.25, ty, 36], [-tw*0.25, ty, tank + 40], [s*length*0.26, D/2 - 55, z(0) - 10], [s*e, D/2 - 55, z(n) - rise*0.6], [s*e, D/2 - 55, z(n) + 40], [s*e, y(n), z(n) + 56], [s*e, y(n), z(n) + pipe/2 - 1]]);
piece("water tank", "bought", "#2f6fa8") difference() { translate([0, ty, tank/2]) cube([tw, td, tank], center = true); translate([0, ty, tank/2 + 4]) cube([tw - 8, td - 8, tank], center = true); }
piece("water", "water", "#4aa3d8") translate([0, ty, 4 + tank*0.35]) cube([tw - 8, td - 8, tank*0.7], center = true);
piece("pump", "bought", "#26282c") translate([-tw*0.25, ty, 19]) cube([45, 24, 30], center = true);
piece("tank lid", "bought", "#24557f") difference() { translate([0, ty, tank + 4]) cube([tw + 12, td + 12, 8], center = true); for (v = [-tw*0.25, tw/2 - 40]) translate([v, ty, tank]) cylinder(d = 15, h = 40, center = true); }
translate([0, ty - 60, tank + 8]) { piece("control box", "printed plastic", "#ffc53d") difference() { translate([-55, -36, 0]) cube([110, 72, 44]); translate([-52.6, -33.6, -1]) cube([105.2, 67.2, 42.6]); translate([-16, -36, 24]) cube([42, 12, 18], center = true); }
  piece("display", "bought", "#1d4a68") translate([-16, -31.6, 24]) cube([46, 4, 22], center = true); piece("button", "bought", "#ff5a3d") translate([32, -36, 24]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 12, h = 12); cylinder(d = 16, h = 1.4); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-20, 8, 4]) cube([51, 21, 8], center = true); piece("relay", "bought", "#2f6fd0") translate([28, 8, 8]) cube([20, 28, 16], center = true); piece("USB socket", "bought", "#8a8d90") translate([0, 33, 6]) cube([9, 9, 6], center = true); }
