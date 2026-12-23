// Zip pouch
// also: makeup bag, cosmetic bag, zipper pouch, toiletry bag, small purse
// A small padded pouch that stands on a flat bottom and closes with a zip along the top.
place("desk");
width = 220;      // how wide it is
height = 135;     // how high it is
depth = 70;       // how deep the bottom is
base = 45;        // how high the darker bottom part is
cloth = 3;        // how thick the padded cloth is
a = width/2; b = depth/2;
module body(o) hull() { for (s = [-1, 1], t = [-1, 1]) { translate([s*(a - 14), t*(b - 12), 12]) sphere(r = 12 + o); translate([s*(a - 10), t*(b - 11), height*0.35]) sphere(r = 10 + o); } for (s = [-1, 1]) translate([s*(a - 6), 0, height - 6]) sphere(r = 6 + o); }
piece("pouch", "cotton", "#f4a7b9") difference() { body(0); body(-cloth); translate([0, 0, base/2 - 50]) cube([2*width, 2*depth, base + 100], center = true); translate([0, 0, height]) cube([width - 16, 6, 24], center = true); }
piece("bottom", "leather", "#7a3b52") difference() { intersection() { body(0); translate([0, 0, base/2 - 50]) cube([2*width, 2*depth, base + 100], center = true); } body(-cloth); }
piece("zip", "bought", "#c9a227") translate([0, 0, height - 2]) { cube([width - 16, 6, 5], center = true); for (i = [0 : 30]) translate([(width - 24)*(i/30 - 0.5), 0, 3]) cube([4, 4, 2.4], center = true); translate([-a + 24, 0, 5]) cube([12, 9, 5], center = true); }
piece("zip pull", "leather", "#7a3b52") hull() { translate([-a + 16, 0, height + 6]) rotate([90, 0, 0]) cylinder(d = 7, h = 2.5, center = true); translate([-a - 14, 0, height - 18]) rotate([90, 0, 0]) cylinder(d = 14, h = 2.5, center = true); }
