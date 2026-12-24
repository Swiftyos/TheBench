// Room sensor
// also: temperature and humidity monitor, indoor weather station, room thermometer, climate monitor
// A small box that shows how warm and how damp the room is, and shines a light when it needs airing.
place("desk");
width = 92;       // how wide the case is
height = 62;      // how high the case is
depth = 34;       // how deep the case is
wall = 2.4;       // how thick the case is
corner = 7;       // how round the corners are
lean = 14;        // how far it leans back, degrees
screen = 48;      // how wide the display is
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) offset(c) square([w - 2*c, h - 2*c], center = true);
rotate([-lean, 0, 0]) translate([0, 0, 3]) {
  piece("case", "printed plastic", "#f1ece0") difference() {
    block(width, height, depth, corner);
    translate([0, wall, wall]) block(width - 2*wall, height - 2*wall, depth, corner - 2);
    translate([-width*0.12, -depth/2, height*0.6]) cube([screen - 2, 4*wall, screen*0.5 - 2], center = true);
    for (i = [0 : 4]) translate([width/2 - 12, -depth/2, height*0.3 + i*6]) cube([12, 4*wall, 2.4], center = true);
    translate([-width*0.3, -depth/2, height*0.2]) rotate([90, 0, 0]) cylinder(d = 5, h = 4*wall, center = true);
  }
  piece("back", "printed plastic", "#d9d3c4") translate([0, depth/2 + 1, 0]) block(width, height, 2, corner);
  piece("display", "bought", "#16324a") translate([-width*0.12, -depth/2 + wall + 2, height*0.6]) cube([screen, 4, screen*0.5], center = true);
  piece("LED", "bought", "#ff5a36") translate([-width*0.3, -depth/2 + 1, height*0.2]) rotate([90, 0, 0]) cylinder(d = 5, h = 8, center = true);
  piece("temperature sensor", "bought", "#e9e6df") translate([width/2 - 13, -depth/2 + wall + 4, height*0.5]) cube([13, 8, 18], center = true);
  piece("microcontroller board", "bought", "#1f6f4a") translate([-width*0.1, depth/2 - 5, height*0.55]) cube([54, 8, 24], center = true);
  piece("button", "bought", "#ff8a3d") translate([width*0.1, 0, height - 1]) cylinder(d = 11, h = 6);
}
for (x = [-1, 1]) piece("front foot", "rubber", "#2a2c30") translate([x*(width/2 - 16), -depth/2*cos(lean) + 7, -(depth/2 + 2)*sin(lean) + 3*cos(lean)]) cylinder(d = 10, h = (depth + 2)*sin(lean) - 1.5);
