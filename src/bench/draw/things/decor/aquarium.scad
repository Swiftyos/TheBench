// Aquarium
// also: fish tank, tropical fish tank, glass tank, goldfish tank
// Five sheets of glass stuck together with silicone, on a flat base, ready to fill with water. The lid has an LED strip in it, and keeps the fish in and the dust out.
place("desk");
length = 450;     // how long the tank is
depth = 240;      // how deep the tank is
height = 290;     // how high the glass is
glass = 8;        // how thick the glass is
gravel = 45;      // how deep the gravel is
fish = 4;         // how many fish there are
holds(25, "the water", "bottom glass");
L = length; D = depth; H = height; g = glass; b = 18; full = H - 30; black = "#22252b"; c = ["#ff7a1a", "#ffd21f", "#ff4f6e", "#36b8e8"];
function x(i) = -L*0.42 + i*L*0.14;   // where each plant stands, and how high it is
function tall(i) = full*(0.36 + 0.36*((i*3) % 4)/3);
piece("base", "plywood", black) translate([-L/2 - 12, -D/2 - 12, 0]) cube([L + 24, D + 24, b]);
translate([0, 0, b]) {
  piece("bottom glass", "glass", "#b4d6da") translate([-L/2, -D/2, 0]) cube([L, D, g]);
  for (y = [-1, 1]) piece(y < 0 ? "front glass" : "back glass", "glass", "#b4d6da") translate([-L/2, y*(D - g)/2 - g/2, g]) cube([L, g, H - g]);
  for (x = [-1, 1]) piece("side glass", "glass", "#b4d6da") translate([x*(L - g)/2 - g/2, -D/2 + g, g]) cube([g, D - 2*g, H - g]);
  piece("gravel", "stone", "#d9b98a") translate([0, 0, g]) rotate([90, 0, 90]) linear_extrude(L - 2*g, center = true) polygon([[-D/2 + g, 0], [D/2 - g, 0], [D/2 - g, gravel*1.4], [0, gravel], [-D/2 + g, gravel*0.7]]);
  for (i = [0 : 6]) piece("water plant", "plants", "#3f9b45") translate([x(i), D*0.28, gravel]) for (a = [0, 60, 120]) rotate(a) rotate([90, 0, 0]) linear_extrude(2.5, center = true) for (s = [-1, 1]) polygon(concat([for (j = [0 : 5]) [s*(2 + j*4) + 5*sin(j*75) - 7 + j, j*tall(i)/6]], [[s*28, tall(i)]], [for (j = [5 : -1 : 0]) [s*(2 + j*4) + 5*sin(j*75) + 7 - j, j*tall(i)/6]]));
  piece("clay arch", "clay", "#a3603c") translate([L*0.2, -D*0.08, gravel*0.86]) rotate([90, 0, 24]) linear_extrude(50, center = true) difference() { union() { circle(d = 110); translate([-55, -12]) square([110, 14]); } circle(d = 70); translate([-90, -60]) square([180, 52]); }
  for (i = [0 : fish - 1]) { p = 1 + (i*2) % 5; s = i % 2 == 0 ? 1 : -1; translate([x(p) + s*10, D*0.28 - 30, gravel + tall(p)*0.62]) rotate(s*12) scale([s, 1, 1]) { piece("fish", "bought", c[i % 4]) { scale([1.5, 0.55, 1]) sphere(d = 38, $fn = 24); translate([24, 0, 0]) rotate([90, 0, 0]) linear_extrude(4, center = true) polygon([[-6, 0], [22, 20], [15, 0], [22, -20]]); rotate([90, 0, 0]) linear_extrude(4, center = true) polygon([[-10, 14], [2, 31], [17, 26], [14, 10]]); } for (y = [-1, 1]) piece("fish eye", "bought", "#ffffff") translate([-18, y*7.6, 4]) sphere(d = 8, $fn = 12); for (y = [-1, 1]) piece("fish pupil", "bought", "#15171b") translate([-20, y*10.6, 4]) sphere(d = 4, $fn = 10); piece("white band", "bought", "#ffffff") rotate([0, 90, 0]) difference() { scale([1, 0.55, 1.5]) sphere(d = 39.4, $fn = 24); translate([-50, -50, 2]) cube(100); translate([-50, -50, -106]) cube(100); } } }
}
translate([0, 0, b + H]) { piece("lid", "printed plastic", black) difference() { translate([-L/2 - 6, -D/2 - 6, -12]) cube([L + 12, D + 12, 42]); translate([-L/2 - 0.5, -D/2 - 0.5, -13]) cube([L + 1, D + 1, 13]); translate([-L/2 + 10, -D/2 + 10, -1]) cube([L - 20, D - 20, 26]); }
  piece("LED strip", "bought", "#ffffff") translate([-L*0.4, -5, 22]) cube([L*0.8, 10, 3]); piece("feeding flap", "printed plastic", "#e4372e") translate([L*0.1, -D/2 + 10, 30]) cube([110, 60, 3]); }
