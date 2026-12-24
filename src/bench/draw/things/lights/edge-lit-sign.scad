// Edge-lit sign
// also: acrylic lamp, engraved night light, LED acrylic sign, glowing picture lamp
// A sheet of clear plastic stands in a wooden base over a strip of LEDs. The light runs up inside the sheet and shines out only where lines are cut into it.
place("desk");
width = 210;      // how wide the clear sheet is
height = 250;     // how high the clear sheet is
sheet = 5;        // how thick the clear sheet is
base = 34;        // how high the base is
deep = 80;        // how deep the base is
line = 3;         // how wide the cut lines are
R = width*0.29; mid = base + height*0.6; top = base + height;
module ring(x) difference() { scale([x, 1]) circle(r = R); offset(-line) scale([x, 1]) circle(r = R); }
module stroke(a, b) hull() { translate(a) circle(d = line); translate(b) circle(d = line); }
module cloud(at, k) translate(at) difference() { union() { offset(line) puffs(k); } puffs(k); }
module puffs(k) { translate([-14*k, 0]) circle(r = 9*k); translate([0, 5*k]) circle(r = 13*k); translate([15*k, 0]) circle(r = 9*k); translate([-15*k, -9*k]) square([31*k, 12*k]); }
piece("base", "hardwood", "#7a4326") difference() { translate([0, 0, base/2]) hull() { cube([width + 40, deep - 12, base], center = true); translate([0, 0, -3]) cube([width + 40, deep, base - 6], center = true); } translate([0, 0, base]) cube([width + 0.4, sheet + 0.4, 36], center = true); }
piece("LED strip", "bought", "#7fe9ff") translate([0, 0, base - 16.5]) cube([width - 10, sheet, 3], center = true);
piece("clear sheet", "clear plastic", "#dff4fa") translate([0, sheet/2, base - 15]) rotate([90, 0, 0]) linear_extrude(sheet) hull() { translate([-width/2, 0]) square([width, 1]); for (s = [-1, 1]) translate([s*(width/2 - 24), height - 9]) circle(r = 24); }
piece("lit lines", "paper", "#12b5e8") translate([0, -sheet/2, 0]) rotate([90, 0, 0]) linear_extrude(0.6) {
  translate([0, mid]) { ring(1); ring(0.62); ring(0.24); stroke([-R, 0], [R, 0]); }
  low = mid - R*1.72; for (s = [-1, 1]) { stroke([s*R*0.8, mid - R*0.6], [s*R*0.24, low]); stroke([s*R*0.24, low], [s*R*0.2, low - R*0.38]); stroke([s*R*0.3, mid - R*0.95], [s*R*0.12, low]); } stroke([-R*0.24, low], [R*0.24, low]); stroke([-R*0.2, low - R*0.38], [R*0.2, low - R*0.38]);
}
for (q = [[-0.32, 0.14, 0.9], [0.33, 0.3, 0.75]]) piece("lit cloud", "paper", "#12b5e8") translate([0, -sheet/2, 0]) rotate([90, 0, 0]) linear_extrude(0.6) cloud([q[0]*width, base + q[1]*height], q[2]*width/210);
piece("switch", "bought", "#e4372e") translate([width/2 - 14, -deep/2 - 3, base*0.45]) cube([20, 6, 13], center = true);
piece("USB socket", "bought", "#c9ccd0") translate([0, deep/2 + 4, base*0.4]) cube([9, 8, 4], center = true);
