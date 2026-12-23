// Oscilloscope
// also: scope, waveform viewer, signal viewer, electronics tester, wave display
// Clip the probe on a wire and the screen draws how its voltage goes up and down. The knobs stretch the wave until it fits.
place("desk");
width = 310;      // how wide it is
height = 158;     // how high it is
depth = 120;      // how deep it is
wall = 2.4;       // how thick the walls are
waves = 3;        // how many waves there are
knobs = 3;        // how many knobs there are in a row
w = max(width, 290); h = max(height, 150); d = max(depth, 95); f = -d/2; foot = 10; sw = w*0.54; sh = h*0.68; xs = -w/2 + 16 + sw/2; zs = foot + h*0.56; xr = xs + sw/2 + 12; rw = w/2 - 10 - xr; n = 24;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#f5f2ea") difference() { translate([0, 0, foot]) block(w, h, d, 12); translate([0, wall, foot + wall]) block(w - 2*wall, h - 2*wall, d, 10); front(xs, zs) cube([sw, sh, 20], center = true); for (s = [-1, 1], i = [0 : 6]) translate([s*w/2, -12 + i*8, foot + h*0.55]) cube([20, 3, h*0.4], center = true); }
piece("back", "printed plastic", "#2b3a55") translate([0, d/2 - wall/2, foot + wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, 9.7);
piece("screen frame", "printed plastic", "#2b3a55") front(xs, zs) translate([0, 0, -4]) linear_extrude(7) difference() { square([sw, sh], center = true); square([sw - 14, sh - 14], center = true); }
piece("display", "bought", "#c8f0d2") front(xs, zs) difference() { translate([0, 0, -4]) cube([sw - 14, sh - 14, 8], center = true); translate([0, 0, -1.2]) linear_extrude(4) { for (i = [-4 : 4]) translate([i*(sw - 14)/10, 0]) square([0.7, sh - 14], center = true); for (i = [-2 : 2]) translate([0, i*(sh - 14)/6]) square([sw - 14, 0.7], center = true); } }
piece("wave", "bought", "#0f7a4a") front(xs, zs) linear_extrude(1) polygon(concat([for (i = [0 : waves*n]) [(i/(waves*n) - 0.5)*(sw - 16), sin(i*360/n)*sh*0.28 + 1.8]], [for (i = [waves*n : -1 : 0]) [(i/(waves*n) - 0.5)*(sw - 16), sin(i*360/n)*sh*0.28 - 1.8]]));
for (j = [0, 1], i = [0 : knobs - 1]) piece("knob", "bought", j == 1 && i == 0 ? "#ff7a3d" : "#33373d") front(xr + rw*(i + 0.5)/knobs, zs + (j - 0.35)*36) { translate([0, 0, -16]) cylinder(d = 7, h = 17); translate([0, 0, -18]) cylinder(d = 17, h = 13); difference() { cylinder(d = min(rw/knobs - 4, 24), h = 14); rotate(30 - 70*i) translate([0, 8, 14]) cube([2.4, 12, 3], center = true); } }
for (i = [0 : 3]) piece("button", "bought", ["#ffc53d", "#46b8e8", "#ff5ac8", "#6be07a"][i]) front(xr + rw*(i + 0.5)/4, zs - 44) { cube([12, 9, 5], center = true); translate([0, 0, -8]) cube([12, 12, 11.2], center = true); }
for (i = [0, 1]) piece("probe socket", "bought", "#c3c8cc") front(xr + rw*(i ? 0.74 : 0.26), foot + 19) { translate([0, 0, -10]) cylinder(d = 11, h = 12); cylinder(d = 17, h = 2.4); difference() { cylinder(d = 12, h = 13); translate([0, 0, 5]) cylinder(d = 8, h = 10); } translate([0, 0, 9]) cube([16, 3, 3], center = true); }
piece("power switch", "bought", "#c8372d") front(xs - sw/2 + 14, foot + 14) { cube([16, 11, 5], center = true); translate([0, 0, -8]) cube([13, 9, 14], center = true); }
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.22, d/2 - wall - 7, foot + h*0.5]) cube([70, 14, 54], center = true);
piece("amplifier board", "bought", "#1f6f4a") translate([w*0.24, d/2 - wall - 7, foot + h*0.5]) cube([80, 14, 70], center = true);
piece("power socket", "bought", "#26282c") translate([-w*0.36, d/2 - 7, foot + 22]) cube([12, 16, 12], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 26), y*(d/2 - 18), 0]) cylinder(d1 = 16, d2 = 20, h = foot);
piece("handle", "bought", "#ff7a3d") translate([0, 0, foot + h]) difference() { rotate([90, 0, 0]) linear_extrude(18, center = true) hull() { translate([-62, 0]) square([124, 1]); for (s = [-1, 1]) translate([s*48, 18]) circle(d = 16); } rotate([90, 0, 0]) linear_extrude(40, center = true) hull() { translate([-48, -9]) square([96, 1]); for (s = [-1, 1]) translate([s*42, 11]) circle(d = 12); } }
