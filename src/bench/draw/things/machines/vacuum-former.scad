// Vacuum former
// also: vacuum forming machine, vacuum forming table, plastic former, vac former
// A plastic sheet is clamped in the frame and warmed under the heater until it sags. You pull it down over a shape, and a vacuum cleaner sucks it tight against it.
place("desk");
width = 440;      // how wide the box is
depth = 360;      // how deep the box is
box = 110;        // how high the box is
post = 420;       // how long the posts are
frame = 34;       // how wide the frame's bars are
hose = 40;        // how wide the vacuum hose is
wall = 12;        // how thick the wood is
zt = box; zh = box + post; px = width/2 - 24; py = depth/2 - 24; zf = zt + post*0.52; iw = width - 116; id = depth - 116; red = "#d5382c"; wood = "#d8b27a";
for (s = [-1, 1]) { piece("side", "plywood", wood) translate([s*(width - wall)/2, 0, box/2]) cube([wall, depth, box], center = true);
  piece("front and back", "plywood", wood) translate([0, s*(depth - wall)/2, box/2]) difference() { cube([width - 2*wall, wall, box], center = true); if (s < 0) translate([-width*0.25, 0, 0]) rotate([90, 0, 0]) cylinder(d = hose, h = 99, center = true); } }
piece("bottom", "plywood", wood) translate([0, 0, wall/2]) cube([width - 2*wall, depth - 2*wall, wall], center = true);
piece("holed top", "plywood", "#e8cfa0") translate([0, 0, zt]) linear_extrude(wall) difference() { offset(10) square([width - 20, depth - 20], center = true); for (i = [-6 : 6], j = [-4 : 4]) translate([i*iw/13, j*id/9]) circle(d = 6, $fn = 12); }
piece("seal", "rubber", "#26282c") translate([0, 0, zt + wall]) linear_extrude(4) difference() { square([iw + 24, id + 24], center = true); square([iw + 8, id + 8], center = true); }
piece("shape to copy", "wood", "#c08a50") translate([0, 0, zt + wall]) { cylinder(d1 = 150, d2 = 132, h = 26); translate([0, 0, 26]) scale([1, 1, 0.75]) difference() { sphere(d = 120); translate([0, 0, -100]) cube(200, center = true); } for (a = [0 : 60 : 300]) rotate(a) translate([66, 0, 0]) cylinder(d1 = 26, d2 = 18, h = 32); }
for (x = [-1, 1], y = [-1, 1]) piece("post", "steel", "#c9ccd0") translate([x*px, y*py, zt + wall]) cylinder(d = 12, h = post - wall);
slides([0, 0, -1], by = post*0.44) translate([0, 0, zf]) {
  for (z = [0, 1]) piece(z > 0 ? "top frame" : "bottom frame", "plywood", red) translate([0, 0, z*15]) linear_extrude(wall) difference() { offset(8) square([width - 16, depth - 16], center = true); square([width - 80 - frame, depth - 80 - frame], center = true); for (x = [-1, 1], y = [-1, 1]) translate([x*px, y*py]) circle(d = 14); }
  piece("plastic sheet", "clear plastic", "#bfe3ee") translate([0, 0, wall]) linear_extrude(3) difference() { square([width - 90, depth - 90], center = true); }
  for (x = [-1, 1]) piece("frame clip", "bought", "#c9ccd0") translate([x*width*0.2, -depth/2 + 2, 13.5]) cube([26, 12, 36], center = true);
  piece("handle", "wood", "#26282c") translate([0, -depth/2 - 14, 6]) cube([110, 28, 20], center = true);
}
translate([0, 0, zh]) {
  piece("heater box", "steel", "#8d9298") translate([0, 0, 30]) difference() { cube([width, depth, 60], center = true); translate([0, 0, -3]) cube([width - 4, depth - 4, 60], center = true); }
  piece("heater", "bought", "#ff6a1f") translate([0, 0, 52]) for (i = [-3 : 3]) { translate([i*iw/7, 0, 0]) rotate([90, 0, 0]) cylinder(d = 10, h = id, center = true); if (i < 3) translate([(i + 0.5)*iw/7, (i % 2 == 0 ? 1 : -1)*id/2, 0]) rotate([0, 90, 0]) cylinder(d = 10, h = iw/7 + 10, center = true); }
  piece("corner plate", "steel", "#6b7078") for (x = [-1, 1], y = [-1, 1]) translate([x*px, y*py, 1.5]) cube([44, 44, 3], center = true);
}
piece("switch", "bought", red) translate([width*0.3, -depth/2 - 5, box/2]) cube([30, 10, 20], center = true);
piece("vacuum hose", "bought", "#4a4e55") { translate([-width*0.25, -depth/2 + wall, box/2]) rotate([90, 0, 0]) cylinder(d = hose, h = 60); for (i = [0 : 4]) hull() for (k = [i, i + 1]) translate([-width*0.25 - k*k*5, -depth/2 - 48 - k*24, max(hose/2, box/2 - k*k*2.6)]) sphere(d = hose); }
