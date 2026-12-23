// Water pump
// also: hand water pump, pitcher pump, piston pump, lever pump, garden hand pump
// Push the handle down and the piston lifts the water in the pipe until it pours out of the spout. Two little valves let the water go up but never back.
place("outside");
tall = 620;       // how high the pump is
pipe = 50;        // how wide the pump pipe is
lever = 460;      // how long the handle is
base = 480;       // how long the base is
bucket = 230;     // how wide the bucket is
stroke = 90;      // how far the piston moves
spout = 150;      // how long the spout is
b = 18; px = base*0.24; bx = px - spout - 34; zs = tall*0.7; red = "#c8312a"; green = "#2f6b4f"; pine = "#d8b27a"; ph = tall*0.78; z0 = b + 30; zp = tall + 40; post = 44; fx = px + pipe/2 + post/2 + 10; zr = zp + 12;
piece("base", "wood", pine) translate([(bx - bucket/2 - 20 + px + 130)/2, 0, b/2]) cube([px + 150 + bucket/2 - bx, 260, b], center = true);
piece("post", "wood", "#8a5a33") translate([fx, 0, b]) difference() { translate([-post/2, -post/2, 0]) cube([post, post, tall + 74 - b]); translate([-50, -6, tall - 40 - b]) cube([100, 12, 200]); }
for (s = [-1, 1]) piece("brace", "wood", pine) translate([fx, s*22, b]) rotate([90, 0, s > 0 ? 90 : -90]) translate([0, 0, 0]) linear_extrude(20, center = true) polygon([[0, 200], [0, 160], [82, 0], [108, 0]]);
piece("pump pipe", "clear plastic", "#bfe3ee") translate([px, 0, z0]) difference() { cylinder(d = pipe, h = ph); translate([0, 0, -1]) cylinder(d = pipe - 6, h = ph + 2); translate([-pipe/2, 0, zs - z0]) rotate([0, 90, 0]) cylinder(d = 26, h = 30, center = true); }
piece("foot valve", "printed plastic", red) translate([px, 0, b]) { cylinder(d = pipe + 30, h = 10); difference() { cylinder(d = pipe + 12, h = 56); translate([0, 0, 30]) cylinder(d = pipe, h = 40); cylinder(d = 14, h = 90, center = true); translate([-40, 0, 20]) rotate([0, 90, 0]) cylinder(d = 14, h = 90, center = true); } }
piece("top cap", "printed plastic", red) translate([px, 0, z0 + ph - 30]) difference() { cylinder(d = pipe + 12, h = 40); translate([0, 0, -1]) cylinder(d = pipe, h = 31); cylinder(d = 9, h = 120, center = true); }
for (z = [0.24, 0.62]) piece("pipe clip", "bought", "#8d9298") translate([px, 0, z0 + ph*z]) linear_extrude(18) difference() { union() { circle(d = pipe + 6); translate([0, -12]) square([pipe/2 + 10, 24]); } circle(d = pipe); }
piece("spout", "copper", "#c97a45") { translate([px, 0, zs]) difference() { cylinder(d = pipe + 8, h = 60, center = true); cylinder(d = pipe, h = 70, center = true); } for (i = [0 : 5]) hull() for (k = [i, i + 1]) let (t = k/6) translate([px - pipe/2 - 6 - t*spout, 0, zs - t*t*46]) sphere(d = 32); }
slides([0, 0, -1], by = stroke) {
  piece("pump rod", "steel", "#c9ccd0") translate([px, 0, zr - 200 - stroke]) cylinder(d = 8, h = 200 + stroke);
  piece("piston", "printed plastic", "#ffc93c") translate([px, 0, zr - 200 - stroke - 26]) difference() { union() { cylinder(d = pipe - 7, h = 12); cylinder(d = 22, h = 40); translate([0, 0, 28]) cylinder(d = pipe - 7, h = 12); } translate([0, 0, 26]) cylinder(d = 8, h = 60); }
  piece("rubber ring", "rubber", "#26282c") translate([px, 0, zr - 200 - stroke - 14]) difference() { cylinder(d = pipe - 6.4, h = 16); translate([0, 0, -1]) cylinder(d = 22, h = 20); }
}
opens([fx, 0, zp], [0, 1, 0], by = -24) {
  piece("handle", "steel", red) translate([0, 0, 0]) rotate([90, 0, 0]) linear_extrude(10, center = true) difference() { union() { hull() { translate([px, zr]) circle(d = 26); translate([fx, zp]) circle(d = 34); } for (i = [0 : 5]) hull() for (k = [i, i + 1]) let (t = k/6) translate([fx + t*lever*0.8, zp + 26*sin(t*180) - t*t*lever*0.34]) circle(d = 30 - 8*t); } translate([fx, zp]) circle(d = 12); translate([px, zr]) circle(d = 8); }
  piece("grip", "wood", "#26282c") translate([fx + lever*0.8, 0, zp - lever*0.34]) rotate([0, 130, 0]) translate([0, 0, -10]) cylinder(d = 32, h = 90);
}
for (s = [-1, 1]) piece("fork", "steel", green) translate([fx, s*(post/2 + 2), tall]) translate([-post/2, -2, 0]) cube([post, 4, 74]);
piece("pivot pin", "steel", "#c9ccd0") translate([fx, 0, zp]) rotate([90, 0, 0]) cylinder(d = 12, h = post + 20, center = true);
piece("bucket", "bought", "#2f7fc4") translate([bx, 0, b]) difference() { cylinder(d1 = bucket*0.76, d2 = bucket, h = bucket*0.9); translate([0, 0, 3]) cylinder(d1 = bucket*0.76 - 6, d2 = bucket - 6, h = bucket*0.9); }
piece("water", "water", "#6fc0e8") translate([bx, 0, b + 3]) cylinder(d1 = bucket*0.76 - 7, d2 = bucket*0.9 - 7, h = bucket*0.5);
piece("water hose", "bought", green) { translate([px - pipe/2 - 6, 0, b + 20]) rotate([0, -90, 0]) cylinder(d = 14, h = px - bx - bucket*0.36 - pipe/2); }
