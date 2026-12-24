// Battery holder
// also: battery organizer, battery storage, battery rack, battery caddy, battery box for the drawer
// A stepped block with a hole for every spare battery, small ones at the front, so you can see at once what's left.
place("desk");
columns = 8;      // how many small batteries there are in a row
pitch = 18;       // how far apart they are
steps = 3;        // how many steps there are
rise = 14;        // how high each step is
tread = 24;       // how deep each step is
wall = 3;         // how thick the walls are
holds(1, "a set of batteries", "tray");
w = columns*pitch + 2*wall; depth = steps*tread + 2*wall; base = 28; sizes = [[10.5, 44.5], [14.5, 50.5], [14.5, 50.5]]; cols = [["#c0392b", "#d9b23a"], ["#26282c", "#d08a3a"], ["#2f6f8f", "#d9dfe2"]];
function top(j) = base + j*rise;
piece("tray", "printed plastic", "#f2efe6") difference() {
  rotate([90, 0, 90]) linear_extrude(w, center = true) offset(3) offset(-3) polygon(concat([[depth/2, 0], [-depth/2, 0]], [for (j = [0 : steps - 1], e = [0, 1]) [-depth/2 + (e ? (j + 1)*tread + wall + (j == steps - 1 ? wall : 0) : j*tread + (j ? wall : 0)), top(j)]]));
  for (j = [0 : steps - 1], i = [0 : columns - 1]) translate([(i - (columns - 1)/2)*pitch, -depth/2 + wall + (j + 0.5)*tread, wall]) cylinder(d = sizes[j % 3][0] + 0.8, h = 200);
}
piece("name", "printed plastic", "#c0392b") translate([0, -depth/2, base*0.5]) rotate([90, 0, 0]) linear_extrude(1.2) text("SPARES", size = 12, halign = "center", valign = "center");
for (j = [0 : steps - 1], i = [0 : columns - 1]) if ((i*3 + j*5) % 11 != 7) translate([(i - (columns - 1)/2)*pitch, -depth/2 + wall + (j + 0.5)*tread, wall]) { d = sizes[j % 3][0]; h = sizes[j % 3][1] + j*rise*0.6; c = cols[j % 3];
  piece("loose cell", "bought", c[0]) cylinder(d = d, h = h*0.72);
  piece("cell top", "bought", c[1]) translate([0, 0, h*0.72]) { cylinder(d = d, h = h*0.28 - 1.5); cylinder(d = d*0.38, h = h*0.28); }
}
