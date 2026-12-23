// LED cube
// also: light cube, 3D LED display, 4x4x4 LED cube, cube of lights
// Rows and layers of small lights held up by thin wires, on a wooden box with the board in it. It draws moving patterns in the air.
place("desk");
side = 4;         // how many lights there are along each side
pitch = 26;       // how far apart the lights are
light = 9;        // how big each light is
base_height = 42; // how high the box is
board = 9;        // how thick the wood is
W = max((side - 1)*pitch + 54, 100); h = max(base_height, 36); o = light/2 + 0.5; function at(i) = (i - (side - 1)/2)*pitch; z0 = h + pitch*0.8; c = ["#4aa8ff", "#7b6bff", "#d65bff", "#ff5a8a", "#ff8a3d", "#ffd23d", "#6fdc6f", "#4ad8d0"];
for (i = [0 : side - 1], j = [0 : side - 1], k = [0 : side - 1]) piece("LED", "bought", c[k % 8]) translate([at(i), at(j), z0 + k*pitch]) sphere(d = light);
for (i = [0 : side - 1], j = [0 : side - 1]) piece("upright wire", "bought", "#b9bec5") translate([at(i), at(j) + o, h - board]) cylinder(d = 1.2, h = z0 - h + board + (side - 1)*pitch + 3);
for (k = [0 : side - 1]) piece("layer wire", "bought", "#b9bec5") { for (j = [0 : side - 1]) translate([0, at(j) - o, z0 + k*pitch]) rotate([0, 90, 0]) cylinder(d = 1.2, h = (side - 1)*pitch + light + 4, center = true); for (s = [-1, 1]) translate([s*((side - 1)*pitch/2 + light/2 + 1), -o, z0 + k*pitch]) rotate([90, 0, 0]) cylinder(d = 1.2, h = (side - 1)*pitch + 2, center = true); }
piece("top", "plywood", "#d8ac74") translate([0, 0, h - board/2]) cube([W, W, board], center = true);
for (s = [-1, 1]) { piece("front and back", "plywood", "#c99a62") translate([0, s*(W - board)/2, (h - board)/2]) cube([W, board, h - board], center = true); piece("side", "plywood", "#c99a62") translate([s*(W - board)/2, 0, (h - board)/2]) cube([board, W - 2*board, h - board], center = true); }
piece("bottom", "plywood", "#c99a62") translate([0, 0, 1.5]) cube([W - 2*board, W - 2*board, 3], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-6, 0, 10]) cube([54, 70, 14], center = true);
piece("power switch", "bought", "#c8372d") translate([W*0.3, -W/2, (h - board)/2]) { cube([19, 22, 12], center = true); translate([0, -12, 0]) cube([16, 3, 10], center = true); }
piece("USB socket", "bought", "#8a8d90") translate([0, W/2 - 5, 8]) cube([9, 11, 6], center = true);
