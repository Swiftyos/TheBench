// Spectroscope
// also: spectrometer, DVD spectroscope, diffraction spectroscope, light splitter, rainbow viewer
// Light comes in through a thin slit and hits a piece of an old disc, which splits it into its colours. Look in from the top and read them off the scale.
place("desk");
long = 240;       // how long the box is
wide = 130;       // how wide the box is
high = 96;        // how high the box is
card = 3;         // how thick the cardboard is
window = 76;      // how wide the window is
slit = 2;         // how wide the slit is
in = wide - 2*card; blue = "#24396d"; steel = "#c9ccd0"; dark = "#1d2126"; yw = long/2 - card - 46; rainbow = ["#6b2fb3", "#2f55d0", "#22a7d8", "#2faa4a", "#f2d230", "#f28a1f", "#d92b26"];
piece("box", "cardboard", blue) translate([0, 0, (high - card)/2]) difference() { cube([wide, long, high - card], center = true); translate([0, 0, card]) cube([in, long - 2*card, high], center = true); translate([0, -long/2, 0]) cube([wide*0.5, 20, 14], center = true); }
piece("lid", "cardboard", blue) translate([0, 0, high - card]) linear_extrude(card) difference() { square([wide, long], center = true); translate([0, yw]) square([window, 70], center = true); }
for (s = [-1, 1]) piece("slit plate", "aluminium", steel) translate([0, -long/2 - 0.75, (high - card)/2 + s*(slit/2 + 9)]) cube([wide*0.62, 1.5, 18], center = true);
piece("disc rest", "wood", "#c79a63") translate([0, long/2 - card - 20, card]) rotate([90, 0, 90]) linear_extrude(in*0.5, center = true) polygon([[-40, 0], [20, 0], [20, 60*0.9], [14, 60*0.9]]);
translate([0, long/2 - card - 33, card + 27]) rotate([45, 0, 0]) {
  piece("piece of a disc", "bought", "#e4e8ee") linear_extrude(1.2) intersection() { difference() { translate([0, -46]) circle(d = 120); translate([0, -46]) circle(d = 30); } translate([0, 4]) square([80, 74], center = true); }
}
for (s = [-1, 1]) piece("window frame", "cardboard", dark) translate([s*(window/2 + 5), yw, high]) linear_extrude(12) square([10, 90], center = true);
for (s = [-1, 1]) piece("window frame", "cardboard", dark) translate([0, yw + s*40, high]) linear_extrude(12) square([window, 10], center = true);
for (i = [0 : 6]) piece("colour scale", "paper", rainbow[i]) translate([(i - 3)*in/7.4, -long*0.2, high]) linear_extrude(1) square([in/7.4, long*0.2], center = true);
piece("scale numbers", "paper", "#f4f1e8") translate([0, -long*0.2 + long*0.115, high]) linear_extrude(1) for (i = [0 : 3]) translate([(i - 1.5)*in/3.9, 0]) text(str(400 + 100*i), size = 10, halign = "center");
piece("name", "paper", "#f4f1e8") translate([0, -long*0.44, high]) linear_extrude(1) text("LIGHT IN", size = 12, halign = "center");
