// E-paper calendar
// also: digital calendar, electronic paper calendar, smart calendar, family calendar, wall planner display
// A sheet of electronic paper shows the month. It only needs power when the page changes, so one battery pack lasts for months.
place("desk");
width = 150;      // how wide the frame is
height = 190;     // how high the frame is
rim = 13;         // how wide the frame's edge is
depth = 24;       // how thick the frame is
lean = 14;        // how far it leans back, degrees
today = 14;       // how many days of the month have gone
w = max(width, 116); h = max(height, 140); d = max(depth, 22); iw = w - 2*rim; ih = h - 2*rim; f = -d/2; p = iw*0.92/7; up = 13;
module month() { translate([0, ih*0.33]) text("MAY", size = ih*0.11, halign = "center"); translate([-iw*0.42, ih*0.275]) square([iw*0.84, 1.4]);
  for (i = [1 : 31]) translate([((i + 1) % 7 - 3)*p, ih*0.185 - floor((i + 1)/7)*p*1.12]) if (i == min(today, 31)) difference() { translate([0, p*0.2]) square(p*0.98, center = true); text(str(i), size = p*0.42, halign = "center"); } else text(str(i), size = p*0.42, halign = "center"); }
translate([0, 0, up]) rotate([-lean, 0, 0]) translate([0, 0, 0]) {
  for (s = [-1, 1]) { piece("frame side", "wood", "#d8ac74") translate([s*(w - rim)/2, 0, h/2]) cube([rim, d, h], center = true); piece("frame rail", "wood", "#c99a62") translate([0, 0, h/2 + s*(h - rim)/2]) cube([iw, d, rim], center = true); }
  piece("e-paper display", "bought", "#f4f3ee") translate([0, f + 3, h/2]) difference() { translate([0, 2.5, 0]) cube([iw, 5, ih], center = true); translate([0, 1.2, 0]) rotate([90, 0, 0]) linear_extrude(3) month(); }
  piece("back", "plywood", "#c99a62") translate([0, d/2 - 1.5, h/2]) cube([iw, 3, ih], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([-iw*0.12, d/2 - 7, h*0.62]) cube([51, 8, 21], center = true);
  piece("battery pack", "bought", "#3d6fb5") translate([0, d/2 - 7, h*0.36]) cube([60, 8, 34], center = true);
  piece("button", "bought", "#ff6b4a") translate([w*0.3, 0, h]) { translate([0, 0, -rim - 1]) cylinder(d = 7, h = rim + 4); cylinder(d = 11, h = 1.4); }
}
piece("stand", "hardwood", "#ff6b4a") difference() { translate([0, 14, 12]) cube([w*0.62, 84, 24], center = true); translate([0, 0, up]) rotate([-lean, 0, 0]) translate([-w, f, 0]) cube([2*w, d, h]); }
