// Lampshade
// also: lamp shade, fabric lampshade, pleated lampshade, cloth lampshade, drum shade
// A pleated cloth shade on two metal rings. The small ring in the middle clamps under the bulb holder. Use a cool LED bulb.
place("desk");
bottom = 340;     // how wide the bottom is
top = 210;        // how wide the top is
high = 220;       // how high it is
pleats = 40;      // how many pleats there are
trim = 16;        // how wide the trim is
tassels = 20;     // how many little balls hang from the bottom
cloth = 2;        // how thick the cloth is
rb = bottom/2; rt = top/2; n = pleats*4; ball = 15; z0 = ball + 5; ochre = "#e9b44c"; teal = "#1f7a8c";
function wavy(r, i) = r + (i%4 < 2 ? 3 : 0);
module shade(a, b, o, k) polyhedron([for (j = [0 : 3], i = [0 : n - 1]) let(r = (j == 0 || j == 3 ? rb : rt), q = (k ? r + 3 : wavy(r, i)) + (j < 2 ? o : 0) - (j > 1 ? cloth : 0)) [q*cos(i*360/n), q*sin(i*360/n), z0 + (j == 0 || j == 3 ? 0 : high)]], [for (j = [0 : 3], i = [0 : n - 1]) let(p = j*n, s = ((j + 1)%4)*n, b = (i + 1)%n) [p + i, s + i, s + b, p + b]]);
piece("pleated cloth", "cotton", ochre) shade(0, 1, 0, false);
/* A plain band of cloth covers each edge. */
module band(r, dz) translate([0, 0, z0 + dz]) difference() { cylinder(r1 = r + 5, r2 = r + 5 - trim*(rb - rt)/high, h = trim); translate([0, 0, -0.01]) cylinder(r1 = r + 3.1, r2 = r + 3.1 - trim*(rb - rt)/high, h = trim + 0.02); }
piece("bottom trim", "cotton", teal) band(rb, 0);
piece("top trim", "cotton", teal) band(rt + trim*(rb - rt)/high, high - trim);
module hoop(r, z) translate([0, 0, z]) rotate_extrude() translate([r - cloth - 2, 0]) circle(d = 4);
piece("bottom ring", "bought", "#c9ced4") hoop(rb, z0 + 2.2);
zf = z0 + high - 34; piece("top ring and holder", "bought", "#c9ced4") { hoop(rt, z0 + high - 2.2); difference() { translate([0, 0, zf]) cylinder(d = 44, h = 3); translate([0, 0, zf - 1]) cylinder(d = 29, h = 9); } for (i = [0 : 2]) rotate(i*120) hull() { translate([20, 0, zf + 1.5]) sphere(d = 4); translate([rt - cloth - 2, 0, z0 + high - 2.2]) sphere(d = 4); } }
for (i = [0 : tassels - 1]) piece("little ball", "yarn", i%2 ? teal : "#e4572e") rotate(i*360/tassels) translate([rb + 1.6, 0, z0 - ball/2 + 0.6]) sphere(d = ball);
