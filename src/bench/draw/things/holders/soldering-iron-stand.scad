// Soldering iron stand
// also: soldering stand, soldering iron holder, iron rest, soldering station stand
// The hot iron rests inside a steel coil on a heavy base, and a tin holds a damp sponge to wipe the tip on.
place("desk");
width = 170;      // how wide the base is
depth = 110;      // how deep the base is
base = 27;        // how thick the base is
lean = 35;        // how far the coil leans up, degrees
coil = 110;       // how long the coil is
opening = 38;     // how wide the coil is
wire = 3;         // how thick the wire is
holds(1, "a hot iron", "steel coil");
cx = -width*0.22; py = depth*0.12; zc = base + 72; r = opening/2; loops = 9;
piece("base", "hardwood", "#8f5a30") linear_extrude(base) offset(10) square([width - 20, depth - 20], center = true);
for (x = [-1, 1], y = [-1, 1]) piece("rubber foot", "rubber", "#26282c") translate([x*(width/2 - 18), y*(depth/2 - 18), -3]) cylinder(d = 14, h = 3.2);
piece("steel post", "steel", "#8a9196") translate([cx, py, base]) rotate([90, 0, 90]) linear_extrude(30, center = true) polygon([[0, 0], [26, 0], [26, 2], [2, 2], [2, 60], [0, 60]]);
translate([cx, py, zc]) rotate([90 + lean, 0, 0]) {
  piece("steel ring", "steel", "#8a9196") difference() { cylinder(d = opening + 9, h = 14, center = true); cylinder(d = opening + 2*wire - 2, h = 20, center = true); }
  piece("steel coil", "steel", "#c3cbd0") translate([0, 0, -coil/2]) linear_extrude(coil, twist = -360*loops, slices = loops*20) polygon([for (k = [0 : 19]) let (q = r + wire/2 + wire/2*sin(k*18), b = 180*wire/(coil/loops)*cos(k*18)) [q*cos(b), q*sin(b)]]);
}
translate([cx, py, zc]) rotate([90 + lean, 0, 0]) translate([0, r - 12 - 0.2, 0]) {
  piece("iron tip", "bought", "#c9a27a") translate([0, 0, -coil*0.42]) mirror([0, 0, 0]) { cylinder(d1 = 1.5, d2 = 7, h = 24); translate([0, 0, 24]) cylinder(d = 7, h = 12); }
  piece("iron shaft", "bought", "#aeb7bc") translate([0, 0, -coil*0.42 + 36]) cylinder(d = 11, h = coil*0.92 - 36 + 6);
  piece("iron handle", "bought", "#2f7fb8") translate([0, 0, coil*0.5 + 6]) rotate_extrude() polygon([[0, 0], [15, 0], [17, 4], [11, 12], [10, 30], [13, 55], [13, 96], [9, 104], [4, 108], [0, 108]]);
}
piece("sponge tin", "steel", "#b8c1c6") translate([width*0.23, 0, base]) difference() { linear_extrude(16) offset(8) square([58, depth - 46], center = true); translate([0, 0, 1.5]) linear_extrude(20) offset(6.5) square([58, depth - 46], center = true); }
piece("sponge", "foam", "#f2c230") translate([width*0.23, 0, base + 1.5]) linear_extrude(17) offset(5) square([56, depth - 48], center = true);
