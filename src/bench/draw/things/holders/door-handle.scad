// Door handle
// also: lever handle, door lever, handle for a door, lever, door latch handle
// A wooden lever on a steel plate with a keyhole. Press it down and it turns the bar that draws the latch back.
place("wall");
plate = 220;      // how high the plate is
width = 50;       // how wide the plate is
lever = 130;      // how long the lever is
grip = 24;        // how thick the lever is
out = 55;         // how deep the handle is
holds(10, "a hand pressing down", "lever");
t = 3; zh = plate*0.64; dk = "#33383d"; n = 9;
function at(i) = [i*lever/n, -out - 5*sin(i*180/n), zh + 5*sin(i*300/n) - i*0.7];
piece("plate", "steel", dk) rotate([90, 0, 0]) linear_extrude(t) difference() {
  translate([0, plate/2]) offset(15) square([width - 30, plate - 30], center = true);
  translate([0, plate*0.36]) { circle(d = 11); polygon([[-2.6, 0], [2.6, 0], [4.4, -19], [-4.4, -19]]); }
  for (z = [13, plate - 13]) translate([0, z]) circle(d = 5);
}
for (z = [13, plate - 13]) piece("dome screw", "bought", "#c9a227") translate([0, -t, z]) rotate([90, 0, 0]) difference() { scale([1, 1, 0.45]) intersection() { sphere(d = 10); cylinder(d = 12, h = 12); } translate([0, 0, 2.4]) cube([12, 1.4, 2], center = true); }
piece("rose", "bought", "#c9a227") translate([0, -t, zh]) rotate([90, 0, 0]) rotate_extrude() polygon([[0, 0], [21, 0], [21, 2], [18, 6], [13, 8], [0, 8]]);
opens([0, 0, zh], [0, 1, 0], by = 40) {
  piece("neck", "bought", "#c9a227") translate([0, -t - 8, zh]) rotate([90, 0, 0]) cylinder(d = 16, h = out - t - 8 - 4);
  piece("lever", "hardwood", "#a9713b") for (i = [0 : n - 1]) hull() { translate(at(i)) scale([1, 0.86, 1]) sphere(d = grip*(1 - 0.22*sin(i*180/n)), $fn = 28); translate(at(i + 1)) scale([1, 0.86, 1]) sphere(d = grip*(1 - 0.22*sin((i + 1)*180/n)), $fn = 28); }
}
