// Conveyor belt
// also: mini conveyor, belt conveyor, factory belt, moving belt, assembly line model
// A motor turns the roller at one end, and the belt carries things along to the box. The sensor sees each one go by and counts it.
place("desk");
length = 620;     // how long it is
belt = 120;       // how wide the belt is
high = 130;       // how high the belt runs
roller = 40;      // how thick the rollers are
rail = 60;        // how high the side rails are
goods = 3;        // how many boxes ride on it
w = 9; bt = 3; r = roller/2; xr = length/2 - r - 14; zr = high - bt - r; yr = belt/2 + 4 + w/2; blue = "#2f7fc4"; dark = "#26282c"; gold = "#ffc93c"; hot = "#ff5a3c"; steel = "#c9ccd0"; pine = "#e2c08d"; zb = zr - rail*0.5; xs = xr*0.42;
module loop(o) hull() for (s = [-1, 1]) translate([s*xr, 0]) circle(r = r + o);
for (s = [-1, 1]) { piece("side rail", "plywood", blue) translate([0, s*yr, zr]) rotate([90, 0, 0]) linear_extrude(w, center = true) hull() for (k = [-1, 1]) translate([k*(length/2 - rail/2), 0]) circle(d = rail);
  for (k = [-1, 1]) piece("leg", "wood", pine) translate([k*xr*0.72 - 17, s*(yr + w/2 + 9) - 9, 0]) cube([34, 18, zr + rail*0.32]); }
for (k = [-1, 1]) piece("foot board", "wood", pine) translate([k*xr*0.72, 0, 9]) cube([34, 2*yr - w, 18], center = true);
piece("bed", "plywood", pine) translate([0, 0, zr + r - 3]) cube([2*xr - roller - 16, belt + 8, 6], center = true);
for (k = [-1, 1]) turns([k*xr, 0, zr], [0, 1, 0]) { piece("roller", "wood", "#c08a4e") translate([k*xr, 0, zr]) rotate([90, 0, 0]) cylinder(d = roller, h = belt, center = true); piece("axle", "steel", steel) translate([k*xr, 0, zr]) rotate([90, 0, 0]) cylinder(d = 8, h = belt + 26 + 2*w, center = true); }
piece("belt", "rubber", dark) translate([0, 0, zr]) rotate([90, 0, 0]) linear_extrude(belt - 6, center = true) difference() { loop(bt); loop(0); }
piece("gear motor", "bought", gold) translate([-xr, yr + w/2 + 13, zr]) { translate([-11, 0, 0]) cube([64, 26, 22], center = true); translate([-54, 0, 0]) rotate([0, 90, 0]) cylinder(d = 20, h = 12); }
for (s = [-1, 1]) piece("sensor post", "wood", hot) translate([xs, s*(yr + w/2 + 9), zr - 20]) translate([-17, -9, 0]) cube([34, 18, 140]);
piece("sensor beam", "wood", hot) translate([xs - 17, -yr - w/2 - 18, zr + 120]) cube([34, 2*yr + w + 36, 18]);
piece("distance sensor", "bought", blue) translate([xs, 0, zr + 112.5]) { cube([45, 20, 15], center = true); for (s = [-1, 1]) translate([s*13, 0, -14]) cylinder(d = 16, h = 8); }
piece("display", "bought", "#10161c") translate([xs, -yr - w/2 - 20, zr + 129]) rotate([90, 0, 0]) { cube([80, 36, 4], center = true); }
piece("count", "paper", "#6fe3ff") translate([xs, -yr - w/2 - 22, zr + 121]) rotate([90, 0, 0]) linear_extrude(0.6) text("12", size = 18, halign = "center");
for (i = [0 : goods - 1]) { x = -xr*0.86 + i*min(110, xr*1.6/goods); piece("little box", "cardboard", "#c99a62") translate([x, 0, high + 24]) difference() { cube([60, 60, 48], center = true); cube([54, 54, 42], center = true); } piece("tape", "paper", [hot, gold, blue][i % 3]) translate([x, 0, high + 24]) difference() { cube([14, 61, 49], center = true); cube([15, 60, 48], center = true); } }
piece("box board", "wood", pine) translate([xr*0.72 + 17, -47, 0]) cube([length/2 - 7 - xr*0.72, 94, 18]);
piece("catch box", "plywood", pine) translate([length/2 + 70, 0, 0]) difference() { translate([-60, -belt*0.55, 0]) cube([120, belt*1.1, 76]); translate([-54, -belt*0.55 + 6, 6]) cube([108, belt*1.1 - 12, 90]); }
piece("microcontroller board", "bought", "#1f7a55") translate([xr*0.3, 0, zb]) translate([0, yr - w/2 - 7, 10]) cube([70, 14, 54], center = true);
piece("switch box", "printed plastic", dark) translate([-xr*0.25, -yr - w/2 - 14, zr]) cube([90, 28, 44], center = true);
piece("arcade button", "bought", "#35c46a") translate([-xr*0.25 - 20, -yr - w/2 - 28, zr]) rotate([90, 0, 0]) cylinder(d = 28, h = 10);
piece("arcade button", "bought", "#e8262a") translate([-xr*0.25 + 20, -yr - w/2 - 28, zr]) rotate([90, 0, 0]) cylinder(d = 28, h = 10);
piece("USB socket", "bought", steel) translate([-xr*0.25 + 47, -yr - w/2 - 14, zr]) cube([8, 9, 4], center = true);
