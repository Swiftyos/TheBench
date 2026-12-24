// Pinhole camera
// also: box camera, camera obscura, lensless camera, cardboard camera, film camera
// It has no lens and no battery. Lift the shutter, and light comes through a hole as thin as a needle and draws a picture on the paper at the back.
place("desk");
width = 150;      // how wide the box is
height = 108;     // how high the box is
depth = 88;       // how deep the box is
board = 6;        // how thick the wood is
plate = 34;       // how wide the brass plate is
w = max(width, 116); h = max(height, 84); d = max(depth, 60); f = -d/2; iw = w - 2*board; ih = h - 2*board; p = min(plate, h*0.5);
for (s = [-1, 1]) piece("side", "plywood", "#d8ac74") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h], center = true);
for (s = [-1, 1]) piece("top and bottom", "plywood", "#c99a62") translate([0, 0, h/2 + s*(h - board)/2]) cube([iw, d, board], center = true);
piece("front", "plywood", "#26282c") translate([0, f + board/2, h/2]) difference() { cube([iw, board, ih], center = true); rotate([90, 0, 0]) cylinder(d = 14, h = 40, center = true); }
piece("brass plate", "brass", "#e0b23c") translate([0, f, h/2]) rotate([90, 0, 0]) linear_extrude(1) difference() { square([p*1.5, p*1.2], center = true); circle(d = 1.2); }
for (s = [-1, 1]) piece("shutter guide", "wood", "#7a4a2a") translate([s*(p*0.75 + 5), f - 4, h/2 + 6]) difference() { cube([10, 8, h*0.72], center = true); translate([-s*3.5, 1.5, 0]) cube([4, 5.2, h], center = true); }
slides([0, 0, 1], by = p) piece("shutter", "plywood", "#e4572e") { translate([0, f - 2.6, h/2 + p*0.14]) cube([p*1.5 + 5, 3, p*1.2], center = true); translate([0, f - 2.6, h/2 + p*0.74 + 8]) cube([14, 3, 18], center = true); translate([0, f - 6, h/2 + p*0.74 + 12]) rotate([90, 0, 0]) cylinder(d = 11, h = 5, center = true); }
piece("photo paper", "paper", "#fbf8f0") translate([0, d/2 - board - 0.5, h/2]) cube([iw, 1, ih], center = true);
piece("back", "plywood", "#26282c") translate([0, d/2 - board/2, h/2]) cube([iw, board, ih], center = true);
piece("viewfinder", "bought", "#c3c8cc") translate([0, 0, h]) { translate([0, f + 12, 0]) difference() { translate([0, 0, 11]) cube([36, 2, 22], center = true); translate([0, 0, 12]) cube([29, 9, 15], center = true); } translate([0, d/2 - 14, 0]) difference() { translate([0, 0, 9]) cube([14, 2, 18], center = true); translate([0, 0, 12]) rotate([90, 0, 0]) cylinder(d = 5, h = 9, center = true); } translate([0, -1, 0.8]) cube([10, d - 24, 1.6], center = true); }
for (s = [-1, 1]) piece("strap ring", "bought", "#c3c8cc") translate([s*(w/2 + 5), 0, h*0.78]) rotate([90, 0, 0]) rotate_extrude() translate([5, 0]) circle(d = 2.4);
piece("neck strap", "leather", "#7a4a2a") { n = 12; for (i = [0 : n - 1]) hull() { translate([-(w/2 + 5)*cos(i*180/n) - 0, 10*sin(i*180/n), h*0.78 + 5 + 74*sin(i*180/n)]) cube([3, 12, 2.4], center = true); translate([-(w/2 + 5)*cos((i + 1)*180/n), 10*sin((i + 1)*180/n), h*0.78 + 5 + 74*sin((i + 1)*180/n)]) cube([3, 12, 2.4], center = true); } }
