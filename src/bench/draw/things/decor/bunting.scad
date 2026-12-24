// Bunting
// also: flag garland, pennant banner, party flags, triangle flags
// A row of cloth triangles sewn into a folded ribbon and hung in a long curve. It goes up for birthdays, fairs and garden parties.
place("wall");
length = 1300;    // how long it is
flags = 8;        // how many flags there are
drop = 190;       // how long the flags are
sag = 170;        // how far the middle hangs down
ribbon = 24;      // how wide the ribbon is
colours = ["#e4572e", "#f2b632", "#2fa7a0", "#4a6fc0"]; pitch = (length - 90)/flags; w = pitch*0.94; n = 24;
function rise(x) = sag*pow(2*x/length, 2);   // how high the ribbon is above its lowest point
module flat(y, t) translate([0, y, 0]) rotate([90, 0, 0]) linear_extrude(t) children();
piece("folded ribbon", "ribbon", "#fbf6e8") flat(0, 4) polygon(concat([for (i = [0 : n]) let (x = (i/n - 0.5)*length) [x, rise(x) + ribbon/2]], [for (i = [n : -1 : 0]) let (x = (i/n - 0.5)*length) [x, rise(x) - ribbon/2]]));
for (i = [0 : flags - 1]) { x = (i - (flags - 1)/2)*pitch; a = atan(8*sag*x/length/length); translate([x, 0, rise(x)]) rotate([0, -a, 0]) {
  piece("flag", "cotton", colours[i % 4]) flat(2, 2) polygon([[-w/2, ribbon*0.3], [w/2, ribbon*0.3], [0, -drop]]);
  if (i % 2 == 1) for (q = [[-0.2, -0.24], [0.2, -0.24], [0, -0.52]]) piece("spot", "cotton", "#fbf6e8") flat(0, 1.5) translate([q[0]*w, q[1]*drop]) circle(d = w*0.17);
} }
for (s = [-1, 1]) translate([s*(length/2 - 6), 0, sag]) {
  for (q = [-1, 1]) piece("ribbon tail", "ribbon", "#fbf6e8") translate([0, 0, -ribbon*0.3]) rotate([0, q*13 - s*8, 0]) flat(-4, 1.5) polygon([[-7, 0], [7, 0], [7, -drop*0.6], [0, -drop*0.54], [-7, -drop*0.6]]);
  piece("hook", "bought", "#a9adb1") translate([0, 0, 0]) { rotate([90, 0, 0]) translate([0, 0, -14]) cylinder(d = 5, h = 26); translate([0, -12, 0]) sphere(d = 11); translate([0, 14, 0]) rotate([90, 0, 0]) cylinder(d = 18, h = 3); }
}
