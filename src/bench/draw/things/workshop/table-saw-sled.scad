// Table saw sled
// also: crosscut sled, saw sled, cross cut jig, table saw jig
// A flat board that slides in the grooves of a table saw and carries the wood straight past the blade. The clear cover keeps fingers away.
place("desk");
width = 720;      // how wide it is
depth = 560;      // how deep it is
base = 12;        // how thick the base is
fence = 95;       // how high the fences are in the middle
thick = 44;       // how thick the fences are
runner = 19;      // how wide the runners are
kerf = 3.2;       // how wide the saw's cut is
deep = 9; zb = deep; zt = deep + base; red = "#cf3a2b"; ply = "#e8cfa0"; oak = "#b5793f"; by = depth/2 - thick/2; cx = -40;
module outline(h, flat) polygon(concat([[-width/2, 0], [width/2, 0], [width/2, flat]], [for (t = [0 : 0.125 : 1.01]) [cx + 190 - t*70, flat + (h - flat)*(0.5 - 0.5*cos(180*t))]], [for (t = [0 : 0.125 : 1.01]) [cx - 120 - t*70, h - (h - flat)*(0.5 - 0.5*cos(180*t))]], [[-width/2, flat]]));
for (s = [-1, 1]) piece("runner", "hardwood", oak) translate([cx + s*145, 0, deep/2]) cube([runner, depth, deep], center = true);
piece("base", "plywood", ply) translate([0, 0, zb]) difference() { translate([-width/2, -depth/2, 0]) cube([width, depth, base]); translate([cx - kerf/2, -depth/2 + thick*0.6, -1]) cube([kerf, depth - thick*1.2, 99]); }
piece("front fence", "hardwood", oak) translate([0, -by, zt]) { rotate([90, 0, 0]) linear_extrude(thick, center = true) outline(fence, 62); fillet(3, "top front"); }
piece("back fence", "hardwood", oak) translate([0, by, zt]) { rotate([90, 0, 0]) linear_extrude(thick, center = true) outline(fence, 40); fillet(3, "top back"); }
for (y = [-1, 1]) piece("blade block", "hardwood", red) translate([cx, y*(depth/2 + 22), zb + 40]) { cube([90, 44, 80], center = true); fillet(8, "upright"); chamfer(4, "top"); }
for (s = [-1, 1]) piece("cover side", "clear plastic", "#bfe3ee") translate([cx + s*37.5, 0, zt + fence - 15]) cube([5, depth - 2*thick, 30], center = true);
piece("cover", "clear plastic", "#bfe3ee") translate([cx, 0, zt + fence + 2.5]) cube([80, depth - 20, 5], center = true);
slides([1, 0, 0], by = 70) translate([width/2 - 130, -by + thick/2, zt]) { piece("stop block", "hardwood", red) translate([0, 10, 32]) cube([44, 20, 62], center = true); piece("stop clamp", "bought", "#26292d") { translate([0, -thick/2 + 6, 66]) cube([28, thick + 30, 8], center = true); translate([0, -thick - 12, 38]) cube([28, 8, 64], center = true); translate([0, -thick - 16, 36]) rotate([90, 0, 0]) { cylinder(d = 10, h = 18); translate([0, 0, 16]) cylinder(d = 34, h = 16, $fn = 5); } } }
piece("wood being cut", "wood", "#f0d9a8") translate([(cx + kerf + width/2 - 152)/2, -by + thick/2 + 45, zt + 13.5]) cube([width/2 - 152 - cx - kerf, 90, 27], center = true);
piece("tape measure", "bought", "#f2c230") translate([width/4 + 45, -by + 9, zt + 63]) cube([width/2 - 100, 13, 2], center = true);
