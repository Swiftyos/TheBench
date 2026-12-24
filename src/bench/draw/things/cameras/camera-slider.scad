// Camera slider
// also: motorised slider, dolly, camera dolly, slider rail, motion control slider
// The camera rides on two smooth tubes. A motor at the end pulls it slowly along with a belt, so the film glides past without a shake.
place("desk");
length = 620;     // how long the slider is
gauge = 80;       // how far apart the tubes are
tube = 20;        // how thick the tubes are
plate = 120;      // how wide the moving plate is
end = 18;         // how thick the end blocks are
L = max(length, plate + 200); d = max(gauge, 62) + tube + 34; gy = max(gauge, 62)/2; zr = 52; zt = zr + tube/2; xe = L/2 - end/2; top = zr + 25;
for (s = [-1, 1]) { piece("end block", "wood", "#c99a62") difference() { translate([s*xe, 0, 44]) cube([end, d, 64], center = true); translate([s*xe, 0, zr]) cube([60, 14, 26], center = true); for (y = [-gy, gy]) translate([s*xe, y, zr]) rotate([0, 90, 0]) cylinder(d = tube, h = 60, center = true); }
  for (y = [-1, 1]) piece("foot", "rubber", "#26282c") translate([s*xe, y*(d/2 - 14), 0]) cylinder(d = 18, h = 12);
  piece("tube", "aluminium", "#d5dadd") translate([0, s*gy, zr]) rotate([0, 90, 0]) difference() { cylinder(d = tube, h = L, center = true); cylinder(d = tube - 3, h = L + 2, center = true); } }
piece("motor", "bought", "#33373d") translate([L/2 + 21, 28, zr]) { cube([42, 40, 42], center = true); translate([0, -20, 0]) rotate([90, 0, 0]) cylinder(d = 5, h = 14); }
piece("pulley wheel", "bought", "#c3c8cc") translate([L/2 + 21, 0, zr]) rotate([90, 0, 0]) cylinder(d = 16, h = 8, center = true);
piece("pulley holder", "bought", "#33373d") translate([-L/2 - 15, 0, zr]) difference() { cube([30, 26, 34], center = true); cube([40, 12, 40], center = true); }
piece("idler wheel", "bought", "#c3c8cc") translate([-L/2 - 18, 0, zr]) rotate([90, 0, 0]) { cylinder(d = 16, h = 8, center = true); cylinder(d = 5, h = 26, center = true); }
piece("belt", "rubber", "#17181b") translate([0, 0, zr]) rotate([90, 0, 0]) linear_extrude(6, center = true) difference() { hull() { translate([L/2 + 21, 0]) circle(d = 20); translate([-L/2 - 18, 0]) circle(d = 20); } hull() { translate([L/2 + 21, 0]) circle(d = 16.2); translate([-L/2 - 18, 0]) circle(d = 16.2); } }
slides([1, 0, 0], by = L/2 - plate/2 - end - 8) translate([-L*0.1, 0, 0]) {
  for (x = [-1, 1], y = [-gy, gy]) piece("bearing", "bought", "#ff7a3d") translate([x*(plate/2 - 18), y, zr]) difference() { translate([0, 0, 3]) cube([34, 36, 44], center = true); rotate([0, 90, 0]) cylinder(d = tube + 0.6, h = 60, center = true); }
  piece("moving plate", "plywood", "#2b3a55") translate([0, 0, top + 6]) cube([plate, 2*gy + 36, 12], center = true);
  piece("belt clamp", "printed plastic", "#ff7a3d") translate([0, 0, (zr + 10 + top)/2]) cube([26, 20, top - zr - 10], center = true);
  piece("ball head", "bought", "#26282c") translate([0, 0, top + 12]) { cylinder(d = 46, h = 10); translate([0, 0, 24]) sphere(d = 34); translate([0, 0, 34]) cylinder(d = 42, h = 12); translate([0, 20, 24]) rotate([-90, 0, 0]) cylinder(d = 14, h = 18); translate([0, 14, 24]) rotate([-90, 0, 0]) cylinder(d = 8, h = 8); }
  translate([0, 0, top + 58]) { piece("camera", "bought", "#3a3f47") { translate([0, 0, 37]) cube([124, 46, 74], center = true); translate([-6, 0, 74]) hull() { cube([44, 40, 2], center = true); translate([0, 0, 18]) cube([26, 30, 2], center = true); } translate([-46, -10, 74]) cylinder(d = 15, h = 7); translate([46, 0, 74]) cylinder(d = 20, h = 8); }
    piece("lens", "bought", "#1b1d21") translate([-6, -23, 37]) rotate([90, 0, 0]) difference() { union() { cylinder(d = 62, h = 24, $fn = 40); cylinder(d = 56, h = 62, $fn = 40); } translate([0, 0, 50]) cylinder(d1 = 34, d2 = 50, h = 13); }
    piece("lens glass", "bought", "#6a8fd0") translate([-6, -73, 37]) rotate([90, 0, 0]) scale([1, 1, 0.35]) sphere(d = 33); } }
translate([L/2 + 42, 0, 0]) { piece("control box", "printed plastic", "#f1ece0") difference() { translate([0, -46, 12]) cube([48, 94, 72]); translate([-1, -43.6, 14.4]) cube([46.6, 89.2, 67.2]); }
  piece("knob", "bought", "#ff7a3d") translate([26, -46, 62]) rotate([90, 0, 0]) { cylinder(d = 24, h = 14); translate([0, 0, -3]) cylinder(d = 7, h = 4); translate([0, 0, -11.4]) cylinder(d = 17, h = 9); }
  piece("button", "bought", "#e4372e") translate([26, -46, 32]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 13, h = 12); cylinder(d = 17, h = 1.4); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([22, 22, 18.4]) cube([21, 46, 8], center = true); piece("motor driver", "bought", "#b5302b") translate([24, 8, 78]) cube([26, 24, 7], center = true); piece("USB socket", "bought", "#8a8d90") translate([24, 45, 34]) cube([9, 8, 6], center = true); }
