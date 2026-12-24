// Christmas ornament
// also: bauble, christmas ball, tree decoration, xmas bauble
// A turned wooden ball painted red, with gold cord and gold stars round its middle. A metal cap holds the ribbon it hangs by.
place("hung");
ball = 90;        // how big the ball is
stars = 9;        // how many stars there are
cord = 3;         // how thick the gold cord is
cap = 24;         // how wide the cap is
ribbon = 80;      // how long the ribbon is
R = ball/2; star = R*0.36; up = R*0.38;
module ring(z, d) { r = sqrt(R*R - z*z); translate([0, 0, z]) rotate_extrude() translate([r + d*0.42, 0]) circle(d = d, $fn = 10); }
piece("ball", "hardwood", "#c4222b") sphere(r = R);
for (z = [-up, up]) piece("gold cord", "rope", "#eebb3a") { ring(z, cord); ring(z*1.22, cord); }
for (i = [0 : stars - 1]) rotate(i*360/stars) piece("gold star", "card", "#f4c542") translate([0, -R + 0.3, 0]) rotate([90, 0, 0]) linear_extrude(1) polygon([for (k = [0 : 9]) let (r = k % 2 == 0 ? star : star*0.42) [r*sin(k*36), r*cos(k*36)]]);
piece("metal cap", "bought", "#eebb3a") translate([0, 0, R - 2]) rotate_extrude() difference() { polygon([[0, 0], [cap/2, -1.5], [cap/2, 7], [cap/2 - 2, 9], [0, 9]]); }
piece("ring", "bought", "#eebb3a") translate([0, 0, R + 13]) rotate([90, 0, 0]) rotate_extrude() translate([6, 0]) circle(d = 2.4, $fn = 10);
piece("ribbon", "cloth", "#2a7a43") translate([0, 0, R + 17 + ribbon*0.5]) rotate([90, 0, 0]) linear_extrude(9, center = true) difference() { hull() { translate([0, ribbon*0.3]) circle(r = ribbon*0.2); translate([0, -ribbon*0.5]) circle(r = 2.5); } hull() { translate([0, ribbon*0.3]) circle(r = ribbon*0.2 - 2); translate([0, -ribbon*0.5 + 2.4]) circle(r = 0.8); } }
