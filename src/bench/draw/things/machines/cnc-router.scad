// CNC router
// also: CNC machine, CNC mill, desktop CNC, wood router table, CNC carver
// A router on a bridge carves shapes out of wood by itself. Three motors turn long screws that move it forwards, sideways and down.
place("desk");
width = 560;      // how wide it is
depth = 600;      // how long the bed is
bridge = 300;     // how high the bridge is
router = 76;      // how wide the router is
stock = 27;       // how thick the wood being carved is
side = 18;        // how thick the bridge's sides are
b = 40; zb = 58; sx = width/2 - side/2; zr = 34; by = 30; rx = -40; dark = "#26282c"; red = "#d5382c";
for (s = [-1, 1]) { piece("base beam", "aluminium", "#b9bdc2") translate([s*(width/2 - 90), 0, b/2]) rotate([90, 0, 0]) linear_extrude(depth, center = true) difference() { square(b, center = true); square(b - 4, center = true); }
  piece("rail", "steel", "#c9ccd0") translate([s*(width/2 - side - 24), 0, zr]) rotate([90, 0, 0]) cylinder(d = 16, h = depth + 36, center = true); }
for (s = [-1, 1]) piece("end plate", "plywood", dark) translate([0, s*(depth/2 + 9), 34]) cube([width - 2*side - 8, 18, 68], center = true);
for (i = [-3 : 3]) piece("bed board", "wood", "#e2c08d") translate([i*(width - 160)/7, 0, b + 9]) cube([(width - 160)/7 - 6, depth, 18], center = true);
piece("wood being carved", "hardwood", "#b5793f") translate([0, -20, zb]) difference() { translate([0, 0, stock/2]) cube([width*0.46, depth*0.56, stock], center = true); translate([0, 0, stock - 8]) linear_extrude(9) for (k = [0 : 5]) rotate(k*60) translate([width*0.09, 0]) scale([1, 0.5]) circle(d = width*0.13); translate([0, 0, stock - 5]) linear_extrude(6) difference() { circle(r = width*0.2); circle(r = width*0.18); } }
for (s = [-1, 1]) piece("wood clamp", "bought", red) translate([s*(width*0.23 + 9), -20 - depth*0.18, zb]) { translate([0, 0, (stock + 8)/2]) cube([18, 26, stock + 8], center = true); translate([-s*12, 0, stock + 4]) cube([40, 20, 8], center = true); }
piece("long screw", "bought", "#c9ccd0") translate([0, 0, 22]) rotate([90, 0, 0]) cylinder(d = 10, h = depth + 36, center = true);
piece("stepper motor", "bought", dark) translate([0, depth/2 + 38, 22]) cube([42, 40, 42], center = true);
slides([0, 1, 0], by = 120) translate([0, by, 0]) {
  for (s = [-1, 1]) piece("bridge side", "plywood", red) translate([s*sx, 0, 0]) rotate([90, 0, 90]) linear_extrude(side, center = true) polygon([[-60, 6], [60, 6], [60, 64], [92, 150], [92, bridge], [10, bridge], [10, 160], [-60, 64]]);
  for (s = [-1, 1]) piece("slide bearing", "bought", "#8d9298") translate([s*(width/2 - side - 17), 0, zr]) difference() { cube([34, 70, 34], center = true); translate([-s*7, 0, 0]) rotate([90, 0, 0]) cylinder(d = 16.6, h = 99, center = true); }
  piece("bridge back", "plywood", dark) translate([0, 80, bridge - 70]) cube([width - 2*side, 18, 130], center = true);
  for (z = [-24, -116]) piece("bridge rail", "steel", "#c9ccd0") translate([0, 40, bridge + z]) rotate([0, 90, 0]) cylinder(d = 16, h = width - 6, center = true);
  piece("side screw", "bought", "#c9ccd0") translate([0, 40, bridge - 70]) rotate([0, 90, 0]) cylinder(d = 10, h = width, center = true);
  piece("stepper motor", "bought", dark) translate([width/2 + 20, 40, bridge - 70]) cube([40, 42, 42], center = true);
  slides([1, 0, 0], by = 110) translate([rx, 0, bridge - 70]) {
    piece("carriage", "plywood", "#e2c08d") translate([0, 14, 0]) cube([130, 18, 150], center = true);
    for (z = [-46, 46]) piece("slide bearing", "bought", "#8d9298") translate([0, 40, z]) difference() { cube([90, 34, 34], center = true); rotate([0, 90, 0]) cylinder(d = 16.6, h = 99, center = true); }
    piece("top plate", "plywood", "#e2c08d") translate([0, -22, 81]) cube([130, 90, 12], center = true);
    piece("stepper motor", "bought", dark) translate([0, -40, 107]) cube([42, 42, 40], center = true);
    slides([0, 0, 1], by = 24) translate([0, -36 - router/2, zb + stock + 145 - bridge]) {
      piece("router holder", "aluminium", "#b9bdc2") for (z = [-6, 50]) translate([0, 0, z]) linear_extrude(18) difference() { union() { circle(d = router + 20); translate([0, router/2 + 20]) square([100, 42], center = true); } circle(d = router); }
      piece("router", "bought", "#ffb21f") { translate([0, 0, -40]) cylinder(d = router, h = 118); translate([0, 0, 78]) cylinder(d1 = router, d2 = router*0.7, h = 14); translate([0, 0, -56]) cylinder(d1 = 26, d2 = 44, h = 16); }
      piece("cutter", "steel", "#c9ccd0") translate([0, 0, -76]) cylinder(d = 6, h = 24);
    }
  }
}
piece("control box", "bought", dark) translate([width*0.3, depth/2 + 52, 34]) cube([120, 68, 68], center = true);
piece("arcade button", "bought", red) translate([width*0.3, depth/2 + 52, 68]) cylinder(d = 32, h = 18);
