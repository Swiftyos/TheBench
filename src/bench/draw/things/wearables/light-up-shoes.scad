// Light-up shoes
// also: LED shoes, light-up trainers, glowing sneakers, flashing shoes, light-up sneakers
// The strip round the sole lights up, and you charge it through the socket at the heel. This is one of the pair: make the other as its mirror image.
place("floor");
length = 285;     // how long the shoe is
width = 102;      // how wide the shoe is
height = 108;     // how high the heel is
sole = 34;        // how thick the sole is
lace = 4;         // how many laces there are
wall = 3;         // how thick the cloth is
u = length/285; v = width/102; h = height; g = max(sole, 32);
module outline(o) hull() { for (c = [[2, 104, 33], [0, 40, 32], [-5, -62, 46], [-1, -104, 32]]) translate([c[0]*v, c[1]*u]) scale([v, u]) circle(r = c[2] + o, $fn = 32); }
module shell(o) { hull() { translate([0, 0, g]) linear_extrude(1) outline(-5 + o); translate([-3*v, -72*u, g + 22]) scale([v, u, 0.62]) sphere(r = 37 + o); translate([-2*v, -98*u, g + 14]) scale([v, u, 0.7]) sphere(r = 29 + o); translate([0, 18*u, h*0.8]) scale([v, u, 0.8]) sphere(r = 27 + o); translate([1*v, 100*u, g + 26]) scale([v, u, 1]) sphere(r = 28 + o); }
  hull() { translate([1*v, 100*u, g + 26]) scale([v, u, 1]) sphere(r = 28 + o); translate([0, 18*u, h*0.8]) scale([v, u, 0.8]) sphere(r = 27 + o); translate([0, 100*u, h + (o < 0 ? 30 : 0)]) scale([v, u, 1]) cylinder(r = 30 + o, h = 1); translate([0, 44*u, h + (o < 0 ? 30 : 0)]) scale([v, u, 1]) cylinder(r = 27 + o, h = 1); } }
piece("sole", "rubber", "#f5f2ea") difference() { linear_extrude(g) outline(0); translate([0, 0, 9]) linear_extrude(9) difference() { outline(9); outline(-3); } translate([0, 90*u, g - 9]) cube([44, 74, 20], center = true); translate([0, 134*u, g - 12]) cube([10, 60, 5], center = true); }
piece("LED strip", "bought", "#46d7ff") translate([0, 0, 9]) linear_extrude(9) difference() { outline(0.6); outline(-3); }
piece("upper", "cloth", "#2b3a55") difference() { shell(0); shell(-wall); translate([0, -40*u, h*0.9 + 26]) rotate([-32, 0, 0]) translate([0, 40, 0]) cube([32*v, 100, 60], center = true); }
piece("toe cap", "rubber", "#f5f2ea") difference() { intersection() { shell(2); translate([-100, -300, g]) cube([200, 300 - 84*u, h]); } shell(0); }
piece("insole", "foam", "#ffc53d") translate([0, 0, g]) linear_extrude(4) outline(-5 - wall);
for (i = [0 : lace - 1]) piece("lace", "rope", "#ffc53d") let(y = -44 + i*51/max(lace - 1, 1)) translate([0, y*u, g + 47 + i*22.2/max(lace - 1, 1)*(h/108)]) hull() { for (e = [-1, 1]) translate([e*24*v, 0, -5]) sphere(d = 6); }
piece("battery pack", "bought", "#3d6fb5") translate([-9, 88*u, g - 9.5]) cube([26, 60, 19], center = true);
piece("control board", "bought", "#1f6f4a") translate([12, 88*u, g - 13]) cube([14, 50, 12], center = true);
piece("USB socket", "bought", "#8a8d90") translate([0, 134*u, g - 12]) cube([9, 8, 4], center = true);
