// Charm bracelet
// also: chain bracelet, charm chain, bracelet with charms
// A chain of links for the wrist, with little coloured charms that hang from small rings.
place("body");
wrist = 200;      // how far it is round the chain
links = 26;       // how many links there are
charms = 5;       // how many charms there are
charm = 17;       // how big the charms are
wire = 2;         // how thick the links are
thick = 3;        // how thick the charms are
r = wrist/6.283; m = 2*ceil(links/2); step = 360/m; pitch = 2*r*sin(step/2); long = pitch + 2*wire + 0.3; gold = "#e0b13c"; drop = charm*1.15 + 10;
/* One link: a long ring that lies along the chain. */
module link() linear_extrude(wire, center = true) difference() { hull() for (s = [-1, 1]) translate([s*(long/2 - 3.4), 0]) circle(d = 6.8); hull() for (s = [-1, 1]) translate([s*(long/2 - 3.4), 0]) circle(d = 6.8 - 2*wire); }
translate([0, 0, drop]) {
  piece("chain", "bought", gold) for (i = [0 : m - 1]) rotate(i*step - 90) translate([0, r, 0]) rotate([i%2 ? 90 : 0, 0, 0]) link();
  /* The charms hang from the upright links, front first and then to both sides. */
  for (i = [0 : charms - 1]) { k = (i%2 ? 1 : -1)*ceil(i/2); rotate((m%4 ? 0 : step) + k*2*step) translate([0, -r, 0]) {
    piece("small ring", "bought", gold) translate([0, 0, -5.2]) rotate([0, 90, 0]) rotate_extrude() translate([3, 0]) circle(d = 1.4);
    translate([0, 0, -8]) rotate([90, 0, 0]) translate([0, 0, -thick/2]) charm_(i%5);
  } }
}
module hung(name, col) piece(name, "acrylic", col) linear_extrude(thick) difference() { union() { children(); circle(d = 6); } circle(d = 2.8); }
module charm_(k) { c = charm/2;
  if (k == 0) hung("heart", "#e4344f") translate([0, -c]) { for (s = [-1, 1]) translate([s*c*0.46, 0.2*c]) circle(r = c*0.6); polygon([[-c*0.98, -0.02*c], [0, 0.4*c], [c*0.98, -0.02*c], [0, -c*1.15]]); }
  if (k == 1) hung("star", "#ffd23f") translate([0, -c*1.02]) polygon([for (i = [0 : 9]) (i%2 ? c*0.52 : c*1.12)*[sin(i*36), cos(i*36)]]);
  if (k == 2) hung("moon", "#5aa9e6") translate([0, -c]) difference() { circle(r = c); translate([c*0.55, c*0.1]) circle(r = c*0.78); }
  if (k == 3) hung("leaf", "#37b36b") translate([0, -c*1.05]) intersection() { translate([-c*0.7, 0]) circle(r = c*1.3); translate([c*0.7, 0]) circle(r = c*1.3); }
  if (k == 4) hung("flower", "#f28ab2") translate([0, -c]) { circle(r = c*0.4); for (i = [0 : 4]) rotate(i*72) translate([0, c*0.6]) circle(r = c*0.42); }
}
