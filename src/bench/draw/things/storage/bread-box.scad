// Bread box
// also: bread bin, bread keeper, roll top bread box
// The slatted front is one curved door. It turns back over the bread and disappears under the top.
place("desk");
width = 420;      // how wide it is
radius = 150;     // how round the front is
low = 70;         // how high the front rail is
board = 12;       // how thick the sides are
slats = 9;        // how many slats there are in the door
strip = 9;        // how thick the slats are
holds(4, "two loaves", "bottom");
b = board; R = radius; in = width - 2*b; height = low + R; ri = R - strip - 3; ang = 92/slats; wood = "#d9a35f"; p = 6;
for (s = [-1, 1]) piece("side", "plywood", wood) translate([s*(width - b)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(b, center = true) { translate([-R, 0]) square([2*R, low]); intersection() { translate([0, low]) circle(r = R, $fn = 120); translate([-R, low]) square([R, R]); } translate([-0.1, low - 0.1]) square([R + 0.1, R + 0.1]); }
piece("bottom", "plywood", wood) translate([0, 0, 6]) cube([in, 2*R, 12], center = true);
piece("back", "plywood", wood) translate([0, R - 4.5, 12 + (height - 12)/2]) cube([in, 9, height - 12], center = true);
piece("top", "plywood", wood) translate([0, R/2 + 2, height - 4.5 + 9]) linear_extrude(9, center = true) offset(5) square([width - 4, R - 6], center = true);
piece("front rail", "plywood", wood) translate([0, -R + 6, 12 + (low - 16)/2]) cube([in, 12, low - 16], center = true);
piece("name", "plywood", "#7a3f22") translate([0, -R, low/2 + 3]) rotate([90, 0, 0]) linear_extrude(3) text("BREAD", size = 32, halign = "center", valign = "center");
for (s = [-1, 1]) piece("pivot bolt", "bought", "#c9a227") translate([s*(in/2 + b/2 - 1), 0, low]) rotate([0, 90, 0]) cylinder(d = 8, h = b + 2*p + 6, center = true);
opens([0, 0, low], [1, 0, 0], by = -88) translate([0, 0, low]) {
  for (s = [-1, 1]) piece("door end", "plywood", "#c98f52") translate([s*(in/2 - p/2 - 1.2), 0, 0]) rotate([90, 0, 90]) linear_extrude(p, center = true) union() { intersection() { circle(r = ri, $fn = 120); rotate(88) square([R, R]); } circle(d = 40); }
  for (i = [0 : slats - 1]) piece("slat", "plywood", i % 2 ? "#c98f52" : "#b87c42") rotate([90, 0, 90]) linear_extrude(in - 3, center = true) rotate(90 + (i + 0.5)*ang) translate([ri*cos(ang/2) - 0.1, 0]) translate([0, -ri*sin(ang/2) - 0.7]) square([strip, 2*ri*sin(ang/2) + 1.4]);
  piece("door handle", "hardwood", "#7a3f22") rotate([90, 0, 90]) linear_extrude(150, center = true) rotate(90 + (slats - 0.5)*ang) translate([ri*cos(ang/2) + strip - 0.1, -7]) offset(2) offset(-2) square([16, 14]);
}
