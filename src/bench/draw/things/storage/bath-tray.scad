// Bath tray
// also: bath caddy, bathtub tray, bath board, bath bridge, bath rack
// A slatted tray that lies across the bath, with a stand for a book, a slot for a glass and room for a candle.
place("desk");
length = 780;     // how long it is
depth = 210;      // how deep it is
slats = 12;       // how many slats there are
stand = 62;       // how far the book stand leans back, degrees
rim = 27;         // how high the feet are
book = 210;       // how high the book is
holds(4, "a book and a drink", "slat");
rail = 27; h = 27; z = rim + h; tray = length - 260; pitch = tray/slats; gy = depth/2 - 60;
for (y = [-1, 1]) piece("long rail", "hardwood", "#a9713b") translate([0, y*(depth - rail)/2, rim]) rotate([90, 0, 0]) linear_extrude(rail, center = true) offset(6) offset(-6) translate([-length/2, 0]) square([length, h]);
for (x = [-1, 1]) { piece("foot", "hardwood", "#8f5a30") translate([x*(length/2 - 40), 0, rim/2]) cube([44, depth, rim], center = true); piece("rubber grip", "rubber", "#33373a") translate([x*(length/2 - 40), 0, -1.5 + 1]) cube([36, depth - 20, 3], center = true); piece("end slat", "hardwood", "#c98f52") translate([x*(length/2 - 40), 0, z + 5]) cube([70, depth, 10], center = true); }
for (i = [0 : slats - 1]) piece("slat", "hardwood", "#c98f52") difference() { translate([(i - (slats - 1)/2)*pitch, 0, z + 5]) cube([pitch - 9, depth, 10], center = true); translate([-tray/2 + pitch*2, -depth/2 + 62, 0]) { cylinder(d = 14, h = 200); translate([-7, -100, 0]) cube([14, 100, 200]); } }
piece("book ledge", "hardwood", "#8f5a30") translate([20, -30, z + 10 + 9]) cube([260, 15, 18], center = true);
opens([20, 10, z + 12], [1, 0, 0], by = -stand) translate([20, 10, z + 12]) rotate([stand - 90, 0, 0]) piece("book stand", "hardwood", "#a9713b") translate([0, 5, 0]) rotate([90, 0, 0]) linear_extrude(10, center = true) difference() { translate([-120, 0]) offset(10) offset(-10) square([240, 170]); for (k = [-1, 0, 1]) translate([k*70, 88]) offset(8) square([28, 90], center = true); }
a = 90 - stand; translate([20, 10, z + 12]) rotate([-a, 0, 0]) translate([0, 0, (11*sin(a) - 2)/cos(a)]) {
  piece("book cover", "bought", "#c8553d") translate([0, -1.5, book/2 + 1]) cube([316, 3, book + 2], center = true);
  piece("loose book", "bought", "#fbf7ea") difference() { translate([0, -7, book/2 + 1]) cube([302, 8, book - 6], center = true); translate([0, -11, book/2]) rotate([0, 0, 45]) cube([5, 5, book + 9], center = true); }
}
piece("glass", "bought", "#cfe6ea") translate([-tray/2 + pitch*2, -depth/2 + 62, z + 10]) rotate_extrude() polygon([[0, 0], [4, 0], [4.5, 22], [20, 40], [32, 66], [33, 92], [28, 122], [26, 122], [31, 92], [30, 66], [18, 42], [0, 34]]);
piece("glass foot", "bought", "#cfe6ea") translate([-tray/2 + pitch*2, -depth/2 + 62, z - 25]) { cylinder(d = 56, h = 3); translate([0, 0, 3]) cylinder(d1 = 14, d2 = 8, h = 33); }
piece("candle dish", "bought", "#d9a62e") translate([tray/2 - pitch*1.2, -depth/2 + 66, z + 10]) difference() { cylinder(d1 = 62, d2 = 74, h = 10); translate([0, 0, 2]) cylinder(d1 = 58, d2 = 71, h = 9); }
piece("candle", "wax", "#f4ead2") translate([tray/2 - pitch*1.2, -depth/2 + 66, z + 12]) { cylinder(d = 52, h = 60); translate([0, 0, 60]) cylinder(d = 2.5, h = 9); }
