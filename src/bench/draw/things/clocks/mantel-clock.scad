// Mantel clock
// also: mantelpiece clock, tambour clock, shelf clock, napoleon hat clock
// A low wooden clock with a round hump in the middle for the dial. A thin sheet of wood is bent over the top, and a bought movement turns the hands.
place("desk");
width = 440;      // how wide it is
height = 215;     // how high it is
depth = 95;       // how deep it is
dial = 150;       // how wide the dial is
board = 9;        // how thick the front and back are
bent = 3;         // how thick the bent top is
function curve(p, n = 3) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
b = 26; h = height - b; w = width/2 - 18; mid = b + h - dial*0.61; front = -depth/2;
half = curve([[w, 0], [w, h*0.2], [w*0.82, h*0.29], [w*0.6, h*0.44], [w*0.43, h*0.78], [w*0.22, h*0.96], [0, h]]);   // the right half of the outline, from the bottom up to the middle
line = concat(half, [for (i = [len(half) - 2 : -1 : 0]) [-half[i][0], half[i][1]]]);
module upright(y, t) translate([0, y, b]) rotate([90, 0, 0]) linear_extrude(t) children();
module hand(a, y, long, w) translate([0, y, mid]) rotate([0, a, 0]) rotate([90, 0, 0]) linear_extrude(1.5) { hull() { circle(d = w); translate([0, long*0.55]) circle(d = w*1.5); translate([0, long]) circle(d = 1.6); } circle(d = 14); }
piece("base", "hardwood", "#5b3216") translate([0, 0, 8]) { translate([0, 0, 5]) cube([width, depth + 16, 10], center = true); translate([0, 0, 14]) cube([width - 14, depth + 4, 8], center = true); }
for (x = [-1, 1], y = [-1, 1]) piece("brass foot", "bought", "#d9a62e") translate([x*(width/2 - 26), y*(depth/2 - 8), 0]) cylinder(d1 = 16, d2 = 22, h = 8);
for (y = [front + board, depth/2]) piece(y < 0 ? "front" : "back", "plywood", "#8a4f26") upright(y, board) polygon(line);
piece("bent top", "plywood", "#6b3a1b") upright(depth/2 - board, depth - 2*board) difference() { polygon(line); offset(-bent) polygon(line); translate([-width, -1]) square([2*width, 1 + bent]); }
piece("brass ring", "bought", "#d9a62e") translate([0, front, mid]) rotate([90, 0, 0]) rotate_extrude() polygon([[dial/2 - 7, 0], [dial/2 + 5, 0], [dial/2 + 4, 5], [dial/2 - 1, 9], [dial/2 - 6, 8]]);
piece("dial", "card", "#fbf5e4") translate([0, front, mid]) rotate([90, 0, 0]) cylinder(d = dial - 14, h = 1.5);
for (i = [1 : 12]) piece("number", "card", "#23262a") translate([dial*0.355*sin(i*30), front - 1.5, mid + dial*0.355*cos(i*30) - dial*0.052]) rotate([90, 0, 0]) linear_extrude(0.8) text(str(i), size = dial*0.104, halign = "center");
piece("clock movement", "bought", "#2b2e33") { translate([0, front + board + 8, mid]) cube([56, 16, 56], center = true); translate([0, front + board, mid]) rotate([90, 0, 0]) cylinder(d = 8, h = board + 9); }
turns([0, 0, mid], [0, 1, 0]) piece("hour hand", "steel", "#1c1d1f") hand(305, front - 3, dial*0.24, 5);
turns([0, 0, mid], [0, 1, 0]) piece("minute hand", "steel", "#1c1d1f") hand(60, front - 6, dial*0.36, 4);
