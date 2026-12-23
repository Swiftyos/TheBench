// Quilt
// also: patchwork quilt, patchwork blanket, bedspread, baby quilt, coverlet
// Squares of leftover cloth sewn into a big top, with soft wadding inside, a plain back and a bound edge.
place("floor");
width = 1300;     // how wide it is
long = 1700;      // how long it is
across = 6;       // how many patches there are across
border = 90;      // how wide the plain border is
binding = 25;     // how wide the binding round the edge is
wadding = 10;     // how thick the wadding is
cloth = 3;        // how thick each layer of cloth is
in = width - 2*border; p = in/across; rows = max(1, round((long - 2*border)/p)); q = (long - 2*border)/rows;
colours = ["#d1495b", "#edae49", "#00798c", "#f4ecd8", "#30638e", "#66a182", "#f28482"]; z = cloth + wadding;
module sheet(o, h) translate([o - width/2, o - long/2, 0]) cube([width - 2*o, long - 2*o, h]);
/* Each patch puffs up in the middle: the wadding fills it, and the cloth lies over it. */
module puff(h) hull() { translate([p*0.01, q*0.01, 0]) cube([p*0.98, q*0.98, h - 0.01]); translate([p*0.1, q*0.1, 0]) cube([p*0.8, q*0.8, h + 5]); translate([p*0.24, q*0.24, 0]) cube([p*0.52, q*0.52, h + 8]); }
module gem(h) linear_extrude(h) polygon([[p/2, q*0.14], [p*0.86, q/2], [p/2, q*0.86], [p*0.14, q/2]]);
piece("back", "cotton", "#30638e") sheet(binding, cloth);
piece("wadding", "foam", "#faf8f2") { translate([0, 0, cloth]) sheet(cloth, wadding); for (i = [0 : across - 1], j = [0 : rows - 1]) translate([-in/2 + i*p, -long/2 + border + j*q, z - 1]) puff(1.01); }
piece("binding", "cotton", "#d1495b") difference() { sheet(0, z + cloth); translate([0, 0, -1]) sheet(binding, 2*z); translate([0, 0, cloth]) sheet(cloth, wadding); }
piece("border", "cotton", "#f4ecd8") translate([0, 0, z]) difference() { sheet(binding, cloth); translate([0, 0, -1]) sheet(border, 2*z); }
for (i = [0 : across - 1], j = [0 : rows - 1]) translate([-in/2 + i*p, -long/2 + border + j*q, z]) {
  piece("patch", "cotton", colours[(i*3 + j*5)%7]) difference() { union() { cube([p, q, cloth]); puff(cloth); } translate([0, 0, -1]) puff(1.01); if ((i + j)%2) gem(60); }
  if ((i + j)%2) piece("diamond", "cotton", colours[(i*3 + j*5 + 2)%7]) difference() { intersection() { puff(cloth); gem(60); } translate([0, 0, -1]) puff(1.01); }
}
