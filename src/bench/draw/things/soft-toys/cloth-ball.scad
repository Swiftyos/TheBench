// Cloth ball
// also: fabric ball, soft ball, baby ball, patchwork ball, rag ball
// A soft ball sewn from bright wedges of cloth, with a round patch at each end and little ribbon loops to grab.
place("hand");
across = 130;     // how wide it is
wedges = 8;       // how many wedges there are
patch = 44;       // how wide the patch at each end is
loops = 4;        // how many ribbon loops there are
ribbon = 14;      // how wide the ribbon is
cloth = 3;        // how thick the cloth is
r = across/2; w = 360/wedges; colours = ["#e4344f", "#ffd166", "#2a9d8f", "#f7f1e1", "#3f7fd1", "#f3933a", "#8a5cc2", "#8fd14f"]; cut = asin(patch/2/r);
translate([0, 0, r + cloth]) {
  piece("stuffing", "foam", "#fdfbf6") sphere(r = r - cloth);
  for (i = [0 : wedges - 1]) rotate(i*w) piece("wedge", "cotton", colours[i%8]) difference() { rotate_extrude(angle = w) intersection() { circle(r = r); translate([0, -r]) square(2*r); } sphere(r = r - cloth); for (s = [0, 1]) mirror([0, 0, s]) translate([0, 0, r*cos(cut)]) cylinder(d = 2*patch, h = r); }
  for (s = [0, 1]) mirror([0, 0, s]) piece("end patch", "felt", "#f7f1e1") difference() { intersection() { sphere(r = r + 1.5); translate([0, 0, r*cos(cut)]) cylinder(d = 2*patch, h = r); } sphere(r = r - cloth); }
  for (i = [0 : loops - 1]) piece("ribbon loop", "ribbon", colours[(2*i + 1)%8]) rotate((i + 0.5)*360/loops - 90) translate([r - 1.5, 0, 0]) linear_extrude(ribbon, center = true) difference() { hull() { translate([0, -4]) square([1, 8]); translate([22, 0]) circle(r = 9); } hull() { translate([1.5, -2.4]) square([1, 4.8]); translate([22, 0]) circle(r = 7.2); } }
}
