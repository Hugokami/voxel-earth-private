export const CTRL_CURSOR_TAP_MS=225;
export const isControlCode=code=>code==='ControlLeft'||code==='ControlRight';
const otherModifiers=e=>e.altKey||e.metaKey||e.shiftKey||e.getModifierState?.('AltGraph');

export function createControlTap({available,toggle,now=()=>performance.now()}){
  const down=new Set();
  let tapped=null;
  const cancel=()=>{tapped=null;};
  const reset=()=>{cancel();down.clear();};
  function keydown(e){
    if(!e.isTrusted)return;
    if(!isControlCode(e.code)){
      down.add(e.code);cancel();return;
    }
    if(e.repeat||down.has(e.code))return;
    const single=down.size===0;
    down.add(e.code);
    if(!single||otherModifiers(e)||e.defaultPrevented||!available(e)){cancel();return;}
    tapped={code:e.code,started:now()};
  }
  function keyup(e){
    if(!e.isTrusted)return false;
    down.delete(e.code);
    if(!isControlCode(e.code))return false;
    const attempt=tapped;
    cancel();
    if(!attempt||attempt.code!==e.code||down.size||e.ctrlKey||otherModifiers(e)||
      e.defaultPrevented||!available(e)||now()-attempt.started>CTRL_CURSOR_TAP_MS)return false;
    toggle();
    return true;
  }
  return {keydown,keyup,cancel,reset};
}
