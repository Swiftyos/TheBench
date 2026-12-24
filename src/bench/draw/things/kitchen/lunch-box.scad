// Lunch box
// also: lunchbox, lunch pail, workman's lunch box, sandwich box
// A box folded from thin steel, with a round lid that holds a flask. Two catches keep it shut and you carry it by the handle on top.
place("desk");
length = 260;     // how long it is
width = 125;      // how wide it is
height = 125;     // how high the box is
sheet = 1.5;      // how thick the steel is
handle = 120;     // how long the handle is
round_ = 14;      // how round the corners are
L = length; r = width/2; H = height; f = -r;
module outline(o) offset(round_ - o) square([L - 2*round_, width - 2*round_], center = true);
piece("box", "steel", "#d8342c") difference() { linear_extrude(H) outline(0); translate([0, 0, sheet]) linear_extrude(H) outline(sheet); }
opens([0, r, H], [1, 0, 0], by = -100) {
  piece("round lid", "steel", "#d8342c") translate([0, 0, H]) difference() {
    intersection() { linear_extrude(r) outline(0); scale([1, 1, 0.86]) rotate([0, 90, 0]) cylinder(r = r, h = L + 2, center = true); }
    translate([0, 0, -1]) intersection() { linear_extrude(r) outline(sheet); scale([1, 1, 0.86]) rotate([0, 90, 0]) cylinder(r = r - sheet, h = L + 2, center = true); }
  }
  for (s = [-1, 1]) piece("handle bracket", "bought", "#c3c7cb") translate([s*handle/2, 0, H + r*0.86 - 1.5]) { translate([-9, -9, 0]) cube([18, 18, 5]); translate([0, 0, 9]) rotate([0, 90, 0]) cylinder(d = 11, h = 7, center = true); }
  piece("handle", "bought", "#26282c") translate([0, 0, H + r*0.86 + 7.5]) { for (s = [-1, 1]) hull() { translate([s*(handle/2 - 6), 0, 0]) sphere(d = 8); translate([s*(handle/2 - 16), 0, 24]) sphere(d = 10); } hull() for (s = [-1, 1]) translate([s*(handle/2 - 20), 0, 25]) sphere(d = 17); }
}
for (s = [-1, 1]) piece("catch", "bought", "#c3c7cb") translate([s*L*0.27, f - 2.5, H - 14]) { cube([22, 5, 34], center = true); translate([0, -4, 4]) rotate([0, 90, 0]) cylinder(d = 7, h = 26, center = true); translate([0, -4, -12]) cube([14, 4, 14], center = true); }
for (s = [-1, 1]) piece("hinge", "bought", "#8a8d90") translate([s*L*0.27, r + 3, H]) rotate([0, 90, 0]) cylinder(d = 6, h = 34, center = true);
piece("name label", "paper", "#fff7e6") translate([0, f, H*0.42]) rotate([90, 0, 0]) linear_extrude(0.5) difference() { offset(4) square([92, 34], center = true); }
piece("writing", "paper", "#23262a") translate([0, f - 0.5, H*0.42 - 9]) rotate([90, 0, 0]) linear_extrude(0.5) text("LUNCH", size = 18, halign = "center");
