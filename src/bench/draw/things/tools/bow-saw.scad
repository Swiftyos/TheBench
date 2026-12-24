// Bow saw
// also: frame saw, buck saw, turning saw, wooden bow saw
// A narrow blade held tight in a wooden frame. Twisting the cord at the top with the little stick pulls the blade straight.
place("hand");
length = 620;     // how long the blade is
height = 330;     // how high the arms are
blade = 24;       // how deep the blade is
teeth = 48;       // how many teeth there are
wood = 22;        // how thick the wood is
arm = 40;         // how wide the arms are
Y = length/2; zm = height*0.48; zt = height - 20; pitch = (length - 40)/teeth; red = "#c0392b"; oak = "#c9843f";
module side(t) rotate([90, 0, 90]) linear_extrude(t, center = true) children();
module arm_() polygon(concat([for (i = [0 : 12]) let (t = i/12) [-arm*0.42 - 30*sin(180*t)*0 + 46*pow(t - 0.45, 2)*1.5, -28 + (height + 28)*t]], [for (i = [12 : -1 : 0]) let (t = i/12) [arm*(0.42 - 0.2*pow(2*t - 0.95, 2)) + 46*pow(t - 0.45, 2)*1.5, -28 + (height + 28)*t]]));
for (s = [-1, 1]) {
  piece("arm", "hardwood", oak) translate([0, s*(Y - 6), 0]) difference() { rotate(s > 0 ? 180 : 0) mirror([0, 0, 0]) { side(wood) mirror([1, 0]) arm_(); fillet(5, "left"); fillet(5, "right"); } translate([0, 0, 2]) cube([1.6, 90, blade + 14], center = true); }
  piece("blade pin", "steel", "#8d9298") translate([0, s*(Y - 8), 3]) rotate([0, 90, 0]) cylinder(d = 6, h = wood + 8, center = true);
}
piece("blade", "steel", "#cfd5da") side(1) polygon(concat([[Y, 12], [-Y, 12], [-Y, -blade + 14], [-Y + 20, -blade + 14]], [for (i = [0 : teeth - 1], j = [0, 1]) [-Y + 20 + (i + j*0.5)*pitch, -blade + 14 - j*pitch*0.5]], [[Y - 20, -blade + 14], [Y, -blade + 14]]));
piece("stretcher", "hardwood", "#e2b878") translate([0, 0, zm]) { cube([wood*0.8, 2*Y - 12 - arm*0.84, 30], center = true); fillet(5, "level"); }
piece("twisted cord", "rope", "#f2ead8") for (s = [-1, 1]) { translate([s*4, 0, zt - 6]) rotate([90, 0, 0]) cylinder(d = 7, h = 2*Y + 10, center = true); translate([0, s*(Y + 6), zt - 6]) rotate([0, 90, 0]) cylinder(d = 7, h = wood + 12, center = true); }
piece("twisting stick", "hardwood", red) translate([0, 0, (zt + zm)/2 + 10]) cube([10, 22, zt - zm + 20], center = true);
