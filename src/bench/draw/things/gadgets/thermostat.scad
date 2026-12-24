// Thermostat
// also: room thermostat, smart thermostat, heating control, temperature controller, heating dial
// A round dial on the wall. Turn the ring to say how warm you want it, and a relay switches the heating on and off to keep it there.
place("wall");
dial = 100;       // how big the dial is across
depth = 36;       // how far it comes out from the wall
plate = 120;      // how wide the plate on the wall is
wall = 2.4;       // how thick the case is
notches = 40;     // how many notches there are
r = max(dial, 92)/2; d = max(depth, 34); p = max(plate, 2*r + 12); z = p/2;
module disc(r, t, y) translate([0, y, z]) rotate([90, 0, 0]) cylinder(r = r, h = t);
piece("wall plate", "printed plastic", "#d9d4c7") translate([0, d/2, z]) rotate([90, 0, 0]) linear_extrude(4) difference() { hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(p/2 - 18), y*(p/2 - 18)]) circle(r = 18); for (s = [-1, 1]) translate([s*(p/2 - 12), s*(p/2 - 12)]) circle(d = 5); }
piece("case", "printed plastic", "#f5f2ea") difference() { disc(r - 5, d - 4, d/2 - 4); disc(r - 5 - wall, d - 4 - wall, d/2 - 3); disc(r - 12, d, 0); for (i = [-3 : 3]) translate([i*7, 2, z - r]) cube([3.4, d*0.4, 40], center = true); }
turns([0, 0, z], [0, 1, 0]) piece("dial ring", "aluminium", "#c9ccd0") difference() { disc(r, d*0.45, -d/2 + d*0.45 - 1.5); disc(r - 4.6, d, 0); for (a = [0 : 360/notches : 359]) translate([0, -d/2 + 4, z]) rotate([0, a, 0]) translate([r, 0, 0]) cube([1.6, d, 1.8], center = true); }
piece("display", "bought", "#ff8a3d") difference() { disc(r - 6 - wall, 4, -d/2 + wall + 4); translate([0, -d/2 + wall + 1, z]) rotate([90, 0, 0]) { translate([0, -r*0.3, 0]) linear_extrude(3) text("21", size = r*0.62, halign = "center"); for (a = [-40 : 13 : 220]) rotate(a) translate([r*0.66, -0.6, 0]) cube([5, 1.4, 3]); } }
piece("battery box", "bought", "#26282c") translate([0, d/2 - 12, z - 10]) cube([58, 16, 31], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-13, d/2 - 7, z + 18]) cube([21, 6, 18], center = true);
piece("relay", "bought", "#2f6fd0") translate([13, d/2 - 11.5, z + 17]) cube([19, 15, 16], center = true);
piece("temperature sensor", "bought", "#e9e6df") translate([0, d/2 - 7, z - 31]) cube([14, 6, 8], center = true);
