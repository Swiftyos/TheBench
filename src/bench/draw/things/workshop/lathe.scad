// Lathe
// also: wood lathe, turning lathe, woodturning lathe, mini lathe
// It spins a piece of wood so that you can shape it with a long chisel: table legs, bowls, candlesticks. The right-hand end slides to fit the length.
place("desk");
length = 950;     // how long it is
work = 430;       // how long the work can be
round = 62;       // how thick the work is
centre = 210;     // how high the middle of the work is
rail = 90;        // how high the rails are
board = 44;       // how thick the wood is
gap = 44; foot = 24; zr = foot + rail; hx = -length/2 + 60; hw = 170; w0 = hx + hw + 46; w1 = w0 + work; oak = "#a9713b"; pale = "#dcb277"; teal = "#2f6f7f"; steel = "#c3c8cd"; dark = "#26292d"; red = "#cf3a2b"; r = round/2;
module block(x, y, z) cube([x, y, z], center = true);
module along(x) translate([x, 0, centre]) rotate([0, 90, 0]) children();
for (y = [-1, 1]) piece("rail", "hardwood", oak) translate([0, y*(gap + board)/2, foot + rail/2]) { block(length, board, rail); fillet(4, "top"); }
for (x = [-1, 1]) piece("foot", "hardwood", "#7a4a26") translate([x*(length/2 - 90), 0, foot/2]) { block(80, 300, foot); fillet(10, "upright"); }
piece("headstock", "hardwood", teal) translate([hx + hw/2, 0, zr]) { translate([0, 0, (centre + 60 - zr)/2]) block(hw, 130, centre + 60 - zr); fillet(26, "top front"); fillet(26, "top back"); hole(26, [0, centre - zr], from = "left"); }
piece("motor", "bought", dark) translate([hx + 26, 158, zr - 14]) rotate([0, 90, 0]) { cylinder(d = 120, h = 190); translate([0, 0, 190]) cylinder(d = 90, h = 14); translate([0, 0, -30]) cylinder(d = 14, h = 32); }
piece("motor shelf", "plywood", pale) translate([hx + 110, 65 + 82, zr - 14 - 60 - 6]) difference() { block(230, 210, 12); }
piece("belt guard", "printed plastic", red) translate([hx, 0, 0]) rotate([90, 0, -90]) linear_extrude(42) hull() { translate([0, centre]) circle(d = 110); translate([-158, zr - 14]) circle(d = 80); }
piece("tape stripe", "bought", "#f2c230") translate([hx - 42.8, 0, centre]) rotate([0, 90, 0]) difference() { cylinder(d = 70, h = 0.9); translate([0, 0, -1]) cylinder(d = 56, h = 9); }
turns([0, 0, centre], [1, 0, 0]) {
  piece("spindle", "steel", steel) along(hx + 6) { cylinder(d = 25, h = hw + 18); translate([0, 0, hw - 5]) cylinder(d = 44, h = 22, $fn = 6); translate([0, 0, hw + 16]) cylinder(d1 = 30, d2 = 16, h = 26); }
  piece("wood being turned", "wood", "#e8c88f") along(w0) rotate_extrude() polygon(concat([[0, -4], [r, 0], [r, work*0.13], [r*0.72, work*0.15]], [for (a = [-80 : 20 : 80]) [r*0.68 + 0.3*r*cos(a), work*0.19 + work*0.035*sin(a)]], [[r*0.55, work*0.24]], [for (t = [0 : 0.1 : 1.01]) [r*(0.5 + 0.42*sin(180*t)*(1 - 0.35*t)), work*(0.26 + 0.44*t)]], [for (a = [-80 : 20 : 80]) [r*0.6 + 0.3*r*cos(a), work*0.75 + work*0.03*sin(a)]], [[r*0.72, work*0.8], [r, work*0.83], [r, work], [0, work]]));
}
slides([1, 0, 0], by = min(110, length/2 - w1 - 100)) {
  piece("tailstock", "hardwood", teal) translate([w1 + 74, 0, zr]) { translate([0, 0, (centre + 50 - zr)/2]) block(100, 130, centre + 50 - zr); fillet(26, "top front"); fillet(26, "top back"); }
  piece("tailstock tongue", "hardwood", oak) translate([w1 + 74, 0, zr - 34]) block(96, gap - 1, 68);
  piece("clamp knob", "bought", red) translate([w1 + 74, 0, zr - 68]) { translate([0, 0, -36]) cylinder(d = 56, h = 24, $fn = 6); translate([0, 0, -14]) cylinder(d = 14, h = 15); }
  piece("live centre", "steel", steel) along(w1) { cylinder(d1 = 3, d2 = 24, h = 20); translate([0, 0, 19]) cylinder(d = 24, h = 116); }
  piece("hand wheel", "bought", dark) along(w1 + 128) { cylinder(d = 100, h = 14); translate([-36, 0, 14]) cylinder(d1 = 12, d2 = 18, h = 34); }
}
slides([1, 0, 0], by = 50) translate([w0 + work*0.46, 0, zr]) {
  piece("rest foot", "steel", "#8d9298") { translate([0, -62, 6]) linear_extrude(12, center = true) hull() { translate([0, 62]) circle(d = 44); translate([0, -r - 14]) circle(d = 54); } translate([0, -76 - r, 0]) cylinder(d = 40, h = centre - zr - 40); }
  piece("tool rest", "steel", steel) { translate([0, -76 - r, 20]) cylinder(d = 20, h = centre - zr - 24); translate([0, -r - 70, centre - zr - 6]) rotate([90, 0, 90]) linear_extrude(230, center = true) polygon([[-14, -10], [2, -10], [44, 6], [44, 13], [38, 13]]); }
}
piece("speed knob", "bought", red) translate([hx + hw*0.7, -65, centre - 20]) rotate([90, 0, 0]) { cylinder(d = 34, h = 8); cylinder(d = 26, h = 20, $fn = 10); }
piece("switch", "bought", dark) translate([hx + hw*0.3, -70, centre - 20]) block(36, 10, 56);
