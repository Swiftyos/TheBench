// Door alarm
// also: window alarm, door sensor, open door alert, contact alarm, entry alarm
// The long half goes on the frame and the short half on the door. When the door opens, the magnet moves away, a switch inside lets go, and it beeps.
place("wall");
width = 48;       // how wide the main half is
height = 132;     // how high the main half is
depth = 28;       // how far it comes out
wall = 2.2;       // how thick the case is
magnet_height = 66; // how high the half with the magnet is
slots = 6;        // how many slots the sound comes through
w = max(width, 40); h = max(height, 124); d = max(depth, 26); m = 20; zm = h*0.62;
module block(w, h, d, c) translate([0, 0, h/2]) rotate([90, 0, 0]) linear_extrude(d, center = true) hull() for (x = [-1, 1], y = [-1, 1]) translate([x*(w/2 - c), y*(h/2 - c)]) circle(r = c);
piece("case", "printed plastic", "#f5f2ea") difference() { block(w, h, d, 8); translate([0, wall, wall]) block(w - 2*wall, h - 2*wall, d, 6); for (i = [0 : slots - 1]) translate([0, -d/2, h*0.78 + (i - (slots - 1)/2)*5]) cube([w*0.56, 4*wall, 2.4], center = true); }
piece("back", "printed plastic", "#c9c3b4") translate([0, d/2 - wall/2, wall + 0.3]) block(w - 2*wall - 0.6, h - 2*wall - 0.6, wall, 6);
piece("buzzer", "bought", "#2b2e33") translate([0, -d/2 + wall, h*0.78]) rotate([-90, 0, 0]) cylinder(d = 27, h = 9);
piece("LED", "bought", "#ff4a3d") translate([0, -d/2, h*0.6]) rotate([90, 0, 0]) { translate([0, 0, -6]) cylinder(d = 5, h = 6); sphere(d = 5); }
piece("button", "bought", "#ff7a3d") translate([0, -d/2, h*0.45]) rotate([90, 0, 0]) { translate([0, 0, -7]) cylinder(d = 15, h = 10); cylinder(d = 19, h = 1.5); }
piece("power switch", "bought", "#2b2e33") translate([0, -d/2, h*0.18]) { cube([14, 12, 7], center = true); translate([2, -6, 0]) cube([5, 5, 4], center = true); }
piece("battery box", "bought", "#26282c") translate([0, d/2 - wall - 8, h*0.29]) cube([31, 16, 58], center = true);
piece("microcontroller board", "bought", "#1f6f4a") translate([-4, d/2 - wall - 3, h*0.75]) cube([21, 6, 40], center = true);
piece("door switch", "bought", "#e9e6df") translate([w/2 - wall - 3, 2, zm]) cube([6, 6, 20], center = true);
slides([1, 0, 0], by = 60) {
  piece("magnet case", "printed plastic", "#f5f2ea") translate([w/2 + 1 + m/2, 0, zm - magnet_height/2]) difference() { block(m, magnet_height, d - 6, 5); translate([-m/2 + wall, 0, magnet_height/2]) cube([9, 11, 26.4], center = true); }
  piece("magnet", "bought", "#b9bec5") translate([w/2 + 1 + wall, 0, zm]) cube([7, 10, 26], center = true);
}
