// Light box sign
// also: cinema light box, letter light box, message light box, cinema sign
// A shallow box with a glowing white front. Clear rails hold black letters you can swap to spell whatever you like.
place("desk");
width = 340;      // how wide it is
height = 230;     // how high it is
depth = 56;       // how deep it is
rows = 3;         // how many rows of letters there are
board = 9;        // how thick the sides are
letter = 46;      // how high the letters are
words = ["MAKE", "GOOD", "THINGS", "TODAY", "OK"]; inner = height - 2*board; step = inner/rows; front = -depth/2;
for (s = [-1, 1]) piece("side", "plywood", "#23262a") translate([s*(width - board)/2, 0, height/2]) cube([board, depth, height], center = true);
for (z = [board/2, height - board/2]) piece("top and bottom", "plywood", "#23262a") translate([0, 0, z]) cube([width - 2*board, depth, board], center = true);
piece("back", "plywood", "#e9e6df") translate([0, depth/2 - 3, height/2]) cube([width - 2*board, 6, inner], center = true);
piece("glowing front", "white plastic", "#fffef8") translate([0, front + 8, height/2]) cube([width - 2*board, 3, inner], center = true);
for (i = [0 : rows]) piece("rail", "clear plastic", "#c4e3ee") translate([0, front + 4.5, max(board + 2, min(height - board - 2, board + i*step))]) cube([width - 2*board, 4, 4], center = true);
for (i = [0 : rows - 1]) for (k = [0 : len(words[i]) - 1]) piece("letter", "card", i == 1 ? "#e4372e" : "#17181a") translate([(k - (len(words[i]) - 1)/2)*letter*0.98, front + 6.5, height - board - (i + 0.5)*step - letter/2]) rotate([90, 0, 0]) linear_extrude(1) text(words[i][k], size = letter, halign = "center");
for (z = [0.3, 0.7]) piece("LED strip", "bought", "#fff3c4") translate([0, depth/2 - 7.5, height*z]) cube([width - 60, 3, 10], center = true);
piece("switch", "bought", "#e4372e") translate([width/2 - 60, depth/2 + 2, height*0.2]) cube([14, 6, 20], center = true);
piece("USB socket", "bought", "#b9bdc2") translate([width/2 - 90, depth/2 - 1, height*0.2]) cube([9, 8, 4], center = true);
