// Slingshot
// also: catapult fork, pom pom shooter, toy slingshot, hand catapult
// A fork cut from thick wood with two rubber strips and a leather pouch. It's drawn for soft felt balls: pull the pouch back, look between the prongs and let go.
place("hand");
height = 190;     // how high it is
spread = 110;     // how wide the fork is
handle = 34;      // how wide the handle is
wood = 22;        // how thick the wood is
pull = 150;       // how far back the pouch hangs
strap = 14;       // how wide the rubber strips are
ball = 28;        // how wide the felt ball is
x = spread/2 - handle*0.36; zf = height*0.52; zt = height - handle*0.36; w = handle*0.72; zs = zt - strap; red = "#d5382c";
module arc(a, b, c, d1, d2) for (i = [0 : 5]) hull() for (k = [i, i + 1]) let (t = k/6) translate(a*(1 - t)*(1 - t) + 2*b*t*(1 - t) + c*t*t) circle(d = d1 + (d2 - d1)*t);
piece("fork", "hardwood", "#b9783f") rotate([90, 0, 0]) linear_extrude(wood, center = true) difference() { union() { hull() { translate([0, handle*0.55]) circle(d = handle*1.1); translate([0, zf*0.55]) circle(d = handle*0.86); } hull() { translate([0, zf*0.55]) circle(d = handle*0.86); translate([0, zf*0.92]) circle(d = handle*1.05); } for (s = [-1, 1]) arc([0, zf*0.9], [s*x*1.05, zf*0.95], [s*x, zt], handle*0.95, w); } translate([0, handle*0.55]) circle(d = 9); for (s = [-1, 1]) translate([s*(x + w/2), zs]) square([6, strap + 1], center = true); }
piece("grip", "rope", red) translate([0, 0, zf*0.44]) for (i = [-4 : 4]) translate([0, 0, i*5]) linear_extrude(4.6, center = true) difference() { offset(4) square([handle*0.9, wood], center = true); offset(0.5) square([handle*0.9, wood], center = true); }
for (s = [-1, 1]) { piece("rubber strip", "rubber", "#e8a33a") hull() { translate([s*x, wood/2 + 1.5, zs]) cube([2, 1, strap], center = true); translate([s*(ball/2 + 6), pull - ball*0.45, zs]) cube([2, 1, strap*0.8], center = true); }
  piece("thread", "rope", red) translate([s*x, 0, zs]) for (z = [-4, 0, 4]) translate([0, 0, z]) linear_extrude(3, center = true) difference() { offset(3) square([w - 2, wood + 2], center = true); offset(1) square([w - 2, wood + 2], center = true); } }
piece("pouch", "leather", "#7a4a2a") translate([0, pull, zs]) linear_extrude(ball*0.86, center = true) difference() { union() { circle(d = ball + 6); for (s = [-1, 1]) hull() { translate([s*(ball/2 + 1.5), 0]) circle(d = 3); translate([s*(ball/2 + 6), -ball*0.5]) circle(d = 3); } } circle(d = ball); translate([-ball/2, -ball*2]) square([ball, ball*2]); }
piece("felt ball", "wool", red) translate([0, pull, zs]) sphere(d = ball - 1);
