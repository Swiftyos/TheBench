// Bike light
// also: bicycle light, bike lamp, cycle light, handlebar light, rear bike light
// A bright light that straps to the handlebar. You charge it from a computer, and it can shine steadily or flash.
place("body");
length = 88;      // how long it is
width = 46;       // how wide it is
height = 36;      // how high it is
bar = 32;         // how thick the handlebar is
wall = 2.4;       // how thick the walls are
corner = 12;      // how round the corners are
L = max(length, 78); w = max(width, 42); h = max(height, 33); c = min(corner, h/2 - 2); f = -L/2; zb = -bar/2 - 7; n = 40;
module pill(o, l) rotate([90, 0, 0]) linear_extrude(l, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c + o, $fn = 32);
module front(x, z, y = 0) translate([x, f + y, z]) rotate([90, 0, 0]) children();
translate([0, 0, bar + 14 + h/2]) {
  piece("body", "printed plastic", "#26282c") difference() { translate([0, 5, 0]) pill(0, L - 10); translate([0, 5, 0]) pill(-wall, L - 10 - 2*wall); front(0, 0, 10) cylinder(d = h - 7, h = 30, center = true, $fn = n); for (i = [0 : 3]) translate([0, 10 + i*8, h/2]) cube([w*0.5, 3, 2], center = true); }
  piece("front ring", "printed plastic", "#ff7a3d") difference() { translate([0, f + 5, 0]) pill(0, 10); front(0, 0) cylinder(d = h - 7, h = 30, center = true, $fn = n); }
  piece("reflector", "bought", "#eef0f2") front(0, 0, 4) difference() { translate([0, 0, -20]) cylinder(d = h - 7.4, h = 20, $fn = n); translate([0, 0, -18]) cylinder(d1 = 9, d2 = h - 10, h = 18.1, $fn = n); }
  piece("LED", "bought", "#fff6c0") front(0, 0, 22) { cylinder(d = 8, h = 5); translate([0, 0, 5]) sphere(d = 8); }
  piece("front glass", "clear plastic", "#eef6fa") front(0, 0, 4) cylinder(d = h - 7.4, h = 3, $fn = n);
  piece("button", "bought", "#ff7a3d") translate([0, -L*0.1, h/2]) { translate([0, 0, -7]) cylinder(d = 11, h = 8); cylinder(d = 17, h = 2.4); }
  for (i = [0 : 2]) piece("LED", "bought", i < 2 ? "#5ef07a" : "#5a6b5e") translate([(i - 1)*8, -L*0.1 - 16, h/2]) { translate([0, 0, -6]) cylinder(d = 4, h = 6); sphere(d = 4); }
  piece("battery", "bought", "#3d6fb5") translate([0, L*0.16, -h/2 + wall + 9.2]) rotate([90, 0, 0]) cylinder(d = 18.4, h = min(L*0.5, 50), center = true);
  piece("control board", "bought", "#1f6f4a") translate([0, L*0.16, h/2 - wall - 2]) cube([w*0.6, 40, 4], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([0, L/2 - 5, 0]) cube([9, 10, 4], center = true);
  translate([0, 0, -h/2]) {
    piece("saddle", "rubber", "#26282c") difference() { translate([0, 0, -7]) cube([26, 34, 14], center = true); translate([0, 0, zb]) rotate([0, 90, 0]) cylinder(d = bar, h = 60, center = true, $fn = n); }
    piece("strap", "rubber", "#ff7a3d") difference() { hull() { translate([0, 0, zb]) rotate([0, 90, 0]) cylinder(d = bar + 6, h = 18, center = true, $fn = n); translate([0, 0, -3]) cube([18, 42, 4], center = true); } hull() { translate([0, 0, zb]) rotate([0, 90, 0]) cylinder(d = bar, h = 40, center = true, $fn = n); translate([0, 0, -3]) cube([40, 34, 6], center = true); } }
    piece("handlebar", "bought", "#b9bec5") translate([0, 0, zb]) rotate([0, 90, 0]) difference() { cylinder(d = bar, h = 190, center = true, $fn = n); cylinder(d = bar - 4, h = 200, center = true, $fn = n); } } }
