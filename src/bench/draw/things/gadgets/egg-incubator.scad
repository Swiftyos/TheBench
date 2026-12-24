// Egg incubator
// also: hatching box, chick hatcher, incubator, egg hatcher
// It keeps eggs as warm and damp as under a hen for three weeks. A fan spreads the heat, and a motor rolls the eggs a little every few hours.
place("desk");
columns = 5;      // how many eggs there are along the front
rows = 3;         // how many rows of eggs there are
base_height = 92; // how high the base is
dome = 84;        // how high the clear lid is
wall = 3;         // how thick the walls are
pitch = 54; w = columns*pitch + 44; d = rows*pitch + 44; h = max(base_height, 78); lid = max(dome, 72); f = -d/2; tray = h - 26;
module slab(o, h) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - 22), y*(d/2 - 22)]) circle(r = 22 + o, $fn = 32);
piece("base", "printed plastic", "#ffcf4a") difference() { slab(0, h); translate([0, 0, wall]) slab(-wall, h); translate([-w*0.14, f, h*0.4]) cube([76, 6*wall, 32], center = true); }
piece("tray", "printed plastic", "#fbf8f0") difference() { translate([0, 0, tray]) slab(-wall - 0.4, 6); for (i = [0 : columns - 1], j = [0 : rows - 1]) translate([(i - (columns - 1)/2)*pitch, (j - (rows - 1)/2)*pitch, tray + 25]) scale([1, 1.25, 1]) sphere(d = 45); for (i = [0 : columns], j = [0 : rows]) translate([(i - columns/2)*pitch, (j - rows/2)*pitch, 0]) if (i > 0 && i < columns && j > 0 && j < rows) cylinder(d = 14, h = 2*h); }
for (i = [0 : columns - 1], j = [0 : rows - 1]) piece("egg", "bought", (i + j) % 3 == 0 ? "#e8b98f" : (i + j) % 3 == 1 ? "#f6e6d0" : "#d99a6c") translate([(i - (columns - 1)/2)*pitch, (j - (rows - 1)/2)*pitch, tray + 25]) scale([1, 1.25, 1]) sphere(d = 44);
opens([0, d/2, h], [1, 0, 0], by = 70) { piece("lid", "clear plastic", "#dcecf2") translate([0, 0, h]) difference() { hull() { slab(0, lid - 16); slab(-16, lid); } translate([0, 0, -1]) hull() { slab(-3, lid - 18); slab(-18, lid - 2); } }
  piece("handle", "printed plastic", "#ff6b4a") translate([0, 0, h + lid]) { for (s = [-1, 1]) translate([s*32, 0, 0]) cylinder(d = 12, h = 16); hull() for (s = [-1, 1]) translate([s*32, 0, 16]) sphere(d = 13); } }
piece("display", "bought", "#ffe9b8") difference() { translate([-w*0.14, f + wall + 3, h*0.4]) cube([84, 6, 38], center = true); translate([-w*0.14, f + wall + 1.4, h*0.4 - 11]) rotate([90, 0, 0]) linear_extrude(4) text("37.5", size = 22, halign = "center"); }
for (i = [0 : 2]) piece("button", "bought", i == 1 ? "#ff6b4a" : "#fbf8f0") translate([w*0.18 + i*24, f, h*0.4]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 12, h = 12); cylinder(d = 16, h = 1.4); }
piece("heating pad", "bought", "#c8372d") translate([0, 6, wall + 1]) cube([w*0.5, d*0.5, 2], center = true);
piece("fan", "bought", "#26282c") translate([0, 6, wall + 7]) cube([40, 40, 10], center = true);
piece("temperature and humidity sensor", "bought", "#f3f4f4") translate([-w/2 + wall + 5, 0, tray - 12]) cube([10, 16, 24], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([w*0.32, 4, wall + 7]) cube([54, 70, 14], center = true);
piece("gear motor", "bought", "#e8b93d") translate([-w*0.3, d/2 - wall - 11, tray - 9.5]) cube([64, 22, 19], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.32, d/2 - 4, h*0.24]) cube([9, 10, 6], center = true);
