// Digital clock
// also: LED clock, desk clock, big digit clock, seven-segment clock, shelf clock
// Four big glowing numbers on a black board, in a wooden case. It takes its power from a USB lead, and two buttons on top set the time.
place("desk");
width = 260;      // how wide the clock is
height = 96;      // how high the clock is
depth = 60;       // how deep the clock is
board = 9;        // how thick the wood is
digit = 54;       // how high the numbers are
w = max(width, digit*4.2 + 2*board); h = max(height, digit + 2*board + 14); d = max(depth, 48); f = -d/2; k = digit*0.95;
for (s = [0, 1]) piece(s == 0 ? "bottom" : "top", "plywood", "#c99a62") translate([0, 0, board/2 + s*(h - board)]) cube([w, d, board], center = true);
for (s = [-1, 1]) piece("end", "plywood", "#d8ac74") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h - 2*board], center = true);
piece("clock board", "bought", "#101215") translate([0, f + 17, h/2]) cube([w - 2*board, 6, h - 2*board], center = true);
t = ["1", "2", "3", "0"]; xs = [-1.72, -0.72, 0.72, 1.72];
for (i = [0 : 3]) piece("digit display", "bought", "#ff5a36") translate([xs[i]*k, f + 14, (h - digit)/2]) rotate([90, 0, 0]) linear_extrude(8) text(t[i], size = digit, halign = "center");
for (s = [-1, 1]) piece("LED", "bought", "#ff5a36") translate([0, f + 14, h/2 + s*digit*0.2]) rotate([90, 0, 0]) cylinder(d = digit*0.15, h = 8);
piece("back", "plywood", "#c99a62") translate([0, d/2 - 1.5, h/2]) cube([w - 2*board, 3, h - 2*board], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.2, d/2 - 7, h/2]) cube([51, 8, 21], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.28, d/2 - 3, board + 5]) cube([9, 8, 5], center = true);
piece("light sensor", "bought", "#e9e6df") translate([w/2 - board - 9, f + 14, h - board - 9]) rotate([90, 0, 0]) cylinder(d = 6, h = 5);
for (s = [0, 1]) piece("button", "bought", s == 0 ? "#ff7a3d" : "#f5f2ea") translate([w*0.28 + s*26, 4, h]) { translate([0, 0, -board - 4]) cylinder(d = 11, h = board + 9); cylinder(d = 15, h = 2); }
