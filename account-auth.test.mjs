import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {OAuth2Client} from 'google-auth-library';
import {jwtDecrypt,generateKeyPair,exportSPKI,SignJWT} from 'jose';
import vercelFunction,{createAccountHandler} from './api/account.mjs';

const origin='https://voxel-test.example';
const path='/api/account';
const startPath=path+'?signIn=1';
const clientId='fixture-123456789.apps.googleusercontent.com';
const env={
  VE_ACCOUNT_ORIGIN:origin,VE_GOOGLE_CLIENT_ID:clientId,
  VE_GOOGLE_CLIENT_SECRET:'fixture-not-a-real-google-secret',
  VE_ACCOUNT_COOKIE_KEY:Buffer.from(Array.from({length:32},(_,i)=>i+1)).toString('base64url')
};
const t0=Date.parse('2026-12-18T09:00:00Z');
const nav={'sec-fetch-site':'same-origin','sec-fetch-mode':'navigate'};
const browserPost={origin,'sec-fetch-site':'same-origin'};
const startCookie='__Host-ve_google_login';
const accountCookie='__Host-ve_account';
const sampleIdToken='signed-in-google-fixture';
const sampleCode='4/explicit-browser-sign-in';
const disabled={enabled:false,account:null};
const guest={enabled:true,account:null,signInPath:startPath};
const request=(p=path,headers={},method='GET',base=origin)=>new Request(base+p,{method,headers});
const pair=value=>value.split(';')[0];
const cookies=res=>res.headers.getSetCookie();

function fixture(changes={}){
  let time=t0,nonce=null,creations=0;
  const exchange=[],verifies=[];
  const handler=createAccountHandler({
    env:{...env,...changes.env},now:()=>time,
    makeGoogleClient(config){
      creations++;
      const client=new OAuth2Client({clientId:config.clientId,clientSecret:config.clientSecret,redirectUri:config.redirectUri});
      client.getToken=async args=>{
        exchange.push(args);
        return {tokens:{
          id_token:sampleIdToken,scope:'openid https://www.googleapis.com/auth/userinfo.profile',
          access_token:'disposable-fixture-access',refresh_token:'disposable-fixture-refresh',...changes.tokens
        }};
      };
      client.verifyIdToken=async args=>{
        verifies.push(args);
        if(changes.verificationFailure)throw Error('test signature validation rejected this token');
        return {getPayload:()=>({
          iss:'https://accounts.google.com',aud:clientId,sub:'disposable-subject',nonce,azp:clientId,exp:Math.floor(t0/1000)+600,
          email:'mock-user@example.test',name:'Mock Profile',picture:'https://images.example.test/head.png',
          ...changes.claims
        })};
      };
      return client;
    }
  });
  async function start(headers=nav){
    const res=await handler(request(startPath,headers));
    const url=new URL(res.headers.get('location'));
    nonce=url.searchParams.get('nonce');
    return {res,url,state:url.searchParams.get('state'),txn:pair(cookies(res)[0])};
  }
  async function callback({state,txn},params={}){
    const q=new URLSearchParams({state,code:sampleCode,...params});
    return handler(request(path+'?'+q,{'cookie':txn,'sec-fetch-site':'cross-site','sec-fetch-mode':'navigate'}));
  }
  return {handler,exchange,verifies,start,callback,elapsed:ms=>{time+=ms;},created:()=>creations};
}

