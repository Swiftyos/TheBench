// Basket
// also: woven basket, wicker basket, storage basket, fruit basket, picnic basket, easter basket
// Thin strips woven in and out between upright stakes, on a wooden base, with a rim round the top and a handle over it.
place("desk");
across = 230;     // how wide the base is
height = 150;     // how high the sides are
flare = 30;       // how much wider the top is on each side
stakes = 24;      // how many stakes there are
strip = 13;       // how wide the strips are
handle = 170;     // how high the handle goes above the rim
holds(5, "a load of apples", "base");
n = 2*floor(stakes/2); R0 = across/2 - 4; a = 2.9; t = 2.4; rows = floor((height - 24)/(strip + 1)); cols = ["#d9a35f", "#c98f52"];
function R(z) = R0 + flare*z/height;
module ring(r, amp, ph, w, h) linear_extrude(h) difference() { polygon([for (k = [0 : 4*n - 1]) let (q = r + w/2 + amp*cos(k*45*1 + ph)) [q*cos(k*90/n), q*sin(k*90/n)]]); polygon([for (k = [0 : 4*n - 1]) let (q = r - w/2 + amp*cos(k*45*1 + ph)) [q*cos(k*90/n), q*sin(k*90/n)]]); }
piece("base", "plywood", "#c98f52") cylinder(r = R0 - 1.2, h = 9);
for (k = [0 : n - 1]) piece("stake", "wood", "#a9713b") rotate(k*360/n) hull() { translate([R(0), 0, 0.5]) cube([t, 9, 1], center = true); translate([R(height - 1), 0, height - 1]) cube([t, 9, 1], center = true); }
for (j = [0 : rows - 1]) { z = 1 + j*(strip + 1); piece("woven strip", "bamboo", j == rows - 3 || j == rows - 5 ? "#3f8f9c" : cols[j % 2]) translate([0, 0, z]) ring(R(z + strip/2), a, j*180, t, strip); }
for (s = [-1, 1]) piece(s > 0 ? "outer rim" : "inner rim", "bamboo", "#a9713b") translate([0, 0, height - 18]) linear_extrude(18) difference() { r = R(height - 9) + s*(t/2 + 2.2); circle(r = r + 1.8 + (s > 0 ? 0.6 : 0)); circle(r = r - 1.8 - (s < 0 ? 0.6 : 0)); }
piece("handle", "bamboo", "#a9713b") { r = R(height) + 5.4; rotate([90, 0, 0]) linear_extrude(22, center = true) { difference() { translate([0, height]) scale([1, handle/r]) circle(r = r + 5, $fn = 90); translate([0, height]) scale([1, handle/r]) circle(r = r, $fn = 90); translate([-2*r, height - 400]) square([4*r, 400]); } for (s = [-1, 1]) translate([s*(r + 2.5) - 2.5, height - 22]) square([5, 22.1]); } }
