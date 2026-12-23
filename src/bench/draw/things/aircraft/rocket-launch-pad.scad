// Rocket launch pad
// also: model rocket launcher, rocket launcher stand, launch stand, launch controller
// A steel rod points a model rocket straight up and a plate keeps its flame off the grass. The box on the long wire only fires it when the key is turned and the red button is held.
place("outside");
rod = 900;        // how long the guide rod is
spread = 520;     // how far the feet are apart
plate = 170;      // how wide the steel plate is
rocket = 360;     // how long the rocket's tube is
across = 42;      // how wide the rocket is
box = 150;        // how wide the control box is
lean = 24;        // how far the box's top slopes, degrees
beam = 44; zt = 2*beam; r = across/2; ry = -r - 6; zr = zt + 62; by = -spread*0.98; bd = 96; bh = 46; bx = -spread*0.12;
for (a = [0, 90]) piece("foot beam", "wood", "#c79a63") rotate(a) difference() { translate([0, 0, beam/2]) cube([spread, beam, beam], center = true); translate([0, 0, a > 0 ? beam*0.75 : beam*0.25]) cube([beam, beam + 2, beam/2], center = true); }
piece("rod block", "wood", "#c79a63") translate([0, 0, beam*1.5]) cube([90, 90, beam], center = true);
piece("guide rod", "steel", "#c9ccd0") translate([0, 0, beam]) cylinder(d = 5, h = rod);
piece("flame plate", "steel", "#8d9298") translate([0, 0, zt + 24]) rotate([-20, 0, 0]) difference() { cube([plate, plate, 2], center = true); cylinder(d = 6, h = 12, center = true); }
piece("plate wedge", "wood", "#c08a50") translate([-30, 0, zt]) rotate([90, 0, 90]) linear_extrude(60) polygon([[-44, 0], [44, 0], [44, 23 - 44*tan(20) - 0.4], [-44, 23 + 44*tan(20) - 0.4]]);
piece("rest", "clay", "#a8552f") translate([0, 0, zt + 24]) difference() { translate([0, 0, 2]) cylinder(d = 20, h = 34); rotate([-20, 0, 0]) translate([0, 0, -49]) cube(100, center = true); cylinder(d = 6, h = 200, center = true); }
translate([0, ry, zr]) {
  piece("rocket tube", "bought", "#f7f5ef") difference() { cylinder(r = r, h = rocket); translate([0, 0, -1]) cylinder(r = r - 2, h = rocket + 2); }
  piece("nose cone", "printed plastic", "#e0342b") translate([0, 0, rocket]) { rotate_extrude() polygon(concat([[0, 0]], [for (i = [0 : 10]) [r*pow(1 - pow(i/10, 1.7), 0.75), across*2.2*i/10]])); translate([0, 0, -24]) cylinder(r = r - 2, h = 24); }
  for (a = [30, 150, 270]) rotate(a) piece("fin", "plywood", "#e0342b") translate([r, 0, 0]) rotate([90, 0, 0]) linear_extrude(3, center = true) polygon([[0, 4], [0, 86], [across*1.25, 26], [across*1.25, -14]]);
  piece("launch lug", "bought", "#c9ccd0") translate([0, -ry, rocket*0.3]) difference() { translate([0, -0.4, 0]) cylinder(d = 11.2, h = 60); translate([0, 0, -1]) cylinder(d = 5.6, h = 64); }
  piece("rocket engine", "bought", "#8a5a33") translate([0, 0, -8]) cylinder(d = 18, h = 70);
  piece("engine ring", "plywood", "#d8b27a") translate([0, 0, 8]) difference() { cylinder(r = r - 2, h = 6); translate([0, 0, -1]) cylinder(d = 18, h = 8); }
}
module side(o) polygon([[-bd/2 + o, o], [bd/2 - o, o], [bd/2 - o, bh + bd*tan(lean)*0.5 - o], [-bd/2 + o, bh - bd*tan(lean)*0.5 - o*0.6]]);
translate([bx, by, 0]) {
  piece("control box", "printed plastic", "#2f7fb5") rotate([90, 0, 90]) difference() { linear_extrude(box, center = true) side(0.001); linear_extrude(box - 6, center = true) side(3); translate([0, -5, 0]) cube([bd - 8, 20, box - 8], center = true); }
  piece("box bottom", "printed plastic", "#26282c") translate([0, 0, 1.5]) cube([box - 8.4, bd - 8.4, 3], center = true);
  piece("battery box", "bought", "#26282c") translate([box*0.2, 10, 12]) cube([62, 58, 16], center = true);
  translate([0, 0, bh]) rotate([lean, 0, 0]) { piece("arcade button", "bought", "#e0342b") translate([box*0.24, -4, -3]) { cylinder(d = 34, h = 6); cylinder(d = 26, h = 15); } piece("key switch", "bought", "#c9ccd0") translate([-box*0.24, -4, -3]) { cylinder(d = 22, h = 9); translate([0, 0, 18]) cube([4, 22, 20], center = true); } piece("LED", "bought", "#ffd23f") translate([0, 16, -3]) cylinder(d = 9, h = 9); }
  piece("wire", "bought", "#e0342b") for (p = [[[0, bd/2 - 2, 14], [12, bd/2 + 40, 4]], [[12, bd/2 + 40, 4], [bx*-1 + 34, -by - 90, 4]], [[bx*-1 + 34, -by - 90, 4], [bx*-1 + 5, -by + ry, zr - 4]]]) hull() for (q = p) translate(q) sphere(d = 5);
}
