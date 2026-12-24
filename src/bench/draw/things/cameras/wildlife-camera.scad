// Wildlife camera
// also: trail camera, camera trap, animal camera, garden wildlife cam, bird camera
// Strap it to a tree and walk away. When a warm animal moves in front of the sensor it takes a picture, with hidden lights at night.
place("outside");
width = 108;      // how wide the camera is
height = 142;     // how high the camera is
depth = 66;       // how deep the camera is
wall = 3;         // how thick the walls are
log = 190;        // how thick the tree is
rows = 4;         // how many rows of lights there are
w = max(width, 96); h = max(height, 128); d = max(depth, 58); yb = -log/2 - 6; f = yb - d; z0 = 190;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c);
module front(x, z, y) translate([x, y, z0 + z]) rotate([90, 0, 0]) children();
piece("log", "bought", "#8a6a4c") difference() { union() { cylinder(d1 = log*1.2, d2 = log, h = 60); cylinder(d = log, h = 430); for (a = [0 : 30 : 330]) rotate(a) translate([log/2 - 5, 0, 0]) cylinder(d = 18, h = 430); } translate([0, 0, 430]) rotate([14, 0, 0]) translate([0, 0, 60]) cube([400, 400, 100], center = true); }
piece("case", "printed plastic", "#5a6b3a") difference() { translate([0, yb, z0]) block(w, h, d - 14, 12); translate([0, yb - wall, z0 + wall]) block(w - 2*wall, h - 2*wall, d, 10); }
piece("door", "printed plastic", "#7f8f52") difference() { translate([0, f + 14, z0]) block(w, h, 14, 12); translate([0, f + 15, z0 + wall]) block(w - 2*wall, h - 2*wall, 15 - wall, 10); front(0, h*0.8, f) cube([w*0.68, h*0.24, 20], center = true); }
piece("light window", "clear plastic", "#4a3038") front(0, h*0.8, f + 6) cube([w*0.68, h*0.24, 4], center = true);
for (r = [0 : rows - 1], i = [0 : 6]) piece("infrared LED", "bought", "#c94a5a") front((i - 3)*w*0.088, h*0.8 + (r - (rows - 1)/2)*h*0.2/rows, f + 8) translate([0, 0, -6]) cylinder(d = 5, h = 6);
piece("light board", "bought", "#1f6f4a") front(0, h*0.8, f + 16) cube([w*0.74, h*0.27, 4], center = true);
piece("camera", "bought", "#26282c") front(0, h*0.5, f) { difference() { cylinder(d = 38, h = 6); translate([0, 0, 2]) cylinder(d1 = 20, d2 = 33, h = 5); } translate([0, 0, -26]) cylinder(d = 30, h = 26); translate([0, 0, 1]) scale([1, 1, 0.4]) sphere(d = 18); }
piece("motion sensor", "bought", "#eef0ea") front(0, h*0.2, f) { difference() { scale([1, 0.8, 0.42]) sphere(d = 42); translate([0, 0, -40]) cube(80, center = true); for (i = [-2 : 2]) translate([i*7, 0, 9]) cube([1.2, 50, 12], center = true); } translate([0, 0, -12]) cube([32, 24, 24], center = true); }
piece("battery box", "bought", "#26282c") translate([w*0.02, yb - wall - 8, z0 + h*0.3]) cube([62, 16, 58], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, yb - wall - 4, z0 + h*0.72]) cube([51, 8, 21], center = true);
piece("latch", "bought", "#c3c8cc") translate([-w/2 - 2.5, f + 14, z0 + h*0.5]) cube([5, 22, 26], center = true);
for (z = [0.3, 0.72]) piece("strap", "cloth", "#2b2e33") translate([0, 0, z0 + h*z]) difference() { hull() { cylinder(d = log + 14, h = 24, center = true); translate([0, yb - 14, 0]) cube([w + 6, 16, 24], center = true); } hull() { cylinder(d = log + 9, h = 40, center = true); translate([0, yb - 14, 0]) cube([w, 16, 40], center = true); } translate([0, yb - 60, 0]) cube([w + 90, 90, 60], center = true); }
