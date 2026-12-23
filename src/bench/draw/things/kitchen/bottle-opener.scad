// Wall bottle opener
// also: bottle opener, cap opener, beer opener, soda opener
// Hook the cap under the metal tooth and push the bottle down. The cap drops into the box underneath.
place("wall");
width = 130;      // how wide the board is
height = 330;     // how high the board is
board = 20;       // how thick the board is
box = 90;         // how high the box is
deep = 62;        // how deep the box is
b = board; f = -b; z = height*0.74; t = 9;
piece("back board", "hardwood", "#8a4f26") rotate([90, 0, 0]) linear_extrude(b) difference() { hull() { translate([-width/2, 0]) square([width, 10]); for (s = [-1, 1]) translate([s*(width/2 - 22), height - 22]) circle(r = 22); } translate([0, height - 20]) circle(d = 9); }
piece("opener", "bought", "#c9ced3") {
  translate([0, f, z]) rotate([90, 0, 0]) linear_extrude(4) hull() { translate([0, 24]) circle(r = 18); translate([0, -20]) circle(r = 24); }
  translate([0, f - 2, z - 6]) rotate([90, 0, 0]) difference() { linear_extrude(24) difference() { circle(r = 24); circle(r = 17); translate([-40, -60]) square([80, 60]); } }
  translate([0, f - 2, z - 10]) rotate([90, 0, 0]) linear_extrude(12) hull() { translate([-9, -6]) square([18, 4]); translate([-5, 0]) square([10, 4]); }
}
for (s = [-1, 1]) piece("box side", "plywood", "#e0b878") translate([s*(width - t)/2, f - deep/2, box/2]) cube([t, deep, box], center = true);
piece("box front", "plywood", "#d8342c") translate([0, f - deep - t/2, box/2]) cube([width, t, box], center = true);
piece("box bottom", "plywood", "#e0b878") translate([0, f - deep/2, t/2]) cube([width - 2*t, deep, t], center = true);
piece("letters", "card", "#fff7e6") translate([0, f - deep - t, box*0.36]) rotate([90, 0, 0]) linear_extrude(1) text("CAPS", size = width*0.22, halign = "center");
for (q = [[-26, 0, 8], [22, 0, -8]]) piece("bottle cap", "bought", q[2] > 0 ? "#f2b632" : "#2f7fd0") translate([q[0], f - deep/2 + q[2]*0.5, t + 0.1]) cylinder(d1 = 29, d2 = 25, h = 7, $fn = 18);
