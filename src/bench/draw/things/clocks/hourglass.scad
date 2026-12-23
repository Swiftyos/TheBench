// Hourglass
// also: sand timer, egg timer, sandglass, sand clock
// Two glass bulbs joined by a narrow neck, held between two round wooden ends by three posts. The sand always takes the same time to run through.
place("desk");
height = 230;     // how high it is
across = 120;     // how wide the ends are
bulb = 84;        // how wide the glass is
posts = 3;        // how many posts there are
end = 18;         // how thick the ends are
sand = 0.45;      // how much of the sand is still at the top, from 0 to 1
R = across/2; r = bulb/2; G = height - 2*end; m = height/2; n = 14; h = G/2;
function out(t) = 4 + (r - 4)*pow(sin(90*min(1, t*1.25)), 1.5)*(t > 0.8 ? sqrt(1 - pow((t - 0.8)/0.24, 2)) : 1);   // how wide the glass is, from the neck at 0 to the end at 1
half = [for (i = [0 : n]) [out(i/n), h*i/n]];
turned = [[0, 0], [R - 4, 0], [R, 5], [R, end - 6], [R - 5, end - 2], [R - 8, end], [0, end]];
for (s = [0, 1]) translate([0, 0, s*height]) mirror([0, 0, s]) piece("round end", "hardwood", "#8a4f26") rotate_extrude() polygon(turned);
piece("glass bulbs", "bought", "#dff1f7") translate([0, 0, m]) rotate_extrude() polygon(concat([for (i = [n : -1 : 1]) [half[i][0], -half[i][1]]], half, [for (i = [n : -1 : 0]) half[i] - [2, 0]], [for (i = [1 : n]) [half[i][0] - 2, -half[i][1]]]));
top = max(1, round(n*0.8*pow(sand, 0.4))); low = 1 - 0.5*pow(1 - sand, 0.5);
piece("coloured sand at the top", "bought", "#e08c00") translate([0, 0, m]) rotate_extrude() polygon(concat([[0, 0]], [for (i = [0 : top]) [half[i][0] - 2.4, half[i][1]]], [[0, half[top][1] - r*0.18]]));
piece("coloured sand at the bottom", "bought", "#e08c00") translate([0, 0, end]) rotate_extrude() { j = n - 4; polygon(concat([[0, 0]], [for (i = [n : -1 : j]) [half[i][0] - 2.4, h - half[i][1]]], [[4, h - half[j][1] + r*0.55], [0, h - half[j][1] + r*0.6]])); }
piece("falling sand", "bought", "#e08c00") translate([0, 0, end + h*0.2]) cylinder(d = 2.2, h = h*0.82);
for (i = [0 : posts - 1]) rotate(30 + i*360/posts) piece("post", "hardwood", "#8a4f26") translate([R - 11, 0, end]) rotate_extrude() polygon([[0, 0], [7, 0], [7, 6], [4, 10], [4, 16], [7, G*0.3], [5, G*0.46], [8, G*0.5], [5, G*0.54], [7, G*0.7], [4, G - 16], [4, G - 10], [7, G - 6], [7, G], [0, G]]);
