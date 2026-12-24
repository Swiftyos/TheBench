// Coat rack
// also: coat hooks, peg rail, hook rack, coat hanger rack, entryway rack, hall rack
// A painted board of big double hooks for the hall, with a narrow ledge on top for gloves and keys.
place("wall");
width = 780;      // how wide it is
hooks = 5;        // how many hooks there are
back = 190;       // how high the back board is
ledge = 80;       // how deep the ledge is
drop = 120;       // how long the hooks are
board = 18;       // how thick the boards are
holds(20, "wet winter coats", "hook");
pitch = (width - 90)/hooks; z = back*0.42;
piece("back board", "wood", "#3f7f8c") translate([0, 0, back/2]) rotate([90, 0, 0]) linear_extrude(board) offset(12) square([width - 24, back - 24], center = true);
piece("ledge", "wood", "#e2b877") translate([0, -ledge/2, back]) linear_extrude(board) offset(8) square([width + 14, ledge - 16], center = true);
module wire(l, d) for (i = [0 : len(l) - 2]) hull() { translate(l[i]) sphere(d = d, $fn = 16); translate(l[i + 1]) sphere(d = d, $fn = 16); }
for (i = [0 : hooks - 1]) piece("coat hook", "bought", "#e0b030") translate([(i - (hooks - 1)/2)*pitch, -board, z]) {
  rotate([90, 0, 0]) linear_extrude(4) hull() { translate([0, 34]) circle(d = 26); translate([0, -34]) circle(d = 26); }
  wire([[0, -4, 14], [0, -drop*0.3, 8], [0, -drop*0.55, 14], [0, -drop*0.68, 34], [0, -drop*0.7, 52]], 10); translate([0, -drop*0.7, 56]) sphere(d = 22);
  wire([[0, -4, -20], [0, -drop*0.18, -40], [0, -drop*0.36, -40], [0, -drop*0.45, -22]], 10); translate([0, -drop*0.46, -18]) sphere(d = 18);
}
