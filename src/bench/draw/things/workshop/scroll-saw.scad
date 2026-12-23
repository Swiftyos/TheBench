// Scroll saw
// also: fretsaw machine, jig saw machine, powered fret saw, scrollsaw
// Two long arms pull a thin blade up and down through the table. It follows tight curves, so it's the saw for puzzles, letters and toys.
place("desk");
throat = 400;     // how far the blade is from the back
table = 230;      // how wide the table is
work = 190;       // how high the table is
arm = 44;         // how high each arm is
thick = 44;       // how thick the arms are
base = 24;        // how thick the base is
holds(5, "the wood you're cutting", "table");
teal = "#2f6f7f"; pale = "#e2bd86"; oak = "#a9713b"; dark = "#26292d"; steel = "#c3c8cd"; red = "#cf3a2b"; yb = throat*0.42; yf = yb - throat; zl = work - 62; zu = work + 84; py = yb - 34; zm = (zl + zu)/2;
module block(x, y, z) cube([x, y, z], center = true);
module side(t, x = 0) translate([x, 0, 0]) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
piece("base", "plywood", pale) translate([0, (yf + yb)/2 + 20, 12 + base/2]) { block(250, throat + 170, base); fillet(26, "upright"); fillet(4, "top"); }
for (x = [-1, 1], y = [-1, 1]) piece("rubber foot", "rubber", dark) translate([x*95, (yf + yb)/2 + 20 + y*(throat/2 + 55), 0]) cylinder(d1 = 32, d2 = 38, h = 12);
for (s = [-1, 1]) piece("arm post", "plywood", teal) side(18, s*(thick/2 + 10)) offset(18) offset(-18) polygon([[py - 60, 12 + base], [py + 90, 12 + base], [py + 60, zu + arm/2 + 6], [py - 34, zu + arm/2 + 6]]);
for (z = [zl, zu]) turns([0, py, z], [1, 0, 0]) piece(z < work ? "lower arm" : "upper arm", "hardwood", oak) side(thick - 1) difference() { hull() { translate([py + 40, z]) circle(d = arm); translate([py, z]) circle(d = arm + 12); translate([yf + 8, z]) circle(d = arm*0.62); } translate([py, z]) circle(d = 12.4); }
for (z = [zl, zu]) piece("pivot bolt", "steel", steel) translate([0, py, z]) rotate([0, 90, 0]) { cylinder(d = 12, h = thick + 52, center = true); for (s = [-1, 1]) translate([0, 0, s*(thick/2 + 23)]) cylinder(d = 24, h = 8, center = true, $fn = 6); }
piece("tension rod", "steel", steel) translate([0, py + 40, zl - 30]) cylinder(d = 10, h = zu - zl + 74);
piece("tension knob", "bought", red) translate([0, py + 40, zu + arm/2]) { cylinder(d = 22, h = 14); translate([0, 0, 14]) cylinder(d = 46, h = 18, $fn = 7); }
piece("blade", "bought", steel) translate([0, yf + 8, (zl + zu)/2]) block(1, 4, zu - zl - arm*0.62 - 26);
for (s = [-1, 1]) piece("blade clamp", "bought", dark) translate([0, yf + 8, zm + s*((zu - zl)/2 - arm*0.31 - 11)]) { block(16, 18, 22); translate([12, 0, 0]) rotate([0, 90, 0]) cylinder(d = 18, h = 10, $fn = 6); }
piece("table", "plywood", "#e8e3d6") translate([0, yf + 30, work - 18]) { linear_extrude(18) difference() { hull() { circle(d = table); translate([-table/2, 0]) square([table, table*0.62]); } translate([0, -22]) circle(d = 14); translate([-1.5, -table]) square([3, table - 22]); } }
for (s = [-1, 1]) piece("table leg", "plywood", teal) side(18, s*(table/2 - 30)) polygon([[yf - 8, 12 + base], [yf + table*0.62 + 6, 12 + base], [yf + table*0.62 + 6, work - 18], [yf + 16, work - 18]]);
piece("motor", "bought", dark) translate([-thick/2 - 24, yf + throat*0.46, zl - 34]) rotate([0, -90, 0]) { cylinder(d = 86, h = 80); translate([0, 0, 80]) cylinder(d1 = 86, d2 = 60, h = 10); }
turns([0, yf + throat*0.46, zl - 34], [1, 0, 0]) piece("crank wheel", "steel", "#8d9298") translate([-thick/2 - 23, yf + throat*0.46, zl - 34]) rotate([0, 90, 0]) { cylinder(d = 52, h = 8); translate([15, 0, 0]) cylinder(d = 8, h = 34); }
piece("connecting rod", "steel", steel) translate([-thick/2 - 9, 0, 0]) rotate([90, 0, 90]) linear_extrude(6, center = true) difference() { hull() { translate([yf + throat*0.46, zl - 49]) circle(d = 20); translate([yf + throat*0.46, zl - 2]) circle(d = 20); } translate([yf + throat*0.46, zl - 49]) circle(d = 8.4); }
piece("rod pin", "steel", steel) translate([-thick/2 - 16, yf + throat*0.46, zl - 2]) rotate([0, 90, 0]) cylinder(d = 8, h = 40);
piece("motor block", "wood", "#c08a50") translate([-thick/2 - 70, yf + throat*0.46, 12 + base]) difference() { translate([-34, -40, 0]) cube([68, 80, zl - 40 - base]); translate([0, 0, zl - 46 - base]) rotate([0, 90, 0]) cylinder(d = 86, h = 200, center = true); }
piece("puzzle being cut", "plywood", "#f0d9a8") translate([20, yf + 12, work]) linear_extrude(9) difference() { offset(4) square([110, 90], center = true); translate([-20, -4]) square([2, 99], center = true); translate([26, 10]) difference() { circle(d = 36); circle(d = 32); } }
piece("speed knob", "bought", red) translate([thick/2 + 19, py + 10, work - 90]) rotate([0, 90, 0]) { cylinder(d = 34, h = 16, $fn = 10); }
