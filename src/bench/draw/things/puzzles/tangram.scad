// Tangram
// also: seven piece puzzle, chinese puzzle, shape puzzle
// Seven flat shapes that make a square. Take them out of the tray and lay them together again as a boat, a cat or a runner.
place("desk");
size = 160;       // how wide the square is
thick = 6;        // how thick the shapes are
rim = 12;         // how wide the rim is
high = 9;         // how high the rim is
play = 0.5;       // how loose the shapes are
u = size/4; w = size + play; base = 3;
shapes = [["big triangle", "#e4372e", [[0, 0], [2, 2], [0, 4]]], ["big triangle", "#2f7fd0", [[0, 4], [2, 2], [4, 4]]], ["middle triangle", "#8e44ad", [[2, 0], [4, 0], [4, 2]]], ["slanted square", "#f27a12", [[0, 0], [2, 0], [3, 1], [1, 1]]],
  ["small triangle", "#ffd21f", [[1, 1], [3, 1], [2, 2]]], ["square", "#2f9e5a", [[2, 2], [3, 1], [4, 2], [3, 3]]], ["small triangle", "#17a2a8", [[3, 3], [4, 2], [4, 4]]]];
piece("tray bottom", "plywood", "#e9d3a6") translate([0, 0, base/2]) cube([w + 2*rim, w + 2*rim, base], center = true);
for (s = [-1, 1]) { piece("rim", "hardwood", "#8a4f26") translate([0, s*(w + rim)/2, base + high/2]) cube([w + 2*rim, rim, high], center = true); piece("short rim", "hardwood", "#8a4f26") translate([s*(w + rim)/2, 0, base + high/2]) cube([rim, w, high], center = true); }
for (s = shapes) piece(s[0], "plywood", s[1]) translate([-size/2, -size/2, base]) linear_extrude(thick) offset(-play/2) polygon(s[2]*u);
