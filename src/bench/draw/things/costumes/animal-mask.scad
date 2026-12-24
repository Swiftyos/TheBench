// Animal mask
// also: fox mask, wolf mask, cat mask, woodland animal mask, party mask
// A fox face in thin foam, with a long snout, tall ears and holes to see through. An elastic strap holds it on.
place("body");
wide = 190;       // how wide the face is
high = 215;       // how high the face is
snout = 95;       // how far the snout sticks out
ear = 105;        // how tall the ears are
eye = 40;         // how wide the eye holes are
strap = 20;       // how wide the strap is
foam = 5;         // how thick the foam is
a = wide/2; b = high/2; d = 88; zc = b + 6;
module face(o) hull() { scale([a/100, d/100, b/100]) sphere(r = 100 + o); translate([0, -30, -b*0.55]) scale([1, 0.9, 1]) sphere(r = a*0.52 + o); }
module nose(o) hull() { translate([0, -d*0.62, -b*0.2]) scale([1, 1, 0.8]) sphere(r = a*0.46 + o); translate([0, -d - snout, -b*0.34]) sphere(r = 15 + o); }
module eyes(o) for (s = [-1, 1]) translate([s*a*0.43, 0, b*0.2]) rotate([90, s*-24, 0]) scale([1, 0.62, 1]) cylinder(r = eye/2 + o, h = 300);
module front() translate([-300, -600, -400]) cube([600, 600, 800]);
module cheeks() { for (s = [-1, 1]) translate([s*a*0.72, -d*0.7, -b*0.42]) sphere(r = a*0.5); translate([0, -d*0.8, -b*0.95]) scale([1.2, 1, 1]) sphere(r = a*0.5); }
translate([0, 0, zc]) {
  piece("face", "foam", "#e8742c") difference() { intersection() { face(0); front(); } face(-foam); eyes(0); nose(-foam); cheeks(); nose(0); }
  piece("cheeks", "foam", "#fbf6ea") difference() { intersection() { face(0); front(); cheeks(); } face(-foam); eyes(0); nose(0); }
  piece("snout", "foam", "#e8742c") difference() { intersection() { nose(0); translate([-300, -600, -b*0.3]) cube([600, 600, 400]); } nose(-foam); face(0); eyes(0); }
  piece("chin", "foam", "#fbf6ea") difference() { intersection() { nose(0); translate([-300, -600, -b*0.3 - 400]) cube([600, 600, 400]); } nose(-foam); face(0); }
  piece("nose", "foam", "#22201f") difference() { translate([0, -d - snout - 10, -b*0.3]) scale([1.2, 0.8, 0.9]) sphere(r = 17); nose(0); }
  for (s = [0, 1]) mirror([s, 0, 0]) translate([a*0.56, -d*0.22, b*0.62]) rotate([10, 16, -12]) {
    piece("ear", "foam", "#e8742c") difference() { hull() { translate([-36, -2.5, 0]) cube([72, foam, 1]); translate([-4, 20, ear]) cube([8, foam, 1]); translate([0, 26, 0]) cylinder(r = 26, h = 1); } hull() { translate([-26, -20, 14]) cube([52, 20, 1]); translate([-2, 2, ear - 20]) cube([4, 20, 1]); translate([0, 20, 14]) cylinder(r = 16, h = 1); }  }
  }
  piece("strap", "ribbon", "#2a2d34") translate([0, 0, b*0.1]) linear_extrude(strap, center = true) difference() { scale([1, 1.05]) circle(r = a + 0.5); scale([1, 1.05]) circle(r = a - 1.5); translate([-300, -600]) square([600, 600]); }
}
