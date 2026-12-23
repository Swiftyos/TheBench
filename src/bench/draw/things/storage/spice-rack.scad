// Spice rack
// also: spice shelf, spice jar holder, herb rack, spice organizer
// Narrow shelves on the wall for spice jars, with a rail along the front of each so nothing gets knocked off.
place("wall");
width = 360;      // how wide it is
shelves = 3;      // how many shelves there are
gap = 140;        // how far apart the shelves are
depth = 75;       // how deep the shelves are
jar = 48;         // how wide the jars are
board = 12;       // how thick the boards are
holds(3, "full jars", "shelf");
in = width - 2*board; n = max(1, floor(in/(jar + 7))); tall = min(100, gap - 36); height = shelves*gap + 45; cols = ["#d1495b", "#edae49", "#8a9a3b", "#b5651d", "#7a3b2e", "#d98e2b", "#5f7f3a"];
piece("back", "plywood", "#f1ece0") translate([0, -3, height/2]) cube([in, 6, height], center = true);
for (s = [-1, 1]) piece("side", "wood", "#3f7f8c") translate([s*(width - board)/2, 0, 0]) rotate([90, 0, -90]) linear_extrude(board, center = true) { square([depth*0.45, height]); offset(10) offset(-10) polygon([[0, 0], [depth, 0], [depth, height - 80], [depth*0.45, height], [0, height]]); }
for (i = [0 : shelves - 1]) {
  piece("shelf", "wood", "#3f7f8c") translate([0, -6 - (depth - 8)/2, 12 + i*gap]) cube([in, depth - 8, board], center = true);
  piece("rail", "wood", "#e2b877") translate([0, -depth + 7, 12 + i*gap + 34]) rotate([0, 90, 0]) cylinder(d = 8, h = in, center = true);
  for (k = [0 : n - 1]) translate([(k - (n - 1)/2)*in/n, -9 - jar/2, 12 + i*gap + board/2]) {
    piece("spice jar", "bought", cols[(k + i*3) % 7]) rotate_extrude() polygon([[0, 0], [jar/2 - 3, 0], [jar/2, 3], [jar/2, tall - 28], [jar/2 - 5, tall - 18], [0, tall - 18]]);
    piece("jar lid", "bought", "#2b2f33") translate([0, 0, tall - 18]) cylinder(d = jar - 6, h = 18);
  }
}
