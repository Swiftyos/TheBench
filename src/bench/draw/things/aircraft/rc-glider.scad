// RC glider
// also: radio controlled glider, sailplane, model glider, soaring plane, hand launched glider
// Long, thin wings let it float on rising air without a motor. You throw it off like a javelin and steer it with the flaps on its tail.
place("hand");
span = 1500;      // how wide the wings are, tip to tip
chord = 165;      // how deep the wings are, front to back
length = 900;     // how long it is, nose to tail
pod = 62;         // how wide the body is
rise = 14;        // how far the wing tips tilt up, degrees
tail = 340;       // how wide the tail wing is
tube = 12;        // how thick the tail boom is
zc = 60; ny = -length*0.3; ty = length*0.66; wy = -length*0.1; zw = zc + pod*0.72; mid = span*0.29; tip = span*0.21;
module foil(c) polygon([for (p = [[0, 0.02], [0.012, 0.045], [0.05, 0.07], [0.15, 0.095], [0.3, 0.105], [0.5, 0.09], [0.75, 0.05], [1, 0.012], [1, 0], [0.5, 0.012], [0.1, 0.002], [0.02, 0.006]]) p*c]);
piece("body", "printed plastic", "#f7f5ef") translate([0, 0, zc]) difference() {
  union() { hull() { translate([0, ny + pod/2, -3]) scale([0.8, 1.2, 0.8]) sphere(d = pod); translate([0, wy + chord*0.4, 0]) scale([1, 2.6, 1.15]) sphere(d = pod); } hull() { translate([0, wy + chord*0.4, 0]) scale([1, 2, 1]) sphere(d = pod); translate([0, wy + chord*1.7, pod*0.2]) sphere(d = tube + 8); } translate([0, wy + chord*0.5, pod*0.5]) cube([pod*0.5, chord*0.9, pod*0.44], center = true); }
  hull() { translate([0, ny + pod/2 + 6, -3]) scale([0.7, 1, 0.7]) sphere(d = pod); translate([0, wy + chord*0.4, 0]) scale([1, 2.6, 1.05]) sphere(d = pod - 8); }
  translate([0, ny + pod*1.75, pod*0.62]) scale([1, 2.4, 1]) sphere(d = pod*0.72);
}
piece("canopy", "clear plastic", "#2f6f9f") translate([0, ny + pod*1.75, zc]) intersection() { difference() { hull() { translate([0, -pod*1.25, -3]) scale([0.8, 1.2, 0.8]) sphere(d = pod); translate([0, length*0.2 + chord*0.4 - pod*1.75, 0]) scale([1, 2.6, 1.15]) sphere(d = pod); } hull() { translate([0, -pod*1.25 + 4, -3]) scale([0.72, 1.1, 0.72]) sphere(d = pod); translate([0, length*0.2 + chord*0.4 - pod*1.75, 0]) scale([0.94, 2.5, 1.06]) sphere(d = pod); } } translate([0, 0, pod*0.62]) scale([1, 2.4, 1]) sphere(d = pod*0.7); }
piece("tail boom", "aluminium", "#25282d") translate([0, wy + chord*1.45, zc + pod*0.2]) rotate([-90, 0, 0]) difference() { cylinder(d = tube, h = ty - wy - chord*1.45); translate([0, 0, -1]) cylinder(d = tube - 3, h = length*2); }
piece("wing middle", "foam", "#f7f5ef") translate([-mid, wy, zw]) rotate([90, 0, 90]) linear_extrude(2*mid) foil(chord);
for (s = [-1, 1]) mirror([s < 0 ? 1 : 0, 0, 0]) translate([mid, wy, zw]) rotate([0, -rise, 0]) piece("wing tip", "foam", "#ff5a36") difference() { hull() { rotate([90, 0, 90]) linear_extrude(1) foil(chord); translate([tip, chord*0.3, 0]) rotate([90, 0, 90]) linear_extrude(1) foil(chord*0.52); } rotate([0, rise, 0]) translate([-50, -50, -50]) cube([50, chord*2, 150]); }
translate([0, ty, zc + pod*0.2 + tube/2 - 1]) {
  piece("fin", "foam", "#f7f5ef") rotate([90, 0, 90]) linear_extrude(6, center = true) polygon([[-130, 0], [0, 0], [0, 150], [-70, 150]]);
  opens([0, 0, 0], [0, 0, 1], by = 25) piece("rudder", "foam", "#ff5a36") rotate([90, 0, 90]) linear_extrude(6, center = true) polygon([[1, -10], [52, 4], [44, 146], [1, 146]]);
  piece("tail wing", "foam", "#f7f5ef") translate([0, 0, 150]) linear_extrude(6) polygon([[-tail/2, -30], [-tail/2 + 14, -52], [-24, -84], [24, -84], [tail/2 - 14, -52], [tail/2, -30], [tail/2, 0], [-tail/2, 0]]);
  opens([0, 1, 153], [1, 0, 0], by = 25) piece("elevator", "foam", "#ff5a36") translate([0, 0, 150]) linear_extrude(6) polygon([[-tail/2, 1], [tail/2, 1], [tail/2 - 10, 34], [-tail/2 + 10, 34]]);
}
piece("battery pack", "bought", "#25282d") translate([0, ny + pod*0.95, zc - 8]) cube([pod*0.5, 50, 20], center = true);
piece("microcontroller board", "bought", "#1f7a55") translate([0, wy + chord*0.12, zc - 10]) cube([21, 51, 8], center = true);
for (s = [-1, 1]) { piece("servo", "bought", "#25282d") translate([s*8, wy + chord*0.62, zc - 6]) cube([12, 23, 24], center = true); piece("push rod", "steel", "#b9bdc2") hull() { translate([s*8, wy + chord*0.7, zc + 6]) sphere(d = 2); translate([s*(s > 0 ? 8 : 5), ty + (s > 0 ? 3 : 2), zc + pod*0.2 + tube/2 + (s > 0 ? 8 : 5)]) sphere(d = 2); } }
