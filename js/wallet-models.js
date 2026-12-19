import * as THREE from 'three';

const cube=new THREE.BoxGeometry(1,1,1);
const charcoal=new THREE.MeshStandardMaterial({color:0x253949,roughness:.66,metalness:.15});
const bone=new THREE.MeshStandardMaterial({color:0xe2e8d7,roughness:.63});
const amber=new THREE.MeshStandardMaterial({color:0xffb45b,emissive:0x9c4810,emissiveIntensity:.32,roughness:.5});
const sea=new THREE.MeshStandardMaterial({color:0x4bc4b5,roughness:.51});

const models={
  car:['dockrunner',[
    [0,1.01,1.89,1.95,.12,.43,charcoal],
    [0,1.09,2.01,1.63,.055,.06,bone],
    ...[-1,1].flatMap(side=>[
      [side*.66,.84,1.81,.11,.28,.14,charcoal],
      [side*.93,.99,1.91,.09,.19,.49,sea],
      [side*.64,.55,-2.22,.27,.095,.06,amber]
    ])
  ]],
  plane:['survey',[
    ...[-1,1].flatMap(side=>[
      [side*2.58,1.00,.99,.62,.28,1.06,sea],
      [side*2.58,.99,.44,.45,.22,.09,charcoal],
      [side*3.77,1.21,1.38,.26,.07,.75,bone],
      [side*4.05,1.22,1.58,.41,.08,.17,amber]
    ])
  ]]
};
const name='Wallet silhouette kit';
export function setVehicleStyle(parent,kind,id){
  const existing=parent.children.find(child=>child.name===name);
  if(existing?.userData.walletStyle===id)return;
  existing?.removeFromParent();
  const model=models[kind];
  if(!model||id!==model[0])return;
  const group=new THREE.Group();group.name=name;group.userData.walletStyle=id;
  for(const [x,y,z,w,h,d,material] of model[1]){
    const part=new THREE.Mesh(cube,material);
    part.position.set(x,y,z);part.scale.set(w,h,d);group.add(part);
  }
  // Rendering only: keep vehicle stats, physics and hit volumes on their original roots.
  parent.add(group);
}
