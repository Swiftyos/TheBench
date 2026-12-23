// Probe thermometer
// also: thermometer with a probe, barbecue thermometer, meat thermometer, pool thermometer, fridge monitor, freezer alarm, fermentation monitor
// The metal probe goes into whatever you want to measure, and the box stays outside and shows how hot it is. It beeps when it gets too hot or too cold.
place("desk");
width = 86;       // how wide the box is
height = 96;      // how high the box is
depth = 30;       // how deep the box is
wall = 2.4;       // how thick the walls are
corner = 12;      // how round the corners are
probe = 110;      // how long the probe is
cable = 150;      // how far the cable reaches
w = max(width, 74); h = max(height, 88); d = max(depth, 27); f = -d/2; lean = 12; xs = -w/2 - 22;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
translate([0, 0, d/2*sin(lean)]) rotate([-lean, 0, 0]) {
  piece("case", "printed plastic", "#ff7a3d") difference() { block(w, h, d, corner); translate([0, wall, wall]) block(w - 2*wall, h - 2*wall, d, corner - 2); front(0, h*0.64) cube([w - 24, 38, 20], center = true); }
  piece("back", "printed plastic", "#2b3a55") translate([0, d/2 - 1.6, wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, 3.2, corner - 2.2);
  piece("display", "bought", "#dbe8cf") front(0, h*0.64) difference() { translate([0, 0, -4]) cube([w - 24.4, 37.6, 7], center = true); translate([0, -11, -1.8]) linear_extrude(4) text("68", size = 24, halign = "center"); }
  for (i = [-1 : 1]) piece("button", "bought", i ? "#f5f2ea" : "#2b3a55") front(i*20, h*0.24) { translate([0, 0, -9]) cylinder(d = 9, h = 10); cylinder(d = 14, h = 3); }
  piece("LED", "bought", "#7be07b") front(w/2 - 13, h - 11) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
  piece("battery box", "bought", "#26282c") translate([0, d/2 - 3.2 - 8, h*0.3]) cube([58, 16, 31], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - 3.2 - 4, h*0.7]) cube([51, 8, 21], center = true);
  piece("buzzer", "bought", "#33373d") translate([w/2 - wall - 7, d/2 - 3.2 - 9, h*0.52]) rotate([-90, 0, 0]) cylinder(d = 12, h = 9);
  piece("probe socket", "bought", "#c3c8cc") translate([-w/2, 0, h*0.3]) rotate([0, -90, 0]) { translate([0, 0, -8]) cylinder(d = 8, h = 9); cylinder(d = 13, h = 5); }
}
piece("folding leg", "steel", "#8a8d90") translate([0, d/2*cos(lean) + 0.2, 0]) rotate([90, 0, 90]) linear_extrude(26, center = true) polygon([[h*0.6*sin(lean), h*0.6*cos(lean)], [h*0.6*sin(lean) + 2.2, h*0.6*cos(lean)], [34, 0], [31.8, 0]]);
zp = h*0.3*cos(lean) + d/2*sin(lean); yp = h*0.3*sin(lean); l = [[-w/2 - 5, yp, zp], [-w/2 - 16, yp - 2, zp - 2], [-w/2 - 24, yp - 6, zp*0.5], [xs - 6, yp - 16, 2.6], [xs - cable*0.22, yp - 40, 2.6], [xs - cable*0.3, yp - 74, 2.6], [xs - cable*0.12, f - 74, 2.6], [xs + 8, f - 62, 4]];
piece("cable", "bought", "#26282c") for (i = [0 : 6]) hull() { translate(l[i]) sphere(d = 5, $fn = 12); translate(l[i + 1]) sphere(d = 5, $fn = 12); }
piece("temperature sensor", "bought", "#c3c8cc") translate([xs + 8, f - 62, 6]) rotate([0, 90, 0]) { difference() { cylinder(d = 12, h = 22); for (i = [0 : 3]) translate([0, 0, 4 + i*4]) difference() { cylinder(d = 15, h = 1.6); cylinder(d = 10, h = 9, center = true); } } translate([0, 0, 22]) cylinder(d = 5, h = probe - 8); translate([0, 0, 22 + probe - 8]) cylinder(d1 = 5, d2 = 0.6, h = 9); }
