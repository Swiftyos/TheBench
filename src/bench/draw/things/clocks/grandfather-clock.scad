// Grandfather clock
// also: longcase clock, tall case clock, floor clock, pendulum clock
// A tall case with the dial at the top. Behind the glass door a pendulum swings and three weights drive the clock. A strap ties it to the wall.
place("floor");
height = 2050;    // how high it is
width = 480;      // how wide the foot and the head are
waist = 350;      // how wide the middle is
depth = 280;      // how deep it is
board = 18;       // how thick the boards are
dial = 270;       // how wide the dial is
foot = 400; hood = height - dial - 340; top = hood + dial + 134; mid = (hood + 24 + top)/2; back = depth/2 - 12; front = -depth/2 + 40; face = front - board; bob = foot + 230; w = waist - 2*board; door = hood - foot - 36; W = width/2; oak = "#8f5228"; dark = "#5b3216"; gold = "#e0b23c";
module moulding(z, a, b, open = true) piece("moulding", "hardwood", dark) difference() { hull() for (q = [[z, a], [z + 22, b]]) translate([-q[1]/2, face - (q[1] - waist)/6, q[0]]) cube([q[1], back - face + (q[1] - waist)/6, 2]); if (open) translate([-w/2, front, z - 1]) cube([w, back - front + 1, 26]); }
module sides(wide, z, tall, name) for (s = [-1, 1]) piece(name, "hardwood", oak) translate([s*(wide - board)/2, (back + front)/2, z + tall/2]) cube([board, back - front, tall], center = true);
module facing(y, z) translate([0, y, z]) rotate([90, 0, 0]) children();
module hand(name, a, y, long) turns([0, 0, mid], [0, 1, 0]) piece(name, "steel", "#1c1d1f") translate([0, y, mid]) rotate([0, a, 0]) rotate([90, 0, 0]) linear_extrude(2) { translate([0, long*0.4]) square([7, long*0.8], center = true); translate([0, long*0.62]) circle(d = 16); translate([-3.5, long*0.6]) polygon([[0, 0], [7, 0], [3.5, long*0.4]]); circle(d = 20); }
piece("back", "plywood", oak) facing(back + 12, 0) linear_extrude(12) { translate([-waist/2, 0]) square([waist, top]); translate([-W, 0]) square([width, foot]); translate([-W, hood + 24]) square([width, top - hood - 24]); }
moulding(0, width + 40, width + 16, false); moulding(foot, width + 24, waist + 20); moulding(hood, waist + 20, width + 24); moulding(top, width + 10, width + 50, false);
sides(width, 24, foot - 24, "foot side"); sides(waist, foot + 24, hood - foot - 24, "waist side"); sides(width, hood + 24, top - hood - 24, "hood side");
piece("foot front", "hardwood", oak) translate([-W, face, 24]) cube([width, board, foot - 24]);
piece("foot panel", "plywood", "#a9683a") translate([-W + 60, face - 9, 84]) cube([width - 120, 9, foot - 144]);
opens([-waist/2 + 2, front, 0], [0, 0, 1], by = -100) {
  piece("door", "hardwood", oak) facing(front, foot + 30) linear_extrude(board) difference() { translate([-waist/2 + 2, 0]) square([waist - 4, door]); hull() { translate([-waist/2 + 55, 50]) square([waist - 110, 10]); translate([0, door + 5 - waist/2]) circle(d = waist - 110); } }
  piece("door glass", "glass", "#cfe6ea") translate([0, front + 2, foot + 30 + door/2]) cube([waist - 90, 4, door - 70], center = true);
  piece("brass knob", "bought", gold) facing(face, foot + 30 + door/2) translate([waist/2 - 28, 0, 0]) { cylinder(d = 8, h = 8); translate([0, 0, 13]) sphere(d = 18); }
}
turns([0, 60, hood + 70], [0, 1, 0], by = 5) piece("brass pendulum", "bought", gold) { translate([0, 60, bob]) cylinder(d = 8, h = hood + 70 - bob); facing(66, bob) cylinder(d1 = 124, d2 = 90, h = 12); }
piece("pendulum hook", "bought", "#8a8d90") translate([-10, 50, hood + 70]) cube([20, back - 50, 24]);
for (x = [-1 : 1]) translate([x*78, -30, foot + 420 + 60*x]) { piece("brass weight", "bought", gold) cylinder(d = 48, h = 190); piece("weight cable", "bought", "#c9ccd0") translate([0, 0, 190]) cylinder(d = 4, h = hood - foot - 586 - 60*x); }
piece("seat board", "hardwood", oak) translate([-waist/2, front, hood + 24]) cube([waist, 110, 27]);
piece("clock movement", "bought", gold) { translate([-60, front, hood + 51]) cube([120, 90, mid - hood]); facing(front + 1, mid) cylinder(d = 8, h = board + 10); }
piece("hood front", "hardwood", oak) translate([-W, face, hood + 24]) cube([width, board, top - hood - 24]);
piece("dial", "aluminium", "#fbf5e4") facing(face, mid) cylinder(d = dial, h = 2);
piece("numbers", "card", "#23262a") facing(face - 2, mid) linear_extrude(1) { r = dial*0.36; difference() { circle(r = r + 28); circle(r = r + 26); } for (i = [0 : 11]) rotate(-i*30) translate([0, r]) text(["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"][i], size = 27, halign = "center"); }
hand("hour hand", 300, face - 4, dial*0.24); hand("minute hand", 48, face - 7, dial*0.38);
piece("swan neck top", "hardwood", oak) facing(front, top + 24) linear_extrude(board) { for (s = [0, 1]) mirror([s, 0]) { polygon(concat([[0, 0], [W, 0]], [for (t = [0 : 0.1 : 1]) [W*(1 - 0.79*t), 68 - 44*cos(180*t)]], [[W*0.15, 60], [0, 50]])); translate([W*0.21, 92]) circle(r = 20); } translate([-22, 0]) square([44, 78]); }
for (q = [[0, 102], [-W + 14, 48], [W - 14, 48]]) piece("brass finial", "bought", gold) translate([q[0], face + board/2, top + q[1]]) rotate_extrude() polygon([[0, 0], [9, 0], [9, 5], [4, 11], [16, 26], [15, 38], [4, 53], [2, 86], [0, 90]]);
piece("wall strap", "steel", "#8a8d90") translate([-11, back - 40, top + 24]) cube([22, 76, 2]);
