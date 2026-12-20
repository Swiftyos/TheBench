# Load and fit screen
Adafruit #169 https://www.adafruit.com/product/169 lists TowerPro SG92R, 23 x 11 x 29 mm, 9 g, 4.8 V nominal, 3–6 V DC, 0.1 s/60° at 4.8 V and 2.5 kgf cm (~0.245 N m). These do not establish simultaneous continuous torque and speed. No sustained margin can be claimed. Confirm voltage, rated radial load, duty, stall and supply current with the exact supplier. 5 V candidate only.

P03 CAD volume 9.157 cm³ × assumed solid PLA 1.24 g/cm³ = 11.35 g; 8.65 g left for film, horn and retention at 20 g. Weigh actual assembly. Horizontal offset 5 mm gives gravity moment 0.02 × 9.81 × 0.005 = 0.000981 N m. At a 10 mm axial cantilever the same mass creates about 0.00196 N m overturning moment, separate from roll. No bearing acceptance. See simulation.md.

R8: using unchanged B face as estimate. At the full 54 mm radius a concentrated 20 g mass would impose up to 0.0106 N m about Y under gravity (−Z), reacted by the shaft. Direct horn ratio 1. Loss of power: assume free backdrive, not holding torque. R6 jam, braking current, RMS duty, cable derating and thermal margins unknown: no servo or supply selection approved.
