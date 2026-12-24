// Knife block
// also: knife holder, knife stand, kitchen knife block, knife storage
// Layers of hardwood glued together, with a slot between each pair. The knives slide in at an angle, handles towards you.
place("desk");
layers = 5;       // how many layers of wood there are
board = 22;       // how thick each layer is
length = 240;     // how long the block is
deep = 115;       // how deep the block is
lean = 28;        // how far the knives lean, degrees
handle = 115;     // how long the handles are
holds(3, "five knives", "layer");
u = [-sin(lean), cos(lean)]; v = [-cos(lean), -sin(lean)]; back = deep*0.62; d = [back + length*u[0], length*u[1]]; c = d + deep*v; w = layers*board;
module knife(i, at, blade, wide) translate([(i - layers/2)*board, 0, 0]) translate([0, d[0] + at*v[0], d[1] + at*v[1]]) rotate([lean, 0, 0]) {
  piece("knife blade", "bought", "#c9d1d6") rotate([90, 0, 90]) linear_extrude(2, center = true) polygon([[-wide/2, 14], [wide/2, 14], [wide/2, -blade*0.75], [wide*0.1, -blade], [-wide/2, -blade]]);
  piece("knife handle", "bought", "#25282c") translate([0, 0, 1]) rotate([90, 0, 90]) linear_extrude(17, center = true) offset(5) offset(-5) polygon([[-14, 0], [14, 0], [12, 30], [14, handle*0.7], [10, handle], [-16, handle], [-14, handle*0.6], [-11, 30]]);
}
for (i = [0 : layers - 1]) piece("layer", "hardwood", i % 2 ? "#a9713b" : "#d9a35f") translate([(i - (layers - 1)/2)*board, 0, 0]) rotate([90, 0, 90]) difference() {
  linear_extrude(board, center = true) polygon([[back, 0], d, c, [c[0] + 38, 0]]);
  if (i < layers - 1) for (at = [deep*0.29, deep*0.74]) translate([d[0] + at*v[0], d[1] + at*v[1], board/2]) rotate(lean) translate([-23, -length*0.86]) cube([46, length, 3.2], center = false);
  if (i < layers - 1) for (at = [deep*0.29, deep*0.74]) translate([d[0] + at*v[0], d[1] + at*v[1], board/2 - 1.6]) rotate(lean) translate([-23, -length*0.86]) cube([46, length, 3.2], center = false);
}
for (i = [1 : layers - 1]) { knife(i, deep*0.29, length*0.8 - i*8, 42 - i*3); if (i % 2) knife(i, deep*0.74, length*0.55, 26); }
