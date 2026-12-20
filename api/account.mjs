import {randomBytes,timingSafeEqual} from 'node:crypto';

const PATH='/api/account';
const LOGIN_COOKIE='__Host-ve_google_login';
const SESSION_COOKIE='__Host-ve_account';
const LOGIN_AUDIENCE='voxel-earth/google-login/v1';
const SESSION_AUDIENCE='voxel-earth/account/v1';
const LOGIN_TTL=300;
const SESSION_TTL=3600;
const GoogleIssuers=new Set(['https://accounts.google.com','accounts.google.com']);
const ProfileScopes=new Set(['openid','profile','https://www.googleapis.com/auth/userinfo.profile']);
const RANDOM=/^[A-Za-z0-9_-]{43}$/;
const VERIFIER=/^[A-Za-z0-9._~-]{43,128}$/;
const COMPACT=/^[A-Za-z0-9_.-]{1,3800}$/;
const CLIENT=/^[a-zA-Z0-9-]{10,180}\.apps\.googleusercontent\.com$/;
const DEPLOY_SECRET=/^[A-Za-z0-9_-]{16,256}$/;

function parseUrl(text){try{return new URL(text);}catch{return null;}}
const secret=()=>randomBytes(32).toString('base64url');

function configured(env){
  const rawOrigin=env.VE_ACCOUNT_ORIGIN;
  const origin=parseUrl(rawOrigin);
  const clientId=env.VE_GOOGLE_CLIENT_ID;
  const clientSecret=env.VE_GOOGLE_CLIENT_SECRET;
  const encoded=env.VE_ACCOUNT_COOKIE_KEY;
  if(!origin||origin.protocol!=='https:'||origin.username||origin.password
      ||origin.pathname!=='/'||origin.search||origin.hash||(![origin.origin,origin.origin+'/'].includes(rawOrigin))
      ||typeof clientId!=='string'||!CLIENT.test(clientId)||typeof clientSecret!=='string'||!DEPLOY_SECRET.test(clientSecret)
      ||typeof encoded!=='string'||!RANDOM.test(encoded))return null;
  const key=Buffer.from(encoded,'base64url');
  if(key.length!==32||key.toString('base64url')!==encoded||new Set(key).size<8)return null;
  return {origin:origin.origin,redirectUri:origin.origin+PATH,clientId,clientSecret,key};
}

function headerSet(){
  return new Headers({
    'Cache-Control':'private, no-store, max-age=0',
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff',
    'Cross-Origin-Resource-Policy':'same-origin',
    'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"
  });
}
function json(value,status=200,headers=headerSet()){
  return Response.json(value,{status,headers});
}
function redirect(target,headers=headerSet()){
  headers.set('Location',target);
  return new Response(null,{status:303,headers});
}
function cookie(headers,name,value,ttl){
  headers.append('Set-Cookie',name+'='+value+'; Path=/; Max-Age='+ttl+'; Secure; HttpOnly; SameSite=Lax');
}
function getCookie(request,name){
  const raw=request.headers.get('cookie');
  if(!raw||raw.length>16000)return null;
  const matching=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
  if(matching.length!==1)return null;
  const value=matching[0].slice(name.length+1);
  return COMPACT.test(value)?value:null;
}
function exactSecret(received,expected){
  return typeof received==='string'&&typeof expected==='string'&&RANDOM.test(received)&&RANDOM.test(expected)
    &&timingSafeEqual(Buffer.from(received),Buffer.from(expected));
}
async function googleProvider(config){
  const {OAuth2Client}=await import('google-auth-library');
  return new OAuth2Client({clientId:config.clientId,clientSecret:config.clientSecret,
    redirectUri:config.redirectUri,transporterOptions:{timeout:6000}});
}

