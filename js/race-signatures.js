import {cleanShiftCrossing,SHIFT_MAX} from './track-rewards.js';

function perk(name,detail,seconds,effect){
  return Object.freeze({name,detail,seconds,effect:Object.freeze(effect)});
}
function personality(name,detail,tune,ability){
  return Object.freeze({name,detail,tune:Object.freeze(tune),ability});
}
function signature(gate,ability){return Object.freeze({gate,...ability});}

// These are lateral choices in the Signature league, not upgrades to the
// ranked fleet. Keep the real vehicle object and any Classic/BR stats intact.
const fuel={nitroCap:1.3,nitroBoost:70,nitroBurn:.23};
export const SIGNATURE_CARS=Object.freeze({
  ferrari458:personality('Apex 458','Agile all-rounder',
    {topSpeed:61,accel:30.5,steerRate:2.67,...fuel},perk('Apex Catch','Briefly adds corner grip',1.12,{grip:1.19})),
  porsche911:personality('Trail 911','Tightest steering, lower top speed',
    {topSpeed:60.8,accel:29.8,steerRate:2.76,...fuel},perk('Trail Brace','Stronger braking into a turn',1.10,{brake:1.16,turn:1.04})),
  mclaren:personality('Spring P1','Quick acceleration, softer turns',
    {topSpeed:62,accel:31,steerRate:2.56,...fuel},perk('Coast Spring','Carries momentum through a lift',1.12,{coast:.84,accel:4})),
  aventador:personality('Torque Aventador','Strong straight-line pace, widest turns',
    {topSpeed:63.4,accel:30.5,steerRate:2.50,...fuel},perk('Torque Punch','Short, capped acceleration burst',.95,{accel:10,top:1.035})),
  conceptx:personality('Vector Concept X','Highest top speed, slower launch',
    {topSpeed:63.8,accel:28.8,steerRate:2.64,...fuel},perk('Vector Trim','Small steering corrections at speed',1.04,{turn:1.095,highGrip:.12}))
});
const standard=SIGNATURE_CARS.ferrari458;

export const TRACK_SIGNATURES=Object.freeze({
  apex_gp:signature(5,perk('Canyon Grip','Extra grip for the sweeping turn',1.18,{grip:1.24})),
  neon_tokyo:signature(7,perk('Downhill Pulse','Short kick once the road drops away',1.18,{downhill:8,top:1.03})),
  harbor_drift:signature(5,perk('Silt Release','Holds speed during a controlled slide',1.24,{slideDrag:.77})),
  skyline_hyper:signature(7,perk('Summit Reserve','Recharges a little nitro',1.20,{reserve:.32})),
  ridge:signature(8,perk('Switchback Bite','A short window of stronger braking',1.15,{brake:1.25,grip:1.06})),
  aurora:signature(4,perk('Polar Vector','Keeps the car settled at high speed',1.12,{highGrip:.22,turn:1.035})),
  lantern_market:signature(4,perk('Lantern Exit','Puts a clean hairpin exit to work',.96,{accel:11,top:1.04})),
  caldera_coast:signature(17,perk('Thermal Draft','A short push after the tunnel exit',1.10,{grip:1.10,accel:7,top:1.025}))
});

export function carSignature(id){return Object.hasOwn(SIGNATURE_CARS,id)?SIGNATURE_CARS[id]:standard;}
export function signatureDriveSpec(spec){return {...spec,...carSignature(spec?.id).tune};}
export function createSignatureState(trackId,carId){
  const course=Object.hasOwn(TRACK_SIGNATURES,trackId)?TRACK_SIGNATURES[trackId]:null;
  if(!course)return null;
  return {course,car:carSignature(carId).ability,charge:0,uses:0,remaining:0,recover:0,
    active:null,trackReady:false,spentTrack:false};
}

export function earnSignature(state,gate,from,to,fraction,car){
  if(!cleanShiftCrossing(gate.shiftLane,from,to,gate,fraction,car))return null;
  const charged=state.charge<SHIFT_MAX;
  if(charged)state.charge++;
  if(gate.signatureLane&&!state.spentTrack){
    state.trackReady=state.spentTrack=true;
    return 'course';
  }
  return charged?'charge':null;
}
export function signatureAvailable(state,car,blocked=false){
  return !blocked&&state.charge>=SHIFT_MAX&&state.remaining<=0&&state.recover<=0&&
    !!car&&car.speed>=14&&!car.braking&&!car.airVy&&!car.boosting;
}
export function fireSignature(state,car,blocked=false){
  if(!signatureAvailable(state,car,blocked))return null;
  state.active=state.trackReady?state.course:state.car;
  state.trackReady=false;
  state.charge=0;
  state.remaining=state.active.seconds;
  state.recover=state.remaining+.55;
  state.uses++;
  return state.active;
}
export function tickSignature(state,dt,wrongWay=false){
  if(!Number.isFinite(dt)||dt<=0)return;
  state.recover=Math.max(0,state.recover-dt);
  state.remaining=wrongWay?0:Math.max(0,state.remaining-dt);
  if(!state.remaining)state.active=null;
}

export function beginSignatureLap(state){
  state.trackReady=false;
  state.spentTrack=false;
}
export function resetSignature(state){
  state.charge=0;
  state.remaining=state.recover=0;
  state.active=null;
  state.trackReady=false;
}
