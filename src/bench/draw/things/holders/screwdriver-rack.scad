// Screwdriver rack
// also: screwdriver holder, screwdriver stand, screwdriver organizer
// Two boards on the wall, one above the other. The handles rest on the top one, and the holes in the lower one keep the blades straight.
place("wall");
drivers = 6;      // how many screwdrivers there are
pitch = 46;       // how far apart they are
depth = 80;       // how deep the boards are
gap = 80;         // how far apart the two boards are
hole = 12;        // how big the holes are
board = 18;       // how thick the boards are
holds(3, "screwdrivers", "top board");
width = drivers*pitch + 24; back = gap + 90; y = -board - depth*0.52; cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182", "#e07a3f", "#8f5aa0"];
piece("back board", "wood", "#e2b877") translate([0, 0, back/2]) rotate([90, 0, 0]) linear_extrude(board) offset(10) square([width + 10, back - 20], center = true);
for (z = [18, 18 + gap]) piece(z > 20 ? "top board" : "lower board", "wood", z > 20 ? "#3f7f8c" : "#4f95a3") translate([0, 0, z]) linear_extrude(board) difference() { translate([-width/2, -board - depth]) offset(8) offset(-8) square([width, depth + 8]); translate([-width/2 - 1, -board]) square([width + 2, 20]); for (i = [0 : drivers - 1]) translate([(i - (drivers - 1)/2)*pitch, y]) circle(d = z > 20 ? hole : hole*0.8); }
for (i = [0 : drivers - 1]) translate([(i - (drivers - 1)/2)*pitch, y, 18 + gap + board]) { k = 1 - i*0.07;
  piece("screwdriver handle", "bought", cols[i % 6]) { cylinder(d1 = 15*k + 1, d2 = 29*k, h = 14*k); translate([0, 0, 14*k]) cylinder(d = 29*k, h = 66*k, $fn = 8); translate([0, 0, 80*k]) sphere(d = 25*k); }
  piece("screwdriver blade", "bought", "#c3cbd0") translate([0, 0, -gap - board - 60*k]) { cylinder(d = 7.5*k, h = gap + board + 62*k); translate([0, 0, -9]) intersection() { cylinder(d1 = 9*k, d2 = 7.5*k, h = 10); translate([0, 0, 5]) cube([12, 3.4, 12], center = true); } }
}
