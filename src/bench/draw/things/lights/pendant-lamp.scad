// Pendant lamp
// also: hanging lamp, ceiling lamp, pendant light, dome lamp, kitchen table light
// A round dome hangs from the ceiling by its cable and throws all its light down on the table. It is made of paper and paste over a big ball, then painted.
place("hung");
shade = 380;         // how wide the dome is
shade_height = 200;  // how high the dome is
drop = 420;          // how long the cable is
rose = 110;          // how wide the cup on the ceiling is
wall = 4;            // how thick the dome is
function curve(p, n = 7) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = shade/2; H = shade_height; cap = H + 46;
line = curve([[R, 0], [R*0.96, H*0.28], [R*0.8, H*0.62], [R*0.5, H*0.88], [24, H]]);   // the dome from its rim up: how far out, how high
module dome(down) polygon(concat([[-30, -down], [R, -down]], line, [[-30, H]]));
piece("dome", "papier-mâché", "#f2b632") rotate_extrude() { difference() { dome(0); offset(-wall) dome(wall + 1); } translate([R - wall/2, 0]) circle(d = wall + 2); }
piece("brass cap", "bought", "#d9a62e") translate([0, 0, H]) rotate_extrude() polygon([[0, 0], [30, 0], [30, 8], [24, 14], [22, 34], [10, 46], [0, 46]]);
piece("bulb holder", "bought", "#2b2e33") translate([0, 0, H - wall - 40]) cylinder(d = 38, h = 40);
piece("light bulb", "bought", "#fff2cc") translate([0, 0, H - wall - 40]) { translate([0, 0, -30]) cylinder(d1 = 60, d2 = 28, h = 30); translate([0, 0, -58]) sphere(d = 80); }
piece("cable", "bought", "#26282c") translate([0, 0, cap]) cylinder(d = 7, h = drop);
piece("ceiling cup", "bought", "#2b2e33") translate([0, 0, cap + drop - 6]) rotate_extrude() difference() { polygon([[0, 0], [8, 0], [rose*0.3, 6], [rose/2, 26], [rose/2, 32], [0, 32]]); polygon([[0, 8], [rose*0.28, 9], [rose/2 - 2, 28], [rose/2 - 2, 33], [0, 33]]); }
