// Air hockey table
// also: air hockey, table air hockey, hover hockey
// A fan blows air into the box under the top, and it comes out of small holes. The puck floats on that air and shoots across.
place("floor");
length = 1500;    // how long the table is
width = 760;      // how wide the table is
height = 780;     // how high the top is
goal = 260;       // how wide the goals are
gap = 100;        // how far apart the air holes are
rail = 50;        // how high the edge stands up
box = 130;        // how deep the air box is
b = 18; il = length - 2*b; iw = width - 2*b; z0 = height - box; nx = floor((il - 60)/gap); ny = floor((iw - 60)/gap); red = "#d9412f"; blue = "#2f6fb5"; w = "#26364a";
for (s = [-1, 1]) { piece("long side", "plywood", w) translate([0, s*(width - b)/2, z0 + (box + rail)/2]) cube([length, b, box + rail], center = true);
  piece("end", "plywood", w) translate([s*(length - b)/2, 0, z0]) rotate([90, 0, 90]) linear_extrude(b, center = true) difference() { translate([-iw/2, 0]) square([iw, box + rail]); translate([-goal/2, box]) square([goal, 20]); }
  piece("goal tray", "plywood", s < 0 ? red : blue) translate([s*(length/2 + 40), 0, height - 45]) difference() { cube([80, goal + 40, 70], center = true); translate([-s*10, 0, 10]) cube([80, goal + 16, 70], center = true); }
  for (y = [-1, 1]) piece("leg", "wood", "#c9ced3") translate([s*(length/2 - b - 60), y*(width/2 - b - 60), z0/2]) cube([69, 69, z0], center = true);
  piece("leg rail", "wood", "#c9ced3") translate([s*(length/2 - b - 60), 0, 200]) cube([44, iw - 189, 69], center = true); }
piece("top", "plywood", "#f4f6f8") translate([0, 0, height - 9]) linear_extrude(9) difference() { square([il, iw], center = true); for (x = [0 : nx], y = [0 : ny]) translate([(x - nx/2)*gap, (y - ny/2)*gap]) circle(d = 5, $fn = 6); }
piece("box floor", "plywood", "#d9b382") translate([0, 0, z0 + 6]) difference() { cube([il, iw, 12], center = true); cylinder(d = 112, h = 50, center = true); }
for (x = [-1, 1]) piece("middle batten", "wood", "#d9b382") translate([x*il/4, 0, z0 + 12 + (box - 21)/2]) cube([18, iw - 160, box - 21], center = true);
piece("centre lines", "paper", red) translate([0, 0, height]) linear_extrude(0.6) difference() { union() { square([8, iw - 2], center = true); circle(d = 220); } circle(d = 204); for (y = [0 : ny]) translate([0, (y - ny/2)*gap]) circle(d = 5, $fn = 6); }
piece("fan", "bought", "#2b2d30") translate([0, 0, z0 - 12.5]) difference() { cube([120, 120, 25], center = true); difference() { cylinder(d = 112, h = 40, center = true); cylinder(d = 40, h = 60, center = true); for (a = [0 : 45 : 135]) rotate([0, 0, a]) cube([130, 12, 60], center = true); } }
piece("power supply socket", "bought", "#2b2d30") translate([il/2 - 40 - 200, -width/2 + b + 20 + 70, z0 - 15]) cube([60, 60, 30], center = true);
piece("switch", "bought", red) translate([length/2 - 240, -width/2 - 6, z0 + 60]) cube([32, 12, 20], center = true);
piece("loose puck", "printed plastic", red) translate([-70, 60, height + 1]) cylinder(d = 63, h = 6);
for (s = [-1, 1]) piece("loose mallet", "printed plastic", s < 0 ? red : blue) translate([s*il*0.33, s*30, height + 0.6]) { cylinder(d = 95, h = 10); cylinder(d = 90, h = 24); cylinder(d1 = 40, d2 = 34, h = 62); translate([0, 0, 62]) sphere(d = 36, $fn = 20); }
