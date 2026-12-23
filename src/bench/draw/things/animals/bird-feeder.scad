// Bird feeder
// also: seed feeder, hopper feeder, hanging bird feeder, bird food house
// Seeds slide down between two clear sides onto a tray. The front of the roof lifts to fill it, and wide eaves keep the seeds dry.
place("hung");
width = 280;      // how wide the tray is
deep = 230;       // how deep the tray is
height = 180;     // how high the seed box is
pitch = 38;       // how steep the roof is, degrees
board = 22;       // how thick the wood is
slot = 14;        // how big the gap is that lets the seeds out
cord = 260;       // how long the cords are
a = deep*0.22; b = deep*0.36; ze = board + height; rz = ze + (b - 11)*tan(pitch); up = board/cos(pitch); ye = deep/2 + 45; long = width + 70; ring_z = rz + up + cord; inner = width - 2*board;
function Y(z) = a + (b - a)*(z - board)/height;
module along(l) rotate([90, 0, 90]) linear_extrude(l, center = true) children();
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v)); }
piece("tray", "wood", "#d9a566") translate([0, 0, board/2]) difference() { cube([width, deep, board], center = true); for (x = [-0.4, 0, 0.4], y = [-0.42, 0.42]) translate([x*width, y*deep, 0]) cylinder(d = 6, h = 50, center = true); }
for (s = [-1, 1]) { piece("long rim", "wood", "#3f8f6a") translate([0, s*(deep + 22)/2, 23.5]) cube([width + 44, 22, 47], center = true); piece("short rim", "wood", "#3f8f6a") translate([s*(width + 22)/2, 0, 23.5]) cube([22, deep, 47], center = true);
  piece("end board", "wood", "#d9a566") translate([s*(width - board)/2, 0, 0]) along(board) polygon([[-a, board], [a, board], [b, ze], [11, rz], [-11, rz], [-b, ze]]);
  piece("clear side", "clear plastic", "#d7eef5") along(inner) polygon([[s*(Y(board + slot) - 3), board + slot], [s*Y(board + slot), board + slot], [s*b, ze], [s*(b - 3), ze]]);
  piece("screw eye", "bought", "#8d9298") translate([s*width*0.3, 0, rz + up]) { translate([0, 0, -12]) cylinder(d = 4, h = 16); translate([0, 0, 10]) rotate([90, 0, 0]) rotate_extrude() translate([8, 0]) circle(d = 4); }
  piece("cord", "rope", "#b98a57") line([s*width*0.3, 0, rz + up + 18], [s*4, 0, ring_z - 14], 5); }
piece("bird seed", "bought", "#c9953f") along(inner) polygon([[-a + 4, board], [a - 4, board], [Y(board + slot) - 3.2, board + slot + 6], [Y(ze - 50) - 3.2, ze - 50], [-Y(ze - 50) + 3.2, ze - 50], [-Y(board + slot) + 3.2, board + slot + 6]]);
piece("ridge bar", "wood", "#8a5a34") translate([0, 0, rz + up/2]) cube([long, 22, up], center = true);
piece("roof back", "wood", "#c0392b") along(long) polygon([[11, rz], [ye, rz - (ye - 11)*tan(pitch)], [ye, rz + up - (ye - 11)*tan(pitch)], [11, rz + up]]);
opens([0, -11, rz + up], [1, 0, 0], by = -70) piece("roof front", "wood", "#c0392b") along(long) polygon([[-11.5, rz], [-ye, rz - (ye - 11)*tan(pitch)], [-ye, rz + up - (ye - 11)*tan(pitch)], [-11.5, rz + up]]);
piece("ring", "bought", "#8d9298") translate([0, 0, ring_z]) rotate([90, 0, 0]) rotate_extrude() translate([15, 0]) circle(d = 5);
