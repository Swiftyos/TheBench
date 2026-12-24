// Network storage box
// also: home server, file server, network drive, backup box, storage server
// Hard drives slide in from the front on their own trays, so you can swap one in a minute. A small computer behind them shares your files with the whole house.
place("desk");
bays = 4;         // how many drives there are
depth = 236;      // how deep it is
drive_gap = 9;    // how much air there is between the drives
wall = 3;         // how thick the walls are
corner = 10;      // how round the corners are
foot = 8;         // how high the feet are
dt = 26; dh = 102; dl = 147; p = dt + drive_gap + 2; w = max(bays*p, 124) + 2*wall + 4; h = dh + 2*wall + 48; d = max(depth, 226); f = -d/2; zb = foot + wall + 6 + dh/2 + 2; zt = foot + h - 17;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#2b3a55") difference() { translate([0, 0, foot]) block(w, h, d, corner); translate([0, wall, foot + wall]) block(w - 2*wall, h - 2*wall, d, corner - wall + 0.5); for (i = [0 : bays - 1]) front((i - (bays - 1)/2)*p, zb) cube([dt + 5, dh + 9, 30], center = true); for (s = [-1, 1], i = [0 : 9]) translate([s*w/2, -36 + i*13, foot + h*0.42]) cube([20, 6, h*0.4], center = true); }
piece("back", "printed plastic", "#26282c") difference() { translate([0, d/2 - 2, foot + wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, 4, corner - wall + 0.3); translate([0, d/2, foot + wall + 58]) rotate([90, 0, 0]) for (q = [18, 32, 46]) difference() { cylinder(r = q, h = 30, center = true, $fn = 40); cylinder(r = q - 8, h = 40, center = true, $fn = 40); for (a = [0 : 90 : 270]) rotate(a + 45) translate([q, 0, 0]) cube([30, 5, 50], center = true); } }
piece("drive shelf", "printed plastic", "#26282c") translate([0, f + wall + 75, foot + wall]) translate([0, 0, 3]) cube([w - 2*wall - 1, 150, 6], center = true);
for (i = [0 : bays - 1]) front((i - (bays - 1)/2)*p, zb) { slides([0, -1, 0], by = 150) {
    piece("drive tray", "printed plastic", "#f5f2ea") difference() { union() { translate([0, 0, -8]) linear_extrude(11) square([dt + 4, dh + 8], center = true); translate([0, -dh*0.12, 3]) hull() { cube([12, dh*0.6, 0.2], center = true); translate([0, 0, 9]) cube([8, dh*0.5, 0.2], center = true); } } for (k = [-1, 0, 1]) translate([0, dh/2 - 14 + k*6, 0]) cube([dt - 8, 3, 40], center = true); translate([dt*0.3, -dh*0.46, 0]) cylinder(d = 5, h = 40, center = true); }
    piece("hard drive", "bought", "#b9bec5") translate([0, 0, -8 - dl/2]) cube([dt, dh, dl], center = true); }
  piece("LED", "bought", i == 1 ? "#ffc53d" : "#5ef07a") translate([dt*0.3, -dh*0.46, 0]) { translate([0, 0, -8]) cylinder(d = 5, h = 11); translate([0, 0, 3]) sphere(d = 5); } }
piece("power button", "bought", "#ff7a3d") front(w/2 - 22, zt) { translate([0, 0, -10]) cylinder(d = 12, h = 11); cylinder(d = 19, h = 2.4); }
piece("display", "bought", "#bfe6ff") front(-w/2 + 46, zt) difference() { translate([0, 0, -3]) cube([66, 18, 9], center = true); translate([0, -5, 0.6]) linear_extrude(4) text("8 TB", size = 10, halign = "center"); }
piece("computer board", "bought", "#1f6f4a") translate([0, d/2 - 4 - 30 - 9, foot + wall + 9]) cube([86, 57, 18], center = true);
piece("fan", "bought", "#3a3f47") translate([0, d/2 - 4 - 12.5, foot + wall + 58]) rotate([90, 0, 0]) difference() { cube([92, 92, 25], center = true); difference() { cylinder(d = 86, h = 40, center = true, $fn = 40); cylinder(d = 34, h = 50, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([25, 0, 0]) rotate([35, 0, 0]) cube([50, 3, 18], center = true); } }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 22), y*(d/2 - 26), 0]) cylinder(d1 = 16, d2 = 20, h = foot);
