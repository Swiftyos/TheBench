// Digital photo frame
// also: electronic picture frame, photo display, slideshow frame, smart photo frame
// A screen in a frame that shows your photos one after another. The leg at the back folds in, and the buttons on top choose the picture.
place("desk");
width = 250;      // how wide the frame is
height = 184;     // how high the frame is
depth = 26;       // how thick the frame is
rim = 24;         // how wide the frame's edge is
wall = 2.4;       // how thick the case is
lean = 14;        // how far it leans back, degrees
w = max(width, 170); h = max(height, 130); d = max(depth, 25); iw = w - 2*rim; ih = h - 2*rim; foot = h*0.6;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c);
module photo() { translate([iw*0.24, ih*0.22]) circle(d = ih*0.24); difference() { polygon([[-iw/2, -ih*0.12], [-iw*0.2, ih*0.3], [iw*0.02, -ih*0.02], [iw*0.2, ih*0.16], [iw/2, -ih*0.16], [iw/2, -ih/2], [-iw/2, -ih/2]]); translate([0, -ih*0.78]) scale([1.5, 1]) circle(d = ih); } translate([-iw*0.2, ih*0.16]) polygon([[-iw*0.05, 0], [0, ih*0.09], [iw*0.05, 0], [iw*0.02, ih*0.03], [0, -ih*0.02], [-iw*0.02, ih*0.03]]); }
translate([0, 0, d/2*sin(lean)]) rotate([-lean, 0, 0]) {
  piece("case", "printed plastic", "#fbf8f0") difference() { hull() { block(w, h, d, 10); translate([0, 0, 0.5]) rotate([90, 0, 90]) linear_extrude(w - 22, center = true) polygon([[-d/2, 0], [d/2, 0], [d/2, -0.5], [-d/2, -d*tan(lean) - 0.5]]); } translate([0, wall, wall]) block(w - 2*wall, h - 2*wall, d, 8); translate([0, -d/2, h/2]) cube([iw, 4*wall, ih], center = true); }
  piece("back", "printed plastic", "#2b3a55") translate([0, d/2 - 1.6, wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, 3.2, 8);
  piece("display", "bought", "#8fc7e8") translate([0, -d/2 + wall, h/2]) difference() { translate([0, 4, 0]) cube([iw + 6, 8, ih + 6], center = true); translate([0, 1.4, 0]) rotate([90, 0, 0]) linear_extrude(3) photo(); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-iw*0.24, d/2 - 7.2, h*0.6]) cube([51, 8, 21], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([iw*0.3, d/2 - 5, h*0.16]) cube([9, 10, 6], center = true);
  for (i = [-1 : 1]) piece("button", "bought", i == 0 ? "#ff6b4a" : "#2b3a55") translate([i*20, 2, h]) { translate([0, 0, -wall - 5]) cylinder(d = 9, h = wall + 7); cylinder(d = 13, h = 1.4); }
  opens([0, d/2, foot], [1, 0, 0], by = -32) piece("leg", "printed plastic", "#2b3a55") translate([0, d/2, foot]) rotate([32, 0, 0]) translate([0, 2.2, -foot*0.49]) cube([w*0.24, 4, foot*1.02], center = true);
}
