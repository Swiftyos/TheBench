// RFID lock
// also: card lock, key card lock, electronic door lock, contactless lock, tag lock
// Hold the card to the picture of the waves. If it knows the card, the light turns green and a small motor pulls the bolt back.
place("wall");
width = 104;      // how wide the box is
height = 176;     // how high the box is
depth = 46;       // how deep the box is
wall = 2.4;       // how thick the walls are
bolt = 18;        // how thick the bolt is
corner = 14;      // how round the corners are
w = max(width, 94); h = max(height, 164); d = max(depth, 42); f = -d; zb = h*0.36; zr = h*0.72; wb = min(bolt, 24);
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d) hull() for (x = [-1, 1], y = [c, h - c]) translate([x*(w/2 - c), y]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#2b3a55") difference() { block(w, h, d, corner); translate([0, 1, wall]) block(w - 2*wall, h - 2*wall, d - wall + 1, corner - 2); translate([w/2, -13, zb]) cube([20, wb, wb], center = true); }
piece("back plate", "printed plastic", "#26282c") translate([0, 0, wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, 2.4, corner - 2.2);
piece("touch plate", "printed plastic", "#f5f2ea") front(0, zr) linear_extrude(2) difference() { hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - 20), y*(h*0.2 - 10)]) circle(r = 10, $fn = 32); translate([-w*0.2, 0]) { circle(d = 10); for (r = [16, 27, 38]) intersection() { difference() { circle(r = r + 2.6, $fn = 48); circle(r = r - 2.6, $fn = 48); } polygon([[0, 0], [80, 62], [80, -62]]); } } }
piece("LED", "bought", "#5ef07a") front(w/2 - 16, h - 16) { translate([0, 0, -8]) cylinder(d = 7, h = 8); sphere(d = 7); }
piece("LED", "bought", "#ff4a3d") front(-w/2 + 16, h - 16) { translate([0, 0, -8]) cylinder(d = 7, h = 8); sphere(d = 7); }
piece("card pocket", "printed plastic", "#2b3a55") front(0, 10) linear_extrude(6) difference() { translate([-w/2 + 10, 0]) square([w - 20, h*0.25]); translate([-w/2 + 13, 3]) square([w - 26, h]); }
piece("pocket front", "printed plastic", "#f5f2ea") front(0, 10) translate([0, 0, 6]) linear_extrude(2) translate([-w/2 + 10, 0]) square([w - 20, h*0.2]);
piece("key card", "bought", "#ff7a3d") front(0, 13) translate([0, h*0.18, 3]) difference() { cube([w - 27, h*0.36, 5.8], center = true); translate([w*0.18, h*0.12, 2.6]) cylinder(d = 11, h = 3); }
slides([-1, 0, 0], by = 22) piece("bolt", "bought", "#c3c8cc") hull() { translate([w/2 - 8, -13, zb]) cube([58, wb - 0.4, wb - 0.4], center = true); translate([w/2 + 24, -9 - wb/4, zb]) cube([10, wb/2, wb - 0.4], center = true); }
piece("catch plate", "bought", "#c3c8cc") difference() { translate([w/2 + 34, -16, zb]) cube([34, 32, wb + 34], center = true); translate([w/2 + 24, -13, zb]) cube([44, wb, wb], center = true); }
piece("servo", "bought", "#3d6fb5") translate([w/2 - wall - 52, -2.6 - 20, zb]) cube([23, 24, 24], center = true);
piece("pull arm", "printed plastic", "#ffc53d") translate([w/2 - 38.7, -13, zb]) cube([3.4, 12, wb], center = true);
piece("card reader", "bought", "#4f9be0") translate([0, f + wall + 3, zr + 6]) cube([60, 6, 40], center = true);
piece("battery box", "bought", "#26282c") translate([0, -2.6 - 8, h - 36]) cube([58, 16, 62 - 8], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-w/2 + wall + 27, -2.6 - 4, 26]) cube([51, 8, 21], center = true);
