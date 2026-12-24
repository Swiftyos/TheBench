// Bubble machine
// also: bubble maker, bubble blower, automatic bubble blower, party bubble machine
// The wheel dips its rings in soapy water one after the other, and the fan behind blows a stream of bubbles out of the ring at the top.
place("outside");
width = 260;      // how wide it is
depth = 170;      // how deep it is
high = 270;       // how high it is
wheel = 190;      // how wide the wheel is
wands = 8;        // how many rings the wheel has
ring = 38;        // how wide the rings are
w = 9; purple = "#7a4fd0"; gold = "#ffc93c"; pink = "#ff6fae"; mint = "#5fd0b8"; dark = "#26282c"; steel = "#c9ccd0"; R = wheel/2 - ring/2; zc = 34 + wheel/2; yf = -depth/2; zt = zc + R; tw = wheel + 24;
for (s = [-1, 1]) piece("side", "plywood", purple) translate([s*(width - w)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(w, center = true) offset(w) translate([yf + w, w]) square([depth - 2*w, high - 2*w]);
piece("front", "plywood", purple) translate([0, yf + w/2, high/2]) rotate([90, 0, 0]) linear_extrude(w, center = true) difference() { square([width - 2*w, high - 2*w], center = true); translate([0, zt - high/2]) circle(d = 76); }
piece("back", "plywood", purple) translate([0, depth/2 - w/2, high/2]) rotate([90, 0, 0]) linear_extrude(w, center = true) difference() { square([width - 2*w, high - 2*w], center = true); for (a = [0 : 45 : 135]) translate([0, zt - high/2]) rotate(a) square([60, 6], center = true); }
piece("top", "plywood", mint) translate([0, 0, high - w*1.5]) cube([width - 2*w, depth - 2*w, w], center = true);
piece("floor", "plywood", purple) translate([0, 0, w*1.5]) cube([width - 2*w, depth - 2*w, w], center = true);
piece("handle", "bought", gold) translate([0, 0, high - w]) rotate([90, 0, 0]) linear_extrude(18, center = true) difference() { translate([-60, 0]) square([120, 34]); translate([-46, -1]) square([92, 23]); }
piece("fan", "bought", dark) translate([0, yf + w, zt]) rotate([-90, 0, 0]) linear_extrude(25) { difference() { square(92, center = true); circle(d = 84); } circle(d = 30); for (a = [0 : 51.5 : 320]) rotate(a) translate([28, 0]) rotate(24) square([32, 9], center = true); }
piece("tray", "printed plastic", gold) translate([0, yf, 0]) difference() { translate([-tw/2, -64, 0]) cube([tw, 64, 58]); translate([-tw/2 + 3, -61, 3]) cube([tw - 6, 58, 60]); }
piece("soapy water", "clear plastic", "#bfe9ff") translate([-tw/2 + 3, yf - 61, 3]) cube([tw - 6, 58, 40]);
turns([0, 0, zc], [0, 1, 0]) translate([0, yf - 32, zc]) rotate([90, 0, 0]) {
  piece("bubble wheel", "printed plastic", pink) linear_extrude(6, center = true) difference() { union() { circle(d = 46); for (i = [0 : wands - 1]) rotate(90 + i*360/wands) { translate([0, -5]) square([R - ring/2 + 2, 10]); translate([R, 0]) circle(d = ring); } } for (i = [0 : wands - 1]) rotate(90 + i*360/wands) translate([R, 0]) circle(d = ring - 8); }
  piece("wheel cap", "bought", gold) translate([0, 0, 3]) cylinder(d = 26, h = 8);
  for (i = [0 : 2]) piece("soap bubble", "clear plastic", ["#bfe9ff", "#ffd0ea", "#d8ffe6"][i]) rotate(90 + (i - 1)*360/wands) translate([R, 0, 3 + ring*[0.42, 0.62, 0.42][i]]) sphere(d = ring*[1.04, 1.34, 1.04][i]);
}
piece("gear motor", "bought", steel) translate([0, yf + w, zc]) rotate([-90, 0, 0]) { translate([0, -14, 13]) cube([22, 64, 26], center = true); translate([0, 0, -w - 26]) cylinder(d = 6, h = w + 27); }
for (s = [-1, 1]) { piece("LED light", "bought", "#fff2a0") translate([s*width*0.34, yf, high - 50]) rotate([90, 0, 0]) cylinder(d = 26, h = 8); piece("foot", "rubber", dark) translate([s*(width - w)/2, 0, -8]) cylinder(d = 24, h = 8); }
piece("switch", "bought", "#35c46a") translate([width/2 + 3, 0, high*0.6]) cube([6, 18, 30], center = true);
piece("battery pack", "bought", dark) translate([0, depth*0.16, 2*w + 32]) cube([110, 60, 64], center = true);
