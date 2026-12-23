// Baby booties
// also: baby shoes, knitted booties, crochet booties, baby slippers, newborn booties
// Two tiny knitted boots with soft felt soles. A ribbon keeps them on, and ties the pair together.
place("desk");
foot = 105;       // how long each foot is
wide = 56;        // how wide each foot is
cuff = 34;        // how high the turned cuff is
ribbon = 9;       // how wide the ribbon is
apart = 82;       // how far apart the two stand
knit = 3;         // how thick the knitting is
l = foot/2; w = wide/2; n = 32; pale = "#fff6e6"; mint = "#7cc6b4"; pink = "#ef7f98"; top = 48 + cuff;
/* A bootie in slices from the sole up: how high, where its front is, where its back is, half its width. */
cuts = [[0, -l, l, w*0.96], [9, -l - 2, l + 1, w*1.06], [22, -l + 3, l, w*1.03], [33, -l*0.68, l - 2, w*0.94], [42, -l*0.3, l - 5, w*0.85], [48, -l*0.08, l - 7, w*0.8], [48 + ribbon, -l*0.08, l - 7, w*0.8], [top, -l*0.16, l - 2, w*0.92]]; m = len(cuts);
function boot(o) = [for (j = [0 : m - 1], i = [0 : n - 1]) let(q = cuts[j], s = sin(i*360/n)) [(q[3] + o)*cos(i*360/n)*(1 - 0.14*s), (q[1] + q[2])/2 + ((q[2] - q[1])/2 + o)*s, q[0] + (o < 0 ? (j == 0 ? -1 : j == m - 1 ? 1 : 0) : 0)]];
faces = concat([[for (i = [0 : n - 1]) i]], [for (j = [0 : m - 2], i = [0 : n - 1]) let(p = j*n, q = (i + 1)%n) [p + i, p + n + i, p + n + q, p + q]], [[for (i = [n - 1 : -1 : 0]) (m - 1)*n + i]]);
s0 = boot(0); inside = boot(-knit); s1 = boot(1.6); s2 = boot(2.6); front = -l*0.08;
module skin(p) polyhedron(p, faces);
module zone(a, b) translate([-200, -200, a]) cube([400, 400, b - a]);
for (s = [-1, 1]) translate([s*apart/2, 0, 0]) {
  piece("sole", "felt", mint) linear_extrude(4) polygon([for (i = [0 : n - 1]) let(q = sin(i*360/n)) [w*0.96*cos(i*360/n)*(1 - 0.14*q), l*q]]);
  translate([0, 0, 4]) {
    piece("foot", "wool", pale) difference() { skin(s0); skin(inside); zone(48 + ribbon, top + 5); }
    for (i = [0 : 2]) piece("stripe", "yarn", mint) difference() { intersection() { skin(s1); zone(5 + i*9, 9.5 + i*9); } skin(s0); }
    piece("cuff", "wool", mint) difference() { skin(s0); skin(inside); zone(-5, 48 + ribbon); }
    piece("ribbon", "ribbon", pink) difference() { intersection() { skin(s2); zone(48, 48 + ribbon); } skin(s0); }
    piece("bow", "ribbon", pink) translate([0, front - 6.5, 48 + ribbon/2]) { cube([8, 8, 9], center = true); for (t = [-1, 1]) { translate([t*15, 0, 2]) rotate([90, 0, 0]) linear_extrude(5, center = true) difference() { scale([1.5, 1]) circle(d = 17); scale([1.5, 1]) circle(d = 11.5); } hull() { cube([6, 4, 5], center = true); translate([t*15, -4, -18]) cube([6, 3, 5], center = true); } } }
  }
}
b = apart/2 - w*0.8 - 1.6; piece("joining ribbon", "ribbon", pink) for (i = [-6 : 5]) hull() for (q = [i, i + 1]) translate([q*b/6, l*0.36, 52 + ribbon/2 - 14*(1 - q*q/36)]) cube([0.6, 6, 2], center = true);
