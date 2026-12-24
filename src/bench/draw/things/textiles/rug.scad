// Rug
// also: carpet, floor rug, area rug, bedside rug, wool rug, hearth rug
// A thick woven rug with a border, three diamonds down the middle and a knotted fringe at each end.
place("floor");
width = 900;      // how wide it is
long = 1500;      // how long it is without the fringe
border = 90;      // how wide the border is
diamonds = 3;     // how many diamonds there are down the middle
fringe = 70;      // how long the fringe is
thick = 9;        // how thick the rug is
in = long - 3.4*border; d = in/diamonds; w = width - 3.4*border;
module mat(o) square([width - 2*o, long - 2*o], center = true);
module gem(k) polygon([[0, -d/2*k], [w/2*k, 0], [0, d/2*k], [-w/2*k, 0]]);
module row(k) for (i = [0 : diamonds - 1]) translate([0, -in/2 + (i + 0.5)*d]) gem(k);
piece("outer border", "wool", "#8c2f39") linear_extrude(thick) difference() { mat(0); mat(border); }
piece("inner border", "wool", "#f0d9a8") linear_extrude(thick) difference() { mat(border); mat(border*1.3); }
piece("ground", "wool", "#1f3b57") linear_extrude(thick) difference() { mat(border*1.3); row(0.96); }
for (i = [0 : diamonds - 1]) translate([0, -in/2 + (i + 0.5)*d]) {
  piece("diamond", "wool", "#c8553d") linear_extrude(thick) difference() { gem(0.96); gem(0.66); }
  piece("inner diamond", "wool", "#f0d9a8") linear_extrude(thick) difference() { gem(0.66); gem(0.34); }
  piece("middle", "wool", "#1f3b57") linear_extrude(thick) gem(0.34);
}
n = floor(width/30);
for (s = [0, 1]) piece("fringe", "yarn", "#f4ead2") rotate(s*180) translate([0, -long/2, 0]) linear_extrude(thick*0.6) { translate([-width/2, -10]) square([width, 10]); for (i = [0 : n - 1]) translate([-width/2 + (i + 0.5)*width/n, 0]) { translate([0, -16]) circle(r = 8); polygon([[-4, -18], [4, -18], [9, -fringe], [-9, -fringe]]); } }
