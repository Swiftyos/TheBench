// Handbag
// also: purse, ladies bag, leather bag, top handle bag
// A stiff leather bag with a curved handle, a flap that closes with a brass turn lock, and small feet to stand on.
place("hand");
width = 290;      // how wide the bottom is
height = 205;     // how high it is without the handle
depth = 115;      // how deep the bottom is
taper = 0.8;      // how much narrower the top is, 1 is not at all
flap = 105;       // how far the flap hangs down the front
handle = 115;     // how far the handle rises above the bag
leather = 3;      // how thick the leather is
holds(4, "what goes in it", "bag");
a = width/2; b = depth/2; foot = 6; lean = atan((b - b*0.45)/height);
module body(o) hull() for (s = [-1, 1], t = [-1, 1]) { translate([s*(a - 16), t*(b - 16), foot + 16]) sphere(r = 16 + o); translate([s*(a*taper - 10), t*(b*0.45 - 8), foot + height - 9]) sphere(r = 8 + o); }
piece("bag", "leather", "#9b2f3a") difference() { body(0); body(-leather); }
piece("flap", "leather", "#7f2430") intersection() { difference() { body(leather); body(0); }
  rotate([90, 0, 0]) translate([0, 0, -b*0.2]) linear_extrude(depth) translate([0, foot + height + 40]) hull() { translate([-a, -50]) square([width, 60]); for (s = [-1, 1]) translate([s*a*0.42, -flap - 16]) circle(r = 24); } }
piece("back edge", "leather", "#7f2430") intersection() { difference() { body(leather); body(0); } translate([-a*2, b*0.2, foot + height - 40]) cube([4*a, depth, 80]); }
translate([0, -b*0.45 - (height - flap + 22 > 0 ? (flap - 22)*tan(lean) : 0) - leather, foot + height - flap + 22]) rotate([90 - lean, 0, 0]) {
  piece("lock plate", "bought", "#c9a227") translate([0, 0, 0]) linear_extrude(3) offset(8) square([26, 12], center = true);
  piece("turn lock", "bought", "#e0bf4a") translate([0, 0, 3]) { cylinder(d = 12, h = 6); translate([0, 0, 7]) cube([24, 7, 6], center = true); }
}
for (s = [-1, 1]) {
  piece("ring", "bought", "#c9a227") translate([s*a*0.42, 0, foot + height + leather + 11]) rotate([90, 0, 0]) rotate_extrude() translate([13, 0]) circle(d = 4);
  piece("handle tab", "leather", "#7f2430") translate([s*a*0.42, 0, foot + height + leather - 1]) difference() { translate([-11, -b*0.3, 0]) cube([22, b*0.6, 5]); translate([0, 0, 12]) rotate([90, 0, 0]) rotate_extrude() translate([13, 0]) circle(d = 4); }
  for (t = [-1, 1]) piece("foot", "bought", "#c9a227") translate([s*(a - 26), t*(b - 24), 0]) cylinder(d1 = 10, d2 = 14, h = foot + 0.5);
}
piece("handle", "leather", "#7f2430") translate([0, 0, foot + height + 22]) rotate([90, 0, 0]) scale([1, (handle - 22)/(a*0.42), 1]) rotate_extrude(angle = 180) translate([a*0.42, 0]) circle(d = 13);
