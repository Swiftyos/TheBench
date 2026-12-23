// Weather station
// also: outdoor weather station, wind and rain station, weather mast, home weather station
// Cups and a vane at the top feel the wind, a funnel catches the rain, and a stack of white plates shades the sensor for warmth and damp. The solar panel keeps the battery full.
place("outside");
height = 820;     // how high the pole is
arm = 380;        // how long the cross arm is
cup = 56;         // how big the wind cups are
plates = 6;       // how many plates shade the sensor
reach = 290;      // how far the legs reach out
pole = 30; top = height + 10; xa = -arm/2 + 18; xb = arm/2 - 18; collar = height*0.36; r0 = pole/2 + 10; lean = atan((reach - r0)/(collar + 16));
module tube(d, h, t) difference() { cylinder(d = d, h = h); translate([0, 0, -1]) cylinder(d = d - 2*t, h = h + 2); }
piece("pole", "aluminium", "#c3c8cc") tube(pole, height, 2);
piece("collar", "printed plastic", "#2b3a55") translate([0, 0, collar]) difference() { cylinder(d = pole + 30, h = 42); translate([0, 0, -1]) cylinder(d = pole, h = 44); }
for (a = [30 : 120 : 270]) { piece("leg", "aluminium", "#c3c8cc") rotate(a) translate([r0, 0, collar + 24]) rotate([0, 180 - lean, 0]) tube(16, (collar + 16)/cos(lean), 1.5); piece("foot", "rubber", "#2b2e33") rotate(a) translate([reach, 0, 0]) cylinder(d1 = 34, d2 = 24, h = 18); }
piece("cross arm", "aluminium", "#c3c8cc") translate([0, 0, top]) difference() { cube([arm, 20, 20], center = true); cube([arm + 2, 16, 16], center = true); }
piece("wind speed sensor", "bought", "#2b2e33") translate([xa, 0, top + 10]) cylinder(d = 36, h = 26);
turns([xa, 0, 0], [0, 0, 1]) piece("wind cups", "printed plastic", "#e4572e") translate([xa, 0, top + 32]) { cylinder(d = 10, h = 26); translate([0, 0, 14]) cylinder(d1 = 28, d2 = 18, h = 20);
  for (a = [20 : 120 : 260]) rotate(a) { translate([0, -3, 19]) cube([cup, 6, 6]); translate([cup*1.4, 0, 22]) difference() { sphere(d = cup); sphere(d = cup - 4); translate([-cup, 1, -cup]) cube(cup*2); } } }
piece("wind direction sensor", "bought", "#2b2e33") translate([xb, 0, top + 10]) cylinder(d = 36, h = 26);
turns([xb, 0, 0], [0, 0, 1]) piece("wind vane", "printed plastic", "#f7f5ef") translate([xb, 0, top + 32]) { cylinder(d = 10, h = 26); translate([0, 0, 18]) rotate(150) { translate([-90, 0, 0]) rotate([0, 90, 0]) cylinder(d = 9, h = 170); translate([80, 0, 0]) rotate([0, 90, 0]) cylinder(d1 = 24, d2 = 2, h = 34); translate([0, 1.5, 0]) rotate([90, 0, 0]) linear_extrude(3) polygon([[-46, 0], [-70, 42], [-112, 42], [-96, 0], [-112, -42], [-70, -42]]); } }
translate([-pole/2 - 62, 0, top - 10]) { piece("hanger", "printed plastic", "#2b3a55") translate([0, 0, -24]) cylinder(d = 24, h = 24);
  for (i = [0 : plates - 1]) piece("shade plate", "printed plastic", "#f7f5ef") translate([0, 0, -33 - i*14]) difference() { cylinder(d1 = 104, d2 = 84, h = 9); translate([0, 0, -3]) cylinder(d1 = 104, d2 = 84, h = 9); if (i > 0) cylinder(d = 40, h = 40, center = true); }
  for (a = [0 : 120 : 240]) piece("rod", "aluminium", "#c3c8cc") rotate(a) translate([32, 0, -38 - (plates - 1)*14]) cylinder(d = 5, h = 10 + (plates - 1)*14);
  piece("temperature sensor", "bought", "#e9e6df") translate([0, 0, -60]) cylinder(d = 14, h = 30); }
piece("rain arm", "aluminium", "#c3c8cc") translate([pole/2 - 1, -10, height*0.62]) cube([43, 20, 5]);
piece("rain gauge", "printed plastic", "#f7f5ef") translate([pole/2 + 66, 0, height*0.62 + 5]) difference() { cylinder(d = 96, h = 104); translate([0, 0, 70]) cylinder(d1 = 14, d2 = 91, h = 35); translate([0, 0, 4]) cylinder(d = 90, h = 56); translate([0, 0, 50]) cylinder(d = 9, h = 60); }
piece("rain sensor", "bought", "#2b2e33") translate([pole/2 + 72, 0, height*0.62 + 24]) cube([50, 40, 30], center = true);
translate([0, -pole/2 - 40, height*0.5]) {
  piece("pole clamp", "bought", "#2b3a55") translate([0, 38, 65]) difference() { cube([54, 24, 80], center = true); translate([0, 17, 0]) cylinder(d = pole, h = 90, center = true); }
  piece("box", "printed plastic", "#dfe5e8") difference() { translate([-52, -34, 0]) cube([104, 60, 130]); translate([-49, -40, 3]) cube([98, 63, 124]); }
  piece("door", "printed plastic", "#dfe5e8") translate([-52, -37, 0]) cube([104, 3, 130]);
  piece("microcontroller board", "bought", "#1f6f4a") translate([-24, 19, 66]) cube([21, 8, 51], center = true);
  piece("battery pack", "bought", "#3d6fb5") translate([20, 13, 66]) cube([40, 20, 68], center = true);
  piece("wedge", "printed plastic", "#2b3a55") translate([0, 0, 130]) rotate([90, 0, 90]) linear_extrude(60, center = true) polygon([[-34, 0], [26, 0], [26, 50]]);
  piece("solar panel", "bought", "#1d3557") translate([0, -34, 130]) rotate([39.8, 0, 0]) translate([0, 36, 1.5]) cube([130, 96, 3], center = true); }
