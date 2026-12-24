// Trellis
// also: garden trellis, fan trellis, climbing plant frame, plant support
// Thin laths spread out like a fan and tied together by cross bars. It stands off the wall on blocks so a climber can twine behind it.
place("wall");
height = 1800;    // how high it is
top_width = 1000; // how wide it is at the top
foot_width = 260; // how wide it is at the bottom
laths = 5;        // how many laths there are in the fan
bars = 4;         // how many cross bars there are
lath = 38;        // how wide the laths are
thick = 22;       // how thick the laths are
half = (laths - 1)/2; lean = atan((top_width - foot_width)/2/height);
function stem(t) = [sin(t*620)*(70 + 170*t) - 20, height*t];
for (i = [0 : laths - 1]) { k = (i - half)/max(0.5, half); a = atan(k*(top_width - foot_width)/2/height); piece("lath", "wood", "#f4f1e8") translate([k*foot_width/2, 0, 0]) rotate([0, a, 0]) translate([0, 0, height/2/cos(a)]) cube([lath, thick, height/cos(a) - 2*lath*sin(lean)], center = true); }
for (j = [0 : bars - 1]) { z = height*(0.12 + 0.76*j/(bars - 1 + 0.001)); piece("cross bar", "wood", "#f4f1e8") translate([0, -thick, z]) cube([foot_width + (top_width - foot_width)*z/height + 2*lath + 40, thick, lath], center = true); }
for (z = [0.12, 0.88]) piece("wall block", "wood", "#d9d3c4") translate([0, thick/2 + 23.5, height*z]) cube([lath, 47, lath*2], center = true);
piece("climbing plant", "bought", "#4f8a3c") translate([0, -1.5*thick, 0]) rotate([90, 0, 0]) linear_extrude(5) {
  for (t = [0 : 0.07 : 0.93]) hull() { translate(stem(t)) circle(d = 11, $fn = 6); translate(stem(t + 0.07)) circle(d = 10, $fn = 6); }
  for (i = [1 : 19]) translate(stem(i*0.049)) rotate(i % 2 == 0 ? 25 : 205) polygon([[-4, -5], [45, -34], [108, 0], [45, 34], [-4, 5]]);
}
for (i = [2 : 9]) piece("flower", "bought", "#8e5bc4") translate([stem(i*0.098)[0], -1.5*thick - 5, stem(i*0.098)[1]]) rotate([90, 0, 0]) linear_extrude(12) for (a = [0 : 72 : 288]) rotate(a) translate([19, 0]) circle(d = 32, $fn = 8);
