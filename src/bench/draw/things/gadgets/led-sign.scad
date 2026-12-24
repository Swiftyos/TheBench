// LED sign
// also: open sign, shop sign, LED scroller, light-up sign, window sign, light sign
// Small lights in a black front spell a word, with a bright line round the edge. It hangs in the window on two chains.
place("hung");
pitch = 13;       // how far apart the lights are
light = 10;       // how big each light is
depth = 40;       // how deep the sign is
edge = 9;         // how wide the glowing edge is
chain = 150;      // how long the chains are
rows = [".###..####..#####.#...#", "#...#.#...#.#.....##..#", "#...#.#...#.#.....#.#.#", "#...#.####..####..#..##", "#...#.#.....#.....#...#", "#...#.#.....#.....#...#", ".###..#.....#####.#...#"];
nx = 23; ny = 7; l = min(light, pitch - 1.5); W = (nx + 2)*pitch + 2*edge; H = (ny + 2)*pitch + 2*edge; d = max(depth, 34); f = -d/2; m = H/2;
module plate(w, h, c) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c);
module at(y) translate([0, y, m]) rotate([90, 0, 0]) children();
function x(i) = (i - (nx - 1)/2)*pitch; function z(j) = ((ny - 1)/2 - j)*pitch;
piece("front", "printed plastic", "#1b1d21") at(f + 3) linear_extrude(3) difference() { plate(W, H, 22); for (j = [0 : ny - 1], i = [0 : nx - 1]) if (rows[j][i] == "#") translate([x(i), z(j)]) circle(d = l); }
for (j = [0 : ny - 1], i = [0 : nx - 1]) if (rows[j][i] == "#") piece("LED", "bought", "#ff4a4a") at(f + 4) translate([x(i), z(j), 0]) cylinder(d = l, h = 6);
piece("LED strip", "bought", "#4ac3ff") at(f) linear_extrude(4) difference() { plate(W - 6, H - 6, 19); plate(W - 6 - 2*edge, H - 6 - 2*edge, 12); }
piece("LED matrix", "bought", "#2f6b4c") at(f + 8) translate([0, 0, 2]) cube([(nx + 0.6)*pitch, (ny + 0.6)*pitch, 4], center = true);
piece("case", "printed plastic", "#2b2e34") at(d/2 - 3) linear_extrude(d - 6) difference() { plate(W, H, 22); plate(W - 5, H - 5, 19.5); }
piece("back", "printed plastic", "#2b2e34") at(d/2) linear_extrude(3) plate(W, H, 22);
piece("microcontroller board", "bought", "#1c5d99") translate([-W*0.2, d/2 - 7, m]) cube([51, 8, 21], center = true);
piece("USB socket", "bought", "#8a8d90") translate([W*0.2, d/2 - 7, 5]) cube([9, 8, 10], center = true);
piece("power switch", "bought", "#c8372d") translate([W*0.32, d/2 - 9, 3]) { cube([14, 9, 12], center = true); translate([2, 0, -6]) cube([6, 5, 4], center = true); }
for (s = [-1, 1]) piece("chain", "bought", "#b9bec5") hull() { translate([s*W*0.4, 0, H - 1]) sphere(d = 5); translate([s*6, 0, H + chain]) sphere(d = 5); }
piece("ring", "bought", "#b9bec5") translate([0, 0, H + chain + 6]) rotate([90, 0, 0]) rotate_extrude() translate([12, 0]) circle(d = 5);
