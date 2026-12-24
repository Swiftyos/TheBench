// Signal sender
// also: transmitter, infrared transmitter, infrared sender, signal device, beacon, emitter, pulse sender, signal transmitter, remote blaster
// Press the big button, and the lights on the front edge blink out a coded signal. Other gadgets that are listening do what it says.
place("desk");
width = 74;       // how wide it is
length = 126;     // how long it is
thick = 28;       // how thick it is
wall = 2.4;       // how thick the walls are
corner = 17;      // how round the corners are
lights = 3;       // how many lights there are on the front edge
button = 30;      // how big the button is
w = max(width, lights*15 + 36, 68); L = max(length, 118); t = max(thick, 26); b = 3.2; f = -L/2; yb = L*0.14; p = (w - 2*corner - 4)/max(lights - 1, 1);
module slab(h, o) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(L/2 - corner)]) circle(r = corner - o, $fn = 32);
piece("case", "printed plastic", "#2b3a55") translate([0, 0, b]) { slab(t - b, 0); fillet(6, "top"); shell(wall, open = "bottom"); cut("wall", "top") for (i = [-2 : 2]) translate([i*6, L/2 - 15]) square([2.4, 12], center = true); }
piece("bottom", "printed plastic", "#ff7a3d") { slab(b, 0); fillet(2, "bottom"); }
for (i = [0 : lights - 1]) piece("infrared LED", "bought", "#ff5a6e") translate([(i - (lights - 1)/2)*min(p, 18), f, t*0.5]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 8, h = 9); cylinder(d = 11, h = 1.6); cylinder(d = 8, h = 5); translate([0, 0, 5]) sphere(d = 8); }
piece("big button", "bought", "#e4372e") translate([0, yb, t]) { translate([0, 0, -9]) cylinder(d = button - 8, h = 10); cylinder(d = button + 6, h = 2); translate([0, 0, 2]) cylinder(d1 = button, d2 = button - 4, h = 5); }
for (i = [0 : 2]) piece("signal wave", "printed plastic", "#ffc53d") translate([0, yb, t]) linear_extrude(1.2) difference() { circle(r = button/2 + 13 + i*8, $fn = 48); circle(r = button/2 + 9 + i*8, $fn = 48); for (s = [-1, 1]) rotate(s*(48 - i*7)) translate([s*100, 0]) square([200, 300], center = true); translate([0, 150]) square([300, 300], center = true); }
piece("LED", "bought", "#7be07b") translate([w/2 - 15, L/2 - 15, t]) { translate([0, 0, -8]) cylinder(d = 5, h = 8); sphere(d = 5); }
piece("battery box", "bought", "#26282c") translate([0, L/2 - wall - 31, b + 8]) cube([62, 58, 16], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([0, f + wall + 24, b + 4]) cube([51, 21, 8], center = true);
piece("power switch", "bought", "#c8372d") translate([-w/2, -L*0.2, t*0.52]) { translate([4, 0, 0]) cube([10, 14, 7], center = true); translate([-2, 2, 0]) cube([4, 5, 4], center = true); }
