// Headphone amplifier
// also: headphone amp, desktop amplifier, audio amplifier, DAC, volume control
// It makes the sound from a computer or a record player strong enough for good headphones. Plug them in at the front and turn the big knob.
place("desk");
width = 136;      // how wide the case is
depth = 126;      // how deep the case is
height = 54;      // how high the case is
cheek = 12;       // how thick the wooden sides are
knob = 38;        // how big the knob is
w = max(width, knob + 84); d = max(depth, 100); h = max(height, knob + 12); f = -d/2; t = 2.4; z = h/2;
for (s = [-1, 1]) piece("side", "hardwood", "#a8703a") translate([s*(w + cheek)/2, 0, z]) cube([cheek, d, h], center = true);
piece("case", "printed plastic", "#3a3e45") difference() { translate([0, 1.5, z]) cube([w, d - 3, h - 4], center = true); translate([0, 1.5, z]) cube([w - 2*t, d, h - 4 - 2*t], center = true); for (i = [-3 : 3]) translate([0, i*9 + 10, h - 3]) cube([w*0.5, 3, 12], center = true); }
piece("front", "printed plastic", "#eceef0") translate([0, f + 1.5, z]) cube([w, 3, h - 2], center = true);
piece("back", "printed plastic", "#3a3e45") translate([0, d/2 - 1.5, z]) cube([w - 2*t, 3, h - 4 - 2*t], center = true);
module front(x) translate([x, f, z]) rotate([90, 0, 0]) children();
piece("volume knob", "bought", "#ff8a3d") front(w/2 - knob/2 - 13) { difference() { union() { cylinder(d = knob, h = 19, $fn = 40); cylinder(d = knob + 3, h = 3, $fn = 40); } translate([0, knob*0.34, 19]) cube([2.4, knob*0.24, 3], center = true); } translate([0, 0, -4]) cylinder(d = 7, h = 5); translate([0, 0, -14]) cylinder(d = 17, h = 11); }
piece("headphone jack", "bought", "#26282c") front(-w*0.12) { difference() { cylinder(d = 20, h = 4); translate([0, 0, -1]) cylinder(d = 8, h = 9); } translate([0, 0, -26]) cylinder(d = 15, h = 25); }
piece("power switch", "bought", "#dfe3e6") front(-w*0.36) { cylinder(d = 14, h = 3); translate([0, 0, -18]) cylinder(d = 12, h = 18); rotate([-22, 0, 0]) cylinder(d1 = 6, d2 = 8, h = 17); }
piece("LED", "bought", "#6fdc6f") front(-w*0.36) translate([0, h*0.3, 0]) { translate([0, 0, -7]) cylinder(d = 5, h = 7); sphere(d = 5); }
piece("amplifier board", "bought", "#1f6f4a") translate([0, 8, t + 10]) cube([w - 2*t - 10, 70, 16], center = true);
for (i = [0, 1]) piece("audio socket", "bought", i == 0 ? "#f5f2ea" : "#d8372d") translate([-w*0.16 - i*20, d/2, z]) rotate([-90, 0, 0]) { difference() { cylinder(d = 11, h = 10); translate([0, 0, 1]) cylinder(d = 5, h = 12); } translate([0, 0, -12]) cylinder(d = 9, h = 12); }
piece("USB socket", "bought", "#8a8d90") translate([w*0.24, d/2 - 4, z]) cube([9, 10, 6], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 + cheek/2), y*(d/2 - 16), -4]) cylinder(d = cheek, h = 4);
