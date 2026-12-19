import * as T from 'three';

// Static drops share geometry. Only rewrite a batch when membership changes.
export function lootRenderer(scene){
  const batches=new Map(),dirty=new Set(),tint=new T.Color();
  function register(item){
    item.mesh.updateMatrixWorld(true);
    item.parts=[];
    item.mesh.traverse(node=>{
      if(!node.isMesh)return;
      const color=node.userData.pickupTint;
      const hasColor=Number.isInteger(color),key=node.geometry.id+':'+node.material.id+':'+hasColor;
      let batch=batches.get(key);
      if(!batch){
        batch={geometry:node.geometry,material:node.material,hasColor,items:[],mesh:null};
        batches.set(key,batch);
      }
      item.parts.push({batch,color,matrix:node.matrixWorld,index:-1});
    });
  }
  function show(item,on){
    if(item.mesh.visible===on)return;
    item.mesh.visible=on;
    if(!item.parts)return;
    for(const part of item.parts){
      const {batch}=part,items=batch.items;
      if(on){
        part.index=items.length;items.push(part);
      }else{
        const tail=items.pop();
        if(tail!==part){tail.index=part.index;items[part.index]=tail;}
        part.index=-1;
      }
      dirty.add(batch);
    }
  }
  function flush(){
    for(const batch of dirty){
      const {items,geometry,material,hasColor}=batch;
      let mesh=batch.mesh;
      if(!items.length){if(mesh)mesh.visible=false;continue;}
      if(!mesh||mesh.instanceMatrix.count<items.length){
        if(mesh){mesh.removeFromParent();mesh.dispose();}
        const size=Math.max(8,T.MathUtils.ceilPowerOfTwo(items.length));
        mesh=batch.mesh=new T.InstancedMesh(geometry,material,size);
        mesh.name='Island pickups';
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        scene.add(mesh);
      }
      mesh.visible=true;mesh.count=items.length;
      for(let i=0;i<items.length;i++){
        mesh.setMatrixAt(i,items[i].matrix);
        if(hasColor)mesh.setColorAt(i,tint.setHex(items[i].color));
      }
      if(hasColor){
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0,3*items.length);
        mesh.instanceColor.needsUpdate=true;
      }
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0,16*items.length);
      mesh.instanceMatrix.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
    dirty.clear();
  }
  function clear(){
    for(const {mesh} of batches.values())if(mesh){mesh.removeFromParent();mesh.dispose();}
    batches.clear();dirty.clear();
  }
  return {register,show,flush,clear};
}
