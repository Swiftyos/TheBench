// French press
// also: cafetiere, coffee press, press pot, plunger coffee maker
// Coffee and hot water stand in the glass for four minutes. Then you push the knob down, and a fine steel mesh traps the grounds at the bottom.
place("desk");
across = 92;      // how wide the glass is
height = 165;     // how high the glass is
knob = 26;        // how big the knob is
up = 60;          // how far the plunger is pulled up
band = 12;        // how wide the steel bands are
handle = 30;      // how far the handle sticks out
r = across/2; foot = 14; H = height; top = foot + H; black = "#1f2126"; metal = "#c9ced3";
function curve(p, n = 5) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
piece("glass", "bought", "#8fa6ad") translate([0, 0, foot]) difference() { union() { cylinder(r = r, h = H); translate([0, 0, H - 26]) hull() { cylinder(r = r*0.86, h = 1); translate([0, 0, 25]) cylinder(r = r, h = 1); translate([-r - 13, 0, 25]) cylinder(d = 10, h = 1); } } translate([0, 0, 3]) cylinder(r = r - 2.5, h = H); translate([0, 0, H - 24]) hull() { cylinder(r = r*0.8, h = 1); translate([0, 0, 25]) cylinder(r = r - 2.5, h = 1); translate([-r - 12, 0, 25]) cylinder(d = 6, h = 1); } }
piece("ground coffee", "bought", "#5f2c10") translate([0, 0, foot + 3]) cylinder(r = r - 2.7, h = 14);
for (z = [foot + 4, foot + H*0.62]) piece("steel band", "steel", metal) translate([0, 0, z]) difference() { cylinder(r = r + 1.5, h = band); translate([0, 0, -1]) cylinder(r = r + 0.1, h = band + 2); }
for (a = [45 : 90 : 315]) piece("steel leg", "steel", metal) rotate(a) translate([r + 1.5, -5, 0]) { cube([2, 10, foot + H*0.62 + band]); translate([-13, 0, foot - 2]) cube([13, 10, 1.9]); }
translate([r + 1.5, 0, 0]) piece("handle", "hardwood", black) { p = curve([[-1, 0, foot + H*0.68], [handle*0.8, 0, foot + H*0.74], [handle*1.3, 0, foot + H*0.52], [handle*1.05, 0, foot + H*0.22], [-1, 0, foot + 9]]); for (i = [0 : len(p) - 2]) hull() for (q = [p[i], p[i + 1]]) translate(q) scale([0.7, 1, 1]) sphere(d = 15); }
piece("lid", "steel", metal) translate([0, 0, top]) rotate_extrude() polygon([[4.2, 0], [r + 3, 0], [r + 3, 5], [r - 6, 10], [r*0.4, 17], [4.2, 18]]);
slides([0, 0, -1], by = up - 1) {
  piece("plunger rod", "steel", metal) translate([0, 0, foot + 18 + up]) cylinder(d = 8, h = H + knob*0.4);
  piece("steel mesh", "bought", "#8d9194") translate([0, 0, foot + 17 + up]) cylinder(r = r - 3, h = 4);
  piece("knob", "hardwood", "#d8342c") translate([0, 0, top + 18 + up + knob*0.48]) sphere(d = knob);
}
