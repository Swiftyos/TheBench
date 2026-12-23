// Jar
// also: cookie jar, storage jar, canister, kitchen jar, biscuit jar
// A big-bellied clay jar with a lid you lift off, and its name in raised letters round the front.
place("desk");
height = 190;     // how high it is without the lid
belly = 180;      // how wide it is
opening = 116;    // how wide the opening is
wall = 7;         // how thick the clay is
letter = 20;      // how high the letters are
word = "COOKIES";
function curve(p, n = 4) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = belly/2; q = opening/2; H = height;
line = curve([[R*0.7, 0], [R*0.76, 5], [R*0.97, H*0.24], [R, H*0.4], [R, H*0.54], [R*0.93, H*0.76], [q + wall + 1, H*0.92], [q + wall, H]]);   // the outside from the foot up
module side(up) polygon(concat([[-40, 0]], line, [[q + wall, H + up], [-40, H + up]]));
piece("jar", "clay", "#f0e6d2") rotate_extrude() difference() { side(0); offset(-wall) side(wall + 1); }
for (i = [0 : len(word) - 1]) piece("letter", "clay", "#c0392b") rotate((i - (len(word) - 1)/2)*letter*0.86/R*57.3 - 18) translate([0, -R + 0.3, H*0.47 - letter/2]) rotate([90, 0, 0]) linear_extrude(3) text(word[i], size = letter, halign = "center");
piece("lid", "clay", "#c0392b") translate([0, 0, H]) rotate_extrude() polygon(concat([[0, -12], [q - 6, -12], [q - 3, 0], [q + wall, 0]], curve([[q + wall + 3, 4], [q*0.8, 20], [q*0.36, 30], [9, 34], [8, 39], [18, 49], [16, 60], [0, 65]], 5)));
