// Shape sorter
// also: shape box, posting box, shape posting toy, sorting box
// A wooden box with a different hole for each block. A child posts the blocks in, then lifts the lid to get them back.
place("floor");
box = 190;        // how wide the box is
high = 150;       // how high the box is
block = 46;       // how big the blocks are
room = 1;         // how much room there is round each block
board = 9;        // how thick the wood is
badge = 40;       // how big the painted shapes are
B = box/2; h = high - board; b = board; colours = ["#e23b3b", "#2f7fd1", "#37a65e", "#f28c28"]; plain = "#f0d6a8"; q = box*0.225;
/* The four shapes: a circle, a square, a triangle and a star. */
module shape(i, s, o = 0) offset(o + 0.001) { if (i == 0) circle(d = s); else if (i == 1) square(s*0.88, center = true); else if (i == 2) polygon([for (a = [30, 150, 270]) s*0.62*[cos(a), sin(a)]]); else polygon([for (k = [0 : 9]) (k%2 ? 0.31 : 0.62)*s*[sin(k*36), cos(k*36)]]); }
spots = [[-q, -q], [q, -q], [-q, q], [q, q]];
module block_(i, p) piece(["round block", "square block", "triangle block", "star block"][i], "hardwood", colours[i]) translate(p) { linear_extrude(block) { shape(i, block); fillet(2.5); } fillet(1.5, "top outline, bottom outline"); }
piece("bottom", "plywood", plain) translate([0, 0, b/2]) cube([box - 2*b, box - 2*b, b], center = true);
for (s = [-1, 1]) {
  piece(s < 0 ? "front" : "back", "plywood", s < 0 ? "#37b3a6" : "#ffcf3f") translate([0, s*(B - b/2), h/2]) cube([box, b, h], center = true);
  piece("side", "plywood", "#ffcf3f") { translate([s*(B - b/2), 0, h/2]) cube([b, box - 2*b, h], center = true); cut() translate([s*B, 0, h*0.62]) rotate([0, 90, 0]) hull() for (k = [-1, 1]) translate([0, k*26, -30]) cylinder(d = 24, h = 60); }
}
for (i = [0 : 3]) piece("painted shape", "plywood", colours[i]) translate([(i - 1.5)*box*0.235, -B, h*0.68]) rotate([90, 0, 0]) linear_extrude(3) shape(i, badge*0.9);
/* The lid swings up at the back. Two blocks are half way through it. */
opens([0, B, h], [-1, 0, 0], by = 100) {
  piece("lid", "plywood", plain) { translate([0, 0, h]) linear_extrude(b) { square(box + 6, center = true); fillet(10); for (i = [0 : 3]) cut() translate(spots[i]) shape(i, block, room*0.5); } fillet(2, "top outline"); }
  block_(0, [spots[0][0], spots[0][1], h - block*0.35]); block_(3, [spots[3][0], spots[3][1], h - block*0.3]);
}
block_(1, [-box*0.2, -B - block*0.44, 0]); block_(2, [box*0.2, -B - block*0.31, 0]);
