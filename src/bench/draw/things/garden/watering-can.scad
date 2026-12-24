// Watering can
// also: water can, garden can, plant waterer, sprinkling can
// Sheet metal rolled into a can. The long spout balances it in the hand, and the holes in the rose turn the water into gentle rain.
place("outside");
across = 200;     // how wide the can is
height = 230;     // how high the can is
reach = 270;      // how far the spout reaches out
rise = 330;       // how high the end of the spout is
rose = 78;        // how wide the rose is
holes = 12;       // how many holes there are round the rose
wall = 1.5;       // how thick the metal is
R = across/2; c = "#4f8a5b"; brass = "#d8a63c"; A = [0, -R + 14, 46]; B = [0, -R - reach, rise]; v = (B - A)/norm(B - A); a = acos(v[2]);
module tube(d1, d2, h) difference() { cylinder(d1 = d1, d2 = d2, h = h); translate([0, 0, -0.5]) cylinder(d1 = d1 - 2*wall, d2 = d2 - 2*wall, h = h + 1); }
module strap(r, a0, a1, w) rotate([90, 0, 90]) rotate(a0) rotate_extrude(angle = a1 - a0, $fn = 48) translate([r - 1, -w/2]) square([2, w]);          // a bent strip, in the plane of the spout
piece("can body", "steel", c) difference() { union() { difference() { cylinder(d = across, h = height, $fn = 48); translate([0, 0, wall]) cylinder(d = across - 2*wall, h = height, $fn = 48); } translate([0, 0, height - 2]) difference() { cylinder(d = across + 5, h = 5, $fn = 48); translate([0, 0, -1]) cylinder(d = across - 2*wall, h = 9, $fn = 48); } translate([0, 0, 0]) difference() { cylinder(d = across + 5, h = 5, $fn = 48); translate([0, 0, 1]) cylinder(d = across - 3, h = 9, $fn = 48); } } translate(A) rotate([a, 0, 0]) cylinder(d = 46, h = 60, center = true); }
piece("half cover", "steel", c) translate([0, 0, height - 6]) intersection() { cylinder(d = across - 2*wall, h = wall, $fn = 48); translate([-R, -R, -1]) cube([across, across*0.52, 9]); }
piece("spout", "steel", c) translate(A) rotate([a, 0, 0]) difference() { tube(48, 26, norm(B - A)); translate([0, 0, -8]) rotate([-a, 0, 0]) translate([0, R - 14, -200]) cylinder(d = across - 1, h = 500, $fn = 48); }
piece("spout stay", "steel", c) hull() { translate([0, -R - 1, height - 14]) cube([14, 2, 12], center = true); translate(A + 0.62*(B - A) + [0, 6, 22]) cube([14, 6, 6], center = true); }
piece("rose", "brass", brass) translate(B - 14*v) rotate([a, 0, 0]) { difference() { cylinder(d1 = 30, d2 = 34, h = 18); translate([0, 0, -1]) cylinder(d1 = 26, d2 = 30, h = 30); } translate([0, 0, 18]) difference() { cylinder(d1 = 34, d2 = rose, h = 32); translate([0, 0, -1]) cylinder(d1 = 30, d2 = rose - 5, h = 32); for (r = [[rose*0.36, holes], [rose*0.2, floor(holes/2)]], i = [0 : r[1] - 1]) rotate(i*360/r[1]) translate([r[0], 0, 0]) cylinder(d = 4, h = 90, $fn = 6); } }
piece("top handle", "steel", brass) translate([0, 0, height + 3]) intersection() { strap(R, 0, 180, 24); translate([0, 0, 100]) cube([60, 500, 200], center = true); }
piece("back handle", "steel", brass) translate([0, R - 6, height*0.52]) strap(height*0.36, -76, 76, 22);
piece("handle grip", "hardwood", "#8a5a34") translate([0, R - 6 + height*0.36 + 1, height*0.52]) difference() { cylinder(d = 26, h = 84, center = true); translate([0, -height*0.36 - 1, 0]) strap(height*0.36, -40, 40, 22); }
