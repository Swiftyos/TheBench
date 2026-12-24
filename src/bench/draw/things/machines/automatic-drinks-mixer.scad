// Automatic drinks mixer
// also: cocktail machine, drink dispenser, robot bartender, drink mixing machine, soda machine
// Put a glass on the tray and choose a drink. Small pumps draw the right amount from each bottle, one after the other, and the tray lights up when it's ready.
place("desk");
width = 420;      // how wide it is
depth = 300;      // how deep it is
high = 330;       // how high the bottle shelf is
bottles = 5;      // how many bottles there are
bottle = 68;      // how wide the bottles are
glass = 72;       // how wide the glass is
low = 70;         // how high the base is
w = 12; oak = "#b9773f"; dark = "#26282c"; steel = "#c9ccd0"; col = ["#e8262a", "#ffb52e", "#3fae5a", "#2f7fe0", "#b04ad0", "#ff7fb0", "#f7f5ef"]; step = (width - 40)/bottles; yb = depth/2; yn = -depth*0.16; sd = 130; hw = 170; zp = high - 62;
for (s = [-1, 1]) piece("side", "plywood", oak) translate([s*(width - w)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(w, center = true) polygon([[-yb, 0], [yb, 0], [yb, high], [yb - sd, high], [yb - sd, low], [-yb, low]]);
piece("base front", "plywood", oak) translate([0, -yb + w/2, low/2]) cube([width - 2*w, w, low], center = true);
piece("base top", "plywood", dark) translate([0, -sd/2, low - w/2]) translate([0, w/2, 0]) cube([width - 2*w, depth - sd - w, w], center = true);
piece("pump panel", "plywood", "#f4efe2") translate([0, yb - sd + w/2, (low + high)/2 - w/2]) cube([width - 2*w, w, high - low - w], center = true);
piece("bottle shelf", "plywood", oak) translate([0, yb - sd/2, high - w/2]) cube([width - 2*w, sd, w], center = true);
piece("floor", "plywood", dark) translate([0, w/2, w/2]) cube([width - 2*w, depth - w, w], center = true);
piece("shelf rail", "wood", dark) translate([0, yb - sd + 9, high + 26]) cube([width, 18, 34], center = true);
for (s = [-1, 1]) piece("rail block", "wood", dark) translate([s*(width/2 - 9), yb - sd + 9, high + 4.5]) cube([18, 18, 9], center = true);
for (i = [0 : bottles - 1]) translate([(i - (bottles - 1)/2)*step, 0, 0]) { b = min(bottle, step - 8);
  translate([0, yb - sd/2 + 14, high]) { piece("bottle", "bought", col[i % 7]) rotate_extrude() polygon([[0, 0], [b/2 - 4, 0], [b/2, 5], [b/2, 120], [b*0.4, 146], [14, 168], [14, 204], [0, 204]]); piece("label", "paper", "#fbf7ea") translate([0, 0, 40]) linear_extrude(56) difference() { circle(d = b + 1.4); circle(d = b); } piece("bottle cap", "bought", dark) translate([0, 0, 204]) cylinder(d = 32, h = 14); }
  piece("pump", "bought", steel) translate([0, yb - sd - 12, zp]) { cube([36, 24, 45], center = true); translate([0, -12, 0]) rotate([90, 0, 0]) cylinder(d = 30, h = 10); }
  piece("tube", "bought", col[i % 7]) { translate([0, yb - sd - 16, zp + 22]) { cylinder(d = 7, h = 40, $fn = 10); } for (k = [0 : 5]) hull() for (t = [k/6, (k + 1)/6]) translate([-(i - (bottles - 1)/2)*(step - 11)*t, yb - sd - 16 + (yn + 6 - yb + sd + 16)*t, zp - 22 - 26*sin(t*180) - (zp - 22 - high*0.62 - 30)*t]) sphere(d = 7, $fn = 10); }
}
piece("tap head", "printed plastic", dark) translate([-hw/2, yn - 34, high*0.62]) difference() { cube([hw, yb - sd - yn + 34, 30]); translate([hw/2 - 34, 24, -1]) cube([68, 26, 40]); }
piece("display", "bought", "#10161c") translate([0, yn - 37, high*0.62 + 15]) cube([80, 6, 26], center = true);
piece("words", "paper", "#6fe3ff") translate([0, yn - 40, high*0.62 + 9]) rotate([90, 0, 0]) linear_extrude(0.6) text("ENJOY!", size = 12, halign = "center");
piece("nozzle", "bought", steel) translate([0, yn + 4, high*0.62 - 20]) { cylinder(d1 = 16, d2 = 62, h = 26); translate([0, 0, 26]) cylinder(d = 64, h = 14); }
piece("LED ring", "bought", "#7fe9ff") translate([0, yn, low]) difference() { cylinder(d = glass + 50, h = 8); translate([0, 0, -1]) cylinder(d = glass + 34, h = 20); }
piece("glass", "bought", "#dff3f8") translate([0, yn, low]) difference() { cylinder(d1 = glass*0.78, d2 = glass, h = 98); translate([0, 0, 4]) cylinder(d1 = glass*0.78 - 6, d2 = glass - 5, h = 98); }
piece("drink", "bought", "#ff8a2e") translate([0, yn, low + 4]) cylinder(d1 = glass*0.78 - 6.2, d2 = glass - 12, h = 66);
for (i = [0 : 2]) piece("arcade button", "bought", col[i]) translate([(i - 1)*46 + width*0.24, -yb, low*0.5]) rotate([90, 0, 0]) cylinder(d = 28, h = 9);
piece("knob", "bought", steel) translate([-width*0.3, -yb, low*0.5]) rotate([90, 0, 0]) cylinder(d = 34, h = 18);
piece("microcontroller board", "bought", "#1f7a55") translate([-60, yb - 50, w + 7]) cube([70, 54, 14], center = true);
piece("power socket", "bought", dark) translate([width*0.3, yb, w + 8]) cube([20, 14, 16], center = true);
