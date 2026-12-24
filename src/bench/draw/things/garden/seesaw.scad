// Seesaw
// also: teeter-totter, see-saw, garden seesaw, children's seesaw
// A long plank that tips on a steel axle between two stands. Each end has a seat, a handle to hold and a rubber block for a soft landing.
place("outside");
length = 2500;    // how long the plank is
pivot = 480;      // how high the axle is
plank = 200;      // how wide the plank is
thick = 47;       // how thick the wood is
stand = 900;      // how long the stand is
handle = 260;     // how high the handles are
holds(70, "two children", "pivot block");
axle = 25; y0 = plank/2 + 12 + thick/2; top = pivot + 50; w = 95; e = length/2;
module tube(l) difference() { cylinder(d = 25, h = l); translate([0, 0, -1]) cylinder(d = 22, h = l + 2); }
module across(t) rotate([90, 0, 0]) linear_extrude(t, center = true) children();
for (s = [-1, 1]) translate([0, s*y0, 0]) {
  for (m = [-1, 1]) piece("leg", "wood", "#c08a50") across(thick) polygon([[m*stand/2*0.9, 75], [m*(stand/2*0.9 - 110), 75], [0, pivot - 110], [0, pivot + 40], [m*40, pivot + 40]]);
  piece("foot", "wood", "#8a5a34") translate([0, 0, 37.5]) cube([stand, 100, 75], center = true);
}
for (m = [-1, 1]) piece("cross foot", "wood", "#8a5a34") translate([m*(stand/2 - 60), 0, 37.5]) cube([75, 2*y0 - 100, 75], center = true);
opens([0, 0, pivot], [0, 1, 0], by = 17) {
  piece("axle", "steel", "#8d9298") translate([0, 0, pivot]) rotate([90, 0, 0]) difference() { cylinder(d = axle, h = 2*y0 + thick + 30, center = true); cylinder(d = axle - 3, h = 1000, center = true); }
  piece("pivot block", "wood", "#8a5a34") translate([0, 0, top - 50]) difference() { cube([100, plank, 100], center = true); rotate([90, 0, 0]) cylinder(d = axle, h = 1000, center = true); }
  piece("plank", "wood", "#d9a566") translate([0, 0, top + thick/2]) cube([length, plank, thick], center = true);
  for (m = [-1, 1]) translate([m*(e - 190), 0, top + thick]) {
    piece("seat", "plywood", m < 0 ? "#e4572e" : "#2f8fb5") linear_extrude(18) hull() for (x = [-110, 110], y = [-85, 85]) translate([x, y]) circle(r = 45);
    for (y = [-60, 60]) piece("handle post", "steel", "#f2c230") translate([-m*260, y, 0]) tube(handle - 12);
    piece("handle bar", "steel", "#f2c230") translate([-m*260, 160, handle]) rotate([90, 0, 0]) tube(320);
    piece("rubber block", "rubber", "#2b2d30") translate([m*100, 0, -thick - 30]) cube([90, plank - 40, 60], center = true);
  }
}
