// Dish rack
// also: drying rack, dish drainer, draining rack, folding dish rack
// Two frames of round bars crossed like scissors. Plates stand in the V and drip dry, and it folds flat for the drawer.
place("desk");
width = 460;      // how wide it is
bars = 9;         // how many bars there are in each frame
spread = 40;      // how far each frame leans, degrees
cross = 110;      // how high the frames cross
arm = 185;        // how long the arms of the V are
plate = 230;      // how big the plates are
holds(6, "wet plates", "middle rail");
t = 12; bw = 24; low = (cross - bw/2)/cos(spread); pitch = (width - 90)/(bars - 1); m = 45; r = plate/2; up = m*cos(spread) + sqrt((r + 9)*(r + 9) - pow(m*sin(spread), 2));
module frame(w, off, s, c) translate([0, 0, cross]) rotate([-s*spread, 0, 0]) {
  for (x = [-1, 1]) piece("end bar", "bamboo", c) translate([x*(w - t)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { translate([0, -low]) circle(d = bw); translate([0, arm]) circle(d = bw); }
  for (z = [-low + 18, arm - 6]) piece("long rail", "bamboo", c) translate([0, 0, z]) cube([w - 2*t, 12, 20], center = true);
  piece("middle rail", "bamboo", c) translate([0, 0, m]) rotate([0, 90, 0]) cylinder(d = 18, h = w - 2*t, center = true);
  for (i = [0 : bars - 1]) piece("round bar", "bamboo", "#f3dfae") translate([(i - (bars - 1)/2)*pitch + off, 0, -low + 18]) cylinder(d = 8, h = low + arm - 24);
}
frame(width, -5, 1, "#d9a866");
opens([0, 0, cross], [1, 0, 0], by = 2*spread - 14) frame(width - 2*t - 1, 5, -1, "#d9a866");
for (x = [-1, 1]) piece("pivot bolt", "bought", "#8a8d90") translate([x*(width/2 - t), 0, cross]) rotate([0, 90, 0]) cylinder(d = 6, h = 2*t + 8, center = true);
for (i = [0 : bars - 2]) if (i % 3 != 2) piece("plate", "bought", i % 2 ? "#f7f5ef" : "#6fa8bf") translate([(i - (bars - 2)/2)*pitch - 7, 0, cross + up]) rotate([0, 90, 0]) rotate_extrude() polygon([[0, 0], [r*0.6, 0], [r*0.66, 2], [r - 1, 10], [r, 14], [r - 5, 14], [r*0.64, 7], [0, 5]]);
