// LED matrix display
// also: pixel display, LED panel, pixel art frame, dot matrix, light panel
// A grid of small lights behind a black front with a hole for each. A little board turns them on one by one to make pictures and running words.
place("desk");
pitch = 17;       // how far apart the lights are
light = 11;       // how big each light is
depth = 44;       // how deep the frame is
board = 12;       // how thick the wood is
lean = 8;         // how far it leans back, degrees
pic = [".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."];
nx = 11; nz = 10; W = nx*pitch + 6; H = nz*pitch + 6; d = max(depth, 38); f = -d/2; function x(i) = (i - (nx - 1)/2)*pitch; function z(j) = H/2 + board - (j - (nz - 1)/2)*pitch;
translate([0, 0, 10]) rotate([-lean, 0, 0]) {
  for (s = [-1, 1]) { piece("side", "wood", "#c99a62") translate([s*(W + board)/2, 0, H/2 + board]) cube([board, d, H + 2*board], center = true); piece("rail", "wood", "#d8ac74") translate([0, 0, H/2 + board + s*(H + board)/2]) cube([W, d, board], center = true); }
  piece("front", "printed plastic", "#17181b") translate([0, f + 5, H/2 + board]) rotate([90, 0, 0]) linear_extrude(3) difference() { square([W, H], center = true); for (i = [0 : nx - 1], j = [0 : nz - 1]) translate([x(i), z(j) - H/2 - board]) circle(d = light); }
  for (j = [0 : 7], i = [0 : 8]) if (pic[j][i] == "#") piece("LED", "bought", "#ff3f5e") translate([x(i + 1), f + 9, z(j + 1)]) rotate([90, 0, 0]) cylinder(d = light, h = 6);
  piece("LED matrix", "bought", "#33363c") translate([0, f + 11, H/2 + board]) cube([W, 4, H], center = true);
  piece("back", "plywood", "#c99a62") translate([0, d/2 - 1.5, H/2 + board]) cube([W, 3, H], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - 7, H*0.4]) cube([51, 8, 21], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([W*0.3, d/2 - 4, board + 8]) cube([9, 10, 6], center = true);
}
for (s = [-1, 1]) piece("foot", "wood", "#7a4a2a") translate([s*W*0.36, 6, 0]) difference() { translate([0, 0, 13]) cube([20, d + 60, 26], center = true); translate([0, -6, 10]) rotate([-lean, 0, 0]) translate([-20, f - 0.2, 0]) cube([40, d + 0.4, 60]); }
