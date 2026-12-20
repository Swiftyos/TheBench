#pragma once
#include <stdint.h>
// One command, one finite gesture. No command queue.
struct Motion {
  bool active=false;
  uint32_t start=0;
  int direction=0;
  void stop(){ active=false; direction=0; }
  bool begin(char cmd,uint32_t now){
    if(active || (cmd!='L' && cmd!='R')) return false;
    start=now; direction=cmd=='L'?-1:1; active=true; return true;
  }
  float angleAt(uint32_t now){
    uint32_t t=now-start;
    if(t>=2200) stop();
    if(!active || t<300 || t>=1900) return 0;
    float x=t<1000?(t-300)/700.f:t<1200?1.f:(1900-t)/700.f;
    return 15.f*direction*x*x*(3-2*x);
  }
};
