// Mosaic panel
// also: tile mosaic, mosaic picture, mosaic wall art, broken tile art, mosaic table top
// Small pieces of coloured tile set in grout on a round board. The rings of tiles make a sun.
place("wall");
across = 420;     // how wide the panel is
rings = 8;        // how many rings of tiles there are
rays = 8;         // how many rays there are
gap = 3;          // how wide the gaps between the tiles are
tile = 6;         // how thick the tiles are
board = 12;       // how thick the board is
R = across/2 - 16; k = R/(rings + 0.6); sun = ["#ffd21f", "#ffc61c", "#ffde55"]; sky = ["#1c4fa3", "#2f7fd0", "#4fb3e0", "#1c4fa3", "#2a65b8"];
module wedge(r1, r2, m) { a = 360/m; offset(-gap/2) polygon(concat([for (i = [0 : 3]) r1*[cos(a*(i/3 - 0.5)), sin(a*(i/3 - 0.5))]], [for (i = [3 : -1 : 0]) r2*[cos(a*(i/3 - 0.5)), sin(a*(i/3 - 0.5))]])); }
function count(j) = j < 1 ? rays : j < 3 ? 2*rays : 4*rays;   // the outer rings have more tiles, so that they all come out about as big
function ray(j, i) = j < 3 || (j < 5 ? i % 4 == 0 || i % 4 == 3 : i % 4 == 0);   // is this tile on one of the sun's rays?
rotate([90, 0, 0]) {
  piece("board", "plywood", "#8a5a30") cylinder(r = R + 6, h = board);
  piece("grout", "plaster", "#efe8d8") translate([0, 0, board]) cylinder(r = R + 6, h = 3);
  piece("rim", "bought", "#a86a2a") difference() { cylinder(r = R + 10, h = board + 3 + tile); translate([0, 0, -1]) cylinder(r = R + 6, h = 99); }
  translate([0, 0, board + 3]) { piece("middle tile", "clay", "#fff1a8") linear_extrude(tile) circle(r = k*0.6 - gap/2);
    for (j = [0 : rings - 1]) { m = count(j); for (i = [0 : m - 1]) { a = (i + (j < 5 ? 0.5 : 0))*360/m; on = ray(j, i); last = j == rings - 1; piece(last ? "edge tile" : on ? "sun tile" : "blue tile", "clay", last ? (i % 2 == 0 ? "#e4372e" : "#fff1d6") : on ? (j < 3 ? sun[(i*2 + j) % 3] : j < 5 ? "#ff9a1f" : "#f2701d") : sky[(i*3 + j*2) % 5]) rotate(a) linear_extrude(tile) wedge(k*(j + 0.6), k*(j + 1.6), m); } } }
}
