// Socks
// also: sock, pair of socks, knitted socks, wool socks
// A pair of knitted socks with a ribbed cuff, and a heel and toe in another colour. A ribbon keeps the two together.
place("body");
foot = 260;       // how long the foot is
wide = 92;        // how wide the foot is
leg = 230;        // how high the leg is
cuff = 55;        // how high the ribbed cuff is
ribbon = 22;      // how wide the ribbon is
knit = 3;         // how thick the knitting is
w = wide/2; back = foot/2 - w - 4; mid = w + 3.5;
module sock(o) { hull() { translate([0, foot/2 - w, w]) sphere(r = w + o); translate([0, back, leg - (o < 0 ? 0 : 1)]) cylinder(r = w + o, h = 1 - o); translate([0, foot/2 - w - 30, w + 25]) sphere(r = w + o); }
  hull() { translate([0, foot/2 - w, w]) sphere(r = w + o); translate([0, foot/2 - w - 30, w + 25]) sphere(r = w + o); translate([0, -foot/2 + w*0.8, w*0.62]) scale([1, 0.9, 0.7]) sphere(r = w*0.86 + o); translate([0, -foot*0.2, w*0.8]) scale([1, 1, 0.8]) sphere(r = w + o); } }
module heel() translate([0, foot/2, 10]) rotate([-45, 0, 0]) cube([4*w, 90, 90], center = true);
module toe() translate([-2*w, -foot/2 - 50, -10]) cube([4*w, 105, 200]);
for (s = [-1, 1]) translate([s*mid, 0, 0]) {
  piece("sock", "wool", "#3d5a80") difference() { sock(0); sock(-knit); heel(); toe(); }
  piece("heel", "wool", "#ee6c4d") difference() { intersection() { sock(0); heel(); } sock(-knit); }
  piece("toe", "wool", "#ee6c4d") difference() { intersection() { sock(0); toe(); } sock(-knit); }
  piece("cuff", "wool", "#98c1d9") translate([0, back, leg]) linear_extrude(cuff) difference() { polygon([for (i = [0 : 95]) (w + (i%4 < 2 ? 1.5 : -0.5))*[cos(i*3.75), sin(i*3.75)]]); circle(r = w - knit); }
}
module round_both(o) hull() for (s = [-1, 1]) translate([s*mid, back]) circle(r = w + o);
z = leg*0.72;
piece("ribbon", "ribbon", "#f4d35e") { translate([0, 0, z]) linear_extrude(ribbon) difference() { round_both(1.6); round_both(0); }
  translate([0, back - w - 1, z + ribbon/2]) { rotate([90, 0, 0]) cylinder(r = 9, h = 12); for (s = [-1, 1]) translate([s*5, -5, 0]) { rotate([90, 0, 0]) linear_extrude(4, center = true) polygon([[0, -5], [s*40, -20], [s*40, 20], [0, 5]]); rotate([90, 0, 0]) linear_extrude(3) polygon([[0, 0], [s*16, -58], [s*30, -52], [s*8, 4]]); } } }
