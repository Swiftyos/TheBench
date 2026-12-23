// Scarf
// also: knitted scarf, wool scarf, winter scarf, striped scarf, football scarf
// A long knitted scarf, wound twice round the neck, with striped ends and a fringe hanging down in front.
place("body");
wide = 150;       // how wide the scarf is
hang = 460;       // how far the ends hang down
stripes = 7;      // how many stripes there are on each end
neck = 170;       // how wide the loop round the neck is
fringe = 70;      // how long the fringe is
knit = 14;        // how thick the scarf is, folded
r = neck/2 + 32; h = hang; zt = fringe + h + 12; b = h/stripes; red = "#c8323c"; cream = "#f6ecd2";
module wind(z, tilt, big, c) piece("wind", "wool", c) translate([0, 0, z]) rotate([tilt, tilt*0.5, 0]) scale([1, 0.92, 1]) rotate_extrude() translate([r + big, 0]) scale([0.62, 1]) circle(d = wide*0.5);
wind(zt + 14, 0, 0, red);
translate([0, 0, 0]) wind(zt + 14 + wide*0.44, 0, 2, cream);
for (s = [-1, 1]) translate([s*wide*0.42, -r*0.92 - (s < 0 ? 0 : 6), zt - 4]) rotate([0, s*5, 0]) {
  long = s < 0 ? 1 : 0.86;
  for (i = [0 : stripes - 1]) piece("stripe", "wool", i%2 ? cream : red) translate([0, 0, -(i + 1)*b*long]) rotate([90, 0, 0]) linear_extrude(knit, center = true) let(w0 = wide*(i == 0 ? 0.36 : 0.45), w1 = wide*0.45) polygon([[-w1, 0], [w1, 0], [w0, b*long], [-w0, b*long]]);
  piece("fringe", "yarn", red) translate([0, 0, -h*long]) rotate([90, 0, 0]) linear_extrude(knit*0.5, center = true) { translate([-wide*0.45, -6]) square([wide*0.9, 6]); for (i = [0 : 8]) translate([(i - 4)*wide*0.1, -5]) polygon([[-3, 0], [3, 0], [5.5, 5 - fringe], [-5.5, 5 - fringe]]); }
}
