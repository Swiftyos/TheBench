// Popcorn machine
// also: popcorn maker, popcorn cart, popcorn popper, cinema popcorn machine
// Corn pops in the hot kettle, pushes up the lid and falls into the case, where a lamp keeps it warm. Scoop it out through the two doors.
place("desk");
width = 380;      // how wide it is
depth = 320;      // how deep it is
high = 560;       // how high it is
base = 110;       // how high the red base is
kettle = 150;     // how wide the kettle is
corn = 100;       // how high the popcorn is piled
stripes = 9;      // how many stripes the awning has
p = 18; w = 9; red = "#d8262f"; white = "#fbf7ea"; gold = "#ffc93c"; steel = "#c9ccd0"; dark = "#26282c"; zr = high - 60; hg = zr - base; gx = width - 2*p; gy = depth - 2*p; zk = zr - 150; sw = (width + 24)/stripes; c = 100;
for (s = [-1, 1]) { piece("base side", "plywood", red) translate([s*(width - w)/2, 0, (base - w)/2]) cube([w, depth, base - w], center = true); piece("base front", "plywood", red) translate([0, s*(depth - w)/2, (base - w)/2]) cube([width - 2*w, w, base - w], center = true); }
piece("tray", "plywood", white) translate([0, 0, base - w/2]) cube([width, depth, w], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("post", "wood", red) translate([x*(width - p)/2, y*(depth - p)/2, base + hg/2]) cube([p, p, hg], center = true);
for (s = [-1, 1]) piece("side window", "clear plastic", "#f6fbff") translate([s*(width/2 - p/2), 0, base + hg/2]) cube([5, gy, hg], center = true);
piece("back window", "clear plastic", "#f6fbff") translate([0, depth/2 - p/2, base + hg/2]) cube([gx, 5, hg], center = true);
for (s = [-1, 1]) opens([s*gx/2, -depth/2 + p/2, 0], [0, 0, 1], by = s*70) { piece("door", "clear plastic", "#f6fbff") translate([s*(gx/4 + 0.5), -depth/2 + p/2, base + hg*0.36]) cube([gx/2 - 3, 5, hg*0.72 - 6], center = true); piece("door knob", "bought", gold) translate([s*18, -depth/2 + p/2 - 2.5, base + hg*0.4]) rotate([90, 0, 0]) cylinder(d = 20, h = 16); }
piece("roof", "plywood", red) translate([0, 0, zr + w/2]) cube([width, depth, w], center = true);
piece("sign", "plywood", white) translate([0, -depth/2 + w/2, zr + w]) rotate([90, 0, 0]) linear_extrude(w, center = true) hull() { translate([-width/2, 0]) square([width, 40]); translate([0, 44]) scale([1, 0.3]) circle(d = width*0.66); }
piece("letters", "paper", red) translate([0, -depth/2, zr + w + 22]) rotate([90, 0, 0]) linear_extrude(1) text("POPCORN", size = width*0.115, halign = "center");
for (i = [0 : stripes - 1]) piece("awning stripe", "cloth", i % 2 == 0 ? red : white) translate([(i - (stripes - 1)/2)*sw, -depth/2 - 1.5, zr + w]) rotate([90, 0, 0]) linear_extrude(3, center = true) { translate([-sw/2, -30]) square([sw, 30]); translate([0, -30]) circle(d = sw); }
piece("kettle", "bought", steel) translate([0, 10, zk]) { cylinder(d1 = kettle*0.86, d2 = kettle, h = 74); translate([0, 0, 74]) cylinder(d = kettle + 8, h = 5); translate([0, 0, 79]) cylinder(d1 = kettle, d2 = kettle*0.5, h = 14); translate([0, 0, 93]) cylinder(d = 16, h = 57); }
piece("kettle handle", "bought", dark) translate([kettle/2 - 2, 10, zk + 52]) rotate([0, 90, 0]) cylinder(d = 16, h = 56);
piece("popcorn", "bought", "#ffe9a8") translate([0, 0, base]) { scale([gx/c, gy/c, 1]) rotate_extrude() polygon(concat([[0, 0]], [for (i = [10 : -1 : 0]) [c*0.045*i, 3 + corn*(1 - i*i/100)]])); for (i = [0 : 84]) let (k = sqrt((i + 0.5)/85), a = i*137.5) translate([gx*0.45*k*cos(a), gy*0.45*k*sin(a), 9 + corn*(1 - k*k)]) sphere(d = 25 + (i*7 % 5)*2.4, $fn = 10); }
piece("light bulb", "bought", "#ffe9a0") translate([gx*0.34, -gy*0.2, zr - 60]) { sphere(d = 42); cylinder(d = 26, h = 60); }
for (i = [0, 1]) piece("switch", "bought", [gold, "#35c46a"][i]) translate([width*(0.24 + i*0.12), -depth/2 - 3, base*0.52]) cube([22, 6, 32], center = true);
piece("drawer", "plywood", white) translate([-width*0.14, -depth/2 - w/2, base*0.5]) cube([width*0.5, w, base*0.5], center = true);
piece("drawer knob", "bought", gold) translate([-width*0.14, -depth/2 - w, base*0.5]) rotate([90, 0, 0]) cylinder(d = 24, h = 16);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", dark) translate([x*(width/2 - 30), y*(depth/2 - 30), -10]) cylinder(d = 32, h = 10);
