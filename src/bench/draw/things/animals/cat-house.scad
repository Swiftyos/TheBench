// Cat house
// also: cat cave, cat cube, indoor cat bed house, cat hideaway
// A snug box with a round door and two pointed ears. The top lifts off to wash the cushion.
place("floor");
width = 420;      // how wide it is
depth = 400;      // how deep it is
height = 360;     // how high it is
door = 230;       // how wide the round door is
ear = 95;         // how high the ears are
board = 12;       // how thick the boards are
foot = 40;        // how high the feet are
in = width - 2*board; g = "#e9dcc6"; dark = "#3a3d40";
module face(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module ear2(k) for (s = [-1, 1]) translate([s*(width/2 - 70*1), 0]) polygon([[-70*k, 0], [70*k, 0], [s*25*k, ear*k]]);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "wood", "#8a5a34") translate([x*(width/2 - 45), y*(depth/2 - 45), 0]) cylinder(d1 = 26, d2 = 38, h = foot);
translate([0, 0, foot]) {
  piece("floor", "plywood", g) translate([0, 0, board/2]) cube([width, depth, board], center = true);
  for (s = [-1, 1]) piece("side", "plywood", g) translate([s*(width - board)/2, 0, board + (height - board)/2]) cube([board, depth - 2*board, height - board], center = true);
  piece("back", "plywood", g) translate([0, (depth - board)/2, board + (height - board)/2]) cube([width, board, height - board], center = true);
  piece("front", "plywood", "#f2a65a") translate([0, -(depth - board)/2, 0]) face(board) difference() { union() { translate([-width/2, board]) square([width, height - board]); translate([0, height - 0.01]) ear2(1); } translate([0, height*0.42]) circle(d = door); }
  for (s = [-1, 1]) piece("ear lining", "felt", "#f7c9c0") translate([0, -depth/2 - 1, height]) face(2) intersection() { translate([0, 14]) ear2(0.62); translate([s > 0 ? 0 : -width, 0]) square([width, 200]); }
  piece("lid", "plywood", g) translate([0, board/2, height + board/2]) cube([width, depth - board, board], center = true);
  for (s = [-1, 1]) piece("lid batten", "wood", "#c9b48f") translate([s*(in/2 - 14), board/2, height - 9]) cube([20, depth - 4*board, 18], center = true);
  piece("cushion", "foam", "#4f8a9a") translate([0, 0, board]) linear_extrude(45) offset(35) square([in - 80, depth - 2*board - 80], center = true);
  for (s = [-1, 1], k = [-1, 0, 1]) piece("whisker", "plywood", dark) translate([s*(door/2 + 32), -depth/2 - 1.5, height*0.42 + k*24]) face(3) rotate(s*k*12) square([46, 5], center = true);
}
