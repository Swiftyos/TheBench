// Router case
// also: wifi router, internet router, network box, wifi box, access point
// A flat box for the computer that shares the internet around the house. The antennas tip and turn to reach the far rooms.
place("desk");
width = 230;      // how wide it is
depth = 150;      // how deep it is
height = 34;      // how high it is
antennas = 4;     // how many antennas there are
reach = 172;      // how long the antennas are
lights = 6;       // how many lights there are
wall = 2.4;       // how thick the walls are
corner = 18;      // how round the corners are
w = max(width, 200); d = max(depth, 130); h = max(height, 32); f = -d/2; foot = 4; z = foot + h; zp = foot + h*0.5;
module slab(o, h) linear_extrude(h) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(d/2 - corner)]) circle(r = corner + o, $fn = 32);
piece("case", "printed plastic", "#2b3a55") difference() { translate([0, 0, foot]) slab(0, h - 6); translate([0, 0, foot + wall]) slab(-wall, h); for (i = [-1.5 : 1.5]) translate([i*17.4 - 20, d/2, foot + wall + 9]) cube([15, 30, 13], center = true); }
piece("lid", "printed plastic", "#f5f2ea") translate([0, 0, z - 6]) difference() { hull() { slab(0, 2); translate([0, 0, 5.9]) slab(-5, 0.1); } translate([0, 0, -1]) slab(-wall - 3, 4.6); for (i = [-6 : 6]) translate([i*10, d*0.14, 0]) cube([4.4, d*0.34 - abs(i)*3, 40], center = true); }
for (i = [0 : lights - 1]) piece("LED", "bought", i == lights - 1 ? "#ffc53d" : "#5ef07a") translate([(i - (lights - 1)/2)*18, f + 26, z]) { translate([0, 0, -7]) cylinder(d = 6, h = 7); sphere(d = 6); }
for (i = [0 : antennas - 1]) let(x = (antennas < 2 ? 0 : i/(antennas - 1) - 0.5)*(w - 2*corner - 6), lean = (antennas < 2 ? 0 : i/(antennas - 1) - 0.5)*36) { piece("antenna joint", "bought", "#26282c") translate([x, d/2, zp]) rotate([-90, 0, 0]) { translate([0, 0, -10]) cylinder(d = 8, h = 11); cylinder(d = 14, h = 10); }
  turns([x, d/2 + 16, zp], [0, 1, 0]) piece("antenna", "bought", "#26282c") translate([x, d/2 + 16, zp]) { rotate([90, 0, 0]) cylinder(d = 16, h = 12, center = true); rotate([0, lean, 0]) hull() { cylinder(d = 10, h = 9); translate([0, 0, reach]) scale([1, 0.6, 1]) cylinder(d = 17, h = 1); } } }
for (i = [-1.5 : 1.5]) piece("network plug", "bought", i > 1 ? "#ffc53d" : "#dfe3e6") translate([i*17.4 - 20, d/2 - 9, foot + wall + 8.4]) difference() { cube([14.6, 17, 11.8], center = true); translate([0, 8, 0]) cube([11, 12, 7], center = true); }
piece("computer board", "bought", "#1f6f4a") translate([-20, -4, foot + wall + 4]) cube([110, 90, 8], center = true);
piece("power socket", "bought", "#26282c") translate([w*0.32, d/2 - 6, foot + wall + 8]) cube([12, 13, 11], center = true);
piece("power button", "bought", "#ff7a3d") translate([w/2 - 26, f + 26, z]) { translate([0, 0, -9]) cylinder(d = 9, h = 10); cylinder(d = 14, h = 2); }
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 26), y*(d/2 - 24), 0]) cylinder(d = 16, h = foot);
