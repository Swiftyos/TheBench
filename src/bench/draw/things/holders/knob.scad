// Knob
// also: control knob, volume knob, dial, dial knob, radio knob, potentiometer knob
// A printed knob with grips round its edge and a line that points at the numbers. The shaft has one flat side, so the knob can't slip on it.
place("desk");
width = 46;       // how wide the knob is
height = 24;      // how high the knob is
shaft = 6;        // how thick the shaft is
grips = 18;       // how many grips there are
numbers = 10;     // how many numbers there are after the nought
b = 6; r = width/2; side = width + 56; rt = (r - 2.5)*0.9; top = b + height; now = 7; $fn = 60;
piece("dial", "plywood", "#f1e3c2") difference() {
  linear_extrude(b) offset(12) square(side - 24, center = true);
  translate([0, 0, -1]) cylinder(d = shaft + 0.8, h = b + 2);
  for (i = [0 : numbers]) { a = 225 - i*270/numbers; rotate(a) translate([r + 4, -0.8, b - 1]) cube([7, 1.6, 2]); translate([(r + 18)*cos(a), (r + 18)*sin(a), b - 1]) linear_extrude(2) text(str(i), size = 9, halign = "center", valign = "center"); }
}
turns([0, 0, 0], [0, 0, 1]) rotate(225 - min(now, numbers)*270/numbers) {
  piece("knob", "printed plastic", "#2f6f8c") translate([0, 0, b + 0.4]) {
    cylinder(r1 = r, r2 = r - 0.8, h = 3.6);
    translate([0, 0, 3.5]) linear_extrude(height - 6.5, scale = 0.9) difference() { circle(r = r - 2.5); for (i = [0 : grips - 1]) rotate((i + 0.5)*360/grips) translate([r - 1.7, 0]) circle(r = min(2.6, r*1.6/grips), $fn = 16); }
    translate([0, 0, height - 3.1]) cylinder(r1 = rt - 1.6, r2 = rt - 3.6, h = 2.7);
  }
  piece("pointer", "printed plastic", "#ffd84d") rotate([90, 0, 0]) linear_extrude(2.6, center = true) polygon([[5, top + 0.8], [rt - 2.4, top + 0.8], [rt + 0.6, top - 2.4], [r - 1.5, b + 4.2], [r + 0.8, b + 3.4], [r + 0.8, b + 0.6], [r - 6, b + 0.6], [rt - 5, top - 3], [5, top - 3]]);
  piece("shaft", "bought", "#c3cbd0") difference() { cylinder(d = shaft, h = b + height*0.72); translate([shaft*0.3, -shaft, b + 2]) cube([shaft, 2*shaft, height]); }
}