test('the same-origin route fails closed to guest with missing config or wrong actual HTTPS origin',async ()=>{
  assert.equal(typeof vercelFunction.fetch,'function');
  const off=createAccountHandler({env:{},makeGoogleClient:()=>assert.fail('disabled must not call Google')});
  assert.deepEqual(await (await off(request())).json(),disabled);
  assert.equal((await off(request(startPath,nav))).status,404);
  assert.equal((await off(request(path,browserPost,'POST'))).status,404);
  const h=fixture();
  for(const base of ['https://preview.example','http://voxel-test.example','https://voxel-test.example.evil']){
    const res=await h.handler(request(path,{'x-forwarded-host':'voxel-test.example','x-forwarded-proto':'https'},'GET',base));
    assert.deepEqual(await res.json(),disabled);
    assert.deepEqual(cookies(res),[]);
  }
  for(const partial of [{VE_ACCOUNT_ORIGIN:'http://voxel-test.example'},
    {VE_ACCOUNT_ORIGIN:origin+'/prefix'},{VE_GOOGLE_CLIENT_ID:''},
    {VE_ACCOUNT_COOKIE_KEY:'not-a-256-bit-secret'},{VE_GOOGLE_CLIENT_SECRET:''}]){
    const broken=fixture({env:partial});
    assert.deepEqual(await (await broken.handler(request())).json(),disabled);
    assert.equal(broken.created(),0);
  }
  const ready=await h.handler(request());
  assert.deepEqual(await ready.json(),guest);
  assert.equal(ready.headers.get('cache-control').includes('no-store'),true);
  assert.equal(h.created(),0);
  const method=await h.handler(request(path,{},'DELETE'));
  assert.equal(method.status,405);assert.equal(method.headers.get('allow'),'GET, POST');
  assert.equal((await h.handler(request('/api/account-extra'))).status,404);
});

test('only an explicit launcher navigation can send the browser to Google',async ()=>{
  const h=fixture();
  for(const headers of [{},{'sec-fetch-site':'cross-site','sec-fetch-mode':'navigate'},
    {'sec-fetch-site':'same-site','sec-fetch-mode':'navigate'},
    {'sec-fetch-site':'same-origin','sec-fetch-mode':'cors'},
    {...nav,'sec-purpose':'prefetch'}, {...nav,origin:'https://other.example'}]){
    const res=await h.handler(request(startPath,headers));
    assert.equal(res.status,403);assert.equal(res.headers.has('location'),false);
  }
  assert.equal((await h.handler(request(startPath+'&next=https://other.example',nav))).status,400);
  assert.equal(h.created(),0);
  // Real library constructs the external URL; this test intentionally does not follow it.
  const real=createAccountHandler({env,now:()=>t0});
  const res=await real(request(startPath,nav));
  assert.equal(res.status,303);
  const url=new URL(res.headers.get('location'));
  const q=url.searchParams;
  assert.equal(url.origin,'https://accounts.google.com');assert.equal(url.pathname,'/o/oauth2/v2/auth');
  assert.equal(q.get('response_type'),'code');assert.equal(q.get('client_id'),clientId);
  assert.equal(q.get('redirect_uri'),origin+path);
  assert.equal(q.get('scope'),'openid profile');
  assert.equal(q.get('access_type'),'online');
  assert.equal(q.get('include_granted_scopes'),'false');
  assert.equal(q.get('prompt'),'select_account');
  assert.equal(q.get('code_challenge_method'),'S256');
  assert.match(q.get('code_challenge'),/^[A-Za-z0-9_-]{43}$/);
  assert.match(q.get('state'),/^[A-Za-z0-9_-]{43}$/);
  assert.match(q.get('nonce'),/^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(q.get('state'),q.get('nonce'));
  assert.equal(url.href.includes(env.VE_GOOGLE_CLIENT_SECRET),false);
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.equal(cookies(res).length,1);
  assert.match(cookies(res)[0],/^__Host-ve_google_login=.*; Path=\/; Max-Age=300; Secure; HttpOnly; SameSite=Lax$/);
  assert.equal(cookies(res)[0].includes(q.get('nonce')),false);
  const old=await h.start({referer:origin+'/'});
  assert.equal(old.res.status,303,'legacy same-origin navigation still works');
});

test('browser POST obtains only a Google handoff and requires the exact origin',async ()=>{
  const h=fixture();
  for(const headers of [{},{origin:'https://sibling.example'},{origin,'sec-fetch-site':'cross-site'}]){
    const no=await h.handler(request(startPath,headers,'POST'));
    assert.equal(no.status,403);assert.deepEqual(cookies(no),[]);
  }
  const ok=await h.handler(request(startPath,{origin},'POST'));
  assert.equal(ok.status,200);assert.equal(ok.headers.has('location'),false);
  const url=new URL((await ok.json()).authorizationUrl);
  assert.equal(url.origin,'https://accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'),origin+path);
  assert.equal(url.searchParams.get('scope'),'openid profile');
  assert.match(cookies(ok)[0],/^__Host-ve_google_login=/);
});

