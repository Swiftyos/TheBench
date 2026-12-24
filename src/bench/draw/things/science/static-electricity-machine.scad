// Static electricity machine
// also: Van de Graaff generator, electrostatic generator, static generator, hair raising machine
// A motor runs a rubber belt up inside the clear column, and the belt carries electric charge to the big metal ball. Small sparks jump across to the little one.
place("desk");
ball = 240;       // how wide the big ball is
tall = 360;       // how high the column is
tube = 90;        // how wide the column is
belt = 40;        // how wide the belt is
box = 210;        // how wide the box is
low = 120;        // how high the box is
small = 84;       // how wide the little ball is
wood = "#c79a63"; red = "#d5382c"; steel = "#d3d8dd"; dark = "#26282c"; gold = "#ffc93c"; zc = 18 + low; zt = zc + tall; zb = zt - 40 + sqrt(ball*ball - tube*tube)/2; x1 = 90; x2 = x1 - ball/2 - 60 - small/2; z1 = 18 + 50; z2 = zt + 22;
piece("board", "wood", wood) { translate([x2 - 70, -box/2 - 15, 0]) cube([x1 + box/2 + 85 - x2, box + 30, 18]); fillet(20, "upright"); }
piece("box", "plywood", red) translate([x1, 0, 18 + (low - 9)/2]) difference() { cube([box, box, low - 9], center = true); cube([box - 18, box - 18, low], center = true); }
piece("box top", "plywood", red) translate([x1, 0, zc - 9]) linear_extrude(9) difference() { square(box, center = true); square([belt + 14, 44], center = true); }
piece("column", "clear plastic", "#cfeaf2") translate([x1, 0, zc]) linear_extrude(tall) difference() { circle(d = tube); circle(d = tube - 6); }
piece("column ring", "printed plastic", dark) translate([x1, 0, zc]) linear_extrude(14) difference() { circle(d = tube + 24); circle(d = tube); }
piece("ball rest", "printed plastic", dark) translate([x1, 0, zt - 54]) linear_extrude(14) difference() { circle(d = tube + 24); circle(d = tube); }
piece("big ball", "bought", steel) translate([x1, 0, zb]) difference() { sphere(d = ball); sphere(d = ball - 4); translate([0, 0, -ball/2]) cylinder(d = tube + 0.6, h = ball*0.6, center = true); }
piece("motor", "bought", "#8d9298") translate([x1 - belt/2 - 12, 0, z1]) rotate([0, -90, 0]) cylinder(d = 36, h = 50);
piece("motor block", "wood", wood) translate([x1 - belt/2 - 37, 0, 25]) cube([44, 50, 14], center = true);
for (s = [-1, 1]) piece("roller holder", "printed plastic", gold) translate([x1 + s*(belt/2 + 9), 0, zt]) rotate([90, 0, 90]) linear_extrude(6, center = true) difference() { hull() { translate([0, 2]) square([64, 4], center = true); translate([0, 22]) circle(d = 20); } translate([0, 22]) circle(d = 6.4); }
for (z = [z1, z2]) turns([x1, 0, z], [1, 0, 0]) { piece("roller", "printed plastic", gold) translate([x1, 0, z]) rotate([0, 90, 0]) cylinder(d = 26, h = belt + 6, center = true); piece("roller pin", "steel", steel) translate([x1, 0, z]) rotate([0, 90, 0]) cylinder(d = 6, h = belt + 26, center = true); }
piece("belt", "rubber", "#e08a4a") translate([x1, 0, 0]) rotate([90, 0, 90]) linear_extrude(belt, center = true) difference() { hull() for (z = [z1, z2]) translate([0, z]) circle(d = 30.4); hull() for (z = [z1, z2]) translate([0, z]) circle(d = 26.4); }
piece("little foot", "wood", dark) translate([x2, 0, 18]) cylinder(d = 90, h = 18);
piece("rod", "steel", "#b9bdc2") translate([x2, 0, 24]) cylinder(d = 12, h = zb - 24 - small/2 + 6);
piece("little ball", "bought", steel) translate([x2, 0, zb]) sphere(d = small);
piece("earth wire", "bought", "#3fae5a") sweep([[x2 + 40, 0, 30], [x2 + 70, -20, 20], [x1 - box/2 - 20, -30, 20], [x1 - box/2 + 2, -30, 40]], d = 4, smooth = true);
translate([x1, -box/2, 18 + low*0.46]) rotate([90, 0, 0]) {
  piece("spark sign", "paper", gold) linear_extrude(1) offset(5) polygon([[-34, -24], [34, -24], [0, 34]]);
  piece("spark sign", "paper", dark) translate([0, 0, 1]) linear_extrude(0.8) polygon([[4, 24], [-13, 0], [-2, 0], [-6, -20], [13, 6], [2, 6]]);
  piece("switch", "bought", dark) translate([box*0.34, 0, 3]) cube([20, 28, 12], center = true);
  piece("knob", "bought", dark) translate([-box*0.34, 0, 0]) cylinder(d = 32, h = 18);
}
piece("battery pack", "bought", dark) translate([x1 + box*0.28, 20, 18 + 24]) cube([44, 110, 48], center = true);
