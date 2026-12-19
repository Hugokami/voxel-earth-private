import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const profiles = {
  charger: ['road-charger', 3.4],
  crawler: ['vent-crawler', 1.78, .94],
  flier: ['rift-flier', 5.8],
  stalker: ['reef-stalker', 1.5],
  dog: ['trail-dog', 1.1],
  sorter: ['archive-sorter', 1.22],
  guardian: ['reef-guardian', 3.5],
  drake: ['rift-drake', 15],
  splitter: ['splitter', 1.15],
  bee: ['archive-bee', .55],
  moth: ['prism-moth', 3.5],
  fox: ['snow-fox', 1.15],
  hummingbird: ['archive-hummingbird', .53],
  sentinel: ['ice-sentinel', 1.62],
  medic: ['train-medic', 1.58]
};
const loader = new GLTFLoader();
const assets = new Map();

function load(kind) {
  if (assets.has(kind)) return assets.get(kind);
  const [file, span, minHeight=0] = profiles[kind];
  const url = new URL('../assets/creatures/' + file + '.glb', import.meta.url);
  const task = loader.loadAsync(url.href).then(({scene, animations}) => {
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene, true);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const extent=Math.max(size.x,size.y,size.z);
    if(!Number.isFinite(extent)||extent<=0)throw new Error('Invalid mesh bounds: '+file);
    const scale=span/extent;
    const pivot = new THREE.Group();
    pivot.add(scene);
    scene.position.sub(new THREE.Vector3(center.x, box.min.y, center.z));
    pivot.scale.set(scale,Math.max(scale,minHeight/Math.max(size.y,.001)),scale);
    // Bounds are computed from the rig once. The skinned mesh keeps a generous
    // bound so wing tips and lunges remain visible throughout each clip.
    scene.traverse(mesh => {
      if (!mesh.isSkinnedMesh) return;
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius *= 1.4;
      if(kind==='crawler')mesh.frustumCulled=false;
    });
    return {pivot, animations};
  }).catch(error => {
    console.warn('Creature asset fallback:',file,error.message);
    assets.delete(kind);
    throw error;
  });
  assets.set(kind, task);
  return task;
}

export async function prepareCreatures(kinds) {
  const entries = await Promise.allSettled(kinds.map(load));
  return new Map(entries.flatMap((item, i) => item.status === 'fulfilled'
    ? [[kinds[i], item.value]] : []));
}

export function mountCreature(root, template, mobile) {
  if (!template) return null;
  const mesh = clone(template.pivot);
  root.add(mesh);
  const mixer = new THREE.AnimationMixer(mesh);
  const clips = new Map(template.animations.map(clip => [clip.name.toLowerCase(), clip]));
  let mode, action, elapsed = 0;
  function play(name) {
    const alias={walk:'running_a',attack:'2h_melee_attack_chop',dead:'death_a'}[name];
    const clip = clips.get(name) ?? clips.get(alias) ?? clips.get('idle') ?? template.animations[0];
    if (!clip || mode === clip.name) return;
    mode = clip.name;
    action?.stop();
    action = mixer.clipAction(clip).reset().play();
  }
  play('idle');
  return {
    play,
    update(dt) {
      if (!root.visible) return;
      elapsed += dt;
      if (elapsed >= (mobile ? 1 / 24 : 1 / 45)) {
        mixer.update(elapsed);
        elapsed = 0;
      }
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(mesh);
      root.remove(mesh);
    }
  };
}
