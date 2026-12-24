// Trebuchet
// also: counterweight trebuchet, model trebuchet, siege engine model, medieval launcher
// A heavy box falls at the short end of the arm, so the long end flies up and the sling whips a soft ball away. Pull the pin to let it go.
place("desk");
length = 560;     // how long the base is
width = 230;      // how wide the base is
high = 380;       // how high the axle is
arm = 620;        // how long the arm is
box = 110;        // how wide the weight box is
beam = 20;        // how thick the beams are
ball = 46;        // how wide the ball is
X = width/2 - 50; ya = -length*0.1; za = beam + high; short = arm*0.22; long = arm - short; tip = [ya + sqrt(long*long - pow(za - beam - 26, 2)), beam + 26]; ang = asin((za - beam - 26)/long); wy = ya - short*cos(ang); wz = za + short*sin(ang); oak = "#c08a4e"; pine = "#dcb57e"; red = "#c8312a";
for (s = [-1, 1]) piece("base beam", "wood", oak) translate([s*X, 0, beam/2]) cube([44, length, beam], center = true);
for (y = [-length/2 + 22, length/2 - 22]) piece("cross beam", "wood", oak) translate([0, y, beam*1.5]) cube([width, 44, beam], center = true);
piece("ball trough", "plywood", pine) translate([0, length*0.13, beam + 3]) cube([2*X + 44, length*0.5, 6], center = true);
for (s = [-1, 1]) { piece("tower", "wood", oak) translate([s*X, ya, beam]) rotate([90, 0, 90]) linear_extrude(beam, center = true) { for (k = [-1, 1]) hull() { translate([k*high*0.42, 1]) square([40, 2], center = true); translate([k*4, high]) circle(d = 38); } translate([0, high*0.42]) square([high*0.52, 28], center = true); }
  piece("side prop", "wood", pine) translate([s*X, ya, beam]) rotate([90, 0, 0]) linear_extrude(20, center = true) polygon([[s*10, high*0.66], [s*10, high*0.66 - 40], [s*(width/2 - X + 60 - 24), -beam], [s*(width/2 - X + 60), -beam]]); }
opens([0, ya, za], [1, 0, 0], by = 60) {
  piece("axle", "steel", "#c9ccd0") translate([0, ya, za]) rotate([0, 90, 0]) cylinder(d = 16, h = 2*X + 60, center = true);
  piece("arm", "hardwood", pine) translate([0, ya, za]) rotate([-90 - ang, 0, 0]) hull() { translate([0, 0, -short + 8]) cube([28, 44, 40], center = true); translate([0, 0, long - 12]) cube([18, 20, 24], center = true); }
  piece("weight pin", "steel", "#c9ccd0") translate([0, wy, wz]) rotate([0, 90, 0]) cylinder(d = 12, h = box + 28, center = true);
}
opens([0, wy, wz], [1, 0, 0], by = 25) {
  for (s = [-1, 1]) piece("box hanger", "plywood", pine) translate([s*(box/2 + 3), wy, wz - 60]) cube([6, 30, 146], center = true);
  piece("weight box", "wood", red) translate([0, wy, wz - 122]) rotate([90, 0, 0]) linear_extrude(box, center = true) difference() { polygon([[-box/2, 60], [box/2, 60], [box/2, -30], [box*0.28, -58], [-box*0.28, -58], [-box/2, -30]]); polygon([[-box/2 + 12, 70], [box/2 - 12, 70], [box/2 - 12, -26], [box*0.24, -46], [-box*0.24, -46], [-box/2 + 12, -26]]); }
  piece("stones", "stone", "#8d9298") translate([0, wy, wz - 72]) for (i = [0 : 11]) translate([(i % 4 - 1.5)*box*0.2, (floor(i/4) - 1)*box*0.26, -40 + (i*5 % 11)]) sphere(d = box*0.27, $fn = 7);
}
piece("sling rope", "rope", "#e8d8b0") for (s = [-1, 1]) hull() { translate([s*3, tip[0], tip[1]]) sphere(d = 4); translate([s*ball*0.4, ya + 40, beam + 6 + ball*0.4]) sphere(d = 4); }
piece("sling pouch", "leather", "#a3372a") translate([0, ya + 40, beam + 6 + ball/2]) difference() { sphere(d = ball + 6); sphere(d = ball); translate([0, 0, 45 + ball*0.05]) cube([90, 200, 90], center = true); translate([0, 0, -50 - ball/2]) cube(100, center = true); }
piece("ball", "foam", "#f2c230") translate([0, ya + 40, beam + 6 + ball/2]) sphere(d = ball);
piece("trigger post", "wood", oak) translate([0, tip[0] + 30, beam + 22]) cube([60, 24, 44], center = true);
piece("trigger pin", "steel", "#c9ccd0") translate([0, tip[0] + 18, beam + 41]) rotate([90, 0, 0]) cylinder(d = 8, h = 50, center = true);
