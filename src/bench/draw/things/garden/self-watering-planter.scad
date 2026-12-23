// Self-watering planter
// also: self watering pot, sub-irrigated planter, wicking pot, reservoir planter
// The pot stands in a tub of water. Two wicks draw the water up into the soil, and you fill the tub through the pipe.
place("floor");
width = 360;      // how wide it is
depth = 300;      // how deep it is
tub = 130;        // how high the water tub is
pot = 260;        // how high the pot is
wall = 3;         // how thick the plastic is
water = 80;       // how deep the water is
pipe = 32;        // how wide the filling pipe is
px = -width/2 + 44; py = -depth/2 + 44; base = tub - 18; top = base + pot;
module slab(w, d, h, r) linear_extrude(h) offset(r) square([w - 2*r, d - 2*r], center = true);
module leaf(l, up, a) rotate(a) rotate([up, 0, 0]) linear_extrude(4) polygon([[0, 0], [l*0.22, l*0.5], [0, l], [-l*0.22, l*0.5]]);
piece("water tub", "clear plastic", "#a9d8ea") difference() { slab(width, depth, tub, 30); translate([0, 0, wall]) slab(width - 2*wall, depth - 2*wall, tub, 27); }
piece("water", "water", "#3a8fc4") translate([0, 0, wall]) slab(width - 2*wall, depth - 2*wall, water, 27);
piece("pot", "printed plastic", "#f2efe6") difference() {
  union() { translate([0, 0, base]) slab(width - 2*wall - 1, depth - 2*wall - 1, pot, 26); translate([0, 0, tub]) slab(width + 8, depth + 8, 12, 34); translate([0, 0, top - 14]) slab(width + 8, depth + 8, 14, 34); }
  translate([0, 0, base + wall]) slab(width - 4*wall - 1, depth - 4*wall - 1, pot, 23);
  for (x = [-0.05, 0.27]) translate([x*width, 0, base]) cylinder(d = 14, h = 20, center = true);
  translate([px, py, base]) cylinder(d = pipe, h = 20, center = true);
}
piece("filling pipe", "PVC pipe", "#d9d6cc") translate([px, py, wall + 8]) difference() { cylinder(d = pipe, h = top + 40 - wall); translate([0, 0, -1]) cylinder(d = pipe - 4, h = top + 60); }
piece("cap", "printed plastic", "#2f8fb5") translate([px, py, top + 48]) cylinder(d = pipe + 10, h = 14);
for (x = [-0.05, 0.27]) piece("wick", "rope", "#f7f4ea") translate([x*width, 0, wall + 2]) cylinder(d = 14, h = base + 70);
piece("soil", "soil", "#4a3626") translate([0, 0, base + wall]) slab(width - 4*wall - 1, depth - 4*wall - 1, pot - 40, 23);
piece("stake", "bamboo", "#c9a56b") translate([width*0.12, 20, top - 180]) cylinder(d = 12, h = 760);
piece("tomato plant", "bought", "#3f8f4f") translate([width*0.12, 5, top - 50]) { cylinder(d = 14, h = 520, $fn = 8); for (k = [0 : 11]) translate([0, 0, 70 + k*38]) leaf(210 - k*8, 25, k*137); }
for (k = [0 : 6]) piece("tomato", "bought", "#e4372e") translate([width*0.12, 5, top + 60 + k*42]) rotate(k*137 - 80) translate([28, 0, 0]) sphere(d = 46, $fn = 16);
