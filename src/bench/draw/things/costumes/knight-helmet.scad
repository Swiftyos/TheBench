// Knight's helmet
// also: medieval helmet, great helm, armour helmet, crusader helmet
// A light helmet to wear for a play: a round shell with a pointed visor that lifts on two pivots.
place("body");
head = 190;       // how long the head is, front to back
narrow = 0.86;    // how wide it is against its length, 1 is round
height = 280;     // how high it is
thick = 5;        // how thick the foam is
slit = 11;        // how high the slit for the eyes is
crest = 34;       // how high the comb on top is
R = head/2 + 22; eye = height*0.56; top = height - R*0.9;
module shell(o = 0) scale([narrow, 1, 1]) union() { cylinder(r = R + o, h = top); translate([0, 0, top]) scale([1, 1, 0.9]) sphere(r = R + o); }
piece("skull", "foam", "#a9adb3") difference() { shell(); translate([0, 0, -1]) shell(-thick); translate([-R*1.5, -R*1.5, -2]) cube([R*3, R*1.28, eye + 45]); translate([0, 0, -R*4 - 0.01]) cube(R*8, center = true); }
piece("neck guard", "foam", "#8f949b") difference() { scale([narrow, 1, 1]) cylinder(r1 = R + 16, r2 = R + thick, h = 60); translate([0, 0, -1]) scale([narrow, 1, 1]) cylinder(r = R, h = 62); translate([-R*1.5, -R*1.5, -2]) cube([R*3, R*1.28, 70]); }
piece("comb", "foam", "#8f949b") difference() { translate([0, 0, top]) rotate([90, 0, 90]) linear_extrude(8, center = true) difference() { scale([1, 0.9]) circle(r = R + crest); translate([-R*2, -R*4 + R*0.1]) square(R*4); } shell(); }
opens([0, 0, eye + 20], [1, 0, 0], by = -60) {
  piece("visor", "foam", "#bfc3c8") difference() {
    hull() { translate([0, -R*0.18, eye - 70]) scale([narrow, 1, 1]) cylinder(r = R + thick + 1, h = 110); translate([0, -R - 52, eye - 40]) sphere(r = 8); }
    shell(0.5); translate([0, 0, eye - 90]) scale([narrow, 1, 1]) cylinder(r = R + 0.5, h = 160);
    translate([-R*2, R*0.12, eye - 100]) cube([R*4, R*2, 200]);
    for (s = [-1, 1]) translate([s*R*0.46, -R, eye]) cube([R*0.62, R*1.4, slit], center = true);
    for (s = [-1, 1], i = [0 : 2], j = [0 : 2]) translate([s*(16 + 15*i), -R - 20, eye - 28 - 13*j]) rotate([90, 0, 0]) cylinder(d = 7, h = R, center = true);
  }
  for (s = [-1, 1]) piece("pivot", "brass", "#c9a227") translate([s*(R*narrow + thick), 0, eye + 20]) rotate([0, 90, 0]) cylinder(d = 24, h = 7, center = true);
}
