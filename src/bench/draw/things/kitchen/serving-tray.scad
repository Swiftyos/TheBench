// Serving tray
// also: breakfast tray, tea tray, butler's tray, wooden tray
// A flat wooden tray with a low rim all round. The two ends rise up and have holes for your hands.
place("desk");
length = 480;     // how long it is
width = 320;      // how wide it is
side = 45;        // how high the long sides are
end = 85;         // how high the ends are
board = 12;       // how thick the wood is
hole = 110;       // how wide the hand holes are
holds(4, "plates and cups", "bottom");
piece("bottom", "plywood", "#e9d3a6") translate([0, 0, 3]) cube([length, width, 6], center = true);
for (s = [-1, 1]) piece("long side", "plywood", "#2f7f86") translate([0, s*(width - board)/2, 6 + side/2]) cube([length - 2*board, board, side], center = true);
for (s = [-1, 1]) piece("end", "plywood", "#2f7f86") translate([s*(length - board)/2, 0, 6]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() {
  union() { translate([-width/2, 0]) square([width, side]); hull() { translate([-width/2, side - 1]) square([width, 1]); for (k = [-1, 1]) translate([k*(hole/2 + 8), end - 22]) circle(r = 22); } }
  hull() for (k = [-1, 1]) translate([k*(hole/2 - 13), end - 27]) circle(r = 12);
}
