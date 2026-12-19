import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AudioEngine,installGameplayAudioUnlock} from './js/audio.js';
import {createFootstepCadence,footstepSurface} from './js/footstep-foley.js';
import {B} from './js/world.js';

function mockAudio(){
  const sources=[],oscillators=[],filters=[],gains=[];
  function param(){
    const history=[];
    const save=(kind)=>(value,time)=>history.push([kind,value,time]);
    return {history,setValueAtTime:save('set'),linearRampToValueAtTime:save('linear'),
      exponentialRampToValueAtTime:save('exp'),setTargetAtTime:save('target')};
  }
  function node(){return {connections:[],connect(other){this.connections.push(other);},disconnect(){this.disconnected=true;}};}
  function source(){
    return Object.assign(node(),{starts:[],stops:[],start(...args){this.starts.push(args);},stop(at){this.stops.push(at);}});
  }
  const audio=new AudioEngine();
  audio.ctx={state:'running',currentTime:17,
    createBufferSource(){const a=source();sources.push(a);return a;},
    createOscillator(){const a=Object.assign(source(),{frequency:param()});oscillators.push(a);return a;},
    createBiquadFilter(){const a=Object.assign(node(),{frequency:param(),Q:{value:0}});filters.push(a);return a;},
    createGain(){const a=Object.assign(node(),{gain:param()});gains.push(a);return a;}
  };
  audio.buses={effects:node(),ambient:node(),music:node()};
  audio.transientBuffer={duration:.76};
  return {audio,sources,oscillators,filters,gains};
}

test('footstep surface cues distinguish soft, loose, wooden, hard and metallic voxels',()=>{
  assert.deepEqual([B.GRASS,B.SNOW,B.OAK_PLANK,B.ASPHALT,B.STEEL].map(footstepSurface),['soft','grit','wood','stone','metal']);
  assert.equal(footstepSurface(B.ROAD_WHITE),'stone');
  assert.equal(footstepSurface(B.VENT_GRATE),'metal');
});

test('accepted walking distance sets cadence; stationary, airborne and warp time do not emit steps',()=>{
  function count(speed,style,hz){
    const cadence=createFootstepCadence();let total=0;
    for(let i=0;i<hz*10;i++)total+=Number(cadence(speed/hz,1/hz,true,style));
    return total;
  }
  assert.deepEqual([count(5.8,'walk',60),count(9.8,'sprint',60),count(2.8,'crouch',60)],[27,36,18]);
  assert.equal(count(5.8,'walk',30),count(5.8,'walk',60));
  const cadence=createFootstepCadence();
  for(let i=0;i<240;i++)assert.equal(cadence(0,.016,true,'walk'),false);
  for(let i=0;i<30;i++)assert.equal(cadence(.3,.033,false,'walk'),false);
  assert.equal(cadence(15,.08,true,'walk'),false);
  assert.equal(cadence(.5,.3,true,'walk'),false);
  assert.equal(cadence(.14,.016,true,'walk'),false);
});

test('nearby, distant, and material game cues output distinct envelopes through Effects only',()=>{
  const {audio,sources,oscillators,filters,gains}=mockAudio();
  audio.playGunshot('rifle',1);
  assert.equal(sources.length,2);
  assert.equal(oscillators.length,1);
  assert.ok(sources.every(s=>s.starts.length===1&&s.stops[0]>s.starts[0][0]));
  assert.ok(filters[0].frequency.history[0][1]>2500);
  assert.ok(gains.every(g=>g.connections[0]===audio.buses.effects));
  const closeGain=gains[0].gain.history[1][1];
  audio.playGunshot('rifle',.18,true);
  assert.equal(sources.length,3,'far bot reports skip the extra texture tail');
  assert.ok(gains.at(-2).gain.history[1][1]<closeGain*.25);
  audio.playExplosion();
  assert.equal(sources.length,5,'explosion includes two audible transient bands');
  const count=filters.length;
  audio.playStep('soft');
  audio.playStep('metal');
  assert.ok(filters[count+1].frequency.history[0][1]>filters[count].frequency.history[0][1]*2);
  audio.playImpact('surface',.5);
  assert.equal(sources.length,8);
});

