// Padlock and key
// also: padlock, lock, lock and key, wooden lock, toy padlock, key
// A big wooden padlock that works. The key's tooth pushes a bar out of a notch in the steel hoop, and the hoop lifts.
place("desk");
width = 100;      // how wide the lock is
height = 80;      // how high the lock is
plate = 9;        // how thick the front and back are
middle = 27;      // how thick the middle is
rod = 12;         // how thick the steel hoop is
lift = 22;        // how far the hoop lifts, mm
xs = width/2 - rod - 6; m = middle/2; kz = height*0.36; bz = kz + 11; f = -m - plate; zt = height + 26; gold = "#d9a62e";
module body() translate([0, height/2]) offset(9) square([width - 18, height - 18], center = true);
module layer(name, c, y, t) piece(name, "hardwood", c) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
piece("front plate", "plywood", "#e07a3f") translate([0, -m, 0]) rotate([90, 0, 0]) linear_extrude(plate) difference() { body(); translate([0, kz]) { circle(d = 11); translate([-3, -18]) square([6, 18]); } }
piece("back plate", "plywood", "#e07a3f") translate([0, m + plate, 0]) rotate([90, 0, 0]) linear_extrude(plate) body();
layer("middle block", "#c98f52", 0, middle) difference() { body(); translate([-21, kz - 18]) square([42, bz + 12.4 - kz + 18]); translate([0, bz]) square([xs, 12.4]); }
piece("keyhole rim", "bought", gold) translate([0, f, kz - 4]) rotate([90, 0, 0]) linear_extrude(1.5) difference() { circle(d = 40); translate([0, 4]) circle(d = 12); translate([-3.5, -15]) square([7, 18]); }
piece("locking bar", "hardwood", "#3f7f8c") translate([0, 0, bz + 6]) rotate([90, 0, 0]) linear_extrude(middle - 1, center = true) difference() { translate([-14, -5.9]) square([xs + 14 - 0.3, 12]); translate([-6, -7]) square([12, 7]); }
slides([0, 0, 1], by = lift) piece("steel hoop", "steel", "#aeb7bc") difference() {
  union() { translate([0, 0, zt]) rotate([90, 0, 0]) for (a = [0 : 12 : 168]) hull() { translate([xs*cos(a), xs*sin(a), 0]) sphere(d = rod, $fn = 24); translate([xs*cos(a + 12), xs*sin(a + 12), 0]) sphere(d = rod, $fn = 24); } translate([xs, 0, bz - 8]) cylinder(d = rod, h = zt - bz + 8, $fn = 24); translate([-xs, 0, 14]) cylinder(d = rod, h = zt - 14, $fn = 24); }
  translate([xs - rod, -rod, bz - 0.2]) cube([rod, 2*rod, 12.8]);
}
slides([0, 1, 0], by = 30) turns([0, 0, kz], [0, 1, 0]) piece("key", "bought", gold) translate([0, f - 22, kz]) {
  rotate([-90, 0, 0]) cylinder(d = 8, h = 30, $fn = 24); rotate([90, 0, 0]) cylinder(d = 8, h = 36, $fn = 24); rotate([90, 0, 0]) translate([0, 0, 8]) cylinder(d = 12, h = 5);
  rotate([90, 0, 90]) linear_extrude(4.6, center = true) { difference() { translate([4, -16]) square([16, 15]); translate([10.5, -17]) square([3.5, 8]); } translate([-52, 0]) difference() { union() { circle(d = 40); } for (a = [90, 210, 330]) translate([9*cos(a), 9*sin(a)]) circle(d = 13); } }
}
