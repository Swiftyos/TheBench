// Trivet
// also: hot pan stand, pot stand, table protector, pan rest
// Wooden hexagons threaded on a frame, with gaps between them that let the heat out. It keeps a hot pan off the table.
place("desk");
cell = 58;        // how wide the hexagons are
thick = 18;       // how thick the wood is
hole = 28;        // how wide the holes are
foot = 12;        // how high each foot is
slot = 5;         // how wide the gaps are
holds(6, "a full pan", "hexagon");
step = cell + slot; ring = [for (i = [0 : 5]) [cos(i*60), sin(i*60)]*step]; shades = ["#e0b878", "#8a4f26", "#c4632f"];
module hexagon(c) piece("hexagon", "hardwood", c) translate([0, 0, foot]) linear_extrude(thick) difference() { rotate(30) circle(d = cell/cos(30), $fn = 6); rotate(30) circle(d = hole/cos(30), $fn = 6); }
hexagon("#5b3216"); for (i = [0 : 5]) translate(ring[i]) hexagon(shades[i % 3]);
for (i = [0 : 5]) { a = ring[i]; b = ring[(i + 1) % 6]; piece("dowel", "wood", "#e0b878") translate([(a[0] + b[0])/2, (a[1] + b[1])/2, foot + thick/2]) rotate(i*60 + 120) rotate([0, 90, 0]) cylinder(d = 8, h = slot + 22, center = true); piece("dowel to the middle", "wood", "#e0b878") translate([a[0]/2, a[1]/2, foot + thick/2]) rotate(i*60) rotate([0, 90, 0]) cylinder(d = 8, h = slot + 22, center = true); }
for (i = [0 : 5]) piece("foot", "wood", "#5b3216") translate(ring[i]*(1 + (cell/2 - 8)/step)) cylinder(d = 12, h = foot);
