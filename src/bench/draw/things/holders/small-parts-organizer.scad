// Small parts organizer
// also: drawer cabinet, screw organizer, parts cabinet, small drawer unit, hardware organizer, nuts and bolts storage
// A box full of little drawers for screws and other small things, each with a finger pull and a label.
place("desk");
across = 4;       // how many drawers there are side by side
down = 4;         // how many drawers there are from top to bottom
drawer = 85;      // how wide each drawer is
high = 52;        // how high each drawer is
depth = 170;      // how deep it is
board = 9;        // how thick the box is
holds(12, "screws and bolts", "bottom");
shelf = 3; g = 1; px = drawer + 2*g + shelf; pz = high + 2*g + shelf; w = across*px - shelf + 2*board; h = down*pz - shelf + 2*board; t = 2; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182"];
for (z = [board/2, h - board/2]) piece(z < 9 ? "bottom" : "top", "plywood", "#e2c08d") translate([0, 0, z]) cube([w, depth, board], center = true);
for (s = [-1, 1]) piece("side", "plywood", "#e2c08d") translate([s*(w - board)/2, 0, h/2]) cube([board, depth, h - 2*board], center = true);
piece("back", "plywood", "#d8b27a") translate([0, depth/2 + 1.5, h/2]) cube([w, 3, h], center = true);
if (across > 1) for (i = [1 : across - 1]) piece("divider", "plywood", "#d8b27a") difference() { translate([-w/2 + board + i*px - shelf, -depth/2 + 2, board]) cube([shelf, depth - 2, h - 2*board]); if (down > 1) for (j = [1 : down - 1]) translate([-w, 0, board + j*pz - shelf]) cube([2*w, depth, shelf]); }
if (down > 1) for (j = [1 : down - 1]) piece("shelf", "plywood", "#d8b27a") difference() { translate([-w/2 + board, -depth/2 + 2, board + j*pz - shelf]) cube([w - 2*board, depth - 2, shelf]); if (across > 1) for (i = [1 : across - 1]) translate([-w/2 + board + i*px - shelf, -depth, 0]) cube([shelf, depth, h]); }
for (i = [0 : across - 1], j = [0 : down - 1]) translate([-w/2 + board + g + i*px + drawer/2, -depth/2, board + j*pz]) slides([0, -1, 0], by = depth*0.7) {
  piece("drawer", "printed plastic", cols[(i + j) % 4]) { difference() { translate([-drawer/2, 0, 0]) cube([drawer, depth - 6, high]); translate([-drawer/2 + t, t, t]) cube([drawer - 2*t, depth - 6 - 2*t, high]); translate([-drawer, depth*0.45, high*0.8]) cube([2*drawer, depth, high]); }
    translate([0, 0, high*0.3]) rotate([90, 0, 90]) linear_extrude(drawer*0.42, center = true) polygon([[0.1, 0], [-11, 2], [-13, 9], [-10, 9], [-8, 5], [0.1, 5]]); }
  piece("label", "paper", "#fbf7ea") translate([0, -0.5, high*0.72]) cube([drawer*0.55, 1, high*0.26], center = true);
}
