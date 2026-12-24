// Boots
// also: ankle boots, leather boots, winter boots, lace-up boots, hiking boots, walking boots
// A tough leather boot with a thick rubber sole, laces to the top and a warm turned-down cuff. This is one of the pair: make the other as its mirror image.
place("floor");
foot = 268;       // how long the foot is
wide = 102;       // how wide the foot is
high = 190;       // how high the leather part is
sole = 34;        // how thick the sole is
rows = 6;         // how many rows of laces there are
cuff = 42;        // how deep the warm cuff is
leather = 3;      // how thick the leather is
l = foot/2 + 9; w = wide/2 + leather; k = high/190; n = 40; tan = "#b5722f"; dark = "#6d3f1c";
/* The boot in slices from the sole up: how high, where its front is, where its back is, half its width. */
cuts = [[0, -l, l, w], [16*k, -l - 2, l + 2, w*1.03], [34*k, -l + 6, l + 1, w], [50*k, -l*0.76, l - 4, w*0.95], [66*k, -l*0.42, l - 9, w*0.88], [82*k, -l*0.14, l - 13, w*0.8], [102*k, l*0.05, l - 14, w*0.76], [145*k, l*0.1, l - 9, w*0.78], [high, l*0.06, l - 2, w*0.84]]; m = len(cuts);
function boot(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) let(q = cuts[j], s = sin(i*360/n)) [(q[3] + o)*cos(i*360/n)*(1 - 0.14*s), (q[1] + q[2])/2 + ((q[2] - q[1])/2 + o)*s, q[0] + (o < 0 ? (j == 0 ? -1 : j == m - 1 ? 1 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
s0 = boot(0); inside = boot(-leather); s3 = boot(leather); s4 = boot(4); s2 = boot(2); s7 = boot(7); s10 = boot(10);
module skin(p) polyhedron(p, faces);
module print(o) polygon([for (i = [0 : n - 1]) let(s = sin(i*360/n)) [(w*1.02 + o)*cos(i*360/n)*(1 - 0.14*s), (l + 1 + o)*s]]);
/* The laces are laid out flat on a board that leans halfway between the instep and the shin. */
u0 = 6; u1 = (high - cuff)*0.82; step = (u1 - u0)/(rows - 1);
module front(h) translate([0, -l*0.46, 40*k]) rotate([52, 0, 0]) translate([0, 0, -40]) linear_extrude(h) children();
module throat(o) front(200) polygon([[-10 - o, -4], [10 + o, -4], [17 + o, high*1.3], [-17 - o, high*1.3]]);
module above(z) translate([-200, -300, z]) cube([400, 600, 400]);
piece("sole", "rubber", "#2f2a26") difference() { linear_extrude(sole) print(5); translate([-200, -l*0.02, -1]) cube([400, l*0.42, sole*0.36]); for (i = [0 : 7]) translate([-200, -l + 12 + i*l*0.13, -1]) cube([400, 5, 6]); }
translate([0, 0, sole]) {
  piece("upper", "leather", tan) difference() { skin(s0); skin(inside); throat(0); }
  piece("tongue", "leather", dark) difference() { intersection() { skin(s0); throat(-0.01); } skin(inside); }
  piece("toe cap", "leather", dark) difference() { intersection() { skin(s3); translate([0, -l*1.06, 0]) scale([1, 1, 0.7]) sphere(r = l*0.5); } skin(s0); }
  piece("heel patch", "leather", dark) difference() { intersection() { skin(s3); translate([0, l*1.02, 0]) scale([1, 0.72, 1.35]) sphere(r = l*0.5); } skin(s0); above(high - cuff); }
  piece("cuff", "fleece", "#f7efdf") difference() { union() { intersection() { skin(s10); above(high - cuff); } translate([0, 0, 0]) intersection() { skin(s10); above(high - 1); } } intersection() { skin(s7); translate([-200, -300, -1]) cube([400, 600, high - 2]); } skin(inside); }
  piece("laces", "rope", "#f2c14e") difference() { intersection() { skin(s4); front(200) { for (i = [0 : rows - 1]) translate([0, u0 + i*step]) square([44, 6], center = true); for (i = [0 : rows - 2], s = [-1, 1]) hull() { translate([s*16, u0 + i*step]) circle(d = 6); translate([-s*16, u0 + (i + 1)*step]) circle(d = 6); } } } skin(s0); above(high - cuff); }
  for (i = [0 : rows - 1], s = [-1, 1]) piece("eyelet", "bought", "#c9a24a") difference() { intersection() { skin(s2); front(200) translate([s*27, u0 + i*step]) circle(d = 11); } skin(s0); above(high - cuff); }
}
