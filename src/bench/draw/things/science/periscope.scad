// Periscope
// also: cardboard periscope, submarine periscope, mirror periscope, spy periscope
// Two slanted mirrors send the view down the tube, so you can look over a wall or round a corner without being seen.
place("hand");
tall = 460;       // how long the tube is
wide = 90;        // how wide the tube is
window = 66;      // how wide the windows are
card = 3;         // how thick the cardboard is
grip = 120;       // how long the handle is
in = wide - 2*card; z0 = grip; zt = z0 + tall - in/2 - 4; zb = z0 + 18 + in/2 + 4; yellow = "#f2c230"; dark = "#26282c"; blue = "#2f7fc4";
piece("tube", "cardboard", yellow) translate([0, 0, z0]) difference() {
  linear_extrude(tall) difference() { square(wide, center = true); square(in, center = true); }
  translate([0, -wide/2, zt - z0]) cube([window, 20, window], center = true);
  translate([0, wide/2, zb - z0]) cube([window, 20, window], center = true);
}
piece("top lid", "cardboard", dark) translate([0, 0, z0 + tall]) linear_extrude(3) square(wide + 8, center = true);
piece("bottom block", "wood", "#c79a63") translate([0, 0, z0 + 9]) cube([in, in, 18], center = true);
piece("handle", "wood", "#8a5a34") cylinder(d = 30, h = z0 + 18);
for (z = [zt, zb]) piece("mirror", "mirror", "#cfe3ea") translate([0, 0, z]) rotate([-45, 0, 0]) cube([in, (in - 2.2)*1.414, 3], center = true);
module frame() rotate([90, 0, 0]) linear_extrude(4) difference() { square(window + 18, center = true); square(window, center = true); }
piece("window frame", "cardboard", dark) translate([0, -wide/2, zt]) frame();
piece("eye frame", "cardboard", dark) translate([0, wide/2 + 4, zb]) frame();
for (z = [0.36, 0.44]) piece("stripe", "paper", blue) translate([0, 0, z0 + tall*z]) linear_extrude(tall*0.04) difference() { square(wide + 1, center = true); square(wide, center = true); }
