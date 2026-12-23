// Marble run
// also: marble track, marble maze tower, ball run
// Sloping gutters fixed to a board, one below the other: a marble rolls to and fro all the way down into a cup.
place("desk");
width = 380;      // how wide the board is
height = 480;     // how high the board is
runs = 5;         // how many gutters there are
marble = 16;      // how big the marbles are
slope = 8;        // how steep the gutters are, degrees
board = 12;       // how thick the back board is
gutter = marble + 12; long = width - 90; step = (height - 130)/runs;
piece("base", "wood", "#b98a57") translate([0, 30, 9]) cube([width, 190, 18], center = true);
piece("back board", "plywood", "#dcb883") translate([0, 60, 18 + height/2]) cube([width, board, height], center = true);
for (i = [0 : runs - 1]) { s = i % 2 == 0 ? 1 : -1; z = height - 50 - i*step;
  piece("gutter", "wood", i % 2 == 0 ? "#e4572e" : "#2f7fb5") translate([-s*22, 60 - board/2 - gutter/2, z]) rotate([0, s*slope, 0]) difference() { cube([long, gutter, 20], center = true); translate([0, 0, 10]) rotate([0, 90, 0]) cylinder(d = marble + 4, h = long + 2, center = true); }
}
last = (runs - 1) % 2 == 0 ? 1 : -1;
piece("cup", "wood", "#f3c623") translate([last*(long/2 + 4), 60 - board/2 - gutter/2 - 6, 18]) difference() { cylinder(d = 62, h = 34); translate([0, 0, 5]) cylinder(d = 52, h = 40); }
piece("marble", "glass", "#3aa6a0") translate([-22 - long*0.32, 60 - board/2 - gutter/2, height - 50 + long*0.32*sin(slope) + marble/2 + 0.5]) sphere(d = marble);
