// Reaction game
// also: reaction timer, whack the light game, speed game, light reaction trainer, button basher
// One button lights up at a time. Hit it as fast as you can and the next one lights. The number in the middle counts your hits.
place("desk");
across = 320;     // how wide the box is
height = 74;      // how high the box is
board = 9;        // how thick the wood is
button = 62;      // how big the buttons are
edge = 26;        // how far the buttons are from the edge
lit = 2;          // which button is lit
W = max(across, 3*button + 2*edge + 30); h = max(height, 66); p = (W - 2*edge - button)/2; c = ["#e4372e", "#ff8a3d", "#ffd23d", "#5ec46a", "#3fb8a8", "#3f8fe8", "#8a6bff", "#ff6bb5"];
at = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
piece("top", "plywood", "#f5f2ea") translate([0, 0, h - board/2]) cube([W, W, board], center = true);
for (s = [-1, 1]) { piece("side", "plywood", "#2b3a55") translate([s*(W - board)/2, 0, (h - board)/2]) cube([board, W, h - board], center = true); piece("end", "plywood", "#2b3a55") translate([0, s*(W - board)/2, (h - board)/2]) cube([W - 2*board, board, h - board], center = true); }
piece("bottom", "plywood", "#c99a62") translate([0, 0, 3]) cube([W - 2*board, W - 2*board, 6], center = true);
for (i = [0 : 7]) translate([at[i][0]*p, at[i][1]*p, h]) { piece("button ring", "bought", "#26282c") difference() { cylinder(d1 = button + 14, d2 = button + 8, h = 7); translate([0, 0, -1]) cylinder(d = button - 4, h = 20); }
  piece("arcade button", "bought", c[i]) { translate([0, 0, -board - 30]) cylinder(d = 26, h = board + 31); translate([0, 0, 0]) cylinder(d = button - 4.4, h = 9); translate([0, 0, 9]) scale([1, 1, 0.42]) sphere(d = button - 6); } }
piece("LED ring", "bought", "#fff6c8") translate([at[lit % 8][0]*p, at[lit % 8][1]*p, h]) linear_extrude(4) difference() { circle(d = button + 26); circle(d = button + 14.4); }
piece("display frame", "printed plastic", "#26282c") translate([0, 0, h]) difference() { translate([0, 0, 3]) cube([82, 60, 6], center = true); translate([0, 0, 5]) cube([72, 50, 8], center = true); }
piece("digit display", "bought", "#ff5a36") translate([0, 0, h + 1]) rotate(0) linear_extrude(4) translate([0, -19]) text("27", size = 38, halign = "center");
piece("buzzer", "bought", "#26282c") translate([W*0.18, W*0.18, 6]) cylinder(d = 12, h = 9);
piece("microcontroller board", "bought", "#1f6f4a") translate([-W*0.16, W*0.17, 13]) cube([54, 70, 14], center = true);
piece("battery box", "bought", "#26282c") translate([W*0.17, -W*0.17, 14]) cube([62, 58, 16], center = true);
piece("power switch", "bought", "#e4372e") translate([-W/2, -W*0.3, (h - board)*0.5]) { cube([24, 20, 14], center = true); translate([-13, 0, 0]) cube([3, 17, 11], center = true); }
