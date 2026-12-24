// Wood carving knife
// also: whittling knife, carving knife, sloyd knife, craft knife
// A short stiff blade in a fat handle that fills your hand, for whittling spoons and little animals. The leather sleeve keeps the edge safe.
place("hand");
length = 190;     // how long it is
blade = 72;       // how long the blade is
deep = 19;        // how deep the blade is
steel = 3;        // how thick the steel is
grip = 32;        // how thick the handle is
yt = -length/2; yh = yt + blade; H = length - blade;
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module oval(a, b) scale([1, b/a]) circle(d = a);
piece("blade", "steel", "#ccd2d8") intersection() {
  side(steel) polygon(concat([[yh + H*0.6, deep*0.2], [yh, deep*0.2], [yh - 4, deep/2]], [[yt + blade*0.45, deep/2]], [for (i = [0 : 8]) let (t = i/8) [yt + blade*0.45*(1 - t), deep/2 - deep*0.55*pow(t, 2)]], [[yt + 5, -deep*0.28], [yt + 16, -deep/2], [yh - 4, -deep/2], [yh, -deep*0.2], [yh + H*0.6, -deep*0.2]]));
  rotate([90, 0, 0]) linear_extrude(900, center = true) polygon([[-steel/2, 40], [steel/2, 40], [steel/2, -deep*0.12], [0.2, -deep/2 - 0.1], [-0.2, -deep/2 - 0.1], [-steel/2, -deep*0.12]]);
}
piece("brass collar", "brass", "#d9b34a") translate([0, yh - 1, 0]) rotate([-90, 0, 0]) difference() { linear_extrude(9) oval(grip*0.56, grip*0.76); translate([0, 0, 1]) linear_extrude(20) oval(grip*0.48, grip*0.68); }
piece("handle", "hardwood", "#b5713a") translate([0, yh, 0]) rotate([-90, 0, 0]) loft([0, 8, 9, H*0.3, H*0.62, H*0.88, H - 3, H], smooth = false) { oval(grip*0.48, grip*0.68); oval(grip*0.48, grip*0.68); oval(grip*0.6, grip*0.8); oval(grip*0.74, grip*0.94); oval(grip*0.78, grip); oval(grip*0.74, grip*1.02); oval(grip*0.62, grip*0.86); oval(grip*0.4, grip*0.6); }
