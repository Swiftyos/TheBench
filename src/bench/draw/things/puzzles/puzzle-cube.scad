// Puzzle cube
// also: twisty cube, colour cube, magic cube, twist puzzle
// Three layers of small cubes on a core in the middle, so that every side can turn. The puzzle is to get each side back to one colour.
place("desk");
size = 60;        // how wide the cube is
turn = 28;        // how far the top is turned, degrees
sticker = 16.5;   // how wide the stickers are
corner = 3;       // how round the sticker corners are
gap = 0.4;        // how wide the gaps between the small cubes are
c = size/3; mid = size/2; names = ["core", "middle cube", "edge cube", "corner cube"];
sides = [[0, "#ffffff"], [180, "#ffd21f"], [90, "#1f9d48"], [-90, "#1f62c4"]];   // turned about x: top, bottom, front, back
module tile(c1) piece("sticker", "card", c1) translate([0, 0, mid - gap/2]) linear_extrude(1) offset(corner) square(min(sticker, c - 1) - 2*corner, center = true);
module layer(z) {
  for (x = [-1 : 1], y = [-1 : 1]) piece(names[abs(x) + abs(y) + abs(z)], "printed plastic", "#1b1d20") translate([x, y, z]*c) cube(c - gap, center = true);
  for (a = [-1 : 1]) { for (q = [[90, "#1f9d48"], [-90, "#1f62c4"]]) rotate([q[0], 0, 0]) translate([a*c, z*c*sign(q[0]), 0]) tile(q[1]); for (q = [[-90, "#f27a12"], [90, "#d0202c"]]) rotate([0, q[0], 0]) translate([-z*c*sign(q[0]), a*c, 0]) tile(q[1]); }
  if (z != 0) for (x = [-1 : 1], y = [-1 : 1]) rotate([z > 0 ? 0 : 180, 0, 0]) translate([x*c, y*c, 0]) tile(z > 0 ? "#ffffff" : "#ffd21f");
}
translate([0, 0, mid + 1]) { layer(-1); layer(0); turns([0, 0, 0], [0, 0, 1]) rotate(turn) layer(1); }
