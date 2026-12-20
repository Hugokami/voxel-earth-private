const accountPath='/api/account';
const signInPath='/api/account?signIn=1';

// A launcher enhancement only. It never reads saves, identity details, or storage.
export function attachLauncherAccount({root,signIn,signOut,state,feedback,request,navigate,timeout=()=>AbortSignal.timeout(4500)}){
  let capability=false,signedIn=false,busy=false,revision=0,disposed=false;
  function paint(){
    root.hidden=!capability;
    signIn.hidden=signedIn;
    signOut.hidden=!signedIn;
    state.hidden=!signedIn;
    signIn.disabled=signOut.disabled=busy;
  }
  function tell(message){feedback.textContent=message;feedback.hidden=!message;}
  const options=method=>({method,credentials:'same-origin',cache:'no-store',redirect:'error',signal:timeout()});
  async function refresh(){
    const ticket=++revision;
    try{
      const response=await request(accountPath,options('GET'));
      if(!response.ok)throw new Error('Account status unavailable');
      const payload=await response.json();
      if(disposed||ticket!==revision)return;
      capability=payload?.enabled===true;
      signedIn=capability&&!!payload.account&&typeof payload.account==='object'&&!Array.isArray(payload.account);
    }catch{
      if(disposed||ticket!==revision)return;
      capability=false;signedIn=false;
    }
    paint();
  }
  async function start(e){
    if(!e.isTrusted||disposed||busy||!capability||signedIn)return;
    ++revision;busy=true;tell('');paint();
    try{
      const response=await request(signInPath,options('POST'));
      if(!response.ok)throw new Error('Sign-in unavailable');
      const payload=await response.json();
      const url=new URL(payload.authorizationUrl);
      if(url.origin!=='https://accounts.google.com'||url.pathname!=='/o/oauth2/v2/auth'||url.username||url.password)
        throw new Error('Unexpected sign-in destination');
      if(!disposed)navigate(url.href);
    }catch{
      if(!disposed)tell('Could not open Google sign-in. Try again or keep playing as a guest.');
    }finally{
      busy=false;
      if(!disposed)paint();
    }
  }
  async function end(e){
    if(!e.isTrusted||disposed||busy||!capability||!signedIn)return;
    const restoreFocus=root.ownerDocument?.activeElement===signOut;
    ++revision;busy=true;tell('');paint();
    try{
      const response=await request(accountPath,options('POST'));
      if(!response.ok)throw new Error('Sign-out unavailable');
      if(disposed)return;
      signedIn=false;tell('Signed out. You can keep playing as a guest.');
    }catch{
      if(!disposed)tell('Could not sign out. Try again.');
    }finally{
      busy=false;
      if(!disposed){
        paint();
        if(!signedIn&&restoreFocus)signIn.focus();
      }
    }
  }
  signIn.addEventListener('click',start);
  signOut.addEventListener('click',end);
  paint();
  return {refresh,dispose(){
    disposed=true;++revision;
    signIn.removeEventListener('click',start);
    signOut.removeEventListener('click',end);
  }};
}

function boot(){
  const $=id=>document.getElementById(id), root=$('launcher-account');
  if(!root)return;
  const ui=attachLauncherAccount({root,signIn:$('launcher-google-sign-in'),signOut:$('launcher-google-sign-out'),
    state:$('launcher-account-state'),feedback:$('launcher-account-feedback'),request:(...a)=>fetch(...a),
    navigate:path=>window.location.assign(path)});
  const idle=()=>typeof requestIdleCallback==='function'
    ?requestIdleCallback(()=>void ui.refresh(),{timeout:1800})
    :setTimeout(()=>void ui.refresh(),300);
  if(document.readyState==='complete')idle();else window.addEventListener('load',idle,{once:true});
  window.addEventListener('pageshow',e=>{if(e.persisted)idle();});
}
if(typeof document!=='undefined')boot();
