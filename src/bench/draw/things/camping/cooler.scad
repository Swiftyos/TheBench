// Cooler
// also: cool box, ice box, ice chest, picnic cooler, esky
// Thick foam between a plywood box and a smooth lining keeps the warmth out, so ice lasts all day. The tap lets the melted water out.
place("outside");
length = 620;     // how long the box is
deep = 400;       // how deep it is, front to back
height = 380;     // how high the box is
ply = 9;          // how thick the plywood is
foam = 30;        // how thick the foam is
open = 68;        // how far open the lid stands, degrees
bottles = 4;      // how many bottles are inside
W = length/2; D = deep/2; t = ply + foam; c = "#2f8fa0"; white = "#f4f6f4"; steel = "#c9ced3"; oak = "#d9a566"; iw = length - 2*t; id = deep - 2*t; zb = 24; z0 = zb + t; ih = height - t;
translate([0, 0, zb]) {
  piece("bottom", "plywood", c) translate([0, 0, ply/2]) cube([length - 2*ply, deep - 2*ply, ply], center = true);
  for (s = [-1, 1]) { piece("end", "plywood", c) translate([s*(W - ply/2), 0, height/2]) cube([ply, deep, height], center = true); piece(s < 0 ? "front" : "back", "plywood", c) translate([0, s*(D - ply/2), height/2]) cube([length - 2*ply, ply, height], center = true);
    piece("end foam", "foam", "#f2ead0") translate([s*(W - ply - foam/2), 0, t + ih/2]) cube([foam, deep - 2*ply, ih], center = true); piece("side foam", "foam", "#f2ead0") translate([0, s*(D - ply - foam/2), t + ih/2]) cube([iw, foam, ih], center = true);
    piece("handle block", "hardwood", oak) translate([s*(W + 11), 0, height*0.72]) difference() { cube([22, 170, 44], center = true); for (y = [-60, 60]) translate([0, y, 0]) cylinder(d = 12, h = 90, center = true); }
    piece("rope handle", "rope", "#f2ead8") for (i = [0 : 5]) hull() for (j = [i, i + 1]) translate([s*(W + 11), -60*cos(j*30), height*0.72 - 21 - 62*sin(j*30)]) sphere(d = 12, $fn = 8); for (y = [-60, 60]) piece("knot", "rope", "#f2ead8") translate([s*(W + 11), y, height*0.72 + 22 + 9]) sphere(d = 24, $fn = 10); }
  piece("bottom foam", "foam", "#f2ead0") translate([0, 0, ply + foam/2]) cube([length - 2*ply, deep - 2*ply, foam], center = true);
  piece("lining", "aluminium", white) translate([0, 0, t]) difference() { translate([0, 0, ih/2]) cube([iw, id, ih], center = true); translate([0, 0, ih/2 + 1.5]) cube([iw - 3, id - 3, ih], center = true); translate([W*0.6, 0, 22]) rotate([90, 0, 0]) cylinder(d = 14, h = deep); }
  piece("drain tap", "bought", "#e4572e") translate([W*0.6, -D, t + 22]) rotate([90, 0, 0]) { cylinder(d = 34, h = 12, $fn = 20); translate([0, 0, -t - 1]) cylinder(d = 14, h = 60); translate([0, 0, 24]) cylinder(d = 26, h = 16, $fn = 6); }
  piece("ice", "bought", "#cfe9f3") translate([0, 0, t + 1.5]) { translate([0, 0, 45]) cube([iw - 3, id - 3, 90], center = true); for (i = [0 : 6], j = [0 : 3]) translate([(i - 3)*iw/7.6, (j - 1.5)*id/4.6, 88]) rotate([i*31, j*47, i*j*20]) cube(38, center = true); }
  for (i = [0 : bottles - 1]) piece("bottle", "bought", i % 2 == 0 ? "#3f9f58" : "#e4a93c") translate([((i + 0.5)/bottles - 0.5)*iw*0.9, (i % 2 - 0.5)*id*0.36, t + 40]) { cylinder(d = 66, h = 150, $fn = 20); translate([0, 0, 150]) cylinder(d1 = 66, d2 = 27, h = 45, $fn = 20); translate([0, 0, 190]) cylinder(d = 27, h = 45, $fn = 16); }
  for (x = [-0.6, 0.6]) piece("hinge", "bought", steel) translate([x*W, D + 1.5, height - 14]) cube([60, 3, 36], center = true);
  piece("catch", "bought", steel) translate([0, -D - 3, height - 40]) { cube([44, 6, 50], center = true); translate([0, -5, 10]) cube([24, 8, 24], center = true); }
  opens([0, D, height], [1, 0, 0], by = open) translate([0, D, height]) rotate([-open, 0, 0]) translate([0, -D, 0]) { piece("top", "plywood", white) translate([0, 0, foam - 8 + ply/2]) cube([length, deep, ply], center = true); piece("top foam", "foam", "#f2ead0") translate([0, 0, (foam - 8)/2 - 6]) cube([iw - 14, id - 14, foam - 8 + 12], center = true);
    for (s = [-1, 1]) { piece("top edge", "wood", white) translate([0, s*(D - 11), (foam - 8)/2]) cube([length, 22, foam - 8], center = true); piece("top end", "wood", white) translate([s*(W - 11), 0, (foam - 8)/2]) cube([22, deep - 44, foam - 8], center = true); } }
}
for (x = [-1, 1], y = [-1, 1]) piece("rubber foot", "rubber", "#2b2d30") translate([x*(W - 60), y*(D - 60), 0]) cylinder(d1 = 40, d2 = 48, h = zb);