test('saved mute/effect or master zero and suspended audio do not allocate new effect voices',()=>{
  const {audio,sources,oscillators}=mockAudio();
  const play=()=>{audio.playGunshot('rifle');audio.playStep('wood');audio.playExplosion();audio.playImpact('hit');};
  audio.muted=true;play();audio.muted=false;
  audio.mix.effects=0;play();audio.mix.effects=100;
  audio.mix.master=0;play();audio.mix.master=100;
  audio.ctx.state='suspended';play();
  assert.equal(sources.length+oscillators.length,0);
  audio.ctx.state='running';play();
  assert.ok(sources.length>0);
});

test('SFX voices are bounded and disconnect/return capacity after their scheduled ends',()=>{
  const {audio,sources,oscillators}=mockAudio();
  for(let i=0;i<40;i++)audio.playGunshot('rifle',.40,true);
  assert.equal(audio.gameVoices,22,'reserve headroom for a player report even in a crowded match');
  audio.playGunshot('rifle',.24);
  assert.equal(audio.gameVoices,24,'quiet local report still has reserved voices');
  for(let i=0;i<40;i++)audio.playGunshot('rifle');
  assert.equal(audio.gameVoices,32);
  assert.equal(sources.length+oscillators.length,32);
  for(const voice of [...sources,...oscillators]){
    voice.onended();assert.ok(voice.disconnected);
  }
  assert.equal(audio.gameVoices,0);
  audio.playStep('stone');assert.equal(audio.gameVoices,2);
});

test('unlock retries only trusted foreground gestures, including touch-end after initial attempt',async()=>{
  const {audio}=mockAudio();const events=new Map(),doc={hidden:false};
  const target={addEventListener(type,handler,opts){assert.equal(opts.capture,true);events.set(type,handler);},
    removeEventListener(type){events.delete(type);}};
  let calls=0;
  audio.ctx.state='suspended';
  audio.ctx.resume=()=>{calls++;return calls===1?Promise.reject(Error('Autoplay pending')):Promise.resolve();};
  const uninstall=installGameplayAudioUnlock(audio,target,doc);
  events.get('pointerdown')({isTrusted:false});assert.equal(calls,0);
  doc.hidden=true;events.get('pointerdown')({isTrusted:true});assert.equal(calls,0);
  doc.hidden=false;
  events.get('keydown')({isTrusted:true,repeat:true});assert.equal(calls,0);
  events.get('pointerdown')({isTrusted:true});await Promise.resolve();assert.equal(calls,1);
  audio.ctx.state='interrupted';events.get('touchend')({isTrusted:true});assert.equal(calls,2);
  audio.ctx.state='running';events.get('click')({isTrusted:true});assert.equal(calls,2);
  uninstall();assert.equal(events.size,0);
});

test('the player walk hook uses actual accepted collision travel, and shot impact stays outside the pellet loop',()=>{
  const main=readFileSync(new URL('./js/main.js',import.meta.url),'utf8');
  const foot=main.slice(main.indexOf('function updateFoot('),main.indexOf('function moveFootVertically('));
  assert.match(foot,/const walked=Math\.hypot\(state\.px-fromX,state\.pz-fromZ\)/);
  assert.ok(foot.indexOf('const walked=')>foot.indexOf('if (safeZ'));
  assert.match(foot,/footstepCadence\(walked,dt,dryFoot&&groundedAtStart&&state\.onGround/);
  assert.match(main,/installGameplayAudioUnlock\(audio,window,document\)/);
  const br=readFileSync(new URL('./js/br-match.js',import.meta.url),'utf8');
  const shot=br.slice(br.indexOf('function fireActiveWeapon('),br.indexOf('function fireTankCannon('));
  assert.ok(shot.indexOf('if (!ammoRes.ok)')<shot.indexOf('audio.playGunshot'));
  assert.equal((shot.match(/audio\.playImpact/g)||[]).length,1);
  assert.match(shot,/let impact=''[\s\S]*if\(impact\)audio\.playImpact/);
});
