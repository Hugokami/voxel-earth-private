export const districts=[
  {name:'SUNGLASS QUAY',x:220,z:210,color:0xff9170},
  {name:'ORCHID HEIGHTS',x:-210,z:-190,color:0xda94ff},
  {name:'TIDAL GARDENS',x:210,z:-210,color:0x65fff0},
  {name:'WEST COMMONS',x:-220,z:45,color:0xffd468}
];
export function islandSchedule(seed){
  const climates=['Rain','Fog','Thunder','Sandstorm'];
  return [0,1,2].map(i=>({
    start:24+i*54,kind:['Freight delivery','Festival cache','Weather front'][(seed+i)%3],
    district:districts[(seed+i*3)%districts.length],sky:climates[(seed+i)%climates.length]
  }));
}
export function islandReplay(){
  const canvas=document.getElementById('island-replay'),ctx=canvas.getContext('2d');
  const title=document.getElementById('island-note'),frames=[];
  let mode='',cursor=0;
  const spectator=document.getElementById('watch-island');
  spectator.onclick=()=>{mode='live';canvas.hidden=false;};
  document.getElementById('review-island').onclick=()=>{mode='replay';cursor=0;canvas.hidden=false;};
  function frame(state,bots,zone,time){
    return {time,x:state.px,z:state.pz,ring:{...zone.cur},dots:bots.filter(b=>b.alive).map(b=>[b.pos.x,b.pos.z])};
  }
  function draw(f){
    if(!f)return;
    ctx.fillStyle='#091526';ctx.fillRect(0,0,320,320);
    ctx.strokeStyle='#183651';
    for(let i=0;i<320;i+=40){ctx.strokeRect(i,0,40,320);ctx.strokeRect(0,i,320,40);}
    function dot(x,z,r,c,outline=false){
      ctx.beginPath();ctx.arc(160+x*.31,160+z*.31,r,0,Math.PI*2);
      if(outline){ctx.strokeStyle=c;ctx.lineWidth=2;ctx.stroke();}
      else{ctx.fillStyle=c;ctx.fill();}
    }
    dot(f.ring.x,f.ring.z,Math.max(1,f.ring.r*.31),'#42eafa',true);
    for(const [x,z] of f.dots)dot(x,z,3,'#ff876a');
    if(mode==='replay')dot(f.x,f.z,5,'#ffda57');
    title.textContent=(mode==='live'?'Live · ':'Replay · You in gold · ')+Math.floor(f.time)+'s · '+f.dots.length+' rivals';
  }
  return {
    reset(){mode='';frames.length=0;title.textContent='';canvas.hidden=true;},
    record(state,bots,zone,time){
      if(frames.length&&time-frames.at(-1).time<.65)return;
      frames.push(frame(state,bots,zone,time));
      if(frames.length>900)frames.shift();
    },
    get live(){return mode==='live';},
    update(dt,state,bots,zone,time){
      if(mode==='live')draw(frame(state,bots,zone,time));
      if(mode==='replay'){
        cursor=Math.min(frames.length-1,cursor+dt*8);
        draw(frames[Math.floor(cursor)]);
      }
    }
  };
}
