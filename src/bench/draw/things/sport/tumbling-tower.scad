// Tumbling tower
// also: stacking blocks game, giant wooden block tower, falling tower, stacking tower, wooden brick tower game
// Three blocks to a layer, each layer across the last. You pull a block out and lay it on top, until the tower falls.
place("floor");
layers = 14;      // how many layers there are
block = 69;       // how wide the blocks are
thick = 44;       // how thick the blocks are
out = 60;         // how far the pulled block sticks out
long = 3*block; paint = ["#e4572e", "#f2c230", "#2f8fb5", "#4f8a5b"]; missing = [[7, 0], [9, 2], [11, 1]]; pulled = [10, 0];
function gone(l, k) = len([for (m = missing) if (m[0] == l && m[1] == k) 1]) > 0;
module brick(c) piece("loose block", "wood", c) cube([block - 1, long, thick], center = true);
for (l = [0 : layers - 1], k = [0 : 2]) if (!gone(l, k)) translate([0, 0, (l + 0.5)*thick]) rotate(l % 2*90) translate([(k - 1)*block, l == pulled[0] && k == pulled[1] ? -out : 0, 0]) brick((l*3 + k) % 11 == 4 ? paint[l % 4] : (l + k) % 2 == 0 ? "#e2c08d" : "#d3aa70");
translate([0, 0, (layers + 0.5)*thick]) rotate(layers % 2*90) for (k = [0, 2]) translate([(k - 1)*block, 0, 0]) brick(k == 0 ? "#e2c08d" : paint[1]);
