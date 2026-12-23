// Soldering station
// also: solder station, soldering iron controller, hot iron station, temperature-controlled soldering iron
// The knob sets how hot the tip gets, and the display shows it. The hot iron rests in the wire coil, and the brass wool cleans its tip.
place("desk");
width = 132;      // how wide the box is
height = 96;      // how high the box is
depth = 140;      // how deep the box is
stand = 118;      // how wide the stand is
wall = 2.4;       // how thick the walls are
corner = 10;      // how round the corners are
w = max(width, 118); h = max(height, 90); d = max(depth, 120); f = -d/2; foot = 6; pt = 3.2; zm = foot + h/2; xb = 74; xs = xb - w/2 - 14 - stand/2; tilt = 52; ps = [xs + 6, 34, 84];
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
module iron() translate(ps) rotate([90 - tilt, 0, 0]) children();
translate([xb, 0, 0]) { piece("case", "printed plastic", "#2b3a55") difference() { translate([0, 0, foot]) block(w, h, d, corner); translate([0, wall, foot + wall]) block(w - 2*wall, h - 2*wall, d, corner - 2); front(0, zm + 18) cube([78, 34, 20], center = true); for (i = [-3 : 3]) translate([i*12, 14, foot + h]) cube([5, d*0.5, 20], center = true); }
  piece("back", "printed plastic", "#26282c") translate([0, d/2 - pt/2, foot + wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, pt, corner - 2.2);
  piece("digit display", "bought", "#1b1c20") front(0, zm + 18) translate([0, 0, -4]) cube([77.6, 33.6, 8], center = true);
  piece("lit digits", "bought", "#ff5a36") front(0, zm + 8) linear_extrude(1) text("350", size = 20, halign = "center");
  piece("knob", "bought", "#ff7a3d") front(26, zm - 22) { translate([0, 0, -10]) cylinder(d = 7, h = 11); translate([0, 0, -wall - 13]) cylinder(d = 17, h = 13); difference() { cylinder(d = 34, h = 16, $fn = 40); rotate(-40) translate([0, 11, 16]) cube([3, 12, 4], center = true); } }
  piece("iron socket", "bought", "#c3c8cc") front(-36, zm - 24) { translate([0, 0, -12]) cylinder(d = 14, h = 13); cylinder(d = 21, h = 4); }
  piece("power switch", "bought", "#e4372e") front(-6, zm - 24) { translate([0, 0, -7]) cube([11, 17, 15], center = true); translate([0, 0, 1]) cube([15, 21, 3], center = true); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-24, 14, foot + wall + 7]) cube([54, 70, 14], center = true);
  piece("driver board", "bought", "#1f6f4a") translate([32, 14, foot + wall + 12]) cube([44, 60, 24], center = true);
  piece("power socket", "bought", "#26282c") translate([w*0.26, d/2 - 7, foot + 26]) cube([14, 18, 14], center = true);
  for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 20), y*(d/2 - 20), 0]) cylinder(d1 = 14, d2 = 18, h = foot); }
piece("stand base", "steel", "#26282c") translate([xs, -4, 0]) linear_extrude(3) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(stand/2 - 10), y*62]) circle(r = 10);
piece("wool cup", "bought", "#c3c8cc") translate([xs, -38, 3]) difference() { cylinder(d1 = 54, d2 = 62, h = 34, $fn = 40); translate([0, 0, 3]) cylinder(d1 = 50, d2 = 58, h = 40, $fn = 40); }
piece("brass wool", "bought", "#e0b04a") translate([xs, -38, 6]) { cylinder(d1 = 50, d2 = 55, h = 22, $fn = 24); for (i = [0 : 13]) rotate(i*137) translate([3 + i*1.3, 0, 22]) sphere(d = 13, $fn = 8); }
piece("coil post", "bought", "#8a8d90") hull() { translate([ps[0], 52, 3]) cylinder(d = 10, h = 1); translate([ps[0], 44, 76]) sphere(d = 10); }
piece("wire coil", "bought", "#c3c8cc") { iron() { for (k = [0 : 55]) hull() { rotate(k*45) translate([14 + 4*k/55, 0, -44 + k*1.5]) sphere(d = 3.4, $fn = 6); rotate((k + 1)*45) translate([14 + 4*(k + 1)/55, 0, -44 + (k + 1)*1.5]) sphere(d = 3.4, $fn = 6); } translate([0, 0, 34]) difference() { cylinder(d = 44, h = 7); translate([0, 0, -1]) cylinder(d = 27, h = 9); } } hull() { translate([ps[0], 44, 76]) sphere(d = 8); iron() translate([0, 16, -8]) sphere(d = 6); } }
q = [ps[0], ps[1] - 158*sin(90 - tilt), ps[2] + 158*cos(90 - tilt)]; l = [q, q + [6, -16, 14], q + [34, -30, -10], [xs + 52, -d/2 - 46, 96], [xb - 58, f - 40, 34], [xb - 40, f - 28, zm - 24], [xb - 36, f - 2, zm - 24]];
piece("iron cable", "bought", "#26282c") for (i = [0 : 5]) hull() { translate(l[i]) sphere(d = 7, $fn = 10); translate(l[i + 1]) sphere(d = 7, $fn = 10); }
piece("soldering iron", "bought", "#ff7a3d") iron() { translate([0, 0, 41]) { cylinder(d = 27, h = 4); translate([0, 0, 4]) cylinder(d1 = 23, d2 = 19, h = 34); translate([0, 0, 38]) cylinder(d1 = 19, d2 = 25, h = 72); translate([0, 0, 110]) sphere(d = 25); } translate([0, 0, -26]) cylinder(d = 9, h = 68); translate([0, 0, -44]) cylinder(d1 = 2, d2 = 7, h = 19); }
