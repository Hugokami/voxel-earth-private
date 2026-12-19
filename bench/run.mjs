// Disposable Chrome profile. Production route probes run only in this local browser.
import {files,read as localRead,build} from './runtime.mjs';
import {carArenaProofSource,proveCarArena} from './car-arena-proof.mjs';
import {desktopCursorProofSource,proveDesktopCursor} from './desktop-cursor-proof.mjs';
import {metropolisRailProofSource,proveMetropolisRail} from './metropolis-rail-proof.mjs';
import {creativeEdgeProofSource,proveCreativeEdges} from './creative-edge-proof.mjs';
import {creativeWaterProofSource,proveCreativeWater} from './creative-water-proof.mjs';
import {creativeTestDriveProofSource,proveCreativeTestDrive} from './creative-test-drive-proof.mjs';
import {retiredModesProofSource,proveRetiredModes} from './retired-modes-proof.mjs';
import {creditLocksProofSource,proveCreditLocks} from './credit-locks-proof.mjs';
import {raceContactProofSource,proveRaceContact} from './race-contact-proof.mjs';
import {obstacleProofSource,proveObstacleRun} from './obstacle-run-proof.mjs';
import {phantomProofSource,provePhantom} from './phantom-proof.mjs';
import {proveMobileEconomy} from './economy-mobile-proof.mjs';
import {economyResultsFixtureSource,economyBrResultsSource,proveEconomyResults} from './economy-results-proof.mjs';
import {cinderProofSource,proveCinder} from './cinder-isle-proof.mjs';
import {raceCourseProofSource,proveRaceCourses} from './race-course-proof.mjs';
import {edgeFixtureSource,verifyBrEdge} from './br-edge-case.mjs';
import {racePacingSource,measureRacePacing} from './race-pacing.mjs';
import {brPerfFixture,brPerfBotCountFixture,measureBr,readCrowdCount} from './br-performance.mjs';
import {brSpawnFixtureSource,verifyBrSpawnStorm} from './br-spawn-case.mjs';
import {brInteractionFixtureSource,verifyBrEntryInPlane,verifyBrVehicleEntry,verifyBrDoorApproach,
  verifyCreativeDoorManualOnly,verifyRacingBrInteractionAbsent} from './br-interaction-proof.mjs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {once} from 'node:events';
import {setTimeout as wait} from 'node:timers/promises';

const [route='car',device='desktop',seconds='90',warm='15']=process.argv.slice(2);
if(!['car','plane','save','smoke','large','trials','clean','village','realms','neighborhood'].includes(route)||!['desktop','touch'].includes(device)||
 !Number.isFinite(+seconds)||+seconds<1||!Number.isFinite(+warm)||+warm<0)throw Error('Usage: node bench/run.mjs car|plane|save|smoke|large|trials|clean|village|realms|neighborhood desktop|touch seconds warmup');
