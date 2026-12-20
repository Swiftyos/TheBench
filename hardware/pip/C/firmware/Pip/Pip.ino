#include "Motion.h"
// ESP32 Dev Module, Arduino-ESP32 4.0.0. Disabled until hardware calibration.
constexpr bool REVIEWED = false;
constexpr int PIN = 18, CENTRE_US = 1500, SPAN_US = 100; // placeholders, not calibration
static_assert(SPAN_US!=0 && CENTRE_US-SPAN_US>=1200 && CENTRE_US+SPAN_US<=1800 && CENTRE_US+SPAN_US>=1200 && CENTRE_US-SPAN_US<=1800);
Motion motion;
bool attached=false;
uint32_t last=0;
void idle(){
  motion.stop();
  if(attached) ledcDetach(PIN);
  attached=false;
  pinMode(PIN,OUTPUT); digitalWrite(PIN,LOW);
}
void setup(){ idle(); Serial.begin(115200); }
void loop(){
  uint32_t now=millis();
  while(Serial.available()){
    char c=Serial.read();
    if(c=='\r'||c=='\n') continue;
    if(c=='!' || (c!='L' && c!='R')){ idle(); while(Serial.available()) Serial.read(); return; }
    if(!REVIEWED){ Serial.println("LOCKED"); continue; }
    if(motion.begin(c,now)){
      attached=ledcAttach(PIN,50,16);
      if(!attached){ idle(); return; }
      last=now-20;
    }
  }
  if(!attached || now-last<20) return;
  last=now;
  float angle=motion.angleAt(now);
  if(!motion.active){ idle(); return; }
  float pulse=CENTRE_US+SPAN_US*angle/15.f;
  if(!ledcWrite(PIN,(uint32_t)(pulse*65536.f/20000.f+.5f))) idle();
}
