// Toolbox
// also: tool box, tool chest, tool case, metal toolbox, carrying box for tools
// A strong box with a handle on its lid, for carrying tools to where the work is. Two latches keep it shut, and a tray inside holds the small things.
place("desk");
width = 480;      // how wide it is
depth = 230;      // how deep it is
box = 170;        // how high the box is
lid = 62;         // how high the lid is
wall = 9;         // how thick the wood is
tray = 60;        // how deep the tray inside is
holds(12, "tools", "bottom");
red = "#cf3a2b"; steel = "#c3c8cd"; iw = width - 2*wall; id = depth - 2*wall; ridge = depth*0.42; zt = box + lid;
module end(x) translate([x, 0, 0]) rotate([90, 0, 90]) linear_extrude(wall, center = true) children();
piece("bottom", "plywood", "#d9b382") translate([0, 0, wall/2]) cube([iw, id, wall], center = true);
for (s = [-1, 1]) { end(s*(width - wall)/2) piece("end", "plywood", red) translate([-depth/2, 0]) square([depth, box]);
  piece(s < 0 ? "front" : "back", "plywood", red) translate([0, s*(depth - wall)/2, box/2]) cube([iw, wall, box], center = true);
  piece("tray rest", "wood", "#d9b382") translate([0, s*(id/2 - 7), box - tray - 7]) cube([iw, 14, 14], center = true); }
piece("tray", "plywood", "#e8cfa0") translate([0, 0, box - tray]) { translate([0, 0, (tray - 6)/2]) cube([iw - 4, id - 4, tray - 6], center = true); shell(6, open = "top"); }
piece("tray divider", "plywood", "#e8cfa0") translate([0, 0, box - tray/2]) cube([6, id - 16, tray - 14], center = true);
opens([0, depth/2, box], [1, 0, 0], by = -100) {
  for (s = [-1, 1]) end(s*(width - wall)/2) piece("lid end", "plywood", red) polygon([[-depth/2, box], [depth/2, box], [ridge/2, zt - wall], [-ridge/2, zt - wall]]);
  for (s = [-1, 1]) translate([0, 0, 0]) rotate([90, 0, 90]) linear_extrude(iw, center = true) piece(s < 0 ? "front slope" : "back slope", "plywood", red) polygon([[s*depth/2, box], [s*ridge/2, zt - wall], [s*(ridge/2 - wall*1.4), zt - wall], [s*(depth/2 - wall*1.4), box]]);
  piece("lid top", "plywood", red) translate([0, 0, zt - wall/2]) { cube([width, ridge + 8, wall], center = true); fillet(4, "top"); }
  piece("handle", "steel", steel) translate([0, 0, zt]) sweep([[-95, 0, 0], [-95, 0, 34], [95, 0, 34], [95, 0, 0]], d = 10, bend = 16);
  piece("grip", "rubber", "#26282c") translate([0, 0, zt + 34]) rotate([0, 90, 0]) { cylinder(d = 26, h = 130, center = true); }
  for (s = [-1, 1]) piece("handle plate", "bought", steel) translate([s*95, 0, zt]) difference() { linear_extrude(4) offset(6) square([30, 22], center = true); cylinder(d = 10.4, h = 20, center = true); }
}
for (s = [-1, 1]) piece("latch", "bought", steel) translate([s*width*0.3, -depth/2, box]) { translate([-17, -5, -52]) cube([34, 5, 46]); translate([-12, -10, -46]) cube([24, 6, 58]); }
for (x = [-1, 1], y = [-1, 1]) piece("corner cap", "bought", steel) translate([x*width/2, y*depth/2, 0]) difference() { translate([-x*13, -y*13, 15]) cube([30, 30, 30], center = true); translate([-x*30, -y*30, 20]) cube([60, 60, 42], center = true); }
