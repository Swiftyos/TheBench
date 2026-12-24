// Desk lamp
// also: reading lamp, architect lamp, adjustable lamp, study lamp
// A lamp on two hinged arms over a heavy base, so the light goes where you need it.
place("desk");
base_width = 180;     // how wide the base is
lower_arm = 330;      // how long the lower arm is
upper_arm = 300;      // how long the upper arm is
shade_width = 150;    // how wide the shade is
arm = 14;             // how thick the arms are
lean = 20;            // how far the lower arm leans back, degrees
base_height = 28;     // how high the base is: heavy, so the lamp doesn't tip
elbow = [0, lower_arm*sin(lean), base_height + 26 + lower_arm*cos(lean)];
nose = [0, elbow[1] - upper_arm*cos(12), elbow[2] + upper_arm*sin(12)];
module strut(a, b, w) hull() { translate(a) rotate([0, 90, 0]) cylinder(d = w, h = 8, center = true); translate(b) rotate([0, 90, 0]) cylinder(d = w, h = 8, center = true); }
piece("base", "steel", "#2b2e33") rotate_extrude() polygon([[0, 0], [base_width/2, 0], [base_width/2, base_height*0.6], [base_width/2 - 8, base_height], [0, base_height]]);
for (s = [-1, 1]) piece("fork", "steel", "#2b2e33") translate([s*7, 0, base_height]) hull() { translate([-2, -14, 0]) cube([4, 28, 2]); translate([0, 0, 26]) rotate([0, 90, 0]) cylinder(d = 24, h = 4, center = true); }
opens([0, 0, base_height + 26], [1, 0, 0], by = 30) {
  piece("lower arm", "aluminium", "#d5472f") strut([0, 0, base_height + 26], elbow, arm + 6);
  for (s = [-1, 1]) piece("cheek", "aluminium", "#d5472f") translate([s*6, 0, 0]) translate(elbow) rotate([0, 90, 0]) cylinder(d = arm + 16, h = 4, center = true);
  opens(elbow, [1, 0, 0], by = 40) {
    piece("upper arm", "aluminium", "#d5472f") strut(elbow, nose, arm + 4);
    piece("shade", "aluminium", "#d5472f") translate(nose) rotate([-18, 0, 0]) translate([0, 0, -82]) difference() {
      union() { rotate_extrude() polygon([[0, 92], [22, 92], [30, 66], [shade_width/2, 0], [shade_width/2 - 2, 0], [28, 62], [0, 62]]); }
      translate([0, 0, -1]) cylinder(d1 = shade_width - 5, d2 = 50, h = 63);
    }
    piece("bulb holder", "bought", "#e9e6df") translate(nose) rotate([-18, 0, 0]) translate([0, 0, -50]) cylinder(d = 38, h = 30);
    piece("light bulb", "bought", "#fff2cc") translate(nose) rotate([-18, 0, 0]) translate([0, 0, -96]) { sphere(d = 45); cylinder(d = 26, h = 46); }
  }
}
piece("switch", "bought", "#f2efe6") translate([base_width*0.28, -base_width*0.2, base_height]) cylinder(d = 16, h = 7);
