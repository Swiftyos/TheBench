// Reflow oven
// also: solder oven, soldering oven, reflow soldering oven, PCB oven
// It bakes a circuit board so that the solder on it melts and all the parts are fixed at once. It warms up, holds, gets hot for a moment and cools down by itself.
place("desk");
width = 440;      // how wide it is
depth = 320;      // how deep it is
height = 250;     // how high it is
panel = 110;      // how wide the control side is
door = 160;       // how high the glass door is
board = 120;      // how wide the circuit board is
t = 1.5; foot = 16; H = foot + height; ow = width - panel; ox = -panel/2; px = width/2 - panel/2; zd = foot + 24; fy = -depth/2; zr = foot + height*0.42; red = "#d5382c"; dark = "#26282c";
piece("case", "steel", red) translate([0, 0, foot + height/2]) difference() { cube([width, depth, height], center = true); translate([0, -t, 0]) cube([width - 2*t, depth, height - 2*t], center = true); for (i = [0 : 5]) translate([width/2, 20 + i*14, height*0.3]) cube([20, 6, 50], center = true); }
piece("oven box", "steel", "#b9bdc2") translate([ox, 8, foot + height/2]) difference() { cube([ow - 30, depth - 40, height - 40], center = true); translate([0, -4, 0]) cube([ow - 33, depth - 40, height - 43], center = true); }
piece("front plate", "steel", dark) translate([0, fy + t/2, foot + height/2]) difference() { cube([width - 2*t, t, height - 2*t], center = true); translate([ox, 0, zd + door/2 - foot - height/2]) cube([ow - 60, 9, door - 30], center = true); }
for (s = [-1, 1]) piece("rack holder", "steel", "#8d9298") translate([ox + s*(ow/2 - 21.5), 4, zr - 7]) cube([10, depth - 60, 3], center = true);
piece("rack", "steel", "#c9ccd0") translate([ox, 4, zr - 4]) { for (i = [-7 : 7]) translate([i*(ow - 50)/15, 0, 0]) rotate([90, 0, 0]) cylinder(d = 3, h = depth - 66, center = true, $fn = 10); for (s = [-1, 1]) translate([0, s*(depth/2 - 40), 0]) rotate([0, 90, 0]) cylinder(d = 3, h = ow - 36, center = true, $fn = 10); }
translate([ox, 0, zr - 2.5]) { piece("circuit board", "bought", "#1f8a4f") translate([0, 0, 0.8]) cube([board, board*0.7, 1.6], center = true); piece("chip", "bought", "#17181a") for (p = [[0, 0, 26], [-0.3, 0.18, 16], [0.3, -0.16, 18], [0.32, 0.2, 12], [-0.3, -0.18, 12]]) translate([p[0]*board, p[1]*board, 3.1]) cube([p[2], p[2], 3], center = true); }
for (z = [foot + 40, H - 40], y = [-0.2, 0.2]) piece("heater", "bought", "#ff7a2f") translate([ox, y*depth, z]) rotate([0, 90, 0]) cylinder(d = 9, h = ow - 34, center = true);
opens([ox, fy, zd], [1, 0, 0], by = 90) {
  piece("door frame", "steel", "#c9ccd0") translate([ox, fy - 7, zd + door/2]) difference() { cube([ow - 16, 14, door], center = true); cube([ow - 76, 20, door - 50], center = true); }
  piece("window", "glass", "#46525c") translate([ox, fy - 7, zd + door/2]) cube([ow - 76, 5, door - 50], center = true);
  piece("door handle", "bought", dark) translate([ox, fy - 14, zd + door - 12]) { for (s = [-1, 1]) translate([s*(ow*0.3), -12, 0]) cube([10, 24, 10], center = true); translate([0, -28, 0]) rotate([0, 90, 0]) cylinder(d = 16, h = ow*0.7, center = true); }
}
translate([px, fy, 0]) rotate([90, 0, 0]) { piece("display", "bought", "#4aa3ff") translate([0, H - 50, 2]) cube([80, 36, 5], center = true); piece("graph", "paper", "#ffd23f") translate([-32, H - 62, 4.5]) linear_extrude(0.5) for (p = [[[0, 0], [16, 12]], [[16, 12], [34, 13]], [[34, 13], [46, 25]], [[46, 25], [62, 2]]]) hull() for (q = p) translate(q) circle(d = 2.4, $fn = 10); piece("knob", "bought", red) translate([0, foot + 100, 0]) cylinder(d = 40, h = 20); piece("arcade button", "bought", "#3fae5a") translate([0, foot + 44, 0]) cylinder(d = 28, h = 10); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#1c1d20") translate([x*(width/2 - 36), y*(depth/2 - 36), 0]) cylinder(d = 30, h = foot);
translate([px, 40, foot + t]) { piece("microcontroller board", "bought", "#1f7a55") translate([0, 0, 7]) cube([54, 70, 14], center = true); piece("relay", "bought", "#2f6fb5") translate([0, 66, 14]) cube([50, 34, 28], center = true); }
piece("temperature sensor", "bought", "#c9ccd0") translate([ox, depth/2 - 15, zr + 4]) rotate([90, 0, 0]) cylinder(d = 4, h = 110);
