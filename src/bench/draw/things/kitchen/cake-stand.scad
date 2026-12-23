// Cake stand
// also: cake plate, dessert stand, cake dome, pastry stand
// A round plate on a turned foot, so that the cake stands up high. A glass dome with a knob keeps it fresh.
place("desk");
plate = 300;      // how wide the plate is
height = 130;     // how high the plate is
foot = 170;       // how wide the foot is
dome = 150;       // how high the glass dome is
thick = 18;       // how thick the plate is
holds(4, "a cake", "plate");
function curve(p, n = 5) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
P = plate/2; F = foot/2; H = height - thick; G = P - 22;
piece("turned foot", "hardwood", "#f4efe4") rotate_extrude() polygon(concat([[0, 0]], curve([[F, 0], [F, 7], [F*0.8, 15], [F*0.3, 30], [F*0.2, H*0.42], [F*0.32, H*0.52], [F*0.2, H*0.62], [F*0.28, H*0.84], [F*0.7, H - 3], [F*0.72, H]], 4), [[0, H]]));
piece("plate", "hardwood", "#f4efe4") translate([0, 0, H]) rotate_extrude() difference() { polygon([[0, 0], [P - 8, 0], [P, 6], [P, thick - 3], [P - 3, thick], [0, thick]]); translate([P - 12, thick]) circle(d = 7); }
piece("glass dome", "bought", "#e2ded0") translate([0, 0, height]) rotate_extrude() { q = curve([[G, 0], [G, dome*0.4], [G*0.9, dome*0.72], [G*0.5, dome*0.95], [10, dome]]); polygon(concat(q, [[0, dome], [0, dome - 3]], [for (i = [len(q) - 1 : -1 : 0]) q[i] - [3, i == 0 ? 0 : 3*i/(len(q) - 1)]])); }
piece("dome knob", "bought", "#d9a62e") translate([0, 0, height + dome]) rotate_extrude() polygon([[0, 0], [9, 0], [6, 5], [6, 10], [14, 17], [15, 24], [9, 32], [0, 34]]);
piece("cake", "foam", "#a34f12") translate([0, 0, height]) cylinder(r = G*0.68, h = dome*0.34);
piece("icing", "foam", "#ff5f97") translate([0, 0, height + dome*0.34]) { cylinder(r = G*0.7, h = 9); for (i = [0 : 13]) rotate(i*360/14) translate([G*0.7 - 5, 0, 0]) hull() { sphere(d = 13); translate([0, 0, -10 - 12*(i*5 % 3)/2]) sphere(d = 11); } }
for (i = [0 : 7]) rotate(i*45) piece("cherry", "foam", "#ff1524") translate([G*0.52, 0, dome*0.34 + height + 9 + 6.5]) sphere(d = 15);
