// Soapbox car
// also: soapbox racer, gravity racer, derby car, wooden go-kart, box cart
// A wooden car without an engine: it rolls downhill. You steer by pulling the rope on the front axle, and the lever rubs on the road to stop.
place("outside");
length = 1500;    // how long the floor is
width = 420;      // how wide the body is
base = 1080;      // how far apart the axles are
wheel = 300;      // how big the wheels are
high = 300;       // how high the sides are at the seat
ply = 12;         // how thick the plywood is
holds(70, "a driver", "seat");
R = wheel/2; tw = 34; L = length/2; W = width/2; fy = -base*0.52; ry = fy + base; zf = R + 41; z0 = zf + 18; xw = W + 110; yel = "#f2b824"; red = "#d0392c"; oak = "#8a5a34"; steel = "#c9ced3"; dark = "#2b2d30"; yd = -L*0.28; ys = L*0.42;
module turn90() rotate([0, 90, 0]) children();
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module rod(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v), $fn = 10); }
for (y = [fy, ry]) { turns([0, y, R], [1, 0, 0]) { piece("axle", "steel", steel) translate([0, y, R]) turn90() cylinder(d = 12, h = 2*xw + 60, center = true);
    for (s = [-1, 1]) translate([s*xw, y, R]) turn90() { piece("tyre", "rubber", dark) rotate_extrude($fn = 40) translate([R - tw/2, 0]) circle(d = tw, $fn = 10); piece("wheel", "bought", steel) difference() { union() { difference() { cylinder(d = wheel - 2*tw + 14, h = 22, center = true, $fn = 40); cylinder(d = wheel - 2*tw - 8, h = 40, center = true, $fn = 40); } for (i = [0 : 9]) rotate(i*36) rotate([0, 90, 0]) cylinder(d = 6, h = R - tw, $fn = 6); cylinder(d = 40, h = 46, center = true); } cylinder(d = 12, h = 90, center = true); } } }
  piece(y < 0 ? "steering beam" : "back beam", "wood", oak) translate([0, y, R + 3.5]) cube([2*xw - 60, 47, 75], center = true); }
piece("floor", "plywood", "#d9a566") translate([0, 0, zf + 9]) linear_extrude(18, center = true) polygon([[-W*0.62, -L], [W*0.62, -L], [W, yd], [W, L], [-W, L], [-W, yd]]);
nose = 130; a = atan((W*0.38)/(yd + L));
for (s = [-1, 1]) { piece("back side", "plywood", yel) translate([s*(W - ply/2), 0, z0]) side(ply) polygon([[yd, 0], [L, 0], [L, high*0.75], [ys + 40, high], [yd + 330, high*0.62], [yd, high*0.86]]);
  piece("nose side", "plywood", yel) hull() { translate([s*(W - ply/2), yd - 0.5, z0]) translate([-ply/2, 0, 0]) cube([ply, 0.5, high*0.86]); translate([s*(W*0.62 - ply/2), -L, z0]) translate([-ply/2, 0, 0]) cube([ply, 0.5, nose]); }
  piece("number", "paper", "#ffffff") translate([s*W, yd + 175, z0 + high*0.32]) rotate([90, 0, s*90]) linear_extrude(1) difference() { circle(d = 150); text("5", size = 100, halign = "center", valign = "center"); }
  piece("stripe", "paper", red) translate([s*W, 0, z0 + 14]) rotate([90, 0, s*90]) linear_extrude(1) translate([s*(yd + L)/2, 9]) square([L - yd - 20, 18], center = true); }
piece("nose board", "plywood", red) translate([0, -L + ply/2, z0 + nose/2]) cube([W*1.24 - 2*ply, ply, nose], center = true);
b = atan((high*0.86 - nose)/(yd + L)); piece("bonnet", "plywood", yel) hull() { translate([0, -L, z0 + nose + 3]) cube([W*1.24, 0.5, 6], center = true); translate([0, yd, z0 + high*0.86 + 3]) cube([2*W, 0.5, 6], center = true); }
piece("dash board", "plywood", red) translate([0, yd + ply/2, z0 + high*0.43]) cube([width - 2*ply, ply, high*0.86], center = true);
piece("seat", "plywood", red) translate([0, ys - 160, z0 + 9]) cube([width - 2*ply, 320, 18], center = true); piece("cushion", "foam", dark) translate([0, ys - 160, z0 + 18]) linear_extrude(45, scale = 0.94) offset(20) square([width - 90, 260], center = true);
piece("seat back", "plywood", red) translate([0, ys + 9, z0 + high*0.6]) cube([width - 2*ply, 18, high*1.2], center = true); piece("tail board", "plywood", red) translate([0, L - ply/2, z0 + high*0.36]) cube([width - 2*ply, ply, high*0.72], center = true);
piece("steering rope", "rope", "#f4efe2") for (s = [-1, 1]) { rod([s*(xw - 45), fy, R + 45], [s*70, yd + 190, z0 + high + 70], 10); translate([s*(xw - 45), fy, R + 44]) cylinder(d = 24, h = 10); }
piece("rope handle", "hardwood", oak) translate([0, yd + 190, z0 + high + 70]) turn90() cylinder(d = 25, h = 200, center = true);
opens([-W - 23.5, ry - 130, zf], [1, 0, 0], by = 12) { piece("brake lever", "wood", red) translate([-W - 23.5, ry - 130, zf]) rotate([14, 0, 0]) translate([0, 0, 130]) cube([47, 22, 560], center = true); piece("brake pad", "rubber", dark) translate([-W - 23.5, ry - 130, zf]) rotate([14, 0, 0]) translate([0, 0, -162]) cube([47, 60, 24], center = true); }
