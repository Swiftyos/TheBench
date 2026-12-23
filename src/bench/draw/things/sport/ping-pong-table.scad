// Ping pong table
// also: table tennis table, garden table tennis, ping-pong table
// Four sheets of plywood on two frames, with a net across the middle. Each half stands on its own legs, so it goes through a door.
place("floor");
length = 2740;    // how long the table is
width = 1524;     // how wide the table is
height = 760;     // how high the table is
net = 152;        // how high the net is
ply = 24;         // how thick the top is
leg = 69;         // how thick the legs are
inset = 260;      // how far in the legs stand
holds(60, "somebody leaning on it", "top sheet");
q = length/4; v = width/4; under = height - ply; ap = 95; c = "#1f6f63"; ax = length/2 - 60; ay = width/2 - inset; white = "#f7f7f2";
for (x = [-1, 1]) { for (y = [-1, 1]) piece("top sheet", "plywood", c) translate([x*q, y*v, under + ply/2]) cube([2*q, 2*v, ply], center = true);
  for (y = [-1, 1]) { piece("long rail", "wood", "#c79a63") translate([x*(q + 10), y*(ay + leg/2 + 13.5), under - ap/2]) cube([ax - 20, 27, ap], center = true);
    for (k = [0, 1]) piece("leg", "wood", "#c79a63") translate([x*(k ? ax - 150 : 170), y*ay, under/2]) cube([leg, leg, under], center = true);
    piece("edge line", "paper", white) translate([x*q, y*(width/2 - 10), height + 0.5]) cube([2*q - 1, 20, 1], center = true); }
  for (k = [0, 1]) { piece("cross rail", "wood", "#c79a63") translate([x*(k ? ax - 150 + leg/2 + 13.5 : 170 - leg/2 - 13.5), 0, under - ap/2]) cube([27, 2*ay + leg, ap], center = true);
    piece("low bar", "wood", "#8a5a34") translate([x*(k ? ax - 150 : 170), 0, 180]) cube([27, 2*ay - leg, 69], center = true); }
  piece("middle line", "paper", white) translate([x*q, 0, height + 0.5]) cube([2*q - 62, 3, 1], center = true);
  piece("end line", "paper", white) translate([x*(length/2 - 10), 0, height + 0.5]) cube([20, width - 42, 1], center = true); }
for (y = [-1, 1]) piece("net clamp", "bought", "#2b2d30") translate([0, y*(width/2), 0]) { translate([0, y*70, height - 40]) cylinder(d = 14, h = net + 44); translate([0, y*40, height + 4]) cube([40, 80, 8], center = true); translate([0, y*3, height - 20]) translate([0, y*8, 0]) cube([40, 14, 48], center = true); translate([0, y*-15, height - ply - 6]) cube([40, 50, 8], center = true); }
piece("net", "cloth", "#3a5f6f") translate([0, 0, height + 9]) rotate([90, 0, 90]) linear_extrude(2, center = true) difference() { translate([-width/2 - 64, 0]) square([width + 128, net - 12]); for (i = [-12 : 12], z = [0 : 3]) translate([i*(width + 60)/25, 24 + z*28]) square([(width + 60)/25 - 14, 14], center = true); }
piece("net tape", "cloth", white) translate([0, 0, height + net - 9]) cube([6, width + 128, 14], center = true);
for (s = [-1, 1]) { piece("loose bat", "plywood", s < 0 ? "#d9412f" : "#2b2d30") translate([s*q*1.3, s*180, height + 1]) rotate(s*35) linear_extrude(12) { scale([1, 1.04]) circle(d = 155); translate([-14, -175]) square([28, 110]); } }
