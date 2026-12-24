// Helicopter
// also: RC helicopter, radio controlled helicopter, model helicopter
// One big rotor lifts it, and a small one at the tail stops it spinning round the other way.
place("outside");
rotor = 700;      // how wide the big rotor is
blade = 46;       // how deep the big blades are
tail = 400;       // how long the tail is
cabin = 124;      // how wide the cabin is
skid = 300;       // how long the landing skids are
stance = 190;     // how far apart the skids are
small = 150;      // how wide the tail rotor is
zc = cabin*0.5 + 76; ym = 10; zr = zc + cabin*0.62 + 74; ty = cabin*1.05 + tail; tz = zc + 24; tube = 12;
module pod(o) translate([0, 0, zc]) hull() { translate([0, -cabin*0.78, -cabin*0.1]) scale([0.86, 1, 0.82]) sphere(d = cabin*0.82 - 2*o); translate([0, -cabin*0.12, 0]) scale([1, 1.2, 1.08]) sphere(d = cabin - 2*o); translate([0, cabin*0.98, 24]) sphere(d = 46 - 2*o); }
module window(o) translate([0, -cabin*0.86, zc + cabin*0.2]) rotate([0, 90, 0]) cylinder(d = cabin*1.02 - o, h = cabin*2, center = true);
module foil(c) polygon([for (p = [[-0.3, 0], [-0.27, 0.04], [-0.12, 0.065], [0.1, 0.06], [0.4, 0.03], [0.7, 0], [0.4, -0.03], [0.1, -0.05], [-0.12, -0.055], [-0.27, -0.035]]) p*c]);
piece("cabin", "printed plastic", "#ffc21f") difference() { pod(0); pod(3); window(0); translate([0, ym, zc + cabin*0.4]) cylinder(d = 40, h = cabin); }
piece("windscreen", "clear plastic", "#2f4a5f") intersection() { difference() { pod(0); pod(3); } window(0); }
piece("frame", "printed plastic", "#8d9298") translate([0, ym + 6, zc - cabin*0.5 + 6]) { cube([60, 90, 3], center = true); translate([0, 0, cabin*0.36]) difference() { cube([60, 60, cabin*0.72], center = true); cube([54, 70, cabin*0.72 - 6], center = true); } }
piece("motor", "bought", "#4a5058") translate([0, ym + 14, zc - cabin*0.5 + 8]) cylinder(d = 42, h = 46);
piece("battery pack", "bought", "#26282c") translate([0, -cabin*0.58, zc - cabin*0.5 + 25.5]) cube([44, 60, 30], center = true);
piece("battery tray", "plywood", "#d8b27a") translate([0, -cabin*0.46, zc - cabin*0.5 + 9]) cube([50, cabin*0.7, 3], center = true);
piece("flight controller", "bought", "#1f7a55") translate([0, -cabin*0.58, zc - cabin*0.5 + 45.5]) cube([36, 36, 10], center = true);
turns([0, ym, zr], [0, 0, 1]) translate([0, ym, 0]) {
  piece("mast", "steel", "#c9ccd0") translate([0, 0, zc + cabin*0.12]) cylinder(d = 10, h = zr - zc - cabin*0.12 + 14);
  piece("rotor head", "aluminium", "#c9ccd0") translate([0, 0, zr]) { cube([76, 24, 16], center = true); cylinder(d = 26, h = 26, center = true); }
  for (a = [0, 180]) rotate(a) piece("rotor blade", "printed plastic", "#26282c") translate([38, 0, zr]) rotate([90, 0, 90]) rotate(-7) linear_extrude(rotor/2 - 38) foil(blade);
  piece("swashplate", "aluminium", "#c9ccd0") translate([0, 0, zr - 44]) difference() { cylinder(d = 54, h = 7); translate([0, 0, -1]) cylinder(d = 10, h = 9); }
  for (s = [-1, 1]) piece("control link", "steel", "#8d9298") translate([s*22, 8, zr - 37]) cylinder(d = 4, h = 29);
}
piece("tail boom", "aluminium", "#c9ccd0") translate([0, cabin*0.98, tz]) rotate([-90, 0, 0]) difference() { cylinder(d = 20, h = ty - cabin*0.98); translate([0, 0, -1]) cylinder(d = 17, h = tail*2); }
piece("tail fin", "printed plastic", "#ffc21f") translate([0, ty, tz]) rotate([90, 0, 90]) linear_extrude(4, center = true) hull() { translate([-34, -8]) square([30, 16]); translate([26, 88]) circle(r = 9); translate([2, 88]) circle(r = 9); translate([10, -54]) circle(r = 7); }
piece("tail wing", "printed plastic", "#ffc21f") translate([0, cabin*0.98 + tail*0.55, tz + 10]) linear_extrude(4) hull() { for (s = [-1, 1]) translate([s*74, 20]) circle(r = 8); translate([0, 12]) square([40, 52], center = true); }
piece("tail gearbox", "printed plastic", "#26282c") translate([-14, ty - 10, tz]) rotate([0, 90, 0]) cylinder(d = 26, h = 24, center = true);
turns([-40, ty - 10, tz], [1, 0, 0]) piece("tail rotor", "printed plastic", "#26282c") translate([-32, ty - 10, tz]) rotate([0, -90, 0]) rotate(20) { cylinder(d = 14, h = 14, center = true); for (a = [0, 180]) rotate(a) translate([small*0.27, 0, 0]) rotate([-20, 0, 0]) cube([small*0.46, 18, 2.5], center = true); }
for (s = [-1, 1]) piece("skid", "aluminium", "#c9ccd0") { translate([s*stance/2, -skid*0.36, tube/2]) rotate([-90, 0, 0]) cylinder(d = tube, h = skid*0.86); hull() { translate([s*stance/2, -skid*0.36, tube/2]) sphere(d = tube); translate([s*stance/2, -skid*0.5, tube/2 + 22]) sphere(d = tube); } }
for (y = [ym - 12, ym + 40]) piece("skid leg", "printed plastic", "#26282c") translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(16, center = true) { translate([0, zc - cabin*0.5 + 1.5]) square([72, 6], center = true); for (s = [-1, 1]) { hull() { translate([s*34, zc - cabin*0.5 + 1.5]) circle(d = 6); translate([s*stance*0.46, tube + 16]) circle(d = 6); } hull() { translate([s*stance*0.46, tube + 16]) circle(d = 6); translate([s*stance/2, tube + 2]) circle(d = 8); } } }
