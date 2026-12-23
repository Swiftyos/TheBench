// Key rack
// also: key holder, key hooks, key hanger, wall key organizer, mail and key holder
// A small board by the door, with hooks for keys and a pocket for letters.
place("wall");
width = 300;      // how wide it is
height = 200;     // how high it is
hooks = 5;        // how many hooks there are
pocket = 45;      // how deep the letter pocket is
board = 12;       // how thick the boards are
holds(2, "keys and letters", "pocket floor");
pitch = (width - 50)/hooks; low = 75; front = 80; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182", "#8f5aa0"];
piece("back board", "plywood", "#e2c08d") translate([0, 0, height/2]) rotate([90, 0, 0]) linear_extrude(board) difference() { offset(14) square([width - 28, height - 28], center = true); for (s = [-1, 1]) translate([s*(width/2 - 22), height/2 - 22]) circle(d = 6); }
piece("pocket floor", "plywood", "#3f6f7f") translate([0, -board - pocket/2, low + 3]) cube([width - 60, pocket, 6], center = true);
piece("pocket front", "plywood", "#3f6f7f") translate([0, -board - pocket, low]) rotate([90, 0, 0]) linear_extrude(6) difference() { translate([-width/2 + 24, 0]) square([width - 48, front]); translate([0, front + 40]) circle(d = 130); }
for (s = [-1, 1]) piece("pocket side", "plywood", "#3f6f7f") translate([s*(width/2 - 27), -board - pocket/2, low + front/2]) cube([6, pocket, front], center = true);
piece("letter", "paper", "#fdfcf6") translate([20, -board - pocket*0.55, low + 6 + 55]) rotate([-6, 0, 0]) cube([160, 1.5, 110], center = true);
for (i = [0 : hooks - 1]) translate([(i - (hooks - 1)/2)*pitch, -board, 38]) {
  piece("hook", "bought", "#c9a227") { rotate([90, 0, 0]) cylinder(d = 12, h = 2); rotate([90, 0, 0]) cylinder(d = 3.5, h = 24); translate([0, -24, 0]) sphere(d = 3.5); translate([0, -24, 0]) cylinder(d = 3.5, h = 13); translate([0, -24, 13]) sphere(d = 5); }
  if (i % 2 == 0) piece("key", "bought", cols[i % 5]) translate([0, -14, -9]) rotate([90, 0, 0]) linear_extrude(2.5, center = true) difference() { union() { circle(d = 24); translate([-3.5, -48]) square([7, 40]); translate([0, -46]) square([10, 5]); translate([0, -36]) square([8, 4]); } translate([0, 5]) circle(d = 8); }
}
