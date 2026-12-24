// Puzzle box
// also: secret box, trick box, japanese puzzle box, hidden lock box
// A wooden box with no keyhole and no handle. Slide the end panel down a little and the lid can move. Tiles of light and dark wood make cubes on the lid.
place("desk");
length = 180;     // how long it is
width = 125;      // how wide it is
height = 80;      // how high it is
board = 6;        // how thick the wood is
diamonds = 5;     // how many diamonds there are on the front
b = board; L = length; W = width; H = height; shades = ["#f1d9a6", "#b5703a", "#4a2814"]; a = min((W - 18)/5, (L - 18)/7.2);
piece("bottom", "plywood", "#7a4326") translate([-L/2, -W/2, 0]) cube([L - b, W, b]);
for (s = [-1, 1]) piece("long side", "plywood", "#8a4f26") translate([-L/2, s*(W - b)/2 - b/2, b]) cube([L, b, H - 2*b]);
piece("fixed end", "plywood", "#8a4f26") translate([-L/2, -W/2 + b, b]) cube([b, W - 2*b, H - 2*b]);
piece("inner end", "plywood", "#c79f68") translate([L/2 - 2*b, -W/2 + b, b]) cube([b, W - 2*b, H - 2*b - 6]);
slides([0, 0, -1], by = 5) piece("secret end panel", "plywood", "#c4632f") translate([L/2 - b, -W/2 + b + 0.3, 5]) cube([b, W - 2*b - 0.6, H - b - 5]);
slides([1, 0, 0], by = L*0.7) {
  piece("lid", "plywood", "#7a4326") translate([-L/2, -W/2, H - b]) cube([L, W, b]);
  for (j = [-1 : 1], i = [0 : 3 - abs(j)], k = [0 : 2]) piece("lid tile", "plywood", shades[k]) translate([(i - (3 - abs(j))/2)*a*1.732, j*a*1.5, H]) rotate(k*120) linear_extrude(3) offset(-0.2) polygon([[0, 0], [a*0.866, a/2], [0, a], [-a*0.866, a/2]]);
}
d = (L - 24)/diamonds; h = H*0.3;
for (i = [0 : diamonds - 1]) translate([(i - (diamonds - 1)/2)*d, -W/2, H/2]) rotate([90, 0, 0]) linear_extrude(3) { piece("light diamond", "plywood", shades[0]) offset(-0.2) polygon([[0, -h], [d/2, 0], [0, h], [-d/2, 0]]); if (i > 0) for (s = [-1, 1]) piece("dark triangle", "plywood", shades[2]) translate([-d/2, 0]) offset(-0.2) polygon([[0, 0], [d/2, s*h], [-d/2, s*h]]); }
