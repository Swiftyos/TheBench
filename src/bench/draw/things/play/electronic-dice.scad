// Electronic dice
// also: electronic die, light-up dice, digital dice, LED dice
// Shake it and the lights race round, then one side stays lit to show your number. A little tilt sensor inside feels the shake.
place("desk");
size = 84;        // how big it is
corner = 12;      // how round the corners are
wall = 2.4;       // how thick the walls are
light = 11;       // how big the lights are
spread = 22;      // how far apart the lights are
z = max(size, 80); c = min(corner, 20); p = min(spread, (z/2 - c/2 - light/2)); k = z/2;
spots = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
module round_box(o) hull() for (x = [-1, 1], y = [-1, 1], q = [-1, 1]) translate([x*(k - c), y*(k - c), q*(k - c)]) sphere(r = c + o, $fn = 24);
module lights(n, col) for (s = spots[n]) piece("LED", "bought", col) translate([s[0]*p, s[1]*p, k]) { translate([0, 0, -8]) cylinder(d = light - 2, h = 8.5); scale([1, 1, 0.45]) sphere(d = light); }
translate([0, 0, k]) {
  piece("dice", "printed plastic", "#f5f2ea") difference() { round_box(0); round_box(-wall); translate([0, 0, -k]) linear_extrude(2*wall, center = true) square(z - 2*c + 4, center = true); }
  piece("bottom lid", "printed plastic", "#ff7a3d") translate([0, 0, -k]) linear_extrude(3.2) square(z - 2*c + 3.4, center = true);
  lights(5, "#ff4a3d");
  rotate([90, 0, 0]) lights(3, "#ff4a3d");
  rotate([90, 0, -90]) lights(6, "#ff4a3d");
  rotate([90, 0, 90]) lights(1, "#ff4a3d");
  rotate([90, 0, 180]) lights(4, "#ff4a3d");
  piece("battery box", "bought", "#3a3f47") translate([0, 0, -k + 3.2 + 8]) cube([58, 31, 16], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, 0, -k + 19.2 + 4]) cube([51, 21, 8], center = true);
  piece("tilt sensor", "bought", "#ffc53d") translate([0, 0, -k + 27.2 + 5]) cube([14, 14, 10], center = true);
}
