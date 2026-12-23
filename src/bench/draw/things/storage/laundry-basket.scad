// Laundry basket
// also: laundry hamper, washing basket, laundry bag, laundry sorter, folding hamper
// A cloth bag that hangs in a folding wooden frame. Lift the bag off by its handles and carry the washing to the machine.
place("floor");
width = 460;      // how wide it is
depth = 380;      // how deep it is
height = 640;     // how high it is
leg = 40;         // how wide the legs are
bag = 520;        // how deep the bag is
fold = 60;        // how wide the coloured band is
holds(8, "a week's washing", "bag");
t = 18; zt = height - leg/2; d = depth/2 - leg/2; a = atan((zt - leg/2)/(2*d)); mid = height/2; bar = 25; bw = width - 4*t - 14; r = bar/2;
module frame(w, s) {
  for (x = [-1, 1]) piece("leg", "wood", "#e2b877") translate([x*(w - t)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { translate([-s*d, leg/2]) circle(d = leg); translate([s*d, zt]) circle(d = leg); }
  piece("top bar", "wood", "#e2b877") translate([0, s*d, zt]) rotate([0, 90, 0]) cylinder(d = bar, h = w - 6, center = true);
  piece("foot bar", "wood", "#e2b877") translate([0, -s*(d - 60/tan(a)), leg/2 + 60]) rotate([0, 90, 0]) cylinder(d = 18, h = w - 6, center = true);
}
module loop(w, l, z, r2) translate([0, 0, z]) linear_extrude(0.1) offset(r2) square([w - 2*r2, l - 2*r2], center = true);
frame(width, 1);
opens([0, 0, mid], [1, 0, 0], by = 2*(90 - a) - 6) frame(width - 2*t - 1, -1);
for (x = [-1, 1]) piece("pivot bolt", "bought", "#8a8d90") translate([x*(width/2 - t), 0, mid]) rotate([0, 90, 0]) cylinder(d = 8, h = 2*t + 10, center = true);
piece("bag", "cloth", "#f1ece0") difference() { hull() { loop(bw, 2*d - 2*r, zt - fold, 14); loop(bw - 30, d*1.1, zt - bag, 34); } hull() { loop(bw - 5, 2*d - 2*r - 5, zt - fold + 0.2, 12); loop(bw - 35, d*1.1 - 5, zt - bag + 3, 32); } }
piece("band", "cloth", "#3f7f8c") { for (s = [-1, 1]) translate([0, s*d, zt]) rotate([90, 0, 90]) linear_extrude(bw, center = true) difference() { union() { circle(d = bar + 5); translate([s > 0 ? -r - 2.5 : r - 0.01, -fold]) square([2.51, fold]); } circle(d = bar); } for (x = [-1, 1]) translate([x*(bw/2 - 1.25), 0, zt - fold/2]) cube([2.5, 2*d - 2*r, fold], center = true); }
for (x = [-1, 1]) piece("handle", "cloth", "#c8553d") translate([x*(bw/2 + 1.3), 0, zt - fold + 12]) rotate([90, 0, 90]) linear_extrude(2.5, center = true) difference() { hull() { translate([0, 45]) circle(d = 110); translate([-55, -30]) square([110, 10]); } hull() { translate([0, 45]) circle(d = 62); translate([-31, -31]) square([62, 10]); } }
