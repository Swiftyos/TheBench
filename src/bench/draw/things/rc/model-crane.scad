// Model crane
// also: tower crane model, toy crane, RC crane, construction crane, working crane
// The jib turns on the mast, the trolley runs out along it, and a motor winds the hook up and down. The blocks at the short end balance the load.
place("floor");
high = 820;       // how high the mast is
jib = 560;        // how long the jib is
back = 210;       // how long the short end is
mast = 64;        // how wide the mast is
stick = 8;        // how thick the sticks are
base = 340;       // how wide the base is
reach = 330;      // how far out the trolley is
drop = 330;       // how far the hook hangs down
gold = "#ffc21f"; dark = "#26282c"; red = "#e8452f"; steel = "#c9ccd0"; grey = "#9aa0a6"; b = 18; zm = high; e = mast/2 - stick/2; bays = round((high - b)/(mast*1.25)); hb = (high - b)/bays; zj = zm + 40; wj = 44; hj = 46; nj = round(jib/62); lj = jib/nj; nb = round(back/62); xt = min(reach, jib - 60);
module bar(p, q, d) let (v = q - p, l = norm(v)) translate(p) rotate([0, acos(v[2]/l), atan2(v[1], v[0])]) cylinder(d = d, h = l, $fn = 8);
piece("base", "wood", "#c08a4e") linear_extrude(b) offset(16) square(base - 32, center = true);
piece("mast", "printed plastic", gold) { for (x = [-e, e], y = [-e, e]) translate([x, y, (b + zm)/2]) cube([stick, stick, zm - b], center = true);
  for (i = [0 : bays - 1], a = [0 : 90 : 270]) rotate(a) { z = b + i*hb; s = i % 2 == 0 ? 1 : -1; bar([-s*e, -e, z + 3], [s*e, -e, z + hb - 3], stick*0.75); translate([0, -e, z + hb - 3]) cube([mast - 2, stick*0.8, 6], center = true); } }
piece("mast foot", "printed plastic", dark) translate([0, 0, b]) linear_extrude(26) difference() { offset(9) square(mast, center = true); square(mast, center = true); }
piece("turntable", "bought", dark) translate([0, 0, zm]) cylinder(d = mast*1.3, h = 16);
turns([0, 0, 0], [0, 0, 1]) {
  piece("turning top", "printed plastic", gold) translate([0, 0, zm + 16]) { cylinder(d = mast*1.3, h = 10); translate([-wj/2 - 8, -wj/2, 10]) cube([wj + 16, wj, zj - zm - 26]); }
  piece("jib", "printed plastic", gold) translate([0, 0, zj]) { for (y = [-1, 1]) translate([(jib - back)/2, y*(wj/2 - 3), 3]) cube([jib + back, 6, 6], center = true); translate([jib*0.47, 0, hj]) cube([jib*0.94, 6, 6], center = true);
    for (i = [0 : nj]) translate([min(i*lj, jib - 3), 0, 3]) cube([6, wj, 5], center = true); for (i = [1 : nb]) translate([-i*back/nb + 3, 0, 3]) cube([6, wj, 5], center = true);
    for (i = [0 : nj - 1], y = [-1, 1]) { bar([i*lj + 2, y*(wj/2 - 3), 3], [min((i + 0.5)*lj, jib*0.94), 0, hj], 4.6); bar([min((i + 0.5)*lj, jib*0.94), 0, hj], [(i + 1)*lj - 2, y*(wj/2 - 3), 3], 4.6); } }
  piece("tower top", "printed plastic", red) translate([0, 0, zj + 4]) for (y = [-1, 1], x = [-1, 1]) bar([x*20, y*(wj/2 - 4), 0], [0, y*3, 150], 7);
  piece("stay", "rope", dark) { bar([0, 0, zj + 151], [jib*0.7, 0, zj + hj + 2], 2.6); bar([0, 0, zj + 151], [6 - back, 0, zj + 6], 2.6); }
  piece("balance block", "steel", grey) for (i = [0 : 2]) translate([-back + 26 + i*21, 0, zj - 18]) cube([19, wj + 10, 48], center = true);
  piece("cab", "printed plastic", red) translate([wj/2 + 34, -wj/2 - 17, zj - 34]) difference() { cube([52, 34, 56], center = true); translate([8, 0, 6]) cube([56, 26, 30], center = true); translate([0, -8, 6]) cube([36, 36, 30], center = true); }
  piece("winch motor", "bought", steel) translate([-back*0.42, 0, zj + 17]) { cube([64, 22, 19], center = true); }
  piece("winch drum", "printed plastic", red) translate([-back*0.42 + 20, 0, zj + 17]) rotate([90, 0, 0]) { for (z = [-20, 12]) translate([0, 0, z - 1]) cylinder(d = 34, h = 3); translate([0, 0, 11]) cylinder(d = 16, h = 10); }
  slides([1, 0, 0], by = 50) { piece("trolley", "printed plastic", dark) translate([xt, 0, zj - 7]) { cube([46, wj + 8, 8], center = true); for (y = [-1, 1]) translate([0, y*(wj/2 + 6), 7]) cube([46, 4, 20], center = true); }
    piece("hook rope", "rope", dark) for (y = [-1, 1]) translate([xt, y*8, zj - 10 - drop]) cylinder(d = 2.6, h = drop); }
  piece("hook block", "bought", red) translate([xt, 0, zj - 22 - drop]) { cube([22, 30, 26], center = true); translate([0, 0, -36]) rotate([90, 0, 0]) rotate_extrude(angle = 270) translate([13, 0]) circle(d = 7); translate([0, 0, -20]) cylinder(d = 7, h = 14, center = true); }
}
piece("ballast", "concrete", grey) for (a = [45 : 90 : 315]) rotate(a) translate([base*0.42, 0, b + 24]) rotate(45) cube([70, 70, 48], center = true);
translate([0, -base/2 + 34, b]) { piece("control box", "printed plastic", dark) translate([-50, -26, 0]) cube([100, 40, 34]); for (i = [0, 1]) piece("joystick", "bought", [red, gold][i]) translate([(i*2 - 1)*26, -6, 34]) { cylinder(d = 28, h = 4); cylinder(d = 8, h = 22); translate([0, 0, 24]) sphere(d = 16); } }
piece("battery pack", "bought", dark) translate([0, base*0.33, b + 16]) cube([90, 50, 32], center = true);
