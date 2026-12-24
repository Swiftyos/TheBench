// Giant four in a row
// also: four in a line, big line-up-four game, garden four in a row, giant disc drop game
// Two players drop red and yellow discs into the slots at the top. The first to line up four wins. Pull out the bar at the bottom and they all fall.
place("outside");
columns = 7;      // how many columns there are
rows = 6;         // how many rows there are
pitch = 125;      // how far apart the holes are
hole = 96;        // how big the holes are
ply = 9;          // how thick the boards are
slot = 22;        // how wide the slot for the discs is
foot = 520;       // how long the feet are
under = 170;      // how far the board is off the ground
W = columns*pitch + 20; H = rows*pitch; disc = pitch - 26; blue = "#2459a6"; zb = under + 45.5; xp = W/2 + 23.5;
heaps = [[0, 1], [1, 0, 1], [0, 1, 0, 1], [1, 0, 0], [0, 1, 1, 0], [1, 0], [0]];      // what has been dropped in each column, 0 for red
for (s = [-1, 1]) {
  piece("board", "plywood", blue) translate([0, s*(slot + ply)/2, zb]) rotate([90, 0, 0]) linear_extrude(ply, center = true) difference() { translate([-W/2, 0]) square([W, H]); for (c = [0 : columns - 1], r = [0 : rows - 1]) translate([(c - (columns - 1)/2)*pitch, (r + 0.5)*pitch]) circle(d = hole); }
  piece("post", "wood", "#e2c08d") translate([s*xp, 0, 47 + (zb + H - 17)/2]) cube([47, 75, zb + H - 17], center = true);
  piece("foot", "wood", "#c79a63") translate([s*xp, 0, 23.5]) cube([75, foot, 47], center = true);
  for (y = [-1, 1]) piece("foot brace", "wood", "#c79a63") translate([s*xp, 0, 0]) rotate([90, 0, 90]) linear_extrude(22, center = true) polygon([[y*37.5, 47], [y*(foot/2 - 40), 47], [y*(foot/2 - 100), 47], [y*37.5, 250], [y*37.5, 300], [y*(foot/2 - 40), 47]]);
}
for (c = [0 : columns]) piece("spacer", "wood", "#c79a63") translate([(c - columns/2)*pitch, 0, zb + H/2]) cube([22, slot, H], center = true);
piece("bottom rail", "wood", "#e2c08d") translate([0, 0, under]) cube([W, 100, 47], center = true);
slides([1, 0, 0], by = W*0.8) piece("release bar", "wood", "#d9412f") translate([8, 0, under + 34.5]) cube([W + 16, slot - 1, 22], center = true);
for (c = [0 : min(columns, 7) - 1], r = [0 : len(heaps[c]) - 1]) if (r < rows) piece("loose disc", "plywood", heaps[c][r] == 0 ? "#d9412f" : "#f2c230") translate([(c - (columns - 1)/2)*pitch, 0, zb + r*disc + disc/2]) rotate([90, 0, 0]) difference() { cylinder(d = disc, h = 12, center = true); }
