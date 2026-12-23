// Photo light box
// also: light tent, product photo box, photo booth for small things, picture box, lightbox for photos
// White cloth at the sides spreads the light, and the back curves into the floor, so small things look as if they float with no shadows.
place("desk");
width = 440;      // how wide it is
height = 440;     // how high it is
depth = 400;      // how deep it is
stick = 18;       // how thick the sticks are
lamps = 2;        // how many strips of light there are
curve = 130;      // how round the back is
w = max(width, 260); h = max(height, 260); d = max(depth, 260); s = stick; f = -d/2; iw = w - 2*s; k = min(curve, d*0.6, h*0.6);
for (x = [-1, 1]) { for (y = [-1, 1]) piece("post", "wood", "#d8ac74") translate([x*(w - s)/2, y*(d - s)/2, h/2]) cube([s, s, h], center = true);
  for (z = [s/2, h - s/2]) piece("side rail", "wood", "#d8ac74") translate([x*(w - s)/2, 0, z]) cube([s, d - 2*s, s], center = true);
  piece("cloth side", "cotton", "#fbf8f0") translate([x*(w/2 + 1), 0, h/2]) cube([2, d, h], center = true); }
for (y = [-1, 1], z = [s/2, h - s/2]) piece("cross rail", "wood", "#d8ac74") translate([0, y*(d - s)/2, z]) cube([iw, s, s], center = true);
piece("cloth top", "cotton", "#fbf8f0") translate([0, 0, h + 1]) cube([w + 4, d, 2], center = true);
piece("floor", "plywood", "#c99a62") translate([0, 0, s + 3]) cube([iw - 1, d, 6], center = true);
yb = d/2 - s - 2; zf = s + 6;
piece("backdrop", "card", "#bfe3f2") rotate([90, 0, 90]) linear_extrude(iw - 6, center = true) polygon(concat([[f + 4, zf]], [for (a = [0 : 9 : 90]) [yb - k + k*sin(a), zf + k - k*cos(a)]], [[yb, h - s - 14], [yb - 2, h - s - 14]], [for (a = [90 : -9 : 0]) [yb - k + (k - 2)*sin(a), zf + k - (k - 2)*cos(a)]], [[f + 4, zf + 2]]));
piece("backdrop rod", "wood", "#7a4a2a") translate([0, yb - 1, h - s - 8]) rotate([0, 90, 0]) cylinder(d = 12, h = iw, center = true);
for (i = [0 : lamps - 1]) let(y = f + s + 40 + i*(d - 190)/max(lamps - 1, 1)) { piece("lamp bar", "aluminium", "#c3c8cc") translate([0, y, h - 1.5]) translate([0, 0, 0]) cube([iw, 30, 3], center = true); piece("LED strip", "bought", "#fff3cf") translate([0, y, h - 3 - 2.5]) cube([iw - 30, 18, 5], center = true); }
piece("mug", "bought", "#ff7a3d") translate([w*0.1, f + d*0.3, zf + 2]) { difference() { cylinder(d = 84, h = 96, $fn = 40); translate([0, 0, 5]) cylinder(d = 75, h = 96, $fn = 40); } translate([-42, 0, 48]) rotate([90, 0, 0]) difference() { cylinder(d = 58, h = 12, center = true); cylinder(d = 36, h = 30, center = true); translate([22, 0, 0]) cube([44, 80, 40], center = true); } }
piece("dimmer box", "printed plastic", "#2b3a55") translate([w/2 - 60, f, h - s]) difference() { translate([0, 13, -20]) cube([70, 26, 40], center = true); translate([0, 14, -20]) cube([65, 26, 35], center = true); }
piece("knob", "bought", "#ff7a3d") translate([w/2 - 60, f, h - s - 20]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 7, h = 10); translate([0, 0, -13]) cylinder(d = 17, h = 11.5); difference() { cylinder(d = 27, h = 14); translate([0, 9, 14]) cube([2.6, 10, 4], center = true); } }
piece("USB socket", "bought", "#8a8d90") translate([w/2 - 60 + 26, f + 20, h - s - 20]) cube([10, 10, 6], center = true);
