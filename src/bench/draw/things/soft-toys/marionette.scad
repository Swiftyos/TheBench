// Marionette
// also: string puppet, puppet on strings, wooden puppet, dancing puppet, pull puppet
// A jointed wooden clown that hangs on strings from a cross. Tip the cross, and it walks, waves and bows.
place("hung");
height = 300;     // how tall the puppet is
strings = 260;    // how long the strings are
head = 62;        // how big the head is
limb = 15;        // how thick the arms and legs are
cross = 190;      // how long the cross is
string = 2;       // how thick the strings are
r = head/2; zh = height - r - 26; body = height*0.27; zb = zh - r - 5 - body; knee = zb*0.53; top = height + strings; w = head*0.42; hip = w*0.55;
piece("head", "wood", "#f1d1ab") translate([0, 0, zh]) sphere(d = head);
piece("nose", "wood", "#e4344f") translate([0, -r - 5, zh - 2]) sphere(d = 15);
piece("hat", "felt", "#2f6fb7") translate([0, 0, zh + r*0.55]) difference() { union() { cylinder(r1 = r*0.95, r2 = 3, h = 26 + r*0.45); cylinder(r = r*1.12, h = 4); } translate([0, 0, -r*0.55]) sphere(d = head); }
for (s = [-1, 1]) piece("eye", "bought", "#1c1d1f") translate([s*r*0.36, -r*0.88, zh + r*0.2]) sphere(d = 8);
piece("ruff", "cotton", "#fbf4ea") translate([0, 0, zh - r - 3.5]) linear_extrude(3) polygon([for (i = [0 : 47]) (i%4 < 2 ? 1 : 0.78)*r*1.1*[cos(i*7.5), sin(i*7.5)]]);
piece("body", "wood", "#f3a712") translate([0, 0, zb]) hull() { translate([0, 0, body - 3]) scale([1, 0.62, 1]) cylinder(r = w*1.15, h = 1); translate([0, 0, 0]) scale([1, 0.66, 1]) cylinder(r = w*0.92, h = 2); }
for (z = [0.3, 0.66]) piece("button", "bought", "#e4344f") translate([0, -w*0.62 - 2*z, zb + body*z]) rotate([90, 0, 0]) cylinder(d = 11, h = 5, center = true);
module stick(p, q, c, n) piece(n, "wood", c) hull() { translate(p) sphere(d = limb); translate(q) sphere(d = limb); }
for (s = [-1, 1]) {
  sh = [s*(w*1.15 + limb/2), 0, zb + body - 11]; elbow = sh + [s*20, -14, -body*0.52]; hand = elbow + [s*22, -46, s < 0 ? 34 : 8];
  hip_ = [s*hip, 0, zb - limb/2]; kn = [s*(hip + 6), -16, knee]; foot = [s*(hip + 6), -8, 16 + limb/2];
  joint = limb*0.88;
  stick(sh, elbow + (sh - elbow)/norm(sh - elbow)*limb*1.0, "#2f6fb7", "upper arm"); stick(elbow, hand - (hand - elbow)/norm(hand - elbow)*(limb*0.5 + 9), "#2f6fb7", "forearm");
  piece("hand", "wood", "#f1d1ab") translate(hand) sphere(d = 21);
  stick(hip_, kn + (hip_ - kn)/norm(hip_ - kn)*limb, "#37a169", "thigh"); stick(kn, foot, "#37a169", "shin");
  piece("shoe", "wood", "#8e2f3f") difference() { hull() { translate([foot[0], 2, 9]) sphere(d = 18); translate([foot[0] + s*4, -30, 8]) sphere(d = 16); } hull() { translate(kn) sphere(d = limb); translate(foot) sphere(d = limb); } }
  piece("hand string", "rope", "#f4f1e8") hull() { translate(hand + [0, 0, 10]) sphere(d = string); translate([s*cross*0.44, -cross*0.18, top + 9 - string/2]) sphere(d = string); }
  piece("knee string", "rope", "#f4f1e8") hull() { translate(kn + [0, -limb*0.5, 3]) sphere(d = string); translate([s*cross*0.3, -cross*0.42, top + 9 - string/2]) sphere(d = string); }
}
piece("head string", "rope", "#f4f1e8") translate([0, 0, zh + r + 24]) cylinder(d = string, h = top - zh - r - 24);
piece("cross", "wood", "#d9b380") translate([-9, -cross*0.52, top]) cube([18, cross, 9]);
for (q = [[-0.42, 0.33], [-0.18, 0.47]]) piece("bar", "wood", "#c08a4e") translate([-cross*q[1], cross*q[0] - 9, top + 9]) cube([2*cross*q[1], 18, 9]);
