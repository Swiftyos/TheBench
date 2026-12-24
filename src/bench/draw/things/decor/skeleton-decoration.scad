// Skeleton decoration
// also: paper skeleton, halloween skeleton, jointed skeleton, door skeleton
// A skeleton cut out of white card to hang on a door. Split pins hold the arms and legs on, so you can set it dancing.
place("wall");
height = 900;     // how tall it is
bone = 18;        // how thick the bones are
ribs = 6;         // how many pairs of ribs there are
arms = 48;        // how far the arms are lifted, degrees
legs = 10;        // how far apart the legs are, degrees
k = height/885; b = bone; white = "#fdfcf4"; step = 150/(ribs - 1);
module sheet(layer) translate([0, -layer, 0]) rotate([90, 0, 0]) linear_extrude(1) scale(k) children();
module limb(L) { translate([-b/2, -L]) square([b, L]); for (y = [0, -L], s = [-1, 1]) translate([s*b*0.48, y]) circle(d = b*1.25); }   // hangs down from its joint
module pin(at) piece("split pin", "bought", "#e0b23c") translate([at[0]*k, 0, at[1]*k]) rotate([90, 0, 0]) { translate([0, 0, -1]) cylinder(d = 5, h = 2); translate([0, 0, 1]) cylinder(d1 = 13, d2 = 8, h = 2.5); }
piece("ribs and hips", "card", white) sheet(0) {
  translate([-b/2, 405]) square([b, 365]); for (y = [440 : 26 : 700]) translate([-b*0.85, y]) square([b*1.7, 12]);
  for (i = [0 : ribs - 1]) translate([0, 655 - i*step]) { w = 92 - pow(i - (ribs - 1)*0.42, 2)*3.4; difference() { scale([1, 0.55]) circle(r = w); offset(-10) scale([1, 0.55]) circle(r = w); translate([-150, -200 - w*0.2]) square([300, 200]); } }
  hull() for (s = [-1, 1]) translate([s*100, 700]) circle(d = 20); for (s = [-1, 1]) translate([s*100, 700]) circle(d = 34);
  difference() { hull() { for (s = [-1, 1]) translate([s*56, 428]) circle(r = 24); translate([0, 392]) circle(r = 22); } for (s = [-1, 1]) translate([s*29, 420]) scale([1, 1.2]) circle(r = 12); }
}
piece("skull", "card", white) sheet(1) difference() {
  union() { translate([0, 820]) circle(r = 65); hull() for (s = [-1, 1]) translate([s*36, 782]) circle(r = 18); hull() for (s = [-1, 1]) translate([s*26, 752]) circle(r = 16); }
  for (s = [-1, 1]) translate([s*27, 808]) scale([1, 1.12]) circle(r = 18); polygon([[0, 790], [-9, 771], [9, 771]]);
  translate([-28, 752]) square([56, 3]); for (x = [-20 : 10 : 20]) translate([x - 1.3, 743]) square([2.6, 21]);
}
for (s = [-1, 1]) { shoulder = [s*100, 700]; elbow = shoulder + [s*sin(arms), -cos(arms)]*140; hip = [s*52, 424]; knee = hip + [s*sin(legs), -cos(legs)]*185;
  piece("upper arm", "card", white) sheet(-1) translate(shoulder) rotate(s*arms) limb(140);
  piece("lower arm", "card", white) sheet(0) translate(elbow) rotate(s > 0 ? 165 : -12) { limb(128); translate([0, -148]) circle(r = 17); for (f = [-2 : 2]) rotate(f*4) translate([0, -150]) rotate(f*14) hull() { circle(d = 8); translate([0, abs(f) == 2 ? -34 : -48]) circle(d = 7); } }
  piece("upper leg", "card", white) sheet(-1) translate(hip) rotate(s*legs) limb(185);
  piece("lower leg", "card", white) sheet(0) translate(knee) { limb(178); hull() { translate([0, -196]) circle(r = 14); translate([s*40, -204]) circle(r = 9); } }
  pin(shoulder); pin(elbow); pin(hip); pin(knee);
}
piece("string", "rope", "#26282c") for (s = [-1, 1]) hull() { translate([s*16*k, -0.5, 872*k]) sphere(d = 2); translate([0, -0.5, 925*k]) sphere(d = 2); }
