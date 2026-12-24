// Plant watering system
// also: automatic plant waterer, self-watering plant pot, irrigation controller, smart plant pot, plant waterer
// A sensor in the soil feels when it's dry. Then a small pump in the tank sends water through the tube to the plant.
place("desk");
pot = 140;        // how wide the pot is
pot_height = 120; // how high the pot is
tank = 120;       // how wide the water tank is
tank_height = 170; // how high the water tank is
leaves = 9;       // how many leaves there are
clear = 3; gap = 24; W = tank + gap + pot; xT = -W/2 + tank/2; xP = W/2 - pot/2; soil = pot_height - 14; box = 38; bw = max(tank*0.84, 82); bd = max(tank*0.7, 62); big = max(tank, pot);
piece("tray", "printed plastic", "#2b3a55") difference() { translate([-W/2 - 10, -big/2 - 10, 0]) cube([W + 20, big + 20, 16]); translate([-W/2 - 7, -big/2 - 7, 4]) cube([W + 14, big + 14, 16]); }
piece("water tank", "clear plastic", "#cfe8f2") translate([xT, 0, 4]) difference() { translate([-tank/2, -tank/2, 0]) cube([tank, tank, tank_height]); translate([-tank/2 + clear, -tank/2 + clear, clear]) cube([tank - 2*clear, tank - 2*clear, tank_height]); }
piece("water", "water", "#4aa3d8") translate([xT, 0, 4 + clear + tank_height*0.3]) cube([tank - 2*clear, tank - 2*clear, tank_height*0.6], center = true);
piece("pump", "bought", "#2b2e33") translate([xT, 0, 4 + clear + 15]) { cube([45, 24, 30], center = true); translate([10, 0, 14]) cylinder(d = 8, h = 12); }
piece("tank lid", "printed plastic", "#f5f2ea") translate([xT, 0, tank_height + 4]) { translate([-tank/2 - 3, -tank/2 - 3, 0]) cube([tank + 6, tank + 6, 4]); translate([-tank/2 + clear + 0.4, -tank/2 + clear + 0.4, -6]) cube([tank - 2*clear - 0.8, tank - 2*clear - 0.8, 6]); }
translate([xT, 0, tank_height + 8]) {
  piece("control box", "printed plastic", "#ff7a3d") difference() { translate([-bw/2, -bd/2, 0]) cube([bw, bd, box]); translate([-bw/2 + 2.4, -bd/2 + 2.4, -1]) cube([bw - 4.8, bd - 4.8, box - 1.4]); translate([-bw*0.17, -bd/2, box/2]) cube([34, 9, 17], center = true); }
  piece("display", "bought", "#17324a") translate([-bw*0.17, -bd/2 + 4.4, box/2]) cube([38, 4, 20], center = true);
  piece("button", "bought", "#f5f2ea") translate([bw*0.3, -bd/2, box/2]) rotate([90, 0, 0]) { translate([0, 0, -9]) cylinder(d = 11, h = 13); cylinder(d = 15, h = 2); }
  piece("microcontroller board", "bought", "#1f6f4a") translate([-bw*0.17, bd*0.14, 4]) cube([51, 21, 8], center = true);
  piece("motor driver", "bought", "#b5302b") translate([bw*0.3, bd*0.14, 5]) cube([20, 18, 10], center = true);
  piece("USB socket", "bought", "#8a8d90") translate([-bw*0.17, bd/2 - 3, 4]) cube([9, 8, 5], center = true); }
module hose(l, d) for (i = [0 : len(l) - 2]) hull() { translate(l[i]) sphere(d = d); translate(l[i + 1]) sphere(d = d); }
zT = tank_height + 8; xh = xT + tank/2 - 7; piece("water tube", "rubber", "#7fc4e0") hose([[xT + 10, 0, 44], [xT + 10, 0, 80], [xh, 0, zT - 30], [xh, 0, zT + 40], [xh + 16, 0, zT + 66], [(xh + xP)/2, 0, zT + 74], [xP - pot*0.36, 0, zT + 40], [xP - pot*0.3, 0, soil + 1]], 8);
piece("pot", "bought", "#c8643c") translate([xP, 0, 4]) difference() { union() { cylinder(d1 = pot*0.7, d2 = pot*0.92, h = pot_height); translate([0, 0, pot_height*0.8]) cylinder(d = pot, h = pot_height*0.2); } translate([0, 0, 7]) cylinder(d1 = pot*0.7 - 14, d2 = pot*0.92 - 14, h = pot_height); }
piece("soil", "soil", "#4a3426") translate([xP, 0, 11]) cylinder(d1 = pot*0.7 - 14, d2 = pot*0.9 - 16, h = soil - 7);
piece("soil moisture sensor", "bought", "#23262b") translate([xP + 6, -pot*0.27, soil + 18]) rotate([0, 8, 0]) cube([22, 4, 98], center = true);
piece("plant", "plants", "#4f9a4a") translate([xP + 6, 6, soil + 3]) { cylinder(d = 9, h = 90); for (i = [0 : leaves - 1]) rotate(i*137) translate([0, 0, 26 + i*62/leaves]) rotate([0, -28 - i*3, 0]) translate([pot*0.27, 0, 0]) scale([1, 0.46, 0.09]) sphere(d = pot*0.56); }
