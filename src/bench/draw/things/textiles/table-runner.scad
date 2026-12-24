// Table runner
// also: runner, table scarf, dresser scarf, long table cloth
// A long strip of linen that lies down the middle of a table, with pointed ends and a tassel on each point.
place("desk");
long = 1300;      // how long it is, point to point
wide = 340;       // how wide it is
point = 170;      // how long each pointed end is
border = 34;      // how wide the border is
leaves = 9;       // how many leaves there are down the middle
tassel = 85;      // how long the tassels are
cloth = 3;        // how thick the cloth is
module strip(o) let(w = wide/2 - o, l = long/2 - o*1.6, p = point) polygon([[-w, -l + p], [0, -l], [w, -l + p], [w, l - p], [0, l], [-w, l - p]]);
piece("runner", "linen", "#e9dcc3") linear_extrude(cloth) difference() { strip(border); strip(border + 14); }
piece("border", "linen", "#2f6f62") linear_extrude(cloth) difference() { strip(0); strip(border); }
piece("middle", "linen", "#e9dcc3") linear_extrude(cloth) strip(border + 24);
piece("thin stripe", "linen", "#d9822b") linear_extrude(cloth) difference() { strip(border + 14); strip(border + 24); }
span = long - point*1.7; step = span/leaves;
piece("stem", "ribbon", "#2f6f62") translate([-3, -span/2, cloth]) cube([6, span, 1.5]);
for (i = [0 : leaves - 1], s = [-1, 1]) piece("leaf", "felt", i%2 ? "#d9822b" : "#2f6f62") translate([s*2.9, -span/2 + (i + 0.3)*step, cloth]) rotate(s*-52) linear_extrude(2) intersection() { translate([-step*0.42, step*0.42]) circle(r = step*0.6); translate([step*0.42, step*0.42]) circle(r = step*0.6); }
for (s = [0, 1]) rotate(s*180) translate([0, -long/2, 0]) { piece("tassel", "yarn", "#d9822b") { translate([0, -10, 8]) sphere(d = 18); translate([0, -15, 8]) rotate([90, 0, 0]) cylinder(d1 = 12, d2 = 15, h = tassel - 16); } }
