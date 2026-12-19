const labels=Object.freeze({edge:'Tank off solid ground',trapped:'Tank stuck'});

// Only presents the recovery state reported by the tank controller. Never
// invents a destination, offers another mode's reset, or captures move/fire.
export function createTankRecoveryControls({cue,detail,hint,button,pauseButton,status,pauseMenu},
  {reason,recover,mobile=false}){
  let shown='',paused=false;
  const action=mobile?'Tap Recover tank':'Press R to recover';
  function offered(){
    const value=reason();
    return Object.hasOwn(labels,value)?value:'';
  }
  function sync(){
    const next=offered(),open=pauseMenu.classList.contains('open');
    if(next===shown&&open===paused)return;
    shown=next;paused=open;
    cue.hidden=!next||open;
    pauseButton.hidden=!next||!open;
    detail.textContent=labels[next]??'';
    hint.textContent=next?action:'';
    status.textContent=next&&!open?labels[next]+'. '+action+'.':'';
  }
  function activate(event,viaPause){
    event.stopPropagation();
    if(!offered()||pauseMenu.classList.contains('open')!==viaPause)return false;
    if(viaPause)pauseMenu.classList.remove('open');
    const handled=recover();
    if(!handled&&viaPause)pauseMenu.classList.add('open');
    sync();
    return handled;
  }
  button.addEventListener('pointerdown',event=>event.stopPropagation());
  button.addEventListener('click',event=>activate(event,false));
  pauseButton.addEventListener('click',event=>activate(event,true));
  return {sync,key(event){
    if(event.repeat||event.altKey||event.ctrlKey||event.metaKey||
      event.target?.closest?.('input,select,textarea,a,[contenteditable]')||
      pauseMenu.classList.contains('open')||!offered())return false;
    event.preventDefault();
    recover();
    sync();
    return true;
  }};
}
