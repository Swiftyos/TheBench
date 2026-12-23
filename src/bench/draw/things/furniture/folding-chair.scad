// Folding chair
// also: fold up chair, wooden folding chair, spare chair, event chair
// Two frames cross like scissors under a slatted seat. Lift the front of the seat and the whole chair folds flat.
place("floor");
width = 440;      // how wide it is
seat = 440;       // how high the seat is
back = 830;       // how high the back is
depth = 380;      // how deep the seat is
bar = 38;         // how wide the bars are
slats = 5;        // how many slats there are in the seat
holds(110, "a person", "seat slat");
t = 20; x1 = width/2 - t/2; x2 = x1 - t - 1; f = -215; h = 235; rise = 420/back; rail = seat - 18 - 16;
function ay(z) = f + z*rise;
function lx(a, b) = [a, b];
top = [-depth/2 + 25, rail - 14]; low = [h, bar/2]; slope = (low[0] - top[0])/(top[1] - low[1]);
cz = (h + slope*bar/2 - f)/(rise + slope); 
module stick(p, q, w = bar) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { translate(p) circle(d = w); translate(q) circle(d = w); }
for (s = [-1, 1]) piece("back bar", "wood", "#c08a4d") translate([s*x1, 0, 0]) stick([ay(bar/2), bar/2], [ay(back - bar/2), back - bar/2]);
piece("front stretcher", "wood", "#c08a4d") translate([0, ay(120), 120]) rotate([0, 90, 0]) cylinder(d = 20, h = 2*x1, center = true);
for (z = [back - 60, back - 165]) piece("back slat", "wood", "#d9654f") translate([0, ay(z), z]) rotate([-atan(rise), 0, 0]) cube([width - 2*t, 14, 72], center = true);
opens([0, ay(cz), cz], [1, 0, 0], by = 48) {
  for (s = [-1, 1]) piece("front bar", "wood", "#c08a4d") translate([s*x2, 0, 0]) stick(low, top);
  piece("back stretcher", "wood", "#c08a4d") translate([0, low[0] - slope*80, 120]) rotate([0, 90, 0]) cylinder(d = 20, h = 2*x2, center = true);
}
for (s = [-1, 1]) piece("pivot bolt", "bought", "#8a8d90") translate([s*(x1 + x2)/2, ay(cz), cz]) rotate([0, 90, 0]) cylinder(d = 8, h = 2*t + 8, center = true);
opens([0, ay(rail), rail], [1, 0, 0], by = 60) {
  for (s = [-1, 1]) piece("seat rail", "wood", "#c08a4d") translate([s*x2, 0, rail]) cube([t, depth, 32], center = true);
  for (i = [0 : slats - 1]) piece("seat slat", "wood", "#d9654f") translate([0, (i + 0.5)*depth/slats - depth/2, seat - 9]) cube([2*x2 + t, depth/slats - 8, 18], center = true);
}
for (s = [-1, 1]) piece("seat bolt", "bought", "#8a8d90") translate([s*(x1 + x2)/2, ay(rail), rail]) rotate([0, 90, 0]) cylinder(d = 8, h = 2*t + 8, center = true);
