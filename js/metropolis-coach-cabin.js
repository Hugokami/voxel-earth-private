// Static passenger fittings for the four express coaches. Geometry is baked by
// the caller's existing per-material batching; no cameras, lights or timers.
import * as T from 'three';
import {Extrusion} from './profile-geometry.js';

export const METRO_COACH_DIMENSIONS=Object.freeze({length:5.4,halfWidth:1.12,aisleWidth:1.04});
const W=.44,H=.12,SEAT_Z=.75;

export function createMetroCoachCabin({pearl,teal,dark,seat,aisle,led,glass}){
  const unit=new T.BoxGeometry(1,1,1);
  function box(group,mat,x,y,z,w,h,d){
    const m=new T.Mesh(unit,mat);
    m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;
  }
  function rounded(group,mat,x,y,z,w,h,d,lean=0){
    const m=new T.Mesh(new Extrusion(w,h,d),mat);
    m.position.set(x,y,z);m.rotation.z=lean;group.add(m);return m;
  }
  function pane(group,points,name){
    const a=[];
    for(let i=1;i<points.length-1;i++)a.push(...points[0],...points[i],...points[i+1]);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(a,3));g.computeVertexNormals();
    const m=new T.Mesh(g,glass);m.name=name;group.add(m);
  }

  function fit(group,cx,carLen=METRO_COACH_DIMENSIONS.length,hw=METRO_COACH_DIMENSIONS.halfWidth){
    box(group,aisle,cx,.429,0,carLen-.12,.021,METRO_COACH_DIMENSIONS.aisleWidth);
    for(const side of [-1,1]){
      // Split coved ceiling and indirect warm fillets; keep real eye/roof clearance.
      box(group,dark,cx,1.987,side*.54,carLen-.18,.046,.42);
      box(group,led,cx,1.944,side*.365,carLen-.32,.018,.043);
      box(group,pearl,cx,1.856,side*.964,carLen-.24,.042,.235);
      box(group,teal,cx,1.826,side*.856,carLen-.27,.031,.024);
      box(group,pearl,cx,.903,side*1.06,carLen-.17,.031,.098);
      box(group,dark,cx,.469,side*.532,carLen-.24,.033,.020);
      // Proper continuous shallow-tint ribbon; the real daylight is visible.
      const z=side*(hw-.012);
      pane(group,[[cx-carLen/2+.10,.899,z],[cx+carLen/2-.10,.899,z],
        [cx+carLen/2-.10,1.704,z],[cx-carLen/2+.10,1.704,z]],
        side<0?'Metro panoramic port':'Metro panoramic starboard');
      for(let row=0;row<4;row++){
        const x=cx-1.79+row*1.16,sz=side*SEAT_Z;
        // Seat structure anchors to the floor instead of floating off the wall.
        box(group,dark,x-.02,.487,sz,.36,.132,.31);
        rounded(group,seat,x+.034,.594,sz,.432,H,W);
        rounded(group,seat,x-.147,.822,sz,.125,.54,W,-.11);
        rounded(group,pearl,x-.129,1.079,sz,.147,.126,W*.83,-.11);
        box(group,teal,x-.118,.782,sz-side*.222,.148,.244,.019);
        box(group,dark,x+.002,.713,sz-side*.233,.29,.041,.045);
      }
    }
    // Shallow end cross-pieces give the light strips a cap without spanning the view.
    for(const end of [-1,1])box(group,dark,cx+end*2.43,1.954,0,.035,.045,1.56);
  }

  function gangway(group,x){
    // Only a frame/sleeve, not the old solid dark slab across the cabin.
    // Its outside values match the old connector and stay within its envelope.
    for(const side of [-1,1])box(group,dark,x,1.18,side*.645,.46,1.62,.27);
    box(group,dark,x,.415,0,.46,.09,1.02);
    box(group,dark,x,1.925,0,.46,.13,1.02);
    for(const side of [-1,1])box(group,teal,x,1.18,side*.511,.41,1.43,.022);
  }

  function windshield(group,x,dir){
    const y=.99,top=1.81;
    const xx=x+dir*.018;
    // Thin real window in a fully framed aperture. Retain a clear forward ray
    // at standard rider eye height and add no center pillar at that height.
    pane(group,[[xx,y,-.984],[xx,y,.984],[xx,1.66,1.008],
      [xx,top,.87],[xx,top,-.87],[xx,1.66,-1.008]],'Metro forward glazing');
    box(group,pearl,x,.708,0,.16,.57,2.08);
    box(group,dark,x-dir*.17,.97,0,.35,.07,1.94);
    box(group,teal,x-dir*.314,.935,0,.068,.055,1.91);
    box(group,pearl,x,1.906,0,.135,.196,1.98);
    for(const side of [-1,1]){
      box(group,dark,x,1.39,side*1.037,.14,.81,.085);
      box(group,teal,x-dir*.076,1.764,side*.962,.04,.18,.12);
      box(group,led,x-dir*.12,1.005,side*.77,.05,.012,.105);
    }
  }
  return {fit,gangway,windshield};
}
