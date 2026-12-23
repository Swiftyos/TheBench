// Laundry rack
// also: clothes horse, drying rack, clothes airer, folding clothes dryer, clothes drying rack
// Two frames of round bars, hinged together at the top. Open it and hang the washing over the bars. A cord on each side stops it sliding flat.
place("floor");
width = 760;      // how wide it is
height = 1050;    // how high it is
bars = 5;         // how many bars there are on each side
spread = 24;      // how far each side leans out, degrees
leg = 40;         // how wide the legs are
bar = 15;         // how thick the bars are
holds(10, "a load of wet washing", "bar");
t = 20; zt = height - leg/2; long = (zt - leg/2)/cos(spread); step = (long - 130)/max(1, bars - 1); in = width - 2*t; cz = 0.72;
module frame(w, s, c) translate([0, 0, zt]) rotate([-s*spread, 0, 0]) {
  for (x = [-1, 1]) piece("leg", "wood", c) translate([x*(w - t)/2, 0, 0]) rotate([90, 0, 90]) linear_extrude(t, center = true) hull() { circle(d = leg); translate([0, -long]) circle(d = leg); }
  for (i = [0 : bars - 1]) piece("bar", "wood", "#f0d9a8") translate([0, 0, -60 - i*step]) rotate([0, 90, 0]) cylinder(d = bar, h = w - 4, center = true);
}
module over(x, y, z, w, front, back) translate([x, y, z]) rotate([90, 0, 90]) linear_extrude(w, center = true) { difference() { circle(d = bar + 5); circle(d = bar); translate([-40, -80]) square([80, 80]); } translate([-bar/2 - 2.5, -front]) square([2.5, front]); translate([bar/2, -back]) square([2.5, back]); }
function on(s, i) = [-s*(60 + i*step)*sin(spread), zt - (60 + i*step)*cos(spread)];
frame(width, 1, "#3f7f8c");
opens([0, 0, zt], [1, 0, 0], by = 2*spread - 3) frame(width - 2*t - 1, -1, "#3f7f8c");
for (x = [-1, 1]) { piece("hinge bolt", "bought", "#8a8d90") translate([x*(width/2 - t), 0, zt]) rotate([0, 90, 0]) cylinder(d = 8, h = 2*t + 10, center = true);
  piece("cord", "rope", "#c8553d") { p = long*cz; translate([x*(width/2 - t - 0.5), 0, zt - p*cos(spread)]) rotate([90, 0, 0]) cylinder(d = 5, h = 2*p*sin(spread) + 8, center = true); } }
a = on(1, 1); b = on(1, bars > 3 ? 3 : 2);
piece("towel", "cloth", "#e8785a") over(-in*0.2, a[0], a[1], in*0.42, height*0.36, height*0.3);
piece("cloth", "cloth", "#edae49") over(in*0.24, b[0], b[1], in*0.3, height*0.24, height*0.18);
