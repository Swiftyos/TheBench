// Dominoes
// also: domino set, wooden dominoes, domino game, bones
// Flat wooden tiles with two numbers each, from blank to six. The set fits in a box with a sliding lid.
place("desk");
tile = 52;        // how long the tiles are
thick = 9;        // how thick the tiles are
spot = 5;         // how wide the spots are
rows = 2;         // how many layers of tiles there are
board = 6;        // how thick the box is
open = 0.62;      // how far the lid is open, from 0 to 1
t = tile; w = t/2; g = 0.6; b = board; I = [7*(w + g) + g, 2*(t + g) + g]; H = rows*thick + 3; q = w*0.27; L = I[0] + 2*b; D = I[1] + 2*b; colours = ["#1f2126", "#d8262c", "#2f7fd0", "#2f9e5a", "#e08a12", "#8e44ad", "#17a2a8"];
function spots(n) = concat(n % 2 == 1 ? [[0, 0]] : [], n > 1 ? [[-q, q], [q, -q]] : [], n > 3 ? [[q, q], [-q, -q]] : [], n == 6 ? [[-q, 0], [q, 0]] : []);
module domino(m, n, show) { piece("domino", "hardwood", "#f3dfb4") linear_extrude(thick) offset(2) square([w - 4, t - 4], center = true);
  if (show) { piece("line", "paper", "#7a4326") translate([-w*0.4, -0.6, thick]) cube([w*0.8, 1.2, 0.5]); for (k = [[m, 1], [n, -1]], p = spots(k[0])) piece("spot", "paper", colours[k[0]]) translate([p[0], p[1] + k[1]*t/4, thick]) cylinder(d = spot, h = 0.5, $fn = 12); } }
piece("box bottom", "plywood", "#8a4f26") translate([-L/2, -D/2, 0]) cube([L, D, b]);
for (s = [-1, 1]) piece("long side", "plywood", "#8a4f26") difference() { translate([-L/2, s*(D - b)/2 - b/2, b]) cube([L, b, H + 7]); translate([-L/2 - (s > 0 ? 1 : 1), s*(D/2 - b*0.75) - b*0.26, b + H]) cube([L - b + 1, b*0.52, 3.4]); }
piece("closed end", "plywood", "#8a4f26") translate([L/2 - b, -I[1]/2, b]) cube([b, I[1], H + 7]);
piece("open end", "plywood", "#8a4f26") translate([-L/2, -I[1]/2, b]) cube([b, I[1], H]);
slides([1, 0, 0], by = open*L) piece("sliding lid", "plywood", "#c98d50") translate([-L/2 - open*L, -D/2 + b*0.52, b + H + 0.2]) difference() { cube([L - b, D - b*1.04, 3]); translate([14, D/2 - b*0.52, 1.2]) cylinder(d = 16, h = 6); }
for (z = [0 : rows - 1], y = [0, 1], x = [0 : 6]) translate([(x - 3)*(w + g), (y - 0.5)*(t + g), b + z*thick]) domino(x, (x*3 + y*2 + 1) % 7, z == rows - 1);
