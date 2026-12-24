// Funnel
// also: kitchen funnel, filling funnel, jam funnel, bottle funnel
// A wide cone that ends in a narrow pipe, for pouring into a bottle without spilling. Small ribs on the pipe let the air out as you pour.
place("hand");
across = 140;     // how wide the top is
cone = 75;        // how high the cone is
pipe = 65;        // how long the pipe is
bore = 17;        // how wide the pipe is
wall = 2;         // how thick the wall is
ribs = 4;         // how many ribs there are
R = across/2; q = bore/2; top = pipe + cone;
piece("funnel", "printed plastic", "#f2b632") {
  rotate_extrude() polygon([[q - 1.5, 0], [q + wall - 1.5, 0], [q + wall + 1, pipe], [R, top], [R, top + 14], [R + 4, top + 15], [R + 4, top + 18], [R - wall, top + 18], [R - wall, top + 1], [q + 1, pipe + 1]]);
  for (i = [0 : ribs - 1]) rotate(45 + i*360/ribs) translate([0, wall/2, 0]) rotate([90, 0, 0]) linear_extrude(wall) polygon([[q + wall - 1.8, 5], [q + wall + 0.6, 5], [q + wall + 9, pipe + 8], [q + wall, pipe]]);
  translate([0, R + 14, top + 15]) linear_extrude(3) difference() { hull() { circle(d = 26); translate([-16, -13]) square([32, 1]); } circle(d = 12); }
}
