// Parallel bars
// also: dip bars, dip station, parallettes, gymnastics bars, exercise bars
// Two round rails at the same height. You hold yourself up between them. The feet are tied together, so the bars can't spread.
place("floor");
length = 1500;    // how long the bars are
height = 1050;    // how high the bars are
between = 520;    // how far apart the bars are
bar = 48;         // how thick the bars are
post = 69;        // how thick the posts are
foot = 1000;      // how wide the feet are
holds(110, "a person", "bar");
Y = length/2 - 180; X = between/2 + bar/2; f = "#a9743f"; c = "#d9b382";
for (y = [-1, 1]) {
  piece("cross foot", "wood", f) translate([0, y*Y, 34.5]) cube([foot, 95, 69], center = true);
  for (x = [-1, 1]) { piece("post", "wood", c) translate([x*X, y*Y, 69 + (height - 69)/2]) difference() { cube([post, post, height - 69], center = true); translate([0, 0, (height - 69)/2 + 5]) rotate([90, 0, 0]) cylinder(d = bar, h = 200, center = true); }
    piece("side brace", "wood", f) rotate([90, 0, 0]) translate([0, 0, -y*Y]) linear_extrude(44, center = true) polygon([[x*(X + post/2), 69], [x*(X + post/2), 400], [x*(X + post/2), 300], [x*(foot/2 - 70), 69], [x*(foot/2 - 10), 69], [x*(X + post/2), 400]]); }
  piece("cross rail", "wood", f) translate([0, y*Y, 320]) cube([2*X - post, 44, 69], center = true);
}
for (x = [-1, 1]) { piece("bar", "steel", "#3a3d40") translate([x*X, length/2, height + 5]) rotate([90, 0, 0]) difference() { cylinder(d = bar, h = length); translate([0, 0, -1]) cylinder(d = bar - 6, h = length + 2); }
  for (e = [0, 1]) piece("end cap", "bought", "#d9412f") translate([x*X, (e*2 - 1)*(length/2 + 6), height + 5]) rotate([90, 0, 0]) cylinder(d = bar + 8, h = 12, center = true);
  for (y = [-1, 1]) piece("pipe strap", "bought", "#8d9298") translate([x*X, y*Y, height + 5]) rotate([90, 0, 0]) linear_extrude(27, center = true) difference() { union() { circle(d = bar + 6); } circle(d = bar); translate([0, -bar]) square([200, 2*bar - 10], center = true); }
  piece("long rail", "wood", f) translate([x*X, 0, 34.5]) cube([44, 2*Y - 95, 69], center = true); }
