import {newEconomyReceipt,matchCredits,formatCredits} from './economy-rules.js';
import {ProfileGeometry,Extrusion} from './profile-geometry.js';
import {projectedSample,shiftLane,earnShift,SHIFT_MAX} from './track-rewards.js';
import {firePixelBlink,planPixelBlink,pixelBlinkAvailable,PIXEL_BLINK_COOLDOWN,PIXEL_BLINK_MAX} from './pixel-blink.js';
import {pixelBlinkArt} from './pixel-blink-art.js';
import {circuitPoints} from './circuit-bed.js';
import {courseTheme,courseScenery} from './race-course-scenery.js';
import {checkpoint,lanternGates,pixelTrail,marketSet} from './race-art.js';
import {makeRaceCourseFx,raceCourseFxProfile} from './race-course-fx.js';
import {MARKET_TRACK,marketShiftLane,marketLine,sectorName} from './market-racing.js';
import {VOLCANIC_TRACK,volcanicTunnelAt,volcanicHazardAt} from './volcanic-racing-world.js';
import {isCinderTrack,raceCourseSupportsFormat,raceRecordCourse,cinderShiftLane,createCinderChassis,tickCinderChassis,recoverCinderChassis} from './cinder-racing.js';
import {addCinderRouteArt} from './cinder-race-art.js';
import {paceKey,finishSplits,validSplits,biggestSectorLoss,ghostRecordKey,supportsSignatureRacing,careerRaceDiscipline} from './race-pace.js';
import {createSignatureState,signatureDriveSpec,earnSignature,signatureAvailable,fireSignature,tickSignature,beginSignatureLap,resetSignature} from './race-signatures.js';
import {extraTracks,setupRace,cupResult,ghostFrame} from './race-events.js';
import { MOUNTAIN_TRACKS } from './custom-maps.js';
import {progress} from './competition.js';
import {gateFraction,validGhost,serviceTires,driftPoints} from './race-events.js';
import {prepareCourse,sectorScore,advanceRival,applyRivalContactOffset,scoreRivalMotion,noteRivalHazard} from './race-rivals.js';
import {stageRaceBody,resolveRaceContacts,pinRaceContactToGate} from './race-contact.js';
import {createRaceRivalFleet} from './race-rival-art.js';
import {OBSTACLE_FORMAT,OBSTACLE_SPEED_FACTOR,planObstacles,newObstacleRun,touchObstacle,obstacleClean,obstacleTime,obstacleBestKey} from './race-obstacles.js';
import {buildObstacleArt} from './race-obstacle-art.js';
import {planCourseHazards} from './race-course-hazard-sites.js';
import {buildCourseHazardArt} from './race-course-hazard-art.js';
import {COURSE_HAZARD_REVISION,COURSE_HAZARD_CUP_KEY,compileCourseHazards,hazardPositionsAt,
  hazardRecordCourse,hazardCareerRevision,resolveCourseHazardMotion,courseHazardSpeed,noteCourseHazard} from './race-course-hazards.js';
import * as THREE from 'three';

// [x, z, elevationY] — built exclusively from Mountain Offroad terrain contours
export const RACE_TRACKS = MOUNTAIN_TRACKS.slice(0, 4).map(t => ({ ...t }));

RACE_TRACKS.push(...extraTracks,MARKET_TRACK,VOLCANIC_TRACK);
export const BOT_RACER_NAMES = ['AERO_K', 'TURBO_V', 'DRIFT_X', 'APEX_99', 'NITRO_Z', 'VOLT_GT', 'PRISM_R'];
const BOT_COLORS = [0x2563eb, 0xf97316, 0x9333ea, 0x16a34a, 0xeab308, 0xdb2777, 0x06b6d4];

export function nextCheckpointIndex(cur, total) {
  return (cur + 1) % total;
}

export function raceProgressScore(lap, cpIdx, totalCps, distToNext) {
  return progress(lap,cpIdx,totalCps,distToNext);
}

function makeAsphaltTexture(market=false) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = market?'#202c31':'#273438';
  ctx.fillRect(0, 0, 256, 256);
  let seed=42;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<21500;i++){
    ctx.fillStyle=random()>.5?'#aabcc01b':'#0002';
    ctx.fillRect(random()*256,random()*256,1,1);
  }
  for(const x of [39,83,169,213]){
    const band=ctx.createLinearGradient(x-16,0,x+16,0);
    band.addColorStop(0,'#0000');band.addColorStop(.5,'#01090c2a');band.addColorStop(1,'#0000');
    ctx.fillStyle=band;ctx.fillRect(x-16,0,32,256);
  }
  ctx.fillStyle = market?'#9fa8a0':'#c3c6ba';
  ctx.fillRect(9, 0, 3, 256);
  ctx.fillRect(244, 0, 3, 256);
  if(!market){
    ctx.fillStyle = '#c1ab72';
    for(let y=0;y<256;y+=64)ctx.fillRect(126,y+9,4,30);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeRacerMesh(colorHex) {
  const g = new THREE.Group();
  const bodyM = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.22, metalness: 0.72 });
  const glassM = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.85 });
  const wheelM = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  const glowM = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const bx = (w, h, d, m, x, y, z) => { const ms = new THREE.Mesh(new ProfileGeometry(w, h, d), m); ms.position.set(x, y, z); ms.castShadow = true; g.add(ms); };
  bx(2.05, 0.50, 4.5, bodyM, 0, 0.50, 0);
  bx(1.56, 0.42, 1.9, glassM, 0, 0.92, 0.15);
  bx(1.88, 0.10, 0.35, bodyM, 0, 1.10, 2.05);
  bx(1.5, 0.12, 0.08, glowM, 0, 0.56, 2.26);
  for (const [wx, wz] of [[-0.96, -1.4], [0.96, -1.4], [-0.96, 1.4], [0.96, 1.4]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.28, 12), wheelM);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.37, wz);
    g.add(w);
  }
  return g;
}

