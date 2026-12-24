// Keyboard
// also: computer keyboard, mechanical keyboard, typing keyboard, custom keyboard
// Each key presses its own little switch, and the board underneath tells the computer which one. The plate the switches clip into keeps them in line.
place("desk");
pitch = 19;       // how far apart the keys are
front = 17;       // how high the front is
tilt = 6;         // how far it slopes, degrees
wall = 3;         // how thick the walls are
corner = 9;       // how round the corners are
feet = 3;         // how thick the rubber feet are
keys = [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2], [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5], [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25], [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75], [1.5, 1.25, 1.25, 6, 1.25, 1.25, 1.25, 1.25]];
function start(r, i) = i == 0 ? 0 : start(r, i - 1) + r[i - 1];
rows = len(keys); u = start(keys[0], len(keys[0])); w = u*pitch + 14; d = rows*pitch + 14; h = max(front, 16);
module plan(o) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - corner), y*(d/2 - corner)]) circle(r = corner + o, $fn = 32);
module under(o) translate([0, -d/2, h - o]) rotate([tilt, 0, 0]) translate([-w, -d, -400]) cube([2*w, 3*d, 400]);
module on(x, y) translate([0, -d/2, h]) rotate([tilt, 0, 0]) translate([x, y/cos(tilt), 0]) children();
translate([0, 0, feet]) {
  piece("case", "printed plastic", "#2b3a55") difference() { intersection() { linear_extrude(h + d) plan(0); under(0); } difference() { translate([0, 0, wall]) linear_extrude(h + d) plan(-wall); } }
  piece("switch plate", "aluminium", "#c3c8cc") difference() { intersection() { linear_extrude(h + d) plan(-wall); under(2); } under(3.5); for (r = [0 : rows - 1], i = [0 : len(keys[r]) - 1]) on((start(keys[r], i) + keys[r][i]/2 - u/2)*pitch, 7 + (rows - r - 0.5)*pitch) cube([14, 14, 30], center = true); }
  for (r = [0 : rows - 1], i = [0 : len(keys[r]) - 1]) let(k = keys[r][i], c = r == 0 && i == 0 ? "#ff5a3d" : r == 1 && i == len(keys[r]) - 1 ? "#58b0a6" : r == 2 && i == len(keys[r]) - 1 ? "#ff9a3d" : k > 1 && k < 5 ? "#9fb0c8" : "#f5f2ea") on((start(keys[r], i) + k/2 - u/2)*pitch, 7 + (rows - r - 0.5)*pitch) {
    piece("key switch", "bought", "#26282c") translate([0, 0, -3]) cube([14, 14, 10], center = true);
    piece("keycap", "printed plastic", c) hull() { translate([0, 0, 2.5]) cube([k*pitch - 1, pitch - 1, 1], center = true); translate([0, 0.6, 9.6]) cube([k*pitch - 6, pitch - 6, 0.6], center = true); } }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-w*0.3, d/2 - wall - 12, wall + 2]) cube([51, 21, 4], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([-w*0.3, d/2 - 4, wall + 6]) cube([9, 9, 4], center = true);
}
for (x = [-1, 1], y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([x*(w/2 - 20), y*(d/2 - 14), 0]) cylinder(d = 14, h = feet);
