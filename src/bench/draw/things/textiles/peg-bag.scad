// Peg bag
// also: clothes peg bag, clothespin bag, laundry peg holder
// A cloth bag on a coat hanger that slides along the washing line and holds the pegs. You reach in through the opening at the front.
place("hung");
wide = 330;       // how wide it is
high = 300;       // how high the bag is
deep = 70;        // how deep it is, front to back
hole = 170;       // how wide the opening is
edge = 14;        // how wide the bound edge is
pegs = 9;         // how many pegs you can see
cloth = 3;        // how thick the cloth is
a = wide/2; sh = high*0.72; blue = "#4d8fbf"; cream = "#fbf1dc"; coral = "#ef6f51"; zh = high*0.66;
/* Seen from the front: sloping shoulders like the hanger, round corners at the bottom. */
module shape(o) offset(o + 0.001) hull() { for (s = [-1, 1]) { translate([s*(a - 40), 40]) circle(r = 40); translate([s*(a - 14), sh]) circle(r = 14); } translate([0, high - 14]) circle(r = 14); }
module bag(o) hull() { translate([0, deep*0.5 + o*0.6, 0]) rotate([90, 0, 0]) linear_extrude(deep + 1.2*o) offset(-14) shape(o); translate([0, deep*0.24, 0]) rotate([90, 0, 0]) linear_extrude(deep*0.48) shape(o); }
module mouth(o) translate([0, 0, zh]) rotate([90, 0, 0]) linear_extrude(400) offset(o) scale([1, 0.62]) circle(d = hole);
holds(2, "pegs", "bag");
piece("bag", "canvas", blue) difference() { bag(0); bag(-cloth); mouth(edge); translate([0, 0, high]) cylinder(d = 9, h = 30, center = true); }
piece("bound edge", "cotton", coral) difference() { intersection() { bag(1); mouth(edge - 0.01); } bag(-cloth); mouth(0.01); }
/* Stripes sewn across the bottom half. */
for (i = [0 : 2]) piece("stripe", "cotton", cream) difference() { intersection() { bag(1.4); translate([-wide, -deep*2, high*0.1 + i*high*0.1]) cube([2*wide, 4*deep, high*0.045]); } bag(0); mouth(edge); }
piece("hanger", "wood", "#c08a4e") rotate([90, 0, 0]) linear_extrude(12, center = true) intersection() { shape(-cloth); difference() { polygon([[-a, sh - 18], [0, high - 12], [a, sh - 18], [a, sh + 40], [0, high + 40], [-a, sh + 40]]); } }
piece("hook", "bought", "#c9ced4") translate([0, 0, high - 14]) { cylinder(d = 5, h = 50); translate([20, 0, 50]) rotate([90, 0, 0]) rotate(-50) rotate_extrude(angle = 230) translate([20, 0]) circle(d = 5); }
/* The pegs lie in a heap, just inside the opening. */
for (i = [0 : pegs - 1]) let(k = i - (pegs - 1)/2, col = ["#ffd23f", "#e4344f", "#37b36b", "#e8c78d"][i%4]) piece("peg", "bought", col) translate([k*hole*0.84/pegs, 0, 0]) translate([0, 4*(i%2 ? 1 : -1), zh - hole*0.31 - 38 + 9*cos(k*24)]) rotate([0, k*3, 0]) { for (s = [-1, 1]) translate([s*3.2, 0, 26]) cube([5, 9, 72], center = true); translate([0, 0, 30]) cube([4, 9, 14], center = true); }
piece("heap of pegs", "bought", "#e8c78d") intersection() { bag(-cloth - 0.01); translate([-wide, -deep, 0]) cube([2*wide, 2*deep, zh - hole*0.31 - 47]); }
