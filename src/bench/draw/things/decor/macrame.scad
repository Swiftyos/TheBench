// Macrame wall hanging
// also: macrame, knotted wall hanging, rope wall art, boho wall hanging
// Cotton ropes hang from a stick and are tied together, two and two, so that the knots make diamonds. The ends are cut to a point.
place("wall");
width = 420;      // how wide the stick is
cords = 12;       // how many cords there are
rows = 6;         // how many rows of knots there are
cord = 10;        // how thick the cords are
row = 52;         // how far apart the rows are
fringe = 170;     // how long the loose ends are
stick = 25;       // how thick the stick is
gap = (width - 90)/(cords - 1); near = (gap - cord)/2; top = -stick/2 - cord; mid = (cords - 1)/2;
function x(i, j) = (i - mid)*gap + (j == 0 ? 0 : (i + j) % 2 == 0 ? (i < cords - 1 ? near : 0) : (i > 0 ? -near : 0));   // where a cord is at a row of knots
function z(j) = top - j*row;
module run(a, b) hull() for (p = [a, b]) translate(p) rotate([90, 0, 0]) cylinder(d = cord, h = cord, center = true, $fn = 8);
piece("stick", "wood", "#8a6a45") rotate([0, 90, 0]) cylinder(d = stick, h = width, center = true);
for (i = [0 : cords - 1]) { low = z(rows) - fringe*(0.4 + 0.6*(1 - abs(i - mid)/mid));
  piece("cotton rope", "rope", "#f3ead6") { for (j = [0 : rows - 1]) run([x(i, j), 0, z(j)], [x(i, j + 1), 0, z(j + 1)]); run([x(i, rows), 0, z(rows)], [x(i, 0), 0, z(rows) - 34]); run([x(i, 0), 0, z(rows) - 34], [x(i, 0), 0, low]); }
  piece("rope loop round the stick", "rope", "#f3ead6") translate([x(i, 0), 0, 0]) rotate([0, 90, 0]) difference() { cylinder(d = stick + 2*cord, h = cord*1.6, center = true, $fn = 16); cylinder(d = stick, h = cord*2, center = true); }
}
for (j = [1 : rows], i = [0 : cords - 2]) if ((i + j) % 2 == 0) piece("knot", "rope", "#e6d8b8") translate([(x(i, j) + x(i + 1, j))/2, 0, z(j)]) scale([1.3, 1, 1.05]) rotate([90, 0, 0]) cylinder(d1 = cord*1.9, d2 = cord*1.5, h = cord*1.7, center = true, $fn = 10);
piece("hanging rope", "rope", "#f3ead6") for (s = [-1, 1]) run([s*(width/2 - 18), 0, stick/2 + cord/2 - 1], [0, 0, stick/2 + width*0.3]);
