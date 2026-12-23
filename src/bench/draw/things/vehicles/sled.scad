// Sled
// also: sledge, wooden sled, toboggan, snow sled, sleigh for kids
// Two curved wooden runners with a strip of steel underneath slide over the snow. You sit on the slats and pull it back up by the rope.
place("outside");
length = 1000;    // how long the seat is
width = 380;      // how wide the sled is
height = 230;     // how high the seat is
slats = 5;        // how many slats the seat has
curl = 150;       // how big the curl at the front is
wood = 22;        // how thick the runners are
holds(90, "a rider", "seat bearer");
x = width/2 - wood/2; L = length/2; b = 40; yc = -L + 20; oak = "#d9a566"; red = "#d0392c"; steel = "#c9ced3"; zr = 3; zt = height - 27; ws = (width - 2*wood - 10)/slats;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module bend(r1, r2) translate([yc, zr + curl + b]) intersection() { difference() { circle(r = r2, $fn = 60); circle(r = r1, $fn = 60); } polygon([[1, 1], [1, -900], [-900, -900], [-900, 420], [-60, 420]]); }       // the curled front, seen from the side
for (s = [-1, 1]) translate([s*x, 0, 0]) { piece("runner", "hardwood", oak) side(wood) { translate([yc, zr]) square([L - yc, b]); bend(curl, curl + b); translate([L, zr + b/2 + 10]) circle(d = 20); }
  piece("steel strip", "steel", steel) side(wood - 4) { translate([yc, 0]) square([L - yc, zr]); bend(curl + b, curl + b + zr); }
  for (y = [-L*0.62, 0, L*0.72]) piece("upright", "hardwood", oak) translate([0, y, (zr + b + zt - 40)/2]) cube([wood, 44, zt - 40 - zr - b], center = true); }
for (y = [-L*0.62, 0, L*0.72]) { piece("seat bearer", "hardwood", red) translate([0, y, zt - 20]) cube([width, 44, 40], center = true); }
for (i = [0 : slats - 1]) piece("seat slat", "hardwood", i % 2 == 0 ? oak : red) translate([(i - (slats - 1)/2)*ws, 0, height - 13.5]) cube([ws - 9, length, 27], center = true);
q = [0, yc - (curl + b/2)*cos(20), zr + curl + b + (curl + b/2)*sin(20)];
piece("front bar", "hardwood", red) translate(q) rotate([0, 90, 0]) cylinder(d = 25, h = width + 60, center = true);
piece("pull rope", "rope", "#f2ead8") { p = [[-width/2 - 16, q[1], q[2]], [-150, q[1] - 210, 60], [0, q[1] - 300, 12], [150, q[1] - 210, 60], [width/2 + 16, q[1], q[2]]]; for (i = [0 : 3]) hull() { translate(p[i]) sphere(d = 9, $fn = 8); translate(p[i + 1]) sphere(d = 9, $fn = 8); } for (i = [0, 4]) translate(p[i]) rotate([0, 90, 0]) difference() { cylinder(d = 41, h = 9, center = true); cylinder(d = 25, h = 20, center = true); } }
