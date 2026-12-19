import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Kestrel: a fictional sculpted game prop. +Z is away from the wearer's back.
const shell=0xdce5ea,edge=0xaabcc6,graphite=0x293949,black=0x16232f;
const blue=0x65b9c2,glass=0x266b83,ochre=0xc97930,amber=0xffb558,ice=0xacebeb;
const lampColor=0xffffff;

function profile(rings,segments=10,closeBottom=true){
  const p=[],index=[];
  for(const [y,rx,rz,z] of rings)for(let j=0;j<segments;j++){
    const q=j/segments*Math.PI*2;
    p.push(rx*Math.cos(q),y,z+rz*Math.sin(q));
  }
  for(let k=1;k<rings.length;k++)for(let j=0;j<segments;j++){
    const a=(k-1)*segments+j,b=(k-1)*segments+(j+1)%segments,c=a+segments,d=b+segments;
    index.push(a,c,b,c,d,b);
  }
  const hi=(rings.length-1)*segments;
  for(let j=1;j<segments-1;j++){if(closeBottom)index.push(0,j,j+1);index.push(hi,hi+j+1,hi+j);}
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(index);g.computeVertexNormals();return g;
}
function ribbon(x,width,line){
  const p=[],index=[];
  for(const [y,z] of line)p.push(x-width/2,y,z,x+width/2,y,z);
  for(let i=0;i<p.length/3-2;i+=2)index.push(i,i+1,i+2,i+1,i+3,i+2);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setIndex(index);g.computeVertexNormals();return g;
}
function colorGeometry(g,hex){
  const value=new T.Color(hex),rgb=new Float32Array(g.getAttribute('position').count*3);
  for(let i=0;i<rgb.length;i+=3)value.toArray(rgb,i);
  g.setAttribute('color',new T.BufferAttribute(rgb,3));
  g.deleteAttribute('uv');
  return g;
}

function sculpt(mergeSignals){
  const body=[],signals=[],loot=mergeSignals;
  const piece=(g,c,x=0,y=0,z=0,angle=0,isSignal=false)=>{
    if(angle)g.rotateZ(angle);g.translate(x,y,z);
    (isSignal&&!mergeSignals?signals:body).push(colorGeometry(g,c));
  };
  const box=(w,h,d,c,x,y,z,angle=0,isSignal=false)=>piece(new T.BoxGeometry(w,h,d),c,x,y,z,angle,isSignal);
  // Deep silhouette and contrast remain readable when the pack is only a few dozen pixels tall.
  piece(profile([[-.21,.06,.053,.129],[-.135,.113,.063,.136],[.095,.127,.064,.128],[.199,.09,.035,.113]],8),graphite);
  if(!loot)piece(profile([[-.112,.052,.043,.222],[-.045,.093,.045,.235],[.067,.107,.049,.234],[.158,.071,.028,.22]],8),black);
  if(!loot)piece(profile([[-.055,.046,.023,.271],[.015,.081,.026,.276],[.091,.05,.028,.273]],8),edge);
  // Recessed blue center medallion framed by the main plate.
  piece(profile([[-.026,.022,.012,.302],[.026,.057,.015,.304],[.082,.035,.012,.297]],loot?6:8),glass);
  for(const dir of [-1,1]){
    const x=dir*.13;
    piece(profile([[-.209,.076,.073,.202],[-.166,.094,.099,.207],[-.049,.100,.109,.207],
      [.119,.098,.108,.200],[.209,.076,.081,.186],[.246,.049,.052,.17]],loot?8:10),shell,x);
    piece(profile([[-.239,.064,.066,.202],[-.210,.079,.079,.203],[-.187,.081,.083,.207]],loot?6:8,loot),black,x);
    // For the tail-colored ring, use a darker small inset, not extra game lighting.
    if(!loot)piece(profile([[-.235,.041,.043,.203],[-.218,.057,.052,.204]],8),glass,x);
    if(!loot)piece(profile([[.190,.071,.026,.229],[.218,.061,.024,.226],[.257,.038,.022,.205]],8),edge,x);
    piece(profile([[.040,.054,.022,.302],[.072,.067,.022,.298],[.135,.055,.022,.286],[.168,.032,.016,.281]],loot?6:8),glass,x);
    // Wraparound woven accent follows the avatar's hull rather than the geometry of a real device.
    if(!loot)piece(ribbon(dir*.101,.032,[[-.185,.180],[-.073,.22],[.058,.197],[.18,.144],[.237,.08]]),black);
    if(!loot)box(.037,.171,.021,graphite,dir*.195,-.054,.262,dir*.11);
    if(!loot)box(.043,.034,.019,ochre,dir*.182,-.107,.277,dir*.15);
    if(!loot)box(.058,.019,.009,blue,x,.117,.306,dir*.15);
    box(.053,.011,.008,ice,x,.118,.321,dir*.15,true);
    box(.035,.012,.007,amber,dir*.026,.023,.320,dir*.21,true);
  }
  box(.030,.012,.007,ice,0,.050,.322,0,true);
  const combine=parts=>{
    if(!parts.length)return null;
    const merged=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    merged.computeBoundingBox();merged.computeBoundingSphere();return merged;
  };
  return {body:combine(body),signals:combine(signals)};
}

// Each match owns its pickup geometry; all its loose pickups share one instance template.
export function createJetpackPickupGeometry(){
  const {body}=sculpt(true);
  // Keep the original centered ground placement and roughly the same footprint.
  body.scale(1.08,.93,1.02).translate(0,.025-body.boundingBox.min.y,-.145);
  body.computeBoundingBox();body.computeBoundingSphere();
  return body;
}

export function createWearableJetpack(){
  const jetpack=new T.Group();
  jetpack.name='Kestrel twin-pod jetpack';
  jetpack.position.set(0,.24,.085);
  jetpack.visible=false;
  const {body,signals}=sculpt(false);
  const casing=new T.Mesh(body,new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,metalness:.19,roughness:.42}));
  casing.name='Kestrel ceramic shell and harness';jetpack.add(casing);
  const glow=new T.Mesh(signals,new T.MeshBasicMaterial({vertexColors:true,color:lampColor,toneMapped:false}));
  glow.name='Kestrel ice and amber status inlays';jetpack.add(glow);
  const cone=new T.ConeGeometry(.075,.40,8);
  const mat=new T.MeshBasicMaterial({color:0x5bc0eb,transparent:true,opacity:.92});
  const jetFlames=[-.13,.13].map(x=>{
    const flame=new T.Mesh(cone,mat);
    flame.name='Stock jet flame';
    flame.rotation.x=Math.PI;flame.position.set(x,-.36,.20);flame.visible=false;
    jetpack.add(flame);return flame;
  });
  return {jetpack,jetFlames};
}
