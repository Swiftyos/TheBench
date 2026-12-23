// Dice tower
// also: dice roller, castle dice tower, tabletop dice tower
// Drop the dice in at the top. They bounce down three sloping boards and roll out through the gate into the tray, so that nobody can cheat.
place("desk");
width = 100;      // how wide the tower is
height = 230;     // how high the tower is
depth = 90;       // how deep the tower is
tray = 130;       // how long the tray is
board = 6;        // how thick the wood is
slope = 40;       // how steep the boards inside are, degrees
b = board; w = width; d = depth; H = height; grey = "#8b9199"; dark = "#5d636b"; i = w - 2*b; front = -d/2; tooth = w/7;
module battlement(wide) { square([wide, H - 14]); for (k = [0 : 2 : round(wide/tooth)]) translate([k*wide/round(wide/tooth) - (k == 0 ? 0 : 0), H - 14.01]) square([min(tooth, wide - k*wide/round(wide/tooth)), 14]); }
for (s = [-1, 1]) piece("side wall", "plywood", grey) translate([s*(w - b)/2 - b/2, front, b]) rotate([90, 0, 90]) linear_extrude(b) battlement(d);
piece("back wall", "plywood", grey) translate([-i/2, d/2, b]) rotate([90, 0, 0]) linear_extrude(b) battlement(i);
piece("front wall", "plywood", grey) translate([-w/2, front, b]) rotate([90, 0, 0]) linear_extrude(b) difference() {
  battlement(w); translate([w/2, 0]) { translate([-i*0.36, -1]) square([i*0.72, H*0.2]); translate([0, H*0.2 - 1]) circle(d = i*0.72); }
  for (k = [-1, 1]) translate([w/2 + k*w*0.2, H*0.62]) { translate([-4, 0]) square([8, 24]); translate([0, 24]) circle(d = 8); }
}
for (q = [[0.72, -1], [0.44, 1]]) piece("sloping board", "plywood", "#d9b382") translate([0, q[1]*d*0.12, b + H*q[0]]) rotate([q[1]*slope, 0, 0]) cube([i, (d*0.62)/cos(slope), b], center = true);
piece("bottom slope", "plywood", "#d9b382") translate([-i/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(i) polygon([[front, b], [d/2 - b, b], [d/2 - b, b + d*0.62], [d/2 - b - 6, b + d*0.62], [front + 4, b + 4]]);
piece("floor", "plywood", dark) translate([-w/2 - 14, front - b - tray, 0]) cube([w + 28, d + tray + b, b]);
piece("felt", "felt", "#1f8a48") translate([-w/2 - 8, front - b - tray + b, b]) cube([w + 16, tray - b - 1, 2]);
for (s = [-1, 1]) piece("tray side", "plywood", grey) translate([s*(w/2 + 11) - b/2, front - b - tray, b]) cube([b, tray, 26]);
piece("tray front", "plywood", grey) translate([-w/2 - 8, front - b - tray, b]) cube([w + 16, b, 26]);
for (q = [[-20, 60, 12, "#d8342c"], [18, 84, 40, "#f2c230"]]) piece("die", "bought", q[3]) translate([q[0], front - b - q[1], b + 2 + 8]) rotate(q[2]) cube(16, center = true);
piece("flag pole", "wood", "#7a4326") translate([-w/2 + 10, front - 4, b + H]) cylinder(d = 5, h = 46);
piece("flag", "felt", "#d8342c") translate([-w/2 + 12, front - 4, b + H + 20]) rotate([90, 0, 0]) linear_extrude(2, center = true) polygon([[0, 0], [38, 12], [0, 25]]);
