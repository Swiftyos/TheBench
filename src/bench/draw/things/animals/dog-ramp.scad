// Dog ramp
// also: pet ramp, dog stairs ramp, ramp for sofa, ramp for bed
// A gentle carpeted slope up to a sofa or bed, for a short or old dog. The back leg folds, so it stores flat.
place("floor");
length = 1250;    // how long the ramp is
width = 400;      // how wide the ramp is
height = 450;     // how high the top is
cleats = 6;       // how many strips there are to grip
board = 24;       // how thick the boards are
rail = 69;        // how high the side rails are
holds(40, "a big dog", "ramp board");
a = asin((height - 20)/length); xb = length*cos(a)/2; k = length - 150;
translate([0, -xb, 0]) rotate([a, 0, 0]) {
  piece("ramp board", "plywood", "#d9b382") translate([0, length/2, rail - board/2 - 12]) cube([width, length, board], center = true);
  for (s = [-1, 1]) piece("side rail", "wood", "#c79a63") translate([s*(width/2 + 13.5), 0, 0]) rotate([90, 0, 90]) linear_extrude(27, center = true) polygon([[0, 0], [length, 0], [length, rail], [20, rail], [0, rail - 20]]);
  piece("carpet", "felt", "#5f8f8a") translate([0, length/2 + 6, rail - 10]) cube([width - 4, length - 14, 4], center = true);
  for (i = [0 : cleats - 1]) piece("grip strip", "wood", "#f2ead8") translate([0, length*(i + 0.7)/(cleats + 0.4), rail - 3]) cube([width - 60, 20, 10], center = true);
}
zl = k*sin(a) + 12*cos(a); yl = -xb + k*cos(a) - 12*sin(a);
opens([0, yl, zl], [1, 0, 0], by = -80) {
  for (s = [-1, 1]) piece("leg", "wood", "#8a5a34") translate([s*(width/2 - 13.5), 0, 0]) rotate([90, 0, 90]) linear_extrude(27, center = true) hull() { translate([yl, zl]) circle(r = 22); translate([yl - 22, 0]) square([44, 1]); }
  piece("leg bar", "wood", "#8a5a34") translate([0, yl, 90]) cube([width - 54, 27, 44], center = true);
}
