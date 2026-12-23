// Paint rack
// also: paint bottle holder, hobby paint stand, paint organizer, model paint rack, craft paint storage
// Steps with a round hole for each little paint bottle, so every colour can be seen and lifted out.
place("desk");
across = 8;       // how many bottles there are side by side
steps = 4;        // how many steps there are
bottle = 26;      // how wide the bottles are
gap = 6;          // how far apart the bottles are
rise = 36;        // how high each step is
board = 9;        // how thick the wood is
holds(3, "a full set of paints", "step");
pitch = bottle + gap; tread = pitch + 6; w = across*pitch + 10; depth = steps*tread + 4; first = 26; tall = 60; back = first + (steps - 1)*rise;
function hue(t) = let (a = t*360) str("#", hex(0.5 + 0.42*cos(a)), hex(0.5 + 0.42*cos(a - 120)), hex(0.5 + 0.42*cos(a - 240)));
function hex(v) = let (n = floor(v*255), d = "0123456789abcdef") str(d[floor(n/16)], d[n % 16]);
module stairs() polygon(concat([[depth/2, 0], [-depth/2, 0]], [for (i = [0 : steps - 1], e = [0, 1]) [-depth/2 + (i + e)*tread + (i == steps - 1 && e ? 4 : 0), first + i*rise + 12]]));
for (s = [-1, 1]) piece("side", "plywood", "#e2c08d") translate([s*(w + board)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(board, center = true) difference() { stairs(); offset(-22) stairs(); }
for (i = [0 : steps - 1]) translate([0, -depth/2 + (i + 0.5)*tread, first + i*rise]) {
  piece("step", "plywood", "#e2c08d") difference() { translate([0, 0, -board/2]) cube([w, tread, board], center = true); for (k = [0 : across - 1]) translate([(k - (across - 1)/2)*pitch, 0, -20]) cylinder(d = bottle + 1, h = 40); }
  piece("rest", "plywood", "#d8b27a") translate([0, 0, -board - 12 - board/2]) cube([w, tread, board], center = true);
  for (k = [0 : across - 1]) translate([(k - (across - 1)/2)*pitch, 0, -board - 12]) { c = hue((k + i*across)/(across*steps));
    piece("paint bottle", "bought", c) rotate_extrude() polygon([[0, 0], [bottle/2, 0], [bottle/2, tall - 20], [bottle/2 - 5, tall - 12], [0, tall - 12]]);
    piece("bottle cap", "bought", "#2b2f33") translate([0, 0, tall - 12]) cylinder(d1 = bottle*0.62, d2 = bottle*0.42, h = 22, $fn = 14); }
}
