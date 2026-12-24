// Cookie cutter
// also: biscuit cutter, gingerbread man cutter, pastry cutter, dough cutter
// A thin band in the outline of a gingerbread man. The thin edge cuts the dough and the wide rim at the back saves your hands.
place("hand");
size = 110;       // how high the man is
high = 20;        // how deep the cutter is
wall = 1.6;       // how thick the band is
rim = 4;          // how wide the rim you press on is
k = size/110;
module man() scale(k) union() {
  translate([0, 35]) circle(r = 20);
  hull() { translate([0, 6]) circle(r = 13); translate([0, -14]) circle(r = 14); }
  for (s = [-1, 1]) { hull() { translate([s*8, 8]) circle(r = 9); translate([s*38, 9]) circle(r = 9.5); } hull() { translate([s*8, -16]) circle(r = 10); translate([s*22, -46]) circle(r = 10); } }
}
piece("cutter", "printed plastic", "#e4372e") translate([0, high/2, 56*k]) rotate([90, 0, 0]) mirror([0, 0, 1]) translate([0, 0, -high]) {
  linear_extrude(high) difference() { offset(wall) man(); man(); }
  translate([0, 0, high - 3]) linear_extrude(3) difference() { offset(wall + rim) man(); man(); }
}
