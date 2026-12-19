import {formats,cupRound} from './race-events.js';
import {supportsSignatureRacing} from './race-pace.js';
import {carSignature,TRACK_SIGNATURES} from './race-signatures.js';
import {raceCourseSupportsFormat} from './cinder-racing.js';
import {COURSE_HAZARD_CUP_KEY} from './race-course-hazards.js';
import {OBSTACLE_FORMAT} from './race-obstacles.js';
// Fit the actual X/Z gate positions into a common, north-up preview.
function courseOutline(points){
  const ns='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(ns,'svg');
  svg.setAttribute('viewBox','0 0 74 48');
  svg.setAttribute('aria-hidden','true');
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  const x0=Math.min(...xs),z0=Math.min(...zs);
  const w=Math.max(...xs)-x0,h=Math.max(...zs)-z0;
  const scale=Math.min(64/(w||1),38/(h||1));
  const route=points.map(([x,z])=>[37+(x-x0-w/2)*scale,24+(z-z0-h/2)*scale]);
  const loop=document.createElementNS(ns,'polygon');
  loop.setAttribute('points',route.map(pair=>pair.join(',')).join(' '));
  const start=document.createElementNS(ns,'circle');
  start.setAttribute('cx',route[0][0]);
  start.setAttribute('cy',route[0][1]);
  start.setAttribute('r',4);
  svg.append(loop,start);
  return svg;
}
export function racePicker(tracks,cars,active,launch,previousRules='classic',{canSelect=()=>true}={}){
  const $=id=>document.getElementById(id);
  const modal=$('race-select-modal'),list=$('race-track-list'),mode=$('race-format'),car=$('race-car');
  const allowed=i=>Number.isInteger(i)&&Boolean(cars[i])&&canSelect(cars[i],i);
  const validSelection=()=>car.value!==''&&allowed(Number(car.value));
  car.replaceChildren(...cars.map((spec,i)=>{
    const available=allowed(i),option=new Option(spec.name+(available?'':' · Garage unlock required'),String(i));
    option.disabled=!available;return option;
  }));
  const initial=allowed(active)?active:cars.findIndex((_,i)=>allowed(i));
  car.value=initial<0?'':String(initial);
  if(!mode.length)for(const name of Object.keys(formats))mode.add(new Option(name,name));
  let ruleset=$('race-ruleset'),rulesLabel=ruleset?.parentElement;
  if(!ruleset){
    rulesLabel=document.createElement('label');rulesLabel.append('Rules');
    ruleset=document.createElement('select');ruleset.id='race-ruleset';
    ruleset.append(new Option('Classic','classic'),new Option('Signature','signature'));
    rulesLabel.append(ruleset);mode.closest('.race-options').append(rulesLabel);
  }
  ruleset.value=previousRules==='signature'?'signature':'classic';
  const selectedRules=()=>supportsSignatureRacing(mode.value)&&ruleset.value==='signature'?'signature':'classic';
  let busy=false;
  function refresh(){
    const format=mode.value;
    let cup=0;
    try{cup=cupRound(JSON.parse(localStorage.getItem(COURSE_HAZARD_CUP_KEY)));}catch{}
    const rules=selectedRules(),sig=rules==='signature';
    rulesLabel.style.display=supportsSignatureRacing(format)?'':'none';
    const profile=carSignature(cars[Number(car.value)]?.id);
    $('race-rules').textContent=sig
      ? profile.detail+'. '+profile.ability.name+': '+profile.ability.detail+'. Charge at clean gates. The diamond gate loads the course ability.'
      : (format==='Championship'?'Round '+(cup+1)+' / 4 · ':'')+formats[format]+' Cross one amber lane to charge Pixel Blink, then jump forward on clear pavement. Hold brake and steer to drift.';
    if(format!==OBSTACLE_FORMAT)$('race-rules').textContent+=' Follow the orange arrows around course obstacles.';
    list.replaceChildren();
    tracks.forEach((track,index)=>{
      if(!raceCourseSupportsFormat(track,format)||format==='Touge'&&track.id!=='ridge'||format==='Hyperloop'&&track.id!=='aurora'||format==='Championship'&&index!==cup)return;
      const btn=document.createElement('button');
      btn.className='race-track-btn';btn.id='track-'+track.id;btn.disabled=!validSelection();
      const title=document.createElement('strong'),sub=document.createElement('small');
      title.textContent=String(index+1).padStart(2,'0')+'  /  '+track.name;
      const specialty=sig?TRACK_SIGNATURES[track.id]:null;
      sub.textContent=specialty?specialty.name+' · '+specialty.detail:track.desc;
      btn.append(title,sub);
      if(specialty){
        btn.dataset.coursePerk='true';
        btn.setAttribute('aria-label',title.textContent+'. Track perk: '+sub.textContent);
        const perk=document.createElement('span');
        perk.className='race-track-perk';
        perk.setAttribute('aria-hidden','true');
        perk.textContent='Perk: '+specialty.name;
        btn.append(perk);
      }
      if(track.points?.length)btn.append(courseOutline(track.points));
      btn.onclick=async()=>{
        if(busy||!validSelection())return;
        const carIndex=Number(car.value);
        busy=true;
        modal.classList.remove('open');
        try{await launch(track,index,carIndex,format,rules);}finally{busy=false;}
      };
      list.append(btn);
    });
  }
  mode.onchange=ruleset.onchange=car.onchange=refresh;refresh();
  modal.classList.add('open');
}