test('callback ties state to current encrypted browser transaction and one-time Google code',async ()=>{
  const h=fixture();
  const first=await h.start(),fresh=await h.start();
  assert.notEqual(first.state,fresh.state);
  assert.notEqual(first.txn,fresh.txn);
  const missing=await h.callback({...fresh,txn:''});
  const wrong=await h.callback({...fresh,state:first.state});
  const corrupt=await h.callback({...fresh,txn:fresh.txn.replace('=', '=bogus')});
  for(const res of [missing,wrong,corrupt]){
    assert.equal(res.headers.get('location'),'/?account=error');
    assert.deepEqual(cookies(res),[],'stale callback cannot clear current login cookie');
  }
  const dup=await h.handler(request(path+'?code=once&code=twice&state='+fresh.state,{cookie:fresh.txn}));
  assert.equal(dup.headers.get('location'),'/?account=error');
  assert.match(cookies(dup)[0],/^__Host-ve_google_login=; Path=\/; Max-Age=0;/);
  assert.equal(h.exchange.length,0);
  h.elapsed(301000);
  const expired=await h.callback(fresh);
  assert.equal(expired.headers.get('location'),'/?account=error');
  assert.equal(h.exchange.length,0);
});

test('verified code callback creates a short encrypted Google presence marker, with no retained identity',async ()=>{
  const h=fixture();
  const tx=await h.start();
  const res=await h.callback(tx);
  assert.equal(res.status,303);
  assert.equal(res.headers.get('location'),'/');
  assert.deepEqual(h.verifies,[{idToken:sampleIdToken,audience:clientId}]);
  assert.equal(h.exchange.length,1);
  assert.equal(h.exchange[0].code,sampleCode);
  assert.match(h.exchange[0].codeVerifier,/^[A-Za-z0-9._~-]{43,128}$/);
  assert.equal(h.exchange[0].redirect_uri,origin+path);
  assert.equal(cookies(res).length,2);
  assert.match(cookies(res)[0],/^__Host-ve_google_login=; Path=\/; Max-Age=0;/);
  assert.match(cookies(res)[1],/^__Host-ve_account=.*; Path=\/; Max-Age=3600; Secure; HttpOnly; SameSite=Lax$/);
  const session=pair(cookies(res)[1]);
  const {payload}=await jwtDecrypt(session.slice(accountCookie.length+1),Buffer.from(env.VE_ACCOUNT_COOKIE_KEY,'base64url'),
    {currentDate:new Date(t0)});
  assert.deepEqual(Object.keys(payload).sort(),['aud','exp','google','iat','iss']);
  assert.equal(payload.google,true);
  assert.equal(payload.exp-payload.iat,3600);
  const status=await h.handler(request(path,{cookie:session}));
  assert.deepEqual(await status.json(),{...guest,account:{provider:'google'}});
  const guestAgain=await h.handler(request(path,{cookie:accountCookie+'='+tx.txn.slice(startCookie.length+1)}));
  assert.deepEqual(await guestAgain.json(),guest,'transaction audience cannot be used as account');
  const tampered=await h.handler(request(path,{cookie:session.replace('=', '=bogus')}));
  assert.deepEqual(await tampered.json(),guest);
  const duplicate=await h.handler(request(path,{cookie:session+'; '+session}));
  assert.deepEqual(await duplicate.json(),guest);
  const wrongKey=fixture({env:{VE_ACCOUNT_COOKIE_KEY:randomBytes(32).toString('base64url')}});
  assert.deepEqual(await (await wrongKey.handler(request(path,{cookie:session}))).json(),guest);
  h.elapsed(3601000);
  assert.deepEqual(await (await h.handler(request(path,{cookie:session}))).json(),guest);
});

