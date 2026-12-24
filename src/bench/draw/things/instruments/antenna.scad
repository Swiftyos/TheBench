// Antenna
// also: aerial, TV antenna, radio antenna, directional antenna, yagi antenna
// Each metal rod is cut to fit the radio waves it's meant to catch. Point the short end at the transmitter, and run the cable to your radio or TV.
place("desk");
length = 620;     // how long the boom is
rods = 6;         // how many rods there are in front
longest = 480;    // how long the longest rod is
shorter = 0.72;   // how much shorter the front rod is
pole = 420;       // how high the pole is
base = 300;       // how wide the foot is
boom = 25; zb = 27 + pole; B = max(base, pole*0.56); n = rods + 1; step = (length - 60)/n; yf = -length/2; lead = longest*0.96;
module rod(y, l) translate([0, y, zb]) rotate([0, 90, 0]) cylinder(d = 8, h = l, center = true);
piece("foot", "wood", "#2f8f8b") translate([0, 0, 13.5]) cube([B, 70, 27], center = true);
for (s = [-1, 1]) piece("foot", "wood", "#2f8f8b") translate([0, s*(B/4 + 17.5), 13.5]) cube([70, B/2 - 35, 27], center = true);
piece("pole", "aluminium", "#c3c8cc") translate([0, 0, 4]) difference() { cylinder(d = 25, h = zb - boom/2 - 4); translate([0, 0, -1]) cylinder(d = 22, h = zb); }
piece("pole collar", "bought", "#ff7a3d") translate([0, 0, 27]) difference() { cylinder(d1 = 58, d2 = 38, h = 22); translate([0, 0, -1]) cylinder(d = 25, h = 40); }
piece("boom clamp", "bought", "#26282c") translate([0, 0, zb]) difference() { translate([0, 0, -12]) cube([44, 60, 50], center = true); cube([boom, 90, boom], center = true); translate([0, 0, -60]) cylinder(d = 25, h = 60 - boom/2); }
piece("boom", "aluminium", "#dfe3e6") translate([0, 0, zb]) difference() { cube([boom, length, boom], center = true); cube([boom - 4, length + 2, boom - 4], center = true); }
for (s = [-1, 1]) piece("end cap", "bought", "#ff7a3d") translate([0, s*(length/2 + 2), zb]) cube([boom, 4, boom], center = true);
for (i = [0 : rods - 1]) piece("front rod", "aluminium", "#ff7a3d") rod(yf + 24 + i*step*(n - 1)/max(rods, 1), longest*(shorter + (0.93 - shorter)*i/max(rods - 1, 1)));
piece("back rod", "aluminium", "#2b3a55") rod(length/2 - 20, longest);
piece("wire box", "printed plastic", "#26282c") translate([0, length/2 - 20 - step, zb]) difference() { translate([0, 0, boom/2 + 17]) cube([62, 44, 34], center = true); translate([0, 0, boom/2 + 14.6]) cube([57, 39, 34], center = true); }
piece("receiving loop", "aluminium", "#c3c8cc") translate([0, length/2 - 20 - step, zb + boom/2 + 17]) rotate([90, 0, 0]) difference() { hull() for (s = [-1, 1]) translate([s*(lead/2 - 17), 8, 0]) cylinder(d = 44, h = 8, center = true); hull() for (s = [-1, 1]) translate([s*(lead/2 - 17), 8, 0]) cylinder(d = 28, h = 20, center = true); translate([0, -14, 0]) cube([14, 12, 30], center = true); }
piece("cable", "bought", "#26282c") { l = [[0, length/2 - 20 - step + 20, zb + boom/2 + 8], [0, length/2 - 20 - step + 34, zb + boom/2 + 6], [boom/2 + 5, length/2 - 24 - step + 30, zb - 8], [boom/2 + 7, 52, zb - 60], [18, 22, zb*0.6], [18, 16, 60], [32, 60, 31], [70, B*0.3, 5], [150, B*0.42, 4], [180, B*0.7, 4]]; for (i = [0 : 8]) hull() { translate(l[i]) sphere(d = 7, $fn = 10); translate(l[i + 1]) sphere(d = 7, $fn = 10); } }
piece("antenna plug", "bought", "#ffc53d") translate([180, B*0.7, 6]) rotate([-90, 0, -20]) { cylinder(d = 13, h = 24); translate([0, 0, 24]) cylinder(d = 8, h = 12); }
