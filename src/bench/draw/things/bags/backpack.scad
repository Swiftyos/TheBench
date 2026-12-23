// Backpack
// also: rucksack, school bag, day pack, knapsack
// A cloth bag worn on the back, with two padded straps, a big pocket that zips and a smaller one in front.
place("body");
width = 300;      // how wide it is
height = 430;     // how high it is
depth = 140;      // how deep the main pocket is
pocket = 200;     // how high the front pocket is
strap = 60;       // how wide the straps are
cloth = 3;        // how thick the cloth is
module pouch(w, h, d, r) hull() for (s = [-1, 1]) { translate([s*(w/2 - r), 0, r*0.5]) rotate([90, 0, 0]) cylinder(r = r*0.5, h = d*0.86, center = true); translate([s*(w/2 - r*0.6), 0, r*0.5]) rotate([90, 0, 0]) cylinder(r = r*0.5, h = d, center = true); translate([s*(w/2 - r*1.5), 0, h - r*1.5]) rotate([90, 0, 0]) cylinder(r = r*1.5, h = d*0.8, center = true); }
piece("main bag", "canvas", "#3d5a80") difference() { pouch(width, height, depth, 50); translate([0, 0, cloth]) pouch(width - 2*cloth, height - 2*cloth, depth - 2*cloth, 48); }
piece("front pocket", "canvas", "#ee6c4d") translate([0, -depth/2 - 24, 30]) difference() { pouch(width*0.78, pocket, 50, 34); translate([0, 0, cloth]) pouch(width*0.78 - 2*cloth, pocket - 2*cloth, 50 - 2*cloth, 32); }
piece("zip", "bought", "#e9e6df") translate([0, 0, height - 75]) rotate([90, 0, 0]) translate([0, 0, depth*0.22]) linear_extrude(8) difference() { offset(2.5) hull() for (s = [-1, 1]) translate([s*(width/2 - 75), 0]) circle(r = 75); hull() for (s = [-1, 1]) translate([s*(width/2 - 75), 0]) circle(r = 75); translate([-width, -150]) square([width*2, 130]); }
piece("handle", "canvas", "#293241") translate([0, depth*0.3, height - 6]) rotate([90, 0, 0]) rotate_extrude(angle = 180) translate([34, 0]) square([5, 24], center = true);
for (s = [-1, 1]) piece("shoulder strap", "canvas", "#293241") translate([s*width*0.24, 0, 0]) rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() {
  hull() { translate([depth*0.38, height*0.86]) circle(d = 40); translate([depth*0.38 + 90, height*0.62]) circle(d = 60); translate([depth*0.38, height*0.1]) circle(d = 40); }
  offset(-9) hull() { translate([depth*0.38, height*0.86]) circle(d = 40); translate([depth*0.38 + 90, height*0.62]) circle(d = 60); translate([depth*0.38, height*0.1]) circle(d = 40); }
}
