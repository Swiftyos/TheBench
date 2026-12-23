// Advent calendar
// also: christmas countdown calendar, advent house, 24 drawer calendar
// A wooden house with 24 little drawers, one for each day of December before Christmas. The numbers are mixed up, so you have to look for the right one.
place("desk");
drawer = 60;      // how wide the drawers are
tall = 48;        // how high the drawers are
depth = 80;       // how deep it is
board = 6;        // how thick the wood is
roof = 90;        // how high the roof is
t = board; w = 4*drawer + 2*t; body = 6*tall + 5*3 + 2*t; X = w/2 + 22; s = roof/(w/2); v = t*sqrt(1 + s*s); front = -depth/2; red = "#c4222b"; green = "#2a7a43"; cream = "#f6ead0";
day = [7, 19, 2, 12, 23, 10, 16, 5, 14, 1, 21, 9, 4, 18, 11, 24, 20, 8, 13, 3, 6, 15, 22, 17];
module upright(y, d) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(d) children();
piece("snowy ground", "plywood", "#f7f9fb") translate([-w/2 - 30, front - 40, -t]) cube([w + 60, depth + 55, t]);
for (x = [-1, 1]) piece("side", "plywood", "#e3b778") translate([x*(w - t)/2, 0, body/2]) cube([t, depth, body], center = true);
for (z = [0, body - t]) piece("bottom and top", "plywood", "#e3b778") translate([-w/2 + t, front, z]) cube([w - 2*t, depth, t]);
for (i = [1 : 5]) piece("shelf", "plywood", "#e3b778") translate([-w/2 + t, front, t + i*(tall + 3) - 3]) cube([w - 2*t, depth - 3, 3]);
piece("back", "plywood", "#d9a866") translate([-w/2 + t, depth/2 - 3, t]) cube([w - 2*t, 3, body - 2*t]);
for (r = [0 : 5], c = [0 : 3]) translate([(c - 1.5)*drawer, front, t + r*(tall + 3)]) slides([0, -1, 0], by = depth*0.5) {
  tint = [red, cream, green][(r + c) % 3];
  piece("drawer", "plywood", tint) difference() { translate([-drawer/2 + 0.3, 0, 0]) cube([drawer - 0.6, depth - 4, tall - 1]); translate([-drawer/2 + 3.3, 3, 3]) cube([drawer - 6.6, depth - 10, tall]); }
  piece("number", "card", tint == cream ? red : cream) translate([0, 0, tall*0.38]) rotate([90, 0, 0]) linear_extrude(1) text(str(day[r*4 + c]), size = tall*0.42, halign = "center");
  piece("bead knob", "bought", "#e8b93c") translate([0, 0, tall*0.17]) rotate([90, 0, 0]) cylinder(d1 = 6, d2 = 9, h = 8, $fn = 10);
}
for (y = [front + 14, depth/2 - 8]) piece("gable", "plywood", cream) upright(y, t) difference() { polygon([[-w/2, body], [w/2, body], [0, body + roof]]); if (y < 0) translate([0, body + roof*0.38]) for (a = [0 : 60 : 120]) rotate(a) square([roof*0.4, roof*0.07], center = true); }
for (m = [0, 1]) mirror([m, 0, 0]) piece("roof board", "plywood", red) upright(depth/2 + 6, depth + 12) polygon([[0, body + roof], [X, body + roof - X*s], [X, body + roof - X*s + v], [0, body + roof + v]]);
piece("block on the roof", "hardwood", "#9b4a32") { q = w*0.24; upright(12, 28) polygon([[q - 14, body + roof - (q - 14)*s + v], [q + 14, body + roof - (q + 14)*s + v], [q + 14, body + roof + 4], [q - 14, body + roof + 4]]); }
piece("felt snow", "felt", "#ffffff") translate([w*0.24, -2, body + roof + 8]) cube([36, 36, 8], center = true);