const touch=device==='touch';
const copy=process.env.VOXEL_VERIFIED_COPY;
const courseProof=route==='clean'&&process.env.VOXEL_RACE_COURSE_PROOF==='1'&&!process.env.VOXEL_PREVIEW;
const cinderProof=route==='clean'&&process.env.VOXEL_CINDER_PROOF==='1'&&!process.env.VOXEL_PREVIEW;
if(process.env.VOXEL_CINDER_PROOF==='1'&&(!cinderProof||courseProof||process.env.VOXEL_BR_PERF==='1'||process.env.VOXEL_RACE_PACING==='1'))throw Error('Cinder proof must be an exclusive local clean run');
const carArenaProof=route==='clean'&&process.env.VOXEL_CAR_ARENA_PROOF==='1'&&!process.env.VOXEL_PREVIEW;
const arenaPortrait=process.env.VOXEL_CAR_ARENA_PORTRAIT==='1';
const touchPortrait=process.env.VOXEL_TOUCH_PORTRAIT==='1';
const portrait=arenaPortrait||touchPortrait;
const clarityOnly=process.env.VOXEL_CAR_ARENA_CLARITY==='1';
if(clarityOnly&&!carArenaProof)throw Error('Arena clarity requires a local clean Arena proof');
if(process.env.VOXEL_CAR_ARENA_PROOF==='1'&&(!carArenaProof||courseProof||cinderProof||process.env.VOXEL_BR_PERF==='1'||process.env.VOXEL_RACE_PACING==='1'||process.env.VOXEL_BR_EDGE_FIXTURE||process.env.VOXEL_BR_SPAWN_FIXTURE))throw Error('Car Arena proof must be an exclusive local clean run');
if(arenaPortrait&&(!carArenaProof||!touch))throw Error('Arena portrait requires a local touch proof');
if(touchPortrait&&(!touch||!['clean','neighborhood'].includes(route)||process.env.VOXEL_PREVIEW))throw Error('Portrait requires a local clean or neighborhood touch run');
const racePacing=route==='clean'&&process.env.VOXEL_RACE_PACING==='1'&&!process.env.VOXEL_PREVIEW;
if(courseProof&&racePacing)throw Error('Select either VOXEL_RACE_COURSE_PROOF or VOXEL_RACE_PACING, not both');
const perfMap=process.env.VOXEL_BR_PERF_MAP;
const perfCrowd=route==='clean'&&process.env.VOXEL_BR_PERF==='1'?readCrowdCount(process.env.VOXEL_BR_PERF_CROWD,perfMap):0;
const brInteractionProof=process.env.VOXEL_BR_INTERACTION_PROOF==='1';
if(brInteractionProof&&(route!=='clean'||!copy||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&key!=='VOXEL_BR_INTERACTION_PROOF'&&
    /^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('BR interaction proof requires an exclusive, verified local clean run');
const localAuditKey=process.env.VOXEL_LOCAL_AUDIT;
const localAudits={
  'race-controls':['./race-touch-controls-proof.mjs','raceTouchControlsSource','proveRaceTouchControls'],
  'br-hud':['./br-hud-proof.mjs','brHudFixtureSource','proveBrHud'],
  outdoor:['./outdoor-visuals-proof.mjs','outdoorVisualsProofSource','proveOutdoorVisuals'],
  survival:['./survival-entry-proof.mjs','survivalEntryFixtureSource','proveSurvivalEntry']
};
let localAudit;
if(localAuditKey){
  if(!Object.hasOwn(localAudits,localAuditKey)||route!=='clean'||copy||process.env.VOXEL_PREVIEW||
    Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key)))
    throw Error('Select exactly one disposable local audit from the clean runner');
  const [file,source,run]=localAudits[localAuditKey],module=await import(file);
  if(typeof module[source]!=='string'||typeof module[run]!=='function')throw Error('Invalid local audit exports');
  localAudit={source:module[source],run:module[run],brHudLootFixture:module.brHudLootFixture};
}
const economyProof=process.env.VOXEL_ECONOMY_MOBILE_PROOF==='1';
if(economyProof&&(route!=='clean'||!touch||!copy||localAudit||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Economy proof requires an exclusive verified local clean touch run');
const economyResults=process.env.VOXEL_ECONOMY_RESULTS_PROOF==='1';
if(economyResults&&(route!=='clean'||touch||!copy||localAudit||economyProof||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Economy results require an exclusive verified local clean desktop run');
const phantomProof=process.env.VOXEL_PHANTOM_PROOF;
if(phantomProof&&(!['all','ownership'].includes(phantomProof)||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Phantom proof requires an exclusive, byte-verified local clean run');
const obstacleProof=process.env.VOXEL_OBSTACLE_PROOF==='1';
const raceContactProof=process.env.VOXEL_RACE_CONTACT_PROOF==='1';
if((obstacleProof||raceContactProof)&&((obstacleProof&&raceContactProof)||phantomProof||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Contact/Obstacle proof requires an exclusive, byte-verified local clean run');
const creditLocksProof=process.env.VOXEL_CREDIT_LOCKS_PROOF==='1';
const retiredModesProof=process.env.VOXEL_RETIRED_MODES_PROOF==='1';
if((creditLocksProof||retiredModesProof)&&((creditLocksProof&&retiredModesProof)||phantomProof||raceContactProof||obstacleProof||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Credit lock/retirement proof requires an exclusive, byte-verified local clean run');
const creativeTestDriveProof=process.env.VOXEL_CREATIVE_TEST_DRIVE_PROOF==='1';
if(creativeTestDriveProof&&(retiredModesProof||creditLocksProof||phantomProof||raceContactProof||obstacleProof||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Creative Test Drive proof requires an exclusive, byte-verified local clean run');
const creativeWaterProof=process.env.VOXEL_CREATIVE_WATER_PROOF==='1';
if(creativeWaterProof&&(creativeTestDriveProof||retiredModesProof||creditLocksProof||phantomProof||raceContactProof||obstacleProof||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Creative Water proof requires an exclusive, byte-verified local clean run');
const desktopCursorProof=process.env.VOXEL_DESKTOP_CURSOR_PROOF==='1';
if(desktopCursorProof&&(touch||creativeWaterProof||creativeTestDriveProof||retiredModesProof||creditLocksProof||phantomProof||raceContactProof||obstacleProof||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$)/.test(key))))
  throw Error('Desktop Cursor proof requires an exclusive, byte-verified local clean desktop run');
const metropolisRailProof=process.env.VOXEL_METROPOLIS_RAIL_PROOF==='1';
if(metropolisRailProof&&(creativeWaterProof||creativeTestDriveProof||retiredModesProof||creditLocksProof||phantomProof||raceContactProof||obstacleProof||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^(?:VOXEL_DESKTOP_CURSOR_PROOF|VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$))/.test(key))))
  throw Error('Metropolis Rail proof requires an exclusive, byte-verified local clean run');
const creativeEdgeProof=process.env.VOXEL_CREATIVE_EDGE_PROOF==='1';
if(creativeEdgeProof&&(creativeWaterProof||creativeTestDriveProof||retiredModesProof||creditLocksProof||phantomProof||raceContactProof||obstacleProof||route!=='clean'||!copy||localAudit||economyProof||economyResults||process.env.VOXEL_PREVIEW||
  Object.entries(process.env).some(([key,value])=>value&&/^(?:VOXEL_METROPOLIS_RAIL_PROOF|VOXEL_DESKTOP_CURSOR_PROOF|VOXEL_(?:BR_|CAR_ARENA_|CINDER_PROOF$|RACE_(?:COURSE_PROOF|PACING)$|(?:RESULTS|SHIFT|MARKET|ROBOT|EJECT|WALLET)_FIXTURE$))/.test(key))))
  throw Error('Creative Edge proof requires an exclusive, byte-verified local clean run');
const tankMapSource="\nwindow.voxelTankMapCheck=()=>({tank:brMatch?.vehicles?.find(v=>v.type==='tank'&&!v.destroyed)?.pos.toArray()??null,waypoint:wuwaMinimap?.getWaypoint()});";
function read(path){
  if(!copy||path==='/index.html'&&!brInteractionProof&&!economyProof&&!economyResults&&!phantomProof&&!obstacleProof&&!raceContactProof&&!creditLocksProof&&!retiredModesProof&&!creativeTestDriveProof&&!creativeWaterProof&&!desktopCursorProof&&!metropolisRailProof&&!creativeEdgeProof)return localRead(path);
  const bytes=readFileSync(join(copy,path));
  if(createHash('sha256').update(bytes).digest('hex')!==files.get(path).sha256)throw Error('Revision mismatch '+path);
  return bytes;
}
const view=portrait?{width:390,height:844,deviceScaleFactor:1.25}:touch?{width:812,height:375,deviceScaleFactor:1.25}:{width:1280,height:720,deviceScaleFactor:1};
const server=createServer((req,res)=>{
  let path=req.url.split('?')[0];
  if(path==='/')path='/index.html';
  if(!files.has(path)){res.writeHead(404);res.end();return;}
  const mime={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.wasm':'application/wasm'};
  res.setHeader('Content-Type',mime[extname(path)]||'application/octet-stream');
  if(route==='clean'||route==='neighborhood'){
    const bytes=read(path);
    if(desktopCursorProof&&path==='/js/main.js'){
      res.end(bytes.toString()+desktopCursorProofSource);
    }else if(metropolisRailProof&&path==='/js/main.js'){
      res.end(bytes.toString()+metropolisRailProofSource);
    }else if(creativeEdgeProof&&path==='/js/main.js'){
      res.end(bytes.toString()+creativeEdgeProofSource);
    }else if(creativeWaterProof&&path==='/js/main.js'){
      res.end(bytes.toString()+creativeWaterProofSource);
    }else if(creativeTestDriveProof&&path==='/js/main.js'){
      res.end(bytes.toString()+creativeTestDriveProofSource);
    }else if(retiredModesProof&&path==='/js/main.js'){
      res.end(bytes.toString()+retiredModesProofSource);
    }else if(creditLocksProof&&path==='/js/main.js'){
      res.end(bytes.toString()+creditLocksProofSource);
    }else if(raceContactProof&&path==='/js/main.js'){
      res.end(bytes.toString()+raceContactProofSource);
    }else if(obstacleProof&&path==='/js/main.js'){
      res.end(bytes.toString()+obstacleProofSource);
    }else if(phantomProof&&path==='/js/main.js'){
      res.end(bytes.toString()+phantomProofSource);
    }else if(economyResults&&path==='/js/main.js'){
      res.end(bytes.toString()+'\n'+economyResultsFixtureSource);
    }else if(economyResults&&path==='/js/br-match.js'){
      res.end(economyBrResultsSource(bytes.toString()));
    }else if(localAudit&&path==='/js/main.js'){
      res.end(bytes.toString()+'\n'+localAudit.source);
    }else if(localAudit?.brHudLootFixture&&path==='/js/br-match.js'){
      res.end(localAudit.brHudLootFixture(bytes.toString()));
    }else if(brInteractionProof&&path==='/js/main.js'){
      res.end(bytes.toString()+brInteractionFixtureSource);
    }else if(carArenaProof&&path==='/js/main.js'){
      res.end(bytes.toString()+carArenaProofSource);
    }else if(cinderProof&&path==='/js/main.js'){
      res.end(bytes.toString()+cinderProofSource);
    }else if(courseProof&&path==='/js/main.js'){
      res.end(bytes.toString()+raceCourseProofSource);
    }else if(racePacing&&path==='/js/main.js'){
      res.end(bytes.toString()+'\n'+racePacingSource);
    }else if(route==='clean'&&process.env.VOXEL_BR_PERF==='1'&&path==='/js/main.js'){
      res.end(brPerfFixture(bytes.toString(),perfMap,perfCrowd,process.env.VOXEL_BR_WARMUP==='1',process.env.VOXEL_BR_WARMUP_HDR==='1'));
    }else if(perfCrowd===33&&path==='/js/br-match.js'){
      res.end(brPerfBotCountFixture(bytes.toString(),perfCrowd));
    }else if(route==='clean'&&process.env.VOXEL_BR_SPAWN_FIXTURE&&path==='/js/main.js'){
      res.end(bytes.toString()+'\n'+brSpawnFixtureSource+(process.env.VOXEL_BR_TANK_MAP?tankMapSource:''));
    }else if(route==='clean'&&process.env.VOXEL_BR_EDGE_FIXTURE&&path==='/js/main.js'){
      res.end(bytes.toString()+'\n'+edgeFixtureSource);
    }else if(route==='clean'&&process.env.VOXEL_BR_TANK_MAP&&path==='/js/main.js'){
      res.end(bytes.toString()+tankMapSource);
    }else if((process.env.VOXEL_RESULTS_FIXTURE==='1'||process.env.VOXEL_SHIFT_FIXTURE==='1'||process.env.VOXEL_MARKET_FIXTURE==='1')&&path==='/js/main.js'){
      res.end(bytes.toString()+'\nwindow.voxelResultsFixture={get race(){return racingCtrl},get br(){return brMatch},get car(){return vehicles.car},get scene(){return scene},get audio(){return audio}};');
    }else if(route==='clean'&&(process.env.VOXEL_ROBOT_FIXTURE==='1'||process.env.VOXEL_EJECT_FIXTURE)&&path==='/js/main.js'){
      res.end(bytes.toString()+`\nwindow.voxelRobotFixture=()=>{
        const panels=[],bounds=new THREE.Box3();
        let original=0;
        avatar.traverse(node=>{
          if(node.name.startsWith('Cyber robot')&&node.isGroup){
            panels.push(node);
            if(node.visible)bounds.union(new THREE.Box3().setFromObject(node));
          }
          if(node.isSkinnedMesh&&node.visible)original++;
        });
        const heading=brMatch?.dropHeading??0;
        const dryDrop=brMatch?.phase==='plane'&&[0,3,6].every(distance=>{
          const x=state.px-Math.sin(heading)*distance,z=state.pz-Math.cos(heading)*distance;
          return getFloorUnder(x,z,(activeCustomMap?.maxY??85)+12)>(activeCustomMap?.waterY??16)+1.25;
        });
        return {phase:brMatch?.phase,cyber:steve.cyberActive(),avatar:avatar.visible,viewmodel:handGroup.visible,
          panels:panels.filter(node=>node.visible&&node.parent.isBone).length,original,dryDrop,pitch:avatar.rotation.x,
          sleeves:sleeveSkins.every(({standard,explorer})=>explorer.visible&&!standard.visible),
          size:bounds.getSize(new THREE.Vector3()).toArray(),
          leg:panels.find(n=>n.name.endsWith('LeftUpLeg'))?.parent.quaternion.toArray(),
          position:[state.px,state.py,state.pz],step:state.walkCycle};
      };
      window.voxelEjectFrames=[];
      window.startVoxelEjectTrace=()=>{
        window.voxelEjectFrames=[];
        function frame(){
          voxelEjectFrames.push({ms:performance.now(),phase:brMatch.phase,chute:brMatch.chuteOpen,
            position:camera.position.toArray(),view:camera.quaternion.toArray(),
            avatar:avatar.visible,pitch:avatar.rotation.x});
          if(voxelEjectFrames.length<160)requestAnimationFrame(frame);
        }
        frame();
      };`);
    }else if(route==='neighborhood'&&process.env.VOXEL_NEIGHBORHOOD_DEBUG==='1'&&path==='/js/main.js'){
      res.end(bytes.toString()+'\nwindow.neighborhoodDebug=()=>({x:state.px,y:state.py,z:state.pz,yaw:state.yaw,vx:state.vx,vz:state.vz,keys,dx:touchState.joyX,dz:touchState.joyY,focus:document.activeElement?.id});');
    }else res.end(bytes);
    return;
  }
  if(path==='/js/main.js'){
    res.end(read(path).toString()+'\n'+readFileSync(new URL('./probe.js',import.meta.url),'utf8'));
  }else if((route==='smoke'||route==='trials')&&path==='/js/challenges.js'){
    // Local test fixture only. Exercise the actual carriage simulation with
    // one pending strike and a full simulated minute after the final defeat.
    const anchor='return {start,tick,get active()';
    res.end(read(path).toString().replace(anchor,`
      window.arenaFixture=async()=>{
        const names=[];
        for(let i=0;i<defenseMaps.length;i++){
          start('tower',null,null,null,i);
          for(let n=0;n<200&&!ready;n++)await new Promise(ok=>setTimeout(ok,50));
          if(!ready||run.map!==i||w.padMeshes.length!==15)throw Error('Missing map '+i);
          resume();r.wave=true;
          defend(1);
          if(!r.mobs.length)throw Error('No enemies on map '+i);
          if(i===1){
            const m=r.mobs[0],initial=m.progress;
            r.waveTime=12;defend(.1);
            if(m.progress!==initial)throw Error('Freeze failed');
          }
          names.push(defenseMaps[i].name);
          home();
        }
        return names;
      };
      window.trialFixture=async(id,kind)=>{
        const until=async test=>{
          for(let i=0;i<400;i++){
            if(test())return;
            await new Promise(resolve=>setTimeout(resolve,50));
          }
          throw Error('Trial timed out '+id+' '+kind);
        };
        const before=JSON.stringify(profile);
        const click=label=>{
          const button=[...dialog.querySelectorAll('button')].find(b=>b.textContent.startsWith(label));
          if(!button)throw Error('Button missing '+label);
          button.click();
        };
        $('ch-workshop').click();
        click(missions[id].title);
        click('Challenge runs');
        click(kind==='practice'?'Practice 2':kind==='endless'?'Endless':'Daily');
        await until(()=>ready&&dialog.open&&run?.trial);
        click('Start mission');
        const expected=kind==='practice'?1:kind==='daily'?missions[id].stages.length:missions[id].stages.length+1;
        for(let i=0;i<expected;i++){
          if(!run.trial||run.trial.kind!==kind||run.levels.some(n=>n))throw Error('Wrong trial settings');
          const stage=run.stage;
          finish();
          if(JSON.stringify(profile)!==before)throw Error('Trial changed campaign data');
          if(i+1<expected){
            click('Continue');await until(()=>ready&&!paused);
            if(run.stage===stage)throw Error('Repeated layout');
          }
        }
        const best=personalBest(storage,run.trial);
        if(!(best>=run.score&&best>0))throw Error('Missing record');
        click('Main menu');
        return expected;
      };
      window.verifyBoundary=()=>{
        if(!run||paused||run.stage!==0)throw Error('Missing campaign');
        if(run.id==='tower'){
          r.selected=0;buildMenu();
          const select=prefix=>{
            const btn=[...document.querySelectorAll('#build-kit button')].find(el=>el.textContent.startsWith(prefix));
            if(!btn||btn.disabled)throw Error('Unavailable '+prefix);
            btn.click();
          };
          select('Arc ');select('Target');select('Upgrade');select('Long arc');
          if(!r.coverage.visible||r.coverage.scale.x!==14)throw Error('Coverage preview failed');
        }
        finish();
        const c=store.checkpoint(run.id);
        if(!c||c.stage!==1||c.score!==run.score||c.earned!==run.earned)throw Error('Checkpoint mismatch');
        return c.runId;
      };
      window.verifyResume=()=>run.stage===1&&run.score===checkpoint.score&&run.runId===checkpoint.runId&&
        (run.id!=='tower'||run.map===1&&r.towers[0].priority==='Strongest'&&r.towers[0].branch===0);
      window.verifyRedImpact=()=>{
        if(run.id!=='car'||paused)throw Error('Bad road start');
        const hp=r.hp;
        r.bumper=true;r.shieldTime=1;r.combo=6;
        crashHazard(35);
        if(r.hp>=hp||r.combo!==0||r.bumper)throw Error('Brace or Bumper bypassed hazard');
        return hp-r.hp;
      };
      window.verifyCarriageClear=()=>{
        if(run.id!=='train'||paused||!r.mobs.length||r.weapon!=='sword_short')throw Error('Bad train start');
        const hp=r.hp;
        for(const mob of r.mobs){
          mob.pos.copy(w.player.position);
          mob.strikeAt=r.time+.1;
          hit(mob,mob.hp);
        }
        for(let frame=0;frame<3600;frame++){
          r.time+=1/60;
          walk(1/60,0,0);
          if(r.hp!==hp)throw Error('Damage after carriage clear');
        }
        if(!r.secure||r.open<1)throw Error('Exit failed to open');
        return hp;
      };
      `+anchor));
  }else res.end(read(path));
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const remote=process.env.VOXEL_PREVIEW;
const liveRoute=remote==='https://voxel-earth.vercel.app'&&['car','plane'].includes(route);
if(remote&&(copy||!liveRoute&&(!['clean','neighborhood'].includes(route)||!/^https:\/\/voxel-earth(?:-[a-z0-9-]+)?\.vercel\.app$/.test(remote)))){
  server.close();throw Error('Unexpected deployment or test route.');
}
const base=remote||'http://127.0.0.1:'+server.address().port;
const profile=mkdtempSync(join(tmpdir(),'ve-bench-'));
const chrome=spawn(process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 ['--headless=new','--no-first-run','--no-default-browser-check','--ignore-gpu-blocklist','--enable-unsafe-swiftshader',
 '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let socket;
const errors=[];
const exited=once(chrome,'exit').catch(e=>{errors.push(e.message)});
try{
  let port;
  for(let i=0;i<150&&!port&&chrome.exitCode===null;i++){
    try{port=Number(readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0])}catch{await wait(100)}
  }
  if(!port)throw Error('Chrome startup failed '+errors);
  const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  socket=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await once(socket,'open');
  let id=0;
  const pending=new Map();
  socket.onmessage=({data})=>{
    const reply=JSON.parse(data);
    if(reply.method==='Fetch.requestPaused'){
      const {requestId,request,responseStatusCode}=reply.params;
      (async()=>{
        if(request.url!==base+'/js/main.js'||responseStatusCode!==200)throw Error('Unexpected deployed script response');
        const {body,base64Encoded}=await call('Fetch.getResponseBody',{requestId});
        const source=Buffer.from(body,base64Encoded?'base64':'utf8');
        if(createHash('sha256').update(source).digest('hex')!==files.get('/js/main.js').sha256)throw Error('Production revision mismatch');
        const script=Buffer.concat([source,Buffer.from('\n'),readFileSync(new URL('./probe.js',import.meta.url))]);
        await call('Fetch.fulfillRequest',{requestId,responseCode:200,body:script.toString('base64'),
          responseHeaders:[{name:'Content-Type',value:'text/javascript; charset=utf-8'}]});
      })().catch(err=>{errors.push(err.message);call('Fetch.continueRequest',{requestId}).catch(()=>{});});
    }
    if(reply.method==='Runtime.exceptionThrown')errors.push(reply.params.exceptionDetails.exception?.description||'page error');
    if(reply.method==='Runtime.consoleAPICalled'&&reply.params.type==='error')errors.push(reply.params.args.map(a=>a.value).join(' '));
    if(pending.has(reply.id)){pending.get(reply.id)(reply);pending.delete(reply.id)}
  };
  function call(method,params={}){
    return new Promise((resolve,reject)=>{
      const n=++id, timer=setTimeout(()=>reject(Error(method+' timed out')),30000);
      pending.set(n,r=>{clearTimeout(timer);r.error?reject(Error(r.error.message)):resolve(r.result)});
      socket.send(JSON.stringify({id:n,method,params}));
    });
  }
  async function evaluate(expression){
    const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  }
  await call('Runtime.enable');
  if(liveRoute)await call('Fetch.enable',{patterns:[{urlPattern:base+'/js/main.js',requestStage:'Response'}]});
  await call('Emulation.setDeviceMetricsOverride',{...view,mobile:touch});
  const reducedMarket=process.env.VOXEL_REDUCED_MOTION==='1'&&!remote;
  if((process.env.VOXEL_MARKET_FIXTURE==='1'||courseProof)&&!remote)await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reducedMarket?'reduce':'no-preference'}]});
  await call('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:touch?5:1});
  async function navigate(){
    const navigation=await call('Page.navigate',{url:base+(['save','village','realms'].includes(route)?'/?world=survival':'/')});
    if(navigation.errorText)throw Error(navigation.errorText);
    for(let i=0;i<(remote?450:150);i++){
      await wait(200);
      if(errors.length)throw Error(errors.join('\n'));
      if(route==='clean'||route==='neighborhood'){
        if(await evaluate('document.querySelector(".mode-card.chosen")!==null&&typeof window.veProbe==="undefined"'))return;
      }else if(await evaluate('typeof window.veProbe==="function"'))return;
    }
    const status=await evaluate('JSON.stringify({path:location.pathname,ready:document.readyState,resources:performance.getEntriesByType("resource").length,body:document.body?.innerText.slice(0,140)})');
    throw Error('No probe loaded '+status);
  }
  await navigate();
  let result;
  if(racePacing){
    result=await measureRacePacing({call,evaluate,wait,navigate,touch,seconds:+seconds,errors});
  }else if(route==='clean'&&process.env.VOXEL_BR_PERF==='1'&&!remote){
    result=await measureBr({call,evaluate,wait,touch,seconds:+seconds,errors});
  }else if(route==='clean'){
    const folder=mkdtempSync(join(tmpdir(),'ve-clean-'));
    const shot=async name=>{
      const capture=await call('Page.captureScreenshot',{format:'png'});
      writeFileSync(join(folder,name+'.png'),Buffer.from(capture.data,'base64'));
    };
    const press=async id=>{
      const pt=await evaluate('(()=>{const r=document.getElementById("'+id+'").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
      if(touch){
        await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
        await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...pt});
      }
    };
    const waitFor=async(expression,attempts=120)=>{
      for(let i=0;i<attempts;i++){
        await wait(200);if(errors.length)throw Error(errors.join('\n'));
        if(await evaluate(expression))return;
      }
      await shot('failure');throw Error(folder+' failed '+expression);
    };
    if(localAudit){
      result={folder,...await localAudit.run({call,evaluate,wait,press,shot,waitFor,touch,view,navigate,errors})};
    }else if(desktopCursorProof){
      result={folder,...await proveDesktopCursor({call,evaluate,waitFor,wait,shot,touch,base,verified:true})};
    }else if(metropolisRailProof){
      result={folder,...await proveMetropolisRail({call,evaluate,waitFor,wait,shot,touch,base,verified:true,westLoop:process.env.VOXEL_METROPOLIS_RAIL_WRAP==='1'})};
    }else if(creativeEdgeProof){
      result={folder,...await proveCreativeEdges({call,evaluate,waitFor,wait,navigate,shot,touch,base,verified:true,packed:process.env.VOXEL_CREATIVE_EDGE_PACKED==='1',packedFocus:process.env.VOXEL_CREATIVE_EDGE_PACKED_FOCUS,metroFocus:process.env.VOXEL_CREATIVE_EDGE_METRO_FOCUS})};
    }else if(creativeWaterProof){
      result={folder,...await proveCreativeWater({call,evaluate,navigate,waitFor,wait,shot,touch,base,verified:true,phantomLayout:process.env.VOXEL_CREATIVE_WATER_PHANTOM==='1'})};
    }else if(creativeTestDriveProof){
      result={folder,...await proveCreativeTestDrive({call,evaluate,navigate,waitFor,wait,shot,touch,base,verified:true,phase:true})};
    }else if(retiredModesProof){
      result={folder,...await proveRetiredModes({call,evaluate,waitFor,press,shot,touch,base})};
    }else if(creditLocksProof){
      result={folder,...await proveCreditLocks({call,evaluate,navigate,waitFor,wait,shot,touch,base,verified:true})};
    }else if(raceContactProof){
      result={folder,...await proveRaceContact({call,evaluate,waitFor,press,shot,touch})};
    }else if(obstacleProof){
      result={folder,...await proveObstacleRun({call,evaluate,waitFor,press,shot,touch})};
    }else if(phantomProof){
      result={folder,...await provePhantom({call,evaluate,navigate,waitFor,press,shot,wait,touch,base,verified:true,scope:phantomProof})};
    }else if(economyResults){
      result={folder,...await proveEconomyResults({evaluate,waitFor,press,shot,navigate,wait})};
    }else if(economyProof){
      result={folder,...await proveMobileEconomy({call,evaluate,navigate,waitFor,shot,touch,base,verified:true})};
    }else if(brInteractionProof){
      const ctx={call,evaluate,wait,waitFor,shot,press,touch};
      const opened=id=>'document.getElementById('+JSON.stringify(id)+')?.classList.contains("open")';
      await press('btn-start');await waitFor(opened('br-map-modal'));
      await press('br-map-oldvale');await verifyBrEntryInPlane(ctx);
      await press('br-quickdrop-btn');
      const vehicle=await verifyBrVehicleEntry(ctx);
      const door=await verifyBrDoorApproach(ctx);
      await navigate();
      await press('btn-start-creative');await waitFor(opened('creative-map-modal'));
      await press('creative-map-oldvale');
      const creative=await verifyCreativeDoorManualOnly(ctx);
      await navigate();
      await press('btn-start-racing');await waitFor(opened('race-select-modal'));
      await press('track-apex_gp');
      await waitFor('parseFloat(document.getElementById("race-time-val").textContent)>0',300);
      await verifyRacingBrInteractionAbsent(ctx);
      result={folder,vehicle,door,creative,racing:true,fixturePlacement:true};
    }else if(carArenaProof){
      result={folder,...await proveCarArena({call,evaluate,wait,press,shot,waitFor,touch,view,navigate,clarityOnly})};
    }else if(cinderProof){
      result={folder,...await proveCinder({call,evaluate,wait,press,shot,waitFor,touch})};
    }else if(courseProof){
      result={folder,...await proveRaceCourses({call,evaluate,wait,press,shot,waitFor,touch,
        signature:process.env.VOXEL_RACE_SIGNATURE==='1',reduced:reducedMarket,scenery:process.env.VOXEL_RACE_SCENERY==='1',abilities:process.env.VOXEL_RACE_ABILITIES==='1',only:process.env.VOXEL_RACE_ONLY})};
    }else{
    if(remote){
      const filesToCheck=['/index.html','/js/main.js','/js/world-store.js','/js/chunk-worker.js','/js/rural-world.js','/js/sites.js','/js/survival-world.js','/js/competition.js','/js/career.js','/js/br-match.js','/js/br-bots.js','/js/island-events.js','/js/racing-mode.js','/js/race-events.js','/js/race-picker.js','/js/minimap-wuwa.js','/launcher.css','/assets/island-circuit.png'];
      const hashes=await evaluate('Promise.all('+JSON.stringify(filesToCheck)+'.map(async path=>{const res=await fetch(path,{cache:"no-store"});if(!res.ok)throw Error(path);return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await res.arrayBuffer())),n=>n.toString(16).padStart(2,"0")).join("")}))');
      for(const [i,path] of filesToCheck.entries())if(hashes[i]!==files.get(path).sha256)throw Error('Revision mismatch '+path);
    }
    const migration=await evaluate(`(async()=>{
      const {worldStore}=await import('/js/world-store.js');
      const key='disposable-'+crypto.randomUUID(),legacy=JSON.stringify({hp:49,edits:[['-1,32,4',1]]});
      localStorage.setItem(key,legacy);
      const imported=await worldStore(key,16);
      if(imported.data.hp!==49)throw Error('Legacy import');
      await imported.save({hp:54},1);imported.close();
      for(let i=0;i<2;i++){
        const reopened=await worldStore(key,16);
        if(reopened.data.hp!==54||reopened.data.edits.length!==1||localStorage.getItem(key)!==legacy)throw Error('Legacy reload');
        reopened.close();
      }
      return true;
    })()`);
    await wait(500);await shot('menu');
    const open=id=>'document.querySelector("#'+id+'.open")!==null';
    const wallet=process.env.VOXEL_WALLET_FIXTURE==='1'&&!remote;
    const robot=process.env.VOXEL_ROBOT_FIXTURE==='1'&&!remote;
    const ejectFixture=!remote?process.env.VOXEL_EJECT_FIXTURE:null;
    if(robot&&await evaluate('voxelRobotFixture().cyber'))throw Error('BR robot leaked into the launcher');
    const walletOpen='document.getElementById("career").open';
    const walletTotal='document.getElementById("wallet-total").textContent';
    let expectedCredits=105;
    async function walletAction(id,condition){
      await evaluate('document.getElementById('+JSON.stringify(id)+').scrollIntoView({block:"center"})');
      await wait(180);await press(id);await waitFor(condition);
    }
    if(wallet){
      await evaluate(`(()=>{
        localStorage.setItem('ve_challenges_v1',JSON.stringify({credits:500,levels:{train:[1]}}));
        localStorage.setItem('ve_challenge_workshop',JSON.stringify({credits:40}));
        localStorage.setItem('ve_neighborhood_courier','22');
        localStorage.setItem('ve_neighborhood_hunt','3');
      })()`);
      await navigate();
      await waitFor('document.getElementById("credits").textContent==="740"');
    }
    await press('ch-workshop');await waitFor(walletOpen);
    if(wallet){
      for(const [item,total] of [['dockrunner',555],['survey',335],['prism',200],['meridian',105]]){
        await walletAction('wallet-item-'+item,walletTotal+'==='+JSON.stringify(total+' CR'));
      }
      await shot('wallet');
      if(await evaluate('document.body.style.getPropertyValue("--pixel-trail")')!=='#8fe8ff')throw Error('Purchased trail not active');
      await walletAction('career-close','!'+walletOpen);
    }else await press('career-close');
    await wait(300);
    const market=process.env.VOXEL_MARKET_FIXTURE==='1'&&!remote;
    await press('btn-start-racing');await waitFor(open('race-select-modal'));await wait(400);
    if(market)await evaluate('(()=>{const format=document.getElementById("race-format");format.value="Time Attack";format.dispatchEvent(new Event("change"));const button=document.getElementById("track-lantern_market");button.scrollIntoView({block:"center"});return Boolean(button)})()');
    await shot('tracks');await press(market?'track-lantern_market':'track-apex_gp');
    const timer='document.getElementById("race-time-val").textContent';
    await waitFor('parseFloat('+timer+')>0');
    await shot('race');
    await press('btn-quick-pause');await waitFor(open('quick-pause-modal'));
    const paused=await evaluate(timer);await wait(1200);
    if(paused!==await evaluate(timer))throw Error('Clock advanced during pause');
    if(wallet){
      await press('qp-wallet');await waitFor(walletOpen+'&&'+walletTotal+'==="105 CR"');
      await call('Input.dispatchKeyEvent',{type:'keyDown',code:'Escape',key:'Escape',windowsVirtualKeyCode:27});
      await call('Input.dispatchKeyEvent',{type:'keyUp',code:'Escape',key:'Escape',windowsVirtualKeyCode:27});
      await waitFor('!'+walletOpen+'&&'+open('quick-pause-modal'));
      if(paused!==await evaluate(timer))throw Error('Clock advanced while wallet was open');
    }
    await press('qp-resume');await waitFor(timer+'!=='+JSON.stringify(paused));
    const shiftFixture=process.env.VOXEL_SHIFT_FIXTURE==='1'&&!remote;
    if(shiftFixture){
      // Position immediately around the real gates. Both charge awards still use the live controller,
      // and the burst itself is fired with the real F key or simulated touch, never a fixture call.
      const gates=await evaluate(`(async()=>{
        const [{shiftLane},{circuitPoints},T]=await Promise.all([import('/js/track-rewards.js'),import('/js/circuit-bed.js'),import('three')]);
        const {race,car}=voxelResultsFixture,track=race.track;
        const samples=circuitPoints(track,T).slice(0,-1);
        let earned=0;
        for(let i=1;i<track.points.length&&earned<2;i++){
          const [x,z,y]=track.points[i], pos=new T.Vector3(x,y,z);
          let j=0;for(let n=1;n<samples.length;n++)if(samples[n].distanceToSquared(pos)<samples[j].distanceToSquared(pos))j=n;
          const tan=samples[(j+1)%samples.length].clone().sub(samples[(j+samples.length-1)%samples.length]).normalize();
          const right=new T.Vector3(-tan.z,0,tan.x).normalize();
          const zone=shiftLane(i,track.points.length,track.width,0);
          if(zone)earned++;
          pos.addScaledVector(right,zone?.center||0);
          car.speed=28;car.yaw=car.travelYaw=Math.atan2(-tan.x,-tan.z);car.braking=false;car.airVy=0;
          car.pos.copy(pos).addScaledVector(tan,-2);race.update(.07,0,car,false);
          car.pos.copy(pos).addScaledVector(tan,2);race.update(.07,0,car,false);
        }
        return earned;
      })()`);
      if(gates!==2)throw Error('Missing Shift gates');
      const shiftState='document.getElementById("race-shift").dataset.state';
      await waitFor(shiftState+'==="ready"');
      await shot('shift-ready');
      await evaluate(`(()=>{
        const {car}=voxelResultsFixture;
        car.speed=28;car.braking=false;
        window.shiftDidFire=false;
        new MutationObserver((records,observer)=>{
          if(records.some(r=>r.oldValue==='active')||document.getElementById('race-shift').dataset.state==='active'){
            window.shiftDidFire=true;observer.disconnect();
          }
        }).observe(document.getElementById('race-shift'),{attributes:true,attributeFilter:['data-state'],attributeOldValue:true});
      })()`);
      if(touch)await press('race-shift');
      else for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,code:'KeyF',key:'f',windowsVirtualKeyCode:70});
      await waitFor('window.shiftDidFire===true');
      if(wallet&&await evaluate('voxelResultsFixture.scene.getObjectByName("Pixel Shift trail")?.material.color.getHexString()')!=='8fe8ff'){
        throw Error('Equipped wallet trail not loaded by the actual racing scene');
      }
      await waitFor(shiftState+'==="charging"');
      if(await evaluate('document.getElementById("race-shift-meter").value')!==0)throw Error('Shift did not spend both charges');
    }
    const fixture=process.env.VOXEL_RESULTS_FIXTURE==='1'&&!remote;
    if(fixture){
      await evaluate(`(()=>{
        const {race,car}=voxelResultsFixture,points=race.track.points;
        for(let lap=0;lap<race.track.laps;lap++){
          for(const [x,z,y] of points.slice(1)){car.pos.set(x,y,z);race.update(.12,0,car,false);}
          const [x,z,y]=points[0];car.pos.set(x,y,z);race.update(.16,0,car,false);
        }
      })()`);
      await waitFor(open('race-result-modal'));await shot('race-result');
      if(wallet){
        expectedCredits=await evaluate('JSON.parse(localStorage.getItem("ve_challenges_v1")).credits');
        if(expectedCredits<=105)throw Error('Finished race did not credit wallet');
        await press('race-wallet');await waitFor(walletOpen+'&&'+walletTotal+'==='+JSON.stringify(expectedCredits+' CR'));
        await walletAction('career-close','!'+walletOpen+'&&'+open('race-result-modal'));
      }
      await press('race-play-again');await waitFor('!'+open('race-result-modal')+'&&!'+open('race-select-modal'));
      await waitFor('parseFloat('+timer+')>0&&parseFloat('+timer+')<2');
    }

    let marketProof=null, marketSaved;
    if(market){
      const scope='voxelResultsFixture';
      const best='document.getElementById("race-best-ghost")';
      const coach='document.getElementById("race-sector-coach")';
      const running='parseFloat('+timer+')>0';
      const ghostObject=scope+'.scene.getObjectByName("Personal best ghost")';
      if(await evaluate('!!'+ghostObject))throw Error('A ghost appeared before a real save');
      await evaluate(`(async()=>{
        const T=await import('three'),{circuitPoints}=await import('/js/circuit-bed.js');
        const {marketLine,marketShiftLane}=await import('/js/market-racing.js');
        const {car,race}=voxelResultsFixture,track=race.track;
        const pts=circuitPoints(track,T).slice(0,-1),n=pts.length;
        const samples=pts.map((pos,idx)=>{
          const tan=pts[(idx+1)%n].clone().sub(pts[(idx+n-1)%n]).normalize();
          return {pos,idx,tan,right:new T.Vector3(-tan.z,0,tan.x).normalize(),yaw:Math.atan2(-tan.x,-tan.z)};
        });
        const gates=track.points.map(([x,z,y])=>{
          const pos=new T.Vector3(x,y,z);
          return {...samples.reduce((a,b)=>pos.distanceToSquared(a.pos)<pos.distanceToSquared(b.pos)?a:b),pos};
        });
        const line=marketLine(gates);
        const approach=samples[Math.max(0,line.brake-13)];
        car.pos.copy(approach.pos);car.yaw=car.travelYaw=approach.yaw;car.speed=24;car._splineIdx=approach.idx;
        const {audio}=voxelResultsFixture,original=audio.playMarketExitCue;
        window.marketSoundCount=0;
        audio.playMarketExitCue=function(){marketSoundCount++;return original.call(this);};
        window.marketTest={samples,gates,line,shiftCenters:gates.map((g,i)=>marketShiftLane(i)?.center||0)};
      })()`);
      await wait(640);await shot('market-early-brake');

      const visual=await evaluate(`(()=>{
        const {scene,race,car}=voxelResultsFixture,{samples,gates}=marketTest;
        const group=scene.getObjectByName('Lantern market canopy'),brake=scene.getObjectByName('Market early brake board');
        const deck=scene.getObjectByName('Racing road deck').geometry.attributes.position;
        const arch=scene.getObjectByName('Racing checkpoint arch');
        const s=samples[gates[3].idx-7];
        car.pos.copy(s.pos);car.yaw=car.travelYaw=s.yaw;car.speed=0;car._splineIdx=s.idx;
        return {width:Math.hypot(deck.getX(1)-deck.getX(0),deck.getZ(1)-deck.getZ(0)),
          checkpointWidth:arch.scale.x*22,canopyPieces:group.children.length,brakeBoard:!!brake};
      })()`);
      if(Math.abs(visual.width-33)>.01||visual.checkpointWidth!==33||visual.canopyPieces>16||!visual.brakeBoard)throw Error('Road mesh, arch or canopy budget mismatch '+JSON.stringify(visual));
      await wait(800);await shot('market-lantern-canopy');
      await evaluate(`(()=>{
        const {car}=voxelResultsFixture,{samples,line}=marketTest,s=samples[line.first+3];
        car.pos.copy(s.pos);car.yaw=car.travelYaw=s.yaw;car.speed=27;car.steer=0;car.airVy=0;car._splineIdx=s.idx;
      })()`);
      const dial='document.getElementById("race-dial").dataset.sliding';
      const gap='Math.abs(Math.sin('+scope+'.car.yaw-'+scope+'.car.travelYaw))';
      const driveKey=(type,code,key,windowsVirtualKeyCode)=>call('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode});
      if(touch){
        const points=await evaluate(`['touch-joy','car-handbrake'].map((id,i)=>{
          const r=document.getElementById(id).getBoundingClientRect();
          return {x:r.x+r.width*(i?.5:.745),y:r.y+r.height/2,id:i};
        })`);
        await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[points[0]]});
        await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
      }else{
        await driveKey('keyDown','KeyD','d',68);
        await driveKey('keyDown','Space',' ',32);
      }
      let drift;
      try{
        await waitFor(dial+'==="true"&&'+gap+'>.11',30);
        drift=await evaluate(`(()=>{
          const {car,race}=voxelResultsFixture,label=document.getElementById('race-drift-state');
          const base=-car.steer*Math.min(1,Math.abs(car.speed)/22)*.065;
          return {slip:${gap},speed:car.speed,reduced:race.reducedMotion,extraRoll:car.body.rotation.z-base,
            coaching:label.hidden?'':label.textContent};
        })()`);
        if(!drift.coaching.includes('RELEASE TO GRIP')||drift.reduced!==reducedMarket||
          (reducedMarket?Math.abs(drift.extraRoll)>.003:Math.abs(drift.extraRoll)<.009))throw Error('Market drift cue or motion gate mismatch '+JSON.stringify(drift));
        await shot('market-drift');
      }finally{
        if(touch)await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        else await Promise.all([driveKey('keyUp','KeyD','d',68),driveKey('keyUp','Space',' ',32)]);
      }
      await waitFor(dial+'==="false"&&'+gap+'<.055',30);
      if(drift.speed<15||drift.slip>.7)throw Error('Drift bled too much speed or exceeded recovery limit '+JSON.stringify(drift));
      drift.recovered=true;drift.input=touch?'two touch pointers':'Space + D';

      const lines=await evaluate(`(()=>{
        const {car,race}=voxelResultsFixture,{samples,line}=marketTest;
        const proof={};
        for(const lane of ['outside','inside']){
          const pose=i=>samples[i].pos.clone().addScaledVector(samples[i].right,line.offset(i)[lane]);
          car.pos.copy(pose(line.first));car._splineIdx=line.first;car.airVy=0;car.speed=26;
          let length=0,worst=0;
          for(let i=line.first+1;i<=line.last;i++){
            const p=pose(i),x=car.pos.x,z=car.pos.z;
            car.yaw=car.travelYaw=samples[i].yaw;
            race.applyTrackPhysics(car,.06,p.x-x,p.z-z,false);
            length+=Math.hypot(car.pos.x-x,car.pos.z-z);
            worst=Math.max(worst,Math.hypot(car.pos.x-p.x,car.pos.z-p.z));
          }
          proof[lane]={length,worst,speed:car.speed};
        }
        race.resetToCheckpoint(car);
        return proof;
      })()`);
      if(lines.inside.worst>.05||lines.outside.worst>.05||lines.inside.speed!==26||lines.outside.speed!==26||
        lines.outside.length-lines.inside.length<15)throw Error('Market line failed road physics '+JSON.stringify(lines));
      const ghostKey=await evaluate(`(async()=>{
        const {ghostRecordKey}=await import('/js/race-pace.js'),{race,car}=voxelResultsFixture;
        return ghostRecordKey(race.track.id,car.spec.id);
      })()`);
      const runGates=(first,last,delay=0)=>evaluate(`(()=>{
        const {race,car}=voxelResultsFixture,{gates,shiftCenters}=marketTest;
        for(let j=${first};j<=${last};j++){
          const i=j%gates.length,g=gates[i],p=g.pos.clone().addScaledVector(g.right,shiftCenters[i]);
          car.speed=25;car.braking=false;car.airVy=0;car.yaw=car.travelYaw=g.yaw;car._splineIdx=g.idx;
          car.pos.copy(p).addScaledVector(g.tan,-2);race.update(.38+(i===3?${delay}:0),0,car,true);
          car.pos.copy(p).addScaledVector(g.tan,2);race.update(.38,0,car,true);
        }
        return gates.length;
      })()`);
      const final=await evaluate('marketTest.gates.length');
      await runGates(1,final);
      await waitFor(open('race-result-modal')+'&&'+best+'.textContent==="Set a Ghost"');
      if(await evaluate('localStorage.getItem('+JSON.stringify(ghostKey)+')')!==null)throw Error('Reset lap generated a ghost');
      await shot('market-set-ghost');
      const chooseGhost=async()=>{
        await evaluate(best+'.scrollIntoView({block:"center"})');
        await press('race-best-ghost');
        await waitFor('!'+open('race-result-modal')+'&&'+scope+'.race.active&&!'+scope+'.race.locked&&'+running);
      };
      await chooseGhost();await wait(250);
      const prevSound=await evaluate('window.marketSoundCount');
      await runGates(1,4);
      const exitCue=await evaluate(`(()=>{
        const copy=document.getElementById('race-shift-copy').textContent,
          status=document.getElementById('race-exit-status').textContent,
          banner=document.getElementById('prompt-banner').textContent;
        return {copy,status,duplicate:banner.includes('PIXEL SHIFT READY'),soundDelta:window.marketSoundCount-${prevSound}};
      })()`);
      if(exitCue.soundDelta!==1||exitCue.duplicate||!exitCue.copy.includes('Exit Dash')||
        exitCue.status!=='Pixel Dash ready at Lantern Exit')throw Error('Market exit cue mismatch '+JSON.stringify(exitCue));
      const shiftState='document.getElementById("race-shift").dataset.state';
      await waitFor(shiftState+'==="ready"');
      await evaluate(`(()=>{
        window.marketDidShift=false;
        const node=document.getElementById('race-shift');
        new MutationObserver((changes,watch)=>{
          if(node.dataset.state==='active'||changes.some(v=>v.oldValue==='active')){marketDidShift=true;watch.disconnect();}
        }).observe(node,{attributes:true,attributeFilter:['data-state'],attributeOldValue:true});
      })()`);
      await shot('market-shift-ready');
      // Screenshot encoding can take longer than coasting through the
      // ready threshold on a busy software renderer. Restore exit speed
      // before the actual keyboard/tap activation.
      await evaluate(`(()=>{
        const {car}=voxelResultsFixture,{gates,shiftCenters}=marketTest,g=gates[4];
        car.pos.copy(g.pos).addScaledVector(g.right,shiftCenters[4]).addScaledVector(g.tan,4);
        car._splineIdx=g.idx;car.speed=34;car.yaw=car.travelYaw=g.yaw;car.steer=car.airVy=0;car.braking=false;
      })()`);
      if(touch)await press('race-shift');
      else for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,code:'KeyF',key:'f',windowsVirtualKeyCode:70});
      await waitFor('window.marketDidShift===true');
      await runGates(5,final);
      await waitFor(open('race-result-modal')+'&&'+best+'.textContent==="Race My Best"');
      const saved=await evaluate('localStorage.getItem('+JSON.stringify(ghostKey)+')');
      if(!saved||JSON.parse(saved).length<10)throw Error('Clean lap did not save a ghost');
      await shot('market-race-my-best');
      await chooseGhost();await waitFor('Boolean('+ghostObject+'?.visible)');
      await runGates(1,final,JSON.parse(saved).at(-1)[0]+1);
      await waitFor(open('race-result-modal')+'&&'+coach+'.textContent.includes("Market hairpin cost +")');
      if(await evaluate('localStorage.getItem('+JSON.stringify(ghostKey)+')')!==saved)throw Error('Slower ghost replaced personal best');
      await shot('market-sector-coach');
      if(touch&&!await evaluate(`(()=>{const card=document.querySelector('#race-result-modal .br-modal-card'),head=card.querySelector('h2');const bounds=card.getBoundingClientRect(),title=head.getBoundingClientRect(),actions=[...card.querySelectorAll('button:not([hidden])')].map(b=>b.getBoundingClientRect());return title.top>=bounds.top&&actions.every(b=>b.bottom<=bounds.bottom+.25&&b.height>=41.9)})()`)){throw Error('Landscape race result title is clipped');}
      const pace=await evaluate(`(async()=>{
        const {paceKey}=await import('/js/race-pace.js'),{race,car}=voxelResultsFixture;
        return paceKey(race.track.id,car.spec.id,'Time Attack',0);
      })()`);
      const splits=await evaluate('localStorage.getItem('+JSON.stringify(pace)+')');
      if(!splits||JSON.parse(splits).length!==final)throw Error('Missing course-specific pace save');
      marketSaved={ghostKey,saved,pace,splits};
      marketProof={lines,visual,drift,exitCue,ghostFrames:JSON.parse(saved).length,resetDidNotSave:true,tapBest:true,coach:await evaluate(coach+'.textContent'),scriptedPositions:true};
    }
    await navigate();await wait(700);
    if(marketSaved){
      const {ghostKey,saved,pace,splits}=marketSaved;
      if(await evaluate('localStorage.getItem('+JSON.stringify(ghostKey)+')')!==saved||
        await evaluate('localStorage.getItem('+JSON.stringify(pace)+')')!==splits)throw Error('Market records lost after reload');
      marketProof.reload=true;
    }
    await press('btn-start');
    await waitFor(open('br-map-modal'));
    const edgeMap=!remote?process.env.VOXEL_BR_EDGE_FIXTURE:null;
    const tankMap=!remote?process.env.VOXEL_BR_TANK_MAP:null;
    const spawnMap=!remote?process.env.VOXEL_BR_SPAWN_FIXTURE:null;
    await press('br-map-'+(spawnMap||edgeMap||tankMap||'oldvale'));
    await waitFor('document.body.classList.contains("br-in-plane")');
    if(robot){
      const wearer=await evaluate('voxelRobotFixture()');
      if(!wearer.cyber||wearer.panels!==15||wearer.original!==0||!wearer.sleeves)throw Error('BR selected the wrong character '+JSON.stringify(wearer));
    }
    await wait(500);await shot('flyover');
    let eject=null;
    if(ejectFixture){
      if(ejectFixture==='after')await waitFor('voxelRobotFixture().dryDrop',220);
      await evaluate('startVoxelEjectTrace()');
      await press('br-eject-btn');
      await waitFor('voxelEjectFrames.some(f=>f.phase==="skydive")');
      await wait(520);
      eject=await evaluate(`(()=>{
        const i=voxelEjectFrames.findIndex(f=>f.phase==='skydive');
        const prev=voxelEjectFrames[i-1],next=voxelEjectFrames[i];
        const move=(a,b)=>Math.hypot(...a.position.map((x,j)=>x-b.position[j]));
        return {firstStep:move(prev,next),maxInitialStep:Math.max(...voxelEjectFrames.slice(i,i+8).map((f,j)=>move(voxelEjectFrames[i+j-1],f))),
          firstChute:next.chute,chuteBeforeSecondAction:voxelEjectFrames.slice(i).some(f=>f.chute),
          firstAvatar:next.avatar,initialRenderCount:voxelEjectFrames.length-i};
      })()`);
      console.log('Eject transition '+JSON.stringify(eject));
      await shot('skydiving');
      if(ejectFixture==='after'&&(eject.firstStep>7||eject.maxInitialStep>10||eject.chuteBeforeSecondAction||!eject.firstAvatar)){
        throw Error('Unsafe drop handoff '+JSON.stringify(eject));
      }
      if(!await evaluate('voxelEjectFrames.at(-1).chute'))await press('br-eject-btn');
      await waitFor('voxelEjectFrames.some(f=>f.phase==="skydive"&&f.chute)');
      await shot('parachute');
    }else await press('br-quickdrop-btn');
    await waitFor('!document.body.classList.contains("br-in-plane")');
    await wait(900);await shot('landing');
    const edge=edgeMap?await verifyBrEdge({call,evaluate,wait,waitFor,shot,touch,map:edgeMap}):null;
    let tankPin=null;
    if(tankMap){
      await waitFor('Boolean(voxelTankMapCheck().tank)');
      await press('wuwa-wrap');
      await waitFor(open('tactical-map-modal'));
      await waitFor('!document.getElementById("tactical-pin-tank").hidden');
      if(!await evaluate('(()=>{const r=document.getElementById("tactical-pin-tank").getBoundingClientRect(),s=document.getElementById("tactical-map-cvs").getBoundingClientRect();return r.height>=43.9&&r.left>=0&&r.right<=innerWidth&&s.top>=0&&s.bottom<=innerHeight})()'))throw Error('Tank map controls or canvas clipped');
      await press('tactical-pin-tank');
      const pin=await evaluate('voxelTankMapCheck()');
      if(!pin.waypoint||pin.waypoint.x!==pin.tank[0]||pin.waypoint.z!==pin.tank[2])throw Error('Tank pin misses the actual vehicle '+JSON.stringify(pin));
      await shot('tank-map');
      await press('tactical-clear-pin');
      await waitFor('voxelTankMapCheck().waypoint===null');
      await press('tactical-map-close');
      await waitFor('!('+open('tactical-map-modal')+')');
      tankPin={map:tankMap,position:pin.waypoint,cleared:true};
    }
    const spawnStorm=spawnMap?await verifyBrSpawnStorm({call,evaluate,waitFor,shot,press,touch,map:spawnMap}):null;
    if(robot){
      async function toggleCamera(){
        for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,code:'KeyV',key:'v',windowsVirtualKeyCode:86});
      }
      await waitFor('voxelRobotFixture().phase==="combat"',380);
      if(!await evaluate('voxelRobotFixture().viewmodel'))await toggleCamera();
      await waitFor('voxelRobotFixture().viewmodel&&voxelRobotFixture().sleeves');
      await shot('cyber-robot-first-person');
      await toggleCamera();
      await waitFor('voxelRobotFixture().avatar&&!voxelRobotFixture().viewmodel');
      await shot('cyber-robot-third-person');
      const wearer=await evaluate('voxelRobotFixture()');
      if(!touch){
        const before=await evaluate('voxelRobotFixture()');
        await call('Input.dispatchKeyEvent',{type:'keyDown',code:'KeyW',key:'w',windowsVirtualKeyCode:87});
        try{
          await waitFor('voxelRobotFixture().step>'+JSON.stringify(before.step+.2));
          const moved=await evaluate('voxelRobotFixture()');
          if(moved.leg.every((v,i)=>Math.abs(v-before.leg[i])<.0001))throw Error('Robot gait leg did not animate while walking');
        }finally{await call('Input.dispatchKeyEvent',{type:'keyUp',code:'KeyW',key:'w',windowsVirtualKeyCode:87});}
      }
      if(wearer.panels!==15||wearer.original!==0||wearer.size[1]<1.48||wearer.size[1]>2.05){
        throw Error('Unexpected rendered robot '+JSON.stringify(wearer));
      }
    }
    await press('btn-quick-pause');await waitFor(open('quick-pause-modal'));
    if(wallet){
      await press('qp-wallet');await waitFor(walletOpen+'&&'+walletTotal+'==='+JSON.stringify(expectedCredits+' CR'));
      await walletAction('career-close','!'+walletOpen+'&&'+open('quick-pause-modal'));
      if(await evaluate('JSON.parse(localStorage.getItem("ve_challenges_v1")).career.walletStyles.plane')!=='survey')throw Error('Equipped plane style not saved');
    }
    await wait(300);await press('qp-resume');await wait(400);
    if(fixture){
      await waitFor('voxelResultsFixture.br.phase==="combat"');
      await evaluate('voxelResultsFixture.br.hurtPlayer(10000,false,NaN,NaN,"Test fixture"); true');
      await waitFor(open('br-result-modal'));await shot('br-result');
      await press('br-play-again');await waitFor('document.body.classList.contains("br-in-plane")');
    }

    result={folder,remote,migration,career:true,racePause:true,quickDrop:true,syntheticShiftGatePositions:shiftFixture,syntheticResultsAndRematch:fixture,wallet,walletTrailInRace:wallet&&shiftFixture,robot,eject,market:marketProof,edge,tankPin,spawnStorm};
    }
  }else if(route==='neighborhood'){
    const folder=mkdtempSync(join(tmpdir(),'ve-neighborhood-'));
    const dom=id=>'document.getElementById('+JSON.stringify(id)+')';
    const shot=async name=>{
      const capture=await call('Page.captureScreenshot',{format:'png'});
      writeFileSync(join(folder,name+'.png'),Buffer.from(capture.data,'base64'));
    };
    const click=async id=>{
      const pt=await evaluate('(()=>{const r='+dom(id)+'.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
      if(touch){
        await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
        await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }else{
        for(const type of ['mousePressed','mouseReleased'])await call('Input.dispatchMouseEvent',{type,button:'left',clickCount:1,...pt});
      }
    };
    const until=async(expression,ms=30000)=>{
      const deadline=Date.now()+ms;
      while(Date.now()<deadline){
        if(errors.length)throw Error(errors.join('\n'));
        if(await evaluate(expression))return;
        await wait(130);
      }
      await shot('failure');const state=await evaluate('window.neighborhoodDebug?.()');throw Error(folder+' failed '+expression+' '+await evaluate(dom('neighborhood-objective')+'.textContent')+' '+JSON.stringify(state));
    };
    const target=dom('neighborhood-objective')+'.textContent', time=dom('neighborhood-time')+'.textContent';
    const near='!'+dom('neighborhood-action')+'.hidden';
    const heading=dom('neighborhood-title')+'.textContent';
    const ended=dom('neighborhood-result')+'.open';
    const matches=label=>target+'.startsWith('+JSON.stringify(label+' · ')+')';
    const walk=async(axis,label)=>{
      const directions={north:['KeyW','w',0,-1],east:['KeyD','d',1,0],south:['KeyS','s',0,1],west:['KeyA','a',-1,0]};
      const [code,key,dx,dy]=directions[axis];
      const keyFrame=type=>call('Input.dispatchKeyEvent',{type,code,key,windowsVirtualKeyCode:key.toUpperCase().charCodeAt(0)});
      if(touch){
        const p=await evaluate('(()=>{const r='+dom('touch-joy')+'.getBoundingClientRect();return {x:r.x+r.width/2+'+dx+'*r.width*.20,y:r.y+r.height/2+'+dy+'*r.width*.20}})()');
        await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[p]});
      }else await keyFrame('keyDown');
      try{
        const arrived=matches(label)+'&&'+target+'.match(/ · [0-2] m$/)!==null';
        // Observe the displayed distance as it changes instead of missing a
        // narrow arrival window while the browser renders on a busy host.
        const windowCheck='new Promise(resolve=>{const node='+dom('neighborhood-objective')+';const done=value=>{clearTimeout(tm);watch.disconnect();resolve(value)};const check=()=>{if('+arrived+')done(true)};const watch=new MutationObserver(check);const tm=setTimeout(()=>done(false),24000);watch.observe(node,{childList:true,characterData:true,subtree:true});check()})';
        if(!await evaluate(windowCheck)&&!await evaluate(windowCheck)){
          const debug=await evaluate('window.neighborhoodDebug?.()');
          await shot('failure');throw Error(folder+' could not reach '+label+' '+await evaluate(target)+' '+JSON.stringify(debug));
        }
      }finally{
        if(touch)await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
        else await keyFrame('keyUp');
      }
      await until(near);
      await wait(150);
      await click('neighborhood-action');
      console.log('Reached '+label);
    };
    const selected=process.env.VOXEL_NEIGHBORHOOD_ROUTE||'downtown';
    const workOrder=process.env.VOXEL_COURIER_JOB||'classic';
    if(!['classic','fragile','express','multidrop'].includes(workOrder))throw Error('Unknown Courier test job');
    if(workOrder==='multidrop'&&selected!=='downtown')throw Error('Multi-drop test uses the reverse Downtown course');
    const legs={
      downtown:{courier:[['east','Station Locker'],['south','Market Cart'],['west','Workshop Drop']],hunt:[['south','Clock Shelter'],['east','Glasshouse'],['north','Weather Tower']]},
      avenue:{courier:[['east','East Signal Locker'],['south','Avenue Parcel Cart'],['west','Fabric Row Workshop']],hunt:[['south','Brick Clock Shelter'],['east','Market Glasshouse'],['east','East Avenue Lookout']]},
      northlink:{courier:[['north','Boulevard Locker'],['east','North Link Cart'],['south','Station Workshop']],hunt:[['north','North Clock Shelter'],['east','Boulevard Glasshouse'],['east','North Link Weather Tower']]},
    }[selected];
    if(!legs)throw Error('Unknown neighborhood test route');
    const profile={};
    async function start(id,title){
      await click(id);
      const picker=dom('neighborhood-routes');
      await until(picker+'.open');
      const marked=await evaluate('document.querySelectorAll(".route-today").length');
      if(marked!==1)throw Error('Expected one daily route');
      if(await evaluate(picker+'.querySelectorAll("#neighborhood-route-list button").length')!==3)throw Error('Missing route choices');
      if(title==='Courier Run'){
        const radio='courier-job-'+workOrder;
        await click('courier-job-option-'+workOrder);
        if(!await evaluate(dom(radio)+'.checked')){await shot('job-picker-failed');throw Error('Courier job picker did not select '+workOrder);}
        if(touch){
          const board=await evaluate(`(()=>{
            const dialog=document.getElementById('neighborhood-routes'),r=dialog.getBoundingClientRect();
            const c=[...dialog.querySelectorAll('#neighborhood-route-list button')].map(b=>b.getBoundingClientRect());
            const j=[...dialog.querySelectorAll('#courier-job-list label')].map(b=>b.getBoundingClientRect());
            return {fits:dialog.scrollHeight-dialog.clientHeight<=1&&[...c,...j].every(b=>b.bottom<=r.bottom&&b.top>=r.top),
              targets:Math.min(...[...c,...j].map(b=>b.height)),oneRow:c.every(b=>Math.abs(b.top-c[0].top)<1)};
          })()`);
          await shot('courier-compact-route-board');
          if(!board.fits||!board.oneRow||board.targets<44)throw Error('Compact route board overflows '+JSON.stringify(board));
        }
      }else if(!await evaluate(dom('courier-work-orders')+'.hidden'))throw Error('Courier work orders leaked into Hunt');
      await evaluate(dom('neighborhood-route-'+selected)+'.scrollIntoView({block:"nearest"})');
      const before=await evaluate('performance.now()');
      await click('neighborhood-route-'+selected);
      await until(heading+'==='+JSON.stringify(title)+'&&!'+dom('neighborhood-hud')+'.hidden',65000);
      profile[title]={firstPlayableMs:Math.round(await evaluate('performance.now()')-before)};
      await shot(id);
    }
    const startProfile=()=>evaluate('(()=>{const samples=[];let running=true,last;const frame=t=>{if(!running)return;if(last!=null)samples.push(t-last);last=t;requestAnimationFrame(frame)};requestAnimationFrame(frame);window.neighborhoodProfile=()=>{running=false;samples.sort((a,b)=>a-b);return {frames:samples.length,p50Ms:Math.round(samples[Math.floor(samples.length*.50)]||0),p95Ms:Math.round(samples[Math.floor(samples.length*.95)]||0)}};return true})()');
    const stopProfile=()=>evaluate('window.neighborhoodProfile()');
    await shot('menu');
    await start('btn-start-courier','Courier Run');
    await until(time+'==="Practice"');
    await walk('north','City Dispatch');
    await until((workOrder==='multidrop'?'true':matches(legs.courier[0][1]))+'&&'+dom('neighborhood-action')+'.textContent==="Start timer"');
    await wait(800);
    if(await evaluate(time)!=='Practice')throw Error('Timer started during induction');
    await click('neighborhood-action');
    await until(time+'!=="Practice"');
    if(workOrder==='express'){
      const parts=(await evaluate(time)).split(':').map(Number);
      if(parts[0]*60+parts[1]>=50)throw Error('Express did not receive the shorter clock');
    }
    const cargo=dom('neighborhood-cargo-meter')+'.value';
    if(workOrder==='fragile')await until('!'+dom('neighborhood-cargo')+'.hidden&&'+cargo+'===100');
    await click('btn-quick-pause');
    await until(dom('quick-pause-modal')+'.classList.contains("open")');
    const pauseTime=await evaluate(time);await wait(1400);
    if(pauseTime!==await evaluate(time))throw Error('Courier clock advanced while paused');
    await click('qp-resume');
    await until(time+'!=='+JSON.stringify(pauseTime));
    await startProfile();
    for(const [axis,label] of (workOrder==='multidrop'?[['south','Workshop Drop'],['east','Market Cart'],['north','Station Locker']]:legs.courier))await walk(axis,label);
    profile['Courier Run'].frames=await stopProfile();
    await until(ended);
    const courier=await evaluate(dom('neighborhood-result-title')+'.textContent');
    if(!courier.endsWith('delivery'))throw Error('Courier failed '+courier);
    await shot('courier-completed');
    if(!await evaluate(dom('neighborhood-hud')+'.hidden'))throw Error('Courier HUD still visible under results');
    const suffix=selected==='downtown'?'':'_'+selected;
    const scoreKey='ve_neighborhood_courier'+suffix+(workOrder==='classic'?'':'_'+workOrder);
    const score=await evaluate('Number(localStorage.getItem('+JSON.stringify(scoreKey)+'))');
    if(!(score>0)||workOrder==='fragile'&&score!==100)throw Error('Missing or incorrect Courier record '+score);
    if(workOrder!=='classic'&&await evaluate('localStorage.getItem('+JSON.stringify('ve_neighborhood_courier'+suffix)+')')!==null)throw Error('Optional job overwrote the Classic record');
    await click('neighborhood-retry');
    await until('!'+ended+'&&'+matches('City Dispatch')+'&&'+time+'!=="Practice"');
    if(workOrder!=='classic'){
      const routeLabel=await evaluate(dom('neighborhood-route-label')+'.textContent');
      const jobLabel={fragile:'Fragile',express:'Express',multidrop:'Multi-drop'}[workOrder];
      if(!routeLabel.endsWith(' · '+jobLabel))throw Error('Retry chose a different Courier job');
    }
    await click('btn-quick-pause');
    await click('qp-menu');
    await navigate();
    await start('btn-start-hunt','Landmark Hunt');
    await startProfile();
    async function clearGlasshouse(){
      // Touch can approach the time-free landmark on either side. Move back
      // onto the open street before holding east instead of pressing into
      // the glasshouse/streetscape. The debug hook only reads position.
      if(!touch||selected!=='avenue'||!await evaluate('typeof window.neighborhoodDebug==="function"'))return;
      const before=await evaluate('window.neighborhoodDebug().z');
      if(Math.abs(before-39.55)<.25)return;
      const dy=Math.sign(39.55-before);
      const point=await evaluate('(()=>{const r='+dom('touch-joy')+'.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2+'+dy+'*r.width*.20}})()');
      await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
      try{await until('window.neighborhoodDebug().z'+(dy>0?'>=':'<=')+'39.55',16000);}
      finally{await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    }
    for(const [axis,label] of legs.hunt){
      if(label==='East Avenue Lookout')await clearGlasshouse();
      await walk(axis,label);
    }
    profile['Landmark Hunt'].frames=await stopProfile();
    await until(ended);
    const hunt=await evaluate(dom('neighborhood-result-title')+'.textContent');
    if(hunt!=='Stamp card complete')throw Error('Landmark Hunt failed '+hunt);
    await shot('hunt-completed');
    if(!await evaluate(dom('neighborhood-hud')+'.hidden'))throw Error('Hunt HUD still visible under results');
    const saved=await evaluate('Number(localStorage.getItem('+JSON.stringify(scoreKey)+'))>0&&localStorage.getItem('+JSON.stringify('ve_neighborhood_hunt'+suffix)+')==="3"');
    if(!saved)throw Error('Local best not saved');
    result={folder,course:selected,workOrder,courier,courierScore:score,hunt,learnedBeforeTimer:true,pausedTimer:true,retry:true,records:true,profile,physicalPhone:false};
  }else if(route==='trials'){
    result={maps:await evaluate('arenaFixture()')};
    for(const id of ['tower','plane','car','train']){
      result[id]={};
      for(const kind of ['practice','daily','endless']){
        result[id][kind]=await evaluate('trialFixture("'+id+'","'+kind+'")');
        if(errors.length)throw Error(errors.join('\n'));
      }
    }
  }else if(route==='realms'){
    const probe=(name,arg)=>evaluate('veProbe('+JSON.stringify('gate'+name)+','+JSON.stringify(arg)+')');
    const ready=async()=>{
      for(let i=0;i<240;i++){
        await wait(200);if(errors.length)throw Error(errors.join('\n'));
        if(await probe('Ready'))return;
      }
      throw Error('Gate timeout');
    };
    await probe('Start');await ready();
    for(const name of ['ember','aether','hollow','ocean','void']){
      await probe('Enter',name);await ready();await probe('Visit',name);
      if(name==='ember'){await navigate();await probe('Start');await ready();}
      const anchor=await probe('Exit');await ready();
      result={attuned:await probe('Check',anchor)};
      console.log(name,'returned');
    }
  }else if(route==='village'){
    await evaluate('veProbe("market")');
    await navigate();
    result=await evaluate('veProbe("revisit")');
  }else if(route==='large'){
    result=await evaluate('veProbe(\"large\")');
  }else if(route==='smoke'){
    const check=async expression=>{
      for(let i=0;i<200;i++){
        await wait(150);
        if(errors.length)throw Error(errors.join('\n'));
        if(await evaluate(expression))return;
      }
      throw Error('Timed out waiting for '+expression);
    };
    const stages={rigChecks:await evaluate('veProbe("rigs")'),graphics:await evaluate('veProbe("graphics")')};
    for(const id of ['train','tower','plane','car']){
      await evaluate('document.getElementById("play-'+id+'").click()');
      if(id==='car'||id==='plane'){
        await check('document.querySelector("#garage-modal.open")!==null && !document.getElementById("gar-select-btn").disabled');
        await evaluate('document.getElementById("gar-select-btn").click()');
      }
      await check('document.querySelector("#ch-dialog[open]")?.innerText.toLowerCase().includes("start mission")');
      if(id==='tower'){
        await evaluate('document.querySelector("#ch-dialog button:nth-child(2)").click()');
        await check('document.querySelector("#ch-dialog[open]")?.innerText.toLowerCase().includes("frozen reactor") && document.querySelector("#ch-dialog[open]").innerText.toLowerCase().includes("switch to citadel")');
      }
      stages[id]=await evaluate('document.querySelector("#ch-dialog h2").textContent');
      await evaluate('document.querySelector("#ch-dialog button").click()');
      if(id==='train')stages.clearedTrainHP=await evaluate('verifyCarriageClear()');
      if(id==='car')stages.protectedImpactDamage=await evaluate('verifyRedImpact()');
      await wait(700);
      await evaluate('verifyBoundary()');
      await evaluate('document.querySelector("#ch-dialog button:last-child").click()');
      await evaluate('document.getElementById("play-'+id+'").click()');
      await check('document.querySelector("#ch-dialog[open]")?.innerText.toLowerCase().includes("continue stage")');
      await evaluate('document.querySelector("#ch-dialog button").click()');
      await check('document.querySelector("#ch-dialog[open]")?.innerText.toLowerCase().includes("start mission")');
      stages[id+'Resume']=await evaluate('verifyResume()');
      if(!stages[id+'Resume'])throw Error('Resume failed '+id);
      await evaluate('document.querySelector("#ch-dialog button").click()');
      await evaluate('document.querySelector("#ch-pause").click()');
      await check('document.querySelector("#ch-dialog[open]")?.dataset.state==="pause"');
      await evaluate('document.querySelector("#ch-dialog button:last-child").click()');
    }
    stages.profile=await evaluate(`(()=>{
      document.getElementById('ch-workshop').click();
      Array.from(document.querySelectorAll('#ch-dialog button')).find(b=>b.textContent==='Player profile').click();
      const sheet=document.querySelector('#player-profile');
      const count=Array.from(sheet.querySelectorAll('li')).filter(li=>li.textContent.includes('Earned')).length;
      sheet.close();return count;
    })()`);
    if(stages.profile<4)throw Error('Missing profile milestones');
    await check('document.querySelector("#ch-dialog[open]")!==null');
    await evaluate('document.querySelector("#ch-dialog button:last-child").click()');
    await evaluate('document.getElementById("btn-start").click()');
    await check('window.voxelMetrics.firstPlayableMs>0');
    stages.creative=true;
    stages.map=await evaluate('veProbe("map")');
    stages.photo=await evaluate('veProbe("photo")');
    stages.keyboard=await evaluate('veProbe("keyboard")');
    stages.builder=await evaluate('veProbe("build")');
    await call('Page.navigate',{url:base+'/?world=survival&launch=survival'});
    await check('location.search.includes("survival")&&window.voxelMetrics?.firstPlayableMs>0');
    stages.survival=true;
    stages.ruralMap=await evaluate('veProbe("map")');
    stages.events=await evaluate('veProbe("events")');
    stages.fixedPhoto=await evaluate('veProbe("photo")');
    stages.bindingReload=await evaluate('veProbe("keyboard")');
    await call('Page.navigate',{url:base+'/'});
    await check('location.search===""&&typeof veProbe==="function"');
    await evaluate('veProbe("slots")');
    await evaluate('document.getElementById("slot-play").click()');
    await check('location.search.includes("slot=")&&window.voxelMetrics?.firstPlayableMs>0');
    stages.slots=await evaluate('veProbe("flat")');
    await call('Page.navigate',{url:base+'/'});
    await check('location.search===""&&typeof veProbe==="function"');
    await evaluate('veProbe("custom")');
    await evaluate('document.getElementById("slot-play").click()');
    await check('location.search.includes("slot=")&&window.voxelMetrics?.firstPlayableMs>0');
    stages.custom=await evaluate('veProbe("town")');
    result={stages};
  }else if(route==='save'){
    await evaluate('veProbe("write")');
    await navigate();
    result=await evaluate('veProbe("read")');
    if(result.hp!==37||!result.muted||result.afterMute)throw Error(JSON.stringify(result));
    await evaluate('veProbe("death")');
    await navigate();
    await evaluate('veProbe("recover")');
    await navigate();
    result.packRecovered=await evaluate('veProbe("checkPack")');
    await evaluate('veProbe("difficulty")');
    await call('Page.navigate',{url:base+'/?world=survival&launch=survival'});
    for(let i=0;i<150;i++){
      await wait(200);
      if(errors.length)throw Error(errors.join('\n'));
      if(await evaluate('Boolean(document.querySelector("#spectator[open]"))')){result.spectator=true;break;}
    }
    if(!result.spectator)throw Error('Missing spectator on reload');
  }else{
    await evaluate('veProbe('+JSON.stringify(route)+','+Number(seconds)+','+Number(warm)+')');
    const until=Date.now()+1000*(Number(seconds)+Number(warm)+60);
    while(!result&&Date.now()<until){
      await wait(500);
      if(errors.length)throw Error(errors.join('\n'));
      result=await evaluate('window.veResult');
    }
    if(!result||result.error)throw Error(result?.error||'route timed out');
  }
  if(errors.length)throw Error(errors.join('\n'));
  const report={build,route,device,view,remote,verifiedCopy:!!copy,...result};
  if(['car','plane'].includes(route)){
    const reportPath=join(tmpdir(),'voxel-'+build.slice(0,8)+'-'+(remote?'live':copy?'preview':'local')+'-'+route+'-'+device+'-'+Date.now()+'.json');
    writeFileSync(reportPath,JSON.stringify(report,null,2));
    const {gpu,seconds,fps,onePercentLow,p95,p99,over50,missingUnder,missingAhead,startZ,endZ}=result;
    console.log({reportPath,gpu,seconds,fps,onePercentLow,p95,p99,over50,missingUnder,missingAhead,startZ,endZ});
  }else console.log(JSON.stringify(report,null,2));
  await call('Browser.close').catch(()=>{});
}finally{
  socket?.close();
  server.close();server.closeAllConnections();
  if(chrome.exitCode===null)chrome.kill();
  await exited;
  if(profile.startsWith(join(tmpdir(),'ve-bench-')))rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200});
}
