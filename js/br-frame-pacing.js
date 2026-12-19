// BR adapts only the 3D pixel count. Keep HUD, simulation, aim, and graphics prefs intact.
const SCALE=[1,.86,.74,.64];

export function createBrFrameBudget(){
  let level=0,count=0,total=0,slow=0,good=0;
  function clear(){ count=total=slow=0; }
  return {
    get scale(){return SCALE[level];},
    reset(){
      const changed=level!==0;
      level=good=0;clear();
      return changed;
    },
    observe(ms){
      // When the tab wakes, disregard the suspension gap instead of dropping quality.
      if(!(ms>0))return false;
      if(ms>250){good=0;clear();return false;}
      count++;total+=ms;if(ms>25)slow++;
      if(total<500||count<8)return false;
      const average=total/count,late=slow/count;
      clear();
      if(average>22||late>.25){
        good=0;
        if(level<SCALE.length-1){level++;return true;}
      }else if(average<17.8&&late<.08){
        if(level&&++good>=10){good=0;level--;return true;}
      }else good=0;
      return false;
    }
  };
}

// At most one deliberate tap may wait for the current weapon's final 100ms of recovery.
export function createBrPressBuffer(){
  let pending=null,expires=0;
  const clear=()=>{pending=null;expires=0;};
  return {
    clear,
    press(now,weapon,delay,shoot){
      clear();
      if(!weapon||!Number.isFinite(delay))return;
      if(delay<=0)shoot();
      else if(delay<=.1){pending=weapon;expires=now+140;}
    },
    tick(now,weapon,delay,shoot){
      if(!pending)return;
      if(now>expires||pending!==weapon||!Number.isFinite(delay)){clear();return;}
      if(delay<=0){clear();shoot();}
    }
  };
}
