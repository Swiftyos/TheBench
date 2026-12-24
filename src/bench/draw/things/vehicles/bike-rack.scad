// Bike rack
// also: bicycle rack, bike stand, bicycle stand, bike parking rack
// Push a wheel into a slot between two frames and the bike stands up by itself. The frames are tied together by rails, so they hold each other up.
place("outside");
bikes = 4;        // how many bikes it holds
gap = 340;        // how far apart the bikes stand
slot = 65;        // how wide the slot for a wheel is
deep = 620;       // how deep the rack is
height = 440;     // how high the frames are
wood = 47;        // how thick the wood is
W = (bikes - 1)*gap + slot + 2*wood + 80; c = "#c79a63"; f = "#8a5a34"; y1 = deep/2 - 44; zt = height;
module side() rotate([90, 0, 90]) linear_extrude(wood, center = true) children();
for (y = [-1, 1]) piece(y < 0 ? "front rail" : "back rail", "wood", f) translate([0, y*(deep/2 - 37.5), wood/2]) cube([W, 75, wood], center = true);
for (i = [0 : bikes - 1], s = [-1, 1]) translate([(i - (bikes - 1)/2)*gap + s*(slot + wood)/2, 0, 0]) {
  piece("low bar", "wood", c) translate([0, 0, wood + 37.5]) cube([wood, deep, 75], center = true);
  piece("post", "wood", c) side() polygon([[y1 - 75, wood + 75], [y1, wood + 75], [y1, zt], [y1 - 75, zt]]);
  piece("slanting bar", "wood", c) side() polygon([[-deep/2 + 20, wood + 75], [-deep/2 + 110, wood + 75], [y1 - 75, zt - 80], [y1 - 75, zt]]);
}
piece("sign board", "wood", "#2f8f8a") translate([0, y1 + 11, zt + 40]) cube([W, 22, 150], center = true);
piece("letters", "plywood", "#f7f3e6") translate([0, y1, zt + 58]) rotate([90, 0, 0]) linear_extrude(6) text("BIKES", size = 74, halign = "center", valign = "center", spacing = 1.25);
