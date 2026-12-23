// Drawer divider
// also: cutlery tray, drawer organizer, drawer insert, silverware tray, utensil tray
// A tray that drops into a kitchen drawer, with a long place for each kind of cutlery and a wide one across the back.
place("desk");
width = 360;      // how wide it is
depth = 440;      // how deep it is
height = 45;      // how high it is
places = 4;       // how many long places there are
cross = 95;       // how deep the place across the back is
wall = 9;         // how thick the walls are
holds(4, "a set of cutlery", "bottom");
b = wall; t = 6; in = width - 2*b; di = depth - 2*b; long = di - cross - t; pw = (in - (places - 1)*t)/places; z = 6; wood = "#d9a35f"; c = "#c3cbd0";
piece("bottom", "plywood", "#ecd2a4") translate([0, 0, z/2]) cube([in, di, z], center = true);
for (s = [-1, 1]) piece("side", "plywood", wood) translate([s*(width - b)/2, 0, height/2]) cube([b, depth, height], center = true);
for (s = [-1, 1]) piece(s < 0 ? "front" : "back", "plywood", wood) translate([0, s*(depth - b)/2, height/2]) cube([in, b, height], center = true);
piece("cross divider", "plywood", wood) translate([0, di/2 - cross - t/2, z + 14]) cube([in, t, 28], center = true);
if (places > 1) for (i = [1 : places - 1]) piece("long divider", "plywood", wood) translate([-in/2 + i*(pw + t) - t/2, -di/2 + long/2, z + 14]) rotate([90, 0, 90]) linear_extrude(t, center = true) difference() { square([long, 28], center = true); translate([0, 14]) scale([1, 0.12]) circle(d = long*0.86); }
module handle_(l) hull() { translate([0, -l + 8]) circle(d = 17); translate([0, 0]) circle(d = 8); }
module lay(i, n, h) translate([-in/2 + (i + 0.5)*(pw + t) - t/2, -di/2 + long*0.62, z + n*3.2]) linear_extrude(h) children();
for (n = [0 : 4]) {
  if (places > 0) piece("fork", "bought", c) lay(0, n, 3) { handle_(105); difference() { translate([0, 28]) scale([1, 1.5]) circle(d = 28); translate([-20, 34]) square([40, 60]); } translate([0, 32]) for (k = [-1.5 : 1 : 1.5]) translate([k*8 - 1.6 - k*0.6, 0]) square([3.4, 38]); translate([-13.5, 26]) square([27, 10]); }
  if (places > 1) piece("knife", "bought", c) lay(1, n, 3) { handle_(105); offset(2) offset(-2) polygon([[-9, 0], [6, 0], [8, 60], [4, 92], [-9, 78]]); }
  if (places > 2) piece("spoon", "bought", c) lay(2, n, 3) { handle_(105); translate([0, 34]) scale([0.66, 1]) circle(d = 62); }
  if (places > 3) piece("small spoon", "bought", "#d9a62e") lay(3, n, 3) translate([0, -20]) { handle_(80); translate([0, 22]) scale([0.66, 1]) circle(d = 44); }
}
piece("rolling pin", "bought", "#c98f52") translate([0, di/2 - cross/2, z + 21]) rotate([0, 90, 0]) { cylinder(d = 42, h = in*0.62, center = true); cylinder(d = 17, h = in*0.94, center = true); }
