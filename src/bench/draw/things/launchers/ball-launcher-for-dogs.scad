// Ball launcher for dogs
// also: dog ball launcher, automatic ball thrower, tennis ball launcher, dog fetch machine
// The dog drops the ball in the funnel, it rolls between two spinning wheels, and they throw it across the garden. A sensor on the front stops it while anybody is in the way.
place("outside");
width = 320;      // how wide it is
depth = 400;      // how deep it is
height = 310;     // how high the box is
funnel = 290;     // how wide the funnel is
ball = 66;        // how wide the ball is
aim = 42;         // how far the barrel points up, degrees
wood = 12;        // how thick the wood is
tube = ball + 14; foot = 20; H = foot + height; zf = H - depth*0.4*tan(aim); iw = width - 2*wood; yb = -depth*0.2; zb = H - height*0.5; wr = 96; k = ball*0.38 + wr/2; yh = depth*0.2; ny = sin(aim); nz = cos(aim); blue = "#2f7fc4"; red = "#e8452f"; dark = "#26282c"; gold = "#ffc93c";
module cut() { translate([0, yb, zb]) rotate([90 - aim, 0, 0]) cylinder(d = tube, h = depth); translate([0, yh, H - 60]) cylinder(d = tube + 1, h = 90); }
module panel(n, p, s, a) piece(n, "plywood", blue) difference() { translate(p) rotate([a, 0, 0]) cube(s, center = true); cut(); }
for (s = [-1, 1]) piece("side", "plywood", blue) translate([s*(width - wood)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(wood, center = true) polygon([[-depth/2, foot], [depth/2, foot], [depth/2, H], [-depth*0.1, H], [-depth/2, zf]]);
panel("bottom", [0, 0, foot + wood/2], [iw, depth, wood], 0);
panel("back", [0, depth/2 - wood/2, foot + (height + wood)/2 - wood/2], [iw, wood, height - 2*wood], 0);
panel("top", [0, depth*0.2 + wood*0.2, H - wood/2], [iw, depth*0.6 - wood*0.4, wood], 0);
panel("front", [0, -depth/2 + wood/2, (foot + wood + zf - wood*0.9)/2], [iw, wood, zf - wood*1.9 - foot], 0);
panel("sloping front", [0, -depth*0.3 + wood/2*ny, (H + zf)/2 - wood/2*nz], [iw, depth*0.4/cos(aim), wood], aim);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", dark) translate([x*(width/2 - 34), y*(depth/2 - 34), 0]) cylinder(d = 40, h = foot);
piece("funnel", "printed plastic", gold) translate([0, yh, H]) difference() { union() { cylinder(d1 = tube + 6, d2 = funnel, h = 100); translate([0, 0, 95]) cylinder(d = funnel + 12, h = 6); cylinder(d = tube + 44, h = 4); } translate([0, 0, -0.1]) cylinder(d1 = tube - 2, d2 = funnel - 6, h = 101.2); }
piece("barrel", "printed plastic", "#f7f5ef") translate([0, yb, zb]) rotate([90 - aim, 0, 0]) translate([0, 0, 52]) difference() { cylinder(d = tube, h = depth*0.42); translate([0, 0, -1]) cylinder(d = tube - 6, h = depth); translate([0, 0, depth*0.42 - 20]) difference() { cylinder(d = tube + 2, h = 1); cylinder(d = tube - 3, h = 1); } }
piece("barrel ring", "printed plastic", red) translate([0, yb, zb]) rotate([90 - aim, 0, 0]) translate([0, 0, 36 + depth*0.42]) difference() { cylinder(d = tube + 16, h = 16); translate([0, 0, -1]) cylinder(d = tube, h = 20); }
for (s = [-1, 1]) { p = [0, yb + s*ny*k, zb + s*nz*k]; turns(p, [1, 0, 0]) translate(p) rotate([0, 90, 0]) { piece("throwing wheel", "rubber", red) cylinder(d = wr, h = 40, center = true); piece("wheel shaft", "steel", "#c9ccd0") translate([0, 0, -30]) cylinder(d = 8, h = iw/2 - 14); }
  piece("motor", "bought", "#8d9298") translate([iw/2, 0, 0] + p) rotate([0, -90, 0]) cylinder(d = 36, h = 48); }
piece("ball ramp", "plywood", "#d8b27a") translate([0, (yh + 50 + yb)/2 + 16, zb - 34]) rotate([12, 0, 0]) cube([iw, yh + 34 - yb, 9], center = true);
kf = (funnel - tube - 4)/202.4; rho = tube/2 - 1 + 72*kf - ball/2*sqrt(1 + kf*kf) - 0.2;
piece("tennis ball", "bought", "#c6e03a") translate([rho*0.64, yh + rho*0.76, H + 72]) sphere(d = ball);
translate([0, -depth/2, foot + 54]) { piece("motion sensor", "bought", "#f7f5ef") translate([0, -12, 0]) cube([32, 24, 25], center = true); piece("speaker", "bought", dark) translate([-width*0.28, 0, 0]) rotate([90, 0, 0]) cylinder(d = 50, h = 8); piece("arcade button", "bought", red) translate([width*0.28, 0, 0]) rotate([90, 0, 0]) cylinder(d = 34, h = 14); }
for (s = [-1, 1]) piece("paw print", "paper", gold) translate([s*(width/2 + 0.3), depth*0.16, H*0.4]) rotate([90, 0, 90]) linear_extrude(0.6, center = true) { scale([1.2, 1]) circle(d = 48); for (a = [35, 72, 108, 145]) rotate(a) translate([43, 0]) circle(d = 21); }
piece("switch", "bought", dark) translate([width*0.3, depth/2 + 4, foot + 60]) cube([20, 8, 30], center = true);
piece("battery pack", "bought", dark) translate([-70, depth*0.28, foot + wood + 32]) cube([110, 80, 64], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([70, depth*0.28, foot + wood + 7]) cube([54, 70, 14], center = true);
