// Picture frame
// also: photo frame, wooden frame, poster frame, painting frame
// Four strips of wood with their corners cut at 45 degrees hold a sheet of glass, a card mount and your picture. It hangs on the wall.
place("wall");
width = 320;      // how wide it is
height = 400;     // how high it is
strip = 36;       // how wide the wooden strips are
depth = 22;       // how thick the wooden strips are
mount = 40;       // how wide the card round the picture is
s = strip; d = depth; W = width - 2*s + 16; H = height - 2*s + 16; ww = width - 2*s - 2*mount; wh = height - 2*s - 2*mount;
profile = [[0, 0], [s - 8, 0], [s - 8, 10], [s, 10], [s, d*0.6], [s*0.8, d*0.64], [s*0.68, d*0.9], [s*0.56, d], [s*0.14, d], [0, d*0.8]];   // the strip cut across: how far in from the outside, how far out from the wall
module strip_(L) intersection() {
  rotate([90, 0, 90]) linear_extrude(L, center = true) polygon([for (p = profile) [-p[1], -p[0]]]);
  rotate([90, 0, 0]) linear_extrude(80, center = true) polygon([[-L/2, 0], [L/2, 0], [L/2 - s, -s], [-L/2 + s, -s]]);
}
module sheet(w, h, from, t) translate([0, -from - t/2, 0]) cube([w, t, h], center = true);
module hill(low, wave, from) translate([0, -from, 0]) rotate([90, 0, 0]) linear_extrude(0.5) polygon(concat([[ww/2, -wh/2], [-ww/2, -wh/2]], [for (i = [0 : 16]) [-ww/2 + ww*i/16, -wh/2 + wh*(low + 0.09*sin(i*wave + 30))]]));
for (a = [0, 180]) rotate([0, a, 0]) translate([0, 0, height/2]) piece("top and bottom strip", "hardwood", "#7a4326") strip_(width);
for (a = [90, 270]) rotate([0, a, 0]) translate([0, 0, width/2]) piece("side strip", "hardwood", "#7a4326") strip_(height);
piece("back board", "plywood", "#d9b382") sheet(W, H, 3, 3);
piece("picture", "paper", "#2b95dd") sheet(W, H, 6, 1);
piece("card mount", "card", "#fffdf5") difference() { sheet(W, H, 7, 1); cube([ww, 100, wh], center = true); }
piece("glass", "glass", "#d3d2c4") sheet(W, H, 8, 2);
piece("paper sun", "paper", "#ffa800") translate([ww*0.2, -7, wh*0.2]) rotate([90, 0, 0]) cylinder(d = ww*0.26, h = 0.5);
piece("paper hill", "paper", "#1f8a48") hill(0.44, 21, 7);
piece("paper hill in front", "paper", "#0c5236") hill(0.24, 37, 7.5);
piece("hanging plate", "bought", "#b9bdc2") translate([0, 0.5, height/2 - s*0.5]) cube([44, 1, 16], center = true);
