// Bench power supply
// also: lab power supply, variable power supply, adjustable power supply, test power supply
// Gives your circuits just the voltage they need. The top number shows the volts and the bottom one how much is being used. It's fed by a ready-made low-voltage plug.
place("desk");
width = 212;      // how wide it is
height = 128;     // how high it is
depth = 176;      // how deep it is
wall = 2.4;       // how thick the walls are
corner = 9;       // how round the corners are
outputs = 1;      // how many pairs of sockets there are
w = max(width, 196); h = max(height, 122); d = max(depth, 140); f = -d/2; foot = 9; pt = 4; zm = foot + h/2; xd = -w/2 + 14 + 46; xk = w/2 - 38; zs = foot + 24;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c, $fn = 32);
module front(x, z) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("case", "printed plastic", "#4f6fa8") difference() { translate([0, 0, foot]) block(w, h, d, corner); translate([0, 0, foot + wall]) block(w - 2*wall, h - 2*wall, d + 2, corner - 2); for (i = [-5 : 5]) translate([i*13, d*0.08, foot + h]) cube([6, d*0.5, 20], center = true); }
piece("front panel", "printed plastic", "#f5f2ea") difference() { translate([0, f + pt/2, foot + wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, pt, corner - 2.2); front(xd, zm + 8) cube([92, 72, 20], center = true); }
piece("back", "printed plastic", "#26282c") translate([0, d/2 - pt/2, foot + wall + 0.2]) block(w - 2*wall - 0.4, h - 2*wall - 0.4, pt, corner - 2.2);
piece("digit display", "bought", "#1b1c20") front(xd, zm + 8) translate([0, 0, -5]) cube([91.6, 71.6, 10], center = true);
piece("lit digits", "bought", "#ff5a36") front(xd, zm + 14) linear_extrude(1) text("12.0", size = 22, halign = "center");
piece("lit digits", "bought", "#5ef07a") front(xd, zm - 22) linear_extrude(1) text("0.35", size = 22, halign = "center");
for (j = [0, 1]) piece("knob", "bought", j ? "#ff7a3d" : "#26282c") front(xk, zm + 28 - (1 - j)*46) { translate([0, 0, -12]) cylinder(d = 7, h = 13); translate([0, 0, -pt - 13]) cylinder(d = 17, h = 13); difference() { cylinder(d = 38, h = 17, $fn = 40); rotate(j ? 40 : -50) translate([0, 13, 17]) cube([3, 14, 4], center = true); } }
piece("letters", "bought", "#26282c") front(xk - 34, zm + 22) linear_extrude(1) text("V", size = 13, halign = "center");
piece("letters", "bought", "#26282c") front(xk - 34, zm - 24) linear_extrude(1) text("A", size = 13, halign = "center");
for (i = [0 : outputs - 1], s = [-1, 1]) piece("output terminal", "bought", s < 0 ? "#26282c" : "#e4372e") front(xk - 42 - i*52 + s*13 - 12, zs) { translate([0, 0, -14]) cylinder(d = 9, h = 15); difference() { cylinder(d = 18, h = 16); translate([0, 0, 11]) cylinder(d = 8, h = 9); for (a = [0 : 45 : 315]) rotate(a) translate([9.6, 0, 4]) cylinder(d = 3, h = 20); } }
piece("power switch", "bought", "#e4372e") front(-w/2 + 34, zs - 2) { translate([0, 0, -8]) cube([27, 13, 17], center = true); translate([0, 0, 1]) cube([32, 18, 3], center = true); translate([6, 0, 2.6]) cube([13, 12, 4], center = true); }
piece("LED", "bought", "#5ef07a") front(-w/2 + 66, zs - 2) { translate([0, 0, -9]) cylinder(d = 6, h = 9); sphere(d = 6); }
piece("power board", "bought", "#1f6f4a") translate([w*0.2, 14, foot + wall + 16]) cube([80, 90, 32], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.24, 14, foot + wall + 7]) cube([54, 70, 14], center = true);
piece("fan", "bought", "#33373d") translate([w*0.22, d/2 - pt - 5, foot + h*0.66]) rotate([90, 0, 0]) difference() { cube([40, 40, 10], center = true); difference() { cylinder(d = 37, h = 30, center = true); cylinder(d = 15, h = 40, center = true); for (a = [0 : 72 : 288]) rotate(a) translate([10, 0, 0]) cube([20, 2.4, 6], center = true); } }
piece("power socket", "bought", "#26282c") translate([-w*0.3, d/2 - 7, foot + 34]) cube([14, 18, 14], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 24), y*(d/2 - 24), 0]) cylinder(d1 = 16, d2 = 20, h = foot);
