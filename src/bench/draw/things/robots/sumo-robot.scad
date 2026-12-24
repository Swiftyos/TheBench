// Sumo robot
// also: robot sumo, sumobot, mini sumo robot, pushing robot, ring robot
// A low, heavy box that shoves other robots out of a ring. Distance sensors behind its eyes find the other one, and a sensor under the blade sees the white edge.
place("floor");
width = 200;      // how wide it is, 200 is the most for a big one
length = 200;     // how long it is
height = 86;      // how high it is
wheel = 64;       // how big the wheels are across
tyre = 30;        // how wide the wheels are
wall = 3;         // how thick the shell is
nose = length*0.42; tilt = atan((height - 4)/nose); face = (height - 4)/sin(tilt); wy = length*0.2; pocket = tyre + 5; base = 14;
module body(o) rotate([90, 0, 90]) linear_extrude(width - 2*o, center = true) offset(-max(o, 0.001)) polygon([[-length/2, 4], [-length/2 + nose, height], [length*0.4, height], [length/2, height*0.6], [length/2, 4]]);
module slope(x, u) translate([x, -length/2, 4]) rotate([tilt, 0, 0]) translate([0, u, 0]) children();
piece("shell", "printed plastic", "#d5382c") difference() {
  body(0); body(wall); translate([0, 0, 0]) cube([width - 2*wall, length*2, 2*base], center = true);
  for (s = [-1, 1]) translate([s*(width - pocket)/2, wy, 0]) cube([pocket + 2, wheel + 10, 2*wheel + 8], center = true);
  for (s = [-1, 1]) slope(s*width*0.2, face*0.8) rotate(s*16) cube([width*0.26, face*0.17, 20], center = true);
}
piece("base plate", "steel", "#6d7278") translate([0, 0, base - 5]) linear_extrude(5) difference() { translate([0, 8]) square([width - 2*wall, length - 2*wall - 16], center = true); for (s = [-1, 1]) translate([s*(width - pocket)/2, wy]) square([pocket + 2, wheel + 10], center = true); }
piece("blade", "steel", "#c3c7cc") slope(0, face*0.31 - 3) translate([0, 0, 1.5]) cube([width, face*0.62, 3], center = true);
for (s = [-1, 1]) {
  piece("eye", "clear plastic", "#ffd23f") slope(s*width*0.2, face*0.8) rotate(s*16) translate([0, 0, -1.5]) cube([width*0.26, face*0.17, 3], center = true);
  piece("distance sensor", "bought", "#1c5d99") slope(s*width*0.2, face*0.8) translate([0, 0, -11]) cube([45, 20, 15], center = true);
  piece("gear motor", "bought", "#8d9298") translate([s*(width/2 - pocket - 27), wy, wheel/2]) rotate([0, 90, 0]) { cylinder(d = 32, h = 50, center = true); translate([0, 0, s*34]) cylinder(d = 6, h = 24, center = true); }
  piece("motor bracket", "printed plastic", "#ffd23f") translate([s*(width/2 - pocket - 27), wy, base]) difference() { union() { translate([0, 0, (wheel/2 - base)/2]) cube([36, 42, wheel/2 - base], center = true); translate([0, 0, 2.5]) cube([36, 72, 5], center = true); } translate([0, 0, wheel/2 - base]) rotate([0, 90, 0]) cylinder(d = 32, h = 60, center = true); }
  turns([s*width/2, wy, wheel/2], [1, 0, 0]) translate([s*(width/2 - tyre/2 - 1), wy, wheel/2]) rotate([0, 90, 0]) {
    piece("wheel", "aluminium", "#c3c7cc") difference() { cylinder(d = wheel - 14, h = tyre, center = true); for (a = [0 : 60 : 300]) rotate(a) translate([wheel*0.24, 0, 0]) cylinder(d = 9, h = tyre + 2, center = true); }
    piece("tyre", "rubber", "#23262a") difference() { cylinder(d = wheel, h = tyre - 1, center = true); cylinder(d = wheel - 14, h = tyre + 2, center = true); }
  }
}
piece("light sensor", "bought", "#1f7a55") translate([0, -length/2 + 34, base - 9]) cube([40, 12, 8], center = true);
piece("battery pack", "bought", "#26282c") translate([0, -length*0.1, base + 11]) cube([90, 34, 22], center = true);
piece("microcontroller board", "bought", "#1c5d99") translate([0, length*0.34, base + 7]) cube([70, 54, 14], center = true);
piece("switch", "bought", "#ffd23f") translate([width*0.22, length*0.25, height]) cylinder(d = 18, h = 6);
