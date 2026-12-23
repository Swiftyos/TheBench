// Band saw
// also: bandsaw, wooden band saw, saw with a band blade, curve cutting saw
// A long steel loop with teeth runs round two big wheels and down through the table. It cuts curves and thick wood. Clear doors cover the wheels.
place("floor");
wheel = 300;      // how big the wheels are
apart = 560;      // how far apart the wheels are
table = 380;      // how wide the table is
stand = 460;      // how high the stand is
arm = 66;         // how thick the frame is
cut = 110;        // how thick the wood it cuts can be
holds(15, "the wood you're cutting", "table");
R = wheel/2 + 18; z1 = stand + R + 8; z2 = z1 + apart; bx = wheel/2 + 3; tz = z1 + R + 60; ty = -26; teal = "#2f6f7f"; pale = "#e2bd86"; steel = "#c3c8cd"; dark = "#26292d"; red = "#cf3a2b";
module front(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
module shape(up, r = R) { circle(r); translate([-r, up > 0 ? 0 : -r + 14]) square([2*r, r - 14]); }
for (s = [-1, 1]) piece("stand side", "plywood", teal) translate([s*191, 40, stand/2 - 9]) cube([18, 380, stand - 18], center = true);
piece("stand back", "plywood", teal) translate([0, 221, stand/2 - 9]) cube([364, 18, stand - 18], center = true);
for (z = [90, stand - 9]) piece(z < 99 ? "stand shelf" : "stand top", "plywood", pale) translate([0, 40, z]) cube([z < 99 ? 364 : 440, z < 99 ? 344 : 420, 18], center = true);
piece("frame", "plywood", pale) front(20 + arm, arm) offset(24) offset(-24) polygon([[-R - 30, stand], [wheel*0.36, stand], [wheel*0.36, z1 + 30], [-R + 74, z1 + 80], [-R + 74, z2 - 90], [wheel*0.36, z2 - 40], [wheel*0.36, z2 + 50], [0, z2 + R*0.8], [-R - 30, z2 + R*0.8]]);
for (u = [-1, 1]) { z = u < 0 ? z1 : z2;
  piece("back plate", "plywood", teal) front(20, 12) translate([0, z]) shape(-u);
  turns([0, 0, z], [0, 1, 0]) {
    piece("wheel", "plywood", "#e8cfa0") front(-14, 24) translate([0, z]) difference() { circle(d = wheel); ring(5, wheel*0.29) circle(d = wheel*0.25); }
    piece("tyre", "rubber", dark) front(-14, 24) translate([0, z]) difference() { circle(d = wheel + 5); circle(d = wheel); }
    piece("axle", "steel", steel) front(20 + arm + (u < 0 ? 4 : 24), arm + (u < 0 ? 40 : 60) + 24) translate([0, z]) circle(d = 20); }
  opens([-R, -52, z], [0, 0, 1], by = -110) piece("clear door", "clear plastic", "#bfdde6") difference() { front(8, 66) translate([0, z]) shape(-u); front(9, 64) translate([0, z]) shape(-u, R - 3); for (x = [-bx, bx]) translate([x, ty, z - u*R]) cube([16, 30, 60], center = true); translate([bx - 18, -4, z - u*R]) cube([24, 26, 60], center = true); } }
piece("saw blade", "bought", steel) front(ty + 7, 13) difference() { hull() for (z = [z1, z2]) translate([0, z]) circle(d = wheel + 7.4); hull() for (z = [z1, z2]) translate([0, z]) circle(d = wheel + 5.2); }
piece("blade guard", "plywood", red) translate([-bx, 0, (z1 + z2)/2]) difference() { translate([0, -13, 0]) cube([44, 66, apart - 2*R + 40], center = true); translate([0, ty, 0]) cube([20, 40, apart], center = true); }
slides([0, 0, 1], by = 60) { piece("guide post", "steel", steel) translate([bx - 28, -13, tz + cut + 24]) cube([20, 20, z2 - tz - cut + 30]);
  piece("blade guide", "bought", dark) translate([bx - 8, -16, tz + cut + 12]) difference() { cube([52, 46, 34], center = true); translate([8, -14, 0]) cube([2.4, 30, 40], center = true); }
  piece("guide guard", "bought", red) translate([bx + 6, ty - 14, tz + cut + 70]) cube([26, 4, 90], center = true); piece("guard arm", "bought", red) translate([bx - 8, -13, tz + cut + 60]) cube([3, 30, 60], center = true); }
piece("post clamp", "bought", dark) translate([bx - 18, 13.5, z2 - 70]) difference() { cube([60, 13, 50], center = true); }
piece("clamp plate", "steel", dark) translate([wheel*0.3, 14, z2 - 40]) cube([wheel*0.32, 12, 20], center = true);
piece("table block", "hardwood", "#a9713b") translate([wheel*0.06, 20 + arm/2, 0]) translate([0, 0, z1 + 40]) cube([wheel*0.5, arm - 4, tz - 24 - z1 - 40]);
piece("table", "plywood", "#e8e3d6") translate([bx - 10, ty + 20, tz - 24]) { linear_extrude(24) difference() { offset(12) square([table - 24, table - 24], center = true); translate([10, -20]) circle(d = 44); translate([8, -table/2 - 1]) square([4, table/2 - 18]); } }
piece("table insert", "aluminium", red) translate([bx, ty, tz - 3]) difference() { cylinder(d = 43.4, h = 3); translate([0, 0, 0]) cube([2.4, 14, 20], center = true); translate([-1.2, -30, -1]) cube([2.4, 30, 9]); }
slides([1, 0, 0], by = 60) piece("fence", "hardwood", "#a9713b") translate([bx + 62, ty + 20, tz + 25]) cube([30, table, 50], center = true);
piece("motor", "bought", dark) translate([0, 20 + arm + 4, z1]) rotate([-90, 0, 0]) { cylinder(d = 150, h = 170); translate([0, 0, -4]) cylinder(d = 110, h = 5); }
piece("switch", "bought", red) translate([-R + 20, 11, (z1 + z2)/2 + 40]) cube([50, 18, 80], center = true);
