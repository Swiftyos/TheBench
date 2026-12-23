// Pencil holder
// also: pen holder, pencil cup, pen pot, desk tidy, pencil pot
// A six-sided pot that twists as it goes up. It's one printed piece, and pencils stand in it.
place("desk");
width = 86;       // how wide it is
height = 105;     // how high it is
wall = 3;         // how thick the walls are
twist = 40;       // how far it twists, degrees
pencils = 7;      // how many pencils there are
holds(0.5, "pencils", "pot");
r = width/2/cos(30); cols = ["#d1495b", "#edae49", "#3a8fb7", "#66a182", "#8f5aa0", "#e07a3f", "#2b2f33"]; q = width/2 - wall - 7;
module hex(d) offset(5) circle(r = r - 5 - d, $fn = 6);
piece("pot", "printed plastic", "#3f8f9c") difference() { linear_extrude(height, twist = twist, slices = 30) hex(0); translate([0, 0, wall]) rotate(-twist*wall/height) linear_extrude(height, twist = twist, slices = 30) hex(wall); }
for (i = [0 : pencils - 1]) { a = i*360/pencils + 15; lean = 5; long = 172 + (i*29 % 24); translate([(q - 16)*cos(a), (q - 16)*sin(a), wall + 0.3]) rotate([0, lean, a]) {
  piece("loose pencil", "bought", cols[i % 7]) cylinder(d = 7.6, h = long - 18, $fn = 6);
  piece("pencil tip", "bought", "#ecd2a4") translate([0, 0, long - 18]) cylinder(d1 = 7.6, d2 = 2.4, h = 13, $fn = 12);
  piece("pencil lead", "bought", cols[i % 7]) translate([0, 0, long - 5]) cylinder(d1 = 2.4, d2 = 0.6, h = 5, $fn = 8); } }
