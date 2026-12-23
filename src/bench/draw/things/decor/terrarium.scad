// Terrarium
// also: bottle garden, plant jar, glass garden, moss jar, closed terrarium
// A little garden in a jar with a cork. Stones at the bottom drain the water, and the plants water themselves when it runs back down the glass.
place("desk");
jar = 200;        // how wide the jar is
height = 250;     // how high the jar is
neck = 116;       // how wide the neck is
stones = 26;      // how deep the stones are
soil = 40;        // how deep the soil is
plants = 9;       // how many plants there are
R = jar/2; n = neck/2; g = 3; H = height; s0 = 6; top = s0 + stones + soil; r = R - g - 0.3;
function curve(p, k = 5) = concat([for (i = [0 : len(p) - 2], j = [0 : k - 1]) let (t = j/k, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
line = curve([[R*0.86, 0], [R, R*0.16], [R, H*0.5], [R*0.93, H*0.72], [n + 4, H*0.87], [n, H*0.92], [n, H*0.97], [n + 5, H]]);
module fill(z, h, o = 0) intersection() { translate([0, 0, z]) cylinder(r = R, h = h); rotate_extrude() difference() { offset(-g - 0.2 - o) polygon(concat([[-90, 0]], line, [[-90, H]])); } }
piece("glass jar", "bought", "#86b8a4") rotate_extrude() difference() { polygon(concat([[-90, 0]], line, [[-90, H]])); offset(-g) polygon(concat([[-90, 0]], line, [[n + 5, H + 9], [-90, H + 9]])); }
piece("cork stopper", "bought", "#c79258") translate([0, 0, H - 22]) cylinder(r1 = n - g - 3, r2 = n + 1, h = 46);
piece("stones", "stone", "#d9d3c4") { fill(g, s0 + stones - g); }
piece("soil", "soil", "#4a3020") { fill(s0 + stones, soil); }
for (q = [[-0.42, -0.42, 34], [0.45, -0.35, 26], [0.05, 0.5, 40], [-0.62, 0.2, 22]]) piece("moss", "plants", "#5b9a3a") translate([q[0]*R, q[1]*R, top]) intersection() { scale([1, 0.9, 0.62]) sphere(r = q[2]*R/100); translate([-R, -R, 0]) cube([2*R, 2*R, R]); }
module leaf(L) for (y = [-1, 1]) hull() { cube([1, 1, 1.4]); translate([L*0.45, y*L*0.15, L*0.3]) sphere(d = 2, $fn = 6); translate([L*0.45, 0, L*0.24]) sphere(d = 2, $fn = 6); translate([L, 0, L*0.16]) sphere(d = 2, $fn = 6); }
for (i = [0 : plants - 1]) rotate(i*360/plants + 20) translate([R*(i % 3 == 0 ? 0.12 : 0.44), 0, top - 5]) { tall = H*(0.2 + 0.09*((i*4) % 5)/2); piece("fern", "plants", "#3f8f3c") { cylinder(d = 3, h = tall, $fn = 8); for (k = [1 : 4]) translate([0, 0, tall*(0.3 + 0.17*k)]) rotate(k*97) { leaf(R*(0.36 - 0.05*k)); rotate(180) leaf(R*(0.36 - 0.05*k)); } } }
for (q = [[-0.12, -0.62, 1], [0.12, -0.72, 0.7]]) translate([q[0]*R, q[1]*R, top - 3]) scale(q[2]*R/100) { piece("mushroom stalk", "clay", "#fff3e0") cylinder(d1 = 14, d2 = 11, h = 34); piece("mushroom cap", "clay", "#e2312d") translate([0, 0, 30]) rotate_extrude() polygon([[0, 0], [22, 0], [21, 9], [14, 18], [0, 22]]); for (a = [200, 260, 320]) piece("white spot", "clay", "#ffffff") rotate(a) translate([15.5, 0, 45]) sphere(d = 7); }
