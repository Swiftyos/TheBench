// Lantern
// also: candle lantern, garden lantern, metal lantern, storm lantern
// A metal cage with four glass sides that keeps the wind off a candle. The front is a door, and slots in the roof let the warm air out.
place("desk");
width = 160;      // how wide it is
height = 220;     // how high the glass is
post = 12;        // how thick the corner posts are
roof = 80;        // how high the roof is
candle = 60;      // how wide the candle is
glass = 3;        // how thick the glass is
b = 14; in = width - 2*post; top = b + height; wax = height*0.34; sheet = 2;
module pyramid(w1, w2, h) rotate(45) cylinder(d1 = w1*sqrt(2), d2 = w2*sqrt(2), h = h, $fn = 4);
piece("base", "steel", "#2f3337") difference() { translate([0, 0, b/2]) cube([width + 16, width + 16, b], center = true); translate([0, 0, b/2 - sheet]) cube([width + 12, width + 12, b], center = true); }
for (x = [-1, 1], y = [-1, 1]) piece("post", "steel", "#2f3337") translate([x*(width - post)/2, y*(width - post)/2, b + height/2 + 2]) difference() { cube([post, post, height + 4], center = true); cube([post - 2*sheet, post - 2*sheet, height + 6], center = true); }
for (a = [90, 180, 270]) piece("pane", "glass", "#cfe6ea") rotate(a) translate([0, -width/2 + post/2, b + height/2 - 2]) cube([in, glass, height - 4], center = true);
opens([-in/2 + 1, -width/2 + 4, b], [0, 0, 1], by = -100) {
  piece("door", "steel", "#2f3337") translate([0, -width/2 + 4, b + height/2]) difference() { cube([in - 1, 8, height - 3], center = true); cube([in - 22, 10, height - 24], center = true); }
  piece("door pane", "glass", "#cfe6ea") translate([0, -width/2 + 8 + glass/2, b + height/2]) cube([in - 10, glass, height - 12], center = true);
  piece("brass knob", "bought", "#d9a62e") translate([in/2 - 7, -width/2, b + height/2]) rotate([90, 0, 0]) { cylinder(d = 6, h = 6); translate([0, 0, 10]) sphere(d = 12); }
}
piece("roof", "steel", "#2f3337") translate([0, 0, top]) difference() {
  union() { translate([0, 0, 4]) cube([width + 24, width + 24, 8], center = true); translate([0, 0, 8]) pyramid(width + 8, 50, roof); }
  translate([0, 0, 8 - sheet]) pyramid(width + 8 - 2.6*sheet, 50 - 2.6*sheet, roof); translate([0, 0, 2]) cube([in, in, 14], center = true); translate([0, 0, 2 - sheet]) cube([width + 20, width + 20, 8], center = true);
  for (a = [0 : 90 : 270], i = [-1 : 1]) rotate(a) translate([i*24, -width*0.36, roof*0.5]) cube([10, width*0.3, 14], center = true);
}
piece("chimney", "steel", "#2f3337") translate([0, 0, top + 8 + roof]) { cube([54, 54, 4], center = true); cylinder(d = 26, h = 20); translate([0, 0, 20]) cylinder(d1 = 44, d2 = 14, h = 10); }
piece("carrying ring", "bought", "#d9a62e") translate([0, 0, top + 38 + roof + 33]) rotate([90, 0, 0]) rotate_extrude() translate([37, 0]) circle(d = 7);
piece("brass candle cup", "bought", "#d9a62e") translate([0, 0, b]) rotate_extrude() polygon([[0, 0], [candle/2 + 12, 0], [candle/2 + 14, 9], [candle/2 + 12, 9], [candle/2 + 10, 3], [0, 3]]);
piece("candle", "wax", "#f6ecd2") translate([0, 0, b + 3]) difference() { cylinder(d = candle, h = wax); translate([0, 0, wax + candle*0.35]) sphere(d = candle*0.86); }
piece("wick", "bought", "#26282c") translate([0, 0, b + 3 + wax - candle*0.09]) cylinder(d = 3, h = 14);
