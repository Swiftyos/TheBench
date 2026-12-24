// Sunrise lamp
// also: wake-up light, sunrise alarm clock, dawn lamp, sun lamp clock
// A half sun that slowly gets brighter before you have to get up, first red and then yellow. The clock and the speaker are in the base.
place("desk");
across = 220;     // how wide the sun is
base_height = 62; // how high the base is
depth = 78;       // how deep the base is
sun_depth = 46;   // how thick the sun is
wall = 2.6;       // how thick the walls are
rays = 3;         // how many bands there are
R = max(across, 170)/2; w = 2*R + 40; h = max(base_height, 54); d = max(depth, sun_depth + 14, 62); s = max(sun_depth, 30); f = -d/2; band = R/rays;
module half(r, t, y) translate([0, y, h]) rotate([90, 0, 0]) linear_extrude(t) intersection() { circle(r = r); translate([-R*2, 0]) square([R*4, R*2]); }
piece("sun back", "printed plastic", "#f5f2ea") difference() { half(R, s - 3, s/2); difference() { half(R - wall, s, s/2 - wall); translate([0, 0, h - 1]) cube([2*R, 2*s, 2*wall + 2], center = true); } }
for (i = [0 : rays - 1]) piece("diffuser", "printed plastic", ["#ffe15a", "#ffb03a", "#ff7a3a", "#ff5a4a", "#e8455a"][min(i, 4)]) difference() { half(R - i*band, 3, -s/2 + 3); if (i < rays - 1) half(R - (i + 1)*band, 9, -s/2 + 6); }
for (r = [R - 26, R*0.52]) piece("LED strip", "bought", "#fff3c4") translate([0, s/2 - wall - 2, h + wall + 2]) rotate([90, 0, 0]) linear_extrude(2) difference() { intersection() { circle(r = r); translate([-R, 0]) square([2*R, R]); } circle(r = r - 10); }
piece("base", "printed plastic", "#2b3a55") difference() { linear_extrude(h) offset(14) square([w - 28, d - 28], center = true); translate([0, 0, -1]) linear_extrude(h - wall + 1) offset(12) square([w - 28, d - 28], center = true); translate([0, f, h*0.5]) cube([92, 12, 32], center = true); for (i = [-3 : 3]) translate([-w/2 + 42 + i*6, f, h*0.5]) cube([2.6, 12, 30], center = true); }
piece("bottom", "printed plastic", "#1f2a40") translate([0, 0, 2.5]) linear_extrude(5, center = true) offset(11.8) square([w - 28, d - 28], center = true);
piece("display", "bought", "#ffe2a8") translate([0, f + wall + 2.5, h*0.5]) difference() { cube([96, 5, 36], center = true); translate([0, -1, -12]) rotate([90, 0, 0]) linear_extrude(4) text("6:30", size = 24, halign = "center"); }
piece("knob", "bought", "#ffb02e") translate([w/2 - 34, f, h*0.5]) rotate([90, 0, 0]) { translate([0, 0, 0.5]) cylinder(d = 28, h = 13); translate([0, 0, -12]) cylinder(d = 16, h = 9); translate([0, 0, -4]) cylinder(d = 7, h = 5); }
piece("speaker", "bought", "#26282c") translate([-w/2 + 42, f + wall, h*0.5]) rotate([-90, 0, 0]) cylinder(d = 40, h = 20);
piece("microcontroller board", "bought", "#1f6f4a") translate([10, d/2 - 22, 9]) cube([51, 21, 8], center = true);
piece("USB socket", "bought", "#8a8d90") translate([w*0.25, d/2 - 4, 8]) cube([9, 10, 6], center = true);
