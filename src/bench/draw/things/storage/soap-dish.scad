// Soap dish
// also: soap holder, soap tray, soap saver, wooden soap dish
// Slats across two runners let the water drain away, so the soap dries out and lasts. The slats dip in the middle to hold it.
place("desk");
width = 130;      // how wide it is
depth = 90;       // how deep it is
slats = 6;        // how many slats there are
thick = 15;       // how thick the slats are
foot = 18;        // how high the runners are
dip = 6;          // how deep the dip is
holds(1, "a bar of wet soap", "slat");
pitch = (width + 6)/slats;
for (s = [-1, 1]) piece("runner", "hardwood", "#8f5a30") translate([0, s*(depth/2 - 18), foot/2]) cube([width - 14, 15, foot], center = true);
for (i = [0 : slats - 1]) piece("slat", "hardwood", "#c98f52") translate([(i - (slats - 1)/2)*pitch, 0, foot]) rotate([90, 0, 90]) linear_extrude(pitch - 7, center = true) offset(3) offset(-3) difference() { translate([-depth/2, 0]) square([depth, thick]); r = (depth*depth/16 + dip*dip)/(2*dip)*1.9; translate([0, thick - dip + r]) circle(r = r, $fn = 90); }
piece("soap", "wax", "#9fd3c7") translate([0, 0, foot + thick - dip]) intersection() { hull() { translate([0, 0, 13]) linear_extrude(4) offset(16) square([48, 22], center = true); translate([0, 0, 1]) linear_extrude(28) offset(12) square([40, 14], center = true); } translate([-100, -100, 0]) cube([200, 200, 60]); }
