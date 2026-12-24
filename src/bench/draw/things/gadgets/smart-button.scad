// Smart button
// also: big button, one-button gadget, wireless button, call button, desk button, round gadget, puck gadget
// One big button that does one thing: ring a bell, switch the lights off, send a message. The ring glows to say it worked.
place("desk");
width = 96;       // how wide it is
height = 42;      // how high the case is
button = 62;      // how wide the button is
travel = 8;       // how far the button stands up
wall = 2.4;       // how thick the walls are
glow = 6;         // how wide the ring of light is
r = max(width, button + 2*glow + 14, 92)/2; h = max(height, 40); b = button/2; g = b + 1 + glow; n = 60;
piece("case", "printed plastic", "#2b3a55") difference() { union() { cylinder(r1 = r - 3, r2 = r, h = 4, $fn = n); translate([0, 0, 4]) cylinder(r = r, h = h - 10, $fn = n); translate([0, 0, h - 6]) cylinder(r1 = r, r2 = g + 3, h = 6, $fn = n); } translate([0, 0, -1]) cylinder(r = r - 3 - wall, h = h - 6, $fn = n); translate([0, 0, h - 3]) cylinder(r = g, h = 9, $fn = n); translate([0, 0, -1]) cylinder(r = b + 0.5, h = h + 9, $fn = n); }
piece("LED ring", "bought", "#4fd8ff") translate([0, 0, h - 3]) difference() { cylinder(r = g, h = 4, $fn = n); translate([0, 0, -1]) cylinder(r = b + 1, h = 9, $fn = n); }
slides([0, 0, -1], by = 3) piece("big button", "printed plastic", "#e4372e") translate([0, 0, h - 8]) { cylinder(r = b, h = 4 + travel, $fn = n); translate([0, 0, 4 + travel]) cylinder(r1 = b, r2 = b - 5, h = 4, $fn = n); }
piece("switch", "bought", "#dfe3e6") translate([0, 0, 22.4]) translate([0, 0, (h - 30.4)/2]) cube([12, 12, h - 30.4], center = true);
piece("battery box", "bought", "#26282c") translate([0, 0, 3.2 + 8]) cube([58, 31, 16], center = true);
piece("shelf", "printed plastic", "#f5f2ea") translate([0, 0, 19.2]) difference() { cylinder(r = r - 3 - wall, h = 3.2, $fn = n); translate([0, r - 24, -1]) cylinder(d = 14, h = 9); }
piece("microcontroller board", "bought", "#1f6f4a") translate([0, -22, 22.4 + 2.5]) cube([51, 21, 5], center = true);
piece("bottom", "printed plastic", "#ff7a3d") cylinder(r = r - 3 - wall - 0.3, h = 3.2, $fn = n);
