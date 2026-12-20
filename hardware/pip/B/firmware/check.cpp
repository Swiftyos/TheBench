#include "Pip/Motion.h"
#include <cassert>
#include <cmath>
#include <cstdio>
#include <initializer_list>
int main(){
  Motion m;
  assert(!m.begin('X',0));
  for(int dir: {-1,1}){
    uint32_t start=0xffffff00;
    assert(m.begin(dir<0?'L':'R',start)); assert(!m.begin('R',start));
    float prev=0;
    for(unsigned t=0;t<=2200;t+=20){
      float a=m.angleAt(start+t);
      assert(a*dir>=0 && fabs(a)<=15.0001 && fabs(a-prev)<.65);
      if(t==1100) assert(a==dir*15);
      if(t>=1900) assert(a==0);
      prev=a;
    }
    assert(!m.active);
  }
  m.begin('R',0);m.stop();assert(m.angleAt(1000)==0);
  puts("PASS: L/R, wraparound, busy, invalid, 20ms step, peak, return, idle and stop");
}
