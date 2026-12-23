// Roman helmet
// also: gladiator helmet, spartan helmet, centurion helmet, helmet
// A foam helmet for a play or a costume: a round shell with a flared neck guard, cheek plates and a red brush across the top.
place("body");
head = 200;       // how long the head is, front to back
narrow = 0.86;    // how wide it is against its length, 1 is round
height = 270;     // how high it is, without the brush
crest = 62;       // how high the brush is
cheek = 125;      // how long the cheek plates are
foam = 5;         // how thick the foam is
R = head/2 + 14; top = height - R*0.92; brow = height*0.6;
module shell(o) scale([narrow, 1, 1]) { translate([0, 0, brow - 45]) cylinder(r = R + o, h = top - brow + 46); translate([0, 0, top]) scale([1, 1, 0.92]) sphere(r = R + o); }
piece("skull", "foam", "#c58f3c") difference() { shell(0); shell(-foam); translate([0, 0, brow - 45 - 400]) cube(800, center = true); translate([-R, -R*3 + R*0.1, 0]) cube([R*2, R*2.4, brow]); }
piece("brow band", "foam", "#a06f28") difference() { translate([0, 0, brow]) scale([narrow, 1, 1]) cylinder(r = R + 5, h = 26); shell(0); translate([-R*2, R*0.45, 0]) cube([R*4, R*2, height]); }
piece("neck guard", "foam", "#c58f3c") difference() { translate([0, 0, brow - 85]) scale([narrow, 1, 1]) cylinder(r1 = R + 48, r2 = R + foam, h = 62); translate([0, 0, brow - 86]) scale([narrow, 1, 1]) cylinder(r1 = R + 43, r2 = R, h = 64); translate([-R*2, -R*4 + R*0.35, 0]) cube([R*4, R*4, height]); shell(0); }
for (s = [-1, 1]) piece("cheek plate", "foam", "#a06f28") intersection() { difference() { translate([0, 0, brow - cheek]) scale([narrow, 1, 1]) cylinder(r = R + foam, h = cheek + 14); translate([0, 0, -1]) scale([narrow, 1, 1]) cylinder(r = R, h = height); }
  translate([s*R*0.2, 0, brow]) rotate([90, 0, s*90]) linear_extrude(R*2) polygon([for (q = [[R*0.3, 14], [R*0.34, -30], [R*0.5, -cheek*0.5], [R*0.86, -cheek*0.8], [R*0.7, -cheek], [R*0.4, -cheek*0.94], [-R*0.1, -cheek*0.4], [-R*0.2, 14]]) [-s*q[0], q[1]]]); }
for (s = [-1, 1]) piece("rivet", "bought", "#f0d58a") translate([s*(R*narrow + foam - 1), -R*0.08, brow + 13]) rotate([0, 90, 0]) scale([1, 1, 0.6]) sphere(d = 20);
piece("brush holder", "foam", "#a06f28") difference() { translate([0, 0, top]) rotate([0, 90, 0]) scale([0.92, 1, 1]) cylinder(r = R + 12, h = 22, center = true); shell(0); translate([-50, -R*2, top - R*2 + R*0.12]) cube([100, R*4, R*2]); }
piece("brush", "fleece", "#c1121f") difference() { translate([0, 0, top]) rotate([0, 90, 0]) linear_extrude(34, center = true) difference() { polygon([for (i = [0 : 95]) let(k = R + 12 + crest + (i%2 ? 3 : -3)) [k*0.95*cos(i*3.75), k*sin(i*3.75)]]); scale([0.92, 1]) circle(r = R + 12); } translate([-50, -R*3, top - R*3 + R*0.2]) cube([100, R*6, R*3]); }
