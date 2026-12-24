// Music box
// also: wind-up music box, crank music box, musical box, tune player
// Turn the handle and the brass drum turns. Its little pins pluck the teeth of a steel comb, and each tooth rings with its own note.
place("desk");
width = 190;      // how wide it is
depth = 130;      // how deep it is
height = 78;      // how high the box is
drum = 46;        // how thick the drum is
notes = 14;       // how many notes there are
board = 9;        // how thick the wood is
w = max(width, 160); d = max(depth, 118); D = min(drum, 54); h = max(height, D + 26); iw = w - 2*board; dl = iw - 34; yd = d/2 - board - D/2 - 9; zd = board + 8 + D/2; p = (dl - 12)/notes; zc = zd; yt = yd - D/2 - 2.6; f = -d/2;
for (s = [-1, 1]) piece("end", "hardwood", "#7a4326") translate([s*(w - board)/2, 0, h/2]) cube([board, d, h], center = true);
piece("front", "hardwood", "#a8623a") translate([0, f + board/2, h*0.3]) cube([iw, board, h*0.6], center = true);
piece("back", "hardwood", "#a8623a") translate([0, d/2 - board/2, h/2]) cube([iw, board, h], center = true);
piece("floor", "hardwood", "#c98a55") translate([0, 0, board/2]) cube([iw, d - 2*board, board], center = true);
opens([0, d/2 - board, h], [1, 0, 0], by = -4) translate([0, d/2, h]) rotate([-66, 0, 0]) { piece("lid", "hardwood", "#2f8f8b") translate([0, -d/2, board/2]) cube([w, d, board], center = true);
  piece("note sign", "bought", "#ffc53d") translate([0, -d/2, 0]) rotate([180, 0, 0]) { linear_extrude(2) { for (x = [-13, 13]) translate([x, -14]) scale([1.3, 1]) circle(d = 14); for (x = [-13, 13]) translate([x + 6, -14]) square([3.4, 38]); translate([-7, 18]) square([29.4, 8]); } } }
turns([0, yd, zd], [1, 0, 0]) { piece("pin drum", "bought", "#e0b04a") translate([0, yd, zd]) rotate([0, 90, 0]) { cylinder(d = D, h = dl, center = true, $fn = 48); for (i = [0 : notes - 1], k = [0 : 2]) rotate(((i*5 + k*11)%16)*22.5 + 6) translate([D/2 - 1, 0, (i - (notes - 1)/2)*p]) rotate([0, 90, 0]) cylinder(d = 2.4, h = 3.4, $fn = 8); }
  piece("axle", "steel", "#8a8d90") translate([-iw/2 - board, yd, zd]) rotate([0, 90, 0]) cylinder(d = 8, h = iw + 2*board + 22);
  piece("crank", "bought", "#c3c8cc") translate([w/2 + 14, yd, zd]) rotate([0, 90, 0]) linear_extrude(6) hull() { circle(d = 18); translate([26, 26]) circle(d = 14); }
  piece("handle", "hardwood", "#e4572e") translate([w/2 + 20, yd + 26, zd - 26]) rotate([0, 90, 0]) { cylinder(d1 = 15, d2 = 19, h = 28); translate([0, 0, -6]) cylinder(d = 6, h = 8); } }
piece("comb", "bought", "#d3d8dc") translate([0, 0, zc - 1]) linear_extrude(2) { translate([-dl/2, f + board + 8]) square([dl, 24]); for (i = [0 : notes - 1]) translate([(i - (notes - 1)/2)*p - p*0.36, f + board + 30]) square([p*0.72, yt - f - board - 30]); }
piece("comb block", "hardwood", "#7a4326") translate([0, f + board + 20, (board + zc - 1)/2]) cube([dl, 24, zc - 1 - board], center = true);
piece("comb clamp", "bought", "#e0b04a") translate([0, f + board + 18, zc + 1 + 3]) { cube([dl, 14, 6], center = true); for (x = [-1, 0, 1]) translate([x*dl*0.4, 0, 3]) cylinder(d = 9, h = 3); }
for (s = [-1, 1]) piece("bearing", "bought", "#c3c8cc") translate([s*(iw/2 - 4), yd, zd]) difference() { union() { rotate([0, 90, 0]) cylinder(d = 22, h = 8, center = true); translate([0, 0, -(zd - board)/2]) cube([8, 22, zd - board], center = true); } rotate([0, 90, 0]) cylinder(d = 8, h = 30, center = true); }