test('Google denial or malformed/unauthenticated responses never make a session',async ()=>{
  const h=fixture();
  const tx=await h.start();
  const denied=await h.handler(request(path+'?error=access_denied&state='+tx.state,{cookie:tx.txn}));
  assert.equal(denied.headers.get('location'),'/?account=cancelled');
  assert.equal(cookies(denied).length,1);
  assert.equal(h.exchange.length,0);

  for(const opts of [{verificationFailure:true},{claims:{iss:'https://other.example'}},
    {claims:{aud:'other.apps.googleusercontent.com'}},{claims:{azp:'different.apps.googleusercontent.com'}},
    {claims:{sub:''}},{claims:{exp:Math.floor(t0/1000)-1}},{claims:{nonce:'A'.repeat(43)}},{tokens:{id_token:null}},
    {tokens:{scope:'openid profile https://mail.google.com/'}}]){
    const g=fixture(opts);
    const failed=await g.callback(await g.start());
    assert.equal(failed.headers.get('location'),'/?account=error');
    assert.equal(cookies(failed).length,1);
    assert.equal(cookies(failed).some(x=>x.startsWith(accountCookie+'=')),false);
  }
});

test('sign-out rejects foreign requests and clears only the two local cookies',async ()=>{
  const h=fixture();
  for(const headers of [{},{origin:'https://other.example'}, {...browserPost,'sec-fetch-site':'same-site'}]){
    const res=await h.handler(request(path,headers,'POST'));
    assert.equal(res.status,403);assert.deepEqual(cookies(res),[]);
  }
  const done=await h.handler(request(path,browserPost,'POST'));
  assert.equal(done.status,200);
  assert.deepEqual(await done.json(),guest);
  assert.deepEqual(cookies(done),[accountCookie,startCookie].map(name=>name+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax'));
  assert.equal(h.created(),0,'signing out locally does not contact Google');
});

test('the real Google library validates signed ID tokens with offline fixture keys',async ()=>{
  const {privateKey,publicKey}=await generateKeyPair('RS256',{extractable:true});
  const trusted=await exportSPKI(publicKey);
  const foreign=await generateKeyPair('RS256');
  let signedToken;
  const login=createAccountHandler({
    env,makeGoogleClient:config=>{
      const client=new OAuth2Client({clientId:config.clientId,clientSecret:config.clientSecret,redirectUri:config.redirectUri});
      client.getToken=async()=>({tokens:{id_token:signedToken}});
      // Only the OAuth code exchange and Google cert endpoint are replaced. Verification itself is the real SDK.
      client.getFederatedSignonCertsAsync=async()=>({certs:{'offline-test':trusted}});
      return client;
    }
  });
  async function authenticate(signer,audience=clientId){
    const start=await login(request(startPath,nav));
    const authUrl=new URL(start.headers.get('location'));
    const q=authUrl.searchParams;
    const iat=Math.floor(Date.now()/1000);
    signedToken=await new SignJWT({nonce:q.get('nonce')})
      .setProtectedHeader({alg:'RS256',kid:'offline-test'}).setIssuer('https://accounts.google.com')
      .setSubject('offline-fixture').setAudience(audience).setIssuedAt(iat).setExpirationTime(iat+120).sign(signer);
    const callback=new URLSearchParams({code:sampleCode,state:q.get('state')});
    return login(request(path+'?'+callback,{cookie:pair(cookies(start)[0])}));
  }
  assert.equal((await authenticate(privateKey)).headers.get('location'),'/');
  assert.equal((await authenticate(foreign.privateKey)).headers.get('location'),'/?account=error');
  assert.equal((await authenticate(privateKey,'not-our-client')).headers.get('location'),'/?account=error');
});

test('the public runtime has no Node auth support, package manifests or credentials',async()=>{
  const {files}=await import('./bench/runtime.mjs');
  for(const file of ['/api/account.mjs','/package.json','/package-lock.json','/node_modules','/.env.local']){
    assert.equal(files.has(file),false,file);
  }
  assert.equal([...files.keys()].some(f=>/^\/(?:api|server|node_modules)(?:\/|$)/.test(f)),false);
});