export function createRacingController({
  scene, groundY, audio, spawnParticle, awardCredits, showPrompt, releaseControls,
  loadRivalModel = null, lowRivalGraphics = () => false, lowGraphics = false, reduceMotion = () => false
}) {
  const rivalFleet=createRaceRivalFleet({load:loadRivalModel,isLow:lowRivalGraphics});
  const prepareRivals=(track,format)=>setupRace(track,format).grid>1?rivalFleet.prepare():Promise.resolve();
  let active = false;
  let rules='classic',signature=null,driveSpec=null,chassis=null;
  let raceReceipt=null,obstacleRun=null,courseHazardRun=null;
  let track = RACE_TRACKS[0];
  let statePhase = 'idle'; // 'countdown' | 'racing' | 'finished'
  let countdown = 3.5;
  let elapsed = 0, previous=null, event, tape, ghost, replay, recordKey, path, trackIndex, finishCount;
  const contactField=[],playerContact={},contactPoints=new WeakMap();
  let contactCueLeft=0;
  function read(key){try{return JSON.parse(localStorage.getItem(key));}catch{return null;}}
  function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true;}catch{return false;}}
  function tickGhost(car){
    if(event.format!=='Time Attack')return;
    if(!tape.length||elapsed-tape.at(-1)[0]>=.1)tape.push([elapsed,car.pos.x,car.pos.y,car.pos.z,car.yaw]);
    if(!ghost)return;
    const frame=ghostFrame(replay,elapsed);
    ghost.visible=!!frame;
    if(frame){ghost.position.set(...frame.slice(0,3));ghost.rotation.y=frame[3];}
  }
  let bestLap = Infinity;
  let lapStart=0, lapSplits, splitLabel, lapClean, paceReference, lapKey, latestCoach;
  const recordCourse=()=>hazardRecordCourse(raceRecordCourse(track),courseHazardRun?.sections);
  function preparePace(car){
    lapKey=paceKey(recordCourse(),car.spec.id,event.format,playerLap,comparisonRules());
    const record=lapKey?read(lapKey):null;
    paceReference=validSplits(record,track.points.length)?record:null;
  }
  function completePace(){
    const current=lapClean&&lapKey?finishSplits(lapSplits,track.points.length):null;
    if(current){
      const loss=biggestSectorLoss(current,paceReference);
      if(loss)latestCoach={...loss,lap:playerLap+1};
      if(!paceReference||current.at(-1)<paceReference.at(-1))write(lapKey,current);
    }
    return Boolean(current);
  }
  let playerLap = 0;
  let playerCp = 1;
  let playerPlace = 1;
  let drafting = false;
  let wrongWay = false;
  let perfectBoost = 0;

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const motionReduced=()=>reduced.matches||Boolean(reduceMotion());
  const touch=matchMedia('(pointer:coarse)');
  let gates=[],course,trail,blinkArt,courseFx,marketLayout,marketExit=0;
  const shift={charge:0,time:0,uses:0};
  let lastBlinkDistance=0;
  const comparisonRules=()=>signature?'signature':'blink';
  const shiftButton=document.getElementById('race-shift');
  const shiftMeter=document.getElementById('race-shift-meter');
  const shiftCopy=document.getElementById('race-shift-copy');
  const shiftTitle=shiftButton?.querySelector?.('strong');
  const shiftTitleDefault=shiftTitle?.textContent;
  const shiftAriaDefault=shiftButton?.getAttribute?.('aria-label');
  const meterAriaDefault=shiftMeter?.getAttribute?.('aria-label');
  const exitStatus=document.getElementById('race-exit-status');
  const driftLabel=document.getElementById('race-drift-state');
  function clearMarketCue(){
    marketExit=0;
    if(exitStatus)exitStatus.textContent='';
  }
  const bots = [];
  const props = new THREE.Group();
  let hudTime=0;
  let splineSamples = [],startLights,crowd;

  function shiftHUD(car){
    if(!shiftButton)return;
    if(signature){
      const next=signature.trackReady?signature.course:signature.car;
      const ready=signatureAvailable(signature,car,statePhase!=='racing'||wrongWay||perfectBoost>0);
      const cue=touch.matches?'Tap':'F';
      shiftButton.setAttribute('aria-disabled',String(!ready));
      shiftButton.setAttribute('aria-label','Signature: '+(signature.active??next).name);
      shiftButton.dataset.state=signature.active?'active':ready?'ready':'charging';
      if(shiftMeter.getAttribute?.('aria-label')!=='Signature ability charge')shiftMeter.setAttribute?.('aria-label','Signature ability charge');
      shiftMeter.max=SHIFT_MAX;
      shiftMeter.value=signature.charge;
      const title=(signature.active??next).name;
      if(shiftTitle&&shiftTitle.textContent!==title)shiftTitle.textContent=title;
      const copy=signature.active?'Active':ready?cue+' · Use ability':signature.charge<SHIFT_MAX?signature.charge+'/'+SHIFT_MAX+' · Clean gates':'Hold pace to use';
      if(shiftCopy.textContent!==copy)shiftCopy.textContent=copy;
      return;
    }
    if(shiftTitle&&shiftTitle.textContent!==shiftTitleDefault)shiftTitle.textContent=shiftTitleDefault;
    if(shiftAriaDefault!=null&&shiftButton.getAttribute?.('aria-label')!==shiftAriaDefault)shiftButton.setAttribute('aria-label',shiftAriaDefault);
    if(shiftAriaDefault==null&&shiftButton.getAttribute?.('aria-label')!=null)shiftButton.removeAttribute?.('aria-label');
    if(meterAriaDefault!=null&&shiftMeter.getAttribute?.('aria-label')!==meterAriaDefault)shiftMeter.setAttribute?.('aria-label',meterAriaDefault);
    const ready=pixelBlinkAvailable(shift,car,statePhase!=='racing'||wrongWay);
    shiftButton.setAttribute('aria-disabled',String(!ready));
    shiftButton.dataset.state=shift.time>0?'active':ready?'ready':'charging';
    shiftMeter.max=PIXEL_BLINK_MAX;
    shiftMeter.value=shift.charge;
    const copy=shift.time>0?(lastBlinkDistance?'Blink '+lastBlinkDistance+' m':'Blink cooldown'):ready?(marketExit>0?(touch.matches?'Tap · Exit Blink':'F · Exit Blink'):(touch.matches?'Tap to blink':'F · Blink ready')):shift.charge===PIXEL_BLINK_MAX?'Accelerate to blink':`${shift.charge}/${PIXEL_BLINK_MAX} · Amber gates`;
    if(shiftCopy.textContent!==copy)shiftCopy.textContent=copy;
  }

  function activateShift(car){
    if(!active||statePhase!=='racing')return false;
    if(signature){
      if(!fireSignature(signature,car,wrongWay||perfectBoost>0))return false;
      audio.playNoteBlock?.(14);
      shiftHUD(car);
      return true;
    }
    if(!pixelBlinkAvailable(shift,car,wrongWay))return false;
    const plan=planPixelBlink({car,samples:splineSamples,nearest:nearestSplineSample,width:track.width||24,
      gates,rivals:event.solo?[]:bots,obstacles:obstacleRun?.sections,courseHazards:courseHazardRun?.sections,
      hazard:chassis?(x,z)=>volcanicHazardAt(x,z):undefined});
    if(!firePixelBlink(shift,car,wrongWay,plan)){
      showPrompt('SHIFT BLOCKED · CHARGE KEPT',.85);return false;
    }
    // Continue physical movement and scoring from the arrival, never the swept blink.
    previous={...plan.to};
    lastBlinkDistance=plan.distance;
    if(!motionReduced()){blinkArt?.trigger(plan,car.yaw);blinkArt?.update(1);}
    if(!marketLayout||marketExit<=0)audio.playNoteBlock?.(14);
    if(!marketLayout)showPrompt('PIXEL BLINK',.58);
    clearMarketCue();
    shiftHUD(car);
    return true;
  }

  const gateRing=checkpoint();
  gateRing.name='Racing checkpoint arch';
  gateRing.visible = false;
  scene.add(props, gateRing);

  const asphaltTex = makeAsphaltTexture();
  let marketTex;
  const roadMat = new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.78, metalness: 0.03, side: THREE.DoubleSide });
  const kerbMat = new THREE.MeshStandardMaterial({ roughness:.86 });
  const railBaseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
  const reflectorMat = new THREE.MeshBasicMaterial();
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.25 });

  function buildDedicatedTrack() {
    clearTrack();
    hudTime=0;
    splineSamples = [];

    const sampled=circuitPoints(track,THREE);
    const N=sampled.length-1;
    const halfW = (track.width || 24) * 0.5;
    const market=track.id===MARKET_TRACK.id;
    roadMat.map=market?(marketTex??=makeAsphaltTexture(true)):asphaltTex;
    const theme=courseTheme(track.id);
    kerbMat.color.setHex(theme.edge);railBaseMat.color.setHex(theme.rail);
    reflectorMat.color.setHex(theme.reflect);pillarMat.color.setHex(theme.deck);


    for (let i = 0; i < N; i++) {
      const p0 = sampled[i];
      const p1 = sampled[(i + 1) % N];
      const tan = new THREE.Vector3().subVectors(p1,sampled[(i+N-1)%N]).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const yaw = Math.atan2(-tan.x, -tan.z);
      splineSamples.push({ pos: p0.clone(), tan, right, yaw, idx: i });
    }

    // Smooth extruded Road Deck Geometry + Under-deck Slab
    const positions = [], normals = [], uvs = [], indices = [], sides=[], sideFaces=[];
    let vAcc = 0;
    for (let i = 0; i <= N; i++) {
      const s = splineSamples[i % N];
      if (i > 0) vAcc += s.pos.distanceTo(splineSamples[(i - 1) % N].pos) / 14;
      const L = s.pos.clone().addScaledVector(s.right, -halfW);
      const R = s.pos.clone().addScaledVector(s.right, halfW);
      positions.push(L.x, L.y, L.z, R.x, R.y, R.z);
      sides.push(L.x,L.y,L.z,L.x,L.y-2.8,L.z,R.x,R.y,R.z,R.x,R.y-2.8,R.z);
      if(i<N){
        const j=i*4;
        sideFaces.push(j,j+4,j+1,j+4,j+5,j+1,j+2,j+3,j+6,j+6,j+3,j+7);
      }
      normals.push(0, 1, 0, 0, 1, 0);
      uvs.push(0, vAcc, 1, vAcc);
      if (i < N) {
        const b = i * 2;
        indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }
    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    deckGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    deckGeo.setIndex(indices);
    deckGeo.computeVertexNormals();
    const deckMesh = new THREE.Mesh(deckGeo, roadMat);
    deckMesh.name='Racing road deck';
    deckMesh.receiveShadow = true;
    props.add(deckMesh);
    const skirt=new THREE.BufferGeometry();
    skirt.setAttribute('position',new THREE.Float32BufferAttribute(sides,3));
    skirt.setIndex(sideFaces);skirt.computeVertexNormals();
    props.add(new THREE.Mesh(skirt,pillarMat));

    // Rumble Kerbs, Guardrails & Track Support Piers
    // Batch repeated curb and rail segments by material.
    const batches=new Map();
    function instance(part){
      let batch=batches.get(part.material);
      if(!batch){
        batch=new THREE.InstancedMesh(part.geometry,part.material,2*N);
        batch.name=part.name;batch.count=0;batches.set(part.material,batch);props.add(batch);
      }
      part.updateMatrix();batch.setMatrixAt(batch.count++,part.matrix);
    }
    const kerbGeo = new Extrusion(.90, .12, 1);
    const railSegGeo = new Extrusion(0.45, 0.85, 1);
    const reflectorGeo = new THREE.BoxGeometry(.47,.19,.68);
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    const chevGeo = new Extrusion(0.18, 1.35, 3.2);

    // The rails on the outside of a bend travel farther than its center.
    // Join each pair of offset endpoints using reusable instance transforms.
    const kerb=new THREE.Mesh(kerbGeo,kerbMat);kerb.name='Course kerb';
    const rail=new THREE.Mesh(railSegGeo,railBaseMat);rail.name='Course rails';
    const reflector=new THREE.Mesh(reflectorGeo,reflectorMat);reflector.name='Course reflectors';
    const start=new THREE.Vector3(),end=new THREE.Vector3(),delta=new THREE.Vector3();
    function join(part,a,b,offset,y){
      start.copy(a.pos).addScaledVector(a.right,offset);
      end.copy(b.pos).addScaledVector(b.right,offset);
      delta.subVectors(end,start);
      const horizontal=Math.hypot(delta.x,delta.z);
      part.position.lerpVectors(start,end,.5);
      part.position.y+=y;
      part.rotation.set(Math.atan2(delta.y,horizontal),Math.atan2(-delta.x,-delta.z),0,'YXZ');
      part.scale.z=delta.length()+.10;
      instance(part);
    }
    for(let i=0;i<N;i++){
      const s0=splineSamples[i],s1=splineSamples[(i+1)%N];
      for(const side of [-1,1]){
        join(kerb,s0,s1,side*(halfW-.48),.022);
        join(rail,s0,s1,side*(halfW+.15),.42);
        const offset=side*(halfW+.15);
        if(i%7===0){
          reflector.position.copy(s0.pos).addScaledVector(s0.right,offset);
          reflector.position.y+=.95;reflector.rotation.y=s0.yaw;instance(reflector);
        }
      }

      // Corner Chevron Boards on turns
      if (!market&&i % 4 === 0) {
        const sNext = splineSamples[(i + 6) % N];
        let turnDiff = ((sNext.yaw - s0.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        if (Math.abs(turnDiff) > 0.24) {
          const outSide = turnDiff > 0 ? 1 : -1;
          const ch = new THREE.Mesh(chevGeo, chevMat);
          ch.position.copy(s0.pos).addScaledVector(s0.right, outSide * (halfW + 0.65));
          ch.position.y += 1.65;
          ch.rotation.y = s0.yaw;
          instance(ch);
        }
      }

      // Bridge piers only where deck rises above a valley floor
      if (i % 12 === 0) {
        const gy = Math.max(8, groundY(s0.pos.x, s0.pos.z) - 2);
        const pH = s0.pos.y - gy;
        if (pH > 3.5) {
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.14,1.46,pH,12), pillarMat);
          pier.position.set(s0.pos.x, gy + pH * 0.5, s0.pos.z);
          props.add(pier);
        }
      }
    }

    // Start / Finish Overhead Gantry Arch at sample 0
    const startS = splineSamples[0];
    const gantry = new THREE.Group();
    gantry.position.copy(startS.pos);
    gantry.rotation.y = startS.yaw;
    const gPost = new Extrusion(1.1, 10, 1.4);
    const gl = new THREE.Mesh(gPost, railBaseMat); gl.position.set(-halfW - 0.3, 5, 0);
    const gr = new THREE.Mesh(gPost, railBaseMat); gr.position.set(halfW + 0.3, 5, 0);
    const gBanner = new THREE.Mesh(new ProfileGeometry(track.width + 1.8, 2.2, 1.4), new THREE.MeshStandardMaterial({ color:theme.gantry,roughness:.72 }));
    gBanner.position.set(0, 9.2, 0);
    const gTrim = new THREE.Mesh(new ProfileGeometry(track.width + 1.8, 0.35, 1.5), new THREE.MeshBasicMaterial({ color:theme.reflect }));
    gTrim.position.set(0, 8.0, 0);
    gantry.add(gl, gr, gBanner, gTrim);
    const paper=new THREE.MeshBasicMaterial({color:theme.reflect});
    const rim=new THREE.MeshStandardMaterial({color:theme.rail,roughness:.72});
    const paperBox=new THREE.BoxGeometry(.78,.9,.75),rimBox=new THREE.BoxGeometry(.94,.16,.9);
    for(const side of [-1,1])for(const rank of [0,1,2]){
      const x=side*(halfW-1.1-rank*1.6),y=7.3-rank*.34;
      const lamp=new THREE.Mesh(paperBox,paper);lamp.position.set(x,y,.45);
      const trim=new THREE.Mesh(rimBox,rim);trim.position.set(x,y+.5,.45);
      gantry.add(lamp,trim);
    }
    props.add(gantry);
    const lamps=new THREE.InstancedMesh(new THREE.SphereGeometry(.58,16,10),new THREE.MeshBasicMaterial(),3);
    for(let j=0;j<3;j++)lamps.setMatrixAt(j,new THREE.Matrix4().makeTranslation((j-1)*2,9.15,.88));
    gantry.add(lamps);startLights=lamps;
    const stands=new THREE.InstancedMesh(new ProfileGeometry(),new THREE.MeshLambertMaterial(),6);
    const people=new THREE.InstancedMesh(new THREE.SphereGeometry(1,7,5),new THREE.MeshLambertMaterial(),6*18*8);
    let num=0,person=0;
    function part(x,y,z,w,h,d,colour,angle=0){
      const mat=new THREE.Matrix4().makeRotationX(angle).scale(new THREE.Vector3(w,h,d));
      people.setMatrixAt(person,mat.setPosition(x,y,z));
      people.setColorAt(person++,new THREE.Color(colour));
    }
    for(const sign of [-1,1])for(let row=0;row<3;row++){
      const x=sign*(halfW+3+row*1.8);
      stands.setMatrixAt(num,new THREE.Matrix4().makeScale(2,6+row,28).setPosition(x,-1+row/2,0));
      stands.setColorAt(num++,new THREE.Color(row===2?track.railColor:0x253447));
      for(let j=0;j<18;j++){
        const z=j*1.52-12.9,y=row+2,coat=BOT_COLORS[(j*3+row)%7];
        const face=[0xaa7357,0xeab88c,0x8a533f,0xc4885c][(j+row)%4];
        const dy=Math.sin(j*7+row)*.082;
        part(x,y+1.08+dy,z,.21,.45,.32,coat);
        part(x,y+1.66+dy,z,.15,.2,.15,face);
        part(x,y+1.79+dy,z,.169,.115,.17,0x252129);
        part(x,y+.76,z,.21,.165,.27,0x212d3b);
        for(const s of [-1,1]){
          part(x,y+.39,z+s*.14,.12,.45,.115,0x27384a);
          const cheer=(j+row)%3!==1;
          part(x-.09*sign,y+(cheer?1.56:.99)+dy,z+s*.35,.106,.396,.107,coat,s*(cheer?.39:-.16));
        }
      }
    }
    gantry.add(stands,people);crowd=people;
    props.add(courseScenery(track,splineSamples,groundY));
  }

  function nearestSplineSample(x, z, hintIdx = -1) {
    const N = splineSamples.length;
    if (!N) return null;
    let bestI = 0, bestD = Infinity;
    if (hintIdx >= 0 && hintIdx < N) {
      for (let off = -18; off <= 18; off++) {
        const i = (hintIdx + off + N) % N;
        const p = splineSamples[i].pos;
        const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bestD) { bestD = d; bestI = i; }
      }
      if (bestD < 1600) return splineSamples[bestI];
    }
    for (let i = 0; i < N; i++) {
      const p = splineSamples[i].pos;
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bestD) { bestD = d; bestI = i; }
    }
    return splineSamples[bestI];
  }

  function clearBots() {
    while(bots.length)rivalFleet.release(bots.pop().mesh.removeFromParent());
  }

  function startRace(trackIdx = 0, playerCar, format='Grand Prix', selectedRules='classic') {
    const selected=RACE_TRACKS[trackIdx % RACE_TRACKS.length]||RACE_TRACKS[0];
    if(!raceCourseSupportsFormat(selected,format))return false;
    active=true;track=selected;
    chassis=isCinderTrack(track)?createCinderChassis():null;
    trackIndex=trackIdx;
    event=setupRace(track,format);
    raceReceipt=format===OBSTACLE_FORMAT?null:newEconomyReceipt();
    signature=selectedRules==='signature'&&supportsSignatureRacing(format)?createSignatureState(track.id,playerCar.spec.id):null;
    rules=signature?'signature':'classic';
    driveSpec=signature?signatureDriveSpec(playerCar.spec):null;
    event.services=0;
    track={...track,laps:event.laps};
    finishCount=0;
    statePhase = 'countdown';
    countdown = 3.2;
    elapsed = 0;
    lapStart = 0;
    lapClean=true;lapSplits=[];splitLabel='';latestCoach=null;
    bestLap = Infinity;
    playerLap = 0;
    playerCp = 1;
    previous=null;
    playerPlace = 8;
    drafting = false;
    wrongWay = false;
    perfectBoost = 0;

    buildDedicatedTrack();
    Object.assign(shift,{charge:0,time:0,uses:0});
    course=prepareCourse(splineSamples);
    const market=track.id===MARKET_TRACK.id;
    gates=track.points.map(([x,z,y],i)=>{
      const lane=market?marketShiftLane(i):shiftLane(i,format==='Touge'?10:track.points.length,track.width,trackIdx);
      return {...nearestSplineSample(x,z),pos:new THREE.Vector3(x,y,z),
        shiftLane:chassis?cinderShiftLane(i,lane):lane,signatureLane:signature?.course.gate===i};
    });
    marketLayout=market?marketLine(gates):null;
    if(marketLayout)marketSet(splineSamples,gates,props,track.width,marketLayout);
    if(chassis)addCinderRouteArt(splineSamples,props,track.width);
    if(format===OBSTACLE_FORMAT){
      obstacleRun=newObstacleRun(planObstacles(track,splineSamples));
      buildObstacleArt(obstacleRun.sections,props,THREE);
    }else{
      const planned=planCourseHazards(track,splineSamples);
      const sections=compileCourseHazards(hazardPositionsAt(planned,format==='Touge'?gates[9]:null));
      if(sections.length){
        courseHazardRun={sections,hits:0,last:null,reset:false};
        course.hazards=sections;
        buildCourseHazardArt(sections,props,THREE);
      }
    }
    preparePace(playerCar);
    clearMarketCue();
    lanternGates(gates,props,track.width);
    trail=pixelTrail(props);
    blinkArt=pixelBlinkArt(props,typeof lowGraphics==='function'?lowGraphics:()=>lowGraphics);
    courseFx=raceCourseFxProfile(track.id)?makeRaceCourseFx({scene,courseId:track.id,lowGraphics,reducedMotion:motionReduced}):null;
    path=(format==='Touge'?splineSamples.slice(0,gates[9].idx+1):splineSamples).map(s=>[s.pos.x,s.pos.z]);
    tape=[];ghost=null;
    recordKey=obstacleRun?null:ghostRecordKey(recordCourse(),playerCar.spec.id,comparisonRules());
    replay=format==='Time Attack'&&recordKey?read(recordKey):null;
    if(!validGhost(replay))replay=null;
    if(format==='Time Attack'&&Array.isArray(replay)&&replay.length){
      ghost=makeRacerMesh(0x64fffb);
      ghost.name='Personal best ghost';
      ghost.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.material.transparent=true;m.material.opacity=.32;m.material.depthWrite=false;}});
      ghost.visible=false;props.add(ghost);
    }
    clearBots();

    const startS = splineSamples[0];
    const N = splineSamples.length;
    const sampleBack = (dist) => {
      let acc = 0, idx = 0;
      while (acc < dist && idx > -N) {
        const cur = splineSamples[(idx + N) % N];
        const prevIdx = (idx - 1 + N) % N;
        const prev = splineSamples[prevIdx];
        acc += Math.hypot(cur.pos.x - prev.pos.x, cur.pos.z - prev.pos.z);
        idx--;
      }
      const s = splineSamples[(idx + N) % N] || startS;
      return { ...s, idx: (idx + N) % N };
    };

    // Player starts P8 on back row cleanly along spline
    const pRow = event.solo||event.grid===2?0:3, pSide = event.solo?0:1;
    playerPlace=event.grid;
    const pS = sampleBack(pRow * 6.5);
    const px = pS.pos.x + pS.right.x * (pSide * 3.0);
    const pz = pS.pos.z + pS.right.z * (pSide * 3.0);
    playerCar.pos.set(px, pS.pos.y + 0.08, pz);
    playerCar.yaw = pS.yaw;
    playerCar.travelYaw = pS.yaw;
    playerCar.raceSlide=false;
    document.getElementById('race-dial').dataset.sliding='false';
    if(driftLabel)driftLabel.hidden=true;
    playerCar.mesh.rotation.y = pS.yaw;
    playerCar.speed = 0;
    playerCar.airVy = 0;
    playerCar._splineIdx = pS.idx;
    playerCar.steer = 0;
    playerCar.roadPitch=0;playerCar.emptyTank=false;playerCar.drift=false;
    playerCar.nitro = (driveSpec??playerCar.spec)?.nitroCap || 1.0;
    document.getElementById('race-speed').textContent='0';
    document.getElementById('race-dial').style.setProperty('--arc','0deg');
    document.getElementById('race-boost').style.width='100%';
    playerCar.boosting=playerCar.braking=false;
    document.body?.classList.remove('nitro-active');

    // Runtime art is prepared before the starting grid; handling still follows the player class.
    const baseTop = ((driveSpec??playerCar.spec)?.topSpeed || 60) * (event.format==='Touge'?.91:.92);
    for (let i = 0; i < event.grid-1; i++) {
      const row = Math.floor(i / 2);
      const side = i % 2 === 0 ? -1 : 1;
      const bS = sampleBack(row * 6.5);
      const bx = bS.pos.x + bS.right.x * (side * 3.0);
      const bz = bS.pos.z + bS.right.z * (side * 3.0);
      const mesh = rivalFleet.make(i,BOT_COLORS[i]);
      mesh.position.set(bx, bS.pos.y + 0.08, bz);
      mesh.rotation.y = bS.yaw;
      scene.add(mesh);

      rivalFleet.update(mesh,mesh.position.distanceToSquared(playerCar.pos));

      bots.push({
        id: i + 1,
        name: BOT_RACER_NAMES[i],
        mesh,
        pos: mesh.position,
        yaw: bS.yaw,
        speed: 0,
        topSpeed: baseTop * (event.grid===2?1:.94+(i%4)*.02),
        lane:side*3,segment:0,wear:0,shift:{charge:0,time:0,uses:0},
        spec:{topSpeed:baseTop,nitroCap:driveSpec?.nitroCap??1},nitro:1,air:0,airVy:0,
        signature:signature?createSignatureState(track.id,playerCar.spec.id):null,
        chassis:chassis?createCinderChassis():null,
        splineIdx: bS.idx,
        lap: 0,
        cp: 1,
        laneOffset: side*(3+row*1.2),
        finished: false
      });
    }

    gateRing.position.copy(gates[1].pos);
    gateRing.rotation.y=gates[1].yaw;
    gateRing.scale.x=track.width/22;
    gateRing.visible = true;
    document.getElementById('race-result-modal')?.classList.remove('open');
    showPrompt(track.name+' · '+(signature?'Signature ':'')+event.format,2.1);
    syncUI(playerCar);
  }

  function clearTrack(){
    courseFx?.dispose();courseFx=null;
    obstacleRun=null;courseHazardRun=null;
    const geometries=new Set(),materials=new Set();
    props.traverse(mesh=>{
      if(mesh.isInstancedMesh)mesh.dispose();
      if(mesh.geometry)geometries.add(mesh.geometry);
      if(mesh.material)materials.add(mesh.material);
    });
    for(const geometry of geometries)geometry.dispose();
    for(const material of materials)if(![roadMat,kerbMat,railBaseMat,reflectorMat,pillarMat].includes(material))material.dispose?.();
    for(const m of materials)if(m!==roadMat)m.map?.dispose();
    props.clear();crowd=startLights=trail=null;
  }
  function stopRace() {
    active = false;
    statePhase = 'idle';
    rules='classic';signature=driveSpec=chassis=null;
    const goal=document.getElementById('race-goal');if(goal)delete goal.dataset.heat;
    marketLayout=null;
    clearMarketCue();
    if(driftLabel)driftLabel.hidden=true;
    gateRing.visible = false;
    Object.assign(shift,{charge:0,time:0,uses:0});
    shiftHUD();
    clearTrack();
    clearBots();
    splineSamples = [];
    document.getElementById('race-result-modal')?.classList.remove('open');
  }

  function hitCourseBarrier(car,hit){
    const first=noteCourseHazard(courseHazardRun,hit,car.pos);
    if(!hit)return;
    lapClean=false;
    car.speed=courseHazardSpeed(car.speed,first);
    if(first){
      if(contactCueLeft<=0){audio.playBump?.();contactCueLeft=.25;}
      showPrompt('OBSTACLE HIT · STEER AROUND',.92);
    }
  }

  function applyTrackPhysics(car, dt, dx, dz, boosting) {
    if (!splineSamples.length) return;
    const fromX=car.pos.x,fromZ=car.pos.z,wasAir=car.airVy;
    car.pos.x += dx;
    car.pos.z += dz;

    let s = nearestSplineSample(car.pos.x, car.pos.z, car._splineIdx ?? 0);
    if (!s) return;
    car._splineIdx = s.idx;

    const halfW = (track.width || 24) * 0.5 - 1.45;
    const relX = car.pos.x - s.pos.x, relZ = car.pos.z - s.pos.z;
    const lat = relX * s.right.x + relZ * s.right.z;

    if (Math.abs(lat) > halfW) {
      const sign = Math.sign(lat);
      const excess = Math.abs(lat) - halfW;
      car.pos.x -= s.right.x * sign * excess;
      car.pos.z -= s.right.z * sign * excess;
      // Soft arcade wall-scrape: align smoothly instead of dead-stopping
      const gap = Math.atan2(Math.sin(s.yaw - car.travelYaw), Math.cos(s.yaw - car.travelYaw));
      car.travelYaw += gap * Math.min(1, dt * 8.5);
      const bodyGap=Math.atan2(Math.sin(s.yaw-car.yaw),Math.cos(s.yaw-car.yaw));
      car.yaw+=bodyGap*Math.min(1,dt*6);
      car.speed *= Math.exp(-1.5 * dt);
      if (Math.random() < 0.55) {
        spawnParticle(car.pos.x, car.pos.y + 0.5, car.pos.z, (Math.random() - 0.5) * 5, 2 + Math.random() * 3, (Math.random() - 0.5) * 5, 0.25, 0.3);
      }
    }

    // Jump ramps & vertical airtime physics
    let road=projectedSample(splineSamples,s,car.pos.x,car.pos.z);
    if(courseHazardRun&&statePhase==='racing'){
      const from={x:fromX,y:car.pos.y,z:fromZ};
      const to={x:car.pos.x,y:wasAir?Math.max(road.y+.06,car.pos.y+(wasAir-24*dt)*dt):road.y+.06,z:car.pos.z};
      const hit=resolveCourseHazardMotion(courseHazardRun.sections,from,to);
      if(hit){
        car.pos.x=hit.x;car.pos.z=hit.z;
        s=nearestSplineSample(hit.x,hit.z,s.idx);
        car._splineIdx=s.idx;
        road=projectedSample(splineSamples,s,hit.x,hit.z);
      }
      hitCourseBarrier(car,hit);
    }
    const surfY=road.y+.06;
    car.roadPitch=(car.roadPitch||0)+(road.slope-(car.roadPitch||0))*(1-Math.exp(-14*dt));
    if (car.airVy !== 0 && Number.isFinite(car.airVy)) {
      car.airVy = (car.airVy || 0) - 24 * dt;
      car.pos.y += car.airVy * dt;
      if (car.pos.y <= surfY && car.airVy <= 0) {
        car.pos.y = surfY;
        car.airVy = 0;
      }
    } else {
      car.pos.y=surfY;
    }

    if(chassis&&statePhase==='racing'){
      const wasHot=chassis.hot;
      if(tickCinderChassis(chassis,dt,fromX,fromZ,car.pos.x,car.pos.z,!car.airVy&&!wasAir)){
        recoverCinderChassis(chassis);
        resetToCheckpoint(car,true);
        syncUI(car);
        return;
      }
      if(wasHot!==chassis.hot)syncCinderUI();
    }
    if(obstacleRun&&statePhase==='racing'&&
      touchObstacle(obstacleRun,fromX,fromZ,car.pos.x,car.pos.y,car.pos.z,!car.airVy&&!wasAir)){
      car.speed*=OBSTACLE_SPEED_FACTOR;
      lapClean=false;
      showPrompt('CONE CLIP · SPEED DOWN',.9);
    }
    if (boosting) {
      car.nitroLight.intensity = 7 + Math.random() * 4;
    }
  }

  function resetToCheckpoint(playerCar,lavaRecovery=false) {
    if (!active || statePhase!=='racing' || !splineSamples.length) return;
    const pts = track.points;
    previous=null;
    const prevIdx = (playerCp - 1 + pts.length) % pts.length;
    const [cx, cz] = pts[prevIdx];
    const s = nearestSplineSample(cx, cz, -1) || splineSamples[0];
    playerCar.pos.set(s.pos.x, s.pos.y + 0.08, s.pos.z);
    playerCar.yaw = playerCar.travelYaw = playerCar.mesh.rotation.y = s.yaw;
    playerCar.speed=playerCar.steer=playerCar.airVy=playerCar.roadPitch=0;
    playerCar.raceSlide=false;
    shift.charge=shift.time=perfectBoost=0;
    if(signature)resetSignature(signature);
    clearMarketCue();
    if(driftLabel)driftLabel.hidden=true;
    trail?.(playerCar,0);blinkArt?.update(0);shiftHUD();
    courseFx?.update({readabilityZone:true});
    playerCar._splineIdx = s.idx;
    if(chassis){chassis.hot=false;chassis.clean=false;syncCinderUI();}
    if(obstacleRun)obstacleRun.reset=true;
    if(courseHazardRun){courseHazardRun.reset=true;courseHazardRun.last=null;}
    lapClean=false;splitLabel=lavaRecovery?'LAVA RECOVERY':'RESET';
    showPrompt(lavaRecovery?'CAR RECOVERED AT LAST CHECKPOINT':'RESET TO TRACK CHECKPOINT',lavaRecovery?1.9:1.2);
  }

  function finishRace(playerCar,failed=false,cleanFinish=false) {
    if (statePhase === 'finished') return;
    statePhase = 'finished';
    clearMarketCue();
    if(driftLabel)driftLabel.hidden=true;
    shift.time=0;if(signature)resetSignature(signature);trail?.(playerCar,0);blinkArt?.update(0);shiftHUD();
    courseFx?.update({readabilityZone:true});
    releaseControls?.();
    if (document.pointerLockElement) document.exitPointerLock();

    const format=event.format;
    if(format==='Drift King'&&event.drift<900)failed=true;
    if(event.solo)playerPlace=failed?0:1;

    let info=track.name;
    if(chassis?.recovered)info+=' · '+chassis.recovered+(chassis.recovered===1?' recovery':' recoveries');
    if(signature?.uses)info+=' · '+signature.uses+(signature.uses===1?' ability':' abilities');
    if(shift.uses)info+=' · '+shift.uses+(shift.uses===1?' Pixel Blink':' Pixel Blinks');
    if(format==='Checkpoint Rush')info+=' · '+Math.max(0,event.remaining).toFixed(1)+'s left';
    if(format==='Endurance')info+=' · '+event.services+' tire changes';
    if(format==='Elimination')info+=' · '+(7-bots.length)+' cuts survived';
    if(format==='Time Attack'&&recordKey&&!failed&&cleanFinish){
      while(tape.at(-1)?.[0]>=elapsed)tape.pop();
      tape.push([elapsed,playerCar.pos.x,playerCar.pos.y,playerCar.pos.z,playerCar.yaw]);
      if(validGhost(tape)&&(!replay||elapsed<replay.at(-1)[0]))info+=write(recordKey,tape)?' · Personal best':' · Ghost save unavailable';
    }
    if(format==='Drift King')info+=' · '+Math.floor(event.drift)+' pts';
    if(courseHazardRun)info+=courseHazardRun.hits?' · Obstacles hit: '+courseHazardRun.hits:' · Clear obstacles';
    let obstacleSummary=null;
    if(obstacleRun){
      const key=obstacleBestKey(track.id,playerCar.spec.id),prior=key?read(key):null;
      const clean=!failed&&obstacleClean(obstacleRun);
      info+=' · '+(clean?'Clean run':obstacleRun.hits+' / '+obstacleRun.sections.length+' cone rows clipped');
      if(obstacleRun.reset)info+=' · Reset used';
      obstacleSummary=obstacleTime(prior)?'Clean best · '+prior.toFixed(2)+' s':'Finish without clipping a cone or resetting to set a clean best.';
      if(clean&&key&&obstacleTime(elapsed)&&(!obstacleTime(prior)||elapsed<prior))
        obstacleSummary=write(key,elapsed)?'New clean best · '+elapsed.toFixed(2)+' s':'Clean finish · Best time could not be saved';
    }
    let cup=false;
    if(format==='Championship'){
      const order=bots.slice().sort((a,b)=>(a.finishOrder??99)-(b.finishOrder??99)||b.score-a.score).map(b=>b.id);
      order.splice(playerPlace-1,0,0);
      const cupKey=courseHazardRun?COURSE_HAZARD_CUP_KEY:'ve_cup';
      const result=cupResult(read(cupKey),trackIndex,order);
      cup=result.won;
      const tablePlace=1+result.points.filter(p=>p>result.points[0]).length;
      info+=' · '+result.points[0]+' pts · #'+tablePlace+(cup?' · Champion':result.next?' · Round '+(result.next+1)+' next':' · Cup complete');
      if(!write(cupKey,result))info+=' · Save unavailable';
    }
    audio.playNoteBlock?.(failed?2:19);
    const settlement={mode:'race',receipt:raceReceipt,finished:!failed,solo:event.solo,car:playerCar.name,rank:playerPlace,
      track:track.name,discipline:careerRaceDiscipline(format,comparisonRules()),time:elapsed,
      complete:chassis?.clean!==false&&(!courseHazardRun||!failed&&!courseHazardRun.hits&&!courseHazardRun.reset),
      recordRevision:hazardCareerRevision(chassis?track.mechanicsRevision:null,courseHazardRun?.sections),cup};
    const prize=obstacleRun?0:matchCredits(settlement);
    const reward=obstacleRun?'Practice · No CR':prize?awardCredits?.(prize,settlement):'+0 CR';
    const modal = document.getElementById('race-result-modal');
    if (modal) {
      document.getElementById('race-res-title').textContent=(signature?'Signature ':'')+format+(failed?' · Unfinished':cup?' · Champion':' · Finish');
      document.getElementById('race-res-pos').textContent = failed?(format==='Touge'?'RIVAL WON':format==='Checkpoint Rush'?'TIME UP':format==='Drift King'?'TARGET MISSED':'OUT'):event.solo?'CLEARED':`#${playerPlace} / ${event.grid}`;
      document.getElementById('race-res-track').textContent = info;
      document.getElementById('race-res-time').textContent = `${elapsed.toFixed(2)}s`;
      document.getElementById('race-res-best').textContent = Number.isFinite(bestLap) ? `${bestLap.toFixed(2)}s` : '—';
      document.getElementById('race-res-credits').textContent = reward??('+'+formatCredits(prize));
      const coach=document.getElementById('race-sector-coach');
      if(coach){
        coach.hidden=failed||(!lapKey&&!obstacleRun);
        coach.textContent=obstacleSummary??(latestCoach
          ? 'Lap '+latestCoach.lap+' vs prior best · '+(latestCoach.seconds>=.005
              ?sectorName(track.id,latestCoach.sector)+' cost +'+latestCoach.seconds.toFixed(2)+' s'
              :'No slower sectors')
          : 'No comparable lap yet. Complete another clean run in this format to compare sectors.');
      }
      const best=document.getElementById('race-best-ghost');
      if(best){
        const saved=recordKey&&validGhost(read(recordKey));
        best.textContent=saved?'Race My Best':'Set a Ghost';
        best.title=signature?(saved?'Race your Signature Time Attack ghost':'Set your first Signature Time Attack ghost'):
          saved?'One flying lap against your saved Time Attack ghost':'One clean Time Attack lap to record your first ghost';
        best.hidden=failed||!recordKey;
      }
      modal.classList.add('open');
      const card=modal.querySelector('.br-modal-card');
      if(card)card.scrollTop=0;
    }
  }

  function moveRaceField(dt,playerCar){
    if(event.solo||!bots.length)return playerCar.pos;
    contactField.length=0;
    const width=track.width||24;
    if(previous)contactField.push(stageRaceBody(playerContact,playerCar,previous));
    const provisional=sectorScore(course,gates,playerCar,playerLap,playerCp,playerCar._splineIdx);
    for(const b of bots){
      if(b.finished)continue;
      b.contactActive=advanceRival(b,course,gates,bots,event,dt,provisional,width,true);
      if(b.contactActive){
        let body=contactPoints.get(b);
        if(!body){body={gatePoint:{}};contactPoints.set(b,body);}
        contactField.push(stageRaceBody(body,b,b.lastPosition));
      }
    }
    resolveRaceContacts(contactField,dt);
    for(const body of contactField){
      const car=body.car,isPlayer=car===playerCar;
      if(body.impact>0||body.push>0){
        const sample=isPlayer?nearestSplineSample(body.x,body.z,car._splineIdx):splineSamples[car.splineIdx];
        const half=width*.5-(isPlayer?1.45:2);
        const rail=(x,z)=>Math.max(0,(x-sample.pos.x)*sample.right.x+(z-sample.pos.z)*sample.right.z-half)-
          Math.max(0,(sample.pos.x-x)*sample.right.x+(sample.pos.z-z)*sample.right.z-half);
        const edge=rail(body.x,body.z),driveEdge=rail(body.driveX,body.driveZ);
        body.x-=edge*sample.right.x;body.z-=edge*sample.right.z;
        body.driveX-=driveEdge*sample.right.x;body.driveZ-=driveEdge*sample.right.z;
        if(courseHazardRun){
          // Traffic can shove, but cannot phase either driver through a barrier.
          const origin=car.pos,sections=courseHazardRun.sections;
          const position=resolveCourseHazardMotion(sections,origin,{x:body.x,y:body.y,z:body.z});
          const driven=resolveCourseHazardMotion(sections,origin,{x:body.driveX,y:body.y,z:body.driveZ});
          if(driven){body.driveX=driven.x;body.driveZ=driven.z;}
          if(position){
            body.x=position.x;body.z=position.z;
            if(isPlayer)hitCourseBarrier(car,position);else noteRivalHazard(car,position);
          }
        }
        pinRaceContactToGate(body,gates[isPlayer?playerCp:car.cp]);
        if(!isPlayer)applyRivalContactOffset(car,course,body.x-car.pos.x,body.z-car.pos.z,width);
        car.pos.x=body.x;car.pos.z=body.z;
        if(isPlayer){
          const at=nearestSplineSample(body.x,body.z,sample.idx);
          car._splineIdx=at.idx;
          if(!car.airVy)car.pos.y=projectedSample(splineSamples,at,body.x,body.z).y+.06;
          if(body.impact>3&&contactCueLeft<=0){audio.playBump?.();contactCueLeft=.25;}
        }
        const speed=Math.abs(car.speed);
        car.speed=Math.sign(car.speed)*(speed-Math.min(speed*.38,body.loss));
      }
      const to=(body.gatePoint??={});
      to.x=body.driveX;to.z=body.driveZ;
    }
    return previous?playerContact.gatePoint:playerCar.pos;
  }

  function update(dt, time, playerCar, throttlePressed) {
    if (!active || statePhase === 'finished') return { locked: false, boostBonus: 0 };

    const pts = track.points;
    const motion=!motionReduced();
    if(crowd&&!reduced.matches)crowd.position.y=.075*Math.sin(elapsed*7);
    if (statePhase === 'countdown') {
      const before=Math.ceil(countdown);
      countdown -= dt;
      if(Math.ceil(countdown)!==before)audio.playNoteBlock?.(countdown<=0?19:7);
      for(let j=0;j<3;j++)startLights.setColorAt(j,new THREE.Color(countdown<=0?0x51ffab:countdown<=3.2-j?0xff3928:0x233449));
      startLights.instanceColor.needsUpdate=true;
      if (countdown <= 0) {
        statePhase = 'racing';
        previous={x:playerCar.pos.x,y:playerCar.pos.y,z:playerCar.pos.z};
        contactCueLeft=0;
        if(event.format==='Time Attack'){
          playerCar.speed=(driveSpec??playerCar.spec).topSpeed*.78;
          tickGhost(playerCar);
          showPrompt('Flying start',1);
        }else if (throttlePressed) {
          perfectBoost = 1.5;
          playerCar.speed = Math.max(playerCar.speed, 30);
          showPrompt('PERFECT LAUNCH! NITRO SURGE!', 1.6);
        } else {
          showPrompt('GO! RACE TO FINISH!', 1.2);
        }
        audio.playBeep?.();
      }
      syncUI(playerCar);
      return { locked: statePhase==='countdown', boostBonus: 0 };
    }

    elapsed += dt;
    marketExit=Math.max(0,marketExit-dt);
    contactCueLeft=Math.max(0,contactCueLeft-dt);
    const drivenTo=moveRaceField(dt,playerCar);
    tickGhost(playerCar);

    if(event.format==='Endurance'){
      event.wear=Math.min(1,event.wear+Math.abs(playerCar.speed)*dt/12000);
      if(serviceTires(event.wear,playerCar.speed,Math.hypot(playerCar.pos.x-pts[0][0],playerCar.pos.z-pts[0][1])<26)){
        event.services++;event.wear=0;showPrompt('Fresh tires',1.4);
      }
    }
    perfectBoost = Math.max(0, perfectBoost - dt);

    const gate=gates[playerCp];
    gateRing.position.copy(gate.pos);
    gateRing.scale.x=track.width/22;
    gateRing.rotation.y=gate.yaw;
    const tangent=splineSamples[playerCar._splineIdx||0].tan;
    if(event.format==='Drift King')event.drift+=driftPoints(playerCar,tangent,previous,dt);
    const finishGate=playerCp===0||(event.format==='Touge'&&playerCp===9);
    const fraction=gateFraction(previous,drivenTo,gate,track.width);
    const passed=fraction!==null;
    if(event.format==='Checkpoint Rush'){
      // A gate reached before the timer expires still counts on a long update.
      if(event.remaining<=dt&&(!passed||fraction*dt>event.remaining)){
        elapsed-=dt-event.remaining;
        event.remaining=0;
        finishRace(playerCar,true);return {locked:true};
      }
      event.remaining-=passed&&finishGate?dt*fraction:dt;
    }
    const fromGate=previous;
    previous={x:playerCar.pos.x,y:playerCar.pos.y,z:playerCar.pos.z};
    if (passed) {
      if(finishGate&&event.format==='Checkpoint Rush')elapsed-=dt*(1-fraction);
      const signatureEarn=signature?earnSignature(signature,gate,fromGate,drivenTo,fraction,playerCar):null;
      const earned=!signature&&shift.charge<PIXEL_BLINK_MAX&&earnShift(shift,gate.shiftLane,fromGate,drivenTo,gate,fraction,playerCar);
      const exitReady=earned&&marketLayout&&gate.shiftLane.signature&&pixelBlinkAvailable(shift,playerCar,wrongWay);
      if(signatureEarn){
        if(signatureEarn==='course'&&exitStatus)exitStatus.textContent=signature.course.name+' loaded';
        shiftHUD(playerCar);
      }
      if(earned){
        if(exitReady){
          marketExit=1.35;
          if(exitStatus)exitStatus.textContent='Pixel Blink ready at Lantern Exit';
          audio.playMarketExitCue?.();
        }else if(!marketLayout)showPrompt(shift.charge===PIXEL_BLINK_MAX?'PIXEL BLINK READY':'CLEAN GATE · +1 CHARGE',1.15);
        shiftHUD(playerCar);
      }
      const crossingTime=elapsed-dt*(1-fraction)*(finishGate&&event.format==='Checkpoint Rush'?0:1);
      const split=crossingTime-lapStart;
      const paceIndex=(playerCp+pts.length-1)%pts.length;
      const benchmark=paceReference?.[paceIndex];
      lapSplits[playerCp]=split;
      if(lapClean){
        const delta=benchmark==null?null:split-benchmark;
        splitLabel=delta==null?`SPLIT ${split.toFixed(1)}s`:`${delta>0?'+':delta<0?'−':''}${Math.abs(delta).toFixed(2)}s VS BEST`;
      }
      playerCp = nextCheckpointIndex(playerCp, pts.length);
      if(!exitReady)audio.playRedstoneClick?.();
      if(event.format==='Checkpoint Rush'&&!finishGate){event.remaining+=9;showPrompt('+9 seconds',.7);}
      if (finishGate) {
        const cleanFinish=completePace();
        if(lapClean&&split>3&&split<bestLap)bestLap=split;
        lapStart=crossingTime;
        lapSplits=[];lapClean=true;
        playerLap += 1;
        if(signature){beginSignatureLap(signature);if(exitStatus)exitStatus.textContent='';}
        if (playerLap >= track.laps) {
          elapsed=crossingTime;
          playerPlace=1+bots.filter(b=>b.finished).length;
          finishRace(playerCar,false,cleanFinish);
          return { locked:true,boostBonus:0 };
        }
        preparePace(playerCar);
        if(event.format!=='Elimination')showPrompt(`LAP ${playerLap + 1} / ${track.laps}`, 1.8);
      }
    }

    const fwdX = -Math.sin(playerCar.yaw), fwdZ = -Math.cos(playerCar.yaw);
    wrongWay=playerCar.speed>6&&tangent.x*fwdX+tangent.z*fwdZ<-.3;

    let boostBonus = (perfectBoost > 0 ? 18 : 0)+(event.format==='Hyperloop'&&throttlePressed?16:0);
    shift.time=Math.max(0,shift.time-dt);
    if(signature)tickSignature(signature,dt,wrongWay);
    blinkArt?.update(motion?Math.max(0,1-(PIXEL_BLINK_COOLDOWN-shift.time)/.28):0);
    const burst=signature?.active;
    trail?.(playerCar,motion&&burst?signature.remaining/burst.seconds:0);
    if(courseFx){
      const idx=playerCar._splineIdx??0,crest=signature?gates[signature.course.gate].idx:null;
      const readabilityZone=Boolean((marketLayout&&idx>=marketLayout.brake&&idx<=marketLayout.last+3)||
        (crest!=null&&Math.abs(idx-crest)<=4)||(chassis&&(volcanicTunnelAt(playerCar.pos.x,playerCar.pos.z)||
          volcanicHazardAt(playerCar.pos.x,playerCar.pos.z))));
      courseFx.update({position:playerCar.pos,yaw:playerCar.travelYaw??playerCar.yaw,speed:playerCar.speed,
        drift:playerCar.raceSlide,shift:!!burst,braking:playerCar.braking,readabilityZone,dt});
    }
    drafting = false;
    for (const b of bots) {
      if(b.finished||Math.abs(b.pos.y-playerCar.pos.y)>2)continue;
      const dx = b.pos.x - playerCar.pos.x, dz = b.pos.z - playerCar.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 16 && dSq < 420) {
        const dot = (dx * fwdX + dz * fwdZ) / Math.sqrt(dSq);
        if (dot > 0.86 && playerCar.speed > 18 && !burst) { drafting = true; boostBonus += 9; break; }
      }
    }

    const slipAng = Math.abs(Math.sin(playerCar.yaw - (playerCar.travelYaw ?? playerCar.yaw)));
    if (playerCar.speed > 18 && slipAng > 0.14) {

      if(!burst)playerCar.nitro = Math.min((driveSpec??playerCar.spec).nitroCap, playerCar.nitro + dt * .38);
      if (!courseFx && Math.random() < 0.45) {
        spawnParticle(playerCar.pos.x, playerCar.pos.y + 0.25, playerCar.pos.z, (Math.random() - 0.5) * 3, 1.2, (Math.random() - 0.5) * 3, 0.3, 0.35);
      }
    }

    const pScore=sectorScore(course,gates,playerCar,playerLap,playerCp,playerCar._splineIdx);
    let place=1;
    for(const b of bots){
      if(!b.finished){
        const contact=contactPoints.get(b);
        if(b.contactActive&&contact)scoreRivalMotion(b,course,gates,event,track.width,b.lastPosition,contact.gatePoint);
        rivalFleet.update(b.mesh,b.pos.distanceToSquared(playerCar.pos));
        if(b.lap>=track.laps){
          b.finished=true;b.finishOrder=++finishCount;b.mesh.visible=false;
          if(event.format==='Touge'){
            playerPlace=2;finishRace(playerCar,true);return {locked:true};
          }
        }
      }
      if(b.finished||b.score>pScore)place++;
    }
    playerPlace=place;
    if(event.format==='Elimination'&&(event.cut-=dt)<=0){
      event.cut+=22;
      const last=bots.filter(b=>!b.finished).sort((a,b)=>a.score-b.score)[0];
      if(!last||last.score>=pScore){finishRace(playerCar,true);return {locked:true};}
      rivalFleet.release(last.mesh.removeFromParent());bots.splice(bots.indexOf(last),1);
      showPrompt(last.name+' eliminated',1.8);
      if(!bots.length){playerPlace=1;finishRace(playerCar);return {locked:true};}
    }

    if(elapsed>=hudTime){syncUI(playerCar);hudTime=elapsed+.075;}
    return { locked: false, boostBonus };
  }

  let raceGoal='';
  function syncCinderUI(){
    const label=document.getElementById('race-goal');
    if(!label)return;
    if(chassis){
      label.dataset.heat=chassis.hot?'hot':'dry';
      const hp=Math.ceil(chassis.hp)+' HP';
      const text=chassis.hot?'LAVA · '+hp:raceGoal+' · CAR '+hp;
      if(label.textContent!==text)label.textContent=text;
    }else{
      if(label.dataset.heat)delete label.dataset.heat;
      if(label.textContent!==raceGoal)label.textContent=raceGoal;
    }
  }

  function syncUI(playerCar) {
    if (!active) return;
    shiftHUD(playerCar);
    const cdEl = document.getElementById('race-countdown');
    if(touch.matches)document.getElementById('race-wrong-way').textContent='Wrong way · Tap Reset';
    if (cdEl) {
      cdEl.style.display = statePhase === 'countdown' ? 'flex' : 'none';
      cdEl.textContent = countdown > 2.2 ? '3' : countdown > 1.2 ? '2' : countdown > 0.2 ? '1' : 'GO!';
    }
    const posEl = document.getElementById('race-pos-val');
    const lapEl = document.getElementById('race-lap-val');
    const timeEl = document.getElementById('race-time-val');
    const nitroFill = document.getElementById('race-nitro-fill');
    const wwEl = document.getElementById('race-wrong-way');
    const slipEl = document.getElementById('race-slipstream');

    const suffixes = ['ST', 'ND', 'RD', 'TH', 'TH', 'TH', 'TH', 'TH'];
    if (posEl) posEl.textContent = event.solo?event.format: `${playerPlace}${suffixes[playerPlace - 1] || 'TH'} / ${bots.length+1}`;
    raceGoal=({
      'Checkpoint Rush':Math.ceil(event.remaining)+' s left',
      'Drift King':Math.floor(event.drift)+' / 900 pts',
      'Elimination':'Cut in '+Math.ceil(event.cut)+' s',
      'Endurance':playerCp===0&&event.wear>.05?'Service <75 km/h':'Tires '+Math.round((1-event.wear)*100)+'%',
      'Time Attack':ghost?'Ghost '+replay.at(-1)[0].toFixed(2)+' s':'Record a clean ghost',
      [OBSTACLE_FORMAT]:'Cones clipped: '+(obstacleRun?.hits??0),
      'Touge':'Gate '+Math.min(playerCp,9)+'/9'
    })[event.format]||'Gate '+(playerCp||track.points.length)+'/'+track.points.length;
    syncCinderUI();
    if (lapEl) lapEl.textContent = event.format==='Elimination'?`${bots.length+1} LEFT`:`LAP ${Math.min(track.laps, playerLap + 1)}/${track.laps}`;
    const splitEl=document.getElementById('race-split');
    if(splitEl&&splitEl.textContent!==splitLabel)splitEl.textContent=splitLabel;
    if (timeEl) timeEl.textContent = `${elapsed.toFixed(1)}S`;
    if (nitroFill && playerCar?.spec) {
      nitroFill.style.width = `${Math.round(((playerCar.nitro || 0) / playerCar.spec.nitroCap) * 100)}%`;
    }
    if (wwEl) wwEl.style.display = wrongWay ? 'block' : 'none';
    if (slipEl) slipEl.style.display = drafting ? 'block' : 'none';
  }

  return {
    get active() { return active; },
    get track() { return track; },
    get bots() { return bots; },
    get openCourse(){return event?.format==='Touge';},
    get nextCheckpoint() { return track.points[playerCp] || track.points[0]; },
    getTrackSplinePoints: () => path,
    get locked(){return active&&statePhase!=='racing';},
    get grip(){return active?1-event.wear*.5:1;},
    get rules(){return rules;},
    get cinder(){return active&&chassis?{hp:chassis.hp,hot:chassis.hot,recovered:chassis.recovered}:null;},
    get isVolcanic(){return active&&Boolean(chassis);},
    get courseHazards(){return courseHazardRun?.sections??[];},
    get hazardHits(){return courseHazardRun?.hits??0;},
    get hazardRevision(){return courseHazardRun?COURSE_HAZARD_REVISION:null;},
    get driveSpec(){return active?driveSpec:null;},
    get signaturePower(){return active&&!wrongWay?signature?.active?.effect??null:null;},
    get signatureState(){return signature?{charge:signature.charge,uses:signature.uses,
      active:signature.active?.name??null,trackReady:signature.trackReady,spentTrack:signature.spentTrack}:null;},
    get reducedMotion(){return motionReduced();},
    coachesMarketTurn(car){return Boolean(marketLayout&&car._splineIdx>=marketLayout.first&&car._splineIdx<=marketLayout.last);},
    get speedLimit(){return active?(signature?(!wrongWay?signature.active?.effect.top:1)??1:1):1;},
    activateShift,
    startRace,
    stopRace,
    applyTrackPhysics,
    prepareRivals,resetToCheckpoint,
    update,
    syncUI
  };
}
