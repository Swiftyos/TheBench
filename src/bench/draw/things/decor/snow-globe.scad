// Snow globe
// also: water globe, snow dome, snow storm globe, christmas globe
// A glass ball full of water and glitter on a turned wooden base, with a tiny house and trees inside. Turn it over and back and the snow falls again.
place("desk");
globe = 120;      // how wide the glass ball is
base = 100;       // how wide the base is
foot = 36;        // how high the base is
house = 34;       // how wide the little house is
flakes = 22;      // how many snowflakes there are
R = globe/2; ri = R - 2; c = foot + R*0.78; low = asin((foot - c)/R); lin = asin((foot - c)/ri); snow = -R*0.4; g = c + snow; h = house;
function arc(r, a, b, n) = [for (i = [0 : n]) let (t = a + (b - a)*i/n) [r*cos(t), c + r*sin(t)]];
piece("base", "hardwood", "#b3262e") { b = base/2; rotate_extrude() polygon([[0, 0], [b, 0], [b, 7], [b - 4, 10], [b - 7, foot*0.55], [b - 6, foot - 9], [b - 2, foot - 7], [b - 1, foot - 3], [b - 5, foot], [0, foot]]); }
piece("glass ball", "bought", "#dff1f7") rotate_extrude() polygon(concat(arc(R, low, 90, 20), arc(ri, 90, lin, 20)));
piece("snow on the ground", "plaster", "#fbfdff") rotate_extrude() polygon(concat([[0, foot], [ri*cos(lin) - 1, foot]], arc(ri - 1, lin + 4, asin(snow/(ri - 1)), 6), [[ri*0.5, g + 2], [0, g + 5]]));
translate([-h*0.12, 0, g + 3]) {
  piece("house", "hardwood", "#e8a13a") { rotate([90, 0, 0]) linear_extrude(h*0.8, center = true) polygon([[-h/2, 0], [h/2, 0], [h/2, h*0.55], [0, h*0.98], [-h/2, h*0.55]]); translate([h*0.27, h*0.12, h*0.76]) cube([h*0.16, h*0.16, h*0.62], center = true); }
  for (s = [0, 1]) mirror([s, 0, 0]) piece("snowy roof", "card", "#fbfdff") difference() { rotate([90, 0, 0]) linear_extrude(h, center = true) polygon([[0, h*0.98], [h*0.64, h*0.43], [h*0.66, h*0.52], [0, h*1.1]]); if (s == 0) translate([h*0.27, h*0.12, h*0.8]) cube([h*0.165, h*0.165, h], center = true); }
  piece("door", "card", "#7a2f1d") translate([0, -h*0.4, 0]) rotate([90, 0, 0]) linear_extrude(1) { translate([-h*0.11, 0]) square([h*0.22, h*0.32]); translate([0, h*0.32]) circle(r = h*0.11); }
  for (s = [-1, 1]) piece("window", "card", "#fff0a8") translate([s*h*0.31, -h*0.4 - 0.5, h*0.32]) cube([h*0.17, 1, h*0.17], center = true);
}
for (t = [[-0.62, 0.1, 1.05], [0.42, -0.08, 1.35], [0.6, 0.24, 0.9]]) piece("tree", "hardwood", "#2f7d4a") translate([t[0]*R, t[1]*R, g + 1]) scale(t[2]*globe/120) rotate_extrude() polygon([[0, 0], [2.5, 0], [2.5, 6], [12, 6], [6, 17], [9.5, 17], [4.5, 27], [7, 27], [0, 40]]);
spin = rands(0, 360, flakes, 5); up = rands(-8, 72, flakes, 9);
for (i = [0 : flakes - 1]) piece("snowflake", "bought", "#ffffff") rotate([0, 0, spin[i]]) translate([(ri - 1.6)*cos(up[i]), 0, c + (ri - 1.6)*sin(up[i])]) sphere(d = 3.6);
