// Mittens
// also: pair of mittens, knitted mittens, wool mittens, winter mittens
// Two warm knitted mittens on a long cord that runs through the sleeves, so neither gets lost.
place("hung");
hand = 100;       // how wide each mitten is
length = 175;     // how long the hand part is
thumb = 72;       // how long the thumb is
cuff = 65;        // how high the ribbed cuff is
cord = 260;       // how high the cord loops up
knit = 3;         // how thick the knitting is
w = hand/2; d = w*0.56; apart = hand*0.95; top = length + cuff; band = length*0.2;
module mitt(o) { hull() { translate([0, 0, w*0.86]) scale([1, 0.56, 0.86]) sphere(r = w + o); translate([0, 0, length - 1]) scale([1, 0.62, 1]) cylinder(r = w*0.8 + o, h = 1 - (o < 0 ? o : 0)); }
  hull() { translate([w*0.36, 0, length*0.7]) sphere(r = w*0.4 + o); translate([w*1.08, 0, length*0.7 - thumb*0.62]) sphere(r = w*0.31 + o); } }
module zone(a, b) translate([-200, -200, a]) cube([400, 400, b - a]);
module heart(s) polygon([for (t = [0 : 12 : 348]) s/34*[16*pow(sin(t), 3), 13*cos(t) - 5*cos(2*t) - 2*cos(3*t) - cos(4*t)]]);
for (s = [0, 1]) mirror([s, 0, 0]) translate([-apart, 0, 0]) mirror([1, 0, 0]) {
  piece("mitten", "wool", "#c8323c") difference() { mitt(0); mitt(-knit); zone(length - band*1.5, length - band*0.7); translate([0, 0, length*0.44]) rotate([90, 0, 0]) linear_extrude(100) heart(w*0.95); }
  piece("stripe", "wool", "#f7efdc") difference() { intersection() { mitt(0); zone(length - band*1.5, length - band*0.7); } mitt(-knit); }
  piece("heart", "wool", "#f7efdc") difference() { intersection() { mitt(0); translate([0, 0, length*0.44]) rotate([90, 0, 0]) linear_extrude(100) heart(w*0.95); } mitt(-knit); }
  piece("cuff", "wool", "#f7efdc") translate([0, 0, length]) linear_extrude(cuff) difference() { polygon([for (i = [0 : 71]) (w*0.8 + (i%4 < 2 ? 1.6 : -0.4))*[cos(i*5), 0.62*sin(i*5)]]); scale([1, (w*0.8*0.62 - knit)/(w*0.8 - knit)]) circle(r = w*0.8 - knit); }
}
x = apart; m = 24;
piece("cord", "yarn", "#c8323c") for (i = [0 : m - 1]) hull() for (q = [i, i + 1]) let(t = q*180/m) translate([-x*cos(t), w*0.8*0.62 + 3, top - 14 + (cord + 14)*pow(sin(t), 0.8)]) sphere(d = 6);
