// Snowman
// also: snowman decoration, christmas snowman, foam snowman, snow man
// Two foam balls stacked on a wooden disc, with a felt hat, a scarf, twig arms and a carrot nose. This one doesn't melt.
place("desk");
body = 190;       // how big the body is
head = 122;       // how big the head is
hat = 76;         // how high the hat is
brim = 128;       // how wide the brim of the hat is
arm = 120;        // how long the arms are
B = body/2; h = head/2; flat = B*0.88; z1 = 18 + flat; cut = h*0.86; z2 = z1 + sqrt(B*B - (h*h - cut*cut)) + cut; top = z2 + h*0.8; red = "#d8262c"; face = -h; rim = sqrt(h*h - pow(h*0.8, 2));
piece("base", "wood", "#7a4a2a") cylinder(r = B*0.82, h = 18);
piece("body", "foam", "#ffffff") intersection() { translate([0, 0, z1]) sphere(r = B); translate([-B, -B, 18]) cube([2*B, 2*B, z2 - cut - 18]); }
piece("head", "foam", "#ffffff") intersection() { translate([0, 0, z2]) sphere(r = h); translate([-h, -h, z2 - cut]) cube([2*h, 2*h, cut + h*0.8]); }
piece("hat brim", "felt", "#24262c") translate([0, 0, top]) cylinder(d = brim, h = 5);
piece("hat", "felt", "#24262c") translate([0, 0, top + 5]) difference() { cylinder(d1 = brim*0.6, d2 = brim*0.66, h = hat); translate([0, 0, 5]) cylinder(d1 = brim*0.6 - 10, d2 = brim*0.66 - 10, h = hat - 10); }
piece("hat band", "ribbon", red) translate([0, 0, top + 5]) difference() { cylinder(d = brim*0.62 + 3, h = 17); translate([0, 0, -1]) cylinder(d1 = brim*0.6, d2 = brim*0.625, h = 19); }
neck = sqrt(h*h - cut*cut);
module end(o) translate([B*0.3, -B*0.94, z2 - cut - B*0.62]) rotate([-13, 0, 0]) hull() { translate([-o, -o, 0]) cube([30 + 2*o, 6 + 2*o, 1]); translate([-6 - o, 24 - o, B*0.72]) cube([26 + 2*o, 6 + 2*o, 1]); }   // the hanging end of the scarf
piece("scarf", "felt", red) { translate([0, 0, z2 - cut]) rotate_extrude() translate([neck + 7, 2]) scale([0.75, 1]) circle(d = 27); end(0); }
for (i = [0 : 2]) piece("scarf stripe", "felt", "#ffffff") difference() { intersection() { end(1.5); translate([-B, -2*B, z2 - cut - B*0.62 + 6 + i*13]) cube([2*B, 2*B, 7]); } end(0); }
piece("carrot nose", "clay", "#ff7f1e") translate([0, face + 5, z2 + 2]) rotate([90, 0, 0]) cylinder(d1 = 19, d2 = 4, h = 52);
module dot(R, c, a, e, name, d) piece(name, "bought", "#1d1f24") translate([0, 0, c]) rotate([0, 0, a]) rotate([-e, 0, 0]) translate([0, -R, 0]) sphere(d = d);
for (s = [-1, 1]) dot(h, z2, s*23, 24, "eye", 13);
for (i = [-2 : 2]) dot(h, z2, i*14, -24 - (2 - abs(i))*6, "mouth", 8);
for (e = [36, 14, -10]) dot(B, z1, 0, e, "button", 17);
for (s = [-1, 1]) piece("twig arm", "bought", "#6b4426") for (q = [[[B - 16, 0, z1 + B*0.3], [B + arm*0.72, 0, z1 + B*0.3 + arm*0.5]], [[B + arm*0.45, 0, z1 + B*0.3 + arm*0.34], [B + arm*0.5, 0, z1 + B*0.3 + arm*0.68]], [[B + arm*0.55, 0, z1 + B*0.3 + arm*0.4], [B + arm*0.86, 0, z1 + B*0.3 + arm*0.36]]]) hull() { translate([s*q[0][0], q[0][1], q[0][2]]) sphere(d = 9, $fn = 10); translate([s*q[1][0], q[1][1], q[1][2]]) sphere(d = 6, $fn = 10); }
