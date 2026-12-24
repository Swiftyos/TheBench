// Tea box
// also: tea chest, tea bag organizer, tea caddy, tea storage box, tea bag holder
// A flat box with a place for each kind of tea bag, and a clear window in the lid so you can choose with it shut. It's drawn open.
place("desk");
across = 4;       // how many places there are side by side
down = 2;         // how many places there are from front to back
place_w = 72;     // how wide each place is
place_d = 80;     // how deep each place is
height = 85;      // how high the box is
board = 9;        // how thick the wood is
open = 100;       // how far the lid opens, degrees
holds(1, "eighty tea bags", "bottom");
b = board; t = 3; in = across*(place_w + t) - t; di = down*(place_d + t) - t; w = in + 2*b; d = di + 2*b; bag = 62; cols = ["#c8553d", "#66a182", "#edae49", "#5b6ca6", "#8a5aa0", "#3f8f9c", "#d98ca0", "#a9b84a"]; wood = "#a9713b"; stile = 30;
piece("bottom", "plywood", "#d8b27a") translate([0, 0, 3]) cube([in, di, 6], center = true);
for (s = [-1, 1]) { piece("side", "plywood", wood) translate([s*(w - b)/2, 0, height/2]) cube([b, d, height], center = true); piece(s < 0 ? "front" : "back", "plywood", wood) translate([0, s*(d - b)/2, height/2]) cube([in, b, height], center = true); }
if (across > 1) for (i = [1 : across - 1]) piece("divider", "plywood", "#d8b27a") difference() { translate([-in/2 + i*(place_w + t) - t/2, 0, 6 + (height - 14)/2]) cube([t, di, height - 14], center = true); if (down > 1) for (j = [1 : down - 1]) translate([-in/2, -di/2 + j*(place_d + t) - t, 6 + (height - 14)/2]) cube([in, t, height]); }
if (down > 1) for (j = [1 : down - 1]) piece("long divider", "plywood", "#d8b27a") difference() { translate([0, -di/2 + j*(place_d + t) - t/2, 6 + (height - 14)/2]) cube([in, t, height - 14], center = true); if (across > 1) for (i = [1 : across - 1]) translate([-in/2 + i*(place_w + t) - t, -di/2, -1]) cube([t, di, 7 + (height - 14)/2]); }
for (i = [0 : across - 1], j = [0 : down - 1], k = [0 : 4]) piece("loose tea bag", "bought", cols[(i + j*across) % 8]) translate([-in/2 + place_w/2 + i*(place_w + t), -di/2 + 9 + j*(place_d + t) + k*13, 6 + bag/2]) cube([bag, 10, bag], center = true);
piece("name", "plywood", "#f0d9a8") translate([0, -d/2, height/2]) rotate([90, 0, 0]) linear_extrude(3) text("TEA", size = 34, halign = "center", valign = "center");
opens([0, d/2, height], [1, 0, 0], by = open) translate([0, d/2, height]) rotate([-open, 0, 0]) translate([0, -d/2, 0]) {
  for (s = [-1, 1]) { piece("lid stile", "plywood", wood) translate([s*(w - stile)/2, 0, b/2]) cube([stile, d, b], center = true); piece("lid rail", "plywood", wood) translate([0, s*(d - stile)/2, b/2]) cube([w - 2*stile, stile, b], center = true); }
  piece("window", "clear plastic", "#dff0f3") translate([0, 0, b/2]) cube([w - 2*stile + 10, d - 2*stile + 10, 3], center = true);
  piece("knob", "bought", "#c9a227") translate([0, -d/2 + stile/2, b]) rotate_extrude() polygon([[0, 0], [5, 0], [4, 7], [10, 11], [10, 15], [0, 18]]);
}
