// Monitor stand
// also: monitor riser, screen riser, computer stand, desk shelf, screen stand
// A low shelf that lifts a screen to eye height. The keyboard slides underneath, and there's a drawer at one end.
place("desk");
width = 620;      // how wide it is
depth = 240;      // how deep it is
height = 130;     // how high it is
board = 18;       // how thick the boards are
drawer = 190;     // how wide the drawer is
screen = 540;     // how wide the screen is
holds(10, "a screen", "top");
b = board; under = height - b; f = -depth/2; xd = width/2 - 30 - b - drawer; h = under - 8; dw = drawer - 4; sh = screen*0.58;
piece("top", "hardwood", "#c98f52") translate([0, 0, under]) linear_extrude(b) offset(10) square([width - 20, depth - 20], center = true);
for (x = [-width/2 + 30 + b/2, xd - b/2, width/2 - 30 - b/2]) piece("leg", "hardwood", "#a9713b") translate([x, 5, under/2]) cube([b, depth - 30, under], center = true);
piece("back rail", "hardwood", "#a9713b") translate([(-width/2 + 30 + xd)/2, depth/2 - 20, under - 25]) cube([xd - b - (-width/2 + 30 + b), b, 50], center = true);
piece("drawer floor", "plywood", "#e2c08d") translate([xd + drawer/2, 5, 6]) cube([drawer, depth - 30, 12], center = true);
piece("drawer box back", "plywood", "#e2c08d") translate([xd + drawer/2, depth/2 - 16, 12 + (under - 12)/2]) cube([drawer, 12, under - 12], center = true);
translate([xd + drawer/2, f + 20, 14]) slides([0, -1, 0], by = depth*0.65) { l = depth - 30 - 12 - b - 4; hh = under - 18;
  piece("drawer front", "hardwood", "#3f7f8c") translate([0, b/2, hh/2]) cube([dw, b, hh], center = true); for (s = [-1, 1]) piece("drawer side", "plywood", "#e2c08d") translate([s*(dw/2 - 5), b + l/2, hh/2 - 6]) cube([9, l, hh - 12], center = true);
  piece("drawer back", "plywood", "#e2c08d") translate([0, b + l - 5, hh/2 - 6]) cube([dw - 20, 9, hh - 12], center = true); piece("drawer bottom", "plywood", "#e2c08d") translate([0, b + l/2 - 5, 3]) cube([dw - 20, l - 10, 6], center = true);
  piece("knob", "bought", "#c9a227") translate([0, 0, hh/2]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [5, 0], [4, 8], [11, 12], [11, 17], [0, 20]]); }
translate([-20, 20, height]) { piece("screen foot", "bought", "#33383d") { linear_extrude(8) offset(20) square([170, 120], center = true); translate([0, 30, 0]) hull() { translate([0, 0, 4]) cube([70, 20, 8], center = true); translate([0, 0, 120]) cube([56, 14, 8], center = true); } }
  piece("screen", "bought", "#26292d") translate([0, 6, 70]) rotate([90, 0, 0]) linear_extrude(28, center = true) translate([0, sh/2]) offset(8) square([screen - 16, sh - 16], center = true);
  piece("picture on the screen", "bought", "#5fb0c9") translate([0, -8.6, 70 + sh/2 + 4]) cube([screen - 22, 1.4, sh - 34], center = true); }
piece("keyboard", "bought", "#f1f1ee") translate([-width/2 + 30 + b + 0.2, f + 60, 0]) rotate([90, 0, 90]) linear_extrude(min(330, xd + width/2 - 30 - 2*b - 1)) polygon([[-60, 0], [60, 0], [60, 22], [-60, 12]]);
