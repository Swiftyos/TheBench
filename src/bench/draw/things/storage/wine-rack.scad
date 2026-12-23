// Wine rack
// also: bottle rack, wine shelf, wine bottle holder, wine storage
// Bottles lie on their sides in scooped rails, so the corks stay wet. The front rails hold the necks and the back ones hold the bodies.
place("floor");
across = 4;       // how many bottles there are side by side
rows = 3;         // how many rows there are
bottle = 78;      // how wide the bottles are
depth = 260;      // how deep it is
leg = 34;         // how thick the uprights are
spare = 26;       // how much room there is between the bottles
holds(16, "a dozen full bottles", "back rail");
pitch = bottle + spare; in = across*pitch; row = bottle + 44; low = 60; height = low + rows*row + 25; lx = in/2 + leg/2; ly = depth/2 - leg/2; t = 18;
for (x = [-1, 1]) {
  for (y = [-1, 1]) piece("upright", "wood", "#a9713b") translate([x*lx, y*ly, 0]) linear_extrude(height) offset(4) square(leg - 8, center = true);
  for (z = [40, height - 45]) piece("end rail", "wood", "#a9713b") translate([x*lx, 0, z]) cube([t, 2*ly - leg, 44], center = true);
}
for (j = [0 : rows - 1]) translate([0, 0, low + j*row + bottle/2]) {
  piece("back rail", "wood", "#c98f52") translate([0, ly, 0]) rotate([90, 0, 0]) linear_extrude(t, center = true) difference() { translate([-in/2, -bottle/2 - 22]) square([in, bottle/2 + 4]); for (i = [0 : across - 1]) translate([(i - (across - 1)/2)*pitch, 0]) circle(d = bottle + 0.6); }
  piece("front rail", "wood", "#c98f52") translate([0, -ly, 0]) rotate([90, 0, 0]) linear_extrude(t, center = true) difference() { translate([-in/2, -50]) square([in, 46]); for (i = [0 : across - 1]) translate([(i - (across - 1)/2)*pitch, 0]) circle(d = 31); }
  for (i = [0 : across - 1]) if ((i + 2*j) % 5 != 3) translate([(i - (across - 1)/2)*pitch, depth/2 + 18, 0]) rotate([90, 0, 0]) {
    piece("wine bottle", "bought", i % 3 == 1 ? "#6b2737" : "#2f5d43") rotate_extrude() polygon([[0, 0], [bottle/2 - 3, 0], [bottle/2, 4], [bottle/2, 175], [bottle/2 - 9, 196], [17, 212], [15, 224], [15, 262], [0, 262]]);
    piece("foil cap", "bought", i % 3 == 1 ? "#c9a227" : "#a4243b") translate([0, 0, 262]) cylinder(d = 31, h = 42);
  }
}
piece("top bar", "wood", "#a9713b") translate([0, 0, height + 9]) linear_extrude(18, center = true) offset(6) square([in + 2*leg + 8, depth + 8], center = true);
