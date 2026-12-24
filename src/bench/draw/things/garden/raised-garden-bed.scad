// Raised garden bed
// also: raised bed, vegetable bed, garden bed, grow bed
// Thick boards screwed to posts hold a deep bed of soil above the ground, so vegetables grow well and you bend less.
place("outside");
length = 1800;    // how long it is
width = 900;      // how wide it is, so you can reach the middle
height = 300;     // how high the sides are
boards = 2;       // how many boards there are up each side
thick = 47;       // how thick the boards are
post = 75;        // how thick the posts are
rows = 3;         // how many rows of plants there are
b = height/boards; il = length - 2*thick; iw = width - 2*thick; each = floor(il/400);
module leaves(n, l, w, up) for (i = [0 : n - 1]) rotate(i*360/n) rotate([up, 0, 0]) linear_extrude(4) polygon([[0, 0], [w, l*0.5], [0, l], [-w, l*0.5]]);
module stalk() translate([0, 0, -30]) cylinder(d = 24, h = 34, $fn = 6);
for (i = [0 : boards - 1], s = [-1, 1]) {
  piece("long board", "wood", "#c08a50") translate([0, s*(width - thick)/2, b*(i + 0.5)]) cube([length, thick, b], center = true);
  piece("end board", "wood", "#c08a50") translate([s*(length - thick)/2, 0, b*(i + 0.5)]) cube([thick, iw, b], center = true);
}
for (x = [-1, 1], y = [-1, 1]) piece("post", "wood", "#8a6a45") translate([x*(il - post)/2, y*(iw - post)/2, (height + 40)/2]) cube([post, post, height + 40], center = true);
piece("soil", "soil", "#4a3626") translate([0, 0, 1]) linear_extrude(height - 40) difference() { square([il, iw], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*(il - post)/2, y*(iw - post)/2]) square(post, center = true); }
for (r = [0 : rows - 1], k = [0 : each - 1]) translate([(k - (each - 1)/2)*il/each, rows > 1 ? (r - (rows - 1)/2)*(iw - 300)/(rows - 1) : 0, height - 36])
  if (r % 3 == 0) piece("lettuce plant", "bought", "#8cc152") { stalk(); leaves(5, 170, 62, 34); }
  else if (r % 3 == 1) piece("carrot plant", "bought", "#3f8f4f") { stalk(); leaves(5, 270, 26, 68); }
  else piece("red cabbage plant", "bought", "#8a5a9c") { stalk(); leaves(5, 160, 66, 44); }
