// House sign
// also: house number sign, door number, address sign, name sign, cottage sign
// An oak board with a raised rim, a big number and the name of the house. It hangs beside the front door.
place("wall");
width = 340;      // how wide the board is
height = 230;     // how high the board is
board = 22;       // how thick the board is
rim = 16;         // how wide the rim is
number = 84;      // how high the number is
name = 25;        // how high the name is
W = width; H = height; f = -board; cream = "#fff6e0";
module shape(o) offset(-o - 0.01) union() { translate([0, -H*0.06]) square([W, H*0.6], center = true); translate([0, H*0.24]) scale([1, 0.52]) circle(d = W*0.74); translate([0, -H*0.3]) scale([1, 0.32]) circle(d = W*0.88); }
module onto(y) translate([0, y, H/2]) rotate([90, 0, 0]) children();
piece("board", "hardwood", "#23506b") onto(0) linear_extrude(board) shape(0);
piece("rim", "plywood", cream) onto(f) linear_extrude(6) difference() { shape(0.5); shape(rim*0.6); }
piece("number", "printed plastic", cream) onto(f) translate([0, -H*0.02]) linear_extrude(5) text("27", size = number, halign = "center");
piece("name", "printed plastic", cream) onto(f) translate([0, -H*0.26]) linear_extrude(4) text("ROSE  COTTAGE", size = name*0.86, halign = "center");
for (s = [-1, 1]) onto(f) translate([s*W*0.33, H*0.1]) {
  piece("stem", "printed plastic", "#5fae57") { linear_extrude(4) for (i = [0 : 3]) hull() { translate([s*3*sin(i*45), -44 + i*13]) circle(d = 4); translate([s*3*sin(i*45 + 45), -31 + i*13]) circle(d = 4); } for (a = [35, 145]) translate([0, -26]) rotate(a) linear_extrude(4) hull() { circle(d = 3); translate([11, 0]) circle(d = 9); translate([21, 0]) circle(d = 2); } }
  for (i = [0 : 4]) piece("petal", "printed plastic", "#f0475f") rotate(i*72 + 18) translate([11, 0, 0]) rotate_extrude() polygon([[0, 0], [9.4, 0], [8, 4], [5, 6], [0, 7]]);
  piece("middle", "printed plastic", "#ffcf33") translate([0, 0, 0]) cylinder(r1 = 6, r2 = 5, h = 9);
}
