// Magic wand
// also: fairy wand, star wand, princess wand, wizard wand
// A star on a stick, with ribbons that fly about when you wave it.
place("hand");
star = 130;       // how wide the star is
stick = 330;      // how long the stick is
thick = 10;       // how thick the stick is
ribbons = 6;      // how many ribbons there are
ribbon = 190;     // how long the ribbons are
board = 9;        // how thick the star is
r = star/2; colours = ["#ef476f", "#4db6e2", "#ffd23f", "#8a5cc2", "#37b36b"]; z = stick + r*0.55; s = thick/2;
module flat(d, t) translate([0, d, z]) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
module shape(q) polygon([for (i = [0 : 9]) (i%2 ? 0.5 : 1)*q*[sin(i*36), cos(i*36)]]);
module rod() cylinder(d = thick, h = stick + 28);
piece("star", "plywood", "#ffcf3f") difference() { flat(0, board) offset(3) shape(r - 4); rod(); }
for (d = [-1, 1]) piece("small star", "plywood", "#fff4c2") flat(d*(board/2 + 1.5), 3) offset(2) shape(r*0.58);
for (d = [-1, 1]) piece("middle star", "felt", "#ef476f") flat(d*(board/2 + 4), 2) shape(r*0.32);
piece("stick", "wood", "#f7a8bf") rod();
/* A second colour winds round the stick. */
piece("winding ribbon", "ribbon", "#ffffff") difference() { translate([0, 0, 30]) linear_extrude(stick - 90, twist = -360*(stick - 90)/70, slices = 90) for (a = [0, 180]) rotate(a) translate([s - 0.5, 0]) square([2, 7], center = true); rod(); }
piece("end knob", "wood", "#ffcf3f") difference() { translate([0, 0, -4]) sphere(d = thick*2.1); rod(); }
zb = stick - r*0.36; piece("bow", "ribbon", "#ef476f") difference() { translate([0, 0, zb]) { cylinder(r = s + 5, h = 13, center = true); for (d = [-1, 1]) translate([d*22, -s - 1, 2]) rotate([90, 0, 0]) linear_extrude(8, center = true) difference() { scale([1.35, 1]) circle(r = 15); scale([1.35, 1]) circle(r = 11.5); } } rod(); }
/* Each ribbon hangs from the bow in gentle waves. */
for (i = [0 : ribbons - 1]) let(a = 30 + i*360/ribbons, l = ribbon*(1 - 0.18*(i%3)), w = 12) piece("ribbon", "ribbon", colours[i%5]) rotate(a) translate([s + 5.8, 0, zb]) rotate([90, 0, 0]) linear_extrude(w, center = true) polygon(concat([for (j = [0 : 24]) let(t = j/24) [70*t*(1 - 0.35*t) + 9*t*sin(t*640), 5 - l*t]], [for (j = [24 : -1 : 0]) let(t = j/24) [70*t*(1 - 0.35*t) + 9*t*sin(t*640) - 1.6, 5 - l*t]]));
