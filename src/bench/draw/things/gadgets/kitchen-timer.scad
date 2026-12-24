// Kitchen timer
// also: cooking timer, countdown timer, egg timer, digital timer
// Set the minutes and seconds, press start, and it beeps when the food is ready. It stands on a leg that folds out, and a magnet holds it on the fridge.
place("desk");
width = 96;       // how wide it is
height = 88;      // how high it is
depth = 26;       // how thick it is
wall = 2.4;       // how thick the case is
corner = 13;      // how round the corners are
lean = 20;        // how far it leans back, degrees
w = max(width, 80); h = max(height, 80); d = max(depth, 25); foot = h*0.5;
module block(w, h, d, c) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], z = [c, h - c]) translate([x*(w/2 - c), z]) circle(r = c, $fn = 32);
module front(x, z) translate([x, -d/2, z]) rotate([90, 0, 0]) children();
rotate([-lean, 0, 0]) {
  piece("case", "printed plastic", "#ff6b4a") { block(w, h, d, corner); fillet(5, "front"); shell(wall, open = "back"); cut("wall", "front") translate([0, h*0.68]) square([w*0.76, h*0.36], center = true); }
  piece("back", "printed plastic", "#f5f2ea") translate([0, d/2 - wall/2, wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, corner - wall);
  piece("display", "bought", "#cfe3c4") front(0, h*0.68) translate([0, 0, -wall - 2.5]) difference() { cube([w*0.8, h*0.4, 5], center = true); translate([0, -w*0.09, 1.2]) linear_extrude(4) text("10:00", size = min(w*0.18, h*0.28), halign = "center"); }
  for (i = [-1 : 1]) piece("button", "bought", i == 1 ? "#ffd23d" : "#f5f2ea") front(i*w*0.28, h*0.27) { translate([0, 0, -7]) cylinder(d = 14, h = 10); cylinder(d = 18, h = 1.4); translate([0, 0, 3]) scale([1, 1, 0.2]) sphere(d = 14); }
  piece("buzzer", "bought", "#2b2e33") translate([w*0.36, d/2 - wall - 9, h*0.3]) rotate([-90, 0, 0]) cylinder(d = 12, h = 9);
  piece("battery box", "bought", "#26282c") translate([-w*0.05, d/2 - wall - 7, h*0.24]) cube([52, 14, 27], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([0, d/2 - wall - 4, h*0.72]) cube([51, 8, 21], center = true);
  piece("magnet", "bought", "#b9bec5") translate([0, d/2, h*0.8]) rotate([-90, 0, 0]) cylinder(d = 18, h = 3);
  opens([0, d/2 + 3, foot], [1, 0, 0], by = -38) piece("leg", "printed plastic", "#f5f2ea") translate([0, d/2, foot]) rotate([38, 0, 0]) translate([0, 2.5, -foot*0.46]) cube([w*0.4, 4, foot*1.06], center = true);
}