// This account is a local browser session only. No database, refresh token, Google API access, or cloud game data.
export function createAccountHandler({env=process.env,makeGoogleClient=googleProvider,now=Date.now}={}){
  const config=configured(env);
  let googlePromise;
  const google=()=>googlePromise??=Promise.resolve().then(()=>makeGoogleClient(config));
  const issued=()=>Math.floor(now()/1000);

  async function seal(audience,data,ttl){
    const {EncryptJWT}=await import('jose');
    const start=issued();
    return new EncryptJWT(data)
      .setProtectedHeader({alg:'dir',enc:'A256GCM'})
      .setIssuer(config.origin).setAudience(audience).setIssuedAt(start).setExpirationTime(start+ttl)
      .encrypt(config.key);
  }
  async function unseal(request,name,audience,ttl){
    const value=getCookie(request,name);
    if(!value)return null;
    try{
      const {jwtDecrypt}=await import('jose');
      const {payload}=await jwtDecrypt(value,config.key,{
        issuer:config.origin,audience,requiredClaims:['iat','exp'],maxTokenAge:ttl,
        keyManagementAlgorithms:['dir'],contentEncryptionAlgorithms:['A256GCM'],currentDate:new Date(now())
      });
      return payload;
    }catch{return null;}
  }
  function result(outcome,headers){
    return redirect(outcome==='ok'?'/':'/?account='+outcome,headers);
  }

  function mayStart(request){
    const site=request.headers.get('sec-fetch-site');
    const mode=request.headers.get('sec-fetch-mode');
    const realOrigin=request.headers.get('origin');
    if(request.headers.has('purpose')||request.headers.has('sec-purpose')||(mode&&mode!=='navigate')
        ||(realOrigin&&realOrigin!==config.origin))return false;
    if(site)return site==='same-origin'||site==='none';
    // Compatibility for older browsers that send a same-origin navigation Referer instead of Fetch Metadata.
    return realOrigin===config.origin||parseUrl(request.headers.get('referer'))?.origin===config.origin;
  }

  async function startLogin(request,jsonHandoff=false){
    const site=request.headers.get("sec-fetch-site");
    const validPost=request.headers.get("origin")===config.origin&&(!site||site==="same-origin");
    if(!(jsonHandoff?validPost:mayStart(request)))return json({error:'forbidden'},403);
    try{
      const client=await google();
      const state=secret(),nonce=secret();
      const {codeVerifier,codeChallenge}=await client.generateCodeVerifierAsync();
      if(!VERIFIER.test(codeVerifier)||!RANDOM.test(codeChallenge))return result('error');
      const target=client.generateAuthUrl({
        redirect_uri:config.redirectUri,response_type:'code',scope:['openid','profile'],
        access_type:'online',include_granted_scopes:false,prompt:'select_account',
        code_challenge:codeChallenge,code_challenge_method:'S256',state,nonce
      });
      const googleUrl=parseUrl(target);
      if(googleUrl?.origin!=='https://accounts.google.com'||googleUrl.pathname!=='/o/oauth2/v2/auth'
          ||googleUrl.username||googleUrl.password)return result('error');
      const headers=headerSet();
      cookie(headers,LOGIN_COOKIE,await seal(LOGIN_AUDIENCE,{state,nonce,codeVerifier},LOGIN_TTL),LOGIN_TTL);
      return jsonHandoff?json({authorizationUrl:googleUrl.href},200,headers):redirect(googleUrl.href,headers);
    }catch{return result('error');}
  }

  async function finishLogin(request,query){
    const txn=await unseal(request,LOGIN_COOKIE,LOGIN_AUDIENCE,LOGIN_TTL);
    if(!txn||query.getAll('state').length!==1||!exactSecret(query.get('state'),txn.state)
        ||typeof txn.nonce!=='string'||!RANDOM.test(txn.nonce)||typeof txn.codeVerifier!=='string'
        ||!VERIFIER.test(txn.codeVerifier))return result('error');
    const headers=headerSet();
    cookie(headers,LOGIN_COOKIE,'',0);
    const providerError=query.get('error');
    if(query.has('error')){
      return result(query.getAll('error').length===1&&providerError==='access_denied'&&!query.has('code')
        ?'cancelled':'error',headers);
    }
    const code=query.get('code');
    if(query.getAll('code').length!==1||!code||code.length>4096||/[\u0000-\u0020\u007f]/u.test(code))
      return result('error',headers);
    try{
      const client=await google();
      const {tokens}=await client.getToken({code,codeVerifier:txn.codeVerifier,redirect_uri:config.redirectUri});
      if(!tokens?.id_token||typeof tokens.id_token!=='string'||tokens.id_token.length>12000
          ||(tokens.scope!==undefined&&(typeof tokens.scope!=='string'||tokens.scope.trim().split(/\s+/).some(s=>!ProfileScopes.has(s)))))
        return result('error',headers);
      const verified=await client.verifyIdToken({idToken:tokens.id_token,audience:config.clientId});
      const claims=verified.getPayload();
      if(!claims||!GoogleIssuers.has(claims.iss)||claims.aud!==config.clientId
          ||(claims.azp!==undefined&&claims.azp!==config.clientId)
          ||typeof claims.sub!=='string'||claims.sub.length<1||claims.sub.length>255
          ||!Number.isSafeInteger(claims.exp)||claims.exp<=issued()||!exactSecret(claims.nonce,txn.nonce))return result('error',headers);
      // No Google profile fields, subject, email, tokens or photo leave this exchange.
      cookie(headers,SESSION_COOKIE,await seal(SESSION_AUDIENCE,{google:true},SESSION_TTL),SESSION_TTL);
      return result('ok',headers);
    }catch{return result('error',headers);}
  }

  return async function account(request){
    const url=parseUrl(request.url);
    if(!url||url.pathname!==PATH)return json({error:'not_found'},404);
    if(!['GET','POST'].includes(request.method)){
      const headers=headerSet();headers.set('Allow','GET, POST');
      return json({error:'method_not_allowed'},405,headers);
    }
    if(!config||url.origin!==config.origin){
      return request.method==='GET'&&!url.search
        ?json({enabled:false,account:null}):json({error:'unavailable'},404);
    }
    const query=url.searchParams;
    if(request.method==='POST'){
      if(query.has('signIn')){
        if(query.size!==1||query.get('signIn')!=='1')return json({error:'bad_request'},400);
        return startLogin(request,true);
      }
      const site=request.headers.get('sec-fetch-site');
      if(url.search||request.headers.get('origin')!==config.origin||(site&&site!=='same-origin'))
        return json({error:'forbidden'},403);
      const headers=headerSet();
      cookie(headers,SESSION_COOKIE,'',0);
      cookie(headers,LOGIN_COOKIE,'',0);
      return json({enabled:true,account:null,signInPath:PATH+'?signIn=1'},200,headers);
    }
    if(query.has('signIn')){
      if(query.size!==1||query.get('signIn')!=='1')return json({error:'bad_request'},400);
      return startLogin(request);
    }
    if(query.has('code')||query.has('state')||query.has('error'))return finishLogin(request,query);
    if(url.search)return json({error:'bad_request'},400);
    const saved=await unseal(request,SESSION_COOKIE,SESSION_AUDIENCE,SESSION_TTL);
    return json({enabled:true,account:saved?.google===true?{provider:'google'}:null,
      signInPath:PATH+'?signIn=1'});
  };
}

export default {fetch:createAccountHandler()};
