// Drill bit holder
// also: drill bit stand, drill index, bit block, drill bit organizer, bit stand
// Steps of hardwood with a hole for each drill bit, smallest at the front, and room to write its size in front of it.
place("desk");
steps = 3;        // how many steps there are
bits = 5;         // how many bits there are on each step
pitch = 30;       // how far apart the bits are
tread = 38;       // how deep each step is
rise = 27;        // how thick each layer of wood is
smallest = 3;     // how thick the thinnest bit is
holds(1, "a set of drill bits", "layer");
width = bits*pitch + 20; depth = steps*tread;
function size(i, j) = smallest + (j*bits + i)*0.75;
for (j = [0 : steps - 1]) piece("layer", "hardwood", j % 2 ? "#c98f52" : "#a9713b") difference() {
  translate([-width/2, -depth/2 + j*tread, j*rise]) cube([width, depth - j*tread, rise]);
  for (m = [j : steps - 1], i = [0 : bits - 1]) translate([(i - (bits - 1)/2)*pitch, -depth/2 + (m + 0.62)*tread, j == 0 ? 6 : -1]) cylinder(d = size(i, m) + 0.4, h = 200, $fn = 16);
}
for (j = [0 : steps - 1], i = [0 : bits - 1]) { d = size(i, j); up = (j + 1)*rise; long = 34 + d*6.5; r = d/2; translate([(i - (bits - 1)/2)*pitch, -depth/2 + (j + 0.62)*tread, 6]) {
  piece("drill bit", "bought", j % 2 ? "#c9a227" : "#b8c1c6") { cylinder(d = d, h = up + 4, $fn = 16); translate([0, 0, up + 3]) linear_extrude(long, twist = -long/d*70, slices = 14, scale = 0.94) polygon([[r, -r*0.25], [r*0.9, r*0.45], [r*0.3, r*0.4], [-r*0.6, r*0.8], [-r, r*0.25], [-r*0.9, -r*0.45], [-r*0.3, -r*0.4], [r*0.6, -r*0.8]]); }
  piece("size label", "paper", "#fbf7ea") translate([0, -tread*0.62 - 0.4, up - 6 - rise/2]) cube([18, 0.8, 13], center = true);
} }
