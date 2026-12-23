// Hammock stand
// also: hammock frame, hammock with stand, free-standing hammock
// Two leaning arms on a long plank hold a hammock up without any trees. The braces take the pull.
place("outside");
span = 3200;      // how far apart the hooks are
height = 1250;    // how high the hooks are
sag = 480;        // how high the lowest part of the hammock is
cloth_wide = 1000;// how wide the hammock is
foot = 1100;      // how wide the feet are
plank = 150;      // how wide the long plank is
thick = 47;       // how thick the wood is
holds(110, "a person", "hammock");
xh = span/2 - 40; zh = height - 30; b = span*0.31; c = (zh - sag)/(b*b + 2*b*(xh - b)); zb = sag + c*b*b; base = 75; xa = span*0.27; lean = (span/2 - xa)/(height + 40 - base); w = 120;
function X(z) = xa + (z - base)*lean;
function dip(x) = sag + c*x*x;
module flat() rotate([90, 0, 0]) linear_extrude(thick, center = true) children();
module line(p, q, d) { v = q - p; translate(p) rotate([0, acos(v[2]/norm(v)), atan2(v[1], v[0])]) cylinder(d = d, h = norm(v)); }
module sheet(k, w, t, up) rotate([90, 0, 0]) linear_extrude(w, center = true) polygon(concat([for (i = [-k : k]) [i*b/10, up + dip(i*b/10)]], [for (i = [k : -1 : -k]) [i*b/10, up + t + dip(i*b/10)]]));
piece("long plank", "wood", "#c08a50") translate([0, thick, base + plank/2]) cube([2*xa + 2*w + 60, thick, plank], center = true);
for (s = [-1, 1]) {
  piece("foot", "wood", "#8a5a34") translate([s*(xa + 60), 0, base/2]) cube([100, foot, base], center = true);
  piece("arm", "wood", "#b07a45") flat() polygon([[s*X(base), base], [s*(X(base) + w), base], [s*(X(height + 40) + w*0.6), height + 40], [s*(X(height + 40) - w*0.4), height + 40 - w*0.3]]);
  piece("brace", "wood", "#b07a45") flat() polygon([[s*(xa - 500), base], [s*(xa - 350), base], [s*X(540), 540], [s*X(660), 660]]);
  piece("hook", "bought", "#8d9298") { line([s*(xh + 60), 0, zh], [s*(xh + 4), 0, zh], 12); translate([s*(xh - 16), 0, zh]) rotate([90, 0, 0]) rotate_extrude() translate([20, 0]) circle(d = 10); }
  piece("spreader bar", "wood", "#d9b27c") translate([s*b, 0, zb]) rotate([90, 0, 0]) cylinder(d = 30, h = cloth_wide + 90, center = true);
  for (i = [-2 : 2]) piece("cord", "rope", "#f4efe2") line([s*(b + 14), i*cloth_wide*0.23, zb + 9], [s*(xh - 38), i*4, zh], 6);
}
piece("hammock", "cloth", "#d1432f") sheet(10, cloth_wide, 3, 0);
for (i = [-1, 1]) piece("stripe", "cloth", "#f3c623") translate([0, i*cloth_wide*0.3, 0]) sheet(9, cloth_wide*0.13, 2, 3);
