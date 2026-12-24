// Rolling pin
// also: pastry roller, dough roller, baker's pin
// A thick wooden roller that spins on a steel rod between two turned handles, for rolling dough flat.
place("hand");
roller = 270;     // how long the roller is
thick = 62;       // how thick the roller is
handle = 105;     // how long each handle is
grip = 30;        // how thick the handles are
rod = 10;         // how thick the steel rod is
function curve(p, n = 6) = concat([for (i = [0 : len(p) - 2], k = [0 : n - 1]) let (t = k/n, a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(len(p) - 1, i + 2)]) (b*2 + (c - a)*t + (a*2 - b*5 + c*4 - d)*t*t + (b*3 - a - c*3 + d)*t*t*t)/2], [p[len(p) - 1]]);
R = thick/2; g = grip/2; h = handle;
translate([0, 0, R]) rotate([0, 90, 0]) {
  turns([0, 0, 0], [0, 0, 1]) piece("roller", "hardwood", "#d9a866") rotate_extrude() polygon([[rod/2 + 0.2, -roller/2], [R - 5, -roller/2], [R - 1, -roller/2 + 2], [R, -roller/2 + 6], [R, roller/2 - 6], [R - 1, roller/2 - 2], [R - 5, roller/2], [rod/2 + 0.2, roller/2]]);
  piece("rod", "steel", "#b9bec5") cylinder(d = rod, h = roller + handle*1.3, center = true);
  for (s = [-1, 1]) piece("handle", "hardwood", "#b5402b") rotate([s > 0 ? 0 : 180, 0, 0]) translate([0, 0, roller/2 + 1]) rotate_extrude() polygon(concat([[0, 0]], curve([[g*0.9, 0], [g*0.95, 4], [g*0.62, h*0.12], [g*0.8, h*0.3], [g, h*0.55], [g*0.84, h*0.8], [g*0.66, h*0.88], [g*0.8, h*0.95], [g*0.5, h], [0, h]])));
}
