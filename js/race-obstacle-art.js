// Original static roadwork shapes; two batches, no new lights, textures or animation.
export function buildObstacleArt(sections,parent,T){
  if(!sections.length)return;
  const shape=[
    [0,0],[.50,0],[.50,.11],[.37,.13],[.29,.39],[.276,.43],[.225,.62],[.211,.66],[.11,1.08],[0,1.08]
  ];
  const geo=new T.LatheGeometry(shape.map(([x,y])=>new T.Vector2(x,y)),10);
  const positions=geo.attributes.position,colors=[];
  const burnt=new T.Color(0xe14d16),reflective=new T.Color(0xfff3d5),rubber=new T.Color(0x323643);
  for(let i=0;i<positions.count;i++){
    const y=positions.getY(i),color=y<.12?rubber:y>=.42&&y<=.63?reflective:burnt;
    colors.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const coneBatch=new T.InstancedMesh(geo,new T.MeshBasicMaterial({vertexColors:true}),6*sections.length);
  coneBatch.name='Obstacle Run cones';
  const paintBatch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),19*sections.length);
  paintBatch.name='Obstacle Run signs and arrows';
  const pose=new T.Object3D(),color=new T.Color();
  let cones=0,marks=0;
  function matrix(sample,across,lift,along,wx,hy,dz,roll=0,turn=0){
    pose.position.copy(sample.pos).addScaledVector(sample.right,across).addScaledVector(sample.tan,along);
    pose.position.y+=lift;
    const pitch=lift<.14?Math.atan2(sample.tan.y,Math.hypot(sample.tan.x,sample.tan.z)):0;
    pose.rotation.set(pitch,sample.yaw,0,'YXZ');
    pose.rotateY(turn);pose.rotateZ(roll);
    pose.scale.set(wx,hy,dz);
    pose.updateMatrix();
    return pose.matrix;
  }
  function paint(sample,across,lift,along,w,h,d,hex,roll=0,turn=0){
    paintBatch.setMatrixAt(marks,matrix(sample,across,lift,along,w,h,d,roll,turn));
    paintBatch.setColorAt(marks++,color.setHex(hex));
  }
  for(const a of sections){
    for(let j=0;j<6;j++){
      const x=a.middle+(j-2.5)*1.96;
      coneBatch.setMatrixAt(cones++,matrix(a.sample,x,.06,(j%2)*.28,1,1,1));
    }
    // Permanent high-contrast road arrows point toward the clear half of the road.
    for(const station of [a.stripe,a.post]){
      const across=a.side*4.5;
      paint(station,across,.045,0,6.8,.055,4,0xe46a32);
      paint(station,across,.077,0,3.8,.028,.27,0xfff1c4);
      paint(station,across-a.side*1.65,.082, .37,1.65,.030,.28,0xfff1c4,0,a.side*.61);
      paint(station,across-a.side*1.65,.082,-.37,1.65,.030,.28,0xfff1c4,0,-a.side*.61);
    }

    // Pole-mounted contrast signs at the shoulder, facing incoming traffic.
    const edge=a.side*16.1,sign=a.stripe;
    paint(sign,edge,1.44,0,.24,2.9,.24,0x353d4a);
    paint(sign,edge,3.03,0,2.95,1.37,.17,0xffac53);
    paint(sign,edge,3.03,-.098,2.66,1.08,.05,0x34313c);
    paint(sign,edge,3.03,-.132,1.56,.16,.035,0xffd489);
    paint(sign,edge-a.side*.63,3.21,-.132,.64,.16,.035,0xffd489,a.side*.56);
    paint(sign,edge-a.side*.63,2.85,-.132,.64,.16,.035,0xffd489,-a.side*.56);
    for(let stripe=0;stripe<5;stripe++){
      paint(a.sample,a.middle+(stripe-2)*2.21,.047,-1.3,1.52,.055,.21,0xffb166,0,-a.side*.28);
    }
  }
  coneBatch.count=cones;paintBatch.count=marks;
  coneBatch.instanceMatrix.needsUpdate=true;paintBatch.instanceMatrix.needsUpdate=true;
  paintBatch.instanceColor.needsUpdate=true;
  coneBatch.computeBoundingSphere();paintBatch.computeBoundingSphere();
  parent.add(coneBatch,paintBatch);
}
