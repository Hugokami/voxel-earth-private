import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {attachLauncherAccount} from './js/launcher-account.js';

class Node {
  events=new Map();
  addEventListener(k,fn){this.events.set(k,fn);}
  removeEventListener(k,fn){if(this.events.get(k)===fn)this.events.delete(k);}
  click(isTrusted=true){return this.events.get('click')?.({isTrusted});}
  focus(){this.focused=true;}
}
function setup(payload){
  const [root,signIn,signOut,state,feedback]=Array.from({length:5},()=>new Node());
  root.ownerDocument={activeElement:signOut};
  const calls=[],destinations=[];
  let response=payload;
  const ui=attachLauncherAccount({root,signIn,signOut,state,feedback,request:async(path,options)=>{
    calls.push([path,options]);
    if(response instanceof Error)throw response;
    return {ok:response?.ok!==false,json:async()=>response};
  },navigate:path=>destinations.push(path),timeout:()=>null});
  return {root,signIn,signOut,state,feedback,calls,destinations,ui,set:v=>{response=v;}};
}
test('guest is default and disabled, failed, or non-JSON endpoint does not show account UI',async()=>{
  for(const r of [{enabled:false},{ok:false},new Error('offline')]){
    const h=setup(r);
    assert.equal(h.root.hidden,true);
    assert.equal(h.calls.length,0);
    await h.ui.refresh();
    assert.equal(h.root.hidden,true);
    h.signIn.click();
    assert.deepEqual(h.destinations,[]);
  }
  const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
  assert.match(html,/id="launcher-account"[^>]*hidden/);
  assert.match(html,/id="btn-start"/);
  assert.match(html,/You can play as a guest/);
});
test('configured guest must intentionally choose the pinned first-party sign-in path',async()=>{
  const h=setup({enabled:true,account:null,signInPath:'https://not-game.invalid/redirect'});
  await h.ui.refresh();
  assert.equal(h.root.hidden,false);
  assert.equal(h.signIn.hidden,false);
  assert.equal(h.signOut.hidden,true);
  h.signIn.click(false);
  assert.deepEqual(h.destinations,[]);
  h.set({authorizationUrl:'https://accounts.google.com/o/oauth2/v2/auth?test=1'});
  await h.signIn.click();
  assert.deepEqual(h.destinations,['https://accounts.google.com/o/oauth2/v2/auth?test=1']);
  assert.deepEqual(h.calls.map(([p,o])=>[p,o.method,o.credentials,o.redirect]),[['/api/account','GET','same-origin','error'],['/api/account?signIn=1','POST','same-origin','error']]);
  h.set({authorizationUrl:'https://elsewhere.invalid/o/oauth2/v2/auth'});
  await h.signIn.click();
  assert.equal(h.destinations.length,1);
  assert.match(h.feedback.textContent,/keep playing as a guest/);
});
test('signed-in UI never surfaces returned name or email and POST signout restores guest control',async()=>{
  const h=setup({enabled:true,account:{name:'Sensitive Name',email:'private@example.test'}});
  await h.ui.refresh();
  assert.equal(h.signIn.hidden,true);
  assert.equal(h.signOut.hidden,false);
  assert.equal(h.state.hidden,false);
  assert.doesNotMatch(h.feedback.textContent??'',/Sensitive|example/);
  await h.signOut.click(false);
  assert.equal(h.calls.length,1);
  await h.signOut.click();
  assert.deepEqual(h.calls.map(([p,o])=>[p,o.method]),[['/api/account','GET'],['/api/account','POST']]);
  assert.equal(h.signIn.hidden,false);
  assert.equal(h.signOut.hidden,true);
  assert.equal(h.signIn.focused,true);
  assert.match(h.feedback.textContent,/keep playing as a guest/);
});
test('failed sign-out does not pretend the session changed',async()=>{
  const h=setup({enabled:true,account:{}});
  await h.ui.refresh();
  h.set({ok:false});await h.signOut.click();
  assert.equal(h.state.hidden,false);
  assert.match(h.feedback.textContent,/Could not sign out/);
  h.ui.dispose();await h.signOut.click();
  assert.equal(h.calls.length,2);
});
