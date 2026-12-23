// Oil lamp
// also: paraffin lamp, kerosene lamp, hurricane lamp, old lamp
// A clay jar holds the oil. A bought brass burner screws into its neck; its little wheel turns the wick up and down, and a tall glass keeps the draught off.
place("desk");
belly = 150;      // how wide the clay jar is
jar = 150;        // how high the clay jar is
foot = 110;       // how wide the foot is
glass = 200;      // how high the glass is
bulge = 84;       // how wide the glass is
wall = 5;         // how thick the clay is
function curve(p, n = 5) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
B = belly/2; J = jar; G = glass; b = bulge/2; gold = "#e0b23c";
line = curve([[foot/2, 0], [foot/2 - 2, J*0.07], [foot*0.24, J*0.2], [foot*0.26, J*0.28], [B*0.86, J*0.46], [B, J*0.62], [B*0.8, J*0.82], [26, J*0.95], [25, J]]);
piece("oil jar", "clay", "#1f6f78") rotate_extrude() difference() { polygon(concat([[0, 0]], line, [[0, J]])); intersection() { offset(-wall) polygon(concat([[-40, 0]], line, [[25, J + 20], [-40, J + 20]])); translate([-50, J*0.36]) square([300, J]); } }
piece("brass burner", "bought", gold) translate([0, 0, J]) { rotate_extrude() polygon([[0, -8], [19, -8], [19, 0], [28, 0], [28, 12], [24, 16], [24, 20], [36, 25], [38, 34], [34, 38], [34, 34], [10, 34], [0, 34]]); for (i = [0 : 11]) rotate(i*30) translate([25, 0, 8]) cube([8, 3, 7], center = true); }
turns([0, -30, J + 9], [0, 1, 0]) piece("wick wheel", "bought", gold) translate([0, -23, J + 9]) rotate([90, 0, 0]) { cylinder(d = 4, h = 25); translate([0, 0, 22]) cylinder(d = 20, h = 4); }
piece("wick", "bought", "#f4f1e6") translate([0, 0, J + 38]) cube([18, 4, 9], center = true);
piece("lamp chimney", "bought", "#e3f3f7") translate([0, 0, J + 34]) rotate_extrude() { q = curve([[33, 0], [33, 8], [b, G*0.2], [b*0.92, G*0.34], [b*0.55, G*0.56], [b*0.48, G*0.8], [b*0.52, G]], 4); polygon(concat(q, [for (i = [len(q) - 1 : -1 : 0]) q[i] - [2, 0]])); }
