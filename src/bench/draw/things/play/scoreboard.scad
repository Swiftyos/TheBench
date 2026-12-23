// Scoreboard
// also: score keeper, electronic scoreboard, score display, game counter, sports scoreboard
// Big glowing numbers that everybody can see. Each side has a button to add a point, and the one in the middle starts again from zero.
place("desk");
width = 420;      // how wide it is
height = 210;     // how high it is
depth = 70;       // how deep it is
board = 12;       // how thick the wood is
number = 86;      // how high the numbers are
home = 21;        // how many points the left side has
away = 14;        // how many points the right side has
w = max(width, number*4.2); h = max(height, number + 104); d = max(depth, 58); f = -d/2; foot = 12; pw = number*1.62; xs = w*0.27; zn = foot + h - 26 - 30 - number/2 - 12;
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("front", "plywood", "#2b3a55") difference() { front(0, foot + h/2) translate([0, 0, -board/2]) cube([w - 2*board, h - 2*board, board], center = true); for (s = [-1, 1]) front(s*xs, zn) cube([pw, number + 24, 60], center = true); }
for (s = [-1, 1]) piece("side", "plywood", "#ffc53d") translate([s*(w - board)/2, 0, foot + h/2]) cube([board, d, h], center = true);
for (s = [-1, 1]) piece(s < 0 ? "bottom" : "top", "plywood", "#ffc53d") translate([0, 0, foot + h/2 + s*(h - board)/2]) cube([w - 2*board, d, board], center = true);
piece("back", "plywood", "#c99a62") translate([0, d/2 - 3, foot + h/2]) cube([w - 2*board, 6, h - 2*board], center = true);
for (s = [-1, 1]) { piece("digit display", "bought", "#1b1c20") front(s*xs, zn) translate([0, 0, -board/2 - 4]) cube([pw - 0.6, number + 23.4, 10], center = true);
  piece("lit digits", "bought", s < 0 ? "#ff5a36" : "#4fd8ff") front(s*xs, zn - number/2) translate([0, 0, -board/2 + 1]) linear_extrude(2) let(n = s < 0 ? home : away) text(str(n < 10 ? "0" : "", n), size = number, halign = "center");
  piece("arcade button", "bought", s < 0 ? "#ff5a36" : "#4fd8ff") translate([s*xs, 0, foot + h]) { translate([0, 0, -30]) cylinder(d = 24, h = 31); cylinder(d = 38, h = 4); translate([0, 0, 4]) cylinder(d1 = 29, d2 = 25, h = 7); }
  piece("name plate", "bought", "#f5f2ea") front(s*xs, foot + h - 28) translate([0, 0, 1]) cube([pw, 26, 2], center = true);
  piece("letters", "bought", "#2b3a55") front(s*xs, foot + h - 36) translate([0, 0, 2]) for (i = [0 : 3]) translate([(i - 1.5)*22, 0, 0]) linear_extrude(1) text(s < 0 ? "HOME"[i] : "AWAY"[i], size = 16, halign = "center");
  piece("foot", "wood", "#c99a62") translate([s*(w/2 - 60), 0, foot/2]) cube([34, d + 60, foot], center = true); }
for (s = [-1, 1]) piece("dot", "bought", "#ffc53d") front(0, zn + s*number*0.2) cylinder(d = 14, h = 3);
piece("button", "bought", "#ffc53d") translate([0, 0, foot + h]) { translate([0, 0, -board - 9]) cylinder(d = 13, h = board + 10); cylinder(d = 24, h = 6); }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - 6 - 7, foot + h*0.5]) cube([54, 14, 70], center = true);
piece("speaker", "bought", "#4a4f57") translate([0, d/2 - 6 - 13, foot + board + 18]) cube([77, 25, 35], center = true);
piece("power socket", "bought", "#26282c") translate([-w*0.36, d/2 - 7, foot + 34]) cube([14, 16, 14], center = true);
