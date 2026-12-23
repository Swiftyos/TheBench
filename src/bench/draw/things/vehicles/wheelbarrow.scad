// Wheelbarrow
// also: barrow, garden barrow, wooden wheelbarrow, one-wheeled cart
// Two long handles carry a tray behind one wheel. You lift the handles, and the wheel takes most of the weight.
place("outside");
reach = 1450;     // how long the handles are
grip = 580;       // how high the grips are
wheel = 380;      // how big the wheel is
tray = 600;       // how long the tray is at the bottom
width = 460;      // how wide the tray is at the bottom
deep = 240;       // how deep the tray is
ply = 12;         // how thick the tray boards are
holds(80, "soil", "tray floor");
R = wheel/2; b = 40; ya = 60; a = asin((grip - R)/(reach - ya)); Y = -620; y0 = ya + R + 40; y1 = y0 + tray; oak = "#d9a566"; dark = "#8a5a34"; green = "#4f8a5b"; steel = "#c9ced3";
function cx(y) = 82 + 190*y/reach;                                     // from the middle to a handle, y along the handle
function under(y) = R + (y - Y)*tan(a) - b/2/cos(a);                   // the underside of the handles, y along the ground
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module turn90() rotate([0, 90, 0]) children();
turns([0, Y, R], [1, 0, 0]) translate([0, Y, R]) turn90() { piece("tyre", "rubber", "#2b2d30") rotate_extrude($fn = 40) translate([R - 32, 0]) circle(d = 64, $fn = 14);
  piece("wheel", "bought", "#e0a526") difference() { union() { difference() { cylinder(d = wheel - 104, h = 46, center = true, $fn = 40); cylinder(d = wheel - 130, h = 60, center = true, $fn = 40); } for (i = [0 : 4]) rotate(i*72) translate([0, -14, -6]) cube([R - 60, 28, 12]); cylinder(d = 48, h = 90, center = true); } cylinder(d = 16, h = 200, center = true); }
  piece("axle", "steel", steel) cylinder(d = 16, h = 2*cx(ya) + b + 24, center = true); }
translate([0, Y, R]) rotate([a, 0, 0]) translate([0, -ya, -b/2]) {
  for (s = [-1, 1]) { piece("handle", "hardwood", oak) linear_extrude(b) polygon([[s*(cx(0) - b/2), 0], [s*(cx(0) + b/2), 0], [s*(cx(reach) + b/2), reach], [s*(cx(reach) - b/2), reach]]);
    piece("grip", "rubber", "#d9412f") translate([s*cx(reach - 60), reach - 60, b/2]) rotate(-s*atan(190/reach)) difference() { cube([b + 10, 132, b + 10], center = true); translate([0, -6, 0]) cube([b, 132, b], center = true); } }
  translate([0, 0, b]) { piece("tray floor", "plywood", oak) linear_extrude(ply) polygon([[-width*0.36, y0], [width*0.36, y0], [width/2, y1], [-width/2, y1]]);
    module board(n, p) piece(n, "plywood", green) hull() for (q = p) translate(q) cube([ply, ply, 1], center = true);
    f = width*0.36 + ply/2; g = width/2 + ply/2; z = ply/2; t = deep; e = 60;
    for (s = [-1, 1]) board("tray side", [[s*f, y0, z], [s*(f + e), y0 - 90, t], [s*g, y1, z], [s*(g + e), y1 + 60, t]]);
    board("tray front", [[-f + ply, y0 - ply/2, z], [f - ply, y0 - ply/2, z], [-f - e + ply, y0 - 90 - ply/2, t], [f + e - ply, y0 - 90 - ply/2, t]]);
    board("tray back", [[-g + ply, y1 + ply/2, z], [g - ply, y1 + ply/2, z], [-g - e + ply, y1 + 60 + ply/2, t], [g + e - ply, y1 + 60 + ply/2, t]]); } }
yl = Y + (y1 - 120)*cos(a); xl = cx((yl - Y)/cos(a) + ya);
for (s = [-1, 1]) translate([s*xl, 0, 0]) { piece("leg", "wood", dark) side(47) polygon([[yl - 22, 0], [yl + 22, 0], [yl + 22, under(yl + 22)], [yl - 22, under(yl - 22)]]);
  piece("leg brace", "wood", dark) side(47) polygon([[yl - 22, 90], [yl - 22, 150], [yl - 200, under(yl - 200)], [yl - 262, under(yl - 262)]]); }
piece("cross bar", "wood", dark) translate([0, yl, 180]) cube([2*xl - 47, 22, 75], center = true);
