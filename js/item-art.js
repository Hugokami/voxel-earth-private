import {ProfileGeometry} from './profile-geometry.js';
import * as T from 'three';

// Bake flat-shaded facets into a single vertex-coloured surface per item.
// Clones share the buffers and material, including across inventory switches.
const models = new Map();
const finish = new T.MeshStandardMaterial({ vertexColors:true, roughness:.49, metalness:.18, flatShading:true });
const ink=0x142038, steel=0x435573, white=0xe4f6ff, gold=0xffb42c;
const aqua=0x18e0ee, teal=0x087996, wood=0x74371e;

function sculpt(id) {
  const positions=[], colors=[];
  const pose = new T.Euler();
  function add(geometry, color, x,y,z, rx=0,ry=0,rz=0) {
    const g=geometry.index ? geometry.toNonIndexed() : geometry;
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const p=g.attributes.position, c=new T.Color(color);
    for(let i=0;i<p.count;i++){
      positions.push(p.getX(i),p.getY(i),p.getZ(i));
      colors.push(c.r,c.g,c.b);
    }
  }
  function box(color,x,y,z,w,h,d,...rot) {
    add(new ProfileGeometry(w,h,d),color,x,y,z,...rot);
  }
  function jewel(color,x,y,z,w,h,d,detail=0) {
    add(new T.IcosahedronGeometry(1,detail).scale(w,h,d),color,x,y,z);
  }
  function skin(color,rings) {
    const xyz=[], count=rings[0].length;
    const tri=(a,b,c)=>xyz.push(...a,...b,...c);
    for(let row=1;row<rings.length;row++){
      const a=rings[row-1],b=rings[row];
      for(let i=0;i<count;i++){
        const j=(i+1)%count;
        tri(a[i],a[j],b[i]);tri(a[j],b[j],b[i]);
      }
    }
    for(let i=1;i<count-1;i++){
      tri(rings[0][0],rings[0][i+1],rings[0][i]);
      tri(rings.at(-1)[0],rings.at(-1)[i],rings.at(-1)[i+1]);
    }
    const surface=new T.BufferGeometry();
    surface.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    add(surface,color,0,0,0);
  }
  function blade(color,sections) {
    skin(color,sections.map(([y,left,right,ridge,depth])=>[
      [left,y,0],[ridge,y,depth],[right,y,0],[ridge,y,-depth]
    ]));
  }
  const roundProfile=Array.from({length:10},(_,i)=>{
    const a=(i+.5)*Math.PI/5;
    return [Math.cos(a),Math.sin(a)];
  });
  function casing(color,sections,grip=false,profile=roundProfile) {
    skin(color,sections.map(([z,width,height,center=0])=>profile.map(([px,py])=>{
      const x=px*width,y=center+py*height;
      return grip?[x,z,-y+.005-(z+.09)*.18]:[x,y,z];
    })));
  }
  function contour(color,origin,curves,depth,side) {
    const shape=new T.Shape();
    shape.moveTo(origin[0],origin[1]*side);
    for(const [x,y,bx,by] of curves)shape.quadraticCurveTo(x,y*side,bx,by*side);
    shape.closePath();
    add(new T.ExtrudeGeometry(shape,{depth,curveSegments:3,bevelEnabled:true,bevelSegments:1,
      bevelSize:.003,bevelThickness:.003}),color,0,0,-depth/2);
  }
  function relief(color,points,depth,z=0) {
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSegments:1,bevelSize:.005,bevelThickness:.005});
    add(g,color,0,0,z-depth/2);
  }
  // Exterior-only side facets that follow the carapace; never floating boxes.
  function sidePanel(color, outline, side, surface, depth=.004, raised=0) {
    const shape=new T.Shape(outline.map(([z,y])=>new T.Vector2(-side*z,y)));
    const panel=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false});
    const p=panel.getAttribute('position');
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=-side*x;
      p.setZ(i,surface(z,y)+raised+p.getZ(i));
    }
    add(panel,color,0,0,0,0,side*Math.PI/2);
  }
  function shellSide(sections,ring){
    const ys=ring.map(([,y])=>y),minY=Math.min(...ys),maxY=Math.max(...ys);
    return (z,y)=>{
      let i=1;
      while(i+1<sections.length&&z>sections[i][0])i++;
      const [a,aw,ah,ac=0]=sections[i-1],[b,bw,bh,bc=0]=sections[i];
      const f=T.MathUtils.clamp((z-a)/(b-a),0,1);
      const mix=(u,v)=>u+(v-u)*f;
      const local=T.MathUtils.clamp((y-mix(ac,bc))/mix(ah,bh),minY,maxY);
      let dx=0;
      for(let k=0;k<ring.length;k++){
        const [sx,sy]=ring[k],[nx,ny]=ring[(k+1)%ring.length];
        if((local-sy)*(local-ny)<=0&&sy!==ny)dx=Math.max(dx,sx+(nx-sx)*(local-sy)/(ny-sy));
      }
      return mix(aw,bw)*dx;
    };
  }
  function wrap(y,n,accent) {
    box(wood,0,y,0,.054,n*.044,.054);
    for(let i=0;i<n;i++) box(i===0||i===n-1?accent:ink,0,y+(i-(n-1)/2)*.044,0,.064,.029,.064);
  }
  if(id==='sword_short'||id==='sword_wood'){
    const timber=id==='sword_wood';
    wrap(-.105,4,timber?0xb27643:0x8c908b);
    blade(timber?0xa96132:0x677886,[[-.01,-.05,.052,0,.014],[.165,-.051,.047,.003,.024],
      [.278,-.062,.056,.009,.022],[.358,timber ? -.049 : -.046,.051,.015,.018],
      [.441,timber ? -.009 : -.001,timber ? .014 : .006,.003,.003]]);
    for(const side of [-1,1]){
      relief(timber?0xf2bd77:0xd9f0e8,[[.001,.054],[.011,.105],[.015,.26],[.015,.348],
        [.023,.255],[.021,.105]],.004,side*.024);
      relief(timber?0x78482f:0x2e5869,[[-.036,.077],[-.024,.117],[-.025,.229],
        [-.035,.27],[-.029,.174]],.004,side*.017);
    }
    relief(timber?0x81533c:0x4b646b,[[-.098,.022],[-.061,-.042],[0,-.026],
      [.067,-.038],[.097,.018],[.064,.006],[0,.011],[-.067,.005]],.053);
    jewel(timber?0x986641:0x7b8983,0,-.206,0,.043,.025,.035);
    pose.set(-.55,-.36,.28);
  } else if(id==='sword_diamond'){
    wrap(-.104,5,gold);
    jewel(aqua,0,-.235,0,.048,.052,.043);
    blade(0x0fb2c9,[[.01,-.046,.046,0,.018],[.157,-.057,.055,-.011,.027],
      [.405,-.063,.066,-.008,.027],[.488,-.05,.052,-.005,.023],[.633,-.002,.002,0,.002]]);
    for(const side of [-1,1]){
      relief(white,[[-.024,.092],[-.009,.161],[-.006,.454],[.002,.556],[.008,.45],[.001,.167]],.004,side*.031);
      relief(teal,[[.023,.125],[.035,.2],[.044,.395],[.023,.474],[.03,.361]],.004,side*.019);
      jewel(0x94fff0,-.009,.141,side*.033,.018,.038,.008);
    }
    relief(gold,[[-.163,.077],[-.128,.003],[-.06,-.01],[0,-.026],[.058,-.011],
      [.125,.006],[.161,.082],[.094,.057],[0,.045],[-.093,.059]],.066);
    jewel(ink,0,.026,0,.072,.067,.056);
    jewel(aqua,0,.025,.043,.043,.056,.034);
    pose.set(-.48,-.43,.17);
  } else if(id==='pickaxe_diamond'||id==='pickaxe_stone'){
    const stone=id==='pickaxe_stone';
    wrap(-.056,8,gold);
    box(wood,0,.20,0,.06,.28,.06);
    relief(stone?0x424b51:teal,[[-.29,.16],[-.23,.31],[-.12,.37],[.12,.37],[.23,.31],[.29,.16],[.14,.268],[-.14,.268]],.075);
    relief(stone?0x899395:aqua,[[-.26,.215],[-.20,.31],[-.10,.35],[.10,.35],[.20,.31],[.26,.215],[.13,.295],[-.13,.295]],.084);
    box(stone?0x928164:gold,0,.32,0,.10,.135,.105);
    jewel(white,0,.32,.057,.036,.046,.019);
    pose.set(-.32,-.64,.19);
  } else if(id==='bow_minecraft'){
    wrap(0,4,gold);
    for(const sign of [-1,1]){
      contour(0x743c37,[-.026,.065],[[-.036,.172,.026,.265],[.066,.331,.191,.424],
        [.195,.384,.104,.287],[.043,.195,.035,.067]],.046,sign);
      contour(0xb96c46,[-.011,.105],[[-.003,.203,.043,.271],[.08,.328,.169,.391],
        [.141,.345,.075,.278],[.03,.213,.016,.104]],.055,sign);
      contour(0xffcf7e,[.003,.142],[[.019,.219,.053,.269],[.095,.325,.137,.354],
        [.091,.3,.063,.259],[.023,.21,.003,.142]],.061,sign);
      jewel(teal,.012,.102*sign,0,.038,.051,.037);
      jewel(0x97ffec,.012,.102*sign,.027,.021,.029,.01);
      jewel(gold,.177,.387*sign,0,.036,.019,.034);
    }
    box(white,.193,0,0,.008,.824,.008);
    pose.set(-.45,-.34,.18);
  } else if(id==='redstone_wrench'){
    wrap(-.081,6,steel);
    relief(0xc42740,[[-.044,-.13],[-.045,.15],[-.115,.20],[-.112,.302],[-.057,.341],[-.057,.244],[.044,.244],[.044,.346],[.117,.288],[.11,.19],[.044,.143],[.044,-.13]],.058);
    box(0xff644a,0,.057,.038,.039,.21,.015);
    jewel(gold,0,.186,.038,.049,.045,.022);
    pose.set(-.38,-.45,.19);
  } else if(id==='golden_apple'){
    for(const side of [-1,1]) jewel(gold,side*.047,0,0,.109,.133,.122,1);
    box(wood,0,.141,0,.027,.107,.026,0,0,-.28);
    jewel(0x78dc39,.069,.17,0,.079,.033,.048);
    jewel(0xfff8aa,-.073,.058,.098,.027,.034,.019);
  } else if(id==='ender_pearl'){
    jewel(0x084158,0,0,0,.143,.143,.143,1);
    for(const [r,t,c,z] of [[.106,.016,teal,.084],[.076,.012,aqua,.119],[.045,.009,0xa6fff5,.14]])
      add(new T.TorusGeometry(r,t,5,12),c,0,0,z);
    jewel(0x36fadb,0,0,.144,.034,.046,.029);
    jewel(white,-.057,.075,.108,.022,.023,.018);
    pose.set(-.31,-.48,.28);
  } else {
    // Opaque fantasy casings, color bands and inset gems. No moving or modeled internal parts.
    const shells={
      rifle_m4:{ink:0x182941,body:0x8fb9c9,mid:0x326479,accent:0x30edda,gem:0xacfff0,
        shell:[[-.79,.046,.045],[-.73,.06,.06],[-.55,.069,.067],[-.33,.093,.076,.009],
          [-.11,.096,.09,.009],[.06,.083,.073],[.159,.061,.055]],
        crown:[[-.48,.043,.011,.064],[-.29,.058,.024,.075],[-.12,.038,.021,.081],[.047,.036,.014,.068]],
        ribbon:[[-.71,.064,.008,.028],[-.58,.08,.015,.036],[-.34,.097,.014,.039],[-.13,.098,.01,.049]],
        badge:[-.242,.078,.091],cap:[.15,.058,.038]},
      sniper_awp:{ink:0x211c40,body:0x846ecd,mid:0x42407d,accent:0xb68cff,gem:0xf2d1ff,
        shell:[[-1.10,.032,.038],[-.99,.045,.043],[-.7,.045,.053],[-.49,.063,.064],
          [-.2,.091,.082],[.05,.092,.073],[.166,.065,.057]],
        crown:[[-.49,.04,.016,.079],[-.37,.047,.034,.126],[-.23,.039,.028,.159],[-.048,.031,.021,.114],[.06,.027,.012,.077]],
        ribbon:[[-.99,.049,.01,.013],[-.77,.047,.016,.027],[-.53,.066,.012,.033],[-.26,.093,.012,.04]],
        badge:[-.23,.181,.04],cap:[.158,.061,.041]},
      shotgun_tac:{ink:0x302a37,body:0xbd603e,mid:0x764746,accent:0xffa44c,gem:0xffed9c,
        shell:[[-.7,.068,.051],[-.66,.094,.071],[-.53,.114,.083],[-.38,.119,.09],
          [-.15,.099,.083],[.055,.096,.083],[.168,.07,.047]],
        crown:[[-.59,.07,.008,.069],[-.43,.074,.017,.092],[-.22,.065,.015,.077],[.002,.04,.008,.071]],
        ribbon:[[-.633,.102,.013,.021],[-.475,.119,.021,.023],[-.305,.108,.018,.033],[-.147,.104,.009,.049]],
        badge:[-.412,.103,.068],cap:[.16,.065,.033]},
      rpg_launcher:{ink:0x283d3a,body:0x75a85f,mid:0x486449,accent:0xd1f379,gem:0xffedb8,
        shell:[[-.81,.092,.076],[-.74,.127,.104],[-.6,.13,.112],[-.42,.143,.122],
          [-.18,.153,.127],[.038,.153,.125],[.156,.121,.10],[.208,.054,.049]],
        crown:[[-.61,.082,.01,.095],[-.47,.085,.023,.112],[-.26,.068,.02,.124],[-.095,.063,.011,.116]],
        ribbon:[[-.721,.13,.02,.037],[-.516,.143,.021,.043],[-.332,.151,.016,.052],[-.108,.157,.011,.055]],
        badge:[-.317,.131,.077],cap:[.198,.054,.038]}
    };
    const style=shells[id]??shells.rifle_m4;
    // Each legacy slot has a distinctive raised silhouette and surface rhythm,
    // keeping the stock grip, length envelope and single batched material.
    const exhibits={
      rifle_m4:{
        side:0x315669,lip:0xe1f1d4,
        profile:[[.96,.27],[.64,.74],[0,.99],[-.64,.74],[-.96,.27],[-.90,-.40],[-.56,-.76],[0,-.83],[.56,-.76],[.90,-.40]],
        outline:[[-.59,-.008],[-.52,.039],[-.29,.048],[-.18,.024],[-.29,-.039],[-.48,-.040]],
        insert:[[-.48,.006],[-.42,.031],[-.30,.035],[-.34,.001]],
        peak:[[-.55,.041,.010,.057],[-.43,.052,.018,.076],[-.31,.037,.014,.089],[-.23,.033,.009,.078]],
        spark:[-.37,.089,.039,.012,.045]
      },
      sniper_awp:{
        side:0x332d68,lip:0xf1daff,
        profile:[[.89,.24],[.52,.73],[0,1],[-.52,.73],[-.89,.24],[-.89,-.37],[-.54,-.78],[0,-.89],[.54,-.78],[.89,-.37]],
        outline:[[-.91,-.002],[-.71,.022],[-.33,.039],[-.17,.015],[-.29,-.027],[-.65,-.019]],
        insert:[[-.79,.006],[-.64,.014],[-.36,.030],[-.49,.006]],
        peak:[[-.52,.036,.015,.068],[-.44,.046,.022,.098],[-.37,.042,.015,.116],[-.31,.038,.010,.102]],
        spark:[-.399,.133,.037,.012,.044]
      },
      shotgun_tac:{
        side:0x663846,lip:0xffedae,
        profile:[[.98,.24],[.80,.67],[0,.90],[-.80,.67],[-.98,.24],[-.94,-.29],[-.63,-.72],[0,-.92],[.63,-.72],[.94,-.29]],
        outline:[[-.59,-.016],[-.55,.045],[-.44,.064],[-.29,.043],[-.20,-.008],[-.39,-.044]],
        insert:[[-.529,.010],[-.486,.038],[-.422,.048],[-.460,-.008]],
        peak:[[-.55,.045,.009,.077],[-.48,.067,.015,.098],[-.38,.069,.014,.098],[-.31,.048,.009,.080]],
        spark:[-.407,.115,.045,.013,.037]
      },
      rpg_launcher:{
        side:0x455945,lip:0xf3efbd,
        profile:[[.99,.08],[.70,.68],[0,1],[-.70,.68],[-.99,.08],[-.86,-.44],[-.55,-.79],[0,-.87],[.55,-.79],[.86,-.44]],
        outline:[[-.64,.005],[-.49,.074],[-.34,.061],[-.23,.023],[-.26,-.033],[-.44,-.061],[-.57,-.039]],
        insert:[[-.501,.018],[-.436,.048],[-.352,.026],[-.400,-.022],[-.458,-.025]],
        peak:[[-.40,.045,.009,.094],[-.31,.077,.016,.126],[-.21,.070,.014,.127],[-.15,.045,.008,.094]],
        spark:[-.263,.143,.039,.014,.048]
      }
    };
    const design=exhibits[id]??exhibits.rifle_m4;
    const shell=style.shell.map(([z,w,h,y=0])=>[z,w,h*.88,y+.005]);
    casing(style.body,shell,false,design.profile);
    casing(style.mid,style.crown);
    casing(style.accent,style.ribbon);
    casing(style.mid,design.peak);
    const [dz,dy,w,h,len]=design.spark;
    jewel(design.lip,0,dy,dz,w,h,len);
    const surface=shellSide(shell,design.profile);
    for(const side of [-1,1]){
      sidePanel(design.side,design.outline,side,surface,.007);
      sidePanel(design.lip,design.insert,side,surface,.004,.006);
    }
    const [badgeZ,badgeY,badgeW]=style.badge;
    jewel(style.ink,0,badgeY-.003,badgeZ,badgeW,.023,.081);
    jewel(style.gem,0,badgeY+.012,badgeZ,badgeW*.46,.019,.047);
    const [capZ,capWidth,capHeight]=style.cap;
    casing(style.mid,[[capZ-.022,capWidth*.91,capHeight],[capZ,capWidth,capHeight],
      [capZ+.01,capWidth*.78,capHeight*.72]]);
    jewel(style.accent,0,0,capZ+.009,capWidth*.51,capHeight*.50,.005);
    casing(style.ink,[[-.208,.021,.026],[-.188,.032,.032],[-.129,.035,.037],
      [-.065,.027,.032],[-.048,.022,.024]],true);
    casing(style.mid,[[-.191,.031,.033],[-.177,.032,.035],[-.165,.034,.035]],true);
    pose.set(.075,.29,-.085);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,finish);
  mesh.rotation.copy(pose);
  mesh.name=id;
  return mesh;
}

export function buildWeaponMesh(id) {
  if(!models.has(id)) models.set(id,sculpt(id));
  return models.get(id).clone();
}
