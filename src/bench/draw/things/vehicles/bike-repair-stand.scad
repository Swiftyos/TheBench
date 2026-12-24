// Bike repair stand
// also: bike work stand, bicycle repair stand, bike stand for repairs
// A clamp on a tall post holds the bike by its seat post, off the ground, so the wheels turn freely while you work.
place("floor");
height = 1350;    // how high the clamp is
reach = 330;      // how far the clamp stands out from the post
foot = 900;       // how long the front foot is
spread = 760;     // how wide the back foot is
tray = 300;       // how wide the tool tray is
tray_up = 100;    // how far the tray sits above the height clamp
holds(20, "a bike", "clamp jaw");
c = "#d9412f"; dark = "#2b2d30"; steel = "#c9ced3"; z0 = 24; z1 = height*0.68; yb = foot*0.3;
module box_tube(n, l, k, a) piece(n, "steel", k) linear_extrude(l) difference() { square(a, center = true); square(a - 4, center = true); }       // a square tube standing up
module turn90() rotate([0, 90, 0]) children();
translate([0, 0, z0]) { translate([0, yb - 20, 20]) rotate([90, 0, 0]) box_tube("front foot", foot - 20, dark, 40); translate([-spread/2, yb, 20]) turn90() box_tube("back foot", spread, dark, 40); }
for (p = [[0, yb - foot + 25], [-spread/2 + 25, yb], [spread/2 - 25, yb]]) piece("rubber foot", "rubber", "#e4a93c") translate([p[0], p[1], 0]) cylinder(d1 = 60, d2 = 48, h = z0);
translate([0, 0, z0 + 40]) box_tube("post", z1 - z0 - 40, c, 40);
for (a = [0, 120, 240]) if (a == 0) piece("brace", "steel", c) rotate([90, 0, 90]) linear_extrude(6, center = true) difference() { polygon([[-20, z0 + 40], [-230, z0 + 40], [-20, z0 + 290]]); polygon([[-45, z0 + 65], [-160, z0 + 65], [-45, z0 + 205]]); }
translate([0, 0, z1 - 200]) box_tube("inner post", height + 60 - z1 + 200, steel, 35);
piece("height clamp", "bought", dark) translate([0, 0, z1]) { difference() { translate([0, 0, 18]) cube([52, 52, 36], center = true); cube([35, 35, 100], center = true); } translate([44, 0, 18]) turn90() cylinder(d = 12, h = 40, center = true); translate([70, 0, 18]) cube([14, 60, 24], center = true); }
piece("arm bracket", "steel", c) translate([0, -21, height]) difference() { cube([80, 7, 80], center = true); translate([0, 0, 0]) rotate([90, 0, 0]) cylinder(d = 24, h = 20, center = true); }
piece("arm", "steel", steel) translate([0, -24.5, height]) rotate([90, 0, 0]) difference() { cylinder(d = 30, h = reach - 70); translate([0, 0, -1]) cylinder(d = 27, h = reach); }
translate([0, -reach + 6, height]) { piece("clamp back", "steel", dark) translate([0, 38, 0]) cube([110, 24, 60], center = true);
  for (s = [-1, 1]) { piece("clamp jaw", "steel", c) translate([s*42, -24, 0]) cube([14, 100, 56], center = true); piece("rubber pad", "rubber", dark) translate([s*27.5, -34, 0]) difference() { cube([15, 72, 52], center = true); translate([-s*14, 0, 0]) cylinder(d = 32, h = 60, center = true); } }
  piece("quick handle", "bought", dark) { translate([0, -66, 0]) turn90() cylinder(d = 8, h = 128, center = true); translate([64, -36, 0]) hull() { translate([0, -30, 0]) turn90() cylinder(d = 26, h = 10, center = true); translate([12, 60, 0]) turn90() cylinder(d = 18, h = 10, center = true); } translate([-62, -66, 0]) turn90() cylinder(d = 24, h = 12, center = true); } }
translate([0, 3, z1 + tray_up]) { piece("tool tray", "plywood", "#d9a566") translate([0, -120, 0]) difference() { linear_extrude(12) offset(20) square([tray - 40, 160], center = true); for (x = [-1.5 : 1.5]) translate([x*tray*0.22, -65, 0]) cylinder(d = 18, h = 40, center = true); translate([0, 5, 9]) linear_extrude(10) offset(12) square([tray - 80, 60], center = true); }
  piece("tray bracket", "steel", dark) translate([0, -21.5, -30]) { cube([90, 3, 60], center = true); translate([0, -45, 28.5]) cube([90, 90, 3], center = true); }
  for (x = [-1.5 : 1.5]) piece("screwdriver", "bought", x > 0 ? "#e4572e" : "#2f6fb5") translate([x*tray*0.22, -185, 0]) { translate([0, 0, 12]) cylinder(d = 26, h = 80, $fn = 8); translate([0, 0, -80]) cylinder(d = 7, h = 100); } }
