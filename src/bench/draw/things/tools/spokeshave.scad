// Spokeshave
// also: spoke shave, wooden spokeshave, curved plane, shaving tool
// A small plane with a handle at each side. You pull it toward you with both hands to shave curves smooth: spoons, chair legs, paddles.
place("hand");
length = 280;     // how long it is, from handle to handle
body = 96;        // how wide the middle is
high = 32;        // how high the middle is
deep = 30;        // how deep the middle is, front to back
steel = 3;        // how thick the blade is
handle = 24;      // how thick the handles are
e = length/2; m = body/2;
module oval(a, b) scale([1, b/a]) circle(d = a);
for (s = [0, 1]) mirror([s, 0, 0]) if (s == 0) piece("body", "hardwood", "#c07c41") difference() {
  union() { hull() { for (x = [-1, 1]) translate([x*(m - 4), 0, high/2]) cube([8, deep, high], center = true); }
    for (q = [-1, 1]) rotate([0, q*90, 0]) translate([-high*0.5, 0, 0]) loft([m - 2, m + 14, e*0.72, e*0.9, e - 3, e], smooth = true) { oval(high*0.94, deep*0.96); oval(handle*0.8, handle*0.8); translate([-7, 0]) oval(handle, handle*0.95); translate([-9, 0]) oval(handle*1.08, handle); translate([-9, 0]) oval(handle*0.8, handle*0.75); translate([-9, 0]) oval(handle*0.4, handle*0.4); } }
  translate([0, -deep*0.5, -1]) rotate([0, 0, 0]) cube([body*0.62, 9, 60], center = true);
}
piece("blade", "steel", "#ccd2d8") translate([0, 2, -steel/2 + 0.01]) difference() { cube([body*0.86, deep*0.8, steel], center = true); translate([0, -deep*0.4, -steel/2]) rotate([-32, 0, 0]) translate([0, 0, -10]) cube([body, 30, 20], center = true); }
for (s = [-1, 1]) piece("thumb nut", "brass", "#d9b34a") translate([s*body*0.33, 4, 0]) { translate([0, 0, -steel]) cylinder(d = 6, h = high + steel + 3); translate([0, 0, high]) cylinder(d = 15, h = 7, $fn = 18); translate([0, 0, -steel - 2]) cylinder(d = 11, h = 2.01); }
