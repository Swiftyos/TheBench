// Wreath
// also: christmas wreath, door wreath, leaf wreath, holly wreath
// Three rows of folded green felt leaves on a ring of willow, with red berries and a big red bow. It hangs on the front door.
place("wall");
across = 420;     // how wide it is
leaves = 12;      // how many leaves there are in each row
leaf = 125;       // how long the leaves are
ring = 20;        // how thick the ring is
bow = 220;        // how wide the bow is
R = across/2 - leaf*0.55; red = "#d8262c"; half = [[0, 0], [0.15, 0.06], [0.24, 0.22], [0.25, 0.42], [0.18, 0.7], [0, 1]];
module fold(L, wide = 1) rotate([90, 0, 0]) for (s = [-1, 1]) rotate([0, s*20, 0]) linear_extrude(2.5) polygon([for (p = half) [s*(p[0] == 0 ? -1 : p[0]*L*wide), p[1]*L]]);   // a leaf folded along its middle, pointing up
piece("ring", "wood", "#7a5534") rotate([90, 0, 0]) rotate_extrude() translate([R, 0]) circle(d = ring);
for (i = [0 : leaves - 1]) rotate([0, i*360/leaves, 0]) {
  piece("outer leaf", "felt", "#2f7a45") translate([0, 2, R + ring*0.3]) rotate([0, 48, 0]) rotate([6, 0, 0]) fold(leaf);
  piece("inner leaf", "felt", "#23603a") translate([0, 2, R - ring*0.3]) rotate([0, 128, 0]) rotate([6, 0, 0]) fold(leaf*0.8);
  piece("front leaf", "felt", "#57a35b") translate([0, -ring/2 - 1, R]) rotate([0, 80 + (i % 2)*16, 0]) rotate([12, 0, 0]) fold(leaf*0.86);
}
for (i = [0 : 4]) rotate([0, 60 + i*60, 0]) for (q = [[-11, -5], [11, -5], [0, 14]]) piece("berry", "bought", red) translate([q[0], -ring/2 - 19, R + q[1]]) sphere(d = 23);
translate([0, -ring/2 - 34, -R]) {
  for (s = [0, 1]) mirror([s, 0, 0]) {
    piece("ribbon loop", "cloth", red) rotate([0, -12, 0]) rotate([90, 0, 0]) linear_extrude(40, center = true) difference() { r = bow*0.13; hull() { translate([12, 0]) circle(r = 7); translate([bow/2 - r, 0]) circle(r = r); } hull() { translate([12, 0]) circle(r = 4.5); translate([bow/2 - r, 0]) circle(r = r - 2.5); } translate([-20, -20]) square([32, 40]); }
    piece("ribbon end", "cloth", "#b51f26") rotate([0, -24, 0]) rotate([90, 0, 0]) linear_extrude(3, center = true) polygon([[-13, -4], [13, -4], [22, -bow*0.72], [0, -bow*0.62], [-22, -bow*0.72]]);
  }
  piece("ribbon knot", "cloth", red) scale([1, 1.1, 1]) sphere(d = 40);
}
