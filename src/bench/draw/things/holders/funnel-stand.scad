// Funnel stand
// also: funnel holder, bottle filling stand, pour stand, filter stand, coffee dripper stand
// An arm holds a funnel over a bottle, so both your hands are free to pour. The arm slides up the post to suit the bottle.
place("desk");
base = 170;       // how wide the base is
bottle = 190;     // how high the bottle is
funnel = 120;     // how wide the funnel is
post = 25;        // how thick the post is
thick = 22;       // how thick the wood is
raise = 70;       // how far the arm goes up, mm
holds(1, "a full funnel", "arm");
py = 68; zb = 27; zn = zb + bottle; za = zn + 34; hr = funnel*0.27; r = funnel/2; zc = za + thick; rs = 9; sl = 1.15; H = zc + raise + 26;
module cone(o) polygon([[rs - 3 + o, zn - 20], [rs + o, zc - (hr - rs)*sl], [hr + o, zc], [r + o, zc + (r - hr)*sl], [r + o, zc + (r - hr)*sl + 10], [0, zc + (r - hr)*sl + 10], [0, zn - 20]]);
piece("base", "hardwood", "#a9713b") translate([0, 12, 0]) difference() { linear_extrude(zb) offset(20) square([base - 40, base*0.95 - 40], center = true); }
piece("post", "hardwood", "#d9a35f") translate([0, py, 6]) cylinder(d = post, h = H - 6);
piece("post knob", "hardwood", "#e07a3f") translate([0, py, H]) sphere(d = post + 9);
slides([0, 0, 1], by = raise) {
  piece("arm", "hardwood", "#3f7f8c") translate([0, 0, za]) linear_extrude(thick) difference() { hull() { circle(r = hr + 16); translate([0, py]) circle(d = post + 28); } circle(r = hr); translate([0, py]) circle(d = post + 0.6); }
  piece("wing screw", "bought", "#c9a227") translate([0, py + post/2 + 0.3, za + thick/2]) rotate([-90, 0, 0]) { cylinder(d = 6, h = 32); translate([0, 0, 28]) { cylinder(d = 12, h = 6); rotate([90, 0, 0]) linear_extrude(3, center = true) for (s = [-1, 1]) hull() { translate([s*5, 3]) circle(d = 5); translate([s*13, 11]) circle(d = 11); } } }
  piece("funnel", "printed plastic", "#f2c230") rotate_extrude($fn = 60) difference() { cone(0); cone(-2.4); translate([-50, zc + (r - hr)*sl + 9]) square([300, 10]); translate([-1, zn - 30]) square([rs - 3 - 2.4 + 1, 30]); }
}
piece("loose bottle", "bought", "#7fc8a9") translate([0, 0, zb]) rotate_extrude($fn = 48) polygon([[0, 0], [33, 0], [36, 3], [36, bottle*0.55], [31, bottle*0.68], [17, bottle*0.82], [14, bottle*0.88], [14, bottle - 8], [16.5, bottle - 8], [16.5, bottle], [11, bottle], [11, bottle*0.86], [14, bottle*0.8], [28, bottle*0.66], [33, bottle*0.54], [33, 5], [0, 5]]);
