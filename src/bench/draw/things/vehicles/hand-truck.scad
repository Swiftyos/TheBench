// Hand truck
// also: sack truck, hand trolley, dolly, sack barrow, moving trolley
// Slide the plate under a heavy box, tip the frame back onto its two wheels, and roll it away.
place("floor");
height = 1180;    // how high the handles are
width = 330;      // how wide the frame is
plate = 220;      // how far the plate sticks out
wheel = 250;      // how big the wheels are
tube = 30;        // how thick the tubes are
bars = 4;         // how many bars go across
grip = 150;       // how far the handles bend back
holds(80, "a heavy box", "toe plate");
R = wheel/2; x = width/2 - tube/2; ya = 95; c = "#e0531f"; dark = "#2b2d30"; steel = "#c9ced3"; z1 = height - 70; xw = width/2 + 48;
module turn90() rotate([0, 90, 0]) children();
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 18); }
module pipe(n, p, q, k) piece(n, "steel", k) difference() { rod(p, q, tube); e = (q - p)/norm(q - p); rod(p - e, q + e, tube - 3); }
for (s = [-1, 1]) { pipe("upright", [s*x, 0, 5], [s*x, 0, z1], c); pipe("handle", [s*x, 4, z1 - 6], [s*x, grip, height], c);
  piece("grip", "rubber", dark) { e = [0, grip - 4, height - z1 + 6]/norm([0, grip - 4, height - z1 + 6]); q = [s*x, grip, height]; difference() { rod(q - 110*e, q + 6*e, tube + 8); rod(q - 120*e, q, tube); } }
  piece("axle bracket", "steel", c) translate([s*(x - 6), 0, 0]) rotate([90, 0, 90]) linear_extrude(5, center = true) difference() { hull() { translate([tube/2 + 3, R - 40]) square([6, 150]); translate([ya, R]) circle(d = 44); } translate([ya, R]) circle(d = 16); }
  turns([0, ya, R], [1, 0, 0]) translate([s*xw, ya, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - 28, 0]) circle(d = 56, $fn = 14); piece("wheel", "bought", "#f2c230") difference() { union() { cylinder(d = wheel - 92, h = 26, center = true); cylinder(d = 46, h = 60, center = true); } cylinder(d = 16, h = 90, center = true); } } }
turns([0, ya, R], [1, 0, 0]) piece("axle", "steel", steel) translate([0, ya, R]) turn90() cylinder(d = 16, h = 2*xw + 76, center = true);
for (i = [0 : bars - 1]) { z = 180 + i*(z1 - 260)/(bars - 1); piece("cross bar", "steel", c) translate([0, -tube/2 - 1.5, z]) cube([width, 3, 40], center = true); }
piece("toe plate", "steel", steel) { translate([0, -tube/2 - plate/2, 2.5]) cube([width + 60, plate, 5], center = true); translate([0, -tube/2 - 2.5, 50]) cube([width + 60, 5, 100], center = true); }
