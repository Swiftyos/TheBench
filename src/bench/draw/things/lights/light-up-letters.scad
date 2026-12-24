// Light-up letters
// also: marquee letters, bulb letters, LED letters, love sign
// Letters made like shallow boxes, with a row of round LED bulbs along every stroke. They stand on one plank, and the battery box sits behind.
place("desk");
height = 260;     // how high the letters are
stroke = 54;      // how wide the strokes are
deep = 48;        // how deep the letters are
bulb = 26;        // how big the bulbs are
apart = 50;       // how far apart the bulbs are
plank = 18;       // how thick the plank is
k = height - stroke; gap = 16;
ring = [for (i = [0 : 12]) [0.32 + 0.32*sin(i*30), 0.5 + 0.5*cos(i*30)]];
letters = [[0.5, [[[0, 1], [0, 0], [0.5, 0]]]], [0.64, [ring]], [0.6, [[[0, 1], [0.3, 0], [0.6, 1]]]], [0.48, [[[0.48, 1], [0, 1], [0, 0], [0.48, 0]], [[0, 0.5], [0.4, 0.5]]]]];   // each letter: how wide, then its strokes
function before(i) = i == 0 ? 0 : before(i - 1) + letters[i - 1][0]*k + stroke + gap;
long = before(4) - gap; front = -deep/2;
module shape(i) for (s = letters[i][1], j = [0 : len(s) - 2]) hull() for (p = [s[j], s[j + 1]]) translate(p*k) circle(d = stroke, $fn = 32);
function spots(s) = concat([for (j = [0 : len(s) - 2]) let (n = max(1, round(norm(s[j + 1] - s[j])*k/apart))) for (m = [0 : n - 1]) s[j] + (s[j + 1] - s[j])*m/n], s[0] == s[len(s) - 1] ? [] : [s[len(s) - 1]]);
piece("plank", "wood", "#e3c08a") translate([-long/2 - 30, -deep/2 - 25, 0]) cube([long + 60, deep + 50, plank]);
for (i = [0 : 3]) translate([before(i) - long/2 + stroke/2, 0, plank + stroke/2]) {
  piece("letter back", "plywood", "#fff7e6") translate([0, deep/2, 0]) rotate([90, 0, 0]) linear_extrude(6) shape(i);
  piece("letter side", "plywood", "#d8342c") translate([0, deep/2 - 6, 0]) rotate([90, 0, 0]) linear_extrude(deep - 6) difference() { shape(i); offset(-3) shape(i); }
  for (s = letters[i][1], p = spots(s)) if (!(i == 3 && len(s) == 2 && p == s[0])) piece("LED bulb", "bought", "#ffdf8a") translate([p[0]*k, deep/2 - 6, p[1]*k]) { rotate([90, 0, 0]) cylinder(d = 14, h = 12, $fn = 14); translate([0, -bulb*0.5 - 9, 0]) sphere(d = bulb, $fn = 16); }
}
piece("battery box", "bought", "#26282c") translate([0, deep/2 + 13, plank + 8]) cube([62, 24, 16], center = true);
piece("switch", "bought", "#e4372e") translate([60, deep/2 + 10, plank + 5]) cube([20, 13, 10], center = true);
