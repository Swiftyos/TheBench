// Tissue box cover
// also: tissue holder, tissue box, tissue dispenser, wooden tissue box
// A box with no bottom that drops over a cardboard box of tissues. They come out through a long rounded slot in the top.
place("desk");
width = 145;      // how wide it is
height = 150;     // how high it is
board = 6;        // how thick the wood is
slot = 70;        // how long the slot is
opening = 32;     // how wide the slot is
arch = 14;        // how high the arch at the bottom is
b = board; t = height - b; n = 3;
module panel(w) linear_extrude(b, center = true) difference() { translate([-w/2, 0]) square([w, t]); translate([0, 0]) scale([1, arch/(w*0.3)]) circle(d = w*0.6); }
for (s = [-1, 1]) { piece(s < 0 ? "front" : "back", "plywood", "#3f8f9c") translate([0, s*(width - b)/2, 0]) rotate([90, 0, 0]) panel(width); piece("side", "plywood", "#4fa0ad") translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) panel(width - 2*b); }
for (x = [-1, 1], y = [-1, 1]) piece("corner block", "wood", "#e2b877") translate([x*(width/2 - b - 6), y*(width/2 - b - 6), t - 20]) cube([12, 12, 40], center = true);
piece("top", "plywood", "#f0d9a8") translate([0, 0, t]) linear_extrude(b) difference() { offset(5) square(width - 2, center = true); hull() for (s = [-1, 1]) translate([s*(slot - opening)/2, 0]) circle(d = opening); }
piece("box of tissues", "bought", "#d98ca0") translate([0, 0, (t - 12)/2]) cube([width - 2*b - 26, width - 2*b - 26, t - 12], center = true);
piece("tissue", "bought", "#ffffff") translate([0, 0, t - 12]) difference() { hull() { linear_extrude(1) scale([1, 0.35]) circle(d = slot*0.62); translate([0, 0, 38]) linear_extrude(1) scale([1, 0.5]) circle(d = slot*0.6); translate([-slot*0.62, 4, 92]) sphere(d = 4); translate([slot*0.34, -6, 112]) sphere(d = 4); translate([slot*0.7, 8, 74]) sphere(d = 4); } hull() { translate([0, 0, 64]) sphere(d = 4); translate([-slot*0.45, 2, 100]) sphere(d = 26); translate([slot*0.3, 0, 116]) sphere(d = 30); translate([slot*0.6, 6, 90]) sphere(d = 18); } }
