// Bike bag
// also: saddle bag, bicycle bag, seat bag, bike pouch
// A bag for a repair kit and a coat that hangs behind a bicycle saddle. Two straps go up over the saddle rails, and one goes round the seat post.
place("hung");
width = 230;      // how wide it is
height = 140;     // how high it is
depth = 115;      // how deep it is, front to back
flap = 74;        // how far the lid hangs down the back
strap = 24;       // how wide the straps are
post = 30;        // how thick the seat post is
cloth = 3;        // how thick the cloth is
holds(2, "a repair kit and a coat", "bag");
a = width/2; b = depth/2; c = 26; h = height; tab = width*0.27; tan = "#a8642f"; blue = "#2f5d7c"; gold = "#d9b13b";
module body(o) hull() { for (s = [-1, 1], t = [-1, 1]) { translate([s*(a*0.88 - c), t*(b*0.86 - c), c]) sphere(r = c + o); translate([s*(a - c), t*(b - c), h*0.62]) sphere(r = c + o); } for (s = [-1, 1], t = [-1, 1]) translate([s*(a - c), t*(b - c), h - c]) sphere(r = c + o); }
module low() translate([-width, -width, -9]) cube([2*width, 2*width, h*0.24 + 9]);
module lid() { translate([-width, -b*0.7, h - c*0.8]) cube([2*width, 2*width, 90]); translate([0, -b*0.6, 0]) rotate([90, 0, 0]) linear_extrude(200) translate([0, h]) offset(22) square([width*2 - 44, 2*flap - 44], center = true); }
piece("bag", "canvas", blue) difference() { body(0); body(-cloth); translate([-a + c, -b + c, h - cloth - 1]) cube([width - 2*c, depth - 2*c, 20]); low(); }
piece("leather base", "leather", tan) difference() { intersection() { body(0); low(); } body(-cloth); }
piece("lid", "canvas", "#3f7fa3") intersection() { difference() { body(cloth); body(0); } lid(); }
module front(d, t) translate([0, -b - cloth - d, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
for (s = [-1, 1]) {
  piece("closing strap", "leather", tan) front(0, cloth) hull() { translate([s*tab - strap/2, h - c]) square([strap, 1]); translate([s*tab, h*0.34]) circle(d = strap); }
  piece("buckle", "bought", gold) front(cloth, 4) { difference() { translate([s*tab, h*0.52]) offset(3) square([strap + 6, 24], center = true); translate([s*tab, h*0.52]) square([strap, 20], center = true); } translate([s*tab - 1.5, h*0.52 - 12]) square([3, 24]); }
  piece("rail strap", "leather", tan) translate([s*tab, 0, h + cloth]) rotate([90, 0, 90]) linear_extrude(strap, center = true) difference() { hull() { translate([-22, 0]) square([44, 1]); translate([0, 40]) circle(r = 13); } hull() { translate([-19, cloth]) square([38, 1]); translate([0, 40]) circle(r = 10); } }
}
piece("reflector", "bought", "#e4263a") front(0, 9) translate([0, h*0.5]) circle(d = 44);
piece("reflector rim", "bought", "#dfe3e6") front(0, 7) translate([0, h*0.5]) difference() { circle(d = 54); circle(d = 44); }
piece("seat post strap", "leather", tan) translate([0, b, h*0.6]) linear_extrude(strap, center = true) difference() { union() { translate([0, post/2 + cloth]) circle(d = post + 2*cloth); translate([-post*0.7, 0]) square([post*1.4, cloth]); } translate([0, post/2 + cloth]) circle(d = post); }
