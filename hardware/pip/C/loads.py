"""Analytical inverse dynamics, no contact, shaft compliance or feedback model."""
from math import radians,cos
import csv
# Conservative point-mass bound on inertia: all mass at 54 mm, near the far corner.
with open('loads.csv','w') as f:
    w=csv.writer(f);w.writerow(['mass_g','horizontal_offset_mm','dt_ms','peak_Nm','static_Nm','max_deg_s'])
    for mass in (.015,.020,.030):
        for offset in (.001,.005,.010):
            for dt in (20,10,5):
                torques=[]; speeds=[]
                for i in range(0,701,dt):
                    u=i/700; a=radians(15)*(3*u*u-2*u**3)
                    speeds.append(15*6*u*(1-u)/.7)
                    alpha=radians(15)*(6-12*u)/.7**2
                    torques.append(abs(mass*.054**2*alpha)+abs(mass*9.81*offset*cos(a)))
                static=mass*9.81*offset
                assert abs(max(torques)-(static+mass*.054**2*radians(15)*6/.7**2))<1e-10
                w.writerow([mass*1000,offset*1000,dt,round(max(torques),8),round(static,8),round(max(speeds),3)])
